/**
 * IEEE single and double precision on raw bits, so that NaN payloads, signed zeros and rounding come out as the
 * processors produce them. x86 and ARM differ in which NaN they keep, in min/max and in out-of-range conversions.
 */
export type Flavour = 'x86' | 'arm';
export type FBits = 32 | 64;

const view = new DataView(new ArrayBuffer(8));
export function toNum(raw: bigint, bits: number): number {
  view.setBigUint64(0, BigInt.asUintN(bits, raw), true);
  return bits === 32 ? view.getFloat32(0, true) : view.getFloat64(0, true);
}
/** Rounds a double to the format and returns its bits. Not for NaN, whose payload JavaScript does not keep. */
export function fromNum(x: number, bits: number): bigint {
  view.setBigUint64(0, 0n);
  if (bits === 32) view.setFloat32(0, x, true);
  else view.setFloat64(0, x, true);
  return view.getBigUint64(0, true);
}

const fracBits = (bits: number): bigint => (bits === 32 ? 23n : 52n);
const signBit = (bits: number): bigint => 1n << BigInt(bits - 1);
const expMask = (bits: number): bigint => (bits === 32 ? 0x7f800000n : 0x7ff0000000000000n);
const quietBit = (bits: number): bigint => 1n << (fracBits(bits) - 1n);

export const isNaNBits = (a: bigint, bits: number): boolean => (a & ~signBit(bits)) > expMask(bits);
const isSNaN = (a: bigint, bits: number): boolean => isNaNBits(a, bits) && !(a & quietBit(bits));
const quiet = (a: bigint, bits: number): bigint => a | quietBit(bits);
/** The NaN an invalid operation such as ∞ − ∞ produces. x86's has the sign bit set. */
const defaultNaN = (bits: number, fl: Flavour): bigint => expMask(bits) | quietBit(bits) | (fl === 'x86' ? signBit(bits) : 0n);

/** The NaN that an operation on these inputs returns, or null when none is a NaN. */
function nanOf(inputs: bigint[], bits: number, fl: Flavour): bigint | null {
  const nan = (fl === 'arm' ? inputs.find((a) => isSNaN(a, bits)) : undefined) ?? inputs.find((a) => isNaNBits(a, bits));
  return nan === undefined ? null : quiet(nan, bits);
}
const result = (x: number, bits: number, fl: Flavour): bigint => (Number.isNaN(x) ? defaultNaN(bits, fl) : fromNum(x, bits));

export type FOp = 'add' | 'sub' | 'mul' | 'div';
export function farith(op: FOp, a: bigint, b: bigint, bits: number, fl: Flavour): bigint {
  const nan = nanOf([a, b], bits, fl);
  if (nan !== null) return nan;
  const x = toNum(a, bits);
  const y = toNum(b, bits);
  // A single-precision result computed in double and rounded once more is still correctly rounded.
  return result(op === 'add' ? x + y : op === 'sub' ? x - y : op === 'mul' ? x * y : x / y, bits, fl);
}
export function fsqrt(a: bigint, bits: number, fl: Flavour): bigint {
  return nanOf([a], bits, fl) ?? result(Math.sqrt(toNum(a, bits)), bits, fl);
}

/** x86 `min`/`max`: the second operand whenever the first is not strictly smaller (larger), so also for NaN and for ±0. */
export const x86MinMax = (max: boolean, a: bigint, b: bigint, bits: number): bigint => ((max ? toNum(a, bits) > toNum(b, bits) : toNum(a, bits) < toNum(b, bits)) ? a : b);

/** ARM `fmin`/`fmax` (NaN wins) and `fminnm`/`fmaxnm` (a number wins over a quiet NaN); -0 counts as less than +0. */
export function armMinMax(max: boolean, number: boolean, a: bigint, b: bigint, bits: number): bigint {
  const quietOnly = (v: bigint): boolean => isNaNBits(v, bits) && !isSNaN(v, bits);
  if (number && quietOnly(a) && !isNaNBits(b, bits)) return b;
  if (number && quietOnly(b) && !isNaNBits(a, bits)) return a;
  const nan = nanOf([a, b], bits, 'arm');
  if (nan !== null) return nan;
  const x = toNum(a, bits);
  const y = toNum(b, bits);
  if (x === 0 && y === 0) return max ? a & b : a | b;
  return (max ? x > y : x < y) ? a : b;
}

/** Mantissa and power of two of a finite number: value = m × 2^e. */
function exact(a: bigint, bits: number): { m: bigint; e: number } {
  const f = fracBits(bits);
  const exp = Number((a & expMask(bits)) >> f);
  const frac = a & ((1n << f) - 1n);
  const m = exp ? frac | (1n << f) : frac;
  const bias = bits === 32 ? 127 : 1023;
  return { m: a & signBit(bits) ? -m : m, e: (exp || 1) - bias - Number(f) };
}

/** The bits of m × 2^e rounded to nearest, ties to even. */
export function roundExact(m: bigint, e: number, bits: number): bigint {
  if (m === 0n) return 0n;
  const sign = m < 0n ? signBit(bits) : 0n;
  let a = m < 0n ? -m : m;
  const f = Number(fracBits(bits));
  const bias = bits === 32 ? 127 : 1023;
  const len = a.toString(2).length;
  // The exponent of the lowest bit that is kept: below the normal range the spacing stops shrinking.
  const low = Math.max(e + len - 1 - f, 1 - bias - f);
  const drop = low - e;
  if (drop > 0) {
    const rest = a & ((1n << BigInt(drop)) - 1n);
    const half = 1n << BigInt(drop - 1);
    a >>= BigInt(drop);
    if (rest > half || (rest === half && a & 1n)) a++;
  } else a <<= BigInt(-drop);
  // Adding the mantissa to the exponent field carries into the exponent by itself when rounding grew a bit.
  const out = (BigInt(low + f + bias - 1) << BigInt(f)) + a;
  return sign | (out >= expMask(bits) ? expMask(bits) : out);
}

/** ARM fused multiply-add, addend + a × b with one rounding. */
export function fma(addend: bigint, a: bigint, b: bigint, bits: number): bigint {
  const x = toNum(a, bits);
  const y = toNum(b, bits);
  const z = toNum(addend, bits);
  const zeroTimesInf = (x === 0 && Math.abs(y) === Infinity) || (y === 0 && Math.abs(x) === Infinity);
  if (zeroTimesInf && isNaNBits(addend, bits) && !isSNaN(addend, bits)) return defaultNaN(bits, 'arm');
  const nan = nanOf([addend, a, b], bits, 'arm');
  if (nan !== null) return nan;
  if (![x, y, z].every(Number.isFinite)) return result(Number.isFinite(x) && Number.isFinite(y) ? z : x * y + z, bits, 'arm');
  const p = exact(a, bits);
  const q = exact(b, bits);
  const r = exact(addend, bits);
  const pm = p.m * q.m;
  const pe = p.e + q.e;
  const e = Math.min(pe, r.e);
  const sum = (pm << BigInt(pe - e)) + (r.m << BigInt(r.e - e));
  if (sum !== 0n) return roundExact(sum, e, bits);
  // An exact zero is negative only when both halves are negative zeros.
  const sign = signBit(bits);
  return pm === 0n && r.m === 0n && (a ^ b) & sign && addend & sign ? sign : 0n;
}

export const intToFloat = (v: bigint, bits: number): bigint => roundExact(v, 0, bits);

/** Truncates towards zero. Out of range, ARM gives the nearest end of the range (NaN: 0) and x86 the smallest number. */
export function floatToInt(a: bigint, fbits: number, ibits: number, signed: boolean, fl: Flavour): bigint {
  const x = toNum(a, fbits);
  const min = signed ? -(1n << BigInt(ibits - 1)) : 0n;
  const max = (1n << BigInt(signed ? ibits - 1 : ibits)) - 1n;
  const out = (v: bigint): bigint => BigInt.asUintN(ibits, v);
  if (Number.isNaN(x)) return out(fl === 'x86' ? min : 0n);
  const v = Number.isFinite(x) ? BigInt(Math.trunc(x)) : x < 0 ? min - 1n : max + 1n;
  if (v >= min && v <= max) return out(v);
  return out(fl === 'x86' ? min : v < min ? min : max);
}

/** Converts between single and double. A NaN keeps its sign and the top bits of its payload. */
export function fconvert(a: bigint, from: number, to: number): bigint {
  if (!isNaNBits(a, from)) return fromNum(toNum(a, from), to);
  const sign = a & signBit(from) ? signBit(to) : 0n;
  const frac = a & ((1n << fracBits(from)) - 1n);
  const moved = to > from ? frac << 29n : frac >> 29n;
  return sign | expMask(to) | quietBit(to) | moved;
}

export type Order = 'lt' | 'eq' | 'gt' | 'unordered';
export function fcompare(a: bigint, b: bigint, bits: number): Order {
  const x = toNum(a, bits);
  const y = toNum(b, bits);
  return x < y ? 'lt' : x > y ? 'gt' : x === y ? 'eq' : 'unordered';
}
