import type { Machine } from '../core/machine';
import type { Operand, Trace } from '../core/types';
import { laneShape, laneText } from '../core/lanes';
import { regTexts } from './format';
import { ROLE_COLOR, ROLE_NAME } from './stage';

const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export interface StripView {
  /** `next`: the instruction is about to run. `running`: it is being animated. `done`: it has just run, and `upcoming` follows. */
  mode: 'next' | 'running' | 'done';
  /** The instruction shown. */
  trace: Trace | null;
  /** The machine before and after `trace` (`after` is null when it cannot run). */
  before: Machine;
  after: Machine | null;
  /** In `done` mode, the instruction that runs next. */
  upcoming: Trace | null;
  end: { ok: boolean; msg: string } | null;
  error: string | null;
  label: (v: bigint) => string | null;
}

function regText(m: Machine, op: Operand, label: StripView['label']): string {
  if (!op.reg) return '';
  if (op.reg.kind === 'v') {
    const { n } = op.reg;
    const lanes = laneShape(m.arr[n]).n;
    const parts = Array.from({ length: Math.min(lanes, 4) }, (_, i) => laneText(m.V[n], m.arr[n], i));
    return `[${parts.join(', ')}${lanes > 4 ? ', …' : ''}]`;
  }
  const raw = op.reg.n === 31 ? m.sp : m.X[op.reg.n];
  if (op.reg.bits && op.reg.bits < 64) return BigInt.asIntN(op.reg.bits, raw).toString();
  return regTexts(raw, m.isPointer(raw), label(raw)).main;
}

function pseudoHtml(t: Trace): string {
  return esc(t.pseudo).replace(/\{(\d+)(b|o)?\}/g, (_m, i: string, k?: string) => {
    const op = t.operands[+i];
    if (!op) return '';
    let text = op.text;
    if (k === 'b') text = text.replace(/^\[\s*([^,\]!]+).*$/, '$1');
    const c = op.role ? ROLE_COLOR[op.role] : 'inherit';
    return `<b style="color:${c}">${esc(text)}</b>`;
  });
}

/** The full description of an instruction, for the "more" dialog. */
export function renderMore(t: Trace): string {
  return (
    `<div class="mhead"><span class="mn">${esc(t.mnemonic)}</span> <span class="title">${esc(t.title)}</span></div>` +
    `<div class="mtext">${esc(t.explain).replace(/`([^`]+)`/g, '<code>$1</code>')}</div>` +
    (t.note ? `<div class="note">${esc(t.note).replace(/`([^`]+)`/g, '<code>$1</code>')}</div>` : '') +
    `<div class="pseudo">${pseudoHtml(t)}</div>`
  );
}

const insText = (t: Trace): string => `<code>${esc(t.mnemonic)} ${esc(t.operands.map((o) => o.text).join(', '))}</code> — ${esc(t.title)}`;

const STATE = { next: 'next instruction', running: 'running', done: 'done' };

export function renderStrip(el: HTMLElement, v: StripView): void {
  const t = v.trace;
  el.classList.toggle('exec', !!t && !v.end && v.mode !== 'done');
  if (v.end) {
    el.innerHTML = `<div class="done"><div class="big ${v.end.ok ? 'ok' : 'stop'}">${esc(v.end.msg)}</div>${t ? `<div class="prev">Last instruction: ${insText(t)}</div>` : ''}<div class="chip">Press Reset to run it again, or Back to step through it in reverse.</div></div>`;
    return;
  }
  if (!t) {
    el.innerHTML = `<div class="errbox">${v.error ? v.error : 'Nothing to run: fix the errors in the code.'}</div>`;
    return;
  }
  const toks = t.operands
    .map((op, i) => {
      const c = op.role ? ROLE_COLOR[op.role] : 'var(--text)';
      // A source shows the value it supplies; only the destination shows what it held before and what it holds now.
      const now = regText(v.before, op, v.label);
      const after = op.role === 'dst' && v.after ? regText(v.after, op, v.label) : '';
      const chip = !now ? '' : after && after !== now ? `<span class="chip"><span class="was">${esc(now)}</span> → <b>${esc(after)}</b></span>` : `<span class="chip"><b>${esc(now)}</b></span>`;
      const role = op.role ? `<span class="tokrole" style="--c:${c}">${op.label || ROLE_NAME[op.role]}</span>` : '';
      return `<div class="tokcol"><span class="tok" data-tok="${i}" style="--c:${c}">${esc(op.text)}</span>${chip}${role}</div>`;
    })
    .join('');
  el.innerHTML =
    `<div class="s1"><span class="pcb">0x${t.pc.toString(16)}</span><span class="mn">${esc(t.mnemonic)}</span><div class="toks">${toks}</div><span class="state">${STATE[v.mode]}</span></div>` +
    `<div class="s2"><div class="s2h"><span class="title">${esc(t.title)}</span><button id="moreb">more</button></div><div class="s2b">${esc(t.explain).replace(/`([^`]+)`/g, '<code>$1</code>')}</div></div>` +
    (v.error ? `<div class="s3 errbox">${v.error}</div>` : v.mode === 'done' && v.upcoming ? `<div class="s3 prev">Next: ${insText(v.upcoming)}</div>` : '<div class="s3"></div>');
}
