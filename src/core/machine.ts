import type { Flags } from './types';

export const M64 = (1n << 64n) - 1n;
export const M32 = 0xffffffffn;
export const mask = (bits: number): bigint => (1n << BigInt(bits)) - 1n;

export interface Region {
  name: string;
  base: bigint;
  bytes: Uint8Array;
  /** Writes fail (a literal pool, for example). */
  readonly?: boolean;
  /** Names for addresses in the region (labels of a literal pool), shown in the memory panel. */
  marks?: Record<number, string>;
}

export class MemoryError extends Error {
  constructor(
    public addr: bigint,
    public size: number,
    public write: boolean,
    message: string,
    /** The region the access is in, when it failed because that region is read-only. */
    public readonlyIn?: string,
  ) {
    super(message);
  }
}

export function getLE(b: Uint8Array, off: number, size: number): bigint {
  let v = 0n;
  for (let i = size - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[off + i]);
  return v;
}
export function putLE(b: Uint8Array, off: number, size: number, v: bigint): void {
  v = BigInt.asUintN(size * 8, v);
  for (let i = 0; i < size; i++) {
    b[off + i] = Number(v & 0xffn);
    v >>= 8n;
  }
}

/** A sentinel return address: `ret` to it ends the run. */
export const RETURN_SENTINEL = 0xca11e4n;

export class Machine {
  /** x0..x30 */
  X: bigint[] = Array<bigint>(31).fill(0n);
  sp = 0n;
  pc = 0;
  flags: Flags = { n: 0, z: 0, c: 0, v: 0 };
  /** 32 vector registers of 128 bits, little-endian bytes. */
  V: Uint8Array[] = Array.from({ length: 32 }, () => new Uint8Array(16));
  /** Display arrangement of each vector register, e.g. "4s", "2d". */
  arr: string[] = Array<string>(32).fill('4s');
  regions: Region[] = [];
  /** Executed-count per pc. */
  counts: Record<number, number> = {};
  halted: { ok: boolean; msg: string } | null = null;
  /** What last set the flags, so a branch can say what it is asking ("Was 5 < 7?"). */
  flagsFrom: { text: string; kind: 'cmp' | 'result'; a: bigint; b: bigint; r: bigint; bits: number } | null = null;
  /** Regions this machine may mutate in place; all others are shared with snapshots. */
  private owned = new Set<Region>();

  clone(): Machine {
    const m = new Machine();
    m.X = [...this.X];
    m.sp = this.sp;
    m.pc = this.pc;
    m.flags = { ...this.flags };
    m.V = this.V.map((v) => v.slice());
    m.arr = [...this.arr];
    m.regions = [...this.regions];
    m.counts = { ...this.counts };
    m.halted = this.halted;
    m.flagsFrom = this.flagsFrom;
    // Both machines now share the regions: neither may write in place any more.
    this.owned.clear();
    return m;
  }

  /** Adds a region the machine owns outright (used while setting up). */
  addRegion(r: Region): void {
    this.regions.push(r);
    this.owned.add(r);
  }

  regionAt(addr: bigint, size: number, write: boolean): Region {
    for (const r of this.regions) {
      if (addr >= r.base && addr + BigInt(size) <= r.base + BigInt(r.bytes.length)) return r;
    }
    throw new MemoryError(addr, size, write, `${write ? 'write' : 'read'} of ${size} bytes at 0x${addr.toString(16)} is outside the memory you set up`);
  }

  read(addr: bigint, size: number): bigint {
    const r = this.regionAt(addr, size, false);
    return getLE(r.bytes, Number(addr - r.base), size);
  }

  write(addr: bigint, size: number, v: bigint): void {
    let r = this.regionAt(addr, size, true);
    if (r.readonly) throw new MemoryError(addr, size, true, `write of ${size} bytes at 0x${addr.toString(16)} is inside "${r.name}", which is read-only`, r.name);
    if (!this.owned.has(r)) {
      const copy: Region = { ...r, bytes: r.bytes.slice() };
      this.regions[this.regions.indexOf(r)] = copy;
      this.owned.add(copy);
      r = copy;
    }
    putLE(r.bytes, Number(addr - r.base), size, v);
  }

  /** True when `v` is inside (or one past the end of) a region. */
  isPointer(v: bigint): boolean {
    if (v === RETURN_SENTINEL) return true;
    return this.regions.some((r) => v >= r.base && v <= r.base + BigInt(r.bytes.length));
  }

  getLane(v: number, i: number, bits: number): bigint {
    return getLE(this.V[v], (i * bits) / 8, bits / 8);
  }
  setLane(v: number, i: number, bits: number, val: bigint): void {
    putLE(this.V[v], (i * bits) / 8, bits / 8, val);
  }
}
