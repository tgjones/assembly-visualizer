import { M32, M64, Machine, mask } from '../../core/machine';
import type { Loc, Operand } from '../../core/types';
import { TraceBuilder, abs, fmtImm, sgn } from '../trace';
import type { Instruction, MemOp, Op, RegOp } from './ast';

export interface Handler {
  check(i: Instruction): string | null;
  run(c: Ctx): void;
}

export { ExecError, abs, fmtImm, hex, sgn } from '../trace';

export const regBits = (r: RegOp): number => ({ x: 64, w: 32, q: 128, d: 64, s: 32, h: 16, b: 8, v: 128 })[r.cls];
export const isGpr = (r: Op | undefined): r is RegOp => !!r && r.k === 'reg' && (r.cls === 'x' || r.cls === 'w');
export const isVec = (r: Op | undefined, cls?: string): r is RegOp => !!r && r.k === 'reg' && (cls ? r.cls === cls : 'qvsdhb'.includes(r.cls));

export function readGpr(m: Machine, r: RegOp): bigint {
  if (r.zr) return 0n;
  const v = r.sp ? m.sp : m.X[r.n];
  return r.cls === 'w' ? v & M32 : v;
}
export function writeGpr(m: Machine, r: RegOp, v: bigint): void {
  if (r.zr) return;
  v = r.cls === 'w' ? v & M32 : v & M64;
  if (r.sp) m.sp = v;
  else m.X[r.n] = v;
}
export const gprLoc = (r: RegOp): Loc => (r.zr ? { k: 'imm', tok: r.tok } : { k: 'reg', n: r.sp ? 31 : r.n, w: r.cls === 'w' });

export class Ctx extends TraceBuilder {
  constructor(
    m: Machine,
    public ins: Instruction,
    index: number,
  ) {
    super(m, ins, index);
  }

  protected mnemonic(): string {
    return this.ins.cond ? `b.${this.ins.cond}` : this.ins.arr ? `${this.ins.mnem}.${this.ins.arr}` : this.ins.mnem;
  }

  protected regOf(i: number): Operand['reg'] {
    const op = this.ins.ops.find((o) => o.tok === i || (o.k === 'mem' && o.postTok === i));
    if (op && op.k === 'reg' && !op.zr) return { kind: 'x' === op.cls || 'w' === op.cls ? 'x' : 'v', n: op.n, bits: regBits(op) };
    if (op && op.k === 'mem') return { kind: 'x', n: op.base.n };
    return undefined;
  }
}

/** The effective address of a memory operand, with the effects that show the address calculation. */
export function addressPhases(c: Ctx, mo: MemOp): { addr: bigint; base: bigint; evalRaw: bigint } {
  const base = readGpr(c.m, mo.base);
  const baseLoc = gprLoc(mo.base);
  c.role(mo.tok, 'addr', 'memory address');
  if (mo.index) {
    const { reg, extend, shift } = mo.index;
    const raw = readGpr(c.m, reg);
    const ext = extend === 'sxtw' ? BigInt.asUintN(64, BigInt.asIntN(32, raw)) : extend === 'uxtw' ? raw & M32 : raw;
    const scaled = (ext << BigInt(shift)) & M64;
    const addr = (base + scaled) & M64;
    const how = [extend !== 'lsl' ? `${extend} (${extend === 'sxtw' ? 'sign' : 'zero'}-extended to 64 bits)` : '', shift ? `shifted left by ${shift}` : ''].filter(Boolean).join(', ');
    c.P({ t: 'formula', lane: 0, label: how ? `address: base + index (${how})` : 'address: base + index', template: '{a} + {b} = {r}' });
    c.P(
      { t: 'move', from: baseLoc, to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(base, 64), role: 'addr' },
      { t: 'move', from: gprLoc(reg), to: { k: 'eu', lane: 0, slot: 'b' }, val: c.val(scaled, 64), role: 'addr' },
    );
    c.P({ t: 'produce', lane: 0, val: c.val(addr, 64) });
    return { addr, base, evalRaw: addr };
  }
  const useOff = mo.mode !== 'post';
  const off = useOff ? mo.off : 0n;
  const addr = (base + off) & M64;
  // With nothing to add the address is the base register itself: no calculation to show.
  if (off !== 0n) {
    const label = mo.lo12 ? `address: page + offset of ${mo.lo12}` : 'address';
    c.P({ t: 'formula', lane: 0, label, template: `{a} ${sgn(off)} {b} = {r}` });
    c.P(
      { t: 'move', from: baseLoc, to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(base, 64), role: 'addr' },
      { t: 'move', from: { k: 'imm', tok: mo.tok }, to: { k: 'eu', lane: 0, slot: 'b' }, val: c.val(abs(off), 64, fmtImm(abs(off))), role: 'addr' },
    );
    c.P({ t: 'produce', lane: 0, val: c.val(addr, 64) });
  }
  return { addr, base, evalRaw: addr };
}

/** Pointer update after a pre- or post-indexed access. */
export function writebackPhases(c: Ctx, mo: MemOp, newBase: bigint, fromEu: boolean): void {
  const base = readGpr(c.m, mo.base);
  if (!fromEu) {
    // Post-index: a second small calculation updates the pointer.
    const tok = mo.postTok ?? mo.tok;
    c.role(tok, 'addr', 'then add to pointer');
    c.P({ t: 'formula', lane: 1, label: 'update pointer', template: `{a} ${sgn(mo.off)} {b} = {r}` });
    c.P(
      { t: 'move', from: gprLoc(mo.base), to: { k: 'eu', lane: 1, slot: 'a' }, val: c.val(base, 64), role: 'addr' },
      { t: 'move', from: { k: 'imm', tok }, to: { k: 'eu', lane: 1, slot: 'b' }, val: c.val(abs(mo.off), 64, fmtImm(abs(mo.off))), role: 'addr' },
    );
    c.P({ t: 'produce', lane: 1, val: c.val(newBase, 64) });
    writeGpr(c.m, mo.base, newBase);
    c.P({ t: 'move', from: { k: 'eu', lane: 1, slot: 'r' }, to: gprLoc(mo.base), val: c.val(newBase, 64), role: 'addr' });
  } else {
    writeGpr(c.m, mo.base, newBase);
    c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(mo.base), val: c.val(newBase, 64), role: 'addr' });
  }
}

export { M32, M64, mask };
