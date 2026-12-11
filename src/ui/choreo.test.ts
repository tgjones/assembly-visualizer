// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Machine } from '../core/machine';
import type { Trace } from '../core/types';
import { arm64 } from '../isa/arm64';
import { buildMachine, evaluateSetup } from '../setup/eval';
import { Choreographer } from './choreo';
import { Stage } from './stage';

const ASM = readFileSync('examples/sum-array/sum-array.s', 'utf8');
const SETUP = '';

// jsdom has no Web Animations API: a flight finishes at once.
(Element.prototype as unknown as { animate: unknown }).animate = function () {
  return { finished: Promise.resolve(), finish() {}, cancel() {} };
};

function makeStage(): { stage: Stage; choreo: Choreographer; unresolved: string[] } {
  document.body.innerHTML = '<div id="sregs"></div><div id="vregs"></div><div id="mem"><div id="memin"></div></div><div id="eulanes"></div><span id="eulabel"></span><div id="minimap"></div><div id="overlay"></div>';
  const $ = (id: string): HTMLElement => document.getElementById(id)!;
  const stage = new Stage({ sregs: $('sregs'), vregs: $('vregs'), memin: $('memin'), tags: $('memin'), eulanes: $('eulanes'), eulabel: $('eulabel'), minimap: $('minimap'), mem: $('mem') });
  const parsed = arm64.parse(ASM);
  const setup = evaluateSetup(SETUP);
  const m = buildMachine(setup);
  arm64.prepare(m, parsed.program);
  stage.build(arm64.workingSet(parsed.program), setup, arm64.abiRole, m.regions.filter((r) => r.readonly));
  stage.clearEU();
  stage.reconcile(m);
  const unresolved: string[] = [];
  const orig = stage.hostFor.bind(stage);
  stage.hostFor = (loc, imm) => {
    const h = orig(loc, imm);
    if (!h || h === stage.els.memin || h === stage.els.sregs || h === stage.els.vregs) unresolved.push(JSON.stringify(loc, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)));
    return h;
  };
  const choreo = new Choreographer(stage, $('overlay'), { imm: () => document.createElement('span'), onBranch: () => undefined });
  return { stage, choreo, unresolved };
}

function snapshot(stage: Stage): string[] {
  return [...stage.hosts.entries()].filter(([k]) => /^(r|l|m):/.test(k)).map(([k, h]) => `${k}=${h.textContent}`);
}

async function runSteps(n: number, phaseMs: number): Promise<{ snaps: string[][]; unresolved: string[]; emptySlots: number }> {
  const { stage, choreo, unresolved } = makeStage();
  const parsed = arm64.parse(ASM);
  const m = buildMachine(evaluateSetup(SETUP));
  arm64.prepare(m, parsed.program);
  const snaps: string[][] = [];
  let emptySlots = 0;
  for (let i = 0; i < n && !m.halted; i++) {
    const after: Machine = m.clone();
    const trace: Trace = arm64.step(after, parsed.program);
    await choreo.play(trace, after, phaseMs);
    Object.assign(m, after);
    emptySlots += [...document.querySelectorAll('.slot')].filter((s) => !s.querySelector('.val')).length;
    snaps.push(snapshot(stage));
  }
  return { snaps, unresolved, emptySlots };
}

describe('choreographer', () => {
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
    const { stage } = makeStage();
    const m = buildMachine(evaluateSetup(SETUP));
    m.X[8] = 123n;
    stage.reconcile(m);
    expect(stage.hosts.get('r:8')!.textContent).toBe('123');
  });
});
