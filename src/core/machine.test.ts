import { describe, expect, it } from 'vitest';
import { History } from './history';
import { Machine, MemoryError } from './machine';
import type { Trace } from './types';

const mk = (): Machine => {
  const m = new Machine();
  m.addRegion({ name: 'a', base: 0x1000n, bytes: new Uint8Array(32) });
  return m;
};

describe('memory', () => {
  it('is little-endian', () => {
    const m = mk();
    m.write(0x1000n, 4, 0x11223344n);
    expect(m.read(0x1000n, 1)).toBe(0x44n);
    expect(m.read(0x1003n, 1)).toBe(0x11n);
    expect(m.read(0x1000n, 8)).toBe(0x11223344n);
  });
  it('stores negative values as two\'s complement', () => {
    const m = mk();
    m.write(0x1008n, 4, -1n);
    expect(m.read(0x1008n, 4)).toBe(0xffffffffn);
  });
  it('throws a clear error outside a region', () => {
    const m = mk();
    expect(() => m.read(0x1018n, 16)).toThrow(MemoryError);
    expect(() => m.write(0x2000n, 1, 0n)).toThrow(/outside the memory/);
  });
});

describe('lanes', () => {
  it('reads and writes lanes of different widths', () => {
    const m = new Machine();
    m.setLane(3, 1, 32, 0xdeadbeefn);
    expect(m.getLane(3, 1, 32)).toBe(0xdeadbeefn);
    expect(m.getLane(3, 0, 64)).toBe(0xdeadbeef00000000n);
    expect(m.getLane(3, 7, 16)).toBe(0n);
  });
});

describe('history', () => {
  const trace = {} as Trace;
  it('restores earlier states without sharing mutable memory', () => {
    const m = mk();
    const h = new History(m);
    m.write(0x1000n, 4, 1n);
    m.X[0] = 5n;
    h.push(m, trace);
    m.write(0x1000n, 4, 2n);
    h.push(m, trace);
    expect(h.depth).toBe(2);
    const back = h.pop()!;
    expect(back.state.read(0x1000n, 4)).toBe(1n);
    expect(back.state.X[0]).toBe(5n);
    back.state.write(0x1000n, 4, 99n); // must not disturb the snapshots
    const back2 = h.pop()!;
    expect(back2.state.read(0x1000n, 4)).toBe(0n);
    expect(h.pop()).toBeNull();
    expect(h.current().read(0x1000n, 4)).toBe(0n);
  });
});
