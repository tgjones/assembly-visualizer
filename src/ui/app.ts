import { History } from '../core/history';
import type { Machine } from '../core/machine';
import type { ParseError, Trace } from '../core/types';
import { DEFAULT_CODE, EXAMPLES } from '../defaults';
import { detectIsa } from '../isa/detect';
import type { Isa } from '../isa/types';
import { dataRegions, explainFault, labelPointer, newMachine } from '../core/start';
import { Choreographer } from './choreo';
import { CodeEditor } from './editor';
import { decodeShare, encodeCode, shareHash } from './share';
import { Stage } from './stage';
import { renderMore, renderStrip } from './strip';
import './style.css';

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
  let isa: Isa = detectIsa(code);

  root.innerHTML = `
  <header>
    <span class="brand">Assembly Visualizer</span>
    <div class="controls">
      <select id="example" aria-label="Example program">${EXAMPLES.map((e) => `<option value="${e.id}">${e.name}</option>`).join('')}<option value="" hidden>Custom</option></select>
      <button id="reset" title="Reset (R)">⟲ Reset</button>
      <button id="back" title="Step back (←)">◀ Back</button>
      <button id="step" class="primary" title="Step (→)">Step ▶</button>
      <button id="run" title="Run / pause (Space)">Run ▶▶</button>
      <span class="sp">Speed</span><select id="speed" aria-label="Speed">${SPEEDS.map((s, i) => `<option value="${i}"${i === 1 ? ' selected' : ''}>${s.l}</option>`).join('')}</select>
      <button id="zout" title="Smaller">A−</button><button id="zin" title="Larger">A+</button>
      <button id="share" title="Copy a link to this program">Share</button>
    </div>
  </header>
  <div id="sharenote" role="status"></div>
  <main id="main">
    <section><div class="paneh">Code <span class="note" id="isaname"></span> <span class="note" id="jumpnote"></span> <button id="collapse" title="Collapse the code pane">⟨⟩</button></div><div id="codewrap"><div id="editor"></div></div></section>
    <section id="center">
      <div id="strip"></div>
      <div id="eu"><div class="al"><b>Execution unit</b><span id="eulabel">idle</span></div><div id="eulanes"></div></div>
      <div id="regs">
        <div><div class="ghead">General registers <span id="xnote"></span></div><div id="sregs"></div></div>
        <div><div class="ghead">Vector registers <span id="vnote"></span></div><div id="vregs"></div></div>
      </div>
      <div id="minimap"></div>
    </section>
    <section><div class="paneh">Memory <span class="note">little-endian · 16 bytes per row</span></div><div id="mem"><div id="memin"></div></div></section>
  </main>
  <div id="overlay"></div>`;
  const $ = <T extends HTMLElement>(id: string): T => root.querySelector<T>('#' + id)!;

  const stage = new Stage({ sregs: $('sregs'), vregs: $('vregs'), memin: $('memin'), tags: $('memin'), eulanes: $('eulanes'), eulabel: $('eulabel'), minimap: $('minimap'), mem: $('mem') });
  const editor = new CodeEditor($('editor'), isa, code, (t) => { setCode(t); syncExample(); scheduleReload(); });
  editor.onRunTo = (pc) => void runTo(pc);
  const choreo = new Choreographer(stage, $('overlay'), {
    imm: (tok) => $('strip').querySelector<HTMLElement>(`.tok[data-tok="${tok}"]`),
  });

  let program: unknown = null;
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
  const label = (v: bigint): string | null => labelPointer(v, isa.spName);

  /**
   * Shows the instruction that has just run, with the next one previewed, so the strip, the highlights and the execution unit
   * all describe the same instruction. At the start, and while a step plays (`running`), it shows the instruction to run.
   */
  function render(running = false): void {
    if (!machine || !history) return;
    $('jumpnote').textContent = '';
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
    stage.showRoles(ended ? null : shown);
    editor.setCurrent(ended ? null : (shown?.pc ?? machine.pc), done && !ended ? machine.pc : null);
    editor.setCounts(machine.counts);
    const stuck = !upcoming || !!ended;
    ($('step') as HTMLButtonElement).disabled = stuck || busy;
    ($('run') as HTMLButtonElement).disabled = stuck && !running;
    ($('back') as HTMLButtonElement).disabled = history.depth === 0 && !busy;
    $('run').textContent = running ? 'Pause ❚❚' : 'Run ▶▶';
    syncHash();
  }

  function computeNext(): void {
    next = null;
    if (!machine || machine.halted) return;
    const clone = machine.clone();
    try {
      next = { m: clone, trace: isa.step(clone, program) };
    } catch (e) {
      const fault = isa.describeFault(e, machine);
      const msg = fault ? explainFault(fault) : (e as Error).message;
      next = { error: `${esc(msg).replace(/`([^`]+)`/g, '<code>$1</code>')}` };
    }
  }

  let reloadTimer: ReturnType<typeof setTimeout> | undefined;
  function scheduleReload(ms = 250): void {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(reload, ms);
  }

  /** Starts the program over. `sharedStep` is where a shared link points. */
  function reload(sharedStep?: number): void {
    epoch++;
    void choreo.cancel();
    running = false;
    busy = false;
    isa = detectIsa(code);
    const parsed = isa.parse(code);
    const errors: ParseError[] = parsed.errors;
    editor.setIsa(isa);
    editor.te.setErrors(errors);
    $('isaname').textContent = isa.name;
    $('xnote').textContent = isa.regNotes.x;
    $('vnote').textContent = isa.regNotes.v;
    editor.setProgram(parsed.lines);
    editor.setReadOnly(false);
    program = parsed.program;
    history = null;
    machine = null;
    next = null;
    if (!parsed.lines.length || errors.length) {
      const n = errors.length;
      $('strip').className = '';
      $('strip').innerHTML = `<div class="errbox">${n ? `Code: line ${errors[0].line + 1}: ${esc(errors[0].message)}${n > 1 ? ` (and ${n - 1} more)` : ''}` : 'Paste some ARM64 or x64 assembly in the code pane.'}</div>`;
      for (const id of ['step', 'run', 'back']) ($(id) as HTMLButtonElement).disabled = true;
      stage.build(isa, { x: [], v: [] });
      stage.clearEU();
      return;
    }
    machine = newMachine();
    isa.prepare(machine, program);
    history = new History(machine);
    stage.build(isa, isa.workingSet(program), dataRegions(machine));
    stage.clearEU();
    stage.reconcile(machine);
    computeNext();
    render();
    // Let layout settle, then place the pointer tags.
    requestAnimationFrame(() => machine && stage.updateTags(machine));
    if (sharedStep) void restore(sharedStep);
  }

  async function stepOnce(): Promise<void> {
    if (busy || !machine || !history || !next || !('trace' in next)) return;
    busy = true;
    const { m, trace } = next;
    const at = epoch;
    // The strip was showing the previous instruction: give the viewer a moment with this one before it runs.
    const lead = history.depth > 0;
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
    // While another step is in progress `stepOnce` returns at once, and the loop below would never yield.
    if (busy) return;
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

  /** Longest fast-forward, so a loop that never arrives cannot hang the page or fill memory. */
  const FAST_FORWARD_LIMIT = 50_000;

  /**
   * Runs without animation, at least one step, until `arrived` or the program ends, faults or reaches the limit, and shows
   * where it got to. Resolves to why it stopped, or to null when it could not start or Back or Reset cancelled it.
   */
  async function fastForward(arrived: () => boolean): Promise<'arrived' | 'fault' | 'ended' | 'limit' | null> {
    if (busy || running || !machine || !history || !program) return null;
    const at = epoch;
    busy = true;
    let n = 0;
    let stop: 'arrived' | 'fault' | 'ended' | 'limit' = 'limit';
    while (n < FAST_FORWARD_LIMIT && !machine.halted) {
      const m = machine.clone();
      let trace;
      try {
        trace = isa.step(m, program);
      } catch {
        stop = 'fault';
        break;
      }
      history.push(m, trace);
      machine = m;
      n++;
      if (arrived()) break;
      if (n % 2000 === 0) {
        await new Promise((r) => setTimeout(r));
        if (at !== epoch) return null;
      }
    }
    busy = false;
    if (n > 0 && arrived()) stop = 'arrived';
    else if (machine.halted) stop = 'ended';
    if (n > 0) {
      const last = history.lastTrace();
      if (last) {
        stage.reconcile(history.previous()!);
        await choreo.play(last, machine, 0);
      }
    }
    computeNext();
    render();
    return stop;
  }

  /** Runs until the instruction at `pc` is next to run. A line in a loop moves on to its next pass. */
  async function runTo(pc: number): Promise<void> {
    const stop = await fastForward(() => !machine!.halted && machine!.pc === pc);
    if (stop && stop !== 'arrived') $('jumpnote').textContent = stop === 'fault' ? 'Stopped at an error before that line' : stop === 'ended' ? 'The program ended before reaching that line' : 'Gave up before reaching that line';
  }

  /** Runs to the step a shared link was made at. */
  async function restore(step: number): Promise<void> {
    const stop = await fastForward(() => history!.depth === step);
    if (stop && stop !== 'arrived') $('jumpnote').textContent = 'Could not reach the shared step';
  }

  /** The code part of the link, kept ready so that Share can copy a link without waiting. */
  let encoded = '';
  async function encode(): Promise<void> {
    const of = code;
    const result = await encodeCode(of);
    if (of === code) encoded = result;
  }
  function setCode(text: string): void {
    code = text;
    void encode();
  }
  /** A link to the code and the step it is on. */
  const link = (): string => `${location.href.split('#')[0]}#${shareHash(encoded, history?.depth ?? 0)}`;

  let hashTimer: ReturnType<typeof setTimeout> | undefined;
  /** Writes the address once the program has stopped. The delay is because Safari rejects an address that changes very often. */
  function syncHash(): void {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(() => {
      // While something is still running, the `render` that ends it comes back here.
      if (history && encoded && !busy && !running) window.history.replaceState(null, '', link());
    }, 400);
  }

  const exampleSel = $<HTMLSelectElement>('example');
  const syncExample = (): void => { exampleSel.value = EXAMPLES.find((e) => e.code === code)?.id ?? ''; };
  exampleSel.addEventListener('change', () => {
    const ex = EXAMPLES.find((e) => e.id === exampleSel.value);
    if (!ex) return;
    setCode(ex.code);
    editor.te.setText(code);
    reload();
  });
  syncExample();

  $('step').addEventListener('click', () => void stepOnce());
  $('run').addEventListener('click', () => void run());
  $('back').addEventListener('click', () => void back());
  $('reset').addEventListener('click', () => reload());
  $('speed').addEventListener('change', (e) => { speed = Number((e.target as HTMLSelectElement).value); });
  $('collapse').addEventListener('click', () => $('main').classList.toggle('codecollapsed'));
  const setZoom = (z: number): void => {
    zoom = Math.min(1.6, Math.max(0.7, z));
    document.documentElement.style.setProperty('--zoom', String(zoom));
    localStorage.setItem('zoom', String(zoom));
    if (machine) requestAnimationFrame(() => machine && stage.updateTags(machine));
  };
  $('zin').addEventListener('click', () => setZoom(zoom + 0.1));
  $('zout').addEventListener('click', () => setZoom(zoom - 0.1));
  let noteTimer: ReturnType<typeof setTimeout> | undefined;
  $('share').addEventListener('click', async () => {
    let copied = true;
    try {
      // Safari only lets a click write to the clipboard before anything has been awaited.
      await navigator.clipboard.writeText(link());
    } catch {
      copied = false;
    }
    const note = $('sharenote');
    note.textContent = copied ? 'Link copied' : 'Could not copy link';
    note.classList.add('show');
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => note.classList.remove('show'), copied ? 1500 : 4000);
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
  await encode();
  reload(shared?.step);
}
