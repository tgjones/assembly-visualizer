/** Assembly text common to the ISAs: labels, comments and data directives, as GNU-style assemblers write them. */
import type { Machine } from '../core/machine';
import type { ParseError } from '../core/types';

/** A parse error in one line; the caller adds where it is. */
export class Err extends Error {}

/** Address of the first data region. Code addresses are synthetic (4 bytes per instruction, from 0) and far below it. */
export const DATA_BASE = 0x10000;

export interface LabelInfo {
  kind: 'code' | 'data';
  addr: number;
}

export function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  let quoted = false;
  let escaped = false;
  for (const ch of s) {
    if (ch === '"' && !escaped) quoted = !quoted;
    escaped = quoted && ch === '\\' && !escaped;
    if (ch === '[' || ch === '{') depth++;
    if (ch === ']' || ch === '}') depth--;
    if (ch === ',' && depth === 0 && !quoted) {
      out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export function parseInt64(t: string): bigint | null {
  const m = t.match(/^(-?)(0x[0-9a-f]+|\d+)$/i);
  if (!m) return null;
  const v = BigInt(m[2]);
  return m[1] ? -v : v;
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

/** A value that names labels, such as the entry `.LBB0_3-.LJTI0_0` of a jump table: filled in once every label is known. */
interface Fixup {
  off: number;
  size: number;
  plus: string;
  minus?: string;
  shift: number;
}
/** `label`, `label-label` or `(label-label)>>n`. */
const LABEL_EXPR = /^(?:\(\s*([A-Za-z_.$][\w.$]*)\s*-\s*([A-Za-z_.$][\w.$]*)\s*\)\s*>>\s*(\d+)|([A-Za-z_.$][\w.$]*)(?:\s*-\s*([A-Za-z_.$][\w.$]*))?)$/;

/** The bytes a data directive places, or null when `name` is not a data directive. `fixups` gets the values that name labels. */
function dataBytes(name: string, args: string, fixups: Fixup[]): number[] | null {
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
      let v = parseInt64(a);
      if (v === null) {
        const m = a.match(LABEL_EXPR);
        if (!m) throw new Err(`".${name}" supports numbers, labels and differences of labels, not "${a}"`);
        fixups.push({ off: out.length, size, plus: m[1] ?? m[4], minus: m[2] ?? m[5], shift: Number(m[3] ?? 0) });
        v = 0n;
      }
      buf.setBigUint64(0, BigInt.asUintN(64, v), true);
    }
    for (let i = 0; i < size; i++) out.push(buf.getUint8(i));
  }
  return out;
}

// ---- sections ------------------------------------------------------------------------------------------------

/** A block of data the program brings with it: everything it may only read, or everything it may write. */
export interface DataBlock {
  name: 'rodata' | 'data';
  base: bigint;
  bytes: Uint8Array;
  readonly: boolean;
}

/**
 * Whether the data of a section can only be read. The flags of `.section name,"flags"` say so (`w` is writable);
 * without them the name does. `.data.rel.ro` is flagged writable for the loader, which protects it before `main`.
 */
function sectionReadonly(name: string, flags: string | undefined): boolean {
  if (/^\.data\.rel\.ro\b/.test(name)) return true;
  if (flags !== undefined) return !flags.includes('w');
  return !/^\.[st]?(data|bss)\b/.test(name);
}

/** Adds the program's data to the machine's memory, with the labels that name addresses in it. */
export function addData(m: Machine, blocks: DataBlock[], labels: Map<string, LabelInfo>): void {
  for (const b of blocks) {
    const marks: Record<number, string> = {};
    for (const [name, l] of labels) {
      if (l.kind === 'data' && l.addr >= Number(b.base) && l.addr < Number(b.base) + b.bytes.length) marks[l.addr] = name;
    }
    m.addRegion({ ...b, bytes: b.bytes.slice(), marks });
  }
}

// ---- source --------------------------------------------------------------------------------------------------

/** One instruction line, before its ISA reads the operands. */
export interface Raw {
  pc: number;
  mnem: string;
  args: string;
  comment: string;
  srcLine: number;
  col: number;
  endCol: number;
}

export interface Source {
  raws: Raw[];
  labels: Map<string, LabelInfo>;
  /** Data placed by directives (`.word`, `.string` ...): the read-only block first, then the writable one. */
  data: DataBlock[];
  errors: ParseError[];
  error(line: number, col: number, endCol: number, message: string): void;
}

/** Splits a program into instructions, labels and data. `comments` are the strings that start a comment. */
export function scanSource(src: string, comments: string[]): Source {
  const errors: ParseError[] = [];
  const err = (line: number, col: number, endCol: number, message: string): void => void errors.push({ line, col, endCol: Math.max(endCol, col + 1), message });
  const raws: Raw[] = [];
  const labels = new Map<string, LabelInfo>();
  // Each kind of data is collected on its own; labels hold an offset into it until both sizes are known.
  const ro: number[] = [];
  const rw: number[] = [];
  const rwLabels: LabelInfo[] = [];
  // Without a section directive (Godbolt's "Directives" filter removes them) data may be written.
  let data = rw;
  const fixups: (Fixup & { into: number[]; line: number; col: number; endCol: number })[] = [];
  let pending: { name: string; line: number }[] = [];
  let align = 1;

  const define = (name: string, line: number, kind: LabelInfo['kind'], addr: number): void => {
    if (labels.has(name)) {
      err(line, 0, 1000, `The label "${name}" is defined twice`);
      return;
    }
    const label = { kind, addr };
    labels.set(name, label);
    if (kind === 'data' && data === rw) rwLabels.push(label);
  };
  const bind = (kind: LabelInfo['kind'], addr: number): void => {
    for (const l of pending) define(l.name, l.line, kind, addr);
    pending = [];
  };
  const pad = (to: number): void => {
    while (data.length % to) data.push(0);
  };

  src.split(/\r?\n/).forEach((line, srcLine) => {
    let body = line;
    let comment = '';
    const ci = comments.map((c) => body.indexOf(c)).filter((i) => i >= 0);
    if (ci.length && !/^\s*\.(string|asciz|ascii)\b/.test(body)) {
      const at = Math.min(...ci);
      comment = body.slice(at).replace(/^(;|\/\/|#)\s*/, '').trim();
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
        if (name === 'text' || name === 'data' || name === 'bss' || name === 'section') {
          const [section, flags] = name === 'section' ? splitTop(mm[2]) : [`.${name}`];
          data = sectionReadonly((section ?? '').replace(/"/g, ''), flags?.replace(/"/g, '')) ? ro : rw;
          return;
        }
        if (name === 'comm' || name === 'lcomm') {
          // Zeroed globals, as compilers reserve `static` ones: `.comm name,size,alignment`.
          const [sym, size, to] = splitTop(mm[2]);
          const n = parseInt64(size ?? '');
          if (!sym || n === null || n < 0n || n > 65536n) throw new Err(`".${name}" needs a name and a size between 0 and 65536`);
          const current = data;
          data = rw;
          pad(Math.min(4096, Math.max(1, Number(parseInt64(to ?? '') ?? 1n))));
          define(sym, srcLine, 'data', data.length);
          for (let i = 0n; i < n; i++) data.push(0);
          data = current;
          return;
        }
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
            pad(align);
            define(sym, srcLine, 'data', data.length + Number(at[1] ?? 0));
          }
          return;
        }
        const here: Fixup[] = [];
        const bytes = dataBytes(name, mm[2], here);
        if (bytes) {
          pad(align);
          align = 1;
          bind('data', data.length);
          for (const f of here) fixups.push({ ...f, into: data, off: data.length + f.off, line: srcLine, col, endCol });
          data.push(...bytes);
        }
      } catch (e) {
        if (e instanceof Err) err(srcLine, col, endCol, e.message);
        else throw e;
      }
      return; // other directives (.globl, .type, .size, .cfi_* …) say nothing the simulation needs
    }
    align = 1;
    const pc = raws.length * 4;
    bind('code', pc);
    raws.push({ pc, mnem: word, args: mm[2], comment, srcLine, col, endCol });
  });
  bind('code', raws.length * 4);

  // The writable data starts on a page of its own, after the read-only data.
  const rwBase = DATA_BASE + Math.ceil(ro.length / 0x1000) * 0x1000;
  for (const l of labels.values()) if (l.kind === 'data') l.addr += DATA_BASE;
  for (const l of rwLabels) l.addr += rwBase - DATA_BASE;

  for (const f of fixups) {
    const at = (name: string): number => {
      const l = labels.get(name);
      if (!l) err(f.line, f.col, f.endCol, `Unknown label "${name}"`);
      return l?.addr ?? 0;
    };
    let v = BigInt.asUintN(64, BigInt(at(f.plus) - (f.minus ? at(f.minus) : 0)) >> BigInt(f.shift));
    for (let i = 0; i < f.size; i++, v >>= 8n) f.into[f.off + i] = Number(v & 0xffn);
  }
  const blocks: DataBlock[] = [];
  for (const [name, from, base] of [['rodata', ro, DATA_BASE], ['data', rw, rwBase]] as const) {
    if (!from.length) continue;
    const bytes = new Uint8Array(Math.ceil(from.length / 16) * 16);
    bytes.set(from);
    blocks.push({ name, base: BigInt(base), bytes, readonly: name === 'rodata' });
  }
  return { raws, labels, data: blocks, errors, error: err };
}
