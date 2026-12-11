import type { Machine } from './machine';
import type { Trace } from './types';

/** Snapshots per step so Back is unlimited. Memory regions are shared between snapshots until written. */
export class History {
  private snaps: Machine[] = [];
  private traces: Trace[] = [];

  constructor(initial: Machine) {
    this.snaps.push(initial.clone());
  }

  get depth(): number {
    return this.snaps.length - 1;
  }

  /** Records the state after a step. */
  push(after: Machine, trace: Trace): void {
    this.snaps.push(after.clone());
    this.traces.push(trace);
  }

  /** Goes back one step; returns the state before it and the trace that is undone. */
  pop(): { state: Machine; undone: Trace } | null {
    if (this.snaps.length < 2) return null;
    this.snaps.pop();
    const undone = this.traces.pop()!;
    return { state: this.snaps[this.snaps.length - 1].clone(), undone };
  }

  lastTrace(): Trace | null {
    return this.traces[this.traces.length - 1] ?? null;
  }

  /** The state before the last step, or null at the start. */
  previous(): Machine | null {
    return this.snaps.length < 2 ? null : this.snaps[this.snaps.length - 2].clone();
  }

  current(): Machine {
    return this.snaps[this.snaps.length - 1].clone();
  }
}
