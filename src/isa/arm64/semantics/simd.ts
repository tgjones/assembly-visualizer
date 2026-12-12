/** NEON integer and data-movement instructions: lanes side by side, rearranging lanes, widening and adding across. */
import { mask } from '../../../core/machine';
import { arrOf, laneShape } from '../../../core/lanes';
import type { Effect } from '../../../core/types';
import { type Elem, compute, laneLoc, laneVal, permute, readLanes, show } from '../../vector';
import type { ImmOp, Instruction, Op, RegOp } from '../ast';
import { type Ctx, type Handler, fmtImm, gprLoc, hex, isGpr, readGpr, regBits, writeGpr } from '../common';

/** The lanes an operand stands for: "v0.4s" is four of 32 bits, "s0" one of 32 bits. */
export interface Shape {
  bits: number;
  n: number;
}
const ELEMENT: Record<string, number> = { b: 8, h: 16, s: 32, d: 64 };
export function shapeOf(r: RegOp): Shape {
  if (r.cls !== 'v') return { bits: regBits(r), n: 1 };
  const bits = ELEMENT[r.arr?.slice(-1) ?? ''] ?? 32;
  return { bits, n: parseInt(r.arr ?? '', 10) || 1 };
}
export const isVector = (o: Op | undefined): o is RegOp => !!o && o.k === 'reg' && o.cls === 'v' && !!o.arr && /^\d/.test(o.arr) && o.lane === undefined && !o.list;
export const isScalar = (o: Op | undefined): o is RegOp => !!o && o.k === 'reg' && 'qdshb'.includes(o.cls);
export const isElement = (o: Op | undefined): o is RegOp => !!o && o.k === 'reg' && o.cls === 'v' && o.lane !== undefined && o.lane < 128 / shapeOf(o).bits;
export const lower = (o: Op): string => o.text.toLowerCase();
const full = (s: Shape): boolean => s.bits * s.n === 128;

/** The lanes of an operand: a whole vector arrangement, a scalar register, or one element repeated. */
export function lanesOf(c: Ctx, r: RegOp, opts: { unsigned?: boolean; float?: boolean; count?: number } = {}): Elem[] {
  const s = shapeOf(r);
  const arr = arrOf(s.bits, opts.float);
  if (r.lane !== undefined) {
    const [e] = readLanes(c, r.n, arr, opts.unsigned, r.lane, 1);
    return Array<Elem>(opts.count ?? 1).fill(e);
  }
  return readLanes(c, r.n, arr, opts.unsigned, 0, s.n);
}

/** `.4s, .4s, .4s` or scalars of one width: `count` operands of the same shape. */
export const same =
  (count: number) =>
  (i: Instruction): string | null => {
    const ok = i.ops.length === count && i.ops.every((o) => isVector(o) || isScalar(o)) && new Set(i.ops.map((o) => `${shapeOf(o as RegOp).bits}x${shapeOf(o as RegOp).n}`)).size === 1;
    return ok ? null : `"${i.mnem}" needs ${count} vector registers of the same arrangement`;
  };

const sx = (v: bigint, bits: number): bigint => BigInt.asIntN(bits, v);
const clampS = (v: bigint, bits: number): bigint => (v < -(1n << BigInt(bits - 1)) ? -(1n << BigInt(bits - 1)) : v > (1n << BigInt(bits - 1)) - 1n ? (1n << BigInt(bits - 1)) - 1n : v);
const clampU = (v: bigint, bits: number): bigint => (v < 0n ? 0n : v > mask(bits) ? mask(bits) : v);
const pick = (a: bigint, b: bigint, first: boolean): bigint => (first ? a : b);
const SIMD_NOTE = 'One instruction handles all the lanes side by side: Single Instruction, Multiple Data.';
const lanesText = (s: Shape): string => (s.n === 1 ? `one ${s.bits}-bit number` : `${s.n} lanes of ${s.bits} bits`);

// ---- lane by lane --------------------------------------------------------------------------------------------------

interface Three {
  sym: string;
  title: string;
  /** What each lane of the destination becomes, in words about "a" (first source) and "b" (second source). */
  say: string;
  op: (a: bigint, b: bigint, bits: number) => bigint;
  unsigned?: boolean;
  /** The bit operations are the same on any lane width, so they are shown as 32-bit lanes. */
  bitwise?: boolean;
  /** Also allows `#0` in place of the second source. */
  zero?: boolean;
  /** Accepts one element of a register as the second source. */
  element?: boolean;
}

export function three(name: string, k: Three): Handler {
  return {
    check(i) {
      const [d, a, b] = i.ops;
      if (i.ops.length !== 3) return `"${name}" takes 3 operands`;
      if (k.zero && b.k === 'imm') return b.v === 0n && !b.f && same(2)({ ...i, ops: [d, a] }) === null ? null : `"${name}" compares with a register or with #0`;
      if (k.element && isElement(b)) return isVector(d) && isVector(a) && shapeOf(b).bits === shapeOf(d).bits ? null : `"${name}" needs matching vector registers and an element`;
      return same(3)(i);
    },
    run(c) {
      const [d, a, b] = c.ins.ops as [RegOp, RegOp, RegOp | ImmOp];
      let s = shapeOf(d);
      // 16 bytes or 8 bytes of bit operations are 4 or 2 lanes of 32 bits.
      if (k.bitwise) s = { bits: 32, n: (s.bits * s.n) / 32 };
      const as = (r: RegOp): RegOp => (k.bitwise ? { ...r, arr: `${s.n}s` } : r);
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'first source');
      c.role(b.tok, 'src2', 'second source');
      c.title = k.title;
      c.pseudo = `{0}[i] = {1}[i] ${k.sym} ${b.k === 'imm' ? '0' : b.lane !== undefined ? '{2}' : '{2}[i]'}     for each lane`;
      c.explain = `Each lane of the destination becomes ${k.say}, where a is the matching lane of ${lower(a)} and b ${b.k === 'imm' ? 'is 0' : b.lane !== undefined ? `is element ${b.lane} of v${b.n}, the same for every lane` : `the matching lane of ${lower(b)}`}. It works on ${lanesText(s)}.${k.unsigned ? ' The numbers are treated as unsigned.' : ''}${s.n > 1 ? ` ${SIMD_NOTE}` : ''}`;
      const av = lanesOf(c, as(a), { unsigned: k.unsigned });
      const bv: Elem[] = b.k === 'imm' ? av.map(() => ({ from: { k: 'imm', tok: b.tok }, val: c.val(0n, s.bits) })) : lanesOf(c, as(b), { unsigned: k.unsigned, count: s.n });
      compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, unsigned: k.unsigned, out: av.map((e, i) => k.op(e.val.raw, bv[i].val.raw, s.bits) & mask(s.bits)), inputs: av.map((e, i) => [e, bv[i]]), template: `{a} ${k.sym} {b} = {r}` });
    },
  };
}

/** `bsl`, `bit`, `bif`, `mla` and `mls`: the destination is also an input. */
function accumulate(name: string, title: string, say: string, template: string, pseudo: string, op: (d: bigint, a: bigint, b: bigint, bits: number) => bigint, bitwise: boolean): Handler {
  return {
    check: (i) => (isElement(i.ops[2]) && !bitwise ? (isVector(i.ops[0]) && isVector(i.ops[1]) && i.ops.length === 3 ? null : `"${name}" needs vector registers`) : same(3)(i)),
    run(c) {
      const [d, a, b] = c.ins.ops as RegOp[];
      let s = shapeOf(d);
      if (bitwise) s = { bits: 32, n: (s.bits * s.n) / 32 };
      const as = (r: RegOp): RegOp => (bitwise ? { ...r, arr: `${s.n}s` } : r);
      c.role(d.tok, 'dst', 'input and destination');
      c.role(a.tok, 'src1', 'first source');
      c.role(b.tok, 'src2', 'second source');
      c.title = title;
      c.pseudo = pseudo;
      c.explain = `${say} It works on ${lanesText(s)}. ${SIMD_NOTE}`;
      const av = lanesOf(c, as(a));
      const bv = lanesOf(c, as(b), { count: s.n });
      const dv = lanesOf(c, as(d));
      compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, out: dv.map((e, i) => op(e.val.raw, av[i].val.raw, bv[i].val.raw, s.bits) & mask(s.bits)), inputs: dv.map((e, i) => [e, av[i], bv[i]]), template });
    },
  };
}

interface Two {
  title: string;
  template: string;
  say: string;
  op: (a: bigint, bits: number) => bigint;
  bitwise?: boolean;
}
function two(name: string, k: Two): Handler {
  return {
    check: same(2),
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      let s = shapeOf(d);
      if (k.bitwise) s = { bits: 32, n: (s.bits * s.n) / 32 };
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'source');
      c.title = k.title;
      c.pseudo = `{0}[i] = ${name}({1}[i])     for each lane`;
      c.explain = `Each lane of the destination becomes ${k.say} of the matching lane of ${lower(a)}. It works on ${lanesText(s)}.`;
      const av = lanesOf(c, k.bitwise ? { ...a, arr: `${s.n}s` } : a);
      compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, out: av.map((e) => k.op(e.val.raw, s.bits) & mask(s.bits)), inputs: av.map((e) => [e]), template: k.template });
    },
  };
}

// ---- shifts --------------------------------------------------------------------------------------------------------

function shiftImm(name: 'shl' | 'sshr' | 'ushr' | 'ssra' | 'usra'): Handler {
  const left = name === 'shl';
  const signed = name.startsWith('s') && !left;
  const adds = name.endsWith('sra');
  return {
    check(i) {
      const [d, a, k] = i.ops;
      const ok = i.ops.length === 3 && same(2)({ ...i, ops: [d, a] }) === null && k.k === 'imm' && k.v >= (left ? 0n : 1n) && k.v <= BigInt(shapeOf(d as RegOp).bits - (left ? 1 : 0));
      return ok ? null : `"${name}" needs two vector registers and a shift amount`;
    },
    run(c) {
      const [d, a, k] = c.ins.ops as [RegOp, RegOp, ImmOp];
      const s = shapeOf(d);
      c.role(d.tok, 'dst', adds ? 'total and destination' : 'destination');
      c.role(a.tok, 'src1', 'value to shift');
      c.role(k.tok, 'src2', `shift ${left ? 'left' : 'right'} by ${k.v}`);
      c.title = adds ? 'Shift right and add to each lane' : `Shift every lane ${left ? 'left' : 'right'}`;
      c.pseudo = `{0}[i] ${adds ? '+=' : '='} {1}[i] ${left ? '<<' : '>>'} {2}     for each lane`;
      c.explain = `Shifts each ${s.bits}-bit lane of ${lower(a)} ${k.v} places to the ${left ? 'left and fills with zeros' : signed ? 'right, filling with copies of the sign bit' : 'right, filling with zeros'}${adds ? `, then adds the result to the matching lane of v${d.n}` : ''}. Bits never cross from one lane into the next.`;
      const av = lanesOf(c, a);
      const imm: Elem = { from: { k: 'imm', tok: k.tok }, val: c.val(k.v, s.bits, fmtImm(k.v)) };
      const dv = adds ? lanesOf(c, d) : [];
      const op = (v: bigint): bigint => (left ? v << k.v : signed ? sx(v, s.bits) >> k.v : v >> k.v);
      compute(c, {
        d: d.n,
        arr: arrOf(s.bits),
        clear: true,
        out: av.map((e, i) => (op(e.val.raw) + (adds ? dv[i].val.raw : 0n)) & mask(s.bits)),
        inputs: av.map((e, i) => (adds ? [dv[i], e, imm] : [e, imm])),
        template: adds ? '{a} + ({b} >> {c}) = {r}' : `{a} ${left ? '<<' : '>>'} {b} = {r}`,
      });
    },
  };
}

/** `sshl` and `ushl`: each lane shifts by the signed amount in the matching lane of another register; negative is right. */
const byLane = (signed: boolean) => (a: bigint, b: bigint, bits: number): bigint => {
  const by = sx(b & 0xffn, 8);
  const v = signed ? sx(a, bits) : a;
  if (by >= 0n) return by >= BigInt(bits) ? 0n : v << by;
  return -by >= BigInt(bits) ? (v < 0n ? -1n : 0n) : v >> -by;
};

// ---- rearranging lanes ---------------------------------------------------------------------------------------------

type Order = (n: number) => ['a' | 'b', number][];
function arrange(title: string, say: (a: string, b: string) => string, order: Order): Handler {
  return {
    check: same(3),
    run(c) {
      const [d, a, b] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'first source');
      c.role(b.tok, 'src2', 'second source');
      c.title = title;
      const picks = order(s.n);
      c.pseudo = `{0} = [${picks.slice(0, 4).map(([w, i]) => `{${w === 'a' ? 1 : 2}}[${i}]`).join(', ')}${picks.length > 4 ? ', …' : ''}]`;
      c.explain = say(lower(a), lower(b));
      const av = lanesOf(c, a);
      const bv = lanesOf(c, b);
      permute(c, { d: d.n, arr: arrOf(s.bits), clear: true, items: picks.map(([w, i]) => (w === 'a' ? av : bv)[i]) });
    },
  };
}
const unzip = (odd: number): Order => (n) => Array.from({ length: n }, (_, i) => (i < n / 2 ? ['a', 2 * i + odd] : ['b', 2 * (i - n / 2) + odd]));
const zip = (high: boolean): Order => (n) => Array.from({ length: n }, (_, i) => [i % 2 ? 'b' : 'a', (high ? n / 2 : 0) + Math.floor(i / 2)]);
const transpose = (odd: number): Order => (n) => Array.from({ length: n }, (_, i) => [i % 2 ? 'b' : 'a', 2 * Math.floor(i / 2) + odd]);

const ext: Handler = {
  check: (i) => (i.ops.length === 4 && same(3)({ ...i, ops: i.ops.slice(0, 3) }) === null && i.ops[3].k === 'imm' && i.ops[3].v >= 0n && i.ops[3].v < BigInt(shapeOf(i.ops[0] as RegOp).n) ? null : '"ext" needs three byte vectors and a position'),
  run(c) {
    const [d, a, b, k] = c.ins.ops as [RegOp, RegOp, RegOp, ImmOp];
    const bytes = shapeOf(d).n;
    const at = Number(k.v);
    c.role(d.tok, 'dst', 'destination');
    c.role(a.tok, 'src1', 'supplies the lower lanes');
    c.role(b.tok, 'src2', 'supplies the upper lanes');
    c.role(k.tok, 'src2', `start at byte ${at}`);
    c.title = 'Take a window out of two registers';
    c.pseudo = '{0} = bytes {3} onwards of {1}, followed by {2}';
    c.explain = `Puts ${lower(a)} and ${lower(b)} end to end and takes ${bytes} bytes starting at byte ${at}. With the same register twice this rotates it, which brings upper lanes down.`;
    // Whole 32-bit lanes are easier to follow than single bytes.
    const wide = at % 4 === 0 ? 4 : 1;
    const arr = arrOf(wide * 8);
    const n = bytes / wide;
    const av = readLanes(c, a.n, arr, false, 0, n);
    const bv = readLanes(c, b.n, arr, false, 0, n);
    permute(c, { d: d.n, arr, clear: true, items: [...av, ...bv].slice(at / wide, at / wide + n) });
  },
};

function reverse(name: 'rev16' | 'rev32' | 'rev64'): Handler {
  const group = Number(name.slice(3));
  return {
    check: (i) => (same(2)(i) === null && shapeOf(i.ops[0] as RegOp).bits < group ? null : `"${name}" needs vector registers with lanes narrower than ${group} bits`),
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      const per = group / s.bits;
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'source');
      c.title = `Reverse the lanes inside each ${group} bits`;
      c.pseudo = `{0} = {1} with each group of ${per} lanes reversed`;
      c.explain = `Splits ${lower(a)} into groups of ${group} bits and reverses the order of the ${s.bits}-bit lanes inside each group.`;
      const av = lanesOf(c, a);
      permute(c, { d: d.n, arr: arrOf(s.bits), clear: true, items: av.map((_, i) => av[i - (i % per) + per - 1 - (i % per)]) });
    },
  };
}

// ---- across the lanes ----------------------------------------------------------------------------------------------

/** `addv`, `smaxv`, … and `addp d`: all lanes combined into one scalar. */
function across(name: string, title: string, sym: string, op: (a: bigint, b: bigint) => bigint, signed: boolean, widen = false): Handler {
  return {
    check(i) {
      const [d, a] = i.ops;
      const ok = i.ops.length === 2 && isScalar(d) && isVector(a) && regBits(d) === shapeOf(a).bits * (widen ? 2 : 1);
      return ok ? null : `"${name}" needs a scalar register and a vector register with matching lanes`;
    },
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      const s = shapeOf(a);
      const out = regBits(d);
      c.role(d.tok, 'dst', `destination (low ${out} bits of v${d.n})`);
      c.role(a.tok, 'src1', 'source vector');
      c.title = title;
      c.pseudo = `{0} = {1}[0] ${sym} {1}[1]${s.n > 2 ? ` ${sym} …` : ''}`;
      c.explain = `${title}: combines all ${s.n} lanes of v${a.n} and puts the answer in ${lower(d)}, the lowest ${out} bits of v${d.n}. The rest of v${d.n} becomes zero.`;
      const av = lanesOf(c, a, { unsigned: !signed });
      const r = av.map((e) => (signed ? sx(e.val.raw, s.bits) : e.val.raw)).reduce(op) & mask(out);
      c.P({ t: 'formula', lane: 0, label: title.toLowerCase(), template: s.n <= 4 ? `${av.map((_, i) => `{${'abcd'[i]}}`).join(` ${sym} `)} = {r}` : `{a} ${sym} {b} ${sym} … (${s.n} lanes) = {r}` });
      c.P(...av.slice(0, s.n <= 4 ? s.n : 2).map((e, i): Effect => ({ t: 'move', from: e.from, to: { k: 'eu', lane: 0, slot: 'abcd'[i] }, val: e.val, role: 'src1' })));
      const val = c.val(r, out);
      c.P({ t: 'produce', lane: 0, val });
      show(c, d.n, arrOf(out), true);
      c.m.V[d.n] = new Uint8Array(16);
      c.m.setLane(d.n, 0, out, r);
      c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: laneLoc(d.n, 0, out), val, role: 'dst' }, { t: 'zero', v: d.n, fromByte: out / 8 });
    },
  };
}

/** `addp` on two vectors: neighbouring lanes added, first those of the first source. */
const addpVector = (c: Ctx): void => {
  const [d, a, b] = c.ins.ops as RegOp[];
  const s = shapeOf(d);
  c.role(d.tok, 'dst', 'destination');
  c.role(a.tok, 'src1', 'first source');
  c.role(b.tok, 'src2', 'second source');
  c.title = 'Add neighbouring lanes';
  c.pseudo = '{0} = [{1}[0]+{1}[1], …, {2}[0]+{2}[1], …]';
  c.explain = `Adds each pair of neighbouring lanes. The lower half of the result comes from ${lower(a)}, the upper half from ${lower(b)}.`;
  const all = [...lanesOf(c, a), ...lanesOf(c, b)];
  const inputs = Array.from({ length: s.n }, (_, i) => [all[2 * i], all[2 * i + 1]]);
  compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, out: inputs.map(([x, y]) => (x.val.raw + y.val.raw) & mask(s.bits)), inputs, template: '{a} + {b} = {r}' });
};

// ---- changing width ------------------------------------------------------------------------------------------------

/** The `2` forms (`uaddl2`, `smull2`, …) take the upper half of their narrow sources. */
const narrowSource = (d: Shape, r: Op | undefined, upper: boolean): boolean => isVector(r) && shapeOf(r).bits === d.bits / 2 && shapeOf(r).n === (upper ? d.n * 2 : d.n);

interface Long {
  sym: string;
  title: string;
  op: (a: bigint, b: bigint) => bigint;
  /** The first source is already wide (`uaddw`). */
  wideFirst?: boolean;
  /** The destination is an input too (`smlal`). */
  into?: '+' | '−';
}
/** Two sources combined at twice their width: `uaddl`, `saddw`, `smull`, `smlal` and their `2` forms. */
function long(name: string, k: Long): Handler {
  const signed = name.startsWith('s');
  const upper = name.endsWith('2');
  return {
    check(i) {
      const [d, a, b] = i.ops;
      if (i.ops.length !== 3 || !isVector(d)) return `"${name}" needs vector registers`;
      const s = shapeOf(d);
      const okA = k.wideFirst ? isVector(a) && shapeOf(a).bits === s.bits : narrowSource(s, a, upper);
      return okA && narrowSource(s, b, upper) ? null : `"${name}" needs sources with lanes half as wide as the destination`;
    },
    run(c) {
      const [d, a, b] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      const half = s.bits / 2;
      c.role(d.tok, 'dst', k.into ? 'total and destination' : 'destination (wider lanes)');
      c.role(a.tok, 'src1', 'first source');
      c.role(b.tok, 'src2', 'second source');
      c.title = k.title;
      const part = upper ? 'upper' : 'lower';
      c.pseudo = k.into ? `{0}[i] ${k.into}= {1}[i] ${k.sym} {2}[i]     at twice the width` : `{0}[i] = {1}[i] ${k.sym} {2}[i]     at twice the width`;
      c.explain = `Takes the ${part} ${s.n} lanes of ${k.wideFirst ? lower(b) : `${lower(a)} and ${lower(b)}`}, widens each from ${half} to ${s.bits} bits (${signed ? 'keeping its sign' : 'as unsigned'}), and computes with the full width, so nothing wraps around.${k.into ? ` The result is ${k.into === '+' ? 'added to' : 'subtracted from'} the matching lane of v${d.n}.` : ''}`;
      const wide = (v: bigint): bigint => (signed ? sx(v, half) : v);
      const narrow = (r: RegOp): Elem[] => readLanes(c, r.n, arrOf(half), !signed, upper ? s.n : 0, s.n);
      const av = k.wideFirst ? lanesOf(c, a, { unsigned: !signed }) : narrow(a);
      const bv = narrow(b);
      const dv = k.into ? lanesOf(c, d) : [];
      const out = av.map((e, i) => {
        const r = k.op(k.wideFirst ? e.val.raw : wide(e.val.raw), wide(bv[i].val.raw));
        return BigInt.asUintN(s.bits, k.into ? dv[i].val.raw + (k.into === '+' ? r : -r) : r);
      });
      compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, out, inputs: av.map((e, i) => (k.into ? [dv[i], e, bv[i]] : [e, bv[i]])), template: k.into ? `{a} ${k.into} {b} ${k.sym} {c} = {r}` : `{a} ${k.sym} {b} = {r}` });
    },
  };
}

/** `ushll`, `sshll` (and `uxtl`, `sxtl` with a shift of 0): widen each lane, then shift it left. */
function lengthen(name: string): Handler {
  const signed = name.startsWith('s');
  const upper = name.endsWith('2');
  const shifted = name.includes('shll');
  return {
    check(i) {
      const [d, a, k] = i.ops;
      const ok = i.ops.length === (shifted ? 3 : 2) && isVector(d) && narrowSource(shapeOf(d), a, upper) && (!shifted || (k.k === 'imm' && k.v >= 0n && k.v < BigInt(shapeOf(d).bits / 2)));
      return ok ? null : `"${name}" needs a source with lanes half as wide as the destination${shifted ? ' and a shift amount' : ''}`;
    },
    run(c) {
      const [d, a, k] = c.ins.ops as [RegOp, RegOp, ImmOp | undefined];
      const s = shapeOf(d);
      const half = s.bits / 2;
      const by = k?.v ?? 0n;
      c.role(d.tok, 'dst', 'destination (wider lanes)');
      c.role(a.tok, 'src1', 'source');
      if (k) c.role(k.tok, 'src2', `shift left by ${by}`);
      c.title = `Widen ${signed ? 'signed' : 'unsigned'} lanes`;
      c.pseudo = `{0}[i] = ${signed ? 'sign' : 'zero'}_extend({1}[i])${by ? ` << ${by}` : ''}`;
      c.explain = `Takes the ${upper ? 'upper' : 'lower'} ${s.n} lanes of ${lower(a)} and makes each ${s.bits} bits wide, ${signed ? 'copying the sign bit upwards' : 'filling with zeros'}${by ? `, then shifts it left by ${by}` : ''}. Compilers do this before adding small numbers that might overflow.`;
      const av = readLanes(c, a.n, arrOf(half), !signed, upper ? s.n : 0, s.n);
      compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, out: av.map((e) => BigInt.asUintN(s.bits, (signed ? sx(e.val.raw, half) : e.val.raw) << by)), inputs: av.map((e) => [e]), template: by ? `widen {a} << ${by} = {r}` : 'widen {a} = {r}' });
    },
  };
}

/** `xtn` and `xtn2`: the low half of each wide lane. */
function narrow(name: 'xtn' | 'xtn2'): Handler {
  const upper = name === 'xtn2';
  return {
    check(i) {
      const [d, a] = i.ops;
      return i.ops.length === 2 && isVector(a) && narrowSource(shapeOf(a), d, upper) ? null : `"${name}" needs a destination with lanes half as wide as the source`;
    },
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      const s = shapeOf(d);
      c.role(d.tok, 'dst', 'destination (narrow lanes)');
      c.role(a.tok, 'src1', 'source');
      c.title = 'Narrow each lane';
      c.pseudo = upper ? '{0}[upper half] = low_bits({1}[i])' : '{0}[i] = low_bits({1}[i])';
      c.explain = `Keeps the low ${s.bits} bits of each ${s.bits * 2}-bit lane of ${lower(a)} and puts them in the ${upper ? 'upper half of the destination, leaving its lower half' : 'lower half of the destination; the upper half is cleared'}.`;
      const av = lanesOf(c, a);
      const items = av.map((e) => ({ from: e.from, val: laneVal(c, e.val.raw & mask(s.bits), s.bits) }));
      const low = upper ? readLanes(c, d.n, arrOf(s.bits), false, 0, av.length) : [];
      permute(c, { d: d.n, arr: arrOf(s.bits), clear: true, items: [...low, ...items] });
    },
  };
}

// ---- moving values -------------------------------------------------------------------------------------------------

/** `dup`: one value, from a general register or an element, in every lane. */
const dup: Handler = {
  check(i) {
    const [d, s] = i.ops;
    if (i.ops.length !== 2 || !(isVector(d) || isScalar(d))) return '"dup" needs a vector register and a register or element';
    const bits = shapeOf(d).bits;
    const ok = isElement(s) ? shapeOf(s).bits === bits : isGpr(s) && isVector(d) && ((s as RegOp).cls === 'x') === (bits === 64);
    return ok ? null : '"dup" needs a w or x register, or an element of the same width';
  },
  run(c) {
    const [d, s] = c.ins.ops as RegOp[];
    const shape = shapeOf(d);
    c.role(d.tok, 'dst', 'destination');
    c.role(s.tok, 'src1', 'value to repeat');
    c.title = shape.n > 1 ? 'Copy one value into every lane' : 'Take one element out of a vector';
    c.pseudo = shape.n > 1 ? '{0}[i] = {1}     for every lane' : '{0} = {1}';
    c.explain = shape.n > 1 ? `Puts ${lower(s)} into all ${shape.n} lanes of v${d.n}. Compilers use it to get a constant or an argument ready for a vector loop.` : `Copies element ${s.lane} of v${s.n} into ${lower(d)} and clears the rest of v${d.n}.`;
    const item: Elem = isGpr(s) ? { from: gprLoc(s), val: c.val(readGpr(c.m, s), shape.bits) } : lanesOf(c, s)[0];
    permute(c, { d: d.n, arr: arrOf(shape.bits), clear: true, items: Array<Elem>(shape.n).fill(item) });
  },
};

/** A value into one lane (`ins`), keeping the others: from a general register or from another element. */
const insert: Handler = {
  check(i) {
    const [d, s] = i.ops;
    if (i.ops.length !== 2 || !isElement(d)) return '"mov" into a vector lane needs an element like v0.s[1]';
    const bits = shapeOf(d).bits;
    const ok = isElement(s) ? shapeOf(s).bits === bits : isGpr(s) && ((s as RegOp).cls === 'x') === (bits === 64);
    return ok ? null : '"mov" into a vector lane needs a w or x register, or an element of the same width';
  },
  run(c) {
    const [d, s] = c.ins.ops as RegOp[];
    const { bits } = shapeOf(d);
    c.role(d.tok, 'dst', `destination (lane ${d.lane} of v${d.n})`);
    c.role(s.tok, 'src1', 'source');
    c.title = 'Insert into one vector lane';
    c.note = '`mov` into a vector lane is a shorthand for `ins`.';
    c.pseudo = '{0} = {1}';
    c.explain = `Copies ${lower(s)} into lane ${d.lane} of v${d.n}. The other lanes are unchanged.`;
    const item: Elem = isGpr(s) ? { from: gprLoc(s), val: c.val(readGpr(c.m, s), bits) } : lanesOf(c, s)[0];
    show(c, d.n, laneShape(c.m.arr[d.n]).bits === bits ? c.m.arr[d.n] : arrOf(bits));
    c.m.setLane(d.n, d.lane!, bits, item.val.raw & mask(bits));
    c.P({ t: 'move', from: item.from, to: laneLoc(d.n, d.lane!, bits), val: c.val(item.val.raw, bits), role: 'src1' });
  },
};

/** An element into a general register: `mov w8, v0.s[1]`, `umov`, `smov`. */
function extract(name: 'umov' | 'smov'): Handler {
  const signed = name === 'smov';
  return {
    check(i) {
      const [d, s] = i.ops;
      return i.ops.length === 2 && isGpr(d) && isElement(s) && shapeOf(s).bits <= regBits(d) ? null : `"${i.mnem}" needs a general register and an element`;
    },
    run(c) {
      const [d, s] = c.ins.ops as RegOp[];
      const { bits } = shapeOf(s);
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, 'src1', `lane ${s.lane} of v${s.n}`);
      c.title = 'Copy one lane to a general register';
      c.pseudo = '{0} = {1}';
      c.explain = `Copies lane ${s.lane} of v${s.n} into ${lower(d)}${bits < regBits(d) ? `, ${signed ? 'copying its sign bit into' : 'with zeros in'} the higher bits` : ''}.`;
      const [e] = lanesOf(c, s);
      const v = BigInt.asUintN(regBits(d), signed ? sx(e.val.raw, bits) : e.val.raw);
      writeGpr(c.m, d, v);
      c.P({ t: 'move', from: e.from, to: gprLoc(d), val: c.val(v, regBits(d)), role: 'src1' }, d.cls === 'w' && !d.zr ? { t: 'zeroUpper', n: d.n } : null);
    },
  };
}

/** `mov v0.16b, v1.16b`: copies a whole register, lanes as they are shown. */
const copy: Handler = {
  check: (i) => same(2)(i),
  run(c) {
    const [d, s] = c.ins.ops as RegOp[];
    const whole = full(shapeOf(d));
    c.role(d.tok, 'dst', 'destination');
    c.role(s.tok, 'src1', 'source');
    c.title = 'Copy a vector register';
    c.pseudo = '{0} = {1}';
    c.explain = `Copies ${whole ? 'all 128 bits' : 'the low 64 bits'} of v${s.n} into v${d.n}${whole ? '' : ' and clears its upper half'}.`;
    const arr = c.m.arr[s.n];
    const n = laneShape(arr).n / (whole ? 1 : 2);
    permute(c, { d: d.n, arr, clear: true, items: readLanes(c, s.n, arr, false, 0, n) });
  },
};

const mov: Handler = {
  check(i) {
    const [d, s] = i.ops;
    if (isElement(d)) return insert.check(i);
    if (isElement(s)) return isGpr(d) ? extract('umov').check(i) : dup.check(i);
    return copy.check(i);
  },
  run(c) {
    const [d, s] = c.ins.ops as RegOp[];
    if (d.lane !== undefined) return insert.run(c);
    if (s.lane !== undefined) return isGpr(d) ? extract('umov').run(c) : dup.run(c);
    copy.run(c);
  },
};

/** The bytes each form of `movi`/`mvni` repeats: the constant at the lane width, or one bit per byte for 64-bit lanes. */
function movImmediate(name: 'movi' | 'mvni'): Handler {
  const invert = name === 'mvni';
  return {
    check(i) {
      const [d, k] = i.ops;
      if (i.ops.length !== 2 || !(isVector(d) || (isScalar(d) && (d as RegOp).cls === 'd')) || k?.k !== 'imm') return `"${name}" needs a vector register and an immediate`;
      const { bits } = shapeOf(d);
      if (bits === 64) {
        for (let b = 0; b < 8; b++) {
          const byte = (k.v >> BigInt(8 * b)) & 0xffn;
          if (byte !== 0n && byte !== 0xffn) return 'For 64-bit lanes, each of the 8 bytes of the constant must be 0x00 or 0xff';
        }
        return null;
      }
      const shift = k.shift ?? 0;
      return k.v >= 0n && k.v <= 255n && shift % 8 === 0 && shift < bits ? null : `The constant of "${name}" must be between 0 and 255, shifted by whole bytes`;
    },
    run(c) {
      const [d, k] = c.ins.ops as [RegOp, ImmOp];
      const s = shapeOf(d);
      const placed = BigInt.asUintN(s.bits, k.v << BigInt(k.shift ?? 0));
      const v = BigInt.asUintN(s.bits, invert ? ~placed : placed);
      const text = s.bits === 64 ? (v === 0n ? '0' : hex(v)) : BigInt.asIntN(s.bits, v).toString();
      c.role(d.tok, 'dst', 'destination');
      c.role(k.tok, 'src1', `constant (per ${s.bits}-bit lane)`);
      if (k.shiftTok !== undefined) c.role(k.shiftTok, 'src1', `shifted left by ${k.shift}`);
      c.title = 'Fill a vector register with a constant';
      c.pseudo = s.n > 1 ? '{0}[i] = {1}     for every lane' : '{0} = {1}';
      c.explain =
        v === 0n
          ? `Sets every bit of v${d.n} to 0. Compilers do this to zero a vector accumulator before a loop.`
          : `Puts the constant ${text} in ${s.n > 1 ? `all ${s.n} lanes of` : 'the lowest lane of'} v${d.n}${invert ? ' (`mvni` inverts the bits of the constant first)' : ''}. A loop that adds it to every element keeps this register as one operand of a vector instruction.`;
      const item: Elem = { from: { k: 'imm', tok: k.tok }, val: c.val(v, s.bits, text) };
      permute(c, { d: d.n, arr: arrOf(s.bits), clear: true, items: Array<Elem>(s.n).fill(item) });
    },
  };
}

// ---- the table ------------------------------------------------------------------------------------------------------

const cmp = (sym: string, say: string, test: (a: bigint, b: bigint, bits: number) => boolean, unsigned = false): Three => ({
  sym,
  title: 'Compare lanes (SIMD)',
  say: `all 1 bits (−1) if ${say}, and 0 if not`,
  op: (a, b, w) => (test(a, b, w) ? mask(w) : 0n),
  unsigned,
  zero: !unsigned,
});

const THREE: Record<string, Three> = {
  add: { sym: '+', title: 'Add lanes (SIMD)', say: 'a + b', op: (a, b) => a + b },
  sub: { sym: '−', title: 'Subtract lanes (SIMD)', say: 'a − b', op: (a, b) => a - b },
  mul: { sym: '×', title: 'Multiply lanes (SIMD)', say: 'the low bits of a × b', op: (a, b) => a * b, element: true },
  and: { sym: '&', title: 'Bitwise AND', say: 'a AND b', op: (a, b) => a & b, bitwise: true },
  orr: { sym: '|', title: 'Bitwise OR', say: 'a OR b', op: (a, b) => a | b, bitwise: true },
  eor: { sym: '^', title: 'Bitwise exclusive OR', say: 'a XOR b', op: (a, b) => a ^ b, bitwise: true },
  bic: { sym: '& ~', title: 'Clear bits', say: 'a with the bits of b cleared', op: (a, b) => a & ~b, bitwise: true },
  orn: { sym: '| ~', title: 'OR with the inverse', say: 'a OR NOT b', op: (a, b) => a | ~b, bitwise: true },
  smax: { sym: 'max', title: 'Larger of each pair (signed)', say: 'the larger of a and b', op: (a, b, w) => pick(a, b, sx(a, w) > sx(b, w)) },
  smin: { sym: 'min', title: 'Smaller of each pair (signed)', say: 'the smaller of a and b', op: (a, b, w) => pick(a, b, sx(a, w) < sx(b, w)) },
  umax: { sym: 'max', title: 'Larger of each pair (unsigned)', say: 'the larger of a and b', op: (a, b) => pick(a, b, a > b), unsigned: true },
  umin: { sym: 'min', title: 'Smaller of each pair (unsigned)', say: 'the smaller of a and b', op: (a, b) => pick(a, b, a < b), unsigned: true },
  sabd: { sym: '|−|', title: 'Absolute difference (signed)', say: 'how far apart a and b are', op: (a, b, w) => (sx(a, w) > sx(b, w) ? a - b : b - a) },
  uabd: { sym: '|−|', title: 'Absolute difference (unsigned)', say: 'how far apart a and b are', op: (a, b) => (a > b ? a - b : b - a), unsigned: true },
  cmeq: cmp('==', 'a equals b', (a, b) => a === b),
  cmgt: cmp('>', 'a > b as signed numbers', (a, b, w) => sx(a, w) > sx(b, w)),
  cmge: cmp('≥', 'a ≥ b as signed numbers', (a, b, w) => sx(a, w) >= sx(b, w)),
  cmlt: cmp('<', 'a < b as signed numbers', (a, b, w) => sx(a, w) < sx(b, w)),
  cmle: cmp('≤', 'a ≤ b as signed numbers', (a, b, w) => sx(a, w) <= sx(b, w)),
  cmhi: cmp('>', 'a > b as unsigned numbers', (a, b) => a > b, true),
  cmhs: cmp('≥', 'a ≥ b as unsigned numbers', (a, b) => a >= b, true),
  cmtst: cmp('&', 'a and b share a 1 bit', (a, b) => (a & b) !== 0n, true),
  sshl: { sym: 'shl by', title: 'Shift each lane by another register (signed)', say: 'a shifted left by b, or right when b is negative, keeping the sign', op: byLane(true) },
  ushl: { sym: 'shl by', title: 'Shift each lane by another register (unsigned)', say: 'a shifted left by b, or right when b is negative', op: byLane(false) },
  urhadd: { sym: 'avg', title: 'Average, rounding up', say: '(a + b + 1) / 2', op: (a, b) => (a + b + 1n) >> 1n, unsigned: true },
  uhadd: { sym: 'avg', title: 'Average, rounding down', say: '(a + b) / 2', op: (a, b) => (a + b) >> 1n, unsigned: true },
  srhadd: { sym: 'avg', title: 'Signed average, rounding up', say: '(a + b + 1) / 2', op: (a, b, w) => (sx(a, w) + sx(b, w) + 1n) >> 1n },
  shadd: { sym: 'avg', title: 'Signed average, rounding down', say: '(a + b) / 2', op: (a, b, w) => (sx(a, w) + sx(b, w)) >> 1n },
  uqadd: { sym: '+ sat', title: 'Add without wrapping around (unsigned)', say: 'a + b, stopping at the largest value', op: (a, b, w) => clampU(a + b, w), unsigned: true },
  uqsub: { sym: '− sat', title: 'Subtract without wrapping around (unsigned)', say: 'a − b, stopping at 0', op: (a, b, w) => clampU(a - b, w), unsigned: true },
  sqadd: { sym: '+ sat', title: 'Add without wrapping around (signed)', say: 'a + b, stopping at the ends of the signed range', op: (a, b, w) => clampS(sx(a, w) + sx(b, w), w) },
  sqsub: { sym: '− sat', title: 'Subtract without wrapping around (signed)', say: 'a − b, stopping at the ends of the signed range', op: (a, b, w) => clampS(sx(a, w) - sx(b, w), w) },
};

/** `orr` and `bic` with a constant: set or clear the same bits in every lane. */
function immediateBits(name: 'orr' | 'bic', plain: Handler): Handler {
  const set = name === 'orr';
  const withConstant = (i: Instruction): boolean => i.ops.length === 2 && i.ops[1].k === 'imm';
  return {
    check(i) {
      if (!withConstant(i)) return plain.check(i);
      const [d, k] = i.ops as [RegOp, ImmOp];
      const shift = k.shift ?? 0;
      return isVector(d) && shapeOf(d).bits <= 32 && k.v >= 0n && k.v <= 255n && shift % 8 === 0 && shift < shapeOf(d).bits ? null : `"${name}" with a constant needs a vector register and a constant from 0 to 255, shifted by whole bytes`;
    },
    run(c) {
      if (!withConstant(c.ins)) return plain.run(c);
      const [d, k] = c.ins.ops as [RegOp, ImmOp];
      const s = shapeOf(d);
      const bits = BigInt.asUintN(s.bits, k.v << BigInt(k.shift ?? 0));
      c.role(d.tok, 'dst', 'source and destination');
      c.role(k.tok, 'src2', 'bits, the same for every lane');
      c.title = set ? 'Set bits in every lane' : 'Clear bits in every lane';
      c.pseudo = `{0}[i] = {0}[i] ${set ? '|' : '& ~'} {1}     for every lane`;
      c.explain = `${set ? 'Sets' : 'Clears'} the bits of the constant ${hex(bits)} in each ${s.bits}-bit lane of v${d.n}.`;
      const av = lanesOf(c, d);
      const imm: Elem = { from: { k: 'imm', tok: k.tok }, val: c.val(bits, s.bits, hex(bits)) };
      compute(c, { d: d.n, arr: arrOf(s.bits), clear: true, out: av.map((e) => (set ? e.val.raw | bits : e.val.raw & ~bits) & mask(s.bits)), inputs: av.map((e) => [e, imm]), template: `{a} ${set ? '|' : '& ~'} {b} = {r}` });
    },
  };
}

const popcount = (v: bigint): bigint => BigInt(v.toString(2).split('1').length - 1);
const TWO: Record<string, Two> = {
  neg: { title: 'Negate every lane', template: '0 − {a} = {r}', say: 'the negation', op: (a) => -a },
  abs: { title: 'Absolute value of every lane', template: '|{a}| = {r}', say: 'the absolute value', op: (a, w) => (sx(a, w) < 0n ? -a : a) },
  mvn: { title: 'Flip every bit', template: '~{a} = {r}', say: 'the inverse', op: (a) => ~a, bitwise: true },
  not: { title: 'Flip every bit', template: '~{a} = {r}', say: 'the inverse', op: (a) => ~a, bitwise: true },
  cnt: { title: 'Count the 1 bits of every byte', template: '1 bits in {a} = {r}', say: 'the number of 1 bits', op: popcount },
};

const sum = (a: bigint, b: bigint): bigint => a + b;
const larger = (a: bigint, b: bigint): bigint => (a > b ? a : b);
const smaller = (a: bigint, b: bigint): bigint => (a < b ? a : b);

const addp: Handler = {
  check(i) {
    if (i.ops.length === 2) return across('addp', '', '+', sum, true).check(i);
    return same(3)(i);
  },
  run: (c) => (c.ins.ops.length === 2 ? across('addp', 'Add the two lanes', '+', sum, true).run(c) : addpVector(c)),
};

const longHandlers: Record<string, Handler> = {};
for (const sign of ['u', 's']) {
  const signed = sign === 's' ? 'signed ' : 'unsigned ';
  for (const two2 of ['', '2']) {
    const def = (base: string, k: Long): void => void (longHandlers[sign + base + two2] = long(sign + base + two2, k));
    def('addl', { sym: '+', title: `Add ${signed}lanes into wider ones`, op: (a, b) => a + b });
    def('subl', { sym: '−', title: `Subtract ${signed}lanes into wider ones`, op: (a, b) => a - b });
    def('addw', { sym: '+', title: `Add ${signed}narrow lanes to wide ones`, op: (a, b) => a + b, wideFirst: true });
    def('subw', { sym: '−', title: `Subtract ${signed}narrow lanes from wide ones`, op: (a, b) => a - b, wideFirst: true });
    def('mull', { sym: '×', title: `Multiply ${signed}lanes into wider ones`, op: (a, b) => a * b });
    def('mlal', { sym: '×', title: `Multiply ${signed}lanes and add to wider totals`, op: (a, b) => a * b, into: '+' });
    def('mlsl', { sym: '×', title: `Multiply ${signed}lanes and subtract from wider totals`, op: (a, b) => a * b, into: '−' });
    longHandlers[`${sign}shll${two2}`] = lengthen(`${sign}shll${two2}`);
    longHandlers[`${sign}xtl${two2}`] = lengthen(`${sign}xtl${two2}`);
  }
}

export const simdHandlers: Record<string, Handler> = {
  ...Object.fromEntries(Object.entries(THREE).map(([n, k]) => [n, three(n, k)])),
  ...Object.fromEntries(Object.entries(TWO).map(([n, k]) => [n, two(n, k)])),
  bsl: accumulate('bsl', 'Select bits with a mask', 'Each bit comes from the first source where the old destination bit is 1, and from the second where it is 0.', '{a} ? {b} : {c} = {r}', '{0} = ({1} & {0}) | ({2} & ~{0})', (d, a, b) => (a & d) | (b & ~d), true),
  bit: accumulate('bit', 'Insert bits where the mask is 1', 'Copies the bits of the first source into the destination where the second source (the mask) has a 1.', '{c} ? {b} : {a} = {r}', '{0} = ({1} & {2}) | ({0} & ~{2})', (d, a, b) => (a & b) | (d & ~b), true),
  bif: accumulate('bif', 'Insert bits where the mask is 0', 'Copies the bits of the first source into the destination where the second source (the mask) has a 0.', '{c} ? {a} : {b} = {r}', '{0} = ({0} & {2}) | ({1} & ~{2})', (d, a, b) => (d & b) | (a & ~b), true),
  orr: immediateBits('orr', three('orr', THREE.orr)),
  bic: immediateBits('bic', three('bic', THREE.bic)),
  mla: accumulate('mla', 'Multiply and add, lane by lane', 'Each lane of the destination gets the product of the matching lanes of the sources added to it.', '{a} + {b} × {c} = {r}', '{0}[i] += {1}[i] × {2}[i]', (d, a, b) => d + a * b, false),
  mls: accumulate('mls', 'Multiply and subtract, lane by lane', 'The product of the matching lanes of the sources is subtracted from each lane of the destination.', '{a} − {b} × {c} = {r}', '{0}[i] −= {1}[i] × {2}[i]', (d, a, b) => d - a * b, false),
  ...Object.fromEntries((['shl', 'sshr', 'ushr', 'ssra', 'usra'] as const).map((n) => [n, shiftImm(n)])),
  uzp1: arrange('Gather the even lanes', (a, b) => `Takes lanes 0, 2, 4 … of ${a}, then of ${b}. Compilers use it to narrow or to separate alternating values.`, unzip(0)),
  uzp2: arrange('Gather the odd lanes', (a, b) => `Takes lanes 1, 3, 5 … of ${a}, then of ${b}.`, unzip(1)),
  zip1: arrange('Interleave the lower lanes', (a, b) => `Interleaves the lower halves of ${a} and ${b}: one lane from each in turn.`, zip(false)),
  zip2: arrange('Interleave the upper lanes', (a, b) => `Interleaves the upper halves of ${a} and ${b}: one lane from each in turn.`, zip(true)),
  trn1: arrange('Pair up the even lanes', (a, b) => `Takes the even-numbered lanes of ${a} and ${b}, side by side.`, transpose(0)),
  trn2: arrange('Pair up the odd lanes', (a, b) => `Takes the odd-numbered lanes of ${a} and ${b}, side by side.`, transpose(1)),
  ext,
  rev16: reverse('rev16'),
  rev32: reverse('rev32'),
  rev64: reverse('rev64'),
  addv: across('addv', 'Add across a vector (horizontal sum)', '+', sum, true),
  smaxv: across('smaxv', 'Largest lane (signed)', 'max', larger, true),
  sminv: across('sminv', 'Smallest lane (signed)', 'min', smaller, true),
  umaxv: across('umaxv', 'Largest lane (unsigned)', 'max', larger, false),
  uminv: across('uminv', 'Smallest lane (unsigned)', 'min', smaller, false),
  saddlv: across('saddlv', 'Add across into a wider number (signed)', '+', sum, true, true),
  uaddlv: across('uaddlv', 'Add across into a wider number (unsigned)', '+', sum, false, true),
  addp,
  ...longHandlers,
  xtn: narrow('xtn'),
  xtn2: narrow('xtn2'),
  dup,
  mov,
  ins: insert,
  umov: extract('umov'),
  smov: extract('smov'),
  movi: movImmediate('movi'),
  mvni: movImmediate('mvni'),
};
