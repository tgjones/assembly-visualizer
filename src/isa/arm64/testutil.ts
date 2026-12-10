import { Machine, RETURN_SENTINEL, putLE } from '../../core/machine';
import type { Trace } from '../../core/types';
import { arm64, type Program } from './index';

export const STACK_TOP = 0xf000n;
export const CALLER_FP = 0xf040n;

export interface Setup {
  x?: Record<number, bigint>;
  regions?: { name: string; base: bigint; bytes: Uint8Array }[];
}

export function machine(setup: Setup = {}): Machine {
  const m = new Machine();
  for (const r of setup.regions ?? []) m.addRegion({ ...r, bytes: r.bytes.slice() });
  m.addRegion({ name: 'stack', base: 0xefe0n, bytes: new Uint8Array(0x30) });
  m.X[29] = CALLER_FP;
  m.X[30] = RETURN_SENTINEL;
  m.sp = STACK_TOP;
  for (const [k, v] of Object.entries(setup.x ?? {})) m.X[+k] = v;
  return m;
}

/** An array block as the original function expects: 24 bytes of header, u64 length @0x18, i32 data @0x20. */
export function arrayBlock(values: number[], base = 0x1000n): { name: string; base: bigint; bytes: Uint8Array } {
  const bytes = new Uint8Array(Math.ceil((0x20 + 4 * values.length) / 16) * 16);
  putLE(bytes, 0x18, 8, BigInt(values.length));
  values.forEach((v, i) => putLE(bytes, 0x20 + 4 * i, 4, BigInt(v)));
  return { name: 'arr', base, bytes };
}

export function load(src: string): { program: Program; lines: ReturnType<typeof arm64.parse>['lines'] } {
  const r = arm64.parse(src);
  if (r.errors.length) throw new Error(r.errors.map((e) => `line ${e.line + 1}: ${e.message}`).join('\n'));
  return { program: r.program as Program, lines: r.lines };
}

export function run(m: Machine, program: Program, max = 100000): Trace[] {
  const traces: Trace[] = [];
  while (!m.halted && traces.length < max) traces.push(arm64.step(m, program) as Trace);
  return traces;
}
