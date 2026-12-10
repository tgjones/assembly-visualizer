import type { ParseError } from '../core/types';

/** Syntax tree of the setup language. The form view edits this and prints it back as text. */
export interface FieldDecl {
  name: string;
  type: string; // u8..u64, i8..i64, bytes, ptr
  count: number | null; // array length (or byte count for `bytes`)
  pin: number | null; // @ +0x20
  align: number | null;
  init: string | null;
  line: number;
}
export interface BlockDecl {
  name: string;
  at: bigint | null;
  fields: FieldDecl[];
  line: number;
}
export interface RegDecl {
  reg: number;
  expr: string;
  line: number;
}
export interface SetupAst {
  regs: RegDecl[];
  blocks: BlockDecl[];
}

export const INT_TYPES: Record<string, { size: number; signed: boolean }> = {
  u8: { size: 1, signed: false }, u16: { size: 2, signed: false }, u32: { size: 4, signed: false }, u64: { size: 8, signed: false },
  i8: { size: 1, signed: true }, i16: { size: 2, signed: true }, i32: { size: 4, signed: true }, i64: { size: 8, signed: true },
};

const err = (line: number, text: string, message: string): ParseError => ({ line, col: 0, endCol: Math.max(1, text.length), message });

export function parseSetup(src: string): { ast: SetupAst; errors: ParseError[] } {
  const ast: SetupAst = { regs: [], blocks: [] };
  const errors: ParseError[] = [];
  let cur: BlockDecl | null = null;
  src.split(/\r?\n/).forEach((raw, line) => {
    const text = raw.replace(/(#|\/\/).*$/, '');
    if (!text.trim()) return;
    const indented = /^\s/.test(text);
    const t = text.trim();
    if (!indented) {
      const reg = t.match(/^x(\d+)\s*=\s*(.+)$/i);
      if (reg) {
        cur = null;
        if (+reg[1] > 30) errors.push(err(line, raw, 'Only x0 to x30 can be set'));
        else ast.regs.push({ reg: +reg[1], expr: reg[2].trim(), line });
        return;
      }
      const hdr = t.match(/^([A-Za-z_]\w*)(?:\s+at\s+(0x[0-9a-f]+|\d+))?\s*:$/i);
      if (hdr) {
        cur = { name: hdr[1], at: hdr[2] ? BigInt(hdr[2]) : null, fields: [], line };
        ast.blocks.push(cur);
        return;
      }
      cur = null;
      errors.push(err(line, raw, 'Expected "x0 = …" or a block name like "arr:"'));
      return;
    }
    if (!cur) {
      errors.push(err(line, raw, 'A field must be inside a block ("name:" on its own line above it)'));
      return;
    }
    const eq = t.indexOf('=');
    const left = (eq < 0 ? t : t.slice(0, eq)).trim();
    const init = eq < 0 ? null : t.slice(eq + 1).trim();
    const m = left.match(/^([A-Za-z_]\w*)\s*:\s*([A-Za-z]\w*)(?:\[(\d+)\])?(.*)$/);
    if (!m) {
      errors.push(err(line, raw, 'Expected a field like "length: u64" or "data: i32[27] = 1..27"'));
      return;
    }
    const type = m[2];
    if (!(type in INT_TYPES) && type !== 'bytes' && type !== 'ptr') {
      errors.push(err(line, raw, `Unknown type "${type}". Use u8–u64, i8–i64, ptr or bytes[n]`));
      return;
    }
    if (type === 'bytes' && m[3] === undefined) {
      errors.push(err(line, raw, '"bytes" needs a length, e.g. bytes[24]'));
      return;
    }
    let pin: number | null = null;
    let align: number | null = null;
    let rest = m[4].trim();
    while (rest) {
      const p = rest.match(/^@\s*\+?(0x[0-9a-f]+|\d+)\s*/i);
      const a = rest.match(/^align\s+(\d+)\s*/i);
      if (p) { pin = Number(p[1]); rest = rest.slice(p[0].length); }
      else if (a) { align = Number(a[1]); rest = rest.slice(a[0].length); }
      else { errors.push(err(line, raw, `Unexpected "${rest}"`)); return; }
    }
    if (cur.fields.some((f) => f.name === m[1])) {
      errors.push(err(line, raw, `The field "${m[1]}" is declared twice`));
      return;
    }
    cur.fields.push({ name: m[1], type, count: m[3] === undefined ? null : +m[3], pin, align, init: init || null, line });
  });
  return { ast, errors };
}

export function printSetup(ast: SetupAst): string {
  const out: string[] = [];
  for (const r of ast.regs) out.push(`x${r.reg} = ${r.expr}`);
  for (const b of ast.blocks) {
    if (out.length) out.push('');
    out.push(`${b.name}${b.at !== null ? ` at 0x${b.at.toString(16)}` : ''}:`);
    const w = Math.max(...b.fields.map((f) => f.name.length + 1), 0);
    for (const f of b.fields) {
      let s = `  ${(f.name + ':').padEnd(w)} ${f.type}${f.count !== null ? `[${f.count}]` : ''}`;
      if (f.pin !== null) s += ` @ +0x${f.pin.toString(16)}`;
      if (f.align !== null) s += ` align ${f.align}`;
      if (f.init) s += ` = ${f.init}`;
      out.push(s);
    }
  }
  return out.join('\n') + '\n';
}

/** Changes an array's length (slider), keeping a range / list initialiser consistent. */
export function setCount(ast: SetupAst, block: string, field: string, n: number): void {
  const f = ast.blocks.find((b) => b.name === block)?.fields.find((x) => x.name === field);
  if (!f || f.count === null) return;
  f.count = n;
  const range = f.init?.match(/^(-?\d+)\s*\.\.\s*(-?\d+)$/);
  if (range) f.init = `${range[1]}..${+range[1] + Math.max(n, 1) - 1}`;
  const list = f.init?.match(/^\[(.*)\]$/);
  if (list) {
    const items = list[1].split(',').map((s) => s.trim()).filter(Boolean);
    while (items.length < n) items.push('0');
    f.init = `[${items.slice(0, n).join(', ')}]`;
  }
}
