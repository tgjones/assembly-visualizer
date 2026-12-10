export type RegClass = 'x' | 'w' | 'q' | 'd' | 's' | 'v';

export interface RegOp {
  k: 'reg';
  cls: RegClass;
  n: number; // 0..31; for x/w, 31 means sp or the zero register
  sp: boolean;
  zr: boolean;
  /** Arrangement written on the register in standard syntax: "4s", "2d", "s". */
  arr?: string;
  lane?: number;
  /** An `lsl #n` modifier that followed the register. */
  shift?: number;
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
  /** True for a bare 16-digit hex (the disassembler form of a movi byte mask). */
  bare16?: boolean;
}
export interface MemOp {
  k: 'mem';
  base: RegOp;
  off: bigint;
  mode: 'offset' | 'pre' | 'post';
  tok: number;
  postTok?: number;
  text: string;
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
}
