import { History } from '../core/history';
import type { Machine } from '../core/machine';
import type { ParseError, Trace } from '../core/types';
import { DEFAULT_CODE, DEFAULT_SETUP } from '../defaults';
import { arm64 } from '../isa/arm64';
import type { Isa } from '../isa/types';
import { buildMachine, evaluateSetup, type Setup } from '../setup/eval';
import { explainFault, hintsFor, labelPointer } from '../setup/labels';
import { parseSetup, printSetup, setCount } from '../setup/lang';
import { Choreographer } from './choreo';
import { CodeEditor } from './editor';
import { SetupPanel } from './setupPanel';
import { decodeShare, encodeShare } from './share';
import { Stage } from './stage';
import { renderMore, renderStrip } from './strip';
import './style.css';

const isa: Isa = arm64;
const SPEEDS = [{ l: '0.5×', f: 0.5 }, { l: '1×', f: 1 }, { l: '2×', f: 2 }, { l: '4×', f: 4 }, { l: 'instant', f: 0 }];
const BASE_MS = 700;
const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

type Next = { m: Machine; trace: Trace } | { error: string } | null;

/** Shows `html` in a dialog; closes with the button, Escape or a click outside. */
function openMore(html: string): void {
  const modal = document.createElement('div');
  modal.className = 'modal';
  modal.innerHTML = `<div class="modalbox" role="dialog" aria-modal="true"><button class="modalx" aria-label="Close">✕</button>${html}</div>`;
  const close = (): void => {
    modal.remove();
    document.removeEventListener('keydown', onKey, true);
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') close();
    e.stopPropagation();
  };
  modal.addEventListener('click', (e) => {
    if (e.target === modal || (e.target as HTMLElement).closest('.modalx')) close();
  });
  document.addEventListener('keydown', onKey, true);
  document.body.appendChild(modal);
  modal.querySelector<HTMLElement>('.modalx')!.focus();
}

export async function startApp(root: HTMLElement): Promise<void> {
  const shared = await decodeShare(location.hash);
  let code = shared?.code ?? DEFAULT_CODE;
  let setupText = shared?.setup ?? DEFAULT_SETUP;

  root.innerHTML = `
  <header>
    <span class="brand">ARM64 Visualizer</span>
    <button id="setupbtn" title="Only needed to run a function with arguments, when the code has no main">⚙ Call setup</button>
    <div id="sliders"></div>
    <div class="controls">
      <button id="reset" title="Reset (R)">⟲ Reset</button>
      <button id="back" title="Step back (←)">◀ Back</button>
      <button id="step" class="primary" title="Step (→)">Step ▶</button>
      <button id="run" title="Run / pause (Space)">Run ▶▶</button>
      <span class="sp">Speed</span><select id="speed" aria-label="Speed">${SPEEDS.map((s, i) => `<option value="${i}"${i === 1 ? ' selected' : ''}>${s.l}</option>`).join('')}</select>
      <button id="zout" title="Smaller">A−</button><button id="zin" title="Larger">A+</button>
      <button id="share" title="Copy a link to this program and setup">Share</button>
    </div>
  </header>
  <main id="main">
    <section><div class="paneh">Code <button id="collapse" title="Collapse the code pane">⟨⟩</button></div><div id="codewrap"><div id="editor"></div><svg id="arcs"></svg></div></section>
    <section id="center">
      <div id="strip"></div>
      <div id="eu"><div class="al"><b>Execution unit</b><span id="eulabel">idle</span></div><div id="eulanes"></div></div>
      <div id="regs">
        <div><div class="ghead">General registers <span>64-bit · x = all 64 bits, w = low 32</span></div><div id="sregs"></div></div>
        <div><div class="ghead">Vector registers <span>128-bit · lane 0 on the left</span></div><div id="vregs"></div></div>
      </div>
      <div id="minimap"></div>
    </section>
    <section><div class="paneh">Memory <span class="note">little-endian · 16 bytes per row</span></div><div id="mem"><div id="memin"></div></div></section>
  </main>
  <div id="overlay"></div><div id="setuppanel"></div>`;
  const $ = <T extends HTMLElement>(id: string): T => root.querySelector<T>('#' + id)!;

  const stage = new Stage({ sregs: $('sregs'), vregs: $('vregs'), memin: $('memin'), tags: $('memin'), eulanes: $('eulanes'), eulabel: $('eulabel'), minimap: $('minimap'), mem: $('mem') });
  const editor = new CodeEditor($('editor'), $('arcs') as unknown as SVGSVGElement, code, (t) => { code = t; scheduleReload(); });
  const panel = new SetupPanel($('setuppanel'), setupText, (t) => { setupText = t; editor.setReadOnly(false); scheduleReload(); });
  const choreo = new Choreographer(stage, $('overlay'), {
    imm: (tok) => $('strip').querySelector<HTMLElement>(`.tok[data-tok="${tok}"]`),
    onBranch: (e) => editor.setHot(e.taken ? e.from : null),
  });

  let program: unknown = null;
  let setup: Setup = evaluateSetup(setupText);
  let machine: Machine | null = null;
  let history: History | null = null;
  let next: Next = null;
  let busy = false;
  /** Changes when Back or Reset cancels the step in progress. */
  let epoch = 0;
  let running = false;
  let speed = 1;
  let zoom = Number(localStorage.getItem('zoom') ?? 1);

  // With reduced motion, values appear in place (no flights); the colored highlights still show what changed.
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const phaseMs = (): number => (SPEEDS[speed].f && !reduced.matches ? BASE_MS / SPEEDS[speed].f : 0);
  const label = (v: bigint): string | null => labelPointer(setup, v);

  /**
   * Shows the instruction that has just run, with the next one previewed, so the strip, the highlights and the execution unit
   * all describe the same instruction. At the start, and while a step plays (`running`), it shows the instruction to run.
   */
  function render(running = false): void {
    if (!machine || !history) return;
    const strip = $('strip');
    const ended = machine.halted;
    const upcoming = next && 'trace' in next ? next.trace : null;
    const error = next && 'error' in next ? next.error : null;
    const last = history.lastTrace();
    const done = !running && !!last;
    const shown = done ? last : upcoming;
    const before = done ? history.previous()! : machine;
    const after = done ? machine : next && 'm' in next ? next.m : null;
    renderStrip(strip, { mode: running ? 'running' : done ? 'done' : 'next', trace: ended ? last : shown, before, after, upcoming, end: ended, error, label });
    strip.querySelector('#moreb')?.addEventListener('click', () => shown && openMore(renderMore(shown)));
    strip.querySelector('#editsetup')?.addEventListener('click', () => panel.toggle(true));
    stage.showRoles(ended ? null : shown);
    editor.setCurrent(ended ? null : (shown?.pc ?? machine.pc), done && !ended ? machine.pc : null);
    editor.setCounts(machine.counts);
    const stuck = !upcoming || !!ended;
    ($('step') as HTMLButtonElement).disabled = stuck || busy;
    ($('run') as HTMLButtonElement).disabled = stuck && !running;
    ($('back') as HTMLButtonElement).disabled = history.depth === 0 && !busy;
    $('run').textContent = running ? 'Pause ❚❚' : 'Run ▶▶';
  }

  function computeNext(): void {
    next = null;
    if (!machine || machine.halted) return;
    const clone = machine.clone();
    try {
      next = { m: clone, trace: isa.step(clone, program) };
    } catch (e) {
      const fault = isa.describeFault(e, machine);
      const msg = fault ? explainFault(setup, fault) : (e as Error).message;
      next = { error: `${esc(msg).replace(/`([^`]+)`/g, '<code>$1</code>')} <button id="editsetup">Edit call setup</button>` };
    }
  }

  function setupSummary(): void {
    const regs = setup.ast.regs.map((r) => `x${r.reg} = ${r.expr}`).join(', ');
    const blocks = setup.blocks.map((b) => `${b.name} ${b.size} B`).join(' · ');
    $('setupbtn').textContent = regs || blocks ? `⚙ Call setup: ${regs}${regs && blocks ? ' · ' : ''}${blocks}${setup.errors.length ? ' ⚠' : ''}` : `⚙ Call setup (optional)${setup.errors.length ? ' ⚠' : ''}`;
  }

  function buildSliders(): void {
    const box = $('sliders');
    box.innerHTML = '';
    for (const b of setup.ast.blocks) {
      for (const f of b.fields) {
        if (f.count === null || f.type === 'bytes' || f.type === 'ptr') continue;
        const max = Math.max(64, f.count * 2);
        const kind = f.init?.match(/\.\./) ? 'range' : f.init?.startsWith('random') ? 'random' : f.init === 'fill(0)' ? 'zeros' : f.init === 'fill(1)' ? 'ones' : f.init?.startsWith('[') ? 'list' : 'other';
        const w = document.createElement('label');
        w.innerHTML = `${esc(f.name)}: <input type="range" min="0" max="${max}" value="${f.count}" aria-label="${esc(f.name)} length"> <b class="mono">${f.count}</b> <select aria-label="${esc(f.name)} values"><option value="range"${kind === 'range' ? ' selected' : ''}>1, 2, 3…</option><option value="random"${kind === 'random' ? ' selected' : ''}>random</option><option value="zeros"${kind === 'zeros' ? ' selected' : ''}>zeros</option><option value="ones"${kind === 'ones' ? ' selected' : ''}>ones</option>${kind === 'list' || kind === 'other' ? `<option selected>custom</option>` : ''}</select>`;
        w.querySelector('input')!.addEventListener('input', (e) => {
          const n = Number((e.target as HTMLInputElement).value);
          w.querySelector('b')!.textContent = String(n);
          const { ast } = parseSetup(setupText);
          setCount(ast, b.name, f.name, n);
          applySetupAst(ast);
        });
        w.querySelector('select')!.addEventListener('change', (e) => {
          const v = (e.target as HTMLSelectElement).value;
          const { ast } = parseSetup(setupText);
          const fld = ast.blocks.find((x) => x.name === b.name)?.fields.find((x) => x.name === f.name);
          if (!fld) return;
          fld.init = v === 'range' ? `1..${fld.count}` : v === 'random' ? 'random(-20, 50, seed 1)' : v === 'zeros' ? 'fill(0)' : v === 'ones' ? 'fill(1)' : fld.init;
          applySetupAst(ast);
        });
        box.appendChild(w);
      }
    }
  }

  function applySetupAst(ast: ReturnType<typeof parseSetup>['ast']): void {
    setupText = printSetup(ast);
    panel.setText(setupText);
    scheduleReload(60);
  }

  let reloadTimer: ReturnType<typeof setTimeout> | undefined;
  function scheduleReload(ms = 250): void {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(reload, ms);
  }

  function reload(): void {
    epoch++;
    void choreo.cancel();
    running = false;
    busy = false;
    const parsed = isa.parse(code);
    const errors: ParseError[] = parsed.errors;
    editor.te.setErrors(errors);
    editor.setProgram(parsed.lines);
    editor.setHot(null);
    editor.setReadOnly(false);
    setup = evaluateSetup(setupText);
    program = parsed.program;
    const hints = hintsFor(isa.accesses(program), setup);
    panel.update(setup, hints);
    setupSummary();
    buildSliders();
    history = null;
    machine = null;
    next = null;
    if (!parsed.lines.length || errors.length || setup.errors.length) {
      const n = errors.length + setup.errors.length;
      $('strip').className = '';
      $('strip').innerHTML = `<div class="errbox">${n ? `${errors.length ? `Code: line ${errors[0].line + 1}: ${esc(errors[0].message)}` : `Call setup: line ${setup.errors[0].line + 1}: ${esc(setup.errors[0].message)}`}${n > 1 ? ` (and ${n - 1} more)` : ''}` : 'Paste some ARM64 assembly in the code pane.'}</div>`;
      for (const id of ['step', 'run', 'back']) ($(id) as HTMLButtonElement).disabled = true;
      stage.build({ x: [], v: [] }, setup, isa.abiRole);
      stage.clearEU();
      return;
    }
    machine = buildMachine(setup);
    isa.prepare(machine, program);
    history = new History(machine);
    stage.build(isa.workingSet(program), setup, isa.abiRole, machine.regions.filter((r) => r.readonly));
    stage.clearEU();
    stage.reconcile(machine);
    computeNext();
    render();
    // Let layout settle, then place the pointer tags.
    requestAnimationFrame(() => machine && stage.updateTags(machine));
    void updateHash();
  }

  async function stepOnce(): Promise<void> {
    if (busy || !machine || !history || !next || !('trace' in next)) return;
    busy = true;
    const { m, trace } = next;
    const at = epoch;
    // The strip was showing the previous instruction: give the viewer a moment with this one before it runs.
    const lead = history.depth > 0;
    editor.setHot(null);
    render(true);
    await choreo.play(trace, m, phaseMs(), lead);
    if (at !== epoch) return; // cancelled by Back or Reset
    history.push(m, trace);
    machine = m;
    busy = false;
    computeNext();
    render();
  }

  /** Undoes the last step, or cancels the step in progress. */
  async function back(): Promise<void> {
    if (!history) return;
    pause();
    const cancelling = busy;
    if (!cancelling && history.depth === 0) return;
    epoch++;
    await choreo.cancel();
    busy = false;
    if (!cancelling) history.pop();
    machine = history.current();
    editor.setHot(null);
    // Show the previous instruction's effect again, at once.
    const last = history.lastTrace();
    if (last) {
      stage.reconcile(history.previous()!);
      await choreo.play(last, machine, 0);
    } else {
      stage.clearEU();
      stage.reconcile(machine);
    }
    computeNext();
    render();
  }

  function pause(): void {
    running = false;
    editor.setReadOnly(false);
  }

  async function run(): Promise<void> {
    if (running) {
      pause();
      render();
      return;
    }
    running = true;
    editor.setReadOnly(true);
    render();
    let n = 0;
    while (running && next && 'trace' in next && !machine?.halted) {
      await stepOnce();
      if (!phaseMs() && ++n % 25 === 0) await new Promise((r) => setTimeout(r));
    }
    pause();
    render();
  }

  async function updateHash(): Promise<void> {
    const h = await encodeShare({ code, setup: setupText });
    history_replace(h);
  }
  const history_replace = (h: string): void => window.history.replaceState(null, '', '#' + h);

  $('step').addEventListener('click', () => void stepOnce());
  $('run').addEventListener('click', () => void run());
  $('back').addEventListener('click', () => void back());
  $('reset').addEventListener('click', () => reload());
  $('speed').addEventListener('change', (e) => { speed = Number((e.target as HTMLSelectElement).value); });
  $('setupbtn').addEventListener('click', () => panel.toggle());
  $('collapse').addEventListener('click', () => $('main').classList.toggle('codecollapsed'));
  const setZoom = (z: number): void => {
    zoom = Math.min(1.6, Math.max(0.7, z));
    document.documentElement.style.setProperty('--zoom', String(zoom));
    localStorage.setItem('zoom', String(zoom));
    if (machine) requestAnimationFrame(() => machine && stage.updateTags(machine));
  };
  $('zin').addEventListener('click', () => setZoom(zoom + 0.1));
  $('zout').addEventListener('click', () => setZoom(zoom - 0.1));
  $('share').addEventListener('click', async () => {
    await updateHash();
    await navigator.clipboard?.writeText(location.href).catch(() => undefined);
    $('share').textContent = 'Link copied';
    setTimeout(() => ($('share').textContent = 'Share'), 1500);
  });
  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (document.querySelector('.modal') || t.closest('.monaco-editor, input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); void stepOnce(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); void back(); }
    else if (e.key === ' ' && t.tagName !== 'BUTTON') { e.preventDefault(); void run(); }
    else if (e.key.toLowerCase() === 'r') reload();
  });
  window.addEventListener('resize', () => machine && stage.updateTags(machine));
  setZoom(zoom);
  reload();
}
