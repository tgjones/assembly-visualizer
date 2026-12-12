import type { ParseError, ProgramLine } from '../../core/types';
import { Err, parseInt64, scanSource, splitTop, type LabelInfo } from '../asm';
import type { Extend, ImmOp, Instruction, MemOp, Op, Program, RegOp, ShiftKind } from './ast';
import { check } from './semantics';

const CONDS = new Set(['eq', 'ne', 'hs', 'cs', 'lo', 'cc', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le', 'al']);
const ARRS = new Set(['8b', '16b', '4h', '8h', '2s', '4s', '1d', '2d', 's', 'd', 'b', 'h']);

function parseReg(t: string, tok: number): RegOp | null {
  const l = t.toLowerCase();
  const base = { k: 'reg' as const, tok, text: t, sp: false, zr: false };
  if (l === 'sp') return { ...base, cls: 'x', n: 31, sp: true };
  if (l === 'wsp') return { ...base, cls: 'w', n: 31, sp: true };
  if (l === 'xzr') return { ...base, cls: 'x', n: 31, zr: true };
  if (l === 'wzr') return { ...base, cls: 'w', n: 31, zr: true };
  const m = l.match(/^([xwqvsdbh])(\d+)(?:\.(\w+))?(?:\[(\d+)\])?$/);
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
  const f = t.match(/^#?(-?\d+(?:\.\d*(?:e[+-]?\d+)?|e[+-]?\d+))$/i);
  if (f) return { k: 'imm', v: 0n, f: Number(f[1]), tok, text: t };
  // GNU assembler output (gcc) writes immediates without the '#'.
  const v = parseInt64(t.replace(/^#/, ''));
  return v === null ? null : { k: 'imm', v, tok, text: t };
}

const LO12 = /^#?:lo12:\s*(.+)$/i;

function checkReloc(t: string): void {
  if (/^:(got|got_lo12|tlsdesc|tlsdesc_lo12|gottprel|gottprel_lo12|tprel_hi12|tprel_lo12|dtprel_hi12|dtprel_lo12):/i.test(t)) {
    throw new Err(`"${t.split(':')[1]}" addresses go through the linker's tables, which are not simulated; only :lo12: is supported`);
  }
}

function parseOperand(t: string, tok: number): Op {
  const mem = t.match(/^\[\s*([^,\]\s]+)\s*(?:,\s*([^\]]+?))?\s*\](!?)$/);
  if (mem) {
    const base = parseReg(mem[1], tok);
    if (!base || base.cls !== 'x') throw new Err(`"${mem[1]}" cannot be a base register; use an x register or sp`);
    let off = 0n;
    let lo12: string | undefined;
    let index: MemOp['index'];
    if (mem[2]) {
      const rel = mem[2].trim().match(LO12);
      if (rel) lo12 = rel[1].trim();
      else {
        checkReloc(mem[2].trim());
        const o = parseImm(mem[2].trim(), tok);
        if (o) off = o.v;
        else {
          const ix = mem[2].trim().match(/^([xw]\d+|[xw]zr)\s*(?:,\s*(lsl|uxtw|sxtw)(?:\s+#?(\d+))?)?$/i);
          const reg = ix && parseReg(ix[1], tok);
          if (!ix || !reg) throw new Err(`Cannot understand the address offset "${mem[2].trim()}"; use #offset, a register, or a register with lsl, uxtw or sxtw`);
          const extend = (ix[2]?.toLowerCase() ?? 'lsl') as 'lsl' | 'uxtw' | 'sxtw';
          if (reg.cls === 'w' && extend === 'lsl') throw new Err(`A w register offset needs uxtw or sxtw, as in [x0, ${reg.text}, sxtw #2]`);
          if (reg.cls === 'x' && extend !== 'lsl') throw new Err(`An x register offset takes lsl, as in [x0, ${reg.text}, lsl #2]`);
          index = { reg, extend, shift: ix[3] ? +ix[3] : 0 };
        }
      }
    }
    const op: MemOp = { k: 'mem', base, off, mode: mem[3] ? 'pre' : 'offset', tok, text: t, lo12, index };
    return op;
  }
  const list = t.match(/^\{\s*([^,}]+?)\s*\}$/);
  if (list) {
    const r = parseReg(list[1], tok);
    if (r?.cls === 'v') return { ...r, list: true, text: t };
  }
  const r = parseReg(t, tok);
  if (r) return r;
  const rel = t.match(LO12);
  if (rel) return { k: 'imm', v: 0n, tok, text: t, lo12: rel[1].trim() };
  checkReloc(t);
  const i = parseImm(t, tok);
  if (i) return i;
  throw new Err(`Cannot understand operand "${t}"`);
}

/** The label that `name` or `name+12` refers to, with the offset added to its address. */
function findLabel(labels: Map<string, LabelInfo>, name: string): LabelInfo | undefined {
  const exact = labels.get(name); // a demangled C++ name may itself hold "+"
  const sum = exact ? null : name.match(/^(.*?)\s*([+-])\s*(\d+)$/);
  const base = sum ? labels.get(sum[1]) : exact;
  return sum && base ? { kind: base.kind, addr: base.addr + Number(sum[2] + sum[3]) } : base;
}

/** How many register operands come before the label for instructions that name one (the label is taken whole). */
const TARGET_AFTER: Record<string, number> = { b: 0, bl: 0, cbz: 1, cbnz: 1, tbz: 2, tbnz: 2, adr: 1, adrp: 1 };

/** Instructions whose last operand is a condition, with how many operands they take. */
const CONDITIONAL: Record<string, number> = { ccmp: 4, ccmn: 4, csel: 4, csinc: 4, csinv: 4, csneg: 4, fcsel: 4, cinc: 3, cinv: 3, cneg: 3, cset: 2, csetm: 2 };

function splitOperands(base: string, args: string): string[] {
  const lead = TARGET_AFTER[base];
  if (lead === undefined) return splitTop(args);
  const out: string[] = [];
  let rest = args;
  for (let i = 0; i < lead; i++) {
    const c = rest.indexOf(',');
    if (c < 0) break;
    out.push(rest.slice(0, c).trim());
    rest = rest.slice(c + 1);
  }
  if (rest.trim()) out.push(rest.trim());
  return out;
}

/** Normalises the operand tokens: folds `lsl #n` into the previous operand and post-index immediates into the memory operand. */
function buildOps(tokens: string[], targetTok: number): Op[] {
  const ops: Op[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (i === targetTok) {
      checkReloc(t);
      ops.push({ k: 'target', pc: null, name: t.replace(/^"(.*)"$/, '$1'), tok: i, text: t });
      continue;
    }
    const sh = t.match(/^(lsl|lsr|asr|ror)\s+#?(\d+)$/i);
    if (sh) {
      const prev = ops[ops.length - 1];
      const kind = sh[1].toLowerCase() as ShiftKind;
      if (!prev || (prev.k !== 'reg' && prev.k !== 'imm') || (prev.k === 'imm' && kind !== 'lsl')) throw new Err(`"${t}" must follow a register${kind === 'lsl' ? ' or an immediate' : ''}`);
      prev.shift = +sh[2];
      prev.shiftTok = i;
      if (prev.k === 'reg') prev.shiftKind = kind;
      continue;
    }
    const ex = t.match(/^([su]xt[bhwx])(?:\s+#?(\d+))?$/i);
    if (ex) {
      const prev = ops[ops.length - 1];
      if (!prev || prev.k !== 'reg' || (prev.cls !== 'w' && prev.cls !== 'x')) throw new Err(`"${t}" must follow a register`);
      prev.ext = ex[1].toLowerCase() as Extend;
      if (ex[2] !== undefined) prev.shift = +ex[2];
      prev.shiftTok = i;
      continue;
    }
    if (/^msl\b/i.test(t)) throw new Err(`The modifier "${t}" is not supported yet`);
    const op = parseOperand(t, i);
    const prev = ops[ops.length - 1];
    if (op.k === 'imm' && prev && prev.k === 'mem' && prev.mode === 'offset' && prev.off === 0n && !prev.lo12 && !/,/.test(prev.text)) {
      prev.mode = 'post';
      prev.off = op.v;
      prev.postTok = i;
      continue;
    }
    ops.push(op);
  }
  return ops;
}

// ---- program ---------------------------------------------------------------------------------------------------

export function parseProgram(src: string): { program: Program; lines: ProgramLine[]; errors: ParseError[] } {
  const { raws, labels, data, errors, error: err } = scanSource(src, [';', '//']);
  const ins: Instruction[] = [];
  for (const r of raws) {
    const tokens = splitOperands(r.mnem.split('.')[0], r.args);
    try {
      const dot = r.mnem.indexOf('.');
      let base = dot < 0 ? r.mnem : r.mnem.slice(0, dot);
      let suffix = dot < 0 ? '' : r.mnem.slice(dot + 1);
      // gcc writes "ble" and "bne" where clang writes "b.le" and "b.ne".
      const short = dot < 0 ? base.match(/^b(eq|ne|hs|cs|lo|cc|mi|pl|vs|vc|hi|ls|ge|lt|gt|le)$/) : null;
      if (short) {
        base = 'b';
        suffix = short[1];
      }
      let cond: string | undefined;
      let arr: string | undefined;
      if (suffix) {
        if (base !== 'b') throw new Err(`"${r.mnem}" is not supported yet`);
        if (!CONDS.has(suffix)) throw new Err(`Unknown condition "${suffix}"`);
        cond = suffix === 'cs' ? 'hs' : suffix === 'cc' ? 'lo' : suffix;
      }
      const lead = TARGET_AFTER[base];
      let ccond: string | undefined;
      let opTokens = tokens;
      const count = CONDITIONAL[base];
      if (count !== undefined) {
        const t = tokens[tokens.length - 1]?.toLowerCase();
        if (tokens.length !== count || !CONDS.has(t)) throw new Err(`"${base}" needs ${count} operands ending in a condition${base === 'ccmp' || base === 'ccmn' ? `, like "${base} w8, #8, #0, ls"` : ''}`);
        ccond = t === 'cs' ? 'hs' : t === 'cc' ? 'lo' : t;
        opTokens = tokens.slice(0, -1);
      }
      const ops = buildOps(opTokens, lead === undefined ? -1 : lead);
      for (const o of ops) {
        if (o.k === 'target') {
          const l = findLabel(labels, o.name);
          if (!l && base !== 'bl') throw new Err(`Unknown label "${o.name}"`);
          if (l && l.kind === 'data' && base !== 'adr' && base !== 'adrp') throw new Err(`"${o.name}" labels data, not code`);
          if (l && l.kind === 'code' && l.addr >= raws.length * 4 && base !== 'bl') throw new Err(`"${o.name}" is at the end of the code, where there is no instruction`);
          o.pc = l && (l.kind === 'code' || base === 'adr' || base === 'adrp') ? l.addr : null;
        }
        const rel = o.k === 'mem' || o.k === 'imm' ? o.lo12 : undefined;
        if (rel !== undefined) {
          const l = findLabel(labels, rel);
          if (!l) throw new Err(`Unknown label "${rel}"`);
          const low = BigInt(l.addr & 0xfff);
          if (o.k === 'mem') o.off = low;
          else if (o.k === 'imm') o.v = low;
        }
        if (o.k === 'reg' && o.arr && !arr) arr = o.arr;
      }
      if (base === 'b' && cond) base = 'b.cond';
      const i: Instruction = { pc: r.pc, mnem: base, cond, ccond, arr, ops, tokens, comment: r.comment, srcLine: r.srcLine, text: `${r.mnem} ${tokens.join(', ')}`.trim() };
      const bad = check(i);
      if (bad) throw new Err(bad);
      ins.push(i);
    } catch (e) {
      if (e instanceof Err) err(r.srcLine, r.col, r.endCol, e.message);
      else throw e;
    }
  }
  const byPc = new Map<number, number>();
  ins.forEach((i, idx) => byPc.set(i.pc, idx));
  const lines: ProgramLine[] = ins.map((i) => {
    return {
      pc: i.pc,
      mnemonic: i.cond ? `b.${i.cond}` : i.arr ? `${i.mnem}.${i.arr}` : i.mnem,
      tokens: i.tokens,
      comment: i.comment,
      srcLine: i.srcLine,
      conditional: ['b.cond', 'cbz', 'cbnz', 'tbz', 'tbnz'].includes(i.mnem),
    };
  });
  const main = labels.get('main');
  const entry = main && main.kind === 'code' ? main.addr : (ins[0]?.pc ?? 0);
  return { program: { ins, byPc, entry, labels, data }, lines, errors };
}
