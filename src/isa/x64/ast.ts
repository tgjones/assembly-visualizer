import type { LabelInfo } from '../asm';

/** rax..r15 are numbered as the instruction encoding numbers them, so rsp is 4. */
export interface RegOp {
  k: 'reg';
  cls: 'r64' | 'r32' | 'r16' | 'r8' | 'xmm';
  n: number;
  tok: number;
  text: string;
}
export interface ImmOp {
  k: 'imm';
  v: bigint;
  tok: number;
  text: string;
}
/** `dword ptr [base + index*scale + disp]`, or `[rip + label]`. */
export interface MemOp {
  k: 'mem';
  /** Bytes accessed. */
  size: 1 | 2 | 4 | 8 | 16;
  base?: RegOp;
  index?: RegOp;
  scale: number;
  disp: bigint;
  /** The label of a rip-relative operand; `disp` is its address, filled in when the program is linked. */
  rip?: string;
  tok: number;
  text: string;
}
export interface TargetOp {
  k: 'target';
  pc: number | null;
  name: string;
  tok: number;
  text: string;
}
export type Op = RegOp | ImmOp | MemOp | TargetOp;

export interface Instruction {
  pc: number;
  /** As written: "jae" stays "jae". */
  mnem: string;
  /** The condition of a conditional jump, under one name per condition ("nz" is "ne"). */
  cond?: string;
  ops: Op[];
  tokens: string[];
  comment: string;
  srcLine: number;
  text: string;
}

export interface Program {
  ins: Instruction[];
  byPc: Map<number, number>;
  entry: number;
  labels: Map<string, LabelInfo>;
  data: { base: bigint; bytes: Uint8Array } | null;
}
