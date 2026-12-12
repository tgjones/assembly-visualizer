import type { Machine } from '../core/machine';
import type { Effect, Trace } from '../core/types';
import { laneShape } from '../core/lanes';
import { fmtVal } from './format';
import { mkVal, setHostText, type Stage } from './stage';

export interface ChoreoHooks {
  /** The element that shows an immediate (a constant inside the instruction) in the instruction strip. */
  imm(tok: number): HTMLElement | null;
}

type Move = Extract<Effect, { t: 'move' }>;
/** Length of the lead-in, in phases. */
const LEAD = 0.8;

/** Turns a trace into a timeline of moves of persistent value elements. */
/**
 * Where the chip will sit once it lands. A host can be much wider than its value (a register's value is left-aligned),
 * so the chip is measured in place instead of flying to the middle of the host and jumping.
 */
function landingRect(dst: HTMLElement, chip: HTMLElement): DOMRect {
  const old = dst.querySelector<HTMLElement>(':scope > .val');
  const probe = chip.cloneNode(true) as HTMLElement;
  probe.style.visibility = 'hidden';
  if (old) old.style.display = 'none';
  dst.appendChild(probe);
  const r = probe.getBoundingClientRect();
  probe.remove();
  if (old) old.style.display = '';
  return r;
}

/**
 * For each phase, whether the execution unit shows several lanes. A formula in lane 0 starts a new calculation,
 * which keeps its layout until the next one (an address first, then four additions side by side, for example).
 */
function multiLane(phases: Trace['phases']): boolean[] {
  const multi = phases.map(() => false);
  let start = 0;
  let many = false;
  const close = (end: number): void => void multi.fill(many, start, end);
  phases.forEach((phase, p) => {
    if (phase.some((e) => e.t === 'formula' && e.lane === 0)) {
      close(p);
      start = p;
      many = false;
    }
    many ||= phase.some((e) => e.t === 'formula' && e.lane > 0);
  });
  close(phases.length);
  return multi;
}

export class Choreographer {
  private anims = new Set<Animation>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  /** Wake the pending sleeps of a cancelled play. */
  private wakers = new Set<() => void>();
  /** Counts plays; a play whose number is no longer current stops at its next await. */
  private gen = 0;
  private playing: Promise<void> = Promise.resolve();

  constructor(
    private stage: Stage,
    private overlay: HTMLElement,
    private hooks: ChoreoHooks,
  ) {}

  /** Stops the play in progress: running flights land and nothing more is applied. Resolves once it has stopped; the caller then sets the stage. */
  cancel(): Promise<void> {
    this.gen++;
    for (const a of this.anims) a.finish();
    this.anims.clear();
    for (const wake of this.wakers) wake();
    return this.playing;
  }

  /**
   * Plays the trace. `phaseMs` of 0 means instant. Ends by making the stage agree with `after`, unless cancelled.
   * `lead` holds the cleared execution unit for a moment first, so the viewer can take in the instruction before anything moves.
   */
  play(trace: Trace, after: Machine, phaseMs: number, lead = false): Promise<void> {
    this.playing = this.perform(trace, after, phaseMs, lead, ++this.gen);
    return this.playing;
  }

  private async perform(trace: Trace, after: Machine, phaseMs: number, lead: boolean, gen: number): Promise<void> {
    const live = (): boolean => gen === this.gen;
    const stage = this.stage;
    stage.clearEU();
    stage.slotChars.clear();
    for (const e of trace.phases.flat()) {
      const slot = e.t === 'move' && e.to.k === 'eu' ? `${e.to.lane}:${e.to.slot}` : e.t === 'produce' ? `${e.lane}:r` : null;
      const val = e.t === 'move' || e.t === 'produce' ? e.val : null;
      if (slot && val) stage.slotChars.set(slot, Math.max(stage.slotChars.get(slot) ?? 0, fmtVal(val).length));
    }
    const multi = multiLane(trace.phases);
    if (lead && phaseMs > 0) await this.sleep(phaseMs * LEAD);
    for (const [p, phase] of trace.phases.entries()) {
      if (!live()) return;
      await Promise.all(phase.map((e, i) => this.apply(e, phaseMs, i, multi[p])));
      if (phaseMs > 0 && live()) await this.sleep(phaseMs * 0.12);
    }
    if (!live()) return;
    stage.reconcile(after);
    this.settle();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((res) => {
      const wake = (): void => {
        clearTimeout(t);
        this.wakers.delete(wake);
        res();
      };
      const t = setTimeout(wake, ms);
      this.wakers.add(wake);
    });
  }

  private settle(): void {
    for (const v of this.stage.els.mem.querySelectorAll('.val:not(.rest)')) v.classList.add('rest');
    for (const v of document.querySelectorAll('#sregs .val:not(.rest), .lane .val:not(.rest)')) v.classList.add('rest');
  }

  private async apply(e: Effect, ms: number, index: number, multi: boolean): Promise<void> {
    const stage = this.stage;
    switch (e.t) {
      case 'formula':
        stage.formula(e.lane, e.label, e.template, multi);
        if (ms) await this.sleep(ms * 0.35);
        return;
      case 'move':
        return this.fly(e, ms, index);
      case 'produce': {
        const host = stage.hosts.get(`e:${e.lane}:r`);
        if (!host) return;
        const v = mkVal(fmtVal(e.val), 'dst');
        if (ms) v.classList.add('born');
        host.replaceChildren(v);
        host.classList.add('filled');
        if (ms) await this.sleep(ms * 0.5);
        return;
      }
      case 'flags':
        if (e.mode === 'write') stage.setFlags(e.flags);
        else stage.hosts.get('flags')?.closest('.reg')?.classList.add('hit');
        return;
      case 'relayout':
        stage.relayout(e.v, e.arr, e.blank);
        if (ms) await this.sleep(ms * 0.4);
        return;
      case 'branch':
        return;
      case 'zero': {
        const { n, bits } = laneShape(stage.arr[e.v]);
        for (let i = 0; i < n; i++) {
          if ((i * bits) / 8 >= e.fromByte) {
            stage.setLaneBytes(e.v, i, bits, 0n);
            const h = stage.hosts.get(`l:${e.v}:${i}`);
            if (h) {
              setHostText(h, '0');
              h.parentElement?.classList.add('hit');
            }
          }
        }
        return;
      }
      case 'zeroUpper': {
        const h = stage.hosts.get(`r:${e.n}`)?.closest<HTMLElement>('.reg');
        if (h && ms) {
          h.insertAdjacentHTML('beforeend', '<span class="wnote">upper 32 bits → 0</span>');
          const note = h.querySelector('.wnote');
          const t = setTimeout(() => note?.remove(), 1700);
          this.timers.add(t);
        }
        return;
      }
    }
  }

  private async fly(e: Move, ms: number, index: number): Promise<void> {
    const stage = this.stage;
    const dst = stage.hostFor(e.to, this.hooks.imm);
    if (!dst) return;
    const src = stage.hostFor(e.from, this.hooks.imm);
    const clone = mkVal(fmtVal(e.val), e.role);
    const isSlot = e.to.k === 'eu';
    // A chip that is not kept where it lands. Memory outside the panel's window has no cell, only the panel itself.
    const unseen = e.to.k === 'mem' && !stage.cellFor(e.to.addr);
    const sticky = e.to.k === 'flags' || e.to.k === 'pc' || unseen;

    const land = (): void => {
      clone.classList.remove('flying');
      clone.style.transform = '';
      if (sticky) {
        clone.remove();
        if (e.to.k === 'pc') setHostText(dst, fmtVal({ ...e.val, kind: 'ptr' }));
        if (e.to.k === 'flags') {
          const bit = (i: number): number => Number((e.val.raw >> BigInt(i)) & 1n);
          stage.setFlags({ n: bit(3), z: bit(2), c: bit(1), v: bit(0), p: bit(4) });
        }
        return;
      }
      const old = dst.querySelector<HTMLElement>(':scope > .val');
      if (old && old !== clone) this.popOut(old, ms > 0);
      dst.appendChild(clone);
      if (isSlot) dst.classList.add('filled');
      else if (!ms) clone.classList.add('rest');
      if (e.to.k === 'lane') stage.setLaneBytes(e.to.v, e.to.i, e.to.bits, e.val.raw);
      dst.closest('.reg, .vreg, .cell')?.classList.add('hit');
    };

    if (!ms) {
      land();
      return;
    }
    dst.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const from = (src?.querySelector(':scope > .val') ?? src ?? dst).getBoundingClientRect();
    // A chip that is not kept lands on the middle of its host. A probe among the flags would be one flag too many, at the right end.
    const to = isSlot || sticky ? dst.getBoundingClientRect() : landingRect(dst, clone);
    clone.classList.add('flying');
    this.overlay.appendChild(clone);
    if (src) src.querySelector(':scope > .val')?.classList.add('hit');
    const w = clone.getBoundingClientRect();
    const x0 = from.left + from.width / 2 - w.width / 2;
    const y0 = from.top + from.height / 2 - w.height / 2;
    const x1 = to.left + to.width / 2 - w.width / 2;
    const y1 = to.top + to.height / 2 - w.height / 2;
    const delay = Math.min(index, 8) * ms * 0.04;
    const anim = clone.animate?.(
      [{ transform: `translate(${x0}px, ${y0}px)` }, { transform: `translate(${x1}px, ${y1}px)` }],
      { duration: ms * 0.85, delay, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' },
    );
    if (anim) {
      this.anims.add(anim);
      try {
        await anim.finished;
      } catch {
        /* cancelled */
      }
      this.anims.delete(anim);
      anim.cancel?.(); // fill: 'both' would otherwise keep the transform after landing
    }
    land();
  }

  private popOut(old: HTMLElement, animated: boolean): void {
    // A settled value is plain text: the chip that lands replaces it in place. Popping it would draw the old number over the new chip.
    if (!animated || old.classList.contains('rest')) {
      old.remove();
      return;
    }
    const r = old.getBoundingClientRect();
    old.style.left = `${r.left}px`;
    old.style.top = `${r.top}px`;
    old.classList.add('pop');
    this.overlay.appendChild(old);
    const t = setTimeout(() => old.remove(), 400);
    this.timers.add(t);
  }
}
