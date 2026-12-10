import type { Machine } from '../core/machine';
import type { Operand, Trace } from '../core/types';
import { regTexts } from './format';
import { ROLE_COLOR, ROLE_NAME } from './stage';

const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export interface StripView {
  trace: Trace | null;
  now: Machine;
  after: Machine | null;
  prev: Trace | null;
  end: { ok: boolean; msg: string } | null;
  error: string | null;
  label: (v: bigint) => string | null;
}

function regText(m: Machine, op: Operand, label: StripView['label']): string {
  if (!op.reg) return '';
  if (op.reg.kind === 'v') {
    const lanes = m.arr[op.reg.n] === '2d' ? 2 : 4;
    const bits = lanes === 2 ? 64 : 32;
    const parts = Array.from({ length: lanes }, (_, i) => BigInt.asIntN(bits, m.getLane(op.reg!.n, i, bits)).toString());
    return `[${parts.join(', ')}]`;
  }
  const raw = op.reg.n === 31 ? m.sp : m.X[op.reg.n];
  if (/^w\d/i.test(op.text)) return BigInt.asIntN(32, raw & 0xffffffffn).toString();
  const t = regTexts(raw, m.isPointer(raw), label(raw));
  return t.main + (t.ptr && t.sub ? ` <span class="pl">${esc(t.sub)}</span>` : '');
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

export function renderStrip(el: HTMLElement, v: StripView, moreOpen: boolean): void {
  const t = v.trace;
  el.classList.toggle('exec', !!t);
  if (v.end && !t) {
    el.innerHTML = `<div class="done"><div class="big ${v.end.ok ? 'ok' : 'stop'}">${esc(v.end.msg)}</div>${v.prev ? `<div class="prev">Last instruction: <code>${esc(v.prev.mnemonic)} ${esc(v.prev.operands.map((o) => o.text).join(', '))}</code> — ${esc(v.prev.title)}</div>` : ''}<div class="chip">Press Reset to run it again, or Back to step through it in reverse.</div></div>`;
    return;
  }
  if (!t) {
    el.innerHTML = `<div class="errbox">${v.error ? v.error : 'Nothing to run: fix the errors in the code or the call setup.'}</div>`;
    return;
  }
  const toks = t.operands
    .map((op, i) => {
      const c = op.role ? ROLE_COLOR[op.role] : 'var(--text)';
      const now = regText(v.now, op, v.label);
      const after = v.after ? regText(v.after, op, v.label) : '';
      const chip = now ? `<span class="chip"><b>${now}</b>${after && after !== now ? ` → <b>${after}</b>` : ''}</span>` : '';
      const role = op.role ? `<span class="tokrole" style="--c:${c}">${op.label || ROLE_NAME[op.role]}</span>` : '';
      return `<div class="tokcol"><span class="tok" data-tok="${i}" style="--c:${c}">${esc(op.text)}</span>${chip}${role}</div>`;
    })
    .join('');
  const first = t.explain.split(/(?<=\.)\s/)[0];
  el.innerHTML =
    `<div class="s1"><span class="pcb">0x${t.pc.toString(16)}</span><span class="mn">${esc(t.mnemonic)}</span><div class="toks">${toks}</div><span class="state">next instruction</span></div>` +
    `<div class="s2"><span class="title">${esc(t.title)}</span><span class="explain1">${esc(first)}</span><button id="moreb" aria-expanded="${moreOpen}">${moreOpen ? 'less ▴' : 'more ▾'}</button></div>` +
    (moreOpen ? `<div class="more"><div>${esc(t.explain)}</div>${t.note ? `<div class="note">${esc(t.note).replace(/`([^`]+)`/g, '<code>$1</code>')}</div>` : ''}<div class="pseudo">${pseudoHtml(t)}</div></div>` : '') +
    (v.error ? `<div class="errbox">${v.error}</div>` : '') +
    (v.prev ? `<div class="prev">Just ran: <code>${esc(v.prev.mnemonic)} ${esc(v.prev.operands.map((o) => o.text).join(', '))}</code> — ${esc(v.prev.title)}</div>` : '');
}
