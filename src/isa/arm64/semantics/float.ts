/** Floating point on scalar registers (`s0`, `d0`) and on all lanes of a vector: arithmetic, comparison and conversion. */
import { mask } from '../../../core/machine';
import { arrOf } from '../../../core/lanes';
import type { Flags, Val } from '../../../core/types';
import { type FOp, armMinMax, farith, fcompare, fconvert, floatToInt, fma, fromNum, fsqrt, isNaNBits, roundExact, toNum } from '../../fp';
import { type Elem, compute, laneLoc, laneVal, permute, readLanes, show } from '../../vector';
import type { ImmOp, Instruction, Op, RegOp } from '../ast';
import { type Handler, gprLoc, isGpr, readGpr, regBits, writeGpr } from '../common';
import { CT, nowText } from './branch';
import { isElement, isScalar, isVector, lanesOf, lower, same, shapeOf } from './simd';

const isFloatShape = (o: RegOp): boolean => shapeOf(o).bits === 32 || shapeOf(o).bits === 64;
const floatShape =
  (count: number) =>
  (i: Instruction): string | null =>
    same(count)(i) ?? (isFloatShape(i.ops[0] as RegOp) ? null : `"${i.mnem}" needs single- or double-precision operands`);

const precision = (bits: number): string => (bits === 32 ? 'single precision (32-bit)' : 'double precision (64-bit)');
const lanesText = (n: number, bits: number): string => (n === 1 ? `in ${precision(bits)}` : `on ${n} lanes side by side, in ${precision(bits)}`);
const negate = (v: bigint, bits: number): bigint => v ^ (1n << BigInt(bits - 1));
const positive = (v: bigint, bits: number): bigint => v & mask(bits - 1);

// ---- arithmetic -----------------------------------------------------------------------------------------------------

function binary(name: string, sym: string, title: string, verb: string, op: (a: bigint, b: bigint, bits: number) => bigint): Handler {
  return {
    check: (i) => (isElement(i.ops[2]) && i.ops.length === 3 ? (isVector(i.ops[0]) && isVector(i.ops[1]) && isFloatShape(i.ops[0]) ? null : `"${name}" needs matching vector registers`) : floatShape(3)(i)),
    run(c) {
      const [d, a, b] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'first source');
      c.role(b.tok, 'src2', 'second source');
      c.title = title;
      c.pseudo = s.n > 1 ? `{0}[i] = {1}[i] ${sym} ${b.lane !== undefined ? '{2}' : '{2}[i]'}     for each lane` : `{0} = {1} ${sym} {2}`;
      c.explain = `${verb} ${lower(a)} and ${lower(b)} as floating-point numbers ${lanesText(s.n, s.bits)}.`;
      const av = lanesOf(c, a, { float: true });
      const bv = lanesOf(c, b, { float: true, count: s.n });
      compute(c, { d: d.n, arr: arrOf(s.bits, true), clear: true, out: av.map((e, i) => op(e.val.raw, bv[i].val.raw, s.bits)), inputs: av.map((e, i) => [e, bv[i]]), template: `{a} ${sym} {b} = {r}` });
    },
  };
}

function unary(name: string, title: string, template: string, say: string, op: (a: bigint, bits: number) => bigint): Handler {
  return {
    check: floatShape(2),
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'source');
      c.title = title;
      c.pseudo = s.n > 1 ? `{0}[i] = ${name}({1}[i])     for each lane` : `{0} = ${name}({1})`;
      c.explain = `${say} ${lower(a)}, ${lanesText(s.n, s.bits)}.`;
      const av = lanesOf(c, a, { float: true });
      compute(c, { d: d.n, arr: arrOf(s.bits, true), clear: true, out: av.map((e) => op(e.val.raw, s.bits)), inputs: av.map((e) => [e]), template });
    },
  };
}

/** `fmla` and `fmls`: each lane of the destination plus or minus a product, rounded once. */
function fused(name: 'fmla' | 'fmls'): Handler {
  const minus = name === 'fmls';
  return {
    check: (i) => (i.ops.length === 3 && isVector(i.ops[0]) && isVector(i.ops[1]) && (isElement(i.ops[2]) || isVector(i.ops[2])) && isFloatShape(i.ops[0]) ? null : `"${name}" needs vector registers of single or double precision`),
    run(c) {
      const [d, a, b] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      c.role(d.tok, 'dst', 'total and destination');
      c.role(a.tok, 'src1', 'factor');
      c.role(b.tok, 'src2', b.lane !== undefined ? 'factor (the same for every lane)' : 'factor');
      c.title = `Multiply and ${minus ? 'subtract' : 'add'}, lane by lane`;
      c.pseudo = `{0}[i] ${minus ? '−' : '+'}= {1}[i] × ${b.lane !== undefined ? '{2}' : '{2}[i]'}`;
      c.explain = `${minus ? 'Subtracts from' : 'Adds to'} each lane of v${d.n} the product of the matching lanes, ${lanesText(s.n, s.bits)}. The product is not rounded before the ${minus ? 'subtraction' : 'addition'} ("fused"), so the result can differ in the last digit from doing the two steps.`;
      const av = lanesOf(c, a, { float: true });
      const bv = lanesOf(c, b, { float: true, count: s.n });
      const dv = lanesOf(c, d, { float: true });
      compute(c, { d: d.n, arr: arrOf(s.bits, true), clear: true, out: dv.map((e, i) => fma(e.val.raw, minus ? negate(av[i].val.raw, s.bits) : av[i].val.raw, bv[i].val.raw, s.bits)), inputs: dv.map((e, i) => [e, av[i], bv[i]]), template: `{a} ${minus ? '−' : '+'} {b} × {c} = {r}` });
    },
  };
}

/** `fmadd` and its three relatives on scalars: addend ± (first × second). */
function scalarFused(name: 'fmadd' | 'fmsub' | 'fnmadd' | 'fnmsub'): Handler {
  const negProduct = name === 'fmsub' || name === 'fnmadd';
  const negAddend = name === 'fnmadd' || name === 'fnmsub';
  return {
    check: (i) => (i.ops.length === 4 && i.ops.every(isScalar) && same(4)(i) === null && isFloatShape(i.ops[0] as RegOp) ? null : `"${name}" needs four s or four d registers`),
    run(c) {
      const [d, n, m, a] = c.ins.ops as RegOp[];
      const { bits } = shapeOf(d);
      c.role(d.tok, 'dst', 'destination');
      c.role(n.tok, 'src1', 'factor');
      c.role(m.tok, 'src2', 'factor');
      c.role(a.tok, 'src1', negAddend ? 'to be negated and added' : 'to be added');
      c.title = 'Fused multiply and add';
      const template = `${negAddend ? '−' : ''}{c} ${negProduct ? '−' : '+'} {a} × {b} = {r}`;
      c.pseudo = `{0} = ${negAddend ? '−' : ''}{3} ${negProduct ? '−' : '+'} {1} × {2}`;
      c.explain = `Multiplies ${lower(n)} by ${lower(m)} and ${negProduct ? 'subtracts the product from' : 'adds it to'} ${negAddend ? 'the negation of ' : ''}${lower(a)}, rounding only once, ${lanesText(1, bits)}.`;
      const [x] = lanesOf(c, n, { float: true });
      const [y] = lanesOf(c, m, { float: true });
      const [z] = lanesOf(c, a, { float: true });
      const r = fma(negAddend ? negate(z.val.raw, bits) : z.val.raw, negProduct ? negate(x.val.raw, bits) : x.val.raw, y.val.raw, bits);
      compute(c, { d: d.n, arr: arrOf(bits, true), clear: true, out: [r], inputs: [[x, y, z]], template });
    },
  };
}

/** `faddp` to a scalar: the two lanes of a vector added. */
const faddp: Handler = {
  check(i) {
    const [d, a] = i.ops;
    return i.ops.length === 2 && isScalar(d) && isVector(a) && shapeOf(a).n === 2 && regBits(d) === shapeOf(a).bits ? null : '"faddp" needs a scalar register and a vector of two lanes';
  },
  run(c) {
    const [d, a] = c.ins.ops as RegOp[];
    const { bits } = shapeOf(a);
    c.role(d.tok, 'dst', 'destination');
    c.role(a.tok, 'src1', 'source vector');
    c.title = 'Add the two lanes';
    c.pseudo = '{0} = {1}[0] + {1}[1]';
    c.explain = `Adds the two lanes of v${a.n} and puts the total in ${lower(d)}, ${lanesText(1, bits)}.`;
    const av = lanesOf(c, a, { float: true });
    compute(c, { d: d.n, arr: arrOf(bits, true), clear: true, out: [farith('add', av[0].val.raw, av[1].val.raw, bits, 'arm')], inputs: [av], template: '{a} + {b} = {r}' });
  },
};

// ---- comparison -----------------------------------------------------------------------------------------------------

function compareMask(name: string, sym: string, test: (a: bigint, b: bigint, bits: number) => boolean): Handler {
  return {
    check(i) {
      const [d, a, b] = i.ops;
      if (i.ops.length === 3 && b.k === 'imm') return !b.v && !b.f && floatShape(2)({ ...i, ops: [d, a] }) === null ? null : `"${name}" compares with a register or with #0.0`;
      return floatShape(3)(i);
    },
    run(c) {
      const [d, a, b] = c.ins.ops as [RegOp, RegOp, RegOp | ImmOp];
      const s = shapeOf(d);
      c.role(d.tok, 'dst', 'destination (a mask)');
      c.role(a.tok, 'src1', 'first value');
      c.role(b.tok, 'src2', 'second value');
      c.title = 'Compare floating-point lanes into a mask';
      c.pseudo = `{0}[i] = {1}[i] ${sym} ${b.k === 'imm' ? '0' : '{2}[i]'} ? all ones : 0`;
      c.explain = `Each lane of the destination becomes all 1 bits where "${lower(a)} ${sym} ${b.k === 'imm' ? '0' : lower(b)}" holds and 0 where it does not (NaN never does), ${lanesText(s.n, s.bits)}. A \`bsl\` or \`bit\` after it chooses between two values with that mask.`;
      const av = lanesOf(c, a, { float: true });
      const bv: Elem[] = b.k === 'imm' ? av.map(() => ({ from: { k: 'imm', tok: b.tok }, val: laneVal(c, 0n, s.bits, true) })) : lanesOf(c, b, { float: true });
      compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, out: av.map((e, i) => (test(e.val.raw, bv[i].val.raw, s.bits) ? mask(s.bits) : 0n)), inputs: av.map((e, i) => [e, bv[i]]), template: `{a} ${sym} {b} ? {r}` });
    },
  };
}

/** `fcmp` and `fcmpe`: compare two numbers and set the flags. */
const fcmp: Handler = {
  check(i) {
    const [a, b] = i.ops;
    const ok = i.ops.length === 2 && isScalar(a) && (a.cls === 's' || a.cls === 'd') && (b.k === 'imm' ? !b.v && !b.f : isScalar(b) && b.cls === a.cls);
    return ok ? null : `"${i.mnem}" needs two s or two d registers, or a register and #0.0`;
  },
  run(c) {
    const [a, b] = c.ins.ops as [RegOp, RegOp | ImmOp];
    const { bits } = shapeOf(a);
    c.role(a.tok, 'src1', 'first value');
    c.role(b.tok, 'src2', 'second value');
    const [x] = lanesOf(c, a, { float: true });
    const y: Elem = b.k === 'imm' ? { from: { k: 'imm', tok: b.tok }, val: laneVal(c, 0n, bits, true) } : lanesOf(c, b, { float: true })[0];
    const order = fcompare(x.val.raw, y.val.raw, bits);
    const f: Flags = { lt: { n: 1, z: 0, c: 0, v: 0 }, eq: { n: 0, z: 1, c: 1, v: 0 }, gt: { n: 0, z: 0, c: 1, v: 0 }, unordered: { n: 0, z: 0, c: 1, v: 1 } }[order];
    c.title = 'Compare floating-point numbers';
    c.pseudo = 'flags = compare({0}, {1})';
    c.explain = `Compares two numbers in ${precision(bits)} and keeps only the flags. If one of them is NaN they are "unordered", which sets C and V.`;
    c.m.flags = f;
    c.m.flagsFrom = null;
    c.flagsOut = true;
    c.P({ t: 'formula', lane: 0, label: 'compare', template: '{a} ? {b} = {r}' });
    c.P({ t: 'move', from: x.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: x.val, role: 'src1' }, { t: 'move', from: y.from, to: { k: 'eu', lane: 0, slot: 'b' }, val: y.val, role: 'src2' });
    c.P({ t: 'produce', lane: 0, val: { raw: 0n, bits: 1, kind: 'text', text: { lt: 'less', eq: 'equal', gt: 'greater', unordered: 'unordered' }[order] } });
    c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: { k: 'flags' }, val: { raw: BigInt(f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 4, kind: 'flags', text: nowText(f) }, role: 'flags' }, { t: 'flags', mode: 'write', flags: f });
  },
};

const fcsel: Handler = {
  check: (i) => (i.ops.length === 3 && i.ops.every(isScalar) && same(3)(i) === null ? null : '"fcsel" needs three s or three d registers and a condition'),
  run(c) {
    const [d, a, b] = c.ins.ops as RegOp[];
    const { bits } = shapeOf(d);
    const cond = c.ins.ccond!;
    const info = CT[cond];
    const f = c.m.flags;
    const holds = info.test(f);
    c.role(d.tok, 'dst', 'destination');
    c.role(a.tok, 'src1', 'used if true');
    c.role(b.tok, 'src2', 'used if false');
    c.role(c.ins.tokens.length - 1, 'flags', `condition: ${info.n}`);
    c.flagsIn = true;
    c.title = `Choose by condition: ${info.n}`;
    c.pseudo = `{0} = ${cond} ? {1} : {2}`;
    c.explain = `Reads the flags${c.m.flagsFrom ? ` that \`${c.m.flagsFrom.text}\` set` : ''}. "${cond}" (${info.n}, true when ${info.rule}) is ${holds ? 'true' : 'false'}, so ${lower(d)} gets ${lower(holds ? a : b)}.`;
    c.P({ t: 'formula', lane: 0, label: `condition "${cond}"`, template: `{a} ⇒ ${info.rule}?  {r}` });
    c.P({ t: 'flags', mode: 'read', flags: f }, { t: 'move', from: { k: 'flags' }, to: { k: 'eu', lane: 0, slot: 'a' }, val: { raw: BigInt(f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 4, kind: 'flags', text: nowText(f) } satisfies Val, role: 'flags' });
    c.P({ t: 'produce', lane: 0, val: { raw: holds ? 1n : 0n, bits: 1, kind: 'text', text: holds ? 'true' : 'false' } });
    const [e] = lanesOf(c, holds ? a : b, { float: true });
    permute(c, { d: d.n, arr: arrOf(bits, true), clear: true, items: [e] }, holds ? 'src1' : 'src2');
  },
};

// ---- conversion -----------------------------------------------------------------------------------------------------

const fcvt: Handler = {
  check(i) {
    const [d, a] = i.ops;
    return i.ops.length === 2 && isScalar(d) && isScalar(a) && ((d.cls === 's' && a.cls === 'd') || (d.cls === 'd' && a.cls === 's')) ? null : '"fcvt" converts between s and d registers';
  },
  run(c) {
    const [d, a] = c.ins.ops as RegOp[];
    const to = shapeOf(d).bits;
    const from = shapeOf(a).bits;
    c.role(d.tok, 'dst', 'destination');
    c.role(a.tok, 'src1', 'source');
    c.title = `Convert to ${to === 64 ? 'double' : 'single'} precision`;
    c.pseudo = '{0} = convert({1})';
    c.explain = to === 64 ? 'Converts a single-precision number to double precision, which holds it exactly.' : 'Converts a double-precision number to single precision, rounding to the nearest value that fits.';
    const [e] = lanesOf(c, a, { float: true });
    compute(c, { d: d.n, arr: arrOf(to, true), clear: true, out: [fconvert(e.val.raw, from, to)], inputs: [[e]], template: 'convert({a}) = {r}' });
  },
};

/** The `#n` of a fixed-point conversion: the integer counts units of 1 / 2^n. */
const fraction = (o: Op | undefined): number => (o?.k === 'imm' ? Number(o.v) : 0);
const fractionShape = (name: string, i: Instruction): string | null => {
  const k = i.ops[2];
  if (i.ops.length === 2) return null;
  return i.ops.length === 3 && k.k === 'imm' && k.v >= 1n && k.v <= BigInt(shapeOf(i.ops[0] as RegOp).bits) ? null : `"${name}" takes two operands and optionally a number of fraction bits`;
};

/** `fcvtzs`/`fcvtzu`: to an integer, cutting off the fraction. The destination is a general or a vector register. */
function toInt(name: 'fcvtzs' | 'fcvtzu'): Handler {
  const signed = name === 'fcvtzs';
  return {
    check(i) {
      const [d, a] = i.ops;
      const bad = fractionShape(name, i);
      if (bad) return bad;
      if (isGpr(d as Op)) return isScalar(a) && (a.cls === 's' || a.cls === 'd') ? null : `"${name}" converts an s or d register`;
      return floatShape(2)({ ...i, ops: [d, a] });
    },
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      const s = shapeOf(a);
      const to = isGpr(d as Op) ? regBits(d) : s.bits;
      const n = fraction(c.ins.ops[2]);
      if (n) c.role(c.ins.ops[2].tok, 'src2', `${n} fraction bits`);
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'floating-point number');
      c.title = 'Convert floating point to an integer';
      c.pseudo = s.n > 1 ? '{0}[i] = truncate({1}[i])' : '{0} = truncate({1})';
      c.explain = `Converts to ${signed ? 'signed' : 'unsigned'} ${to}-bit integers, dropping the fraction (rounding towards zero). Numbers out of range give the nearest end of the range, and NaN gives 0.${n ? ` The number is first multiplied by ${2 ** n}, so the integer counts ${2 ** n}ths.` : ''}`;
      const av = lanesOf(c, a, { float: true });
      // Scaling in double precision is exact for every single-precision number and, short of overflow, for every double.
      const out = av.map((e) => (n && !isNaNBits(e.val.raw, s.bits) ? floatToInt(fromNum(toNum(e.val.raw, s.bits) * 2 ** n, 64), 64, to, signed, 'arm') : floatToInt(e.val.raw, s.bits, to, signed, 'arm')));
      if (!isGpr(d as Op)) {
        compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, unsigned: !signed, out, inputs: av.map((e) => [e]), template: 'int({a}) = {r}' });
        return;
      }
      c.P({ t: 'formula', lane: 0, label: 'convert to integer', template: 'int({a}) = {r}' });
      c.P({ t: 'move', from: av[0].from, to: { k: 'eu', lane: 0, slot: 'a' }, val: av[0].val, role: 'src1' });
      c.P({ t: 'produce', lane: 0, val: c.val(out[0], to) });
      writeGpr(c.m, d, out[0]);
      c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(d), val: c.val(out[0], to), role: 'dst' }, d.cls === 'w' && !d.zr ? { t: 'zeroUpper', n: d.n } : null);
    },
  };
}

/** `scvtf`/`ucvtf`: an integer, from a general or a vector register, to floating point. */
function fromInt(name: 'scvtf' | 'ucvtf'): Handler {
  const signed = name === 'scvtf';
  return {
    check(i) {
      const [d, a] = i.ops;
      const bad = fractionShape(name, i);
      if (bad) return bad;
      if (isGpr(a)) return isScalar(d) && (d.cls === 's' || d.cls === 'd') ? null : `"${name}" converts into an s or d register`;
      return floatShape(2)({ ...i, ops: [d, a] });
    },
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      const from = isGpr(a) ? regBits(a) : s.bits;
      const n = fraction(c.ins.ops[2]);
      if (n) c.role(c.ins.ops[2].tok, 'src2', `${n} fraction bits`);
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'integer');
      c.title = 'Convert an integer to floating point';
      c.pseudo = s.n > 1 ? '{0}[i] = to_float({1}[i])' : '{0} = to_float({1})';
      c.explain = `Turns ${signed ? 'signed' : 'unsigned'} ${from}-bit integers into numbers ${lanesText(s.n, s.bits)}, rounding when there are more digits than fit.${n ? ` The integer counts ${2 ** n}ths, so the result is divided by ${2 ** n}.` : ''}`;
      const av: Elem[] = isGpr(a) ? [{ from: gprLoc(a), val: c.val(readGpr(c.m, a), from) }] : lanesOf(c, a, { unsigned: !signed });
      compute(c, { d: d.n, arr: arrOf(s.bits, true), clear: true, out: av.map((e) => roundExact(signed ? BigInt.asIntN(from, e.val.raw) : e.val.raw, -n, s.bits)), inputs: av.map((e) => [e]), template: 'float({a}) = {r}' });
    },
  };
}

// ---- fmov -----------------------------------------------------------------------------------------------------------

/** `fmov`: bits between registers without conversion, or a constant into a floating-point register. */
const fmov: Handler = {
  check(i) {
    const [d, s] = i.ops;
    const bad = '"fmov" copies between matching w/s or x/d registers, or puts a constant in an s, d or vector register';
    if (i.ops.length !== 2) return bad;
    const fp = (o: Op): o is RegOp => isScalar(o) && (o.cls === 's' || o.cls === 'd');
    const pairs = (g: Op, f: Op): boolean => isGpr(g) && fp(f) && (g.cls === 'w') === (f.cls === 's');
    if (s.k === 'imm') return (fp(d) || (isVector(d) && isFloatShape(d))) && (s.f !== undefined || s.v === 0n) ? null : bad;
    if (pairs(d, s) || pairs(s, d) || (fp(d) && fp(s) && d.cls === s.cls)) return null;
    if (isGpr(d) && d.cls === 'x' && isElement(s) && shapeOf(s).bits === 64) return null;
    if (isElement(d) && shapeOf(d).bits === 64 && isGpr(s) && s.cls === 'x') return null;
    return bad;
  },
  run(c) {
    const [d, s] = c.ins.ops as [RegOp, RegOp | ImmOp];
    c.pseudo = '{0} = {1}';
    if (s.k === 'imm') {
      const shape = shapeOf(d);
      const v = fromNum(s.f ?? 0, shape.bits);
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, 'src1', 'constant');
      c.title = 'Put a floating-point constant in a register';
      c.explain = `Writes the constant ${s.f ?? 0} in ${precision(shape.bits)} into ${shape.n > 1 ? `all ${shape.n} lanes of ` : ''}${lower(d)}. Only a few simple constants fit inside an instruction; others are loaded from memory.`;
      const item: Elem = { from: { k: 'imm', tok: s.tok }, val: laneVal(c, v, shape.bits, true) };
      permute(c, { d: d.n, arr: arrOf(shape.bits, true), clear: true, items: Array<Elem>(shape.n).fill(item) });
      return;
    }
    c.role(d.tok, 'dst', 'destination');
    if (isGpr(d as Op)) {
      const bits = d.cls === 'w' ? 32 : 64;
      const lane = s.lane ?? 0;
      c.role(s.tok, 'src1', `source (lane ${lane} of v${s.n})`);
      c.title = 'Copy from a vector register to a general register';
      c.explain = `Copies the ${bits} bits of ${lower(s)} (${lane ? 'the upper half' : 'the bottom'} of v${s.n}) into ${lower(d)}, bit for bit. Despite the "f", no floating-point maths happens here. It just moves bits from the vector registers to the general-purpose ones.`;
      const now = c.m.arr[s.n];
      const [e] = readLanes(c, s.n, arrOf(bits, now === arrOf(bits, true)), false, lane, 1);
      writeGpr(c.m, d, e.val.raw);
      c.P({ t: 'move', from: e.from, to: gprLoc(d), val: c.val(e.val.raw, bits), role: 'src1' }, d.cls === 'w' && !d.zr ? { t: 'zeroUpper', n: d.n } : null);
      return;
    }
    if (isGpr(s as Op)) {
      const bits = s.cls === 'w' ? 32 : 64;
      c.role(s.tok, 'src1', 'source');
      c.title = 'Copy from a general register to a vector register';
      c.explain = `Copies the bits of ${lower(s)} into ${lower(d)} without converting them${d.lane === undefined ? `; the rest of v${d.n} is cleared` : ''}.`;
      const item: Elem = { from: gprLoc(s), val: c.val(readGpr(c.m, s), bits) };
      if (d.lane === undefined) return permute(c, { d: d.n, arr: arrOf(bits), clear: true, items: [item] });
      show(c, d.n, arrOf(bits));
      c.m.setLane(d.n, d.lane, bits, item.val.raw);
      c.P({ t: 'move', from: item.from, to: laneLoc(d.n, d.lane, bits), val: item.val, role: 'src1' });
      return;
    }
    const { bits } = shapeOf(d);
    c.role(s.tok, 'src1', 'source');
    c.title = 'Copy a floating-point register';
    c.explain = `Copies ${lower(s)} into ${lower(d)} and clears the rest of v${d.n}.`;
    const [e] = lanesOf(c, s, { float: true });
    permute(c, { d: d.n, arr: arrOf(bits, true), clear: true, items: [e] });
  },
};

// ---- the table ------------------------------------------------------------------------------------------------------

const arithmetic = (op: FOp) => (a: bigint, b: bigint, bits: number): bigint => farith(op, a, b, bits, 'arm');
const holds = (orders: string[]) => (a: bigint, b: bigint, bits: number): boolean => orders.includes(fcompare(a, b, bits));

export const floatHandlers: Record<string, Handler> = {
  fadd: binary('fadd', '+', 'Add floating-point numbers', 'Adds', arithmetic('add')),
  fsub: binary('fsub', '−', 'Subtract floating-point numbers', 'Subtracts, second from first,', arithmetic('sub')),
  fmul: binary('fmul', '×', 'Multiply floating-point numbers', 'Multiplies', arithmetic('mul')),
  fdiv: binary('fdiv', '÷', 'Divide floating-point numbers', 'Divides, first by second,', arithmetic('div')),
  fnmul: binary('fnmul', '× −', 'Multiply and negate', 'Multiplies and then changes the sign of the product of', (a, b, w) => negate(farith('mul', a, b, w, 'arm'), w)),
  fabd: binary('fabd', '|−|', 'Absolute difference', 'Takes the absolute difference of', (a, b, w) => {
    const r = farith('sub', a, b, w, 'arm');
    return positive(r, w);
  }),
  fmax: binary('fmax', 'max', 'Larger of two floating-point numbers', 'Keeps the larger of (NaN if either is NaN)', (a, b, w) => armMinMax(true, false, a, b, w)),
  fmin: binary('fmin', 'min', 'Smaller of two floating-point numbers', 'Keeps the smaller of (NaN if either is NaN)', (a, b, w) => armMinMax(false, false, a, b, w)),
  fmaxnm: binary('fmaxnm', 'max', 'Larger number of two', 'Keeps the larger of (a number wins over a NaN)', (a, b, w) => armMinMax(true, true, a, b, w)),
  fminnm: binary('fminnm', 'min', 'Smaller number of two', 'Keeps the smaller of (a number wins over a NaN)', (a, b, w) => armMinMax(false, true, a, b, w)),
  fabs: unary('fabs', 'Absolute value', '|{a}| = {r}', 'Takes the absolute value of', positive),
  fneg: unary('fneg', 'Negate', '−{a} = {r}', 'Changes the sign of', negate),
  fsqrt: unary('fsqrt', 'Square root', '√{a} = {r}', 'Takes the square root of', (a, w) => (isNaNBits(a, w) ? a | (1n << (w === 32 ? 22n : 51n)) : fsqrt(a, w, 'arm'))),
  fmla: fused('fmla'),
  fmls: fused('fmls'),
  fmadd: scalarFused('fmadd'),
  fmsub: scalarFused('fmsub'),
  fnmadd: scalarFused('fnmadd'),
  fnmsub: scalarFused('fnmsub'),
  faddp,
  fcmeq: compareMask('fcmeq', '==', holds(['eq'])),
  fcmgt: compareMask('fcmgt', '>', holds(['gt'])),
  fcmge: compareMask('fcmge', '≥', holds(['gt', 'eq'])),
  fcmlt: compareMask('fcmlt', '<', holds(['lt'])),
  fcmle: compareMask('fcmle', '≤', holds(['lt', 'eq'])),
  fcmp,
  fcmpe: fcmp,
  fcsel,
  fcvt,
  fcvtzs: toInt('fcvtzs'),
  fcvtzu: toInt('fcvtzu'),
  scvtf: fromInt('scvtf'),
  ucvtf: fromInt('ucvtf'),
  fmov,
};

