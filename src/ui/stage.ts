import type { Machine, Region } from '../core/machine';
import { laneShape, laneText } from '../core/lanes';
import type { Flags, Loc, Operand, Role, Trace } from '../core/types';
import type { Arch } from '../isa/types';
import { STACK, labelPointer } from '../core/start';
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
  ws = { x: [] as number[], v: [] as number[] };
  private arch!: Arch;
  /** Regions that come with the program: constants and literal pools, and global variables. */
  private data: Region[] = [];
  private rows = new Map<string, HTMLElement>();
  private tags = new Map<string, HTMLElement>();
  /** The cell each visible pointer tag points at. */
  private tagged = new Map<string, Cell>();
  private stack!: HTMLElement;
  /** Offset in the stack region of the deepest slot shown. */
  private stackLo = 0;

  constructor(
    public els: { sregs: HTMLElement; vregs: HTMLElement; memin: HTMLElement; tags: HTMLElement; eulanes: HTMLElement; eulabel: HTMLElement; minimap: HTMLElement; mem: HTMLElement },
  ) {
    // Hovering a cell shows its label, which may be cut or under a register tag, and a value too long for the cell.
    // Asked on hover, because the text and the width of a cell both change while the program runs.
    els.memin.addEventListener('mouseover', (e) => {
      const cell = (e.target as Element).closest<HTMLElement>('.cell');
      const val = cell?.querySelector<HTMLElement>('.cv > .val');
      if (!cell || !val) return;
      const label = cell.querySelector('.ci')!.textContent;
      cell.title = [label, val.scrollWidth > val.clientWidth ? val.textContent : ''].filter(Boolean).join('\n');
    });
  }

  build(arch: Arch, ws: { x: number[]; v: number[] }, data: Region[] = []): void {
    this.arch = arch;
    this.ws = ws;
    this.data = data;
    this.hosts.clear();
    this.rows.clear();
    this.tags.clear();
    this.tagged.clear();
    this.cells = [];
    const { sregs, vregs } = this.els;
    sregs.innerHTML = '';
    vregs.innerHTML = '';
    for (const n of ws.x) {
      const name = arch.regName('x', n);
      const row = div('reg');
      row.dataset.reg = name;
      row.title = `${name}: ${arch.abiRole('x', n)}`;
      row.innerHTML = `<span class="rn">${name}</span><span class="rv host"></span><span class="rs"></span><span class="badges"></span>`;
      sregs.appendChild(row);
      this.rows.set(`x${n}`, row);
      this.hosts.set(`r:${n}`, row.querySelector('.rv')!);
    }
    const fl = div('reg');
    fl.id = 'flagsreg';
    fl.innerHTML = `<span class="rn">${arch.flagsName}</span><div class="flags host">${arch.flags.map((f) => `<b data-f="${f.key}">${f.name}<small>${f.meaning}</small></b>`).join('')}</div><span class="badges"></span>`;
    sregs.appendChild(fl);
    this.hosts.set('flags', fl.querySelector('.flags')!);
    this.rows.set('flags', fl);
    const pc = div('reg');
    pc.id = 'pcreg';
    pc.innerHTML = `<span class="rn">${arch.pcName}</span><span class="rv host"></span><span class="rs">address of the next instruction</span>`;
    sregs.appendChild(pc);
    this.hosts.set('pc', pc.querySelector('.rv')!);
    for (const n of ws.v) {
      const row = div('vreg');
      row.dataset.reg = `v${n}`;
      row.innerHTML = `<div class="vh"><span class="rn">${arch.regName('v', n)}</span><span class="arr"></span><span class="badges"></span></div><div class="lanes"></div>`;
      vregs.appendChild(row);
      this.rows.set(`v${n}`, row);
      this.arr[n] = '4s';
      this.buildLanes(n, false);
    }
    this.buildMemory();
    this.buildMinimap();
  }

  /** `blank` lanes show a placeholder until a value lands, for registers the instruction overwrites whole. */
  buildLanes(v: number, animate: boolean, blank = false): void {
    const row = this.rows.get(`v${v}`);
    if (!row) return;
    const lanes = row.querySelector<HTMLElement>('.lanes')!;
    for (const k of [...this.hosts.keys()]) if (k.startsWith(`l:${v}:`)) this.hosts.delete(k);
    lanes.innerHTML = '';
    const { n, bits } = laneShape(this.arr[v]);
    lanes.className = `lanes n${n}`;
    const arrEl = row.querySelector('.arr')!;
    arrEl.textContent = this.arch.arrLabel(this.arr[v]);
    arrEl.setAttribute('title', `${n} lanes × ${bits}-bit`);
    for (let i = 0; i < n; i++) {
      const lane = div('lane', `<span class="li">${i}</span><span class="lv host"></span>`);
      lanes.appendChild(lane);
      const host = lane.querySelector<HTMLElement>('.lv')!;
      this.hosts.set(`l:${v}:${i}`, host);
      setHostText(host, blank ? '·' : laneText(this.bytes[v], this.arr[v], i));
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

  relayout(v: number, arr: string, blank = false): void {
    this.arr[v] = arr;
    if (blank) this.bytes[v].fill(0);
    this.buildLanes(v, true, blank);
  }

  private buildMemory(): void {
    const memin = this.els.memin;
    memin.innerHTML = '';
    const tags = div('');
    tags.id = 'tags';
    for (const r of this.data) memin.appendChild(this.dataEl(r));
    memin.appendChild(this.stackEl());
    memin.appendChild(tags);
    this.els.tags = tags;
  }

  private cell(addr: bigint, size: number, kind: Cell['kind'], signed: boolean, label: string, cls: string): HTMLElement {
    const el = div(`cell ${cls} ${size >= 16 ? 's16' : size >= 8 ? 's8' : ''}`);
    // The <bdi> keeps a label readable left to right while the style cuts a long one at its start.
    el.innerHTML = `<span class="ci">${label && `<bdi>${esc(label)}</bdi>`}</span><span class="cv host"></span>`;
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

  /** A region that comes with the program: words, named by the labels the compiler gave them. */
  private dataEl(r: Region): HTMLElement {
    const el = div('region');
    el.innerHTML = `<div class="rgh"><b>${esc(r.name)}</b> <span class="mono">at ${hex(r.base)} · ${r.bytes.length} bytes</span><span>${r.readonly ? 'constants and literal pools, read-only' : 'global variables, writable'}</span></div>`;
    const items: { off: number; size: number; make: () => HTMLElement }[] = [];
    for (let o = 0; o + 4 <= r.bytes.length; o += 4) {
      items.push({ off: o, size: 4, make: () => this.cell(r.base + BigInt(o), 4, 'int', true, r.marks?.[Number(r.base) + o] ?? '', '') });
    }
    for (const row of this.rowsOf(r.base, 0, items)) el.appendChild(row);
    return el;
  }

  private stackEl(): HTMLElement {
    const el = div('region');
    el.innerHTML = `<div class="rgh"><b>stack</b> <span class="mono">grows downwards · ${this.arch.spName} at call = ${hex(STACK.top)}</span><span>the frames of the running functions sit below that</span></div>`;
    const top = Number(STACK.top - STACK.base);
    // To start with, enough for a small frame; `reveal` adds what the program goes on to use.
    this.stackLo = top - 0x120;
    for (const r of this.stackRows(this.stackLo, top + 0x50)) el.appendChild(r);
    this.stack = el;
    return el;
  }

  /** Rows for the stack from offset `from` up to `to`, both multiples of 16. */
  private stackRows(from: number, to: number): HTMLElement[] {
    const items: { off: number; size: number; make: () => HTMLElement }[] = [];
    const top = Number(STACK.top - STACK.base);
    for (let o = from; o < to; o += 4) {
      const slot = this.arch.stackSlots.find((s) => top + s.off === o);
      const size = slot?.size ?? 4;
      const label = slot?.label ?? (o === top ? `${this.arch.spName} at call` : '');
      const off = o;
      items.push({ off, size, make: () => this.cell(STACK.base + BigInt(off), size, slot ? 'ptr' : 'int', true, label, '') });
      o += size - 4;
    }
    return this.rowsOf(STACK.base, from, items);
  }

  /** Extends the stack view down to `addr`, when that is a stack address below what is shown. It never shrinks again until the next `build`. */
  private reveal(addr: bigint): void {
    if (addr < STACK.base || addr >= STACK.base + BigInt(this.stackLo)) return;
    const lo = Math.floor(Number(addr - STACK.base) / 16) * 16;
    const first = this.stack.querySelector('.mrow');
    for (const r of this.stackRows(lo, this.stackLo)) this.stack.insertBefore(r, first);
    this.stackLo = lo;
    this.placeTags();
  }

  private buildMinimap(): void {
    const row = (kind: 'x' | 'v'): string =>
      `<div class="mmrow"><span>${kind === 'x' ? 'x' : 'v'}</span>${this.arch.allRegs[kind]
        .map((n) => {
          const name = this.arch.regName(kind, n);
          return `<i data-mm="${kind}${n}" class="${this.ws[kind].includes(n) ? 'ws' : ''}" title="${name}">${name.replace(/^(xmm|x|v)(?=\d)/, '')}</i>`;
        })
        .join('')}</div>`;
    this.els.minimap.innerHTML =
      `<div class="mmh"><b>All registers.</b> This code uses ${this.ws.x.length} general and ${this.ws.v.length} vector registers; only those are shown above. Squares light up when the current instruction uses them.</div>` +
      row('x') +
      row('v');
  }

  /** Makes sure the memory `trace` accesses has cells, so values can fly to and from them. */
  revealAccess(trace: Trace): void {
    if (trace.mem) this.reveal(trace.mem.addr);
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
    const l = labelPointer(v, this.arch.spName);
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
    row.querySelector('.rs')!.innerHTML = t.sub ? (t.ptr ? `<span class="pl">${esc(t.sub)}</span>` : esc(t.sub)) : `<span title="role">${esc(this.arch.abiRole('x', n))}</span>`;
  }

  setFlags(f: Flags): void {
    const host = this.hosts.get('flags');
    host?.querySelectorAll('b').forEach((b) => b.classList.toggle('one', f[b.dataset.f as keyof Flags] === 1));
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
    this.reveal(this.arch.spReg === 31 ? m.sp : m.X[this.arch.spReg]);
    for (const n of this.ws.x) this.setReg(n, m);
    for (const n of this.ws.v) {
      this.bytes[n] = m.V[n].slice();
      if (this.arr[n] !== m.arr[n]) {
        this.arr[n] = m.arr[n];
        this.buildLanes(n, false);
      }
      for (let i = 0; i < laneShape(this.arr[n]).n; i++) {
        const host = this.hosts.get(`l:${n}:${i}`);
        if (host) setHostText(host, laneText(this.bytes[n], this.arr[n], i));
      }
    }
    for (const c of this.cells) setHostText(c.host, this.cellText(c, m));
    this.setFlags(m.flags);
    setHostText(this.hosts.get('pc')!, hex(BigInt(m.pc)));
    this.updateTags(m);
  }

  updateTags(m: Machine): void {
    this.tagged.clear();
    for (const n of this.ws.x) {
      const raw = n === 31 ? m.sp : m.X[n];
      const c = this.cells.find((x) => x.addr === raw);
      if (c) this.tagged.set(this.arch.regName('x', n), c);
    }
    this.placeTags();
  }

  private placeTags(): void {
    const tagsEl = this.els.tags;
    const base = this.els.memin.getBoundingClientRect();
    const perCell = new Map<Cell, number>();
    for (const [name, c] of this.tagged) {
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
    for (const [name, t] of this.tags) if (!this.tagged.has(name)) t.classList.add('hide');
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
      const mm = this.els.minimap.querySelector<HTMLElement>(`[data-mm="${key}"]`);
      if (mm) {
        mm.classList.add('act');
        mm.style.setProperty('--c', c);
      }
    };
    trace.operands.forEach(mark);
    if (trace.mem) {
      this.revealAccess(trace);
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
