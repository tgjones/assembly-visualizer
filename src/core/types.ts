/** ISA-agnostic types shared by the machine, the ISA modules and the UI. */

export type Role = 'dst' | 'dst2' | 'src1' | 'src2' | 'addr' | 'tgt' | 'flags';

/** A displayed value. `text` overrides the numeric rendering (for example "yes: jump"). */
export interface Val {
  raw: bigint; // unsigned, `bits` wide
  bits: number;
  kind: 'int' | 'ptr' | 'text' | 'flags';
  text?: string;
}

/** Where a value lives or flies to. `n` is the ISA's register number (ARM64: 31 is sp). */
export type Loc =
  | { k: 'reg'; n: number; w?: boolean }
  | { k: 'lane'; v: number; i: number; bits: number }
  | { k: 'mem'; addr: bigint; size: number }
  | { k: 'imm'; tok: number }
  | { k: 'eu'; lane: number; slot: string }
  | { k: 'flags' }
  | { k: 'pc' };

export interface Flags {
  n: number;
  z: number;
  c: number;
  v: number;
  /** x64's parity flag. */
  p?: number;
}

export type Effect =
  /** A value goes from one location to another (copy: the source keeps its value). */
  | { t: 'move'; from: Loc; to: Loc; val: Val; role: Role }
  /** An execution-unit lane shows a formula, e.g. "{a} + ({b} << 2) = {r}", with its slots still empty. */
  | { t: 'formula'; lane: number; label: string; template: string }
  /** The result is born in the result slot of a formula. */
  | { t: 'produce'; lane: number; val: Val }
  /** The flags are written (`write`) or read by a branch (`read`). */
  | { t: 'flags'; mode: 'write' | 'read'; flags: Flags }
  /** A vector register changes its lane arrangement. */
  | { t: 'relayout'; v: number; arr: string; blank?: boolean }
  | { t: 'branch'; taken: boolean; from: number; to: number }
  /** A vector register is cleared from byte `fromByte` upwards. */
  | { t: 'zero'; v: number; fromByte: number }
  /** The upper 32 bits of a general register are cleared by a w-write. */
  | { t: 'zeroUpper'; n: number };

/** Effects of one phase run in parallel; phases run one after another. */
export type Phase = Effect[];

export interface Operand {
  text: string;
  role: Role | null;
  label: string;
  /** Live value chip: shown under the token before ("now") and after the step. */
  reg?: { kind: 'x' | 'v'; n: number; bits?: number };
}

export interface Trace {
  pc: number;
  /** Index of the executed instruction in the program. */
  index: number;
  mnemonic: string;
  operands: Operand[];
  title: string;
  /** Alias or form note, in our own words. */
  note: string;
  explain: string;
  pseudo: string;
  phases: Phase[];
  nextPc: number;
  /** The run ended (return to the caller) or stopped (unsupported call). */
  end: { ok: boolean; msg: string } | null;
  /** Memory the instruction reads or writes, for highlighting before it runs. */
  mem: { addr: bigint; size: number; write: boolean } | null;
  /** Flags the instruction reads / writes. */
  flagsIn: boolean;
  flagsOut: boolean;
}

/** One line of the program as the UI shows it. */
export interface ProgramLine {
  pc: number;
  mnemonic: string;
  tokens: string[];
  comment: string;
  /** Source line number (0-based) in the editor. */
  srcLine: number;
  conditional: boolean;
}

export interface ParseError {
  line: number; // 0-based
  col: number; // 0-based
  endCol: number;
  message: string;
}

export interface RegisterInfo {
  name: string;
  abi: string;
}
