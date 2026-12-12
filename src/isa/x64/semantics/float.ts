/** SSE and SSE2 floating point: arithmetic, comparison and conversion, on one lane (`ss`, `sd`) or all of them (`ps`, `pd`). */
import { mask } from '../../../core/machine';
import { laneShape } from '../../../core/lanes';
import type { Flags } from '../../../core/types';
import { type FOp, farith, fcompare, fconvert, floatToInt, fsqrt, intToFloat, x86MinMax } from '../../fp';
import { type Elem, arrOf, compute, readLanes } from '../../vector';
import type { MemOp, RegOp } from '../ast';
import { type Ctx, type Handler, isGpr, isXmm, lower, source, toRegister } from '../common';
import { flagEffects } from './alu';
import { isXmmOrMem, operand, two } from './simd';

interface Form {
  suffix: 'ss' | 'sd' | 'ps' | 'pd';
  bits: 32 | 64;
  packed: boolean;
}
const FORMS: Form[] = [
  { suffix: 'ss', bits: 32, packed: false },
  { suffix: 'sd', bits: 64, packed: false },
  { suffix: 'ps', bits: 32, packed: true },
  { suffix: 'pd', bits: 64, packed: true },
];
const memSize = (f: Form): number => (f.packed ? 16 : f.bits / 8);
const precision = (bits: number): string => (bits === 32 ? 'single precision (32-bit)' : 'double precision (64-bit)');
const scope = (f: Form): string => (f.packed ? `all ${128 / f.bits} lanes side by side` : 'the lowest lane only; the rest of the destination is left as it was');

/** Source and destination lanes that the form works on. */
function pair(c: Ctx, f: Form): { a: Elem[]; b: Elem[]; d: RegOp; s: RegOp | MemOp } {
  const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
  const arr = arrOf(f.bits, true);
  const count = f.packed ? undefined : 1;
  const b = operand(c, s, arr, { count });
  const a = readLanes(c, d.n, arr, false, 0, count);
  c.role(d.tok, 'dst', 'source 1 and destination');
  c.role(s.tok, 'src2', 'source 2');
  return { a, b, d, s };
}

function binary(f: Form, sym: string, title: string, verb: string, op: (a: bigint, b: bigint, bits: number) => bigint): Handler {
  return {
    check: (i) => two(i, memSize(f)),
    run(c) {
      const { a, b, d, s } = pair(c, f);
      c.title = title;
      c.pseudo = f.packed ? `{0}[i] = {0}[i] ${sym} {1}[i]     for each lane` : `{0}[0] = {0}[0] ${sym} {1}[0]`;
      c.explain = `${verb} ${s.k === 'mem' ? 'the value in memory' : lower(s)} and ${lower(d)} as floating-point numbers in ${precision(f.bits)}, on ${scope(f)}.`;
      compute(c, { d: d.n, arr: arrOf(f.bits, true), out: a.map((e, i) => op(e.val.raw, b[i].val.raw, f.bits)), inputs: a.map((e, i) => [e, b[i]]), template: `{a} ${sym} {b} = {r}` });
    },
  };
}

function sqrt(f: Form): Handler {
  return {
    check: (i) => two(i, memSize(f)),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      const arr = arrOf(f.bits, true);
      const a = operand(c, s, arr, { count: f.packed ? undefined : 1 });
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, 'src1', 'source');
      c.title = 'Square root';
      c.pseudo = f.packed ? '{0}[i] = sqrt({1}[i])     for each lane' : '{0}[0] = sqrt({1}[0])';
      c.explain = `Takes the square root of ${scope(f)}, in ${precision(f.bits)}. A negative input gives NaN ("not a number").`;
      compute(c, { d: d.n, arr, out: a.map((e) => fsqrt(e.val.raw, f.bits, 'x86')), inputs: a.map((e) => [e]), template: '√{a} = {r}' });
    },
  };
}

const PREDICATES: Record<string, { sym: string; test: (o: ReturnType<typeof fcompare>) => boolean }> = {
  eq: { sym: '==', test: (o) => o === 'eq' },
  lt: { sym: '<', test: (o) => o === 'lt' },
  le: { sym: '≤', test: (o) => o === 'lt' || o === 'eq' },
  unord: { sym: 'unordered with', test: (o) => o === 'unordered' },
  neq: { sym: '≠', test: (o) => o !== 'eq' },
  nlt: { sym: 'not <', test: (o) => o !== 'lt' },
  nle: { sym: 'not ≤', test: (o) => o !== 'lt' && o !== 'eq' },
  ord: { sym: 'ordered with', test: (o) => o !== 'unordered' },
};

/** `cmpltss`, `cmpeqps` and the rest: each lane becomes all ones or all zeros. */
function compareMask(f: Form, pred: string): Handler {
  const p = PREDICATES[pred];
  return {
    check: (i) => two(i, memSize(f)),
    run(c) {
      const { a, b, d } = pair(c, f);
      c.title = 'Compare floating-point numbers into a mask';
      c.pseudo = f.packed ? `{0}[i] = {0}[i] ${p.sym} {1}[i] ? all ones : 0` : `{0}[0] = {0}[0] ${p.sym} {1}[0] ? all ones : 0`;
      c.explain = `A lane of ${lower(d)} becomes all 1 bits where "first ${p.sym} second" holds and 0 where it does not, on ${scope(f)}. Code then uses that mask with AND and ANDNOT to choose between two values without a jump. All ones reads as NaN in a floating-point view.`;
      compute(c, { d: d.n, arr: arrOf(f.bits), out: a.map((e, i) => (p.test(fcompare(e.val.raw, b[i].val.raw, f.bits)) ? mask(f.bits) : 0n)), inputs: a.map((e, i) => [e, b[i]]), template: `{a} ${p.sym} {b} ? {r}` });
    },
  };
}

/** `ucomiss` and friends: compare two numbers and record the answer in ZF, PF and CF. */
function compareFlags(bits: 32 | 64): Handler {
  return {
    check: (i) => two(i, bits / 8),
    run(c) {
      const f: Form = { suffix: 'ss', bits, packed: false };
      const { a, b, d, s } = pair(c, f);
      c.role(d.tok, 'src1', 'first value');
      c.role(s.tok, 'src2', 'second value');
      const order = fcompare(a[0].val.raw, b[0].val.raw, bits);
      const flags: Flags = { z: order === 'eq' || order === 'unordered' ? 1 : 0, c: order === 'lt' || order === 'unordered' ? 1 : 0, p: order === 'unordered' ? 1 : 0, n: 0, v: 0 };
      c.title = 'Compare floating-point numbers';
      c.pseudo = 'flags = compare({0}, {1})';
      c.explain = `Compares two numbers in ${precision(bits)} and keeps only the flags: ZF = 1 for equal, CF = 1 for less, and all of ZF, PF and CF when one of them is NaN. The jumps after it are the unsigned ones ("above", "below").`;
      c.m.flagsFrom = null;
      c.P({ t: 'formula', lane: 0, label: 'compare', template: '{a} ? {b} = {r}' });
      c.P({ t: 'move', from: a[0].from, to: { k: 'eu', lane: 0, slot: 'a' }, val: a[0].val, role: 'src1' }, { t: 'move', from: b[0].from, to: { k: 'eu', lane: 0, slot: 'b' }, val: b[0].val, role: 'src2' });
      c.P({ t: 'produce', lane: 0, val: { raw: 0n, bits: 1, kind: 'text', text: { lt: 'less', eq: 'equal', gt: 'greater', unordered: 'unordered' }[order] } });
      c.P(...flagEffects(c, flags));
    },
  };
}

/** `cvtsi2ss` and `cvtsi2sd`: a signed integer into the lowest lane. */
function fromInt(bits: 32 | 64): Handler {
  const name = bits === 32 ? 'cvtsi2ss' : 'cvtsi2sd';
  return {
    check: (i) => (i.ops.length === 2 && isXmm(i.ops[0]) && ((isGpr(i.ops[1]) && (i.ops[1].cls === 'r32' || i.ops[1].cls === 'r64')) || (i.ops[1].k === 'mem' && (i.ops[1].size === 4 || i.ops[1].size === 8))) ? null : `"${name}" needs an xmm register and a 32-bit or 64-bit integer`),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      const from = s.k === 'mem' ? s.size * 8 : s.cls === 'r64' ? 64 : 32;
      const a = source(c, s, from);
      c.role(d.tok, 'dst', 'destination (lane 0)');
      c.role(s.tok, 'src1', 'integer');
      c.title = 'Convert an integer to floating point';
      c.pseudo = '{0}[0] = to_float({1})';
      c.explain = `Turns the signed ${from}-bit integer into a number in ${precision(bits)} in the lowest lane of ${lower(d)}, rounding if it has more digits than fit.`;
      compute(c, { d: d.n, arr: arrOf(bits, true), out: [intToFloat(BigInt.asIntN(from, a.v), bits)], inputs: [[a]], template: 'float({a}) = {r}' });
    },
  };
}

/** `cvttss2si` and `cvttsd2si`: the lowest lane, cut off towards zero, into a general register. */
function toInt(bits: 32 | 64): Handler {
  const name = bits === 32 ? 'cvttss2si' : 'cvttsd2si';
  return {
    check: (i) => (i.ops.length === 2 && isGpr(i.ops[0]) && (i.ops[0].cls === 'r32' || i.ops[0].cls === 'r64') && isXmmOrMem(i.ops[1], bits / 8) ? null : `"${name}" needs a general register and a floating-point number`),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      const [a] = operand(c, s, arrOf(bits, true), { count: 1 });
      const to = d.cls === 'r64' ? 64 : 32;
      const r = floatToInt(a.val.raw, bits, to, true, 'x86');
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, 'src1', 'floating-point number');
      c.title = 'Convert floating point to an integer';
      c.pseudo = '{0} = truncate({1}[0])';
      c.explain = `Converts the number to a signed ${to}-bit integer, dropping the fraction (rounding towards zero). NaN and numbers too large give the most negative integer.`;
      c.P({ t: 'formula', lane: 0, label: 'convert to integer', template: 'int({a}) = {r}' });
      c.P({ t: 'move', from: a.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: a.val, role: 'src1' });
      c.P({ t: 'produce', lane: 0, val: c.val(r, to) });
      c.P(toRegister(c, d, { k: 'eu', lane: 0, slot: 'r' }, c.val(r, to), 'dst'), to === 32 ? { t: 'zeroUpper', n: d.n } : null);
    },
  };
}

/** The conversions between the lanes of two vector formats. `count` lanes are converted; `clear` empties the lanes above. */
function convert(from: { arr: string; bits: number }, to: { arr: string }, count: number, clear: boolean, op: (v: bigint) => bigint, what: string): Handler {
  const size = (count * from.bits) / 8;
  return {
    check: (i) => two(i, size),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      const a = operand(c, s, from.arr, { count: count === laneShape(from.arr).n ? undefined : count });
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, 'src1', 'source');
      c.title = 'Convert between number formats';
      c.pseudo = count === 1 ? '{0}[0] = convert({1}[0])' : '{0}[i] = convert({1}[i])';
      c.explain = what;
      compute(c, { d: d.n, arr: to.arr, out: a.map((e) => op(e.val.raw)), inputs: a.map((e) => [e]), template: 'convert({a}) = {r}', clear });
    },
  };
}

const int32 = (v: bigint): bigint => BigInt.asIntN(32, v);

export const floatHandlers: Record<string, Handler> = {
  cvtsi2ss: fromInt(32),
  cvtsi2sd: fromInt(64),
  cvttss2si: toInt(32),
  cvttsd2si: toInt(64),
  ucomiss: compareFlags(32),
  ucomisd: compareFlags(64),
  comiss: compareFlags(32),
  comisd: compareFlags(64),
  cvtss2sd: convert({ arr: '4f', bits: 32 }, { arr: '2f' }, 1, false, (v) => fconvert(v, 32, 64), 'Converts the single-precision number to double precision, which holds it exactly.'),
  cvtsd2ss: convert({ arr: '2f', bits: 64 }, { arr: '4f' }, 1, false, (v) => fconvert(v, 64, 32), 'Converts the double-precision number to single precision, rounding to the nearest value that fits.'),
  cvtps2pd: convert({ arr: '4f', bits: 32 }, { arr: '2f' }, 2, false, (v) => fconvert(v, 32, 64), 'Converts the two lower single-precision lanes to two double-precision numbers.'),
  cvtpd2ps: convert({ arr: '2f', bits: 64 }, { arr: '4f' }, 2, true, (v) => fconvert(v, 64, 32), 'Converts two double-precision numbers to single precision in the two lower lanes and clears the upper ones.'),
  cvtdq2ps: convert({ arr: '4s', bits: 32 }, { arr: '4f' }, 4, false, (v) => intToFloat(int32(v), 32), 'Turns four signed 32-bit integers into four single-precision numbers.'),
  cvtdq2pd: convert({ arr: '4s', bits: 32 }, { arr: '2f' }, 2, false, (v) => intToFloat(int32(v), 64), 'Turns the two lower 32-bit integers into two double-precision numbers.'),
  cvttps2dq: convert({ arr: '4f', bits: 32 }, { arr: '4s' }, 4, false, (v) => floatToInt(v, 32, 32, true, 'x86'), 'Turns four single-precision numbers into signed 32-bit integers, dropping the fractions.'),
  cvttpd2dq: convert({ arr: '2f', bits: 64 }, { arr: '4s' }, 2, true, (v) => floatToInt(v, 64, 32, true, 'x86'), 'Turns two double-precision numbers into signed 32-bit integers in the two lower lanes, dropping the fractions, and clears the upper lanes.'),
};

const ARITH: [string, FOp, string, string, string][] = [
  ['add', 'add', '+', 'Add floating-point numbers', 'Adds'],
  ['sub', 'sub', '−', 'Subtract floating-point numbers', 'Subtracts, second from first,'],
  ['mul', 'mul', '×', 'Multiply floating-point numbers', 'Multiplies'],
  ['div', 'div', '÷', 'Divide floating-point numbers', 'Divides, first by second,'],
];
for (const f of FORMS) {
  for (const [name, op, sym, title, verb] of ARITH) floatHandlers[name + f.suffix] = binary(f, sym, title, verb, (a, b, bits) => farith(op, a, b, bits, 'x86'));
  floatHandlers['min' + f.suffix] = binary(f, 'min', 'Smaller of two floating-point numbers', 'Keeps the smaller of (the second one if they are equal or either is NaN)', (a, b, bits) => x86MinMax(false, a, b, bits));
  floatHandlers['max' + f.suffix] = binary(f, 'max', 'Larger of two floating-point numbers', 'Keeps the larger of (the second one if they are equal or either is NaN)', (a, b, bits) => x86MinMax(true, a, b, bits));
  floatHandlers['sqrt' + f.suffix] = sqrt(f);
  for (const pred of Object.keys(PREDICATES)) floatHandlers[`cmp${pred}${f.suffix}`] = compareMask(f, pred);
}

