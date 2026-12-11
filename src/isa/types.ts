import type { Machine } from '../core/machine';
import type { ParseError, ProgramLine, Trace } from '../core/types';

/** What the UI needs from an ISA. The UI and the core never import a concrete ISA. */
export interface Isa {
  name: string;
  parse(src: string): { lines: ProgramLine[]; errors: ParseError[]; program: unknown };
  /** Puts the machine where the program starts: sets `pc` and adds the program's own data (literal pools) as memory. */
  prepare(m: Machine, program: unknown): void;
  /** Runs the instruction at `m.pc` on `m` (mutating it) and returns its trace. */
  step(m: Machine, program: unknown): Trace;
  /** Registers named in the program, for the stage's working set. */
  workingSet(program: unknown): { x: number[]; v: number[] };
  abiRole(kind: 'x' | 'v', n: number): string;
  /** Static scan: direct base+offset accesses on registers, for setup hints. */
  accesses(program: unknown): MemAccess[];
  /** Describes a failed memory access from the error `step` threw, or null when it is not one. */
  describeFault(err: unknown, m: Machine): { insText: string; addr: bigint; size: number; write: boolean; base?: { name: string; value: bigint; offset: bigint } } | null;
}

export interface MemAccess {
  line: number;
  text: string;
  reg: string; // base register name
  /** Offset from the base register at call time, when the base is an argument register not yet changed. */
  offset: bigint;
  size: number;
  write: boolean;
  /** For `add x8, x0, #0x50` style address calculations: no access, just a derived pointer. */
  derived?: boolean;
}
