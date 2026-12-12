import type { Machine } from '../core/machine';
import type { Flags, ParseError, ProgramLine, Trace } from '../core/types';

/** How an ISA names and shows its machine. */
export interface Arch {
  /** Name of a general ('x') or vector ('v') register. */
  regName(kind: 'x' | 'v', n: number): string;
  abiRole(kind: 'x' | 'v', n: number): string;
  /** Every register number there is, for the overview of all registers. */
  allRegs: { x: number[]; v: number[] };
  flagsName: string;
  /** The flags in the order shown; `key` is where the machine keeps each one. */
  flags: { key: keyof Flags; name: string; meaning: string }[];
  pcName: string;
  spName: string;
  /** The number of the stack pointer among the general registers; 31 is the machine's own `sp`. */
  spReg: number;
  /** What the headings of the register groups say about them. */
  regNotes: { x: string; v: string };
  /** How a vector register's lane arrangement ("4s", "2d") is written. */
  arrLabel(arr: string): string;
  /** Stack slots that hold something at the start, as offsets from the stack top. */
  stackSlots: { off: number; size: number; label: string }[];
  /** Patterns for colouring the code editor. */
  syntax: { comment: RegExp; register: RegExp };
}

/** What the UI needs from an ISA. The UI and the core never import a concrete ISA. */
export interface Isa extends Arch {
  id: string;
  name: string;
  parse(src: string): { lines: ProgramLine[]; errors: ParseError[]; program: unknown };
  /** Puts the machine where the program starts: sets `pc` and the registers a caller would, and adds the program's own data (constants and global variables) as memory. */
  prepare(m: Machine, program: unknown): void;
  /** Runs the instruction at `m.pc` on `m` (mutating it) and returns its trace. */
  step(m: Machine, program: unknown): Trace;
  /** Registers named in the program, for the stage's working set. */
  workingSet(program: unknown): { x: number[]; v: number[] };
  /** Describes a failed memory access from the error `step` threw, or null when it is not one. */
  describeFault(err: unknown, m: Machine): { insText: string; addr: bigint; size: number; write: boolean; readonlyIn?: string; base?: { name: string; value: bigint; offset: bigint } } | null;
}
