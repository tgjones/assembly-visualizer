import { MemoryError, type Machine } from '../../../core/machine';
import type { Trace } from '../../../core/types';
import type { Instruction, Program } from '../ast';
import { Ctx, ExecError, type Handler } from '../common';
import { addressHandlers } from './address';
import { aluHandlers } from './alu';
import { branchHandlers } from './branch';
import { condcmpHandlers } from './condcmp';
import { floatHandlers } from './float';
import { intHandlers } from './int';
import { loadstoreHandlers } from './loadstore';
import { simdHandlers } from './simd';

const HANDLERS: Record<string, Handler> = { ...aluHandlers, ...intHandlers, ...addressHandlers, ...branchHandlers, ...condcmpHandlers, ...loadstoreHandlers };
/** Forms with a vector or floating-point register share names with the general-register ones (`add`, `and`, `mov`, `neg` …). */
const VECTOR: Record<string, Handler> = { ...simdHandlers, ...floatHandlers };

/** Loads and stores are not in `VECTOR`, so `ldr q0` finds its handler among the others. */
function handlerOf(i: Instruction): Handler | undefined {
  const vector = i.ops.some((o) => o.k === 'reg' && 'qvsdhb'.includes(o.cls));
  if (vector && Object.hasOwn(VECTOR, i.mnem)) return VECTOR[i.mnem];
  return Object.hasOwn(HANDLERS, i.mnem) ? HANDLERS[i.mnem] : undefined;
}

export function check(i: Instruction): string | null {
  const h = handlerOf(i);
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
