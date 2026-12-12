import { MemoryError, type Machine } from '../../../core/machine';
import type { Trace } from '../../../core/types';
import type { Instruction, Program } from '../ast';
import { Ctx, ExecError, type Handler } from '../common';
import { addressHandlers } from './address';
import { aluHandlers } from './alu';
import { branchHandlers } from './branch';
import { condcmpHandlers } from './condcmp';
import { loadstoreHandlers } from './loadstore';
import { simdHandlers } from './simd';

const HANDLERS: Record<string, Handler> = { ...aluHandlers, ...addressHandlers, ...branchHandlers, ...condcmpHandlers, ...loadstoreHandlers, ...simdHandlers };

export const keyOf = (i: Instruction): string => (i.mnem === 'b.cond' ? 'b.cond' : i.arr ? `${i.mnem}.${i.arr}` : i.mnem);

export function check(i: Instruction): string | null {
  const h = HANDLERS[keyOf(i)];
  if (!h) {
    const shown = i.cond ? `b.${i.cond}` : i.arr ? `${i.mnem}.${i.arr}` : i.mnem;
    return `"${shown}" is not supported yet`;
  }
  return h.check(i);
}

export function step(m: Machine, program: Program): Trace {
  if (m.halted) throw new Error('The run has finished');
  const index = program.byPc.get(m.pc);
  if (index === undefined) throw new Error(`There is no instruction at 0x${m.pc.toString(16)}: execution ran off the end of the code`);
  const ins = program.ins[index];
  const c = new Ctx(m, ins, index);
  try {
    HANDLERS[keyOf(ins)].run(c);
  } catch (e) {
    if (e instanceof MemoryError) throw new ExecError(e.message, ins, e);
    throw e;
  }
  m.counts[ins.pc] = (m.counts[ins.pc] ?? 0) + 1;
  m.pc = c.nextPc;
  if (c.end) m.halted = c.end;
  return c.trace();
}
