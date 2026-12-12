/** Intel syntax, as compilers print it for Godbolt ("mov eax, dword ptr [rdi + 4*rdx]"). */
import type { ParseError, ProgramLine } from '../../core/types';
import { Err, parseInt64, scanSource, splitTop, type LabelInfo, type Raw } from '../asm';
import type { Instruction, MemOp, Op, Program, RegOp } from './ast';
import { R16, R32, R64, R8 } from './registers';
import { check } from './semantics';

/** Other spellings of a condition. */
const COND_ALIAS: Record<string, string> = { pe: 'p', po: 'np', z: 'e', nz: 'ne', c: 'b', nae: 'b', nb: 'ae', nc: 'ae', na: 'be', nbe: 'a', nge: 'l', nl: 'ge', ng: 'le', nle: 'g' };
export const CONDS = ['e', 'ne', 'b', 'ae', 'be', 'a', 'l', 'ge', 'le', 'g', 's', 'ns', 'o', 'no', 'p', 'np'];

const SIZES: Record<string, number> = { byte: 1, word: 2, dword: 4, qword: 8, xmmword: 16 };

function parseReg(t: string, tok: number): RegOp | null {
  const l = t.toLowerCase();
  const base = { k: 'reg' as const, tok, text: t };
  if (R64.includes(l)) return { ...base, cls: 'r64', n: R64.indexOf(l) };
  if (R32.includes(l)) return { ...base, cls: 'r32', n: R32.indexOf(l) };
  if (R16.includes(l)) return { ...base, cls: 'r16', n: R16.indexOf(l) };
  if (R8.includes(l)) return { ...base, cls: 'r8', n: R8.indexOf(l) };
  const x = l.match(/^xmm(\d+)$/);
  if (x && +x[1] < 16) return { ...base, cls: 'xmm', n: +x[1] };
  if (/^([yz]mm\d+)$/.test(l)) throw new Err(`"${t}" is wider than 128 bits. Only XMM registers are supported: compile without -mavx or -march`);
  if (/^[abcd]h$/.test(l)) throw new Err(`The high-byte registers, such as "${t}", are not supported yet`);
  return null;
}

/** A number as written in an instruction: decimal or hex. */
const parseNum = (t: string): bigint | null => parseInt64(t.replace(/\s+/g, ''));

function parseMem(t: string, inner: string, size: number | undefined, tok: number): MemOp {
  const mo: MemOp = { k: 'mem', size: (size ?? 0) as MemOp['size'], scale: 1, disp: 0n, tok, text: t };
  const bad = (): never => {
    throw new Err(`Cannot understand the address "${inner.trim()}"; use a register, plus an index times 1, 2, 4 or 8, plus a number, or rip + a label`);
  };
  let rip = false;
  for (const [, sign, raw] of inner.replace(/^\s*(?![+-])/, '+').matchAll(/([+-])\s*([^+-]+)/g)) {
    const term = raw.trim();
    const n = parseNum(term);
    if (n !== null) {
      mo.disp += sign === '-' ? -n : n;
      continue;
    }
    if (sign === '-') bad();
    const scaled = term.match(/^(\w+)\s*\*\s*(\w+)$/);
    if (scaled) {
      const [r, f] = parseReg(scaled[1], tok) ? [scaled[1], scaled[2]] : [scaled[2], scaled[1]];
      const reg = parseReg(r, tok);
      if (!reg || reg.cls !== 'r64' || mo.index || !['1', '2', '4', '8'].includes(f)) bad();
      mo.index = reg!;
      mo.scale = +f;
      continue;
    }
    if (term.toLowerCase() === 'rip') {
      rip = true;
      continue;
    }
    const reg = parseReg(term, tok);
    if (reg) {
      if (reg.cls !== 'r64') throw new Err(`"${term}" cannot be part of an address; use a 64-bit register`);
      if (!mo.base) mo.base = reg;
      else if (!mo.index) mo.index = reg;
      else bad();
    } else if (rip && !mo.rip) mo.rip = term;
    else bad();
  }
  if (rip && (!mo.rip || mo.base || mo.index)) bad();
  return mo;
}

function parseOperand(t: string, tok: number): Op {
  const mem = t.match(/^(?:(\w+)\s+ptr\s*)?\[([^\]]*)\]$/i);
  if (mem) {
    const word = mem[1]?.toLowerCase();
    if (word && /^[yz]mmword$/.test(word)) throw new Err('Only accesses of 128 bits (xmmword) and less are supported');
    if (word && !(word in SIZES)) throw new Err(`Unknown size "${mem[1]} ptr"`);
    return parseMem(t, mem[2], word ? SIZES[word] : undefined, tok);
  }
  const r = parseReg(t, tok);
  if (r) return r;
  const v = parseNum(t);
  if (v !== null) return { k: 'imm', v, tok, text: t };
  throw new Err(`Cannot understand operand "${t}"`);
}

const isJump = (mnem: string): boolean => mnem === 'call' || mnem.startsWith('j');

function parseInstruction(r: Raw, labels: Map<string, LabelInfo>, end: number): Instruction {
  // Compilers write `tzcnt` as "rep bsf": the prefix turns `bsf` into `tzcnt` on any processor since 2013.
  const prefixed = r.mnem === 'rep' ? r.args.match(/^bsf\s+(.*)$/i) : null;
  const mnem = prefixed ? 'rep bsf' : r.mnem;
  const args = prefixed ? prefixed[1] : r.args;
  const tokens = isJump(mnem) ? (args.trim() ? [args.trim()] : []) : splitTop(args);
  if (/%[a-z]/i.test(r.args)) throw new Err('This looks like AT&T syntax. Turn on Intel syntax in the compiler output options');
  let cond: string | undefined;
  const prefix = r.mnem.match(/^(set|cmov|j(?!mp$))/)?.[0];
  if (prefix) {
    const c = r.mnem.slice(prefix.length);
    cond = COND_ALIAS[c] ?? c;
    if (!CONDS.includes(cond)) throw new Err(`"${r.mnem}" is not supported yet`);
  }
  const ops = tokens.map((t, i): Op => {
    // `jmp rax` and `call qword ptr [...]` take the address from a register or memory.
    if (!isJump(r.mnem) || parseReg(t, i) || t.includes('[')) return parseOperand(t, i);
    const name = t.replace(/^"(.*)"$/, '$1');
    const l = labels.get(name);
    if (!l && r.mnem !== 'call') throw new Err(`Unknown label "${name}"`);
    if (l && l.kind === 'data') throw new Err(`"${name}" labels data, not code`);
    if (l && l.addr >= end && r.mnem !== 'call') throw new Err(`"${name}" is at the end of the code, where there is no instruction`);
    return { k: 'target', pc: l ? l.addr : null, name, tok: i, text: t };
  });
  // A memory operand without "ptr" takes its size from the register beside it.
  const reg = ops.find((o): o is RegOp => o.k === 'reg');
  for (const o of ops) {
    if (o.k !== 'mem') continue;
    if (!o.size) {
      if (!reg) throw new Err(`Say how many bytes "${o.text}" is, as in "dword ptr ${o.text}"`);
      o.size = ({ r8: 1, r16: 2, r32: 4, r64: 8, xmm: 16 } as const)[reg.cls];
    }
    if (o.rip !== undefined) {
      const l = labels.get(o.rip);
      if (!l) throw new Err(`Unknown label "${o.rip}"`);
      o.disp += BigInt(l.addr);
    }
  }
  return { pc: r.pc, mnem, cond, ops, tokens, comment: r.comment, srcLine: r.srcLine, text: `${mnem} ${tokens.join(', ')}`.trim() };
}

export function parseProgram(src: string): { program: Program; lines: ProgramLine[]; errors: ParseError[] } {
  const { raws, labels, data, errors, error } = scanSource(src, ['#', ';']);
  const ins: Instruction[] = [];
  for (const r of raws) {
    try {
      const i = parseInstruction(r, labels, raws.length * 4);
      const bad = check(i);
      if (bad) throw new Err(bad);
      ins.push(i);
    } catch (e) {
      if (e instanceof Err) error(r.srcLine, r.col, r.endCol, e.message);
      else throw e;
    }
  }
  const byPc = new Map<number, number>();
  ins.forEach((i, idx) => byPc.set(i.pc, idx));
  const lines: ProgramLine[] = ins.map((i) => ({ pc: i.pc, mnemonic: i.mnem, tokens: i.tokens, comment: i.comment, srcLine: i.srcLine, conditional: !!i.cond }));
  const main = labels.get('main');
  const entry = main && main.kind === 'code' ? main.addr : (ins[0]?.pc ?? 0);
  return { program: { ins, byPc, entry, labels, data }, lines, errors };
}
