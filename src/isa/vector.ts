/** How both ISAs build the trace of an instruction that works on the lanes of a vector register. */
import { arrOf, fmtFloat, laneShape } from '../core/lanes';
import type { Effect, Loc, Role, Val } from '../core/types';
import type { TraceBuilder } from './trace';

/** One input of a lane: where it comes from and what it holds. */
export interface Elem {
  from: Loc;
  val: Val;
}

export const laneLoc = (v: number, i: number, bits: number): Loc => ({ k: 'lane', v, i, bits });

/** A lane value as shown: floating point as a number, and `unsigned` integers without a sign. */
export function laneVal(c: TraceBuilder, raw: bigint, bits: number, float = false, unsigned = false): Val {
  const v = c.val(raw, bits);
  if (float) return { ...v, kind: 'int', text: fmtFloat(raw, bits) };
  if (unsigned) return { ...v, kind: 'int', text: v.raw.toString() };
  return { ...v, kind: 'int' };
}

export function show(c: TraceBuilder, v: number, arr: string, overwritten = false): void {
  const e = c.relayout(v, arr, overwritten);
  if (e) c.P(e);
}

/** The lanes of register `v` seen as `arr`; `from`/`count` pick a part (the upper half, for example). */
export function readLanes(c: TraceBuilder, v: number, arr: string, unsigned = false, from = 0, count?: number): Elem[] {
  const { n, bits, float } = laneShape(arr);
  show(c, v, arr);
  return Array.from({ length: count ?? n - from }, (_, k) => ({ from: laneLoc(v, from + k, bits), val: laneVal(c, c.m.getLane(v, from + k, bits), bits, float, unsigned) }));
}

export interface Write {
  d: number;
  arr: string;
  /** Results from lane 0 upwards. */
  out: bigint[];
  /** Lanes above the results are cleared (rather than kept). */
  clear?: boolean;
  unsigned?: boolean;
}

/** Stores the results in the register and returns the zeroing effect for the lanes above them, if they are cleared. */
function store(c: TraceBuilder, w: Write): Effect | null {
  const { n, bits } = laneShape(w.arr);
  const covered = w.out.length >= n;
  // Old bytes are only worth showing when some of them survive.
  show(c, w.d, w.arr, covered || !!w.clear);
  if (w.clear) c.m.V[w.d] = new Uint8Array(16);
  w.out.forEach((x, i) => c.m.setLane(w.d, i, bits, x));
  const used = w.out.length * bits;
  return w.clear && !covered ? { t: 'zero', v: w.d, fromByte: used / 8 } : null;
}

/** Values go straight from their sources to the lanes of the destination: loads, copies, shuffles. */
export function permute(c: TraceBuilder, w: Omit<Write, 'out'> & { items: Elem[] }, role: Role = 'src1'): void {
  const { bits, float } = laneShape(w.arr);
  const out = w.items.map((e) => e.val.raw);
  const zero = store(c, { ...w, out });
  c.P(...w.items.map((e, i): Effect => ({ t: 'move', from: e.from, to: laneLoc(w.d, i, bits), val: laneVal(c, out[i], bits, float, w.unsigned), role })), zero);
}

/**
 * The execution unit computes every lane. `inputs[i]` are the operands of lane `i`, shown as {a}, {b}, {c}. It has room
 * for four formulas; further lanes are computed the same way and their results fly out of those.
 */
export function compute(c: TraceBuilder, w: Write & { inputs: Elem[][]; template: string; label?: (i: number) => string }): void {
  const { bits, float } = laneShape(w.arr);
  const shown = Math.min(4, w.out.length);
  const lanes = [...Array(shown).keys()];
  const name = w.label ?? ((i: number): string => (w.out.length > 4 ? `lane ${i} of ${w.out.length}` : `lane ${i}`));
  const val = (i: number): Val => laneVal(c, w.out[i], bits, float, w.unsigned);
  c.P(...lanes.map((i): Effect => ({ t: 'formula', lane: i, label: name(i), template: w.template })));
  c.P(...lanes.flatMap((i): Effect[] => w.inputs[i].map((e, k) => ({ t: 'move', from: e.from, to: { k: 'eu', lane: i, slot: 'abc'[k] }, val: e.val, role: k ? 'src2' : 'src1' }))));
  c.P(...lanes.map((i): Effect => ({ t: 'produce', lane: i, val: val(i) })));
  const zero = store(c, w);
  c.P(...w.out.map((_, i): Effect => ({ t: 'move', from: { k: 'eu', lane: i % shown, slot: 'r' }, to: laneLoc(w.d, i, bits), val: val(i), role: 'dst' })), zero);
}

export { arrOf };
