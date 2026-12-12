import type { ParseError, ProgramLine } from '../../core/types';
import { DATA_BASE, type ImmOp, type Instruction, type LabelInfo, type MemOp, type Op, type Program, type RegOp } from './ast';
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
  const r = parseReg(t, tok);
  if (r) return r;
  const rel = t.match(LO12);
  if (rel) return { k: 'imm', v: 0n, tok, text: t, lo12: rel[1].trim() };
  checkReloc(t);
  const i = parseImm(t, tok);
  if (i) return i;
  throw new Err(`Cannot understand operand "${t}"`);
}

/** How many register operands come before the label for instructions that name one (the label is taken whole). */
const TARGET_AFTER: Record<string, number> = { b: 0, bl: 0, cbz: 1, cbnz: 1, adr: 1, adrp: 1 };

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

interface Raw {
  pc: number;
  mnem: string;
  tokens: string[];
  comment: string;
  srcLine: number;
  col: number;
  endCol: number;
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
    const sh = t.match(/^(lsl)\s+#?(\d+)$/i);
    if (sh) {
      const prev = ops[ops.length - 1];
      if (!prev || (prev.k !== 'reg' && prev.k !== 'imm')) throw new Err(`"${t}" must follow a register or an immediate`);
      prev.shift = +sh[2];
      prev.shiftTok = i;
      continue;
    }
    const ex = t.match(/^([su]xtw)(?:\s+#?(\d+))?$/i);
    if (ex) {
      const prev = ops[ops.length - 1];
      if (!prev || prev.k !== 'reg' || prev.cls !== 'w') throw new Err(`"${t}" must follow a w register`);
      prev.ext = ex[1].toLowerCase() as 'uxtw' | 'sxtw';
      if (ex[2] !== undefined) prev.shift = +ex[2];
      prev.shiftTok = i;
      continue;
    }
    if (/^(lsr|asr|ror|[su]xt[bh]|[su]xtx)\b/i.test(t)) throw new Err(`The modifier "${t}" is not supported yet (only lsl)`);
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

// ---- data directives -------------------------------------------------------------------------------------------

const DATA_SIZES: Record<string, number> = { word: 4, long: 4, int: 4, '4byte': 4, xword: 8, quad: 8, dword: 8, '8byte': 8, hword: 2, short: 2, '2byte': 2, byte: 1 };
const DATA_KINDS = new Set([...Object.keys(DATA_SIZES), 'zero', 'space', 'skip', 'string', 'asciz', 'ascii', 'float', 'double']);

function parseString(t: string): number[] {
  const m = t.trim().match(/^"((?:[^"\\]|\\.)*)"$/);
  if (!m) throw new Err(`Expected a "quoted string", found "${t.trim()}"`);
  const out: number[] = [];
  const s = m[1];
  const esc: Record<string, number> = { n: 10, t: 9, r: 13, '0': 0, '\\': 92, '"': 34, "'": 39, a: 7, b: 8, f: 12, v: 11 };
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== '\\') {
      out.push(...new TextEncoder().encode(s[i]));
      continue;
    }
    const oct = s.slice(i + 1).match(/^[0-7]{1,3}/);
    if (oct) {
      out.push(parseInt(oct[0], 8) & 0xff);
      i += oct[0].length;
    } else if (s[i + 1] in esc) out.push(esc[s[++i]]);
    else throw new Err(`Unknown escape "\\${s[i + 1]}" in string`);
  }
  return out;
}

/** The bytes a data directive places, or null when `name` is not a data directive. */
function dataBytes(name: string, args: string): number[] | null {
  if (!DATA_KINDS.has(name)) return null;
  const out: number[] = [];
  if (name === 'string' || name === 'asciz' || name === 'ascii') {
    for (const a of splitTop(args)) {
      out.push(...parseString(a));
      if (name !== 'ascii') out.push(0);
    }
    return out;
  }
  if (name === 'zero' || name === 'space' || name === 'skip') {
    const [n, fill] = splitTop(args);
    const count = parseInt64(n ?? '');
    if (count === null || count < 0n || count > 65536n) throw new Err(`".${name}" needs a size between 0 and 65536`);
    return Array<number>(Number(count)).fill(fill ? Number(parseInt64(fill) ?? 0n) & 0xff : 0);
  }
  const size = name === 'float' ? 4 : name === 'double' ? 8 : DATA_SIZES[name];
  const items = splitTop(args);
  if (!items.length) throw new Err(`".${name}" needs a value`);
  for (const a of items) {
    const buf = new DataView(new ArrayBuffer(8));
    if (name === 'float' || name === 'double') {
      const v = Number(a);
      if (Number.isNaN(v) && !/^nan$/i.test(a)) throw new Err(`"${a}" is not a number`);
      if (size === 4) buf.setFloat32(0, v, true);
      else buf.setFloat64(0, v, true);
    } else {
      const v = parseInt64(a);
      if (v === null) throw new Err(`".${name}" supports plain numbers only, not "${a}"`);
      buf.setBigUint64(0, BigInt.asUintN(64, v), true);
    }
    for (let i = 0; i < size; i++) out.push(buf.getUint8(i));
  }
  return out;
}

// ---- program ---------------------------------------------------------------------------------------------------

export function parseProgram(src: string): { program: Program; lines: ProgramLine[]; errors: ParseError[] } {
  const errors: ParseError[] = [];
  const err = (line: number, col: number, endCol: number, message: string): void => void errors.push({ line, col, endCol: Math.max(endCol, col + 1), message });
  const raws: Raw[] = [];
  const labels = new Map<string, LabelInfo>();
  const data: number[] = [];
  let pending: { name: string; line: number }[] = [];
  let align = 1;

  const bind = (kind: LabelInfo['kind'], addr: number): void => {
    for (const l of pending) {
      if (labels.has(l.name)) err(l.line, 0, 1000, `The label "${l.name}" is defined twice`);
      else labels.set(l.name, { kind, addr });
    }
    pending = [];
  };

  src.split(/\r?\n/).forEach((line, srcLine) => {
    let body = line;
    let comment = '';
    const ci = [body.indexOf(';'), body.indexOf('//')].filter((i) => i >= 0);
    if (ci.length && !/^\s*\.(string|asciz|ascii)\b/.test(body)) {
      const at = Math.min(...ci);
      comment = body.slice(at).replace(/^(;|\/\/)\s*/, '').trim();
      body = body.slice(0, at);
    }
    const col = body.length - body.trimStart().length;
    const endCol = body.trimEnd().length;
    body = body.trim();
    // Labels: "name:" in front of something, or a whole line that ends with ":" (a demangled C++ name may hold anything).
    for (;;) {
      if (!body) return;
      if (body.endsWith(':')) {
        pending.push({ name: body.slice(0, -1).trim().replace(/^"(.*)"$/, '$1'), line: srcLine });
        return;
      }
      const simple = body.match(/^([\w.$]+):(?!:)\s*(.*)$/);
      if (simple) {
        if (/^[0-9a-f]+$/i.test(simple[1]) && simple[2]) {
          err(srcLine, col, endCol, 'Lines that start with an address ("1c: ldr …") are not supported. Paste compiler output, such as Godbolt, with labels instead.');
        }
        pending.push({ name: simple[1], line: srcLine });
        body = simple[2];
        continue;
      }
      break;
    }
    const mm = body.match(/^(\S+)\s*(.*)$/)!;
    const word = mm[1].toLowerCase();
    if (word.startsWith('.')) {
      const name = word.slice(1);
      try {
        if (name === 'p2align' || name === 'align' || name === 'balign') {
          const n = parseInt64(splitTop(mm[2])[0] ?? '');
          if (n !== null && n >= 0n && n <= 12n) align = Math.max(align, name === 'balign' ? Number(n) : 2 ** Number(n));
          return;
        }
        if (name === 'set' || name === 'equ') {
          // gcc marks the start of a data block with `.set .LANCHOR0,. + 0`: a label at the current data position.
          const [sym, val] = splitTop(mm[2]);
          const at = val?.replace(/\s+/g, '').match(/^\.(?:\+(\d+))?$/);
          if (sym && at) {
            while (data.length % align) data.push(0);
            if (labels.has(sym)) err(srcLine, col, endCol, `The label "${sym}" is defined twice`);
            else labels.set(sym, { kind: 'data', addr: DATA_BASE + data.length + Number(at[1] ?? 0) });
          }
          return;
        }
        const bytes = dataBytes(name, mm[2]);
        if (bytes) {
          while (data.length % align) data.push(0);
          align = 1;
          bind('data', DATA_BASE + data.length);
          data.push(...bytes);
        }
      } catch (e) {
        if (e instanceof Err) err(srcLine, col, endCol, e.message);
        else throw e;
      }
      return; // other directives (.text, .globl, .type, .size, .cfi_* …) say nothing the simulation needs
    }
    align = 1;
    const pc = raws.length * 4;
    bind('code', pc);
    raws.push({ pc, mnem: word, tokens: splitOperands(word.split('.')[0], mm[2]), comment, srcLine, col, endCol });
  });
  bind('code', raws.length * 4);

  const ins: Instruction[] = [];
  for (const r of raws) {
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
      let opTokens = r.tokens;
      if (base === 'ccmp' || base === 'ccmn') {
        const t = r.tokens[r.tokens.length - 1]?.toLowerCase();
        if (r.tokens.length !== 4 || !CONDS.has(t)) throw new Err(`"${base}" needs four operands ending in a condition, like "${base} w8, #8, #0, ls"`);
        ccond = t === 'cs' ? 'hs' : t === 'cc' ? 'lo' : t;
        opTokens = r.tokens.slice(0, -1);
      }
      const ops = buildOps(opTokens, lead === undefined ? -1 : lead);
      for (const o of ops) {
        if (o.k === 'target') {
          const l = labels.get(o.name);
          if (!l && base !== 'bl') throw new Err(`Unknown label "${o.name}"`);
          if (l && l.kind === 'data' && base !== 'adr' && base !== 'adrp') throw new Err(`"${o.name}" labels data, not code`);
          if (l && l.kind === 'code' && l.addr >= raws.length * 4 && base !== 'bl') throw new Err(`"${o.name}" is at the end of the code, where there is no instruction`);
          o.pc = l && (l.kind === 'code' || base === 'adr' || base === 'adrp') ? l.addr : null;
        }
        const rel = o.k === 'mem' || o.k === 'imm' ? o.lo12 : undefined;
        if (rel !== undefined) {
          const l = labels.get(rel);
          if (!l) throw new Err(`Unknown label "${rel}"`);
          const low = BigInt(l.addr & 0xfff);
          if (o.k === 'mem') o.off = low;
          else if (o.k === 'imm') o.v = low;
        }
        if (o.k === 'reg' && o.arr && !arr) arr = o.arr;
      }
      if (base === 'b' && cond) base = 'b.cond';
      const i: Instruction = { pc: r.pc, mnem: base, cond, ccond, arr, ops, tokens: r.tokens, comment: r.comment, srcLine: r.srcLine, text: `${r.mnem} ${r.tokens.join(', ')}`.trim() };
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
      conditional: i.mnem === 'b.cond' || i.mnem === 'cbz' || i.mnem === 'cbnz',
    };
  });
  const main = labels.get('main');
  const entry = main && main.kind === 'code' ? main.addr : (ins[0]?.pc ?? 0);
  const bytes = data.length ? new Uint8Array(Math.ceil(data.length / 16) * 16) : null;
  bytes?.set(data);
  return { program: { ins, byPc, entry, labels, data: bytes ? { base: BigInt(DATA_BASE), bytes } : null }, lines, errors };
}
