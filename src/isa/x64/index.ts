import { MemoryError, RETURN_SENTINEL } from '../../core/machine';
import { STACK } from '../../core/start';
import { ExecError } from '../trace';
import type { Isa } from '../types';
import type { Instruction, Program } from './ast';
import { parseProgram } from './parser';
import { R64, RBP, RSP, abiRole } from './registers';
import { step } from './semantics';

export { parseProgram } from './parser';
export { step } from './semantics';
export type { Program } from './ast';

function workingSet(program: Program): { x: number[]; v: number[] } {
  const x = new Set<number>();
  const v = new Set<number>();
  for (const ins of program.ins) {
    if (ins.mnem === 'ret' || ins.mnem === 'call') x.add(RSP);
    for (const o of ins.ops) {
      if (o.k === 'reg') (o.cls === 'xmm' ? v : x).add(o.n);
      if (o.k === 'mem') for (const r of [o.base, o.index]) if (r) x.add(r.n);
    }
  }
  const sort = (s: Set<number>): number[] => [...s].sort((a, b) => a - b);
  return { x: sort(x), v: sort(v) };
}

export const x64: Isa = {
  id: 'x64',
  name: 'x64',
  regName: (kind, n) => (kind === 'x' ? R64[n] : `xmm${n}`),
  allRegs: { x: [...Array(16).keys()], v: [...Array(16).keys()] },
  flagsName: 'FLAGS',
  flags: [
    { key: 'c', name: 'CF', meaning: 'carry' },
    { key: 'z', name: 'ZF', meaning: 'zero' },
    { key: 'n', name: 'SF', meaning: 'sign' },
    { key: 'v', name: 'OF', meaning: 'overflow' },
    { key: 'p', name: 'PF', meaning: 'parity' },
  ],
  pcName: 'rip',
  spName: 'rsp',
  regNotes: { x: '64-bit · rax = all 64 bits, eax = low 32', v: '128-bit · lane 0 on the left' },
  arrLabel: (arr) => ({ '16b': '16 × 8', '8h': '8 × 16', '2d': '2 × 64', '4f': '4 × float', '2f': '2 × double' })[arr] ?? '4 × 32',
  // The return address that the caller's `call` pushed.
  stackSlots: [{ off: -8, size: 8, label: 'return address' }],
  syntax: { comment: /[#;].*$/, register: /\b([re](?:ax|bx|cx|dx|si|di|sp|bp|ip)|r(?:8|9|1[0-5])[dwb]?|[abcd][lx]|[sd]il?|[sb]pl?|xmm\d+)\b/ },
  parse: (src) => parseProgram(src),
  prepare(m, program) {
    const p = program as Program;
    m.pc = p.entry;
    // As if a caller had just run `call`: the return address is on top of the stack.
    m.X[RSP] = STACK.top - 8n;
    m.X[RBP] = STACK.callerFrame;
    m.write(m.X[RSP], 8, RETURN_SENTINEL);
    if (!p.data) return;
    const marks: Record<number, string> = {};
    for (const [name, l] of p.labels) if (l.kind === 'data') marks[l.addr] = name;
    m.addRegion({ name: 'data', base: p.data.base, bytes: p.data.bytes.slice(), readonly: true, marks });
  },
  step: (m, program) => step(m, program as Program),
  workingSet: (p) => workingSet(p as Program),
  abiRole,
  describeFault(err, m) {
    if (!(err instanceof ExecError) || !(err.cause instanceof MemoryError)) return null;
    const ins = err.ins as Instruction;
    const mem = ins.ops.find((o) => o.k === 'mem');
    let base;
    if (mem && mem.k === 'mem' && mem.base) {
      const value = m.X[mem.base.n];
      base = { name: mem.base.text.toLowerCase(), value, offset: BigInt.asIntN(64, err.cause.addr - value) };
    }
    return { insText: ins.text, addr: err.cause.addr, size: err.cause.size, write: err.cause.write, base };
  },
};
