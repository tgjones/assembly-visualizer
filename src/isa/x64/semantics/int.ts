/** Multiplication, division, sign extension, bit scanning and the other integer instructions beyond the basic ALU. */
import { mask } from '../../../core/machine';
import type { Effect, Flags, Loc, Val } from '../../../core/types';
import { ExecError } from '../../trace';
import type { ImmOp, MemOp, RegOp } from '../ast';
import { type Ctx, type Handler, type Source, bitsOf, immFits, isGpr, lower, source, toRegister } from '../common';
import { RDX } from '../registers';
import { flagEffects, flagsOf } from './alu';

const R: Loc = { k: 'eu', lane: 0, slot: 'r' };
const reg = (n: number, bits: number): RegOp => ({ k: 'reg', cls: bits === 64 ? 'r64' : 'r32', n, tok: 0, text: '' });
const upper = (r: RegOp): Effect | null => (r.cls === 'r32' ? { t: 'zeroUpper', n: r.n } : null);
const isWide = (o: unknown): boolean => isGpr(o as RegOp) && ((o as RegOp).cls === 'r32' || (o as RegOp).cls === 'r64');
const gprOrMem = (o: RegOp | ImmOp | MemOp | { k: 'target' } | undefined, bits: number): boolean => (o?.k === 'reg' && o.cls !== 'xmm' && bitsOf(o) === bits) || (o?.k === 'mem' && o.size * 8 === bits);

/** One calculation in the execution unit: the inputs fly in, then the result appears in the slot. */
function unit(c: Ctx, label: string, template: string, inputs: Source[], result: Val, lane = 0): void {
  c.P({ t: 'formula', lane, label, template });
  c.P(...inputs.map((s, i): Effect => ({ t: 'move', from: s.from, to: { k: 'eu', lane, slot: 'abc'[i] }, val: s.val, role: i ? 'src2' : 'src1' })));
  c.P({ t: 'produce', lane, val: result });
}

/** Signed multiply that keeps the low half: `imul r, r/m` and `imul r, r/m, imm`. */
function imulKeep(c: Ctx): void {
  const [d, s, k] = c.ins.ops as [RegOp, RegOp | MemOp, ImmOp | undefined];
  const bits = bitsOf(d);
  c.role(d.tok, 'dst', k ? 'destination' : 'source 1 and destination');
  c.role(s.tok, 'src1', 'factor');
  if (k) c.role(k.tok, 'src2', 'factor');
  const a = k ? source(c, s, bits) : source(c, d, bits);
  const b = source(c, k ?? s, bits);
  const full = BigInt.asIntN(bits, a.v) * BigInt.asIntN(bits, b.v);
  const r = BigInt.asUintN(bits, full);
  const lost = BigInt.asIntN(bits, r) !== full;
  c.title = 'Multiply';
  c.pseudo = k ? '{0} = {1} × {2}' : '{0} = {0} × {1}';
  c.explain = `Multiplies two signed numbers and keeps the low ${bits} bits of the product in ${lower(d)}. CF and OF are set when the true product does not fit.`;
  unit(c, 'multiply', '{a} × {b} = {r}', [a, b], c.val(r, bits));
  c.P(toRegister(c, d, R, c.val(r, bits), 'dst'), upper(d), ...flagEffects(c, flagsOf(r, bits, lost, lost)));
}

/** `mul` and one-operand `imul`: the double-width product goes to rdx:rax. */
function mulWide(c: Ctx, signed: boolean): void {
  const s = c.ins.ops[0] as RegOp | MemOp;
  const bits = bitsOf(s);
  c.role(s.tok, 'src2', 'factor (the other is in rax)');
  const rax = reg(0, bits);
  const rdx = reg(RDX, bits);
  const b = source(c, s, bits);
  const a = source(c, rax, bits);
  const wide = (v: bigint): bigint => (signed ? BigInt.asIntN(bits, v) : v);
  const full = wide(a.v) * wide(b.v);
  const lo = BigInt.asUintN(bits, full);
  const hi = BigInt.asUintN(bits, full >> BigInt(bits));
  const lost = signed ? BigInt.asIntN(bits, lo) !== full : hi !== 0n;
  const [A, D] = bits === 64 ? ['rax', 'rdx'] : ['eax', 'edx'];
  c.title = 'Multiply into two registers';
  c.pseudo = `${D}:${A} = ${A} × {0}`;
  c.explain = `Multiplies ${A} by ${lower(s)}, both ${signed ? 'signed' : 'unsigned'}. The product needs up to ${2 * bits} bits: the low half goes to ${A} and the high half to ${D}. Compilers use the high half to divide by a constant without a slow division.`;
  unit(c, 'product, low half', '{a} × {b} = {r}', [a, b], c.val(lo, bits), 0);
  unit(c, 'product, high half', '({a} × {b}) >> ' + bits + ' = {r}', [a, b], c.val(hi, bits), 1);
  c.P(toRegister(c, rax, R, c.val(lo, bits), 'dst'), toRegister(c, rdx, { k: 'eu', lane: 1, slot: 'r' }, c.val(hi, bits), 'dst2'), ...flagEffects(c, flagsOf(lo, bits, lost, lost)));
}

const imul: Handler = {
  check(i) {
    const [d, s, k] = i.ops;
    if (i.ops.length === 1) return gprOrMem(d, 64) || gprOrMem(d, 32) ? null : '"imul" needs a 32-bit or 64-bit register or memory';
    const ok = isGpr(d) && d.cls !== 'r8' && gprOrMem(s, bitsOf(d)) && (i.ops.length === 2 || (i.ops.length === 3 && k.k === 'imm' && immFits(k.v, bitsOf(d))));
    return ok ? null : '"imul" needs a register, a register or memory of the same size and optionally a constant';
  },
  run: (c) => (c.ins.ops.length === 1 ? mulWide(c, true) : imulKeep(c)),
};
const mul: Handler = {
  check: (i) => (i.ops.length === 1 && (gprOrMem(i.ops[0], 64) || gprOrMem(i.ops[0], 32)) ? null : '"mul" needs a 32-bit or 64-bit register or memory'),
  run: (c) => mulWide(c, false),
};

function divide(signed: boolean): Handler {
  const name = signed ? 'idiv' : 'div';
  return {
    check: (i) => (i.ops.length === 1 && (gprOrMem(i.ops[0], 64) || gprOrMem(i.ops[0], 32)) ? null : `"${name}" needs a 32-bit or 64-bit register or memory`),
    run(c) {
      const s = c.ins.ops[0] as RegOp | MemOp;
      const bits = bitsOf(s);
      c.role(s.tok, 'src2', 'divisor');
      const rax = reg(0, bits);
      const rdx = reg(RDX, bits);
      const b = source(c, s, bits);
      const lo = source(c, rax, bits);
      const hi = source(c, rdx, bits);
      const [A, D] = bits === 64 ? ['rax', 'rdx'] : ['eax', 'edx'];
      const whole = (hi.v << BigInt(bits)) | lo.v;
      const n = signed ? BigInt.asIntN(2 * bits, whole) : whole;
      const d = signed ? BigInt.asIntN(bits, b.v) : b.v;
      const fault = (why: string): never => {
        throw new ExecError(`\`${c.ins.text}\` ${why}. A real processor would fault here.`, c.ins);
      };
      if (d === 0n) fault('divides by zero');
      const q = n / d;
      const r = n % d;
      if (q !== (signed ? BigInt.asIntN(bits, q) : BigInt.asUintN(bits, q))) fault(`has a quotient that does not fit in ${A}`);
      c.title = `Divide (${signed ? 'signed' : 'unsigned'})`;
      c.pseudo = `${A} = ${D}:${A} / {0};   ${D} = remainder`;
      c.explain = `Divides the ${2 * bits}-bit number held in ${D}:${A} (high half in ${D}) by ${lower(s)}. The quotient goes to ${A} and the remainder to ${D}. ${signed ? 'A `cdq` or `cqo` before it fills the upper half with the sign.' : 'Zeroing the upper half first makes this an ordinary unsigned division.'}`;
      const shown: Source = { v: n, from: lo.from, val: c.val(n, bits) };
      unit(c, 'quotient', '{a} / {b} = {r}', [shown, b], c.val(q, bits), 0);
      unit(c, 'remainder', '{a} % {b} = {r}', [shown, b], c.val(r, bits), 1);
      c.P(toRegister(c, rax, R, c.val(q, bits), 'dst'), toRegister(c, rdx, { k: 'eu', lane: 1, slot: 'r' }, c.val(r, bits), 'dst2'));
    },
  };
}

/** `cdq`, `cqo` and `cdqe`: copy the sign bit of the accumulator upwards. */
function signExtend(name: 'cdq' | 'cqo' | 'cdqe'): Handler {
  return {
    check: (i) => (i.ops.length === 0 ? null : `"${name}" takes no operands`),
    run(c) {
      const bits = name === 'cqo' ? 64 : 32;
      const a = source(c, reg(0, bits), bits);
      const signed = BigInt.asIntN(bits, a.v);
      const d = name === 'cdqe' ? reg(0, 64) : reg(RDX, bits);
      const r = BigInt.asUintN(bitsOf(d), name === 'cdqe' ? signed : signed < 0n ? -1n : 0n);
      c.title = name === 'cdqe' ? 'Widen eax to rax' : `Spread the sign into ${name === 'cqo' ? 'rdx' : 'edx'}`;
      c.pseudo = name === 'cdqe' ? 'rax = sign_extend(eax)' : name === 'cqo' ? 'rdx = rax < 0 ? -1 : 0' : 'edx = eax < 0 ? -1 : 0';
      c.explain = name === 'cdqe' ? 'Copies the sign bit of eax into the upper 32 bits of rax, so a negative int stays negative as a 64-bit number.' : `Fills ${name === 'cqo' ? 'rdx' : 'edx'} with copies of the sign bit of ${name === 'cqo' ? 'rax' : 'eax'}, which makes the two registers together the same signed number at twice the width. A signed division needs it that way.`;
      unit(c, 'sign extend', name === 'cdqe' ? '64-bit {a} = {r}' : 'sign of {a} = {r}', [a], c.val(r, bitsOf(d)));
      c.P(toRegister(c, d, R, c.val(r, bitsOf(d)), 'dst'), upper(d));
    },
  };
}

type Scan = 'bsf' | 'bsr' | 'rep bsf';
function scan(name: Scan): Handler {
  return {
    check: (i) => (i.ops.length === 2 && isWide(i.ops[0]) && gprOrMem(i.ops[1], bitsOf(i.ops[0] as RegOp)) ? null : `"${name}" needs two registers of the same size`),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      const bits = bitsOf(d);
      c.role(d.tok, 'dst', 'destination (a bit position)');
      c.role(s.tok, 'src1', 'value to search');
      const a = source(c, s, bits);
      const low = a.v === 0n ? bits : (a.v & -a.v).toString(2).length - 1;
      const high = a.v.toString(2).length - 1;
      const tz = name === 'rep bsf';
      c.title = name === 'bsr' ? 'Find the highest 1 bit' : 'Find the lowest 1 bit';
      c.pseudo = name === 'bsr' ? '{0} = position of the highest 1 bit of {1}' : tz ? '{0} = number of trailing zeros of {1}' : '{0} = position of the lowest 1 bit of {1}';
      c.explain =
        name === 'bsr'
          ? `Puts the position of the highest 1 bit of ${lower(s)} in ${lower(d)}. 31 (or 63) minus that is the number of leading zeros.`
          : `Puts the position of the lowest 1 bit of ${lower(s)}, which is the number of zeros below it, in ${lower(d)}.${tz ? ' Written "rep bsf", it runs as `tzcnt` on current processors.' : ''}`;
      // `bsf` and `bsr` leave the destination alone when there is no 1 bit; `tzcnt` gives the width.
      const none = a.v === 0n && !tz;
      const r = none ? c.m.X[d.n] & mask(bits) : BigInt(name === 'bsr' ? high : low);
      unit(c, name === 'bsr' ? 'highest 1 bit' : 'lowest 1 bit', 'position in {a} = {r}', [a], c.val(r, bits));
      const f: Flags = tz ? flagsOf(r, bits, a.v === 0n, false) : { ...c.m.flags, z: a.v === 0n ? 1 : 0 };
      c.m.flagsFrom = { text: c.ins.text, kind: 'result', a: a.v, b: 0n, r: a.v, bits };
      c.P(none ? null : toRegister(c, d, R, c.val(r, bits), 'dst'), none ? null : upper(d), ...flagEffects(c, f));
    },
  };
}

const bswap: Handler = {
  check: (i) => (i.ops.length === 1 && isWide(i.ops[0]) ? null : '"bswap" needs a 32-bit or 64-bit register'),
  run(c) {
    const d = c.ins.ops[0] as RegOp;
    const bits = bitsOf(d);
    const a = source(c, d, bits);
    let r = 0n;
    for (let i = 0; i < bits; i += 8) r |= ((a.v >> BigInt(i)) & 0xffn) << BigInt(bits - 8 - i);
    c.role(d.tok, 'dst', 'source and destination');
    c.title = 'Reverse the bytes';
    c.pseudo = '{0} = bytes of {0} in reverse order';
    c.explain = `Reverses the order of the ${bits / 8} bytes of ${lower(d)}, which converts a number between little-endian and big-endian.`;
    unit(c, 'reverse bytes', 'reverse {a} = {r}', [a], c.val(r, bits));
    c.P(toRegister(c, d, R, c.val(r, bits), 'dst'), upper(d));
  },
};

const bt: Handler = {
  check: (i) => (i.ops.length === 2 && isWide(i.ops[0]) && (i.ops[1].k === 'imm' || (isWide(i.ops[1]) && bitsOf(i.ops[1] as RegOp) === bitsOf(i.ops[0] as RegOp))) ? null : '"bt" needs a register and a bit number'),
  run(c) {
    const [d, s] = c.ins.ops as [RegOp, RegOp | ImmOp];
    const bits = bitsOf(d);
    c.role(d.tok, 'src1', 'value');
    c.role(s.tok, 'src2', 'bit number');
    const a = source(c, d, bits);
    const b = source(c, s, bits);
    const pos = b.v % BigInt(bits);
    const bit = (a.v >> pos) & 1n;
    c.title = 'Test one bit';
    c.pseudo = 'CF = bit {1} of {0}';
    c.explain = `Copies bit ${pos} of ${lower(d)} into CF and changes nothing else. A jump on "below" (CF = 1) then asks whether the bit was set, which is how a compiler tests membership in a small set.`;
    unit(c, 'test bit', 'bit {b} of {a} = {r}', [a, b], c.val(bit, bits));
    c.m.flagsFrom = null;
    c.P(...flagEffects(c, { ...c.m.flags, c: Number(bit) }));
  },
};

/** `shld` and `shrd`: shift one register and fill the gap with bits of another. */
function doubleShift(left: boolean): Handler {
  const name = left ? 'shld' : 'shrd';
  return {
    check: (i) => (i.ops.length === 3 && isWide(i.ops[0]) && isWide(i.ops[1]) && bitsOf(i.ops[0] as RegOp) === bitsOf(i.ops[1] as RegOp) && i.ops[2].k === 'imm' ? null : `"${name}" needs two registers and a constant shift amount`),
    run(c) {
      const [d, s, k] = c.ins.ops as [RegOp, RegOp, ImmOp];
      const bits = bitsOf(d);
      const width = BigInt(bits);
      const n = k.v & BigInt(bits - 1);
      c.role(d.tok, 'dst', 'value to shift and destination');
      c.role(s.tok, 'src1', 'where the new bits come from');
      c.role(k.tok, 'src2', `shift by ${n}`);
      const a = source(c, d, bits);
      const b = source(c, s, bits);
      const r = n === 0n ? a.v : (left ? (a.v << n) | (b.v >> (width - n)) : (a.v >> n) | (b.v << (width - n))) & mask(bits);
      c.title = `Shift ${left ? 'left' : 'right'}, filling from another register`;
      c.pseudo = left ? '{0} = ({0}:{1}) << {2}, upper half' : '{0} = ({1}:{0}) >> {2}, lower half';
      c.explain = `Shifts ${lower(d)} ${n} places to the ${left ? 'left' : 'right'}; the places that open up are filled with the ${left ? 'top' : 'bottom'} bits of ${lower(s)}. It shifts a number that is two registers wide.`;
      unit(c, 'double-width shift', left ? `({a} << ${n}) | ({b} >> ${width - n}) = {r}` : `({a} >> ${n}) | ({b} << ${width - n}) = {r}`, [a, b], c.val(r, bits));
      const out: (Effect | null)[] = [toRegister(c, d, R, c.val(r, bits), 'dst'), upper(d)];
      if (n !== 0n) {
        const cf = ((a.v >> (left ? width - n : n - 1n)) & 1n) === 1n;
        const top = (x: bigint): boolean => ((x >> (width - 1n)) & 1n) === 1n;
        out.push(...flagEffects(c, flagsOf(r, bits, cf, n === 1n && top(r) !== top(a.v))));
      }
      c.P(...out);
    },
  };
}

const nop: Handler = {
  check: () => null,
  run(c) {
    c.title = 'Do nothing';
    c.pseudo = '';
    c.explain = 'Does nothing. Compilers and assemblers use it to pad code so that a loop starts at an aligned address.';
  },
};

export const intHandlers: Record<string, Handler> = {
  imul,
  mul,
  div: divide(false),
  idiv: divide(true),
  cdq: signExtend('cdq'),
  cqo: signExtend('cqo'),
  cdqe: signExtend('cdqe'),
  bsf: scan('bsf'),
  bsr: scan('bsr'),
  'rep bsf': scan('rep bsf'),
  bswap,
  bt,
  shld: doubleShift(true),
  shrd: doubleShift(false),
  nop,
};

