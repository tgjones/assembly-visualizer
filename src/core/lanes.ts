/**
 * The ways a 128-bit vector register is shown: integer lanes "16b", "8h", "4s", "2d", and floating-point lanes
 * "4f" (single) and "2f" (double).
 */
import { getLE } from './machine';

export interface LaneShape {
  n: number;
  bits: number;
  float: boolean;
}

const SHAPES: Record<string, LaneShape> = {
  '16b': { n: 16, bits: 8, float: false },
  '8h': { n: 8, bits: 16, float: false },
  '4s': { n: 4, bits: 32, float: false },
  '2d': { n: 2, bits: 64, float: false },
  '4f': { n: 4, bits: 32, float: true },
  '2f': { n: 2, bits: 64, float: true },
};

export const laneShape = (arr: string): LaneShape => SHAPES[arr] ?? SHAPES['4s'];

/** The arrangement with lanes of `bits` bits. */
export const arrOf = (bits: number, float = false): string => (float ? (bits === 64 ? '2f' : '4f') : bits === 8 ? '16b' : bits === 16 ? '8h' : bits === 64 ? '2d' : '4s');

/** A single- or double-precision value from its bits, written as briefly as it can be without misleading. */
export function fmtFloat(raw: bigint, bits: number): string {
  const d = new DataView(new ArrayBuffer(8));
  d.setBigUint64(0, BigInt.asUintN(bits, raw), true);
  const x = bits === 32 ? d.getFloat32(0, true) : d.getFloat64(0, true);
  if (Number.isNaN(x)) return 'NaN';
  if (!Number.isFinite(x)) return x < 0 ? '−∞' : '∞';
  if (Object.is(x, -0)) return '-0';
  return String(Number(x.toPrecision(bits === 32 ? 6 : 10)));
}

/** What lane `i` of a register with these bytes reads as: a signed integer or a floating-point number. */
export function laneText(bytes: Uint8Array, arr: string, i: number): string {
  const { bits, float } = laneShape(arr);
  const raw = getLE(bytes, (i * bits) / 8, bits / 8);
  return float ? fmtFloat(raw, bits) : BigInt.asIntN(bits, raw).toString();
}
