import type { ParseError, ProgramLine } from '../../core/types';
import type { ImmOp, Instruction, MemOp, Op, Program, RegOp, TargetOp } from './ast';
import { check } from './semantics';

const CONDS = new Set(['eq', 'ne', 'hs', 'cs', 'lo', 'cc', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le', 'al']);
const ARRS = new Set(['8b', '16b', '4h', '8h', '2s', '4s', '1d', '2d', 's', 'd', 'b', 'h']);

class Err extends Error {}

export function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of s) {
    if (ch === '[') depth++;
    if (ch === ']') depth--;
    if (ch === ',' && depth === 0) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseInt64(t: string): bigint | null {
  const m = t.match(/^(-?)(0x[0-9a-f]+|\d+)$/i);
  if (!m) return null;
  const v = BigInt(m[2]);
  return m[1] ? -v : v;
}

function parseReg(t: string, tok: number): RegOp | null {
  const l = t.toLowerCase();
  const base = { k: 'reg' as const, tok, text: t, sp: false, zr: false };
  if (l === 'sp') return { ...base, cls: 'x', n: 31, sp: true };
  if (l === 'wsp') return { ...base, cls: 'w', n: 31, sp: true };
  if (l === 'xzr') return { ...base, cls: 'x', n: 31, zr: true };
  if (l === 'wzr') return { ...base, cls: 'w', n: 31, zr: true };
  const m = l.match(/^([xwqvsd])(\d+)(?:\.(\w+))?(?:\[(\d+)\])?$/);
  if (!m) return null;
  const n = +m[2];
  if (n > 31 || ((m[1] === 'x' || m[1] === 'w') && n > 30)) return null;
  const r: RegOp = { ...base, cls: m[1] as RegOp['cls'], n };
  if (m[3]) {
    if (!ARRS.has(m[3])) throw new Err(`Unknown vector arrangement ".${m[3]}"`);
    r.arr = m[3];
  }
  if (m[4] !== undefined) r.lane = +m[4];
  return r;
}

function parseImm(t: string, tok: number): ImmOp | null {
  if (/^#[0-9a-f]{16}$/i.test(t)) return { k: 'imm', v: BigInt('0x' + t.slice(1)), tok, text: t, bare16: true };
  if (!t.startsWith('#')) return null;
  const v = parseInt64(t.replace(/^#/, ''));
  return v === null ? null : { k: 'imm', v, tok, text: t };
}

function parseOperand(t: string, tok: number): Op {
  const mem = t.match(/^\[\s*([^,\]\s]+)\s*(?:,\s*([^\]]+?))?\s*\](!?)$/);
  if (mem) {
    const base = parseReg(mem[1], tok);
    if (!base || base.cls !== 'x') throw new Err(`"${mem[1]}" cannot be a base register; use an x register or sp`);
    let off = 0n;
    if (mem[2]) {
      const o = parseImm(mem[2].trim(), tok);
      if (!o) throw new Err(`Register-offset addressing "${mem[2]}" is not supported yet; use [reg, #offset]`);
      off = o.v;
    }
    const op: MemOp = { k: 'mem', base, off, mode: mem[3] ? 'pre' : 'offset', tok, text: t };
    return op;
  }
  const r = parseReg(t, tok);
  if (r) return r;
  const i = parseImm(t, tok);
  if (i) return i;
  if (/^[A-Za-z_.$][\w.$]*$/.test(t) || /^0x[0-9a-f]+$/i.test(t)) return { k: 'target', pc: null, name: t, tok, text: t };
  throw new Err(`Cannot understand operand "${t}"`);
}

interface Raw {
  pc: number | null;
  labels: string[];
  mnem: string;
  tokens: string[];
  comment: string;
  srcLine: number;
  col: number;
  endCol: number;
}

/** Normalises the operand tokens: folds `lsl #n` into the previous operand and post-index immediates into the memory operand. */
function buildOps(tokens: string[]): Op[] {
  const ops: Op[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const sh = t.match(/^(lsl)\s+#?(\d+)$/i);
    if (sh) {
      const prev = ops[ops.length - 1];
      if (!prev || (prev.k !== 'reg' && prev.k !== 'imm')) throw new Err(`"${t}" must follow a register or an immediate`);
      prev.shift = +sh[2];
      prev.shiftTok = i;
      continue;
    }
    if (/^(lsr|asr|ror|[su]xt[bhw]|uxtx)\b/i.test(t)) throw new Err(`The modifier "${t}" is not supported yet (only lsl)`);
    const op = parseOperand(t, i);
    const prev = ops[ops.length - 1];
    if (op.k === 'imm' && prev && prev.k === 'mem' && prev.mode === 'offset' && prev.off === 0n && !/,/.test(prev.text)) {
      prev.mode = 'post';
      prev.off = op.v;
      prev.postTok = i;
      continue;
    }
    ops.push(op);
  }
  return ops;
}

function lexLine(line: string, srcLine: number, labelsCarry: string[]): Raw | null {
  let body = line;
  let comment = '';
  const ci = (() => {
    const a = body.indexOf(';');
    const b = body.indexOf('//');
    return a < 0 ? b : b < 0 ? a : Math.min(a, b);
  })();
  if (ci >= 0) {
    comment = body.slice(ci).replace(/^(;|\/\/)\s*/, '').trim();
    body = body.slice(0, ci);
  }
  const col = body.length - body.trimStart().length;
  const endCol = body.trimEnd().length;
  body = body.trim();
  if (!body) return null;
  let pc: number | null = null;
  // Address prefix "1c:" (hex) followed by an instruction, or a label "name:".
  for (;;) {
    const m = body.match(/^([A-Za-z_.$0-9][\w.$]*):\s*(.*)$/);
    if (!m) break;
    if (/^[0-9a-f]+$/i.test(m[1]) && m[2]) pc = parseInt(m[1], 16);
    else labelsCarry.push(m[1]);
    body = m[2];
    if (!body) return null;
  }
  if (body.startsWith('.') && !/^\.[0-9]/.test(body)) return null; // assembler directive
  const mm = body.match(/^(\S+)\s*(.*)$/)!;
  const labels = labelsCarry.splice(0);
  return { pc, labels, mnem: mm[1].toLowerCase(), tokens: splitTop(mm[2]), comment, srcLine, col, endCol };
}

export function parseProgram(src: string): { program: Program; lines: ProgramLine[]; errors: ParseError[] } {
  const errors: ParseError[] = [];
  const raws: Raw[] = [];
  const carry: string[] = [];
  src.split(/\r?\n/).forEach((line, i) => {
    const r = lexLine(line, i, carry);
    if (r) raws.push(r);
  });
  // Assign addresses and labels.
  const labels = new Map<string, number>();
  let next = 0;
  for (const r of raws) {
    if (r.pc === null) r.pc = next;
    next = r.pc + 4;
    for (const l of r.labels) labels.set(l, r.pc);
  }
  const ins: Instruction[] = [];
  for (const r of raws) {
    const fail = (message: string): void => {
      errors.push({ line: r.srcLine, col: r.col, endCol: Math.max(r.endCol, r.col + 1), message });
    };
    try {
      const [base0, suffix] = ((): [string, string] => {
        const i = r.mnem.indexOf('.');
        return i < 0 ? [r.mnem, ''] : [r.mnem.slice(0, i), r.mnem.slice(i + 1)];
      })();
      let base = base0;
      let cond: string | undefined;
      let arr: string | undefined;
      if (base === 'b' && suffix) {
        if (!CONDS.has(suffix)) throw new Err(`Unknown condition "${suffix}"`);
        cond = suffix === 'cs' ? 'hs' : suffix === 'cc' ? 'lo' : suffix;
      } else if (suffix) {
        if (!ARRS.has(suffix)) throw new Err(`Unknown suffix ".${suffix}" on "${base}"`);
        arr = suffix;
      }
      const ops = buildOps(r.tokens);
      for (const o of ops) {
        if (o.k === 'target') {
          const a = /^0x[0-9a-f]+$/i.test(o.name) ? parseInt(o.name, 16) : labels.get(o.name);
          if (a === undefined) throw new Err(`Unknown label "${o.name}"`);
          o.pc = a;
        }
        if (o.k === 'reg' && o.arr && !arr) arr = o.arr;
      }
      if (base === 'b' && cond) base = 'b.cond';
      const i: Instruction = { pc: r.pc!, mnem: base, cond, arr, ops, tokens: r.tokens, comment: r.comment, srcLine: r.srcLine, text: `${r.mnem} ${r.tokens.join(', ')}`.trim() };
      const bad = check(i);
      if (bad) throw new Err(bad);
      ins.push(i);
    } catch (e) {
      if (e instanceof Err) fail(e.message);
      else throw e;
    }
  }
  const byPc = new Map<number, number>();
  ins.forEach((i, idx) => {
    if (byPc.has(i.pc)) errors.push({ line: i.srcLine, col: 0, endCol: 1, message: `Two instructions at address 0x${i.pc.toString(16)}` });
    byPc.set(i.pc, idx);
  });
  // Branch targets must be inside the program, except for calls.
  for (const i of ins) {
    const t = i.ops.find((o): o is TargetOp => o.k === 'target');
    if (t && i.mnem !== 'bl' && !byPc.has(t.pc!)) {
      errors.push({ line: i.srcLine, col: 0, endCol: 1000, message: `There is no instruction at 0x${t.pc!.toString(16)}` });
    }
  }
  const lines: ProgramLine[] = ins.map((i) => {
    const t = i.ops.find((o): o is TargetOp => o.k === 'target');
    return {
      pc: i.pc,
      mnemonic: i.cond ? `b.${i.cond}` : i.arr ? `${i.mnem}.${i.arr}` : i.mnem,
      tokens: i.tokens,
      comment: i.comment,
      srcLine: i.srcLine,
      target: t && i.mnem !== 'bl' ? t.pc : null,
      conditional: i.mnem === 'b.cond' || i.mnem === 'cbz' || i.mnem === 'cbnz',
    };
  });
  return { program: { ins, byPc }, lines, errors };
}
