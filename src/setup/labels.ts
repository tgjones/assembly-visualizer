import { RETURN_SENTINEL } from '../core/machine';
import type { MemAccess } from '../isa/types';
import { STACK, type BlockInfo, type FieldInfo, type Setup } from './eval';

const hex = (v: bigint | number): string => '0x' + v.toString(16);

function fieldAt(b: BlockInfo, off: number): FieldInfo | null {
  return b.fields.find((f) => off >= f.offset && off < f.offset + f.size) ?? null;
}

/** Names what a pointer points at, using the set-up layout: "→ data[12]", "→ length", "→ one past the end of data". */
export function labelPointer(setup: Setup, v: bigint): string | null {
  if (v === RETURN_SENTINEL) return 'return address (in caller)';
  if (v === STACK.callerFrame) return "caller's frame";
  if (v >= STACK.base && v <= STACK.base + BigInt(STACK.size)) {
    if (v === STACK.top) return '→ top of stack at call';
    return `→ stack (call sp ${v < STACK.top ? '−' : '+'} ${hex(v < STACK.top ? STACK.top - v : v - STACK.top)})`;
  }
  for (const b of setup.blocks) {
    if (v < b.base || v > b.base + BigInt(b.size)) continue;
    const off = Number(v - b.base);
    if (off === 0) return `→ start of ${b.name}`;
    const ending = b.fields.find((f) => f.count !== null && f.offset + f.size === off);
    if (ending) return `→ one past the end of ${ending.name}`;
    if (off === b.size) return `→ one past the end of ${b.name}`;
    const f = fieldAt(b, off);
    if (!f) return `→ ${b.name} + ${hex(off)} (padding)`;
    const rel = off - f.offset;
    if (f.count !== null) {
      const i = rel / f.elem;
      return Number.isInteger(i) ? `→ ${f.name}[${i}]` : `→ ${f.name}[${Math.floor(i)}] + ${rel % f.elem}`;
    }
    return rel === 0 ? `→ ${f.name}` : `→ ${f.name} + ${rel}`;
  }
  return null;
}

export interface Hint {
  line: number;
  text: string;
  status: 'ok' | 'warn';
  message: string;
  block: string | null;
  offset: number; // within the block
  size: number;
}

/** Checks the code's direct accesses on argument registers against the layout. */
export function hintsFor(accesses: MemAccess[], setup: Setup): Hint[] {
  const out: Hint[] = [];
  for (const a of accesses) {
    const n = Number(a.reg.slice(1));
    const base = setup.regs[n];
    if (base === undefined) continue;
    const addr = BigInt.asUintN(64, base + a.offset);
    const b = setup.blocks.find((x) => addr >= x.base && addr <= x.base + BigInt(x.size));
    const where = `${a.reg} ${a.offset < 0n ? '−' : '+'} ${hex(a.offset < 0n ? -a.offset : a.offset)}`;
    if (!b) {
      out.push({ line: a.line, text: a.text, status: 'warn', message: `${a.derived ? 'points' : a.write ? 'writes' : 'reads'} ${where}, which is outside every block`, block: null, offset: 0, size: a.size });
      continue;
    }
    const off = Number(addr - b.base);
    const label = labelPointer(setup, addr) ?? '';
    if (a.derived) {
      out.push({ line: a.line, text: a.text, status: 'ok', message: `pointer to ${where} ${label}`, block: b.name, offset: off, size: 0 });
      continue;
    }
    const f = fieldAt(b, off);
    const verb = `${a.write ? 'writes' : 'reads'} ${a.size} bytes at ${where}`;
    if (!f) out.push({ line: a.line, text: a.text, status: 'warn', message: `${verb}: that is padding or past the end of ${b.name}`, block: b.name, offset: off, size: a.size });
    else if (off + a.size > f.offset + f.size) out.push({ line: a.line, text: a.text, status: 'warn', message: `${verb}: crosses the end of field ${f.name}`, block: b.name, offset: off, size: a.size });
    else if ((off - f.offset) % Math.min(a.size, f.elem) !== 0) out.push({ line: a.line, text: a.text, status: 'warn', message: `${verb}: not aligned to the elements of ${f.name} (${f.elem} bytes)`, block: b.name, offset: off, size: a.size });
    else out.push({ line: a.line, text: a.text, status: 'ok', message: `${verb}: ${label.replace('→ ', '')}${f.count !== null && a.size > f.elem ? ` (${a.size / f.elem} elements)` : ''}`, block: b.name, offset: off, size: a.size });
  }
  return out;
}

export interface MemFault {
  insText: string;
  addr: bigint;
  size: number;
  write: boolean;
  base?: { name: string; value: bigint; offset: bigint };
}

/** Phrases an out-of-memory access against the layout. */
export function explainFault(setup: Setup, f: MemFault): string {
  const via = f.base ? `${f.base.name} ${f.base.offset < 0n ? '−' : '+'} ${hex(f.base.offset < 0n ? -f.base.offset : f.base.offset)}` : hex(f.addr);
  const s0 = `\`${f.insText}\` tried to ${f.write ? 'write' : 'read'} ${f.size} bytes at ${via} (${hex(f.addr)}), `;
  let s = s0;
  const near = [...setup.blocks].reverse().find((b) => f.addr >= b.base);
  if (!near) return s + 'which is below every block you set up.';
  const off = f.addr - near.base;
  if (off < BigInt(near.size) + 0x1000n && f.addr + BigInt(f.size) > near.base + BigInt(near.size)) {
    if (f.addr < near.base + BigInt(near.size)) return s + `but \`${near.name}\` is only ${near.size} bytes long (the access runs ${f.addr + BigInt(f.size) - near.base - BigInt(near.size)} bytes past its end).`;
    return s + `which is ${f.addr - near.base - BigInt(near.size)} bytes past the end of \`${near.name}\` (${near.size} bytes long).`;
  }
  s += 'which is not inside any block you set up.';
  if (f.base && f.base.value === 0n) s += ' The base register is 0 (a null pointer).';
  return s;
}
