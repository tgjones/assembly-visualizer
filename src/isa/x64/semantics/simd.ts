/** SSE2: moving 128 bits (and less) around, integer operations on lanes, and rearranging lanes. 128-bit only. */
import { mask } from '../../../core/machine';
import { laneShape } from '../../../core/lanes';
import type { Effect } from '../../../core/types';
import { fmtImm } from '../../trace';
import { type Elem, arrOf, compute, laneVal, permute, readLanes, show } from '../../vector';
import type { ImmOp, Instruction, MemOp, Op, RegOp } from '../ast';
import { type Ctx, type Handler, addressPhases, checkAligned, gprLoc, isGpr, isXmm, lower, readGpr, writeGpr } from '../common';

export const isXmmOrMem = (o: Op | undefined, size = 16): boolean => isXmm(o) || (o?.k === 'mem' && o.size === size);
export const two = (i: Instruction, size = 16): string | null =>
  i.ops.length === 2 && isXmm(i.ops[0]) && isXmmOrMem(i.ops[1], size) ? null : `"${i.mnem}" needs an xmm register and an xmm register or ${{ 4: 'dword', 8: 'qword', 16: 'xmmword' }[size]} ptr memory`;

/** The lanes of a memory operand, after showing its address. Legacy SSE instructions require 16 bytes to be aligned. */
export function memLanes(c: Ctx, o: MemOp, arr: string, aligned = true, unsigned = false): Elem[] {
  const { bits, float } = laneShape(arr);
  const addr = addressPhases(c, o);
  if (aligned && o.size === 16) checkAligned(c, addr);
  c.mem = { addr, size: o.size, write: false };
  return Array.from({ length: (o.size * 8) / bits }, (_, i) => {
    const at = addr + BigInt((i * bits) / 8);
    return { from: { k: 'mem', addr: at, size: bits / 8 }, val: laneVal(c, c.m.read(at, bits / 8), bits, float, unsigned) };
  });
}

/** A source operand as lanes: a vector register (its first `count` lanes) or memory. */
export function operand(c: Ctx, o: RegOp | MemOp, arr: string, opts: { unsigned?: boolean; count?: number; aligned?: boolean } = {}): Elem[] {
  return o.k === 'reg' ? readLanes(c, o.n, arr, opts.unsigned, 0, opts.count) : memLanes(c, o, arr, opts.aligned ?? true, opts.unsigned);
}

/** `arr` in its floating-point form when the register already holds floating-point lanes of that width. */
export const keepKind = (c: Ctx, o: RegOp | MemOp, bits: number): string => {
  const now = o.k === 'reg' ? laneShape(c.m.arr[o.n]) : null;
  return arrOf(bits, !!now?.float && now.bits === bits);
};

/** How a register is shown when it is only copied: as it is now. */
const current = (c: Ctx, r: RegOp): string => c.m.arr[r.n];

// ---- moves ---------------------------------------------------------------------------------------------------------

function storeLanes(c: Ctx, src: Elem[], o: MemOp, aligned: boolean): void {
  const addr = addressPhases(c, o);
  if (aligned && o.size === 16) checkAligned(c, addr);
  c.mem = { addr, size: o.size, write: true };
  const bytes = o.size / src.length;
  src.forEach((e, i) => c.m.write(addr + BigInt(i * bytes), bytes, e.val.raw));
  c.P(...src.map((e, i): Effect => ({ t: 'move', from: e.from, to: { k: 'mem', addr: addr + BigInt(i * bytes), size: bytes }, val: e.val, role: 'src1' })));
}

/** `movdqu` and friends: 128 bits between a register and a register or memory. */
function move128(aligned: boolean): Handler {
  return {
    check(i) {
      const [d, s] = i.ops;
      const ok = i.ops.length === 2 && ((isXmm(d) && isXmmOrMem(s)) || (isXmm(s) && isXmmOrMem(d)));
      return ok ? null : `"${i.mnem}" needs xmm registers and at most one "xmmword ptr" memory operand`;
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp | MemOp, RegOp | MemOp];
      const must = aligned ? ' The address must be a multiple of 16, or the processor faults.' : ' Unlike the "aligned" moves, it works at any address.';
      c.pseudo = '{0} = {1}';
      c.role(d.tok, 'dst', 'destination');
      if (d.k === 'mem') {
        const r = s as RegOp;
        c.role(s.tok, 'src1', 'value to store');
        c.title = 'Store 128 bits to memory';
        c.explain = `Writes all 16 bytes of ${lower(s)} to memory.${must}`;
        // Memory is shown in 4-byte cells, so narrower lanes are stored as 32-bit ones.
        const arr = laneShape(current(c, r)).bits < 32 ? '4s' : current(c, r);
        storeLanes(c, readLanes(c, r.n, arr), d, aligned);
        return;
      }
      c.role(s.tok, s.k === 'mem' ? 'addr' : 'src1', s.k === 'mem' ? 'memory to read' : 'source');
      c.title = s.k === 'mem' ? 'Load 128 bits from memory' : 'Copy a vector register';
      c.explain = s.k === 'mem' ? `Reads 16 bytes into ${lower(d)} in one go.${must}` : `Copies all 128 bits of ${lower(s)} into ${lower(d)}.`;
      const arr = s.k === 'reg' ? current(c, s) : '4s';
      permute(c, { d: d.n, arr, items: operand(c, s, arr, { aligned }) });
    },
  };
}

/** `movss` and `movsd`: one floating-point number. From memory it clears the rest of the register; between registers it keeps it. */
function moveScalar(bits: 32 | 64): Handler {
  const name = bits === 32 ? 'movss' : 'movsd';
  const size = bits / 8;
  const arr = arrOf(bits, true);
  return {
    check(i) {
      const [d, s] = i.ops;
      const ok = i.ops.length === 2 && ((isXmm(d) && isXmmOrMem(s, size)) || (isXmm(s) && isXmmOrMem(d, size)));
      return ok ? null : `"${name}" needs an xmm register and an xmm register or ${size}-byte memory`;
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp | MemOp, RegOp | MemOp];
      const kind = bits === 32 ? 'single-precision (32-bit)' : 'double-precision (64-bit)';
      c.pseudo = '{0} = {1}';
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, s.k === 'mem' ? 'addr' : 'src1', s.k === 'mem' ? 'memory to read' : 'source');
      if (d.k === 'mem') {
        c.title = 'Store one floating-point number';
        c.explain = `Writes the ${kind} number in the lowest lane of ${lower(s)} to memory.`;
        storeLanes(c, readLanes(c, (s as RegOp).n, arr, false, 0, 1), d, false);
        return;
      }
      c.title = s.k === 'mem' ? 'Load one floating-point number' : 'Copy the lowest lane';
      c.explain =
        s.k === 'mem'
          ? `Reads a ${kind} number from memory into the lowest lane of ${lower(d)} and clears the lanes above it.`
          : `Copies the lowest ${bits} bits of ${lower(s)} into ${lower(d)}. The other bits of ${lower(d)} stay as they were.`;
      const items = operand(c, s, arr, { count: 1 });
      permute(c, { d: d.n, arr, items, clear: s.k === 'mem' });
    },
  };
}

/** `movd` and `movq`: 32 or 64 bits between lane 0 of a vector register and a general register or memory. */
function moveBits(bits: 32 | 64): Handler {
  const name = bits === 32 ? 'movd' : 'movq';
  const size = bits / 8;
  const cls = bits === 32 ? 'r32' : 'r64';
  return {
    check(i) {
      const [d, s] = i.ops;
      const other = (o: Op | undefined): boolean => (isGpr(o) && o.cls === cls) || (o?.k === 'mem' && o.size === size) || (bits === 64 && isXmm(o));
      return i.ops.length === 2 && ((isXmm(d) && other(s)) || (isXmm(s) && other(d))) ? null : `"${name}" needs an xmm register and a ${bits}-bit register or ${size}-byte memory`;
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp | MemOp, RegOp | MemOp];
      c.pseudo = '{0} = {1}';
      if (isXmm(d)) {
        c.role(d.tok, 'dst', 'destination (lane 0)');
        c.role(s.tok, 'src1', 'source');
        c.title = `Copy ${bits} bits into a vector register`;
        c.explain = `Copies ${bits} bits into lane 0 of ${lower(d)} and clears the rest of it.`;
        const arr = isXmm(s) ? keepKind(c, s, bits) : arrOf(bits);
        let items: Elem[];
        if (isGpr(s)) items = [{ from: gprLoc(s), val: c.val(readGpr(c.m, s), bits) }];
        else items = operand(c, s, arr, { count: 1 });
        permute(c, { d: d.n, arr, items, clear: true });
        return;
      }
      const src = s as RegOp;
      const dst = c.ins.ops[0] as RegOp | MemOp;
      c.role(src.tok, 'src1', 'source (lane 0)');
      c.role(dst.tok, 'dst', 'destination');
      c.title = `Copy ${bits} bits out of a vector register`;
      c.explain = `Copies lane 0 of ${lower(src)}, its lowest ${bits} bits, into ${lower(dst)}.`;
      const [e] = readLanes(c, src.n, keepKind(c, src, bits), false, 0, 1);
      if (dst.k === 'mem') storeLanes(c, [e], dst, false);
      else {
        writeGpr(c.m, dst, e.val.raw);
        c.P({ t: 'move', from: e.from, to: gprLoc(dst), val: c.val(e.val.raw, bits), role: 'src1' }, bits === 32 ? { t: 'zeroUpper', n: dst.n } : null);
      }
    },
  };
}

// ---- lane by lane --------------------------------------------------------------------------------------------------

interface Lanewise {
  bits: 8 | 16 | 32 | 64;
  sym: string;
  title: string;
  /** How one lane changes, as a sentence: "each lane of D gets ... of S". */
  say: (d: string, s: string) => string;
  op: (a: bigint, b: bigint, bits: number) => bigint;
  unsigned?: boolean;
  /** What the instruction gives when both operands are the same register, whatever it holds. */
  self?: 'zero' | 'ones';
}

const SIMD_NOTE = 'One instruction handles all the lanes side by side: Single Instruction, Multiple Data.';
const sx = (v: bigint, bits: number): bigint => BigInt.asIntN(bits, v);
const clampS = (v: bigint, bits: number): bigint => (v < -(1n << BigInt(bits - 1)) ? -(1n << BigInt(bits - 1)) : v > (1n << BigInt(bits - 1)) - 1n ? (1n << BigInt(bits - 1)) - 1n : v);
const clampU = (v: bigint, bits: number): bigint => (v < 0n ? 0n : v > mask(bits) ? mask(bits) : v);

function lanewise(k: Lanewise): Handler {
  const arr = arrOf(k.bits);
  const n = 128 / k.bits;
  return {
    check: (i) => two(i),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      c.role(d.tok, 'dst', 'source 1 and destination');
      c.role(s.tok, 'src2', 'source 2');
      c.title = k.title;
      c.pseudo = `{0}[i] = {0}[i] ${k.sym} {1}[i]     for each of the ${n} lanes`;
      // A register XORed or compared with itself gives the same result whatever it held: the old lanes are not worth showing.
      const self = s.k === 'reg' && s.n === d.n;
      if (self && k.self === 'zero') {
        c.explain = `Anything ${k.sym === '−' ? 'subtracted from' : 'XORed with'} itself is 0, so this clears all 128 bits of ${lower(d)}. Compilers do this to zero a vector accumulator before a loop.`;
        c.pseudo = '{0} = 0';
        show(c, d.n, '4s');
        c.m.V[d.n] = new Uint8Array(16);
        c.P({ t: 'zero', v: d.n, fromByte: 0 });
        return;
      }
      if (self && k.self === 'ones') {
        c.explain = `Every lane equals itself, so this sets all 128 bits of ${lower(d)} to 1: each lane reads as −1. It is a short way to make that constant without reading memory.`;
        c.pseudo = '{0}[i] = -1     for every lane';
        permute(c, { d: d.n, arr, items: Array.from({ length: n }, () => ({ from: { k: 'imm', tok: s.tok }, val: c.val(mask(k.bits), k.bits) })) });
        return;
      }
      const other = s.k === 'mem' ? 'the 16 bytes in memory' : lower(s);
      c.explain = `${k.say(lower(d), other)} The ${n} lanes are ${k.bits} bits each.${k.unsigned ? ' The numbers are treated as unsigned.' : ''} ${SIMD_NOTE}`;
      const b = operand(c, s, arr, { unsigned: k.unsigned });
      const a = readLanes(c, d.n, arr, k.unsigned);
      compute(c, { d: d.n, arr, out: a.map((e, i) => k.op(e.val.raw, b[i].val.raw, k.bits) & mask(k.bits)), inputs: a.map((e, i) => [e, b[i]]), template: `{a} ${k.sym} {b} = {r}`, unsigned: k.unsigned });
    },
  };
}

const lanewiseHandlers: Record<string, Handler> = {};
const def = (name: string, k: Lanewise): void => void (lanewiseHandlers[name] = lanewise(k));

for (const [s, bits] of [['b', 8], ['w', 16], ['d', 32], ['q', 64]] as const) {
  def(`padd${s}`, { bits, sym: '+', title: 'Add lanes (SIMD)', say: (d, o) => `Each lane of ${d} gets the matching lane of ${o} added to it.`, op: (a, b) => a + b });
  def(`psub${s}`, { bits, sym: '−', title: 'Subtract lanes (SIMD)', say: (d, o) => `The matching lane of ${o} is subtracted from each lane of ${d}.`, op: (a, b) => a - b, self: 'zero' });
}
for (const [s, bits] of [['b', 8], ['w', 16], ['d', 32]] as const) {
  def(`pcmpeq${s}`, { bits, sym: '==', title: 'Compare lanes for equality (SIMD)', say: (d, o) => `A lane of ${d} becomes −1 (all bits 1) if it equals the matching lane of ${o}, and 0 if not.`, op: (a, b, w) => (a === b ? mask(w) : 0n), self: 'ones' });
  def(`pcmpgt${s}`, { bits, sym: '>', title: 'Compare lanes, signed (SIMD)', say: (d, o) => `A lane of ${d} becomes −1 (all bits 1) if it is greater than the matching lane of ${o} as a signed number, and 0 if not.`, op: (a, b, w) => (sx(a, w) > sx(b, w) ? mask(w) : 0n), self: 'zero' });
}

// The bit operations work on all 128 bits; they are shown as four lanes. The `ps` and `pd` names do the same thing.
const bitwise: [string[], string, string, (a: bigint, b: bigint) => bigint, (d: string, s: string) => string, 'zero'?][] = [
  [['pand', 'andps', 'andpd'], '&', 'AND of 128 bits', (a, b) => a & b, (d, s) => `Keeps only the bits of ${d} that are also 1 in ${s}.`],
  [['por', 'orps', 'orpd'], '|', 'OR of 128 bits', (a, b) => a | b, (d, s) => `Sets each bit of ${d} that is 1 in ${d} or in ${s}.`],
  [['pxor', 'xorps', 'xorpd'], '^', 'Exclusive OR of 128 bits', (a, b) => a ^ b, (d, s) => `Sets each bit of ${d} to 1 where it differs from the same bit of ${s}. With a mask of sign bits, this negates floating-point numbers.`, 'zero'],
  // `andn` flips the first operand, not the second.
  [['pandn', 'andnps', 'andnpd'], 'andnot', 'AND NOT of 128 bits', (a, b) => ~a & b, (d, s) => `Keeps the bits of ${s} that are 0 in ${d}: it flips ${d} first, then ANDs. With a compare mask in ${d} it keeps the other choice.`],
];
for (const [names, sym, title, op, say, self] of bitwise) {
  for (const name of names) def(name, { bits: 32, sym, title, say, op, self });
}

for (const [name, bits, max, signed] of [['pminub', 8, false, false], ['pmaxub', 8, true, false], ['pminsw', 16, false, true], ['pmaxsw', 16, true, true]] as const) {
  def(name, {
    bits,
    sym: max ? 'max' : 'min',
    title: `${max ? 'Larger' : 'Smaller'} of each pair of lanes`,
    say: (d, o) => `Each lane of ${d} becomes the ${max ? 'larger' : 'smaller'} of itself and the matching lane of ${o}, compared as ${signed ? 'signed' : 'unsigned'} numbers.`,
    op: (a, b, w) => {
      const gt = signed ? sx(a, w) > sx(b, w) : a > b;
      return gt === max ? a : b;
    },
    unsigned: !signed,
  });
}
for (const [s, bits] of [['b', 8], ['w', 16]] as const) {
  def(`pavg${s}`, { bits, sym: 'avg', title: 'Average, rounding up (SIMD)', say: (d, o) => `Each lane of ${d} becomes the average of itself and the matching lane of ${o}, (a + b + 1) / 2.`, op: (a, b) => (a + b + 1n) >> 1n, unsigned: true });
  def(`paddus${s}`, { bits, sym: '+ sat', title: 'Add without wrapping around (unsigned)', say: (d, o) => `Each lane of ${d} gets the matching lane of ${o} added, and stops at the largest value instead of wrapping around.`, op: (a, b, w) => clampU(a + b, w), unsigned: true });
  def(`psubus${s}`, { bits, sym: '− sat', title: 'Subtract without wrapping around (unsigned)', say: (d, o) => `The matching lane of ${o} is subtracted from each lane of ${d}, stopping at 0.`, op: (a, b, w) => clampU(a - b, w), unsigned: true });
  def(`padds${s}`, { bits, sym: '+ sat', title: 'Add without wrapping around (signed)', say: (d, o) => `Each lane of ${d} gets the matching lane of ${o} added, and stops at the ends of the signed range.`, op: (a, b, w) => clampS(sx(a, w) + sx(b, w), w) });
  def(`psubs${s}`, { bits, sym: '− sat', title: 'Subtract without wrapping around (signed)', say: (d, o) => `The matching lane of ${o} is subtracted from each lane of ${d}, stopping at the ends of the signed range.`, op: (a, b, w) => clampS(sx(a, w) - sx(b, w), w) });
}
def('pmullw', { bits: 16, sym: '×', title: 'Multiply lanes, low half', say: (d, o) => `Each lane of ${d} is multiplied by the matching lane of ${o}, and the low 16 bits of the product are kept.`, op: (a, b) => a * b });
def('pmulhw', { bits: 16, sym: '×hi', title: 'Multiply lanes, high half (signed)', say: (d, o) => `Each lane of ${d} is multiplied by the matching lane of ${o} as signed numbers, and the high 16 bits of the product are kept.`, op: (a, b) => (sx(a, 16) * sx(b, 16)) >> 16n });
def('pmulhuw', { bits: 16, sym: '×hi', title: 'Multiply lanes, high half (unsigned)', say: (d, o) => `Each lane of ${d} is multiplied by the matching lane of ${o} as unsigned numbers, and the high 16 bits of the product are kept.`, op: (a, b) => (a * b) >> 16n, unsigned: true });

/** `pmuludq` multiplies lanes 0 and 2 and keeps the whole 64-bit products. */
const pmuludq: Handler = {
  check: (i) => two(i),
  run(c) {
    const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
    c.role(d.tok, 'dst', 'source 1 and destination');
    c.role(s.tok, 'src2', 'source 2');
    c.title = 'Multiply two pairs of 32-bit numbers into 64 bits';
    c.pseudo = '{0}.64[0] = {0}[0] × {1}[0];   {0}.64[1] = {0}[2] × {1}[2]';
    c.explain = `Multiplies lanes 0 and 2 of ${lower(d)} by the same lanes of the source, as unsigned numbers, and keeps both full 64-bit products. SSE2 has no other way to multiply 32-bit lanes, so compilers call it twice and put the low halves back together with shuffles.`;
    const b = operand(c, s, '4s', { unsigned: true });
    const a = readLanes(c, d.n, '4s', true);
    compute(c, { d: d.n, arr: '2d', out: [a[0].val.raw * b[0].val.raw, a[2].val.raw * b[2].val.raw], inputs: [[a[0], b[0]], [a[2], b[2]]], template: '{a} × {b} = {r}', unsigned: true });
  },
};

// ---- shifts --------------------------------------------------------------------------------------------------------

type ShiftKind = 'sll' | 'srl' | 'sra';
function laneShift(kind: ShiftKind, bits: 16 | 32 | 64): Handler {
  const name = `p${kind}${bits === 16 ? 'w' : bits === 32 ? 'd' : 'q'}`;
  const sym = kind === 'sll' ? '<<' : '>>';
  const arr = arrOf(bits);
  return {
    check: (i) => (i.ops.length === 2 && isXmm(i.ops[0]) && i.ops[1].k === 'imm' && i.ops[1].v >= 0n && i.ops[1].v < 256n ? null : `"${name}" needs an xmm register and a constant shift amount`),
    run(c) {
      const [d, k] = c.ins.ops as [RegOp, ImmOp];
      c.role(d.tok, 'dst', 'value to shift and destination');
      c.role(k.tok, 'src2', `shift ${kind === 'sll' ? 'left' : 'right'} by ${k.v}`);
      c.title = `Shift every lane ${kind === 'sll' ? 'left' : 'right'}`;
      c.pseudo = `{0}[i] = {0}[i] ${sym} {1}     for each lane`;
      c.explain = `Shifts each ${bits}-bit lane of ${lower(d)} ${k.v} places to the ${kind === 'sll' ? 'left and fills with zeros' : kind === 'srl' ? 'right and fills with zeros' : 'right and fills with copies of its sign bit'}. Bits never cross from one lane into the next.`;
      const a = readLanes(c, d.n, arr);
      const imm: Elem = { from: { k: 'imm', tok: k.tok }, val: c.val(k.v, bits, fmtImm(k.v)) };
      const op = (v: bigint): bigint => {
        if (kind === 'sra') return BigInt.asUintN(bits, sx(v, bits) >> (k.v < BigInt(bits) ? k.v : BigInt(bits - 1)));
        if (k.v >= BigInt(bits)) return 0n;
        return (kind === 'sll' ? v << k.v : v >> k.v) & mask(bits);
      };
      compute(c, { d: d.n, arr, out: a.map((e) => op(e.val.raw)), inputs: a.map((e) => [e, imm]), template: `{a} ${sym} {b} = {r}` });
    },
  };
}

// ---- rearranging lanes ---------------------------------------------------------------------------------------------

/** Where one lane of a rearrangement comes from: lane `i` of the first operand ('d'), the second ('s'), or zero. */
type Pick = ['d' | 's', number] | 0;

function shuffle(c: Ctx, arr: string, picks: Pick[], usesD: boolean, immTok?: number): void {
  const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
  const b = operand(c, s, arr);
  const a = usesD ? readLanes(c, d.n, arr) : [];
  const zero: Elem = { from: { k: 'imm', tok: immTok ?? s.tok }, val: laneVal(c, 0n, laneShape(arr).bits) };
  permute(c, { d: d.n, arr, items: picks.map((p) => (p === 0 ? zero : (p[0] === 'd' ? a : b)[p[1]])) });
}

const immShape = (name: string) => (i: Instruction): string | null =>
  i.ops.length === 3 && isXmm(i.ops[0]) && isXmmOrMem(i.ops[1]) && i.ops[2].k === 'imm' && i.ops[2].v >= 0n && i.ops[2].v < 256n ? null : `"${name}" needs an xmm register, a source and a constant from 0 to 255`;

/** The four 2-bit fields of a shuffle constant. */
const fields = (v: bigint): number[] => [0, 1, 2, 3].map((i) => Number((v >> BigInt(2 * i)) & 3n));

/** `pshufd`, `pshuflw` and `pshufhw`: lanes of the source, in the order the constant says. */
function pshuf(name: 'pshufd' | 'pshuflw' | 'pshufhw'): Handler {
  return {
    check: immShape(name),
    run(c) {
      const [d, s, imm] = c.ins.ops as [RegOp, RegOp | MemOp, ImmOp];
      const pick = fields(imm.v);
      const first = name === 'pshufhw' ? 4 : 0;
      const n = name === 'pshufd' ? 4 : 8;
      const picks = Array.from({ length: n }, (_, i): Pick => ['s', i >= first && i < first + 4 ? first + pick[i - first] : i]);
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, 'src1', 'source lanes');
      c.role(imm.tok, 'src2', `lanes ${pick.join(', ')}`);
      c.title = name === 'pshufd' ? 'Rearrange 32-bit lanes' : `Rearrange the ${name === 'pshuflw' ? 'low' : 'high'} 16-bit lanes`;
      c.pseudo = name === 'pshufd' ? `{0}[0..3] = {1}[${pick.join('], {1}[')}]` : `{0}[${first}..${first + 3}] = {1}[${pick.map((p) => p + first).join('], {1}[')}];  the other half is copied`;
      c.explain =
        name === 'pshufd'
          ? `Fills each lane of ${lower(d)} with a lane of the source, chosen by two bits of ${fmtImm(imm.v)}: lanes ${pick.join(', ')} of the source, in that order. Compilers use it to bring the upper lanes down, so that a vector can be added up into one number.`
          : `Rearranges the four 16-bit lanes of the ${name === 'pshuflw' ? 'lower' : 'upper'} half of the source according to ${fmtImm(imm.v)} and copies the other half unchanged.`;
      shuffle(c, name === 'pshufd' ? keepKind(c, s, 32) : '8h', picks, false);
    },
  };
}

/** `shufps` and `shufpd`: the lower lanes come from the first operand, the upper ones from the second. */
function shufp(bits: 32 | 64): Handler {
  const name = bits === 32 ? 'shufps' : 'shufpd';
  return {
    check: immShape(name),
    run(c) {
      const [d, s, imm] = c.ins.ops as [RegOp, RegOp | MemOp, ImmOp];
      const f = fields(imm.v);
      const picks: Pick[] = bits === 32 ? [['d', f[0]], ['d', f[1]], ['s', f[2]], ['s', f[3]]] : [['d', Number(imm.v & 1n)], ['s', Number((imm.v >> 1n) & 1n)]];
      c.role(d.tok, 'dst', 'source 1 and destination');
      c.role(s.tok, 'src2', 'source 2');
      c.role(imm.tok, 'src2', 'which lanes');
      c.title = 'Combine lanes of two registers';
      c.pseudo = `{0} = [${picks.map((p) => (p === 0 ? '0' : `{${p[0] === 'd' ? 0 : 1}}[${p[1]}]`)).join(', ')}]`;
      c.explain = `Builds a new value of ${lower(d)}: its lower half is picked from the old ${lower(d)}, its upper half from the source, as the constant ${fmtImm(imm.v)} says.`;
      shuffle(c, keepKind(c, d, bits), picks, true);
    },
  };
}

function fixedShuffle(bits: 8 | 16 | 32 | 64, picks: Pick[], title: string, what: (d: string, s: string) => string): Handler {
  return {
    check: (i) => two(i),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      c.role(d.tok, 'dst', 'source 1 and destination');
      c.role(s.tok, 'src2', 'source 2');
      c.title = title;
      c.pseudo = `{0} = [${picks.slice(0, 4).map((p) => (p === 0 ? '0' : `{${p[0] === 'd' ? 0 : 1}}[${p[1]}]`)).join(', ')}${picks.length > 4 ? ', …' : ''}]`;
      c.explain = what(lower(d), s.k === 'mem' ? 'the memory operand' : lower(s));
      shuffle(c, keepKind(c, d, bits), picks, true);
    },
  };
}

const shuffleHandlers: Record<string, Handler> = {};
const interleave = (name: string, bits: 8 | 16 | 32 | 64, high: boolean): void => {
  const n = 128 / bits;
  const from = high ? n / 2 : 0;
  const picks = Array.from({ length: n }, (_, i): Pick => [i % 2 ? 's' : 'd', from + Math.floor(i / 2)]);
  shuffleHandlers[name] = fixedShuffle(bits, picks, `Interleave the ${high ? 'upper' : 'lower'} lanes`, (d, s) => `Takes the ${high ? 'upper' : 'lower'} half of ${d} and of ${s} and interleaves them: one ${bits}-bit lane from ${d}, then one from ${s}, and so on. Compilers use it to widen numbers, by pairing them with zeros or with their signs.`);
};
for (const [s, bits] of [['bw', 8], ['wd', 16], ['dq', 32], ['qdq', 64]] as const) {
  interleave(`punpckl${s}`, bits, false);
  interleave(`punpckh${s}`, bits, true);
}
interleave('unpcklps', 32, false);
interleave('unpckhps', 32, true);
interleave('unpcklpd', 64, false);
interleave('unpckhpd', 64, true);
shuffleHandlers.movlhps = fixedShuffle(64, [['d', 0], ['s', 0]], 'Move the low half up', (d, s) => `Copies the lower 64 bits of ${s} into the upper half of ${d}.`);
shuffleHandlers.movhlps = fixedShuffle(64, [['s', 1], ['d', 1]], 'Move the high half down', (d, s) => `Copies the upper 64 bits of ${s} into the lower half of ${d}.`);

/** `pslldq` and `psrldq` shift all 128 bits by whole bytes. */
function byteShift(left: boolean): Handler {
  const name = left ? 'pslldq' : 'psrldq';
  return {
    check: (i) => (i.ops.length === 2 && isXmm(i.ops[0]) && i.ops[1].k === 'imm' && i.ops[1].v >= 0n && i.ops[1].v < 256n ? null : `"${name}" needs an xmm register and a number of bytes`),
    run(c) {
      const [d, k] = c.ins.ops as [RegOp, ImmOp];
      const by = Number(k.v);
      c.role(d.tok, 'dst', 'value to shift and destination');
      c.role(k.tok, 'src2', `by ${by} bytes`);
      c.title = `Shift the whole register ${left ? 'left' : 'right'} by bytes`;
      c.pseudo = `{0} = {0} ${left ? '<<' : '>>'} 8 × {1}`;
      c.explain = `Moves all 16 bytes of ${lower(d)} ${by} places towards the ${left ? 'higher' : 'lower'} lanes and fills the gap with zeros.`;
      const arr = by % 4 === 0 ? keepKind(c, d, 32) : '16b';
      const { n, bits } = laneShape(arr);
      const step = by / (bits / 8);
      const a = readLanes(c, d.n, arr);
      const zero: Elem = { from: { k: 'imm', tok: k.tok }, val: laneVal(c, 0n, bits) };
      permute(c, { d: d.n, arr, items: Array.from({ length: n }, (_, i) => a[left ? i - step : i + step] ?? zero) });
    },
  };
}

/** `packuswb`, `packsswb` and `packssdw`: two registers of lanes narrowed to half the width, clamping what does not fit. */
function pack(bits: 16 | 32, unsigned: boolean): Handler {
  const half = bits / 2;
  return {
    check: (i) => two(i),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      c.role(d.tok, 'dst', 'lower lanes and destination');
      c.role(s.tok, 'src2', 'upper lanes');
      c.title = 'Narrow two registers into one';
      c.pseudo = `{0} = narrow_to_${half}_bits({0}), narrow_to_${half}_bits({1})`;
      c.explain = `Makes each ${bits}-bit lane of ${lower(d)}, then of the source, into a ${half}-bit lane. A number outside the ${unsigned ? 'unsigned' : 'signed'} range of ${half} bits is clamped to its nearest end.`;
      const b = operand(c, s, arrOf(bits));
      const all = [...readLanes(c, d.n, arrOf(bits)), ...b];
      const out = all.map((e) => BigInt.asUintN(half, unsigned ? clampU(sx(e.val.raw, bits), half) : clampS(sx(e.val.raw, bits), half)));
      compute(c, { d: d.n, arr: arrOf(half), out, inputs: all.map((e) => [e]), template: 'clamp({a}) = {r}', unsigned });
    },
  };
}

export const simdHandlers: Record<string, Handler> = {
  movdqu: move128(false),
  movups: move128(false),
  movupd: move128(false),
  movdqa: move128(true),
  movaps: move128(true),
  movapd: move128(true),
  movss: moveScalar(32),
  movsd: moveScalar(64),
  movd: moveBits(32),
  movq: moveBits(64),
  ...lanewiseHandlers,
  pmuludq,
  ...Object.fromEntries((['sll', 'srl'] as const).flatMap((k) => ([[`p${k}w`, laneShift(k, 16)], [`p${k}d`, laneShift(k, 32)], [`p${k}q`, laneShift(k, 64)]] as const))),
  psraw: laneShift('sra', 16),
  psrad: laneShift('sra', 32),
  pslldq: byteShift(true),
  psrldq: byteShift(false),
  pshufd: pshuf('pshufd'),
  pshuflw: pshuf('pshuflw'),
  pshufhw: pshuf('pshufhw'),
  shufps: shufp(32),
  shufpd: shufp(64),
  ...shuffleHandlers,
  packuswb: pack(16, true),
  packsswb: pack(16, false),
  packssdw: pack(32, false),
};

