import { M32, M64, Machine, mask } from '../../core/machine';
import type { Effect, Loc, Operand, Role, Trace, Val } from '../../core/types';
import type { Instruction, MemOp, Op, RegOp } from './ast';

export interface Handler {
  check(i: Instruction): string | null;
  run(c: Ctx): void;
}

export class ExecError extends Error {
  constructor(
    message: string,
    public ins: Instruction,
    public cause?: unknown,
  ) {
    super(message);
  }
}

export const hex = (v: bigint): string => (v < 0n ? '-0x' + (-v).toString(16) : '0x' + v.toString(16));
/** Small numbers in decimal, large ones in hex. */
export const fmtImm = (v: bigint): string => ((v < 0n ? -v : v) < 256n ? v.toString() : hex(v));
export const sgn = (v: bigint): string => (v < 0n ? '−' : '+');
export const abs = (v: bigint): bigint => (v < 0n ? -v : v);

export const regBits = (r: RegOp): number => ({ x: 64, w: 32, q: 128, d: 64, s: 32, v: 128 })[r.cls];
export const isGpr = (r: Op | undefined): r is RegOp => !!r && r.k === 'reg' && (r.cls === 'x' || r.cls === 'w');
export const isVec = (r: Op | undefined, cls?: string): r is RegOp => !!r && r.k === 'reg' && (cls ? r.cls === cls : 'qvsd'.includes(r.cls));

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

export class Ctx {
  phases: Effect[][] = [];
  roles = new Map<number, { role: Role; label: string }>();
  title = '';
  note = '';
  explain = '';
  pseudo = '';
  nextPc: number;
  end: Trace['end'] = null;
  mem: Trace['mem'] = null;
  flagsIn = false;
  flagsOut = false;

  constructor(
    public m: Machine,
    public ins: Instruction,
    public index: number,
  ) {
    this.nextPc = ins.pc + 4;
  }

  P(...e: (Effect | null | false | undefined)[]): void {
    const a = e.filter((x): x is Effect => !!x);
    if (a.length) this.phases.push(a);
  }
  role(tok: number | undefined, role: Role, label: string): void {
    if (tok !== undefined) this.roles.set(tok, { role, label });
  }
  /** A value for display: pointers (64-bit values inside set-up memory) are shown as such. */
  val(raw: bigint, bits: number, text?: string): Val {
    raw = BigInt.asUintN(bits, raw);
    return { raw, bits, kind: bits === 64 && this.m.isPointer(raw) ? 'ptr' : 'int', text };
  }
  /**
   * Makes sure the vector register is laid out as `arr`; returns the effect that shows the change.
   * `overwritten` says the instruction replaces all of the register, so its old bytes are not shown in the new layout.
   */
  relayout(v: number, arr: string, overwritten = false): Effect | null {
    if (this.m.arr[v] === arr) return null;
    this.m.arr[v] = arr;
    return overwritten ? { t: 'relayout', v, arr, blank: true } : { t: 'relayout', v, arr };
  }

  operands(): Operand[] {
    return this.ins.tokens.map((text, i) => {
      const r = this.roles.get(i);
      const op = this.ins.ops.find((o) => o.tok === i || (o.k === 'mem' && o.postTok === i));
      let reg: Operand['reg'];
      if (op && op.k === 'reg' && !op.zr) reg = { kind: 'x' === op.cls || 'w' === op.cls ? 'x' : 'v', n: op.n, bits: regBits(op) };
      else if (op && op.k === 'mem') reg = { kind: 'x', n: op.base.n };
      return { text, role: r?.role ?? null, label: r?.label ?? '', reg };
    });
  }

  trace(): Trace {
    return {
      pc: this.ins.pc,
      index: this.index,
      mnemonic: this.ins.cond ? `b.${this.ins.cond}` : this.ins.arr ? `${this.ins.mnem}.${this.ins.arr}` : this.ins.mnem,
      operands: this.operands(),
      title: this.title,
      note: this.note,
      explain: this.explain,
      pseudo: this.pseudo,
      phases: this.phases,
      nextPc: this.nextPc,
      end: this.end,
      mem: this.mem,
      flagsIn: this.flagsIn,
      flagsOut: this.flagsOut,
    };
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
