/** Lane values that find the corners of integer and floating-point instructions. */
import { putLE } from '../../src/core/machine';

export const INT_LANES = [0n, 1n, 0x7f7f7f7f7f7f7f7fn, 0x8080808080808080n, 0xffffffffffffffffn, 0x00ff00ff00ff00ffn, 0x7fff8000ffff0001n, 0x8000000080000000n, 0x7fffffff7fffffffn, 0x0123456789abcdefn, 0x8000000000000000n, 0x0000000100000002n, 0xfffffffeffffffffn];

const f32 = (x: number): bigint => BigInt(new Uint32Array(new Float32Array([x]).buffer)[0]);
const f64 = (x: number): bigint => new BigUint64Array(new Float64Array([x]).buffer)[0];
const NUMBERS = [0, -0, 1, -1, 1.5, 2.5, -2.5, 0.1, 3, 1e10, -1e10, 1e-10, 2147483648, -2147483904, 4294967296, 1e30, Infinity, -Infinity];
/** Numbers, then a quiet NaN of each sign with a payload, signalling NaNs, a denormal and the largest finite value. */
export const FLOATS = [...NUMBERS.map(f32), 0x7fc00001n, 0xffc01234n, 0x7f800001n, 0xffa00000n, 1n, 0x7f7fffffn];
export const DOUBLES = [...[...NUMBERS, 9223372036854775808, 1e300].map(f64), 0x7ff8000000000001n, 0xfff8000000001234n, 0x7ff0000000000001n, 0xfff4000000000000n, 1n, 0x7fefffffffffffffn];

/** Fills the 16 bytes with lanes of `bits` bits taken from `values`, starting at `from` and stepping so that pairs vary. */
export function fillLanes(v: Uint8Array, values: bigint[], bits: number, from: number): void {
  for (let i = 0; i < 128 / bits; i++) putLE(v, (i * bits) / 8, bits / 8, values[(from + i * 7) % values.length]);
}
