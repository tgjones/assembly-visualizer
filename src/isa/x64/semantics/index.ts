import { MemoryError, type Machine } from '../../../core/machine';
import type { Trace } from '../../../core/types';
import { ExecError } from '../../trace';
import type { Instruction, Program } from '../ast';
import { Ctx, type Handler } from '../common';
import { aluHandlers } from './alu';
import { branchHandlers, cmovcc, jcc, setcc } from './branch';
import { floatHandlers } from './float';
import { intHandlers } from './int';
import { moveHandlers } from './move';
import { simdHandlers } from './simd';

const HANDLERS: Record<string, Handler> = { ...moveHandlers, ...aluHandlers, ...intHandlers, ...branchHandlers, ...simdHandlers, ...floatHandlers };

const handlerOf = (i: Instruction): Handler | undefined => (i.cond ? (i.mnem.startsWith('set') ? setcc : i.mnem.startsWith('cmov') ? cmovcc : jcc) : Object.hasOwn(HANDLERS, i.mnem) ? HANDLERS[i.mnem] : undefined);

export function check(i: Instruction): string | null {
  const h = handlerOf(i);
  return h ? h.check(i) : `"${i.mnem}" is not supported yet`;
}

export function step(m: Machine, program: Program): Trace {
  if (m.halted) throw new Error('The run has finished');
  const index = program.byPc.get(m.pc);
  if (index === undefined) throw new Error(`There is no instruction at 0x${m.pc.toString(16)}: execution ran off the end of the code`);
  const ins = program.ins[index];
  const c = new Ctx(m, ins, index);
  try {
    handlerOf(ins)!.run(c);
  } catch (e) {
    if (e instanceof MemoryError) throw new ExecError(e.message, ins, e);
    throw e;
  }
  m.counts[ins.pc] = (m.counts[ins.pc] ?? 0) + 1;
  m.pc = c.nextPc;
  if (c.end) m.halted = c.end;
  return c.trace();
}
