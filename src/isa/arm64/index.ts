import type { Machine } from '../../core/machine';
import type { Isa, MemAccess } from '../types';
import type { Program, RegOp } from './ast';
import { parseProgram } from './parser';
import { abiRole } from './registers';
import { step } from './semantics';
import { ExecError } from './common';
import { MemoryError } from '../../core/machine';

export { parseProgram } from './parser';
export { step } from './semantics';
export { ExecError } from './common';
export type { Program } from './ast';

const SIZE: Record<string, number> = { x: 8, w: 4, q: 16 };

function workingSet(program: Program): { x: number[]; v: number[] } {
  const x = new Set<number>();
  const v = new Set<number>();
  for (const ins of program.ins) {
    if (ins.mnem === 'ret' || ins.mnem === 'bl') x.add(30);
    const add = (r: RegOp): void => {
      if (r.zr) return;
      (r.cls === 'x' || r.cls === 'w' ? x : v).add(r.n);
    };
    for (const o of ins.ops) {
      if (o.k === 'reg') add(o);
      if (o.k === 'mem') add(o.base);
    }
  }
  const sort = (s: Set<number>): number[] => [...s].sort((a, b) => a - b);
  return { x: sort(x), v: sort(v) };
}

/**
 * Static scan: accesses through argument registers (x0..x7) with a known constant offset, found by walking the
 * code from its entry along every branch (each instruction once) and following simple
 * `add xN, x0, #imm` derivations. Any other write to a tracked register forgets it on that path.
 */
function accesses(program: Program): MemAccess[] {
  const out: MemAccess[] = [];
  type Derived = Map<number, { root: number; off: bigint }>;
  const start: Derived = new Map();
  for (let r = 0; r < 8; r++) start.set(r, { root: r, off: 0n });
  const seen = new Set<number>();
  const work: [number, Derived][] = [[program.byPc.get(program.entry) ?? 0, start]];
  while (work.length) {
    const [idx, d0] = work.pop()!;
    if (idx >= program.ins.length || seen.has(idx)) continue;
    seen.add(idx);
    const ins = program.ins[idx];
    const derived: Derived = new Map(d0);
    const m = ins.ops.find((o) => o.k === 'mem');
    if (m && m.k === 'mem') {
      const d = derived.get(m.base.n);
      const first = ins.ops[0] as RegOp;
      if (d && !m.base.sp && (first.cls === 'x' || first.cls === 'w' || first.cls === 'q')) {
        const size = SIZE[first.cls] * (ins.mnem === 'ldp' || ins.mnem === 'stp' ? 2 : 1);
        out.push({ line: ins.srcLine, text: ins.text, reg: `x${d.root}`, offset: d.off + (m.mode === 'post' ? 0n : m.off), size, write: ins.mnem === 'stp' || ins.mnem === 'str' });
        if (m.mode === 'post') derived.set(m.base.n, { root: d.root, off: d.off + m.off });
      }
    }
    const dst = ins.ops[0];
    const writes = !['cmp', 'tst', 'stp', 'str', 'cbz', 'cbnz', 'b', 'b.cond', 'bl', 'ret'].includes(ins.mnem);
    if (writes && dst && dst.k === 'reg' && (dst.cls === 'x' || dst.cls === 'w') && !dst.sp && !dst.zr && !ins.arr) {
      const src = ins.ops[1];
      const imm = ins.ops[2];
      if (ins.mnem === 'add' && src?.k === 'reg' && imm?.k === 'imm' && derived.has(src.n) && !imm.shift && src.n !== dst.n) {
        const s = derived.get(src.n)!;
        const nd = { root: s.root, off: s.off + imm.v };
        derived.set(dst.n, nd);
        out.push({ line: ins.srcLine, text: ins.text, reg: `x${s.root}`, offset: nd.off, size: 0, write: false, derived: true });
      } else {
        derived.delete(dst.n);
        if (ins.mnem === 'ldp' && ins.ops[1].k === 'reg') derived.delete(ins.ops[1].n);
      }
    }
    const t = ins.ops.find((o) => o.k === 'target');
    if (t && t.k === 'target' && ins.mnem !== 'bl' && ins.mnem !== 'adrp' && ins.mnem !== 'adr' && t.pc !== null) work.push([program.byPc.get(t.pc) ?? -1, derived]);
    if (ins.mnem === 'bl') for (let r = 0; r < 19; r++) derived.delete(r); // a call may change every caller-saved register
    if (ins.mnem !== 'b' && ins.mnem !== 'ret') work.push([idx + 1, derived]);
  }
  return out.sort((a, b) => a.line - b.line);
}

export const arm64: Isa = {
  name: 'ARM64',
  parse: (src) => parseProgram(src),
  prepare(m, program) {
    const p = program as Program;
    m.pc = p.entry;
    if (!p.data) return;
    const marks: Record<number, string> = {};
    for (const [name, l] of p.labels) if (l.kind === 'data') marks[l.addr] = name;
    m.addRegion({ name: 'data', base: p.data.base, bytes: p.data.bytes.slice(), readonly: true, marks });
  },
  step: (m: Machine, program: unknown) => step(m, program as Program),
  workingSet: (p) => workingSet(p as Program),
  abiRole,
  accesses: (p) => accesses(p as Program),
  describeFault(err, m) {
    if (!(err instanceof ExecError) || !(err.cause instanceof MemoryError)) return null;
    const mem = err.ins.ops.find((o) => o.k === 'mem');
    const base = mem && mem.k === 'mem' ? { name: mem.base.text.toLowerCase(), value: mem.base.sp ? m.sp : m.X[mem.base.n], offset: mem.mode === 'post' ? 0n : mem.off } : undefined;
    return { insText: err.ins.text, addr: err.cause.addr, size: err.cause.size, write: err.cause.write, base };
  },
};
