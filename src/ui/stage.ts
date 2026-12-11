import { getLE, type Machine, type Region } from '../core/machine';
import type { Loc, Operand, Role, Trace } from '../core/types';
import { STACK, type BlockInfo, type Setup } from '../setup/eval';
import { labelPointer } from '../setup/labels';
import { hex, regTexts } from './format';

export const ROLE_COLOR: Record<Role, string> = { dst: 'var(--dst)', dst2: 'var(--dst2)', src1: 'var(--src1)', src2: 'var(--src2)', addr: 'var(--addr)', tgt: 'var(--tgt)', flags: 'var(--flags)' };
export const ROLE_NAME: Record<Role, string> = { dst: 'dst', dst2: 'dst 2', src1: 'src 1', src2: 'src 2', addr: 'addr', tgt: 'target', flags: 'flags' };

export interface Cell {
  addr: bigint;
  size: number;
  kind: 'int' | 'ptr' | 'bytes';
  signed: boolean;
  el: HTMLElement;
  host: HTMLElement;
}

const div = (cls: string, html = ''): HTMLElement => {
  const e = document.createElement('div');
  e.className = cls;
  if (html) e.innerHTML = html;
  return e;
};
const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function mkVal(text: string, role?: Role | null, rest = false): HTMLElement {
  const s = document.createElement('span');
  s.className = 'val' + (role ? ` role-${role}` : '') + (rest ? ' rest' : '');
  s.textContent = text;
  return s;
}

/** Sets the text of the value element in a host, keeping the element (and its identity) when there is one. */
export function setHostText(host: HTMLElement, text: string): HTMLElement {
  let v = host.querySelector<HTMLElement>(':scope > .val');
  if (!v) {
    v = mkVal(text, null, true);
    host.appendChild(v);
  } else if (v.textContent !== text) v.textContent = text;
  return v;
}

export class Stage {
  hosts = new Map<string, HTMLElement>();
  /** Bytes of the vector registers as currently shown. */
  bytes: Uint8Array[] = Array.from({ length: 32 }, () => new Uint8Array(16));
  arr: string[] = Array<string>(32).fill('4s');
  cells: Cell[] = [];
  setup!: Setup;
  ws = { x: [] as number[], v: [] as number[] };
  private abi: (k: 'x' | 'v', n: number) => string = () => '';
  /** Read-only regions that come with the program (literal pools). */
  private data: Region[] = [];
  private rows = new Map<string, HTMLElement>();
  private tags = new Map<string, HTMLElement>();

  constructor(
    public els: { sregs: HTMLElement; vregs: HTMLElement; memin: HTMLElement; tags: HTMLElement; eulanes: HTMLElement; eulabel: HTMLElement; minimap: HTMLElement; mem: HTMLElement },
  ) {}

  build(ws: { x: number[]; v: number[] }, setup: Setup, abi: (k: 'x' | 'v', n: number) => string, data: Region[] = []): void {
    this.ws = ws;
    this.data = data;
    this.setup = setup;
    this.abi = abi;
    this.hosts.clear();
    this.rows.clear();
    this.tags.clear();
    this.cells = [];
    const { sregs, vregs } = this.els;
    sregs.innerHTML = '';
    vregs.innerHTML = '';
    for (const n of ws.x) {
      const name = n === 31 ? 'sp' : `x${n}`;
      const row = div('reg');
      row.dataset.reg = name;
      row.title = `${name}: ${abi('x', n)}`;
      row.innerHTML = `<span class="rn">${name}</span><span class="rv host"></span><span class="rs"></span><span class="badges"></span>`;
      sregs.appendChild(row);
      this.rows.set(`x${n}`, row);
      this.hosts.set(`r:${n}`, row.querySelector('.rv')!);
    }
    const fl = div('reg');
    fl.id = 'flagsreg';
    fl.innerHTML = `<span class="rn">NZCV</span><div class="flags host">${['N', 'Z', 'C', 'V'].map((f, i) => `<b data-f="${f}">${f}<small>${['negative', 'zero', 'carry', 'overflow'][i]}</small></b>`).join('')}</div><span class="badges"></span>`;
    sregs.appendChild(fl);
    this.hosts.set('flags', fl.querySelector('.flags')!);
    this.rows.set('flags', fl);
    const pc = div('reg');
    pc.id = 'pcreg';
    pc.innerHTML = `<span class="rn">pc</span><span class="rv host"></span><span class="rs">address of the next instruction</span>`;
    sregs.appendChild(pc);
    this.hosts.set('pc', pc.querySelector('.rv')!);
    for (const n of ws.v) {
      const row = div('vreg');
      row.dataset.reg = `v${n}`;
      row.innerHTML = `<div class="vh"><span class="rn">v${n}</span><span class="arr"></span><span class="badges"></span></div><div class="lanes"></div>`;
      vregs.appendChild(row);
      this.rows.set(`v${n}`, row);
      this.arr[n] = '4s';
      this.buildLanes(n, false);
    }
    this.buildMemory();
    this.buildMinimap();
  }

  private lanesOf(v: number): { n: number; bits: number } {
    return this.arr[v] === '2d' ? { n: 2, bits: 64 } : { n: 4, bits: 32 };
  }

  buildLanes(v: number, animate: boolean): void {
    const row = this.rows.get(`v${v}`);
    if (!row) return;
    const lanes = row.querySelector<HTMLElement>('.lanes')!;
    for (const k of [...this.hosts.keys()]) if (k.startsWith(`l:${v}:`)) this.hosts.delete(k);
    lanes.innerHTML = '';
    const { n, bits } = this.lanesOf(v);
    const arrEl = row.querySelector('.arr')!;
    arrEl.textContent = `.${this.arr[v]}`;
    arrEl.setAttribute('title', `${n} lanes × ${bits}-bit`);
    for (let i = 0; i < n; i++) {
      const lane = div('lane', `<span class="li">${i}</span><span class="lv host"></span>`);
      lanes.appendChild(lane);
      const host = lane.querySelector<HTMLElement>('.lv')!;
      this.hosts.set(`l:${v}:${i}`, host);
      setHostText(host, BigInt.asIntN(bits, getLE(this.bytes[v], (i * bits) / 8, bits / 8)).toString());
    }
    if (animate) {
      lanes.classList.add('re');
      setTimeout(() => lanes.classList.remove('re'), 500);
    }
  }

  /** Writes a lane value into the shown bytes (a value landed). */
  setLaneBytes(v: number, i: number, bits: number, raw: bigint): void {
    let r = BigInt.asUintN(bits, raw);
    for (let k = 0; k < bits / 8; k++) {
      this.bytes[v][(i * bits) / 8 + k] = Number(r & 0xffn);
      r >>= 8n;
    }
  }

  relayout(v: number, arr: string): void {
    this.arr[v] = arr;
    this.buildLanes(v, true);
  }

  private buildMemory(): void {
    const memin = this.els.memin;
    memin.innerHTML = '';
    const tags = div('');
    tags.id = 'tags';
    for (const b of this.setup.blocks) memin.appendChild(this.regionEl(b));
    for (const r of this.data) memin.appendChild(this.dataEl(r));
    memin.appendChild(this.stackEl());
    memin.appendChild(tags);
    this.els.tags = tags;
  }

  private cell(addr: bigint, size: number, kind: Cell['kind'], signed: boolean, label: string, cls: string): HTMLElement {
    const el = div(`cell ${cls} ${size >= 16 ? 's16' : size >= 8 ? 's8' : ''}`);
    el.innerHTML = `<span class="ci">${esc(label)}</span><span class="cv host"></span>`;
    const host = el.querySelector<HTMLElement>('.cv')!;
    this.cells.push({ addr, size, kind, signed, el, host });
    this.hosts.set(`m:${addr.toString(16)}`, host);
    return el;
  }

  private rowsOf(base: bigint, startOff: number, items: { off: number; size: number; make: () => HTMLElement }[]): HTMLElement[] {
    const rows: HTMLElement[] = [];
    let cur: HTMLElement | null = null;
    let col = 0;
    let rowStart = -1;
    for (const it of items) {
      const cols = Math.max(1, Math.min(4, Math.ceil(it.size / 4)));
      const atRow = Math.floor((it.off - startOff) / 16) * 16 + startOff;
      if (!cur || col + cols > 4 || atRow !== rowStart) {
        if (cur) rows.push(cur);
        rowStart = atRow;
        cur = div('mrow', `<span class="ma">${hex(base + BigInt(atRow))}</span><div class="cells"></div>`);
        // pad cells at the start of a row that begins mid-row
        const lead = Math.floor((it.off - atRow) / 4);
        for (let k = 0; k < lead; k++) cur.querySelector('.cells')!.appendChild(div('cell pad', '<span class="ci">·</span>'));
        col = lead;
      }
      cur.querySelector('.cells')!.appendChild(it.make());
      col += cols;
    }
    if (cur) rows.push(cur);
    return rows;
  }

  private regionEl(b: BlockInfo): HTMLElement {
    const el = div('region');
    const desc = b.fields.map((f) => `${f.name} @ +0x${f.offset.toString(16)}`).join(' · ');
    el.innerHTML = `<div class="rgh"><b>${esc(b.name)}</b> <span class="mono">at ${hex(b.base)} · ${b.size} bytes</span><span>${esc(desc)}</span></div>`;
    const items: { off: number; size: number; make: () => HTMLElement }[] = [];
    for (const f of b.fields) {
      if (f.kind === 'bytes') {
        for (let o = 0; o < f.size; o += 8) {
          const size = Math.min(8, f.size - o);
          items.push({ off: f.offset + o, size, make: () => this.cell(b.base + BigInt(f.offset + o), size, 'bytes', false, o === 0 ? f.name : '', 'opaque') });
        }
      } else {
        const n = f.count ?? 1;
        for (let i = 0; i < n; i++) {
          items.push({ off: f.offset + i * f.elem, size: f.elem, make: () => this.cell(b.base + BigInt(f.offset + i * f.elem), f.elem, f.kind, f.signed, f.count !== null ? `[${i}]` : f.name, '') });
        }
      }
    }
    for (const r of this.rowsOf(b.base, 0, items)) el.appendChild(r);
    return el;
  }

  /** A region that comes with the program: words, named by the labels the compiler gave them. */
  private dataEl(r: Region): HTMLElement {
    const el = div('region');
    el.innerHTML = `<div class="rgh"><b>${esc(r.name)}</b> <span class="mono">at ${hex(r.base)} · ${r.bytes.length} bytes</span><span>${r.readonly ? 'literal pool, read-only' : ''}</span></div>`;
    const items: { off: number; size: number; make: () => HTMLElement }[] = [];
    for (let o = 0; o + 4 <= r.bytes.length; o += 4) {
      items.push({ off: o, size: 4, make: () => this.cell(r.base + BigInt(o), 4, 'int', true, r.marks?.[Number(r.base) + o] ?? '', '') });
    }
    for (const row of this.rowsOf(r.base, 0, items)) el.appendChild(row);
    return el;
  }

  private stackEl(): HTMLElement {
    const el = div('region');
    el.innerHTML = `<div class="rgh"><b>stack</b> <span class="mono">grows downwards · sp at call = ${hex(STACK.top)}</span><span>the frames of the running functions sit below that</span></div>`;
    const lo = Number(STACK.top - STACK.base) - 0x100;
    const items: { off: number; size: number; make: () => HTMLElement }[] = [];
    for (let o = lo; o < lo + 0x150; o += 4) {
      items.push({ off: o, size: 4, make: () => this.cell(STACK.base + BigInt(o), 4, 'int', true, o === Number(STACK.top - STACK.base) ? 'sp at call' : '', '') });
    }
    for (const r of this.rowsOf(STACK.base, lo, items)) el.appendChild(r);
    return el;
  }

  private buildMinimap(): void {
    const X = [...Array(31).keys()].map((n) => `x${n}`).concat('sp');
    const V = [...Array(32).keys()].map((n) => `v${n}`);
    const used = (set: number[], r: string): boolean => set.includes(r === 'sp' ? 31 : +r.slice(1));
    this.els.minimap.innerHTML =
      `<div class="mmh"><b>All registers.</b> This code uses ${this.ws.x.length} general and ${this.ws.v.length} vector registers; only those are shown above. Squares light up when the current instruction uses them.</div>` +
      `<div class="mmrow"><span>x</span>${X.map((r) => `<i data-mm="${r}" class="${used(this.ws.x, r) ? 'ws' : ''}" title="${r}">${r === 'sp' ? 'sp' : r.slice(1)}</i>`).join('')}</div>` +
      `<div class="mmrow"><span>v</span>${V.map((r) => `<i data-mm="${r}" class="${used(this.ws.v, r) ? 'ws' : ''}" title="${r}">${r.slice(1)}</i>`).join('')}</div>`;
  }

  cellFor(addr: bigint): Cell | null {
    return this.cells.find((c) => addr >= c.addr && addr < c.addr + BigInt(c.size)) ?? null;
  }

  hostFor(loc: Loc, imm?: (tok: number) => HTMLElement | null): HTMLElement | null {
    switch (loc.k) {
      case 'reg': return this.hosts.get(`r:${loc.n}`) ?? this.els.sregs;
      case 'lane': return this.hosts.get(`l:${loc.v}:${loc.i}`) ?? this.rows.get(`v${loc.v}`) ?? this.els.vregs;
      case 'mem': return this.cellFor(loc.addr)?.host ?? this.els.memin;
      case 'eu': return this.hosts.get(`e:${loc.lane}:${loc.slot}`) ?? null;
      case 'flags': return this.hosts.get('flags') ?? null;
      case 'pc': return this.hosts.get('pc') ?? null;
      case 'imm': return imm?.(loc.tok) ?? null;
    }
  }

  // ---------- execution unit ----------
  private euLane(i: number): HTMLElement {
    let lane = this.els.eulanes.children[i] as HTMLElement | undefined;
    while (!lane) {
      this.els.eulanes.appendChild(div('eulane'));
      lane = this.els.eulanes.children[i] as HTMLElement | undefined;
    }
    return lane;
  }

  clearEU(): void {
    for (const k of [...this.hosts.keys()]) if (k.startsWith('e:')) this.hosts.delete(k);
    for (let i = 0; i < 4; i++) {
      const l = this.euLane(i);
      l.className = 'eulane';
      l.innerHTML = i === 0 ? '<span class="elabel">idle</span>' : '';
    }
    this.els.eulanes.className = '';
    this.els.eulabel.textContent = 'idle';
  }

  /** Widest value (in characters) that will land in each formula slot (`lane:slot`) during the current instruction, so empty slots start at their final size. */
  slotChars = new Map<string, number>();

  formula(lane: number, label: string, template: string, multi: boolean): void {
    this.els.eulanes.classList.toggle('one', !multi);
    const el = this.euLane(lane);
    el.className = 'eulane on';
    el.innerHTML = `<span class="elabel">${esc(label)}</span>`;
    const f = div('formula');
    for (const part of template.split(/(\{[a-d r]\})/).filter(Boolean)) {
      const m = part.match(/^\{(\w)\}$/);
      if (m) {
        const s = document.createElement('span');
        s.className = 'slot host';
        s.dataset.slot = m[1];
        const chars = this.slotChars.get(`${lane}:${m[1]}`);
        // A value is a pill: 0.9rem of padding and about 0.56rem per character; the slot adds its own padding and border.
        if (chars) s.style.minWidth = `${(chars * 0.6 + 1.5).toFixed(2)}rem`;
        f.appendChild(s);
        this.hosts.set(`e:${lane}:${m[1]}`, s);
      } else f.appendChild(document.createTextNode(part));
    }
    el.appendChild(f);
    this.els.eulabel.textContent = label;
  }

  // ---------- state ----------
  private pointerLabel = (v: bigint): string | null => {
    const l = labelPointer(this.setup, v);
    if (l) return l;
    for (const r of this.data) {
      if (v < r.base || v > r.base + BigInt(r.bytes.length)) continue;
      const off = Number(v - r.base);
      const mark = r.marks?.[Number(v)];
      return mark ? `→ ${mark}` : `→ ${r.name} + ${hex(BigInt(off))}`;
    }
    return null;
  };

  setReg(n: number, m: Machine): void {
    const row = this.rows.get(`x${n}`);
    if (!row) return;
    const raw = n === 31 ? m.sp : m.X[n];
    const t = regTexts(raw, m.isPointer(raw), this.pointerLabel(raw));
    setHostText(this.hosts.get(`r:${n}`)!, t.main);
    row.querySelector('.rs')!.innerHTML = t.sub ? (t.ptr ? `<span class="pl">${esc(t.sub)}</span>` : esc(t.sub)) : `<span title="role">${esc(this.abi('x', n))}</span>`;
  }

  setFlags(f: { n: number; z: number; c: number; v: number }): void {
    const host = this.hosts.get('flags');
    host?.querySelectorAll('b').forEach((b) => b.classList.toggle('one', f[b.dataset.f!.toLowerCase() as 'n'] === 1));
  }

  cellText(c: Cell, m: Machine): string {
    let raw: bigint;
    try {
      raw = m.read(c.addr, c.size);
    } catch {
      return '?';
    }
    if (c.kind === 'ptr') return hex(raw);
    if (c.kind === 'bytes') return c.size === 8 && c.el.classList.contains('opaque') ? '··' : raw.toString(16).padStart(c.size * 2, '0');
    return (c.signed ? BigInt.asIntN(c.size * 8, raw) : raw).toString();
  }

  /** Makes everything shown agree with the machine (executed at the end of every step, so animations can never leave a wrong value). */
  reconcile(m: Machine): void {
    for (const n of this.ws.x) this.setReg(n, m);
    for (const n of this.ws.v) {
      this.bytes[n] = m.V[n].slice();
      if (this.arr[n] !== m.arr[n]) this.arr[n] = m.arr[n];
      this.buildLanesIfNeeded(n);
      const { n: cnt, bits } = this.lanesOf(n);
      for (let i = 0; i < cnt; i++) {
        const host = this.hosts.get(`l:${n}:${i}`);
        if (host) setHostText(host, BigInt.asIntN(bits, getLE(this.bytes[n], (i * bits) / 8, bits / 8)).toString());
      }
    }
    for (const c of this.cells) setHostText(c.host, this.cellText(c, m));
    this.setFlags(m.flags);
    setHostText(this.hosts.get('pc')!, hex(BigInt(m.pc)));
    this.updateTags(m);
  }

  private buildLanesIfNeeded(v: number): void {
    const row = this.rows.get(`v${v}`);
    const want = this.lanesOf(v).n;
    if (row && row.querySelectorAll('.lane').length !== want) this.buildLanes(v, false);
  }

  updateTags(m: Machine): void {
    const want = new Map<string, Cell>();
    for (const n of this.ws.x) {
      const raw = n === 31 ? m.sp : m.X[n];
      const c = this.cells.find((x) => x.addr === raw);
      if (c) want.set(n === 31 ? 'sp' : `x${n}`, c);
    }
    const tagsEl = this.els.tags;
    const base = this.els.memin.getBoundingClientRect();
    const perCell = new Map<Cell, number>();
    for (const [name, c] of want) {
      let t = this.tags.get(name);
      if (!t || !t.isConnected) {
        t = div('ptag hide', `${name} ▸`);
        tagsEl.appendChild(t);
        this.tags.set(name, t);
      }
      const k = perCell.get(c) ?? 0;
      perCell.set(c, k + 1);
      const r = c.el.getBoundingClientRect();
      t.style.transform = `translate(${r.left - base.left + k * 34}px, ${r.top - base.top - 9}px)`;
      t.classList.remove('hide');
    }
    for (const [name, t] of this.tags) if (!want.has(name)) t.classList.add('hide');
  }

  // ---------- highlighting ----------
  showRoles(trace: Trace | null): void {
    document.querySelectorAll('.reg.role, .vreg.role').forEach((e) => {
      e.classList.remove('role');
      e.querySelector('.badges')!.innerHTML = '';
    });
    this.els.minimap.querySelectorAll('i.act').forEach((e) => e.classList.remove('act'));
    this.els.memin.querySelectorAll('.accbox').forEach((e) => e.remove());
    if (!trace) return;
    const mark = (op: Operand): void => {
      if (!op.reg || !op.role) return;
      const key = op.reg.kind === 'x' ? `x${op.reg.n}` : `v${op.reg.n}`;
      const row = this.rows.get(key);
      const c = ROLE_COLOR[op.role];
      if (row) {
        row.classList.add('role');
        row.style.setProperty('--c', c);
        row.querySelector('.badges')!.insertAdjacentHTML('beforeend', `<span class="badge" style="--c:${c}">${ROLE_NAME[op.role]}</span>`);
      }
      const mm = this.els.minimap.querySelector<HTMLElement>(`[data-mm="${op.reg.n === 31 && op.reg.kind === 'x' ? 'sp' : key}"]`);
      if (mm) {
        mm.classList.add('act');
        mm.style.setProperty('--c', c);
      }
    };
    trace.operands.forEach(mark);
    if (trace.mem) {
      // One dashed box around the whole access (one per memory row it touches), not one per cell.
      const end = trace.mem.addr + BigInt(trace.mem.size);
      const rows = new Map<Element, HTMLElement[]>();
      for (const c of this.cells) {
        if (c.addr < end && trace.mem.addr < c.addr + BigInt(c.size) && c.el.parentElement) {
          const g = rows.get(c.el.parentElement) ?? [];
          g.push(c.el);
          rows.set(c.el.parentElement, g);
        }
      }
      const base = this.els.memin.getBoundingClientRect();
      for (const els of rows.values()) {
        const rs = els.map((e) => e.getBoundingClientRect());
        const left = Math.min(...rs.map((r) => r.left)), top = Math.min(...rs.map((r) => r.top));
        const box = div(`accbox ${trace.mem.write ? 'w' : 'r'}`);
        box.style.cssText = `left:${left - base.left - 3}px;top:${top - base.top - 3}px;width:${Math.max(...rs.map((r) => r.right)) - left + 6}px;height:${Math.max(...rs.map((r) => r.bottom)) - top + 6}px`;
        this.els.memin.appendChild(box);
      }
      const first = this.cellFor(trace.mem.addr);
      first?.el.scrollIntoView({ block: 'nearest' });
    }
    const fl = this.rows.get('flags');
    if (fl) fl.classList.toggle('role', trace.flagsIn || trace.flagsOut);
    if (fl && (trace.flagsIn || trace.flagsOut)) fl.style.setProperty('--c', 'var(--flags)');
  }
}
