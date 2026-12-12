import type { Machine } from '../../core/machine';
import type { Isa } from '../types';
import type { Instruction, Program, RegOp } from './ast';
import { parseProgram } from './parser';
import { abiRole } from './registers';
import { step } from './semantics';
import { ExecError } from './common';
import { MemoryError, RETURN_SENTINEL } from '../../core/machine';
import { STACK } from '../../core/start';

export { parseProgram } from './parser';
export { step } from './semantics';
export { ExecError } from './common';
export type { Program } from './ast';

function workingSet(program: Program): { x: number[]; v: number[] } {
  const x = new Set<number>();
  const v = new Set<number>();
  for (const ins of program.ins) {
    if (ins.mnem === 'ret' || ins.mnem === 'bl' || ins.mnem === 'blr') x.add(30);
    const add = (r: RegOp): void => {
      if (r.zr) return;
      (r.cls === 'x' || r.cls === 'w' ? x : v).add(r.n);
    };
    for (const o of ins.ops) {
      if (o.k === 'reg') add(o);
      if (o.k === 'mem') {
        add(o.base);
        if (o.index) add(o.index.reg);
      }
    }
  }
  const sort = (s: Set<number>): number[] => [...s].sort((a, b) => a - b);
  return { x: sort(x), v: sort(v) };
}

export const arm64: Isa = {
  id: 'arm64',
  name: 'ARM64',
  regName: (kind, n) => (kind === 'x' && n === 31 ? 'sp' : `${kind}${n}`),
  allRegs: { x: [...Array(32).keys()], v: [...Array(32).keys()] },
  flagsName: 'NZCV',
  flags: [
    { key: 'n', name: 'N', meaning: 'negative' },
    { key: 'z', name: 'Z', meaning: 'zero' },
    { key: 'c', name: 'C', meaning: 'carry' },
    { key: 'v', name: 'V', meaning: 'overflow' },
  ],
  pcName: 'pc',
  spName: 'sp',
  regNotes: { x: '64-bit · x = all 64 bits, w = low 32', v: '128-bit · lane 0 on the left' },
  arrLabel: (arr) => ({ '4f': '.4s float', '2f': '.2d float' })[arr] ?? `.${arr}`,
  stackSlots: [],
  syntax: { comment: /(;|\/\/).*$/, register: /\b(sp|wsp|xzr|wzr|[xwqvsdhb]\d+)(\.\w+)?(\[\d+\])?\b/ },
  parse: (src) => parseProgram(src),
  prepare(m, program) {
    const p = program as Program;
    m.pc = p.entry;
    m.sp = STACK.top;
    m.X[29] = STACK.callerFrame;
    m.X[30] = RETURN_SENTINEL;
    if (!p.data) return;
    const marks: Record<number, string> = {};
    for (const [name, l] of p.labels) if (l.kind === 'data') marks[l.addr] = name;
    m.addRegion({ name: 'data', base: p.data.base, bytes: p.data.bytes.slice(), readonly: true, marks });
  },
  step: (m: Machine, program: unknown) => step(m, program as Program),
  workingSet: (p) => workingSet(p as Program),
  abiRole,
  describeFault(err, m) {
    if (!(err instanceof ExecError) || !(err.cause instanceof MemoryError)) return null;
    const ins = err.ins as Instruction;
    const mem = ins.ops.find((o) => o.k === 'mem');
    const base = mem && mem.k === 'mem' ? { name: mem.base.text.toLowerCase(), value: mem.base.sp ? m.sp : m.X[mem.base.n], offset: mem.mode === 'post' ? 0n : mem.off } : undefined;
    return { insText: ins.text, addr: err.cause.addr, size: err.cause.size, write: err.cause.write, base };
  },
};
