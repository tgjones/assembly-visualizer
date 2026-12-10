import { Machine, RETURN_SENTINEL, putLE } from '../core/machine';
import type { ParseError } from '../core/types';
import { INT_TYPES, parseSetup, type BlockDecl, type FieldDecl, type SetupAst } from './lang';

export interface FieldInfo {
  name: string;
  kind: 'bytes' | 'int' | 'ptr';
  signed: boolean;
  elem: number; // bytes per element
  count: number | null; // array length; null for a scalar
  offset: number;
  size: number;
  init: string | null;
  line: number;
}
export interface BlockInfo {
  name: string;
  base: bigint;
  size: number;
  fields: FieldInfo[];
  bytes: Uint8Array;
  line: number;
}
export interface Setup {
  ast: SetupAst;
  blocks: BlockInfo[];
  regs: Record<number, bigint>;
  errors: ParseError[];
}

export const STACK = { base: 0xe000n, size: 0x1050, top: 0xf000n, callerFrame: 0xf040n };

function mulberry32(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class EvalError extends Error {
  constructor(msg: string, public line: number) {
    super(msg);
  }
}

const fieldSize = (f: FieldDecl): { elem: number; kind: FieldInfo['kind']; signed: boolean } => {
  if (f.type === 'bytes') return { elem: 1, kind: 'bytes', signed: false };
  if (f.type === 'ptr') return { elem: 8, kind: 'ptr', signed: false };
  return { elem: INT_TYPES[f.type].size, kind: 'int', signed: INT_TYPES[f.type].signed };
};

function layoutBlock(b: BlockDecl, errors: ParseError[]): { fields: FieldInfo[]; size: number } {
  const fields: FieldInfo[] = [];
  let cursor = 0;
  for (const f of b.fields) {
    const { elem, kind, signed } = fieldSize(f);
    const count = f.type === 'bytes' ? f.count! : f.count;
    const size = elem * (count ?? 1);
    let offset = cursor;
    const natural = kind === 'bytes' ? 1 : elem;
    const al = f.align ?? natural;
    offset = Math.ceil(offset / al) * al;
    if (f.pin !== null) {
      if (f.pin < cursor) errors.push({ line: f.line, col: 0, endCol: 1000, message: `"${f.name}" is pinned at +0x${f.pin.toString(16)}, but the previous field ends at +0x${cursor.toString(16)}` });
      offset = f.pin;
      if (offset % natural !== 0) errors.push({ line: f.line, col: 0, endCol: 1000, message: `"${f.name}" at +0x${offset.toString(16)} is not aligned to ${natural} bytes` });
    }
    fields.push({ name: f.name, kind, signed, elem, count: f.type === 'bytes' ? null : count, offset, size, init: f.init, line: f.line });
    cursor = offset + size;
  }
  return { fields, size: cursor };
}

export function evaluateSetup(src: string): Setup {
  const { ast, errors } = parseSetup(src);
  return evaluateAst(ast, errors);
}

export function evaluateAst(ast: SetupAst, errors: ParseError[] = []): Setup {
  errors = [...errors];
  const blocks: BlockInfo[] = [];
  let next = 0x1000n;
  for (const b of ast.blocks) {
    if (blocks.some((x) => x.name === b.name)) errors.push({ line: b.line, col: 0, endCol: 1000, message: `The block "${b.name}" is declared twice` });
    const { fields, size } = layoutBlock(b, errors);
    const base = b.at ?? next;
    if (b.at !== null && b.at % 16n !== 0n) errors.push({ line: b.line, col: 0, endCol: 1000, message: 'A block address must be a multiple of 16' });
    blocks.push({ name: b.name, base, size, fields, bytes: new Uint8Array(size), line: b.line });
    next = ((base + BigInt(size) + 0x100n + 0xfffn) / 0x1000n) * 0x1000n;
  }
  // Overlaps (with each other and with the stack)
  const spans = [...blocks.map((b) => ({ n: b.name, lo: b.base, hi: b.base + BigInt(b.size), line: b.line })), { n: 'the stack', lo: STACK.base, hi: STACK.base + BigInt(STACK.size), line: -1 }];
  spans.forEach((a, i) => spans.slice(i + 1).forEach((c) => {
    if (a.lo < c.hi && c.lo < a.hi) errors.push({ line: Math.max(a.line, c.line), col: 0, endCol: 1000, message: `${a.n} and ${c.n} overlap in memory` });
  }));

  const find = (name: string, line: number, ctx?: BlockInfo): { b: BlockInfo; f: FieldInfo | null } => {
    const [bn, fn] = name.includes('.') ? name.split('.') : [ctx?.name ?? name, name];
    const b = blocks.find((x) => x.name === bn) ?? (ctx && !name.includes('.') ? ctx : undefined);
    if (!b) throw new EvalError(`Unknown block "${bn}"`, line);
    const f = name.includes('.') || (ctx && b.fields.some((x) => x.name === fn)) ? b.fields.find((x) => x.name === fn) ?? null : null;
    if ((name.includes('.') || ctx) && !f && !blocks.some((x) => x.name === name)) throw new EvalError(`Unknown field "${name}"`, line);
    return { b, f };
  };

  const evalScalar = (expr: string, line: number, ctx?: BlockInfo): bigint => {
    const e = expr.trim();
    if (e === 'null') return 0n;
    let m = e.match(/^(-?)(0x[0-9a-f]+|\d+)$/i);
    if (m) return m[1] ? -BigInt(m[2]) : BigInt(m[2]);
    m = e.match(/^&([A-Za-z_]\w*)(?:\.([A-Za-z_]\w*))?$/);
    if (m) {
      const b = blocks.find((x) => x.name === m![1]);
      if (!b) throw new EvalError(`Unknown block "${m[1]}"`, line);
      if (!m[2]) return b.base;
      const f = b.fields.find((x) => x.name === m![2]);
      if (!f) throw new EvalError(`Block "${b.name}" has no field "${m[2]}"`, line);
      return b.base + BigInt(f.offset);
    }
    m = e.match(/^(count|sizeof)\(\s*([\w.]+)\s*\)$/);
    if (m) {
      const { b, f } = find(m[2], line, ctx);
      if (!f) return m[1] === 'sizeof' ? BigInt(b.size) : BigInt(b.fields.length);
      return m[1] === 'sizeof' ? BigInt(f.size) : BigInt(f.count ?? (f.kind === 'bytes' ? f.size : 1));
    }
    throw new EvalError(`Cannot evaluate "${e}"`, line);
  };

  const evalList = (f: FieldInfo, expr: string, line: number, ctx: BlockInfo): bigint[] | null => {
    const n = f.count ?? (f.kind === 'bytes' ? f.size : 1);
    let m = expr.match(/^(-?\d+)\s*\.\.\s*(-?\d+)$/);
    if (m) {
      const lo = BigInt(m[1]);
      const hi = BigInt(m[2]);
      const out: bigint[] = [];
      for (let v = lo; v <= hi; v++) out.push(v);
      if (out.length !== n) throw new EvalError(`The range ${expr} has ${out.length} values, but "${f.name}" has ${n} elements`, line);
      return out;
    }
    m = expr.match(/^\[(.*)\]$/);
    if (m) {
      const out = m[1].split(',').map((s) => s.trim()).filter(Boolean).map((s) => evalScalar(s, line, ctx));
      if (out.length > n) throw new EvalError(`The list has ${out.length} values, but "${f.name}" has only ${n} elements`, line);
      while (out.length < n) out.push(0n);
      return out;
    }
    m = expr.match(/^fill\(\s*(.+)\s*\)$/);
    if (m) return Array<bigint>(n).fill(evalScalar(m[1], line, ctx));
    m = expr.match(/^random\(\s*(-?\d+)\s*,\s*(-?\d+)\s*(?:,\s*(?:seed\s+)?(\d+)\s*)?\)$/);
    if (m) {
      const lo = Number(m[1]);
      const hi = Number(m[2]);
      const r = mulberry32(Number(m[3] ?? 1));
      return Array.from({ length: n }, () => BigInt(lo + Math.floor(r() * (hi - lo + 1))));
    }
    return null;
  };

  for (const b of blocks) {
    for (const f of b.fields) {
      if (!f.init) continue;
      try {
        let vals = evalList(f, f.init, f.line, b);
        if (!vals) {
          if (f.count !== null || f.kind === 'bytes') {
            throw new EvalError(`"${f.name}" needs a list, a range (1..10), fill(v) or random(lo, hi, seed)`, f.line);
          }
          vals = [evalScalar(f.init, f.line, b)];
        }
        const elem = f.elem;
        vals.forEach((v, i) => {
          const lo = f.signed ? -(1n << BigInt(elem * 8 - 1)) : f.kind === 'ptr' ? -(1n << 63n) : 0n;
          const hi = f.signed ? (1n << BigInt(elem * 8 - 1)) - 1n : (1n << BigInt(elem * 8)) - 1n;
          if (v < lo || v > hi) throw new EvalError(`${v} does not fit in ${f.kind === 'ptr' ? 'a pointer' : (f.signed ? 'i' : 'u') + elem * 8}`, f.line);
          putLE(b.bytes, f.offset + i * elem, elem, v);
        });
      } catch (e) {
        if (e instanceof EvalError) errors.push({ line: e.line, col: 0, endCol: 1000, message: e.message });
        else throw e;
      }
    }
  }
  const regs: Record<number, bigint> = {};
  for (const r of ast.regs) {
    try {
      regs[r.reg] = BigInt.asUintN(64, evalScalar(r.expr, r.line));
    } catch (e) {
      if (e instanceof EvalError) errors.push({ line: e.line, col: 0, endCol: 1000, message: e.message });
      else throw e;
    }
  }
  return { ast, blocks, regs, errors };
}

/** The machine at the moment of the call: set-up memory, argument registers, a stack and a return address. */
export function buildMachine(setup: Setup): Machine {
  const m = new Machine();
  for (const b of setup.blocks) m.addRegion({ name: b.name, base: b.base, bytes: b.bytes.slice() });
  m.addRegion({ name: 'stack', base: STACK.base, bytes: new Uint8Array(STACK.size) });
  m.sp = STACK.top;
  m.X[29] = STACK.callerFrame;
  m.X[30] = RETURN_SENTINEL;
  for (const [k, v] of Object.entries(setup.regs)) m.X[+k] = v;
  return m;
}
