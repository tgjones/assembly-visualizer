import { describe, expect, it } from 'vitest';
import { arm64 } from '../isa/arm64';
import { ExecError } from '../isa/arm64/common';
import { buildMachine, evaluateSetup } from './eval';
import { explainFault, hintsFor, labelPointer } from './labels';
import { parseSetup, printSetup, setCount } from './lang';
import { readFileSync } from 'node:fs';

export const DEFAULT_SETUP = `x0 = &arr

arr:
  header: bytes[24]
  length: u64 = count(data)
  data:   i32[27] = 1..27
`;

describe('setup language', () => {
  const s = evaluateSetup(DEFAULT_SETUP);
  it('lays out fields in order with natural alignment', () => {
    expect(s.errors).toEqual([]);
    const [b] = s.blocks;
    expect(b.fields.map((f) => [f.name, f.offset, f.size])).toEqual([['header', 0, 24], ['length', 24, 8], ['data', 32, 108]]);
    expect(b.size).toBe(140);
    expect(s.regs[0]).toBe(0x1000n);
  });
  it('evaluates count() and ranges into bytes', () => {
    const m = buildMachine(s);
    expect(m.read(0x1018n, 8)).toBe(27n);
    expect(m.read(0x1020n, 4)).toBe(1n);
    expect(m.read(0x1020n + 26n * 4n, 4)).toBe(27n);
  });
  it('supports pinning, align, random with a seed, fill and lists', () => {
    const t = evaluateSetup('a:\n  x: u8 = 1\n  y: u32 @ +0x10 = 7\n  z: u8[3] align 8 = [1, 2]\nb at 0x4000:\n  r: i8[5] = random(-5, 5, seed 3)\n  f: u16[2] = fill(9)\n');
    expect(t.errors).toEqual([]);
    const [a, b] = t.blocks;
    expect(a.fields.map((f) => f.offset)).toEqual([0, 16, 24]);
    expect([...a.bytes.slice(24, 27)]).toEqual([1, 2, 0]);
    expect(b.base).toBe(0x4000n);
    const t2 = evaluateSetup('b at 0x4000:\n  r: i8[5] = random(-5, 5, seed 3)\n');
    expect([...t2.blocks[0].bytes]).toEqual([...b.bytes.slice(0, 5)]);
  });
  it('reports errors with lines', () => {
    const t = evaluateSetup('x0 = &nope\nq:\n  a: i32[2] = 1..3\n  b: float\n  c: u8 = 300\n');
    expect(t.errors.map((e) => [e.line, e.message])).toEqual([
      [3, 'Unknown type "float". Use u8–u64, i8–i64, ptr or bytes[n]'],
      [2, 'The range 1..3 has 3 values, but "a" has 2 elements'],
      [4, '300 does not fit in u8'],
      [0, 'Unknown block "nope"'],
    ]);
  });
  it('round-trips through the printer and resizes arrays', () => {
    const { ast } = parseSetup(DEFAULT_SETUP);
    setCount(ast, 'arr', 'data', 5);
    const text = printSetup(ast);
    expect(text).toContain('data:   i32[5] = 1..5');
    expect(evaluateSetup(text).errors).toEqual([]);
  });
});

describe('labels, hints and faults', () => {
  const s = evaluateSetup(DEFAULT_SETUP);
  it('labels pointers from field names', () => {
    expect(labelPointer(s, 0x1000n)).toBe('→ start of arr');
    expect(labelPointer(s, 0x1018n)).toBe('→ length');
    expect(labelPointer(s, 0x1020n + 12n * 4n)).toBe('→ data[12]');
    expect(labelPointer(s, 0x1020n + 27n * 4n)).toBe('→ one past the end of data');
    expect(labelPointer(s, 0xf000n)).toBe('→ top of stack at call');
  });
  it('checks code accesses against the layout', () => {
    const asm = readFileSync(new URL('../../assembly.txt', import.meta.url), 'utf8');
    const p = arm64.parse(asm);
    const hints = hintsFor(arm64.accesses(p.program), s);
    const len = hints.find((h) => h.text.startsWith('ldr x11'))!;
    expect(len).toMatchObject({ status: 'ok', offset: 0x18, size: 8 });
    const bad = hintsFor(arm64.accesses(p.program), evaluateSetup('x0 = &arr\narr:\n  header: bytes[16]\n  length: u64\n'));
    expect(bad.find((h) => h.text.startsWith('ldr x11'))!.status).toBe('warn');
  });
  it('explains an out-of-memory access', () => {
    const s2 = evaluateSetup('x0 = &arr\narr:\n  header: bytes[16]\n');
    const p = arm64.parse('ldr x11, [x0, #0x18]');
    const m = buildMachine(s2);
    try {
      arm64.step(m, p.program);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ExecError);
      const f = arm64.describeFault(e, m)!;
      expect(explainFault(s2, f)).toBe('`ldr x11, [x0, #0x18]` tried to read 8 bytes at x0 + 0x18 (0x1018), which is 8 bytes past the end of `arr` (16 bytes long).');
    }
  });
});
