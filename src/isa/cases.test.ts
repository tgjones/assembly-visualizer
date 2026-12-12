import { describe, expect, it } from 'vitest';
import { newMachine } from '../core/start';
import { detectIsa } from './detect';
import { testCases } from './testcases';

/** Far more than any of the programs needs; stops one that loops forever. */
const MAX_STEPS = 200_000;

describe.each(testCases())('testcases/$program.c', ({ expect: value, asm }) => {
  it.each(asm)('$file returns the expected value', ({ isa: id, src }) => {
    const isa = detectIsa(src);
    expect(isa.id).toBe(id);
    const { errors, program } = isa.parse(src);
    expect(errors).toEqual([]);
    const m = newMachine();
    isa.prepare(m, program);
    for (let n = 0; !m.halted && n < MAX_STEPS; n++) isa.step(m, program);
    expect(m.halted?.ok, m.halted?.msg ?? 'still running').toBe(true);
    expect(Number(BigInt.asIntN(32, m.X[0]))).toBe(value);
  }, 60000);
});
