// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Machine } from '../core/machine';
import type { Trace } from '../core/types';
import { arm64 } from '../isa/arm64';
import type { Isa } from '../isa/types';
import { x64 } from '../isa/x64';
import { newMachine } from '../core/start';
import { emptySlots, makeStage, snapshot } from './testing';

const ASM = readFileSync('examples/sum-array/sum-array.s', 'utf8');
const X64_ASM = readFileSync('examples/sum-array-x64/sum-array-x64.s', 'utf8');

async function runSteps(n: number, phaseMs: number, isa: Isa = arm64, asm = ASM): Promise<{ snaps: string[][]; unresolved: string[]; emptySlots: number }> {
  const { stage, choreo, unresolved, program, m } = makeStage(isa, asm);
  const snaps: string[][] = [];
  let empty = 0;
  for (let i = 0; i < n && !m.halted; i++) {
    const after: Machine = m.clone();
    const trace: Trace = isa.step(after, program);
    await choreo.play(trace, after, phaseMs);
    Object.assign(m, after);
    empty += emptySlots();
    snaps.push(snapshot(stage));
  }
  return { snaps, unresolved, emptySlots: empty };
}

describe('choreographer', () => {
  it('plays the whole x64 example the same way, animated or instant', async () => {
    const a = await runSteps(200, 1, x64, X64_ASM);
    const b = await runSteps(200, 0, x64, X64_ASM);
    expect(a.unresolved).toEqual([]);
    expect(a.emptySlots).toBe(0);
    expect(b.snaps).toEqual(a.snaps);
  }, 60000);
  it.each(['copy-add-x64', 'copy-add-vectorizable-x64'])('animates all of examples/%s', async (name) => {
    const asm = readFileSync(`examples/${name}/${name}.s`, 'utf8');
    const a = await runSteps(400, 1, x64, asm);
    const b = await runSteps(400, 0, x64, asm);
    expect(a.unresolved).toEqual([]);
    expect(a.emptySlots).toBe(0);
    expect(b.snaps).toEqual(a.snaps);
  }, 120000);
  it('lands every move in an existing host and fills every formula slot', async () => {
    const r = await runSteps(40, 1);
    expect(r.unresolved).toEqual([]);
    expect(r.emptySlots).toBe(0);
  });
  it('instant mode gives the same final state as animated mode', async () => {
    const a = await runSteps(60, 1);
    const b = await runSteps(60, 0);
    expect(b.snaps).toEqual(a.snaps);
  });
  it('shows the machine state after every step, even when skipped (reconcile)', async () => {
    const { stage } = makeStage(arm64, ASM);
    const m = newMachine();
    m.X[8] = 123n;
    stage.reconcile(m);
    expect(stage.hosts.get('r:8')!.textContent).toBe('123');
  });
});
