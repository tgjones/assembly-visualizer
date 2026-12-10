import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arm64 } from './index';
import { arrayBlock, load, machine, run } from './testutil';

const ASM = readFileSync(new URL('../../../assembly.txt', import.meta.url), 'utf8');

describe('parser', () => {
  it('parses the whole of assembly.txt', () => {
    const r = arm64.parse(ASM);
    expect(r.errors).toEqual([]);
    expect(r.lines.length).toBe(ASM.trim().split('\n').length);
    expect(r.lines[2]).toMatchObject({ pc: 8, mnemonic: 'cbz', target: 0x11c, conditional: true });
  });
  it('accepts standard syntax with labels and // comments', () => {
    const { program } = load(`
      // sum of the first 4 words
      start: ldr q0, [x0]
      addv s1, v0.4s   // horizontal
      fmov w0, s1
      ret
    `);
    const m = machine({ x: { 0: 0x1000n }, regions: [arrayBlock([1, 2, 3, 4])] });
    // read from +0 gives header zeros; use offset 0x20 instead
    m.X[0] = 0x1020n;
    run(m, program);
    expect(m.X[0]).toBe(10n);
  });
  it('accepts both vector syntaxes', () => {
    for (const src of ['movi.2d v0, #0000000000000000\nmov.s v0[1], w1\nadd.4s v2, v0, v0', 'movi v0.2d, #0\nmov v0.s[1], w1\nadd v2.4s, v0.4s, v0.4s']) {
      const { program } = load(src);
      const m = machine();
      m.X[1] = 7n;
      m.pc = 0;
      for (let i = 0; i < 3; i++) arm64.step(m, program);
      expect(m.getLane(2, 1, 32)).toBe(14n);
    }
  });
  it('reports errors with line numbers', () => {
    const r = arm64.parse('mov x0, #1\nfoo x1, x2\nb nowhere');
    expect(r.errors.map((e) => [e.line, e.message])).toEqual([
      [1, '"foo" is not supported yet'],
      [2, 'Unknown label "nowhere"'],
    ]);
  });
  it('rejects branches to addresses outside the program', () => {
    const r = arm64.parse('0: b 0x100');
    expect(r.errors[0].message).toMatch(/no instruction at 0x100/);
  });
});

describe('semantics', () => {
  it('w writes clear the upper half; flags from cmp', () => {
    const { program } = load('mov x0, #-1\nmov w0, #5\ncmp x0, #5\nb.eq 0xc\nmov x1, #9\nret');
    const m = machine();
    for (let i = 0; i < 3; i++) arm64.step(m, program);
    expect(m.X[0]).toBe(5n);
    expect(m.flags).toEqual({ n: 0, z: 1, c: 1, v: 0 });
    const t = arm64.step(m, program);
    expect(t.nextPc).toBe(0xc);
    expect(t.flagsIn).toBe(true);
  });
  it('traces carry formulas and effects for a shifted add', () => {
    const { program } = load('add x11, x0, x12, lsl #2');
    const m = machine({ x: { 0: 0x1000n, 12: 3n } });
    const t = arm64.step(m, program);
    expect(m.X[11]).toBe(0x100cn);
    expect(t.phases[0][0]).toMatchObject({ t: 'formula', template: '{a} + ({b} << 2) = {r}' });
    expect(t.operands.map((o) => o.role)).toEqual(['dst', 'src1', 'src2', 'src2']);
  });
  it('ldp/stp prologue and epilogue round-trip', () => {
    const { program } = load('stp x29, x30, [sp, #-0x10]!\nmov x29, sp\nldp x29, x30, [sp], #0x10\nret');
    const m = machine();
    const traces = run(m, program);
    expect(m.sp).toBe(0xf000n);
    expect(m.X[29]).toBe(0xf040n);
    expect(traces.at(-1)!.end).toMatchObject({ ok: true });
  });
  it('stops at bl with the comment', () => {
    const { program } = load('0: bl 0x100 ; throws NullReferenceException');
    const m = machine();
    const t = arm64.step(m, program);
    expect(t.end).toMatchObject({ ok: false });
    expect(t.end!.msg).toContain('NullReferenceException');
  });
  it('raises a readable error outside memory', () => {
    const { program } = load('ldr x1, [x0, #0x18]');
    const m = machine({ x: { 0: 0x1000n }, regions: [{ name: 'arr', base: 0x1000n, bytes: new Uint8Array(16) }] });
    expect(() => arm64.step(m, program)).toThrow(/outside the memory/);
  });
});

describe('assembly.txt end to end', () => {
  const { program } = load(ASM);
  const patterns: Record<string, (i: number) => number> = { seq: (i) => i + 1, neg: (i) => (i % 2 ? -(i * 3) : i * 7 - 20), big: (i) => 2147483000 + i };
  for (let n = 0; n <= 40; n++) {
    for (const [name, f] of Object.entries(patterns)) {
      it(`sums ${n} values (${name})`, () => {
        const vals = Array.from({ length: n }, (_, i) => f(i));
        const m = machine({ x: { 0: 0x1000n }, regions: [arrayBlock(vals)] });
        run(m, program);
        const expected = BigInt.asUintN(32, BigInt(vals.reduce((a, b) => a + b, 0)));
        expect(m.halted).toMatchObject({ ok: true });
        expect(m.X[0]).toBe(expected);
      });
    }
  }
  it('stops at bl for a null pointer', () => {
    const m = machine({ x: { 0: 0n } });
    run(m, program);
    expect(m.halted).toMatchObject({ ok: false });
    expect(m.halted!.msg).toContain('NullReferenceException');
  });
});

describe('accesses scan', () => {
  it('finds the header and data accesses on x0', () => {
    const { program } = load(ASM);
    const a = arm64.accesses(program);
    expect(a.find((x) => x.text.startsWith('ldr x11'))).toMatchObject({ reg: 'x0', offset: 0x18n, size: 8 });
    expect(a.find((x) => x.derived && x.offset === 0x50n)).toBeTruthy();
  });
});
