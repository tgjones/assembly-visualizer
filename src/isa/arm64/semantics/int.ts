/** Shifts, bit fields, multiplication, division, bit counting, widening and conditional selection. */
import { mask } from '../../../core/machine';
import type { Effect, Flags, Val } from '../../../core/types';
import type { ImmOp, Instruction, Op, RegOp } from '../ast';
import { type Ctx, type Handler, fmtImm, gprLoc, hex, isGpr, readGpr, writeGpr } from '../common';
import { CT, nowText } from './branch';

const bitsOfReg = (r: RegOp): number => (r.cls === 'w' ? 32 : 64);
const lower = (o: Op): string => o.text.toLowerCase();
const sx = (v: bigint, bits: number): bigint => BigInt.asIntN(bits, v);

const OPERAND_NAMES: Record<string, string> = { x: 'an x register', w: 'a w register', r: 'an x or w register', i: 'a constant' };

/** A shape check: `shape` names each operand as x, w, r (either), i (immediate) or any of these joined by "|". */
const shaped =
  (...shape: string[]) =>
  (i: Instruction): string | null => {
    const fits = (o: Op, s: string): boolean => s.split('|').some((k) => (k === 'i' ? o.k === 'imm' : isGpr(o) && (k === 'r' || o.cls === k)));
    const ok = i.ops.length === shape.length && i.ops.every((o, n) => fits(o, shape[n]));
    // Operands named "r" share one width.
    const widths = new Set(i.ops.filter((o, n): o is RegOp => shape[n]?.includes('r') && isGpr(o)).map((o) => o.cls));
    return ok && widths.size <= 1 ? null : `"${i.mnem}" needs ${shape.map((s) => s.split('|').map((k) => OPERAND_NAMES[k]).join(' or ')).join(', ')}`;
  };

interface Input {
  op: RegOp | ImmOp;
  label: string;
}
interface Spec {
  title: string;
  label: string;
  /** With {a}, {b}, {c} for the inputs in order and {r} for the result. */
  template: string;
  pseudo: string;
  explain: string;
  note?: string;
  inputs: Input[];
  /** The result, from the register values (truncated to their own width). */
  value: (v: bigint[]) => bigint;
  d: RegOp;
}

/** Inputs into the execution unit, one formula, the result into the destination register. */
function unit(c: Ctx, s: Spec): void {
  const bits = bitsOfReg(s.d);
  c.role(s.d.tok, 'dst', 'destination');
  s.inputs.forEach((x, i) => c.role(x.op.tok, i ? 'src2' : 'src1', x.label));
  const values = s.inputs.map((x) => (x.op.k === 'imm' ? x.op.v : readGpr(c.m, x.op)));
  const r = BigInt.asUintN(bits, s.value(values));
  c.title = s.title;
  c.pseudo = s.pseudo;
  c.explain = s.explain;
  c.note = s.note ?? '';
  c.P({ t: 'formula', lane: 0, label: s.label, template: s.template });
  c.P(
    ...s.inputs.map((x, i): Effect => {
      const val: Val = x.op.k === 'imm' ? c.val(x.op.v, 64, fmtImm(x.op.v)) : c.val(values[i], bitsOfReg(x.op));
      return { t: 'move', from: x.op.k === 'imm' ? { k: 'imm', tok: x.op.tok } : gprLoc(x.op), to: { k: 'eu', lane: 0, slot: 'abc'[i] }, val, role: i ? 'src2' : 'src1' };
    }),
  );
  c.P({ t: 'produce', lane: 0, val: c.val(r, bits) });
  if (s.d.zr) return;
  writeGpr(c.m, s.d, r);
  c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(s.d), val: c.val(r, bits), role: 'dst' }, s.d.cls === 'w' ? { t: 'zeroUpper', n: s.d.n } : null);
}

// ---- shifts and bit fields ----------------------------------------------------------------------------------------

type Shift = 'lsl' | 'lsr' | 'asr' | 'ror';
const SHIFTS: Record<Shift, { title: string; sym: string; what: (a: string, n: string) => string }> = {
  lsl: { title: 'Shift left', sym: '<<', what: (a, n) => `Moves every bit of ${a} ${n} places to the left and fills with zeros, which multiplies it by 2 to the power of ${n}. Compilers use it to turn an element index into a byte offset.` },
  lsr: { title: 'Shift right', sym: '>>', what: (a, n) => `Moves every bit of ${a} ${n} places to the right and fills with zeros, which divides it by 2 to the power of ${n} and drops the remainder. Compilers use it to count how many groups fit in a length.` },
  asr: { title: 'Shift right, keeping the sign', sym: '>>', what: (a, n) => `Moves every bit of ${a} ${n} places to the right and fills with copies of the sign bit, so a negative number stays negative: it divides, rounding down.` },
  ror: { title: 'Rotate right', sym: 'ror', what: (a, n) => `Moves every bit of ${a} ${n} places to the right; the bits that fall off come back in at the top.` },
};
const shiftValue = (kind: Shift, v: bigint, n: bigint, bits: number): bigint => {
  const w = BigInt(bits);
  const by = BigInt.asUintN(64, n) % w;
  if (kind === 'lsl') return v << by;
  if (kind === 'lsr') return v >> by;
  if (kind === 'asr') return sx(v, bits) >> by;
  return (v >> by) | (v << ((w - by) % w));
};

function shift(kind: Shift): Handler {
  const check = shaped('r', 'r', 'r|i');
  const info = SHIFTS[kind];
  return {
    check(i) {
      const s = i.ops[2];
      const bad = check(i);
      if (bad) return `"${kind}" needs two matching x/w registers and a shift amount`;
      return s.k === 'imm' && (s.v < 0n || s.v >= BigInt(bitsOfReg(i.ops[0] as RegOp))) ? `"${kind}" cannot shift by ${s.v} bits` : null;
    },
    run(c) {
      const [d, n, s] = c.ins.ops as [RegOp, RegOp, RegOp | ImmOp];
      const bits = bitsOfReg(d);
      const amount = s.k === 'imm' ? fmtImm(s.v) : lower(s);
      unit(c, {
        d,
        title: info.title,
        label: info.title.toLowerCase(),
        template: `{a} ${info.sym} {b} = {r}`,
        pseudo: `{0} = {1} ${info.sym} {2}`,
        explain: info.what(lower(n), amount) + (s.k === 'reg' ? ` Only the low ${bits === 32 ? 5 : 6} bits of ${amount} count.` : ''),
        inputs: [{ op: n, label: 'value to shift' }, { op: s, label: `shift amount` }],
        value: ([a, b]) => shiftValue(kind, a, b, bits),
      });
    },
  };
}

const extr: Handler = {
  check(i) {
    const bad = shaped('r', 'r', 'r', 'i')(i);
    if (bad) return bad;
    const k = i.ops[3] as ImmOp;
    return k.v >= 0n && k.v < BigInt(bitsOfReg(i.ops[0] as RegOp)) ? null : `"extr" cannot shift by ${k.v} bits`;
  },
  run(c) {
    const [d, hi, lo, k] = c.ins.ops as [RegOp, RegOp, RegOp, ImmOp];
    const bits = bitsOfReg(d);
    unit(c, {
      d,
      title: 'Take bits from two registers',
      label: 'double-width shift',
      template: `({a} << ${BigInt(bits) - k.v}) | ({b} >> {c}) = {r}`,
      pseudo: '{0} = ({1}:{2}) >> {3}, lower half',
      explain: `Puts ${lower(hi)} and ${lower(lo)} end to end as one number of double width, shifts it right by ${k.v}, and keeps the lower half.`,
      inputs: [{ op: hi, label: 'upper half' }, { op: lo, label: 'lower half' }, { op: k, label: `shift right by ${k.v}` }],
      value: ([a, b, n]) => ((a << BigInt(bits)) | b) >> n,
    });
  },
};

type Field = 'ubfx' | 'sbfx' | 'ubfiz' | 'sbfiz' | 'bfi' | 'bfxil';
function bitfield(kind: Field): Handler {
  const check = shaped('r', 'r', 'i', 'i');
  return {
    check(i) {
      const bad = check(i);
      if (bad) return bad;
      const [d, , lsb, width] = i.ops as [RegOp, RegOp, ImmOp, ImmOp];
      return lsb.v >= 0n && width.v >= 1n && lsb.v + width.v <= BigInt(bitsOfReg(d)) ? null : `The bit field of "${kind}" does not fit in the register`;
    },
    run(c) {
      const [d, n, lsb, width] = c.ins.ops as [RegOp, RegOp, ImmOp, ImmOp];
      const m = (1n << width.v) - 1n;
      const at = lsb.v;
      const old = readGpr(c.m, d);
      const signed = kind === 'sbfx' || kind === 'sbfiz';
      const take = (v: bigint): bigint => (signed ? sx(v, Number(width.v)) : v);
      const extract = kind === 'ubfx' || kind === 'sbfx' || kind === 'bfxil';
      const value = (a: bigint): bigint => {
        const field = extract ? (a >> at) & m : a & m;
        if (kind === 'bfxil') return (old & ~m) | field;
        if (kind === 'bfi') return (old & ~(m << at)) | (field << at);
        return extract ? take(field) : take(field) << at;
      };
      const keeps = kind === 'bfi' || kind === 'bfxil';
      const A = lower(n);
      const D = lower(d);
      unit(c, {
        d,
        title: keeps ? 'Insert a bit field' : extract ? 'Extract a bit field' : 'Place a bit field',
        label: `${width.v} bits ${extract ? 'from' : 'to'} bit ${at}`,
        template: extract ? `bits ${at}…${at + width.v - 1n} of {a} = {r}` : `low ${width.v} bits of {a} << ${at} = {r}`,
        pseudo: extract ? '{0} = ({1} >> {2}) & ((1 << {3}) − 1)' : '{0} = ({1} & ((1 << {3}) − 1)) << {2}',
        explain:
          (extract ? `Takes ${width.v} bits of ${A}, starting at bit ${at}, and puts them at the bottom of ${D}.` : `Takes the lowest ${width.v} bits of ${A} and puts them in ${D} starting at bit ${at}.`) +
          (keeps ? ` The other bits of ${D} stay as they were.` : signed ? ` The bits above are copies of the field's top bit, so it keeps its sign.` : ' All other bits become 0.'),
        inputs: [{ op: n, label: 'source' }],
        value: ([a]) => value(a),
      });
    },
  };
}

// ---- multiply and divide -------------------------------------------------------------------------------------------

/** `madd`, `msub` and, without the third input, `mul` and `mneg`. */
function multiply(name: 'mul' | 'mneg' | 'madd' | 'msub'): Handler {
  const four = name === 'madd' || name === 'msub';
  const minus = name === 'msub' || name === 'mneg';
  return {
    check: shaped(...(four ? ['r', 'r', 'r', 'r'] : ['r', 'r', 'r'])),
    run(c) {
      const [d, n, m, a] = c.ins.ops as RegOp[];
      const product = `${lower(n)} × ${lower(m)}`;
      unit(c, {
        d,
        title: four ? (minus ? 'Multiply and subtract' : 'Multiply and add') : minus ? 'Multiply and negate' : 'Multiply',
        label: four ? (minus ? 'multiply-subtract' : 'multiply-add') : 'multiply',
        template: four ? `{c} ${minus ? '−' : '+'} {a} × {b} = {r}` : `${minus ? '−' : ''}{a} × {b} = {r}`,
        pseudo: four ? `{0} = {3} ${minus ? '−' : '+'} {1} × {2}` : `{0} = ${minus ? '−' : ''}{1} × {2}`,
        explain: four ? `${lower(d)} = ${lower(a)} ${minus ? '−' : '+'} ${product}, keeping the low bits, all in one instruction.${minus ? ' After a division this computes the remainder.' : ''}` : `Multiplies ${lower(n)} by ${lower(m)}${minus ? ', changes the sign,' : ''} and keeps the low bits of the product.`,
        note: four ? '' : `\`${name}\` is \`${minus ? 'msub' : 'madd'}\` with the zero register.`,
        inputs: [{ op: n, label: 'factor' }, { op: m, label: 'factor' }, ...(four ? [{ op: a, label: minus ? 'subtract from' : 'add to' }] : [])],
        value: ([x, y, z = 0n]) => (minus ? z - x * y : z + x * y),
      });
    },
  };
}

/** `smull`, `umaddl` and the rest: two 32-bit factors, a 64-bit result. */
function multiplyLong(name: 'smull' | 'umull' | 'smaddl' | 'umaddl' | 'smsubl' | 'umsubl' | 'smnegl' | 'umnegl'): Handler {
  const signed = name.startsWith('s');
  const four = name.endsWith('addl') || name.endsWith('subl');
  const minus = name.endsWith('subl') || name.endsWith('negl');
  const wide = (v: bigint): bigint => (signed ? sx(v, 32) : v);
  return {
    check: shaped(...(four ? ['x', 'w', 'w', 'x'] : ['x', 'w', 'w'])),
    run(c) {
      const [d, n, m, a] = c.ins.ops as RegOp[];
      unit(c, {
        d,
        title: `Multiply 32-bit numbers into 64 bits${four ? (minus ? ' and subtract' : ' and add') : ''}`,
        label: `${signed ? 'signed' : 'unsigned'} long multiply`,
        template: four ? `{c} ${minus ? '−' : '+'} {a} × {b} = {r}` : `${minus ? '−' : ''}{a} × {b} = {r}`,
        pseudo: four ? `{0} = {3} ${minus ? '−' : '+'} {1} × {2}` : `{0} = ${minus ? '−' : ''}{1} × {2}`,
        explain: `Multiplies the two 32-bit numbers as ${signed ? 'signed' : 'unsigned'} values and keeps all 64 bits of the product${four ? `, then ${minus ? 'subtracts it from' : 'adds it to'} ${lower(a)}` : ''}. Compilers use the top half to divide by a constant without a slow division.`,
        inputs: [{ op: n, label: 'factor' }, { op: m, label: 'factor' }, ...(four ? [{ op: a, label: minus ? 'subtract from' : 'add to' }] : [])],
        value: ([x, y, z = 0n]) => (minus ? z - wide(x) * wide(y) : z + wide(x) * wide(y)),
      });
    },
  };
}

function multiplyHigh(name: 'smulh' | 'umulh'): Handler {
  const signed = name === 'smulh';
  const wide = (v: bigint): bigint => (signed ? sx(v, 64) : v);
  return {
    check: shaped('x', 'x', 'x'),
    run(c) {
      const [d, n, m] = c.ins.ops as RegOp[];
      unit(c, {
        d,
        title: 'High half of a product',
        label: `${signed ? 'signed' : 'unsigned'} multiply high`,
        template: '({a} × {b}) >> 64 = {r}',
        pseudo: '{0} = ({1} × {2}) >> 64',
        explain: `Multiplies two 64-bit ${signed ? 'signed' : 'unsigned'} numbers into 128 bits and keeps only the upper 64. Compilers use it to divide by a constant without a slow division.`,
        inputs: [{ op: n, label: 'factor' }, { op: m, label: 'factor' }],
        value: ([x, y]) => (wide(x) * wide(y)) >> 64n,
      });
    },
  };
}

function divide(name: 'sdiv' | 'udiv'): Handler {
  const signed = name === 'sdiv';
  return {
    check: shaped('r', 'r', 'r'),
    run(c) {
      const [d, n, m] = c.ins.ops as RegOp[];
      const bits = bitsOfReg(d);
      const zero = readGpr(c.m, m) === 0n;
      unit(c, {
        d,
        title: `Divide (${signed ? 'signed' : 'unsigned'})`,
        label: 'divide',
        template: '{a} / {b} = {r}',
        pseudo: '{0} = {1} / {2}',
        explain: `Divides ${lower(n)} by ${lower(m)} and drops the remainder (rounding towards zero). ARM64 does not fault on a division by zero: the result is 0.${zero ? ' The divisor is 0 here.' : ''}`,
        inputs: [{ op: n, label: 'dividend' }, { op: m, label: 'divisor' }],
        value: ([x, y]) => (y === 0n ? 0n : signed ? sx(x, bits) / sx(y, bits) : x / y),
      });
    },
  };
}

// ---- one source ----------------------------------------------------------------------------------------------------

const reverseChunks = (v: bigint, bits: number, chunk: number): bigint => {
  let r = 0n;
  for (let start = 0; start < bits; start += chunk) for (let i = 0; i < chunk; i += 8) r |= ((v >> BigInt(start + i)) & 0xffn) << BigInt(start + chunk - 8 - i);
  return r;
};
const leadingZeros = (v: bigint, bits: number): bigint => BigInt(bits - (v === 0n ? 0 : v.toString(2).length));
const bitReverse = (v: bigint, bits: number): bigint => BigInt('0b' + [...v.toString(2).padStart(bits, '0')].reverse().join(''));

interface Unary {
  shape: [string, string];
  title: string;
  template: string;
  explain: (a: string, d: string) => string;
  value: (v: bigint, bits: number) => bigint;
  note?: string;
}
const extension = (from: number, signed: boolean, shape: [string, string]): Unary => ({
  shape,
  title: `Widen ${signed ? 'a signed' : 'an unsigned'} ${from}-bit number`,
  template: `${signed ? 'sign' : 'zero'}-extend the low ${from} bits of {a} = {r}`,
  explain: (a, d) => `Takes the lowest ${from} bits of ${a} and ${signed ? `copies their top bit into all the higher bits of ${d}, so a negative number stays negative` : `fills the higher bits of ${d} with zeros`}.`,
  value: (v) => (signed ? sx(v, from) : v & mask(from)),
});
const UNARY: Record<string, Unary> = {
  sxtb: extension(8, true, ['r', 'w']),
  sxth: extension(16, true, ['r', 'w']),
  sxtw: extension(32, true, ['x', 'w']),
  uxtb: extension(8, false, ['w', 'w']),
  uxth: extension(16, false, ['w', 'w']),
  clz: { shape: ['r', 'r'], title: 'Count leading zeros', template: 'zeros above the highest 1 of {a} = {r}', explain: (a, d) => `Counts the 0 bits above the highest 1 bit of ${a} and puts the count in ${d}.`, value: (v, bits) => leadingZeros(v, bits) },
  cls: { shape: ['r', 'r'], title: 'Count leading sign bits', template: 'copies of the sign bit of {a} = {r}', explain: (a, d) => `Counts how many bits below the top bit of ${a} are equal to it, and puts the count in ${d}.`, value: (v, bits) => leadingZeros(v >> (BigInt(bits) - 1n) ? v ^ mask(bits) : v, bits) - 1n },
  rbit: { shape: ['r', 'r'], title: 'Reverse the bits', template: 'reverse the bits of {a} = {r}', explain: (a, d) => `Puts the bits of ${a} in ${d} in the opposite order. With \`clz\` after it, this counts trailing zeros.`, value: (v, bits) => bitReverse(v, bits) },
  rev: { shape: ['r', 'r'], title: 'Reverse the bytes', template: 'reverse the bytes of {a} = {r}', explain: (a, d) => `Puts the bytes of ${a} in ${d} in the opposite order, which converts a number between little-endian and big-endian.`, value: (v, bits) => reverseChunks(v, bits, bits) },
  rev16: { shape: ['r', 'r'], title: 'Reverse the bytes in each halfword', template: 'swap bytes per 16 bits of {a} = {r}', explain: (a, d) => `Swaps the two bytes inside every 16-bit half of ${a} and puts the result in ${d}.`, value: (v, bits) => reverseChunks(v, bits, 16) },
  rev32: { shape: ['x', 'x'], title: 'Reverse the bytes in each word', template: 'reverse bytes per 32 bits of {a} = {r}', explain: (a, d) => `Reverses the bytes inside each 32-bit half of ${a} and puts the result in ${d}.`, value: (v) => reverseChunks(v, 64, 32) },
};

function unary(name: string): Handler {
  const u = UNARY[name];
  return {
    check: shaped(...u.shape),
    run(c) {
      const [d, n] = c.ins.ops as RegOp[];
      unit(c, { d, title: u.title, label: u.title.toLowerCase(), template: u.template, pseudo: `{0} = ${name}({1})`, explain: u.explain(lower(n), lower(d)), inputs: [{ op: n, label: 'source' }], value: ([v]) => u.value(v, bitsOfReg(d)) });
    },
  };
}

// ---- conditional selection -----------------------------------------------------------------------------------------

type Select = 'csel' | 'csinc' | 'csinv' | 'csneg' | 'cset' | 'csetm' | 'cinc' | 'cinv' | 'cneg';
function select(name: Select): Handler {
  const operands = name === 'cset' || name === 'csetm' ? 1 : name.startsWith('cs') ? 3 : 2;
  const check = shaped(...Array<string>(operands).fill('r'));
  return {
    check,
    run(c) {
      const ops = c.ins.ops as RegOp[];
      const d = ops[0];
      const bits = bitsOfReg(d);
      const cond = c.ins.ccond!;
      const info = CT[cond];
      const f: Flags = c.m.flags;
      const holds = info.test(f);
      const condTok = c.ins.tokens.length - 1;
      // What the destination gets when the condition holds, and otherwise: each a source (or zero) with an operation.
      const zero: RegOp = { ...d, zr: true, n: 31, tok: condTok, text: '0' };
      const n = ops[1] ?? zero;
      const other = ops[2] ?? n;
      type Side = { src: RegOp; op: 'same' | 'inc' | 'inv' | 'neg' };
      const sides: Record<Select, [Side, Side]> = {
        csel: [{ src: n, op: 'same' }, { src: other, op: 'same' }],
        csinc: [{ src: n, op: 'same' }, { src: other, op: 'inc' }],
        csinv: [{ src: n, op: 'same' }, { src: other, op: 'inv' }],
        csneg: [{ src: n, op: 'same' }, { src: other, op: 'neg' }],
        cset: [{ src: zero, op: 'inc' }, { src: zero, op: 'same' }],
        csetm: [{ src: zero, op: 'inv' }, { src: zero, op: 'same' }],
        cinc: [{ src: n, op: 'inc' }, { src: n, op: 'same' }],
        cinv: [{ src: n, op: 'inv' }, { src: n, op: 'same' }],
        cneg: [{ src: n, op: 'neg' }, { src: n, op: 'same' }],
      };
      const apply = (op: Side['op'], v: bigint): bigint => BigInt.asUintN(bits, op === 'inc' ? v + 1n : op === 'inv' ? ~v : op === 'neg' ? -v : v);
      const words = (s: Side): string => {
        const x = s.src.zr ? '0' : lower(s.src);
        if (s.src.zr) return s.op === 'inc' ? '1' : s.op === 'inv' ? '−1 (all bits 1)' : '0';
        return s.op === 'same' ? x : s.op === 'inc' ? `${x} + 1` : s.op === 'inv' ? `the inverse of ${x}` : `−${x}`;
      };
      const [yes, no] = sides[name];
      const side = holds ? yes : no;
      const v = readGpr(c.m, side.src);
      const r = apply(side.op, v);
      c.role(d.tok, 'dst', 'destination');
      if (ops[1]) c.role(ops[1].tok, 'src1', ops[2] ? 'used if true' : 'source');
      if (ops[2]) c.role(ops[2].tok, 'src2', 'used if false');
      c.role(condTok, 'flags', `condition: ${info.n}`);
      c.flagsIn = true;
      c.title = `Choose by condition: ${info.n}`;
      c.pseudo = `{0} = ${cond} ? ${words(yes)} : ${words(no)}`;
      const lf = c.m.flagsFrom;
      c.explain = `Reads the flags${lf ? ` that \`${lf.text}\` set` : ''}. "${cond}" (${info.n}, true when ${info.rule}) is ${holds ? 'true' : 'false'}, so ${lower(d)} gets ${words(side)}. Compilers use it to choose between two values without a jump.`;
      const fv: Val = { raw: BigInt(f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 4, kind: 'flags', text: nowText(f) };
      c.P({ t: 'formula', lane: 0, label: `condition "${cond}"`, template: `{a} ⇒ ${info.rule}?  {r}` });
      c.P({ t: 'flags', mode: 'read', flags: f }, { t: 'move', from: { k: 'flags' }, to: { k: 'eu', lane: 0, slot: 'a' }, val: fv, role: 'flags' });
      c.P({ t: 'produce', lane: 0, val: { raw: holds ? 1n : 0n, bits: 1, kind: 'text', text: holds ? 'true' : 'false' } });
      const sym = { same: '{a}', inc: '{a} + 1', inv: '~{a}', neg: '−{a}' }[side.op];
      c.P({ t: 'formula', lane: 1, label: `${holds ? 'true' : 'false'}: ${words(side)}`, template: `${sym} = {r}` });
      c.P({ t: 'move', from: gprLoc(side.src), to: { k: 'eu', lane: 1, slot: 'a' }, val: c.val(v, bits), role: holds ? 'src1' : 'src2' });
      c.P({ t: 'produce', lane: 1, val: c.val(r, bits) });
      if (d.zr) return;
      writeGpr(c.m, d, r);
      c.P({ t: 'move', from: { k: 'eu', lane: 1, slot: 'r' }, to: gprLoc(d), val: c.val(r, bits), role: 'dst' }, d.cls === 'w' ? { t: 'zeroUpper', n: d.n } : null);
    },
  };
}

// ---- wide constants ------------------------------------------------------------------------------------------------

function moveWide(name: 'movz' | 'movk' | 'movn'): Handler {
  const check = shaped('r', 'i');
  return {
    check(i) {
      const k = i.ops[1];
      const bad = check(i);
      if (bad) return bad;
      return k.k === 'imm' && k.v >= 0n && k.v <= 0xffffn && (k.shift ?? 0) % 16 === 0 && (k.shift ?? 0) < bitsOfReg(i.ops[0] as RegOp) ? null : `"${name}" takes a 16-bit constant, shifted by a multiple of 16`;
    },
    run(c) {
      const [d, k] = c.ins.ops as [RegOp, ImmOp];
      const bits = bitsOfReg(d);
      const at = BigInt(k.shift ?? 0);
      const placed = k.v << at;
      const old = readGpr(c.m, d);
      const r = BigInt.asUintN(bits, name === 'movz' ? placed : name === 'movn' ? ~placed : (old & ~(0xffffn << at)) | placed);
      c.role(d.tok, 'dst', 'destination');
      c.role(k.tok, 'src1', 'constant');
      if (k.shiftTok !== undefined) c.role(k.shiftTok, 'src1', `shifted left by ${at}`);
      c.title = name === 'movk' ? 'Put 16 bits into a register, keeping the rest' : 'Put a constant in a register';
      c.pseudo = name === 'movk' ? `{0}[${at + 15n}:${at}] = {1}` : name === 'movn' ? '{0} = ~({1})' : '{0} = {1}';
      c.explain =
        name === 'movk'
          ? `Writes the 16-bit constant ${hex(k.v)} into bits ${at} to ${at + 15n} of ${lower(d)} and keeps the others. An instruction cannot hold a large constant, so compilers build one 16 bits at a time.`
          : `Writes the constant ${fmtImm(k.v)}${at ? ` shifted left by ${at}` : ''}${name === 'movn' ? ', with every bit inverted,' : ''} into ${lower(d)}; the other bits become ${name === 'movn' ? '1' : '0'}.`;
      writeGpr(c.m, d, r);
      c.P({ t: 'move', from: { k: 'imm', tok: k.tok }, to: gprLoc(d), val: c.val(r, bits), role: 'src1' }, d.cls === 'w' && !d.zr ? { t: 'zeroUpper', n: d.n } : null);
    },
  };
}

const nop: Handler = {
  check: () => null,
  run(c) {
    c.title = 'Do nothing';
    c.explain = 'Does nothing. Compilers and assemblers use it to pad code so that a loop starts at an aligned address.';
  },
};

const each = <T extends string>(names: readonly T[], make: (name: T) => Handler): Record<string, Handler> => Object.fromEntries(names.map((n) => [n, make(n)]));

export const intHandlers: Record<string, Handler> = {
  ...each(['lsl', 'lsr', 'asr', 'ror'] as const, shift),
  extr,
  ...each(['ubfx', 'sbfx', 'ubfiz', 'sbfiz', 'bfi', 'bfxil'] as const, bitfield),
  ...each(['mul', 'mneg', 'madd', 'msub'] as const, multiply),
  ...each(['smull', 'umull', 'smaddl', 'umaddl', 'smsubl', 'umsubl', 'smnegl', 'umnegl'] as const, multiplyLong),
  ...each(['smulh', 'umulh'] as const, multiplyHigh),
  ...each(['sdiv', 'udiv'] as const, divide),
  ...each(Object.keys(UNARY), unary),
  ...each(['csel', 'csinc', 'csinv', 'csneg', 'cset', 'csetm', 'cinc', 'cinv', 'cneg'] as const, select),
  ...each(['movz', 'movk', 'movn'] as const, moveWide),
  nop,
};
