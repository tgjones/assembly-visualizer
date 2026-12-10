import type { Hint } from '../setup/labels';
import type { Setup } from '../setup/eval';
import { parseSetup, printSetup, INT_TYPES, type SetupAst } from '../setup/lang';
import { createTextEditor, type TextEditor } from './editor';

const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hx = (n: number): string => '0x' + n.toString(16);

/** The call-setup popover: text, form view, byte ruler and hints. */
export class SetupPanel {
  private te: TextEditor;
  private form: HTMLElement;
  private ruler: HTMLElement;
  private info: HTMLElement;
  private tabText: HTMLElement;
  private tabForm: HTMLElement;
  private mode: 'text' | 'form' = 'text';

  constructor(
    private root: HTMLElement,
    text: string,
    private onChange: (text: string) => void,
  ) {
    root.innerHTML = `<div class="tabs"><span class="tab on" tabindex="0" data-t="text">Text</span><span class="tab" tabindex="0" data-t="form">Form</span><span style="flex:1"></span><button id="closesetup">Close</button></div>
      <div id="setuptext"></div><div id="setupform" style="display:none"></div><div class="errs" id="seterrs"></div><div class="ruler" id="ruler"></div><div class="hints" id="hints"></div>`;
    this.form = root.querySelector('#setupform')!;
    this.ruler = root.querySelector('#ruler')!;
    this.info = root.querySelector('#hints')!;
    this.tabText = root.querySelector('[data-t=text]')!;
    this.tabForm = root.querySelector('[data-t=form]')!;
    this.te = createTextEditor(root.querySelector('#setuptext')!, 'avsetup', text, { lineNumbers: 'on', lineDecorationsWidth: 6, lineNumbersMinChars: 2, fontSize: 12, lineHeight: 18 }, onChange);
    for (const t of [this.tabText, this.tabForm]) {
      t.addEventListener('click', () => this.setMode(t.dataset.t as 'text' | 'form'));
      t.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && this.setMode(t.dataset.t as 'text' | 'form'));
    }
    root.querySelector('#closesetup')!.addEventListener('click', () => this.toggle(false));
  }

  toggle(open?: boolean): void {
    const o = open ?? !this.root.classList.contains('open');
    this.root.classList.toggle('open', o);
    if (o) this.te.editor.layout();
  }

  setText(t: string): void {
    this.te.setText(t);
  }

  private setMode(m: 'text' | 'form'): void {
    this.mode = m;
    this.tabText.classList.toggle('on', m === 'text');
    this.tabForm.classList.toggle('on', m === 'form');
    this.root.querySelector<HTMLElement>('#setuptext')!.style.display = m === 'text' ? '' : 'none';
    this.form.style.display = m === 'form' ? '' : 'none';
    if (m === 'text') this.te.editor.layout();
  }

  update(setup: Setup, hints: Hint[]): void {
    this.te.setErrors(setup.errors);
    this.root.querySelector('#seterrs')!.innerHTML = setup.errors.map((e) => `line ${e.line + 1}: ${esc(e.message)}`).join('<br>');
    this.renderRuler(setup, hints);
    this.info.innerHTML = hints.length ? `<div style="color:var(--muted);font-family:Inter,sans-serif">What the code does with its arguments:</div>` + hints.map((h) => `<div class="${h.status}">${h.status === 'ok' ? '✓' : '⚠'} <code>${esc(h.text)}</code> — ${esc(h.message)}</div>`).join('') : '';
    if (this.mode === 'form' || this.form.childElementCount === 0) this.renderForm(setup.ast);
  }

  private renderRuler(setup: Setup, hints: Hint[]): void {
    this.ruler.innerHTML = setup.blocks
      .map((b) => {
        const segs: string[] = [];
        let cur = 0;
        const seg = (cls: string, from: number, to: number, label: string): void => {
          segs.push(`<div class="seg ${cls}" style="flex:${to - from} 0 0" title="${esc(label)}">${esc(label)}</div>`);
        };
        for (const f of b.fields) {
          if (f.offset > cur) seg('pad', cur, f.offset, 'pad');
          seg(f.kind, f.offset, f.offset + f.size, `${f.name} ${hx(f.offset)}–${hx(f.offset + f.size - 1)}`);
          cur = f.offset + f.size;
        }
        const marks = hints
          .filter((h) => h.block === b.name && h.size > 0)
          .map((h) => `<div class="mark ${h.status}" style="left:${(h.offset / b.size) * 100}%" title="${esc(h.text)}"></div>`)
          .join('');
        return `<div class="mmh"><b>${esc(b.name)}</b> · ${b.size} bytes · ${b.fields.map((f) => `${f.name} @ ${hx(f.offset)}`).join(' · ')}</div><div class="bar">${segs.join('')}</div><div class="marks">${marks}</div>`;
      })
      .join('');
  }

  private renderForm(ast: SetupAst): void {
    this.form.innerHTML = '';
    const commit = (): void => {
      const t = printSetup(ast);
      this.te.setText(t);
      this.onChange(t);
    };
    const regs = document.createElement('div');
    regs.className = 'fblock';
    regs.innerHTML = '<h4>Arguments</h4>';
    for (const r of ast.regs) {
      const row = document.createElement('div');
      row.className = 'frow';
      row.innerHTML = `<span class="mono">x${r.reg} =</span><input type="text" class="in" value="${esc(r.expr)}">`;
      row.querySelector('input')!.addEventListener('change', (e) => { r.expr = (e.target as HTMLInputElement).value; commit(); });
      regs.appendChild(row);
    }
    this.form.appendChild(regs);
    for (const b of ast.blocks) {
      const card = document.createElement('div');
      card.className = 'fblock';
      card.innerHTML = `<h4>${esc(b.name)}</h4>`;
      b.fields.forEach((f, i) => {
        const row = document.createElement('div');
        row.className = 'frow';
        row.draggable = true;
        const types = [...Object.keys(INT_TYPES), 'ptr', 'bytes'].map((t) => `<option${t === f.type ? ' selected' : ''}>${t}</option>`).join('');
        row.innerHTML = `<span title="drag to reorder">⠿</span><input type="text" class="nm" value="${esc(f.name)}"><select class="ty">${types}</select><input type="text" class="ct" placeholder="count" value="${f.count ?? ''}"><input type="text" class="in" placeholder="initialiser" value="${esc(f.init ?? '')}"><button title="remove">✕</button>`;
        const q = <T extends HTMLElement>(s: string): T => row.querySelector<T>(s)!;
        q<HTMLInputElement>('.nm').addEventListener('change', (e) => { f.name = (e.target as HTMLInputElement).value; commit(); });
        q<HTMLSelectElement>('.ty').addEventListener('change', (e) => { f.type = (e.target as HTMLSelectElement).value; commit(); });
        q<HTMLInputElement>('.ct').addEventListener('change', (e) => { const v = (e.target as HTMLInputElement).value.trim(); f.count = v ? Number(v) : null; commit(); });
        q<HTMLInputElement>('.in').addEventListener('change', (e) => { f.init = (e.target as HTMLInputElement).value.trim() || null; commit(); });
        q('button').addEventListener('click', () => { b.fields.splice(i, 1); commit(); });
        row.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', String(i)));
        row.addEventListener('dragover', (e) => e.preventDefault());
        row.addEventListener('drop', (e) => {
          e.preventDefault();
          const from = Number(e.dataTransfer?.getData('text/plain'));
          if (Number.isNaN(from) || from === i) return;
          const [moved] = b.fields.splice(from, 1);
          b.fields.splice(i, 0, moved);
          commit();
        });
        card.appendChild(row);
      });
      const add = document.createElement('button');
      add.textContent = '+ field';
      add.addEventListener('click', () => { b.fields.push({ name: `f${b.fields.length}`, type: 'u64', count: null, pin: null, align: null, init: null, line: 0 }); commit(); });
      card.appendChild(add);
      this.form.appendChild(card);
    }
  }
}

export { parseSetup };
