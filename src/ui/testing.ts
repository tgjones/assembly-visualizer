// A stage and choreographer on a minimal page, for the UI tests (jsdom).
import { newMachine } from '../core/start';
import type { Isa } from '../isa/types';
import { Choreographer } from './choreo';
import { Stage } from './stage';

// jsdom has no Web Animations API: a flight finishes at once.
(Element.prototype as unknown as { animate: unknown }).animate = function () {
  return { finished: Promise.resolve(), finish() {}, cancel() {} };
};

/** Builds the stage for a program. `unresolved` collects the moves that had no place of their own to go to. */
export function makeStage(isa: Isa, asm: string) {
  document.body.innerHTML = '<div id="sregs"></div><div id="vregs"></div><div id="mem"><div id="memin"></div></div><div id="eulanes"></div><span id="eulabel"></span><div id="minimap"></div><div id="overlay"></div>';
  const $ = (id: string): HTMLElement => document.getElementById(id)!;
  const stage = new Stage({ sregs: $('sregs'), vregs: $('vregs'), memin: $('memin'), tags: $('memin'), eulanes: $('eulanes'), eulabel: $('eulabel'), minimap: $('minimap'), mem: $('mem') });
  const { program } = isa.parse(asm);
  const m = newMachine();
  isa.prepare(m, program);
  stage.build(isa, isa.workingSet(program), m.regions.filter((r) => r.readonly));
  stage.clearEU();
  stage.reconcile(m);
  const unresolved: string[] = [];
  const orig = stage.hostFor.bind(stage);
  stage.hostFor = (loc, imm) => {
    const h = orig(loc, imm);
    if (!h || h === stage.els.memin || h === stage.els.sregs || h === stage.els.vregs) unresolved.push(JSON.stringify(loc, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)));
    return h;
  };
  const choreo = new Choreographer(stage, $('overlay'), { imm: () => document.createElement('span') });
  return { stage, choreo, unresolved, program, m };
}

/** What the registers, lanes and memory cells show. */
export function snapshot(stage: Stage): string[] {
  return [...stage.hosts.entries()].filter(([k]) => /^(r|l|m):/.test(k)).map(([k, h]) => `${k}=${h.textContent}`);
}

/** Execution unit slots that were laid out but never got a value. */
export function emptySlots(): number {
  return [...document.querySelectorAll('.slot')].filter((s) => !s.querySelector('.val')).length;
}
