import { M32, M64, mask, type Machine } from '../../core/machine';
import type { Effect, Loc, Operand, Role, Val } from '../../core/types';
import { ExecError, TraceBuilder, fmtImm, hex } from '../trace';
import type { ImmOp, Instruction, MemOp, Op, RegOp } from './ast';

export interface Handler {
  check(i: Instruction): string | null;
  run(c: Ctx): void;
}

export const isGpr = (o: Op | undefined): o is RegOp => !!o && o.k === 'reg' && o.cls !== 'xmm';
export const isXmm = (o: Op | undefined): o is RegOp => !!o && o.k === 'reg' && o.cls === 'xmm';
export const bitsOf = (o: RegOp | MemOp): number => (o.k === 'mem' ? o.size * 8 : { r8: 8, r16: 16, r32: 32, r64: 64, xmm: 128 }[o.cls]);
export const lower = (o: Op): string => o.text.toLowerCase();

export function readGpr(m: Machine, r: RegOp): bigint {
  return m.X[r.n] & mask(bitsOf(r));
}
/** A write of part of a register: 8 and 16 bits leave the rest alone, while 32 bits clear the upper half. */
export const isPartial = (r: RegOp): boolean => r.cls === 'r8' || r.cls === 'r16';
export function writeGpr(m: Machine, r: RegOp, v: bigint): void {
  const kept = isPartial(r) ? m.X[r.n] & ~mask(bitsOf(r)) : 0n;
  m.X[r.n] = kept | (v & mask(bitsOf(r)));
}
export const gprLoc = (r: RegOp): Loc => ({ k: 'reg', n: r.n, w: r.cls === 'r32' });

/** Writes `val` to a register and returns the effect that carries it there. After an 8-bit or 16-bit write the whole register is shown. */
export function toRegister(c: Ctx, r: RegOp, from: Loc, val: Val, role: Role): Effect {
  writeGpr(c.m, r, val.raw);
  return { t: 'move', from, to: gprLoc(r), val: isPartial(r) ? c.val(c.m.X[r.n], 64) : val, role };
}

export class Ctx extends TraceBuilder {
  constructor(
    m: Machine,
    public ins: Instruction,
    index: number,
  ) {
    super(m, ins, index);
  }

  protected mnemonic(): string {
    return this.ins.mnem;
  }

  protected regOf(i: number): Operand['reg'] {
    const op = this.ins.ops.find((o) => o.tok === i);
    if (op?.k === 'reg') return { kind: op.cls === 'xmm' ? 'v' : 'x', n: op.n, bits: bitsOf(op) };
    if (op?.k === 'mem' && op.base) return { kind: 'x', n: op.base.n };
    return undefined;
  }
}

/** The effective address of a memory operand, with the effects that show the calculation (none when there is nothing to add). */
export function addressPhases(c: Ctx, mo: MemOp): bigint {
  c.role(mo.tok, 'addr', 'memory address');
  if (mo.rip !== undefined || (!mo.base && !mo.index)) return BigInt.asUintN(64, mo.disp);
  const terms: { from: Loc; val: Val; sign: string }[] = [];
  let addr = 0n;
  if (mo.base) {
    addr = c.m.X[mo.base.n];
    terms.push({ from: gprLoc(mo.base), val: c.val(addr, 64), sign: '' });
  }
  if (mo.index) {
    const scaled = (c.m.X[mo.index.n] * BigInt(mo.scale)) & M64;
    addr += scaled;
    terms.push({ from: gprLoc(mo.index), val: c.val(scaled, 64), sign: terms.length ? '+' : '' });
  }
  if (mo.disp !== 0n) {
    addr += mo.disp;
    const abs = mo.disp < 0n ? -mo.disp : mo.disp;
    terms.push({ from: { k: 'imm', tok: mo.tok }, val: c.val(abs, 64, fmtImm(abs)), sign: mo.disp < 0n ? '−' : '+' });
  }
  addr &= M64;
  // A lone register needs no calculation, unless it is scaled.
  if (terms.length === 1 && mo.scale === 1) return addr;
  const parts = [mo.base ? 'base' : '', mo.index ? (mo.scale > 1 ? `index × ${mo.scale}` : 'index') : '', mo.disp !== 0n ? 'offset' : ''];
  c.P({ t: 'formula', lane: 0, label: `address: ${parts.filter(Boolean).join(' + ')}`, template: `${terms.map((t, i) => `${t.sign ? ` ${t.sign} ` : ''}{${'abc'[i]}}`).join('')} = {r}` });
  c.P(...terms.map((t, i): Effect => ({ t: 'move', from: t.from, to: { k: 'eu', lane: 0, slot: 'abc'[i] }, val: t.val, role: 'addr' })));
  c.P({ t: 'produce', lane: 0, val: c.val(addr, 64) });
  return addr;
}

/** The address of a 128-bit access that the instruction requires to be a multiple of 16. */
export function checkAligned(c: Ctx, addr: bigint): void {
  if (addr % 16n !== 0n) {
    throw new ExecError(`\`${c.ins.text}\` needs an address that is a multiple of 16, but ${hex(addr)} is not. A real processor would fault here.`, c.ins);
  }
}

export interface Source {
  v: bigint;
  from: Loc;
  val: Val;
}

/** A source of a general-register instruction: a register, a constant or memory (whose address is shown first). */
export function source(c: Ctx, o: RegOp | ImmOp | MemOp, bits: number): Source {
  if (o.k === 'reg') {
    const v = readGpr(c.m, o);
    return { v, from: gprLoc(o), val: c.val(v, bits) };
  }
  if (o.k === 'imm') {
    const v = BigInt.asUintN(bits, o.v);
    return { v, from: { k: 'imm', tok: o.tok }, val: c.val(v, bits, fmtImm(o.v)) };
  }
  const addr = addressPhases(c, o);
  const v = c.m.read(addr, o.size);
  c.mem = { addr, size: o.size, write: false };
  return { v, from: { k: 'mem', addr, size: o.size }, val: c.val(v, bits) };
}

/** Whether a constant can be encoded for an operation of `bits` bits (64-bit instructions sign-extend 32 bits). */
export const immFits = (v: bigint, bits: number): boolean => {
  if (bits === 64) return v >= -(1n << 31n) && v < 1n << 31n;
  return v >= -(1n << BigInt(bits - 1)) && v < 1n << BigInt(bits);
};

export { M32, M64 };
