import type { LabelInfo } from '../asm';

export type RegClass = 'x' | 'w' | 'q' | 'd' | 's' | 'h' | 'b' | 'v';
export type ShiftKind = 'lsl' | 'lsr' | 'asr' | 'ror';
export type Extend = 'uxtb' | 'uxth' | 'uxtw' | 'uxtx' | 'sxtb' | 'sxth' | 'sxtw' | 'sxtx';

export interface RegOp {
  k: 'reg';
  cls: RegClass;
  n: number; // 0..31; for x/w, 31 means sp or the zero register
  sp: boolean;
  zr: boolean;
  /** Arrangement written on the register in standard syntax: "4s", "2d", "s". */
  arr?: string;
  lane?: number;
  /** The amount of an `lsl`/`lsr`/`asr`/`ror` modifier that followed the register, or of the shift after an extension. */
  shift?: number;
  /** Which shift `shift` is; `lsl` when not set. */
  shiftKind?: ShiftKind;
  /** A `uxtb` … `sxtx` modifier that followed the register: widen part of its value first. */
  ext?: Extend;
  /** Written in braces, as the register list of `ld1r { v0.4s }`. */
  list?: boolean;
  tok: number;
  shiftTok?: number;
  text: string;
}
export interface ImmOp {
  k: 'imm';
  v: bigint;
  shift?: number;
  tok: number;
  shiftTok?: number;
  text: string;
  /** True for a bare 16-digit hex (the compiler's form of a movi byte mask). */
  bare16?: boolean;
  /** A floating-point constant (`fmov d0, #1.50000000`); `v` is 0 then. */
  f?: number;
  /** `:lo12:name`: the low 12 bits of a label's address; `v` is filled in when the program is linked. */
  lo12?: string;
}
export interface MemOp {
  k: 'mem';
  base: RegOp;
  off: bigint;
  mode: 'offset' | 'pre' | 'post';
  tok: number;
  postTok?: number;
  text: string;
  /** `[reg, :lo12:name]`: `off` is the low 12 bits of the label's address, filled in when the program is linked. */
  lo12?: string;
  /** `[base, x8, lsl #2]`: a register added to the base, extended and shifted first. `off` is 0 then. */
  index?: { reg: RegOp; extend: 'lsl' | 'uxtw' | 'sxtw'; shift: number };
}
export interface TargetOp {
  k: 'target';
  pc: number | null; // resolved after linking
  name: string;
  tok: number;
  text: string;
}
export type Op = RegOp | ImmOp | MemOp | TargetOp;

export interface Instruction {
  pc: number;
  mnem: string; // canonical: 'add', 'b', 'movi' ...
  cond?: string; // for b.cond
  ccond?: string; // the condition operand of ccmp, csel and their relatives
  arr?: string; // vector arrangement: '4s', '2d', 's'
  ops: Op[];
  tokens: string[];
  comment: string;
  srcLine: number;
  text: string;
}

export interface Program {
  ins: Instruction[];
  byPc: Map<number, number>;
  /** Where the run starts: `main`, else the first instruction. */
  entry: number;
  labels: Map<string, LabelInfo>;
  /** Data placed by directives (`.word`, `.string` ...), as a read-only region; null when there is none. */
  data: { base: bigint; bytes: Uint8Array } | null;
}
