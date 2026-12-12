// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { laneShape } from '../core/lanes';
import { STACK } from '../core/start';
import { detectIsa } from '../isa/detect';
import { testCases } from '../isa/testcases';
import { emptySlots, makeStage, snapshot } from './testing';

/** A shown integer as a bigint, or null for other text. */
function int(text: string): bigint | null {
  return /^-?(0x[0-9a-f]+|\d+)$/.test(text) ? (text.startsWith('-') ? -BigInt(text.slice(1)) : BigInt(text)) : null;
}

/** The same bits, however they are written: an unsigned lane result flies as `200` and the lane then reads `-56`. */
function sameValue(a: string, b: string, bits: number): boolean {
  if (a === b) return true;
  const [x, y] = [int(a), int(b)];
  if (x === null || y === null) return false;
  // A 32-bit register result flies signed (`-17`); the whole register then reads unsigned.
  return BigInt.asUintN(bits, x) === BigInt.asUintN(bits, y) || (x < 0n && BigInt.asUintN(32, x) === y);
}

/** The memory panel shows a fixed part of the stack; the deeper locals of a large frame have no cell to fly to. */
function belowStackWindow(move: string): boolean {
  const loc = JSON.parse(move) as { k: string; addr?: string };
  return loc.k === 'mem' && BigInt(loc.addr!) >= STACK.base && BigInt(loc.addr!) < STACK.top - 0x120n;
}

/** Plays each instruction of a test program once, the first time the run reaches it. */
async function play(src: string): Promise<string[]> {
  const isa = detectIsa(src);
  const { stage, choreo, unresolved, program, m } = makeStage(isa, src);
  const played = new Set<number>();
  const problems: string[] = [];
  // What the moves alone leave on the screen, taken before the choreographer corrects it from the machine.
  let moved: string[] = [];
  const reconcile = stage.reconcile.bind(stage);
  stage.reconcile = (after) => {
    moved = snapshot(stage);
    reconcile(after);
  };
  for (let n = 0; !m.halted && n < 200_000; n++) {
    const pc = m.pc;
    if (played.has(pc)) {
      isa.step(m, program);
      continue;
    }
    played.add(pc);
    reconcile(m);
    const before = m.clone();
    const trace = isa.step(m, program);
    const seen = unresolved.length;
    await choreo.play(trace, m, 0);
    const at = `${before.pc.toString(16)} ${trace.title}`;
    for (const u of unresolved.slice(seen)) if (!belowStackWindow(u)) problems.push(`${at}: no place for ${u}`);
    if (emptySlots()) problems.push(`${at}: an empty slot`);
    if (stage.els.memin.querySelector(':scope > .val')) problems.push(`${at}: a value left lying in the memory panel`);
    // Memory is left out: its cells are words, so a narrower or wider store looks different while it flies.
    snapshot(stage).forEach((now, i) => {
      const [key, value] = now.split('=');
      if (key.startsWith('m:')) return;
      const bits = key.startsWith('l:') ? laneShape(stage.arr[Number(key.split(':')[1])]).bits : 64;
      if (!sameValue(moved[i].split('=')[1], value, bits)) problems.push(`${at}: the moves left ${moved[i]}, the machine has ${now}`);
    });
  }
  return problems;
}

describe.each(testCases())('playing testcases/$program.c', ({ asm }) => {
  it.each(asm)('$file', async ({ src }) => {
    expect(await play(src)).toEqual([]);
  }, 120000);
});
