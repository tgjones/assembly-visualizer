import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arm64 } from './index';
import { fromSource, listBlock, load, machine, run } from './testutil';

const SUM_ARRAY = readFileSync(new URL('../../../examples/sum-array/sum-array.s', import.meta.url), 'utf8');

describe('parser', () => {
  it('accepts labels, // and ; comments, blank lines and directives', () => {
    const { program } = load(`
      .text
      .globl start
      // sum of the first 4 words
      start: ldr q0, [x0]
      .p2align 2
      addv s1, v0.4s   // horizontal

      fmov w0, s1      ; to a general register
      .size start, .-start
      ret
    `);
    const m = machine({ x: { 0: 0x1000n }, regions: [listBlock([1, 2, 3, 4])] });
    m.X[0] = 0x1004n;
    run(m, program);
    expect(m.X[0]).toBe(10n);
  });
  it('takes any text before the colon as a label, C++ names included', () => {
    const { program } = load('std::foo<int, char>(Bar*):\n  bl Other(int, char)\n  ret\nOther(int, char):\n  ret\n.LBB0_1:\n.LBB0_2:\n  b .LBB0_1');
    expect(program.labels.get('std::foo<int, char>(Bar*)')).toEqual({ kind: 'code', addr: 0 });
    expect(program.labels.get('Other(int, char)')).toEqual({ kind: 'code', addr: 8 });
    expect(program.labels.get('.LBB0_1')!.addr).toBe(program.labels.get('.LBB0_2')!.addr);
    const call = program.ins[0].ops[0];
    expect(call).toMatchObject({ k: 'target', name: 'Other(int, char)', pc: 8 });
  });
  it('starts at main, else at the first instruction', () => {
    expect(load('nop_first:\n mov x0, #1\nmain:\n mov x0, #2\n ret').program.entry).toBe(4);
    expect(load('mov x0, #1\n ret').program.entry).toBe(0);
  });
  it('accepts the vector syntax of the compilers', () => {
    const { program } = load('movi v0.2d, #0000000000000000\nmov v0.s[1], w1\nadd v2.4s, v0.4s, v0.4s');
    const m = machine();
    m.X[1] = 7n;
    m.pc = 0;
    for (let i = 0; i < 3; i++) arm64.step(m, program);
    expect(m.getLane(2, 1, 32)).toBe(14n);
  });
  it('rejects the Apple suffix form', () => {
    expect(arm64.parse('add.4s v0, v1, v2').errors[0].message).toMatch(/not supported yet/);
  });
  it('reports errors with line numbers', () => {
    const r = arm64.parse('mov x0, #1\nfoo x1, x2\nb nowhere');
    expect(r.errors.map((e) => [e.line, e.message])).toEqual([
      [1, '"foo" is not supported yet'],
      [2, 'Unknown label "nowhere"'],
    ]);
  });
  it('explains the old address-prefixed format', () => {
    const r = arm64.parse('1c: ldr x0, [x1]');
    expect(r.errors[0].message).toMatch(/address/);
  });
  it('rejects a branch to a data label or past the last instruction', () => {
    expect(arm64.parse('b d\nd:\n .word 1').errors[0].message).toMatch(/labels data/);
    expect(arm64.parse('b end\nret\nend:').errors[0].message).toMatch(/end of the code/);
  });
  it('rejects GOT relocations with a clear message', () => {
    expect(arm64.parse('adrp x0, :got:sym').errors[0].message).toMatch(/not simulated/);
    expect(arm64.parse('.word 1\nsym:\nldr x0, [x1, :got_lo12:sym]').errors[0].message).toMatch(/not simulated/);
  });
});

describe('data directives', () => {
  const src = `
    .p2align 4
  pool:
    .word 1
    .word 0xffffffff
    .xword 5
    .hword 7
    .byte 1, 2
  msg:
    .asciz "hi\\n"
    .p2align 3
  flt:
    .float 1.5
    .zero 4
  main:
    adrp x8, pool
    add x9, x8, :lo12:msg
    ldr x0, [x8, :lo12:pool]
    ret
  `;
  it('lays data out in one region with real label addresses', () => {
    const { program } = load(src);
    expect(program.data[0].base).toBe(0x10000n);
    expect(program.labels.get('pool')).toEqual({ kind: 'data', addr: 0x10000 });
    expect(program.labels.get('msg')).toEqual({ kind: 'data', addr: 0x10000 + 4 + 4 + 8 + 2 + 2 });
    expect(program.labels.get('flt')!.addr % 8).toBe(0);
    const b = program.data[0].bytes;
    expect([...b.slice(0, 8)]).toEqual([1, 0, 0, 0, 255, 255, 255, 255]);
    expect([...b.slice(20, 24)]).toEqual([0x68, 0x69, 10, 0]);
    expect(b.length % 16).toBe(0);
  });
  it('adrp gives the page, :lo12: the offset in it', () => {
    const { program, machine: m } = fromSource(src);
    const msg = BigInt(program.labels.get('msg')!.addr);
    arm64.step(m, program);
    expect(m.X[8]).toBe(0x10000n);
    arm64.step(m, program);
    expect(m.X[9]).toBe(msg);
    arm64.step(m, program);
    expect(m.X[0]).toBe(0xffffffff00000001n);
  });
  it('data is read-only', () => {
    const { program, machine: m } = fromSource('.section .rodata\n.word 1\nd:\n .word 2\nmain:\n adrp x8, d\n str x0, [x8]');
    arm64.step(m, program);
    expect(() => arm64.step(m, program)).toThrow(/read-only/);
  });
  it('adr gives the exact address', () => {
    const { program, machine: m } = fromSource('.word 1\nd:\n .word 2\nmain:\n adr x8, d');
    arm64.step(m, program);
    expect(m.X[8]).toBe(0x10004n);
  });
});

describe('semantics', () => {
  it('w writes clear the upper half; flags from cmp', () => {
    const { program } = load('mov x0, #-1\nmov w0, #5\ncmp x0, #5\nb.eq done\nmov x1, #9\ndone: ret');
    const m = machine();
    for (let i = 0; i < 3; i++) arm64.step(m, program);
    expect(m.X[0]).toBe(5n);
    expect(m.flags).toEqual({ n: 0, z: 1, c: 1, v: 0 });
    const t = arm64.step(m, program);
    expect(t.nextPc).toBe(0x14);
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
  it('a whole-register overwrite changes the vector layout without reinterpreting the old bytes', () => {
    const { program } = load('movi v2.2d, #0\nadd v2.4s, v2.4s, v2.4s\nret');
    const m = machine();
    const [movi, add] = run(m, program);
    const relayout = (t: typeof movi) => t.phases.flat().find((e) => e.t === 'relayout');
    expect(relayout(movi)).toMatchObject({ v: 2, arr: '2d', blank: true });
    // v2 is also a source of the add, so its old bytes are real data in the new layout.
    expect(relayout(add)).toMatchObject({ v: 2, arr: '4s' });
    expect(relayout(add)).not.toHaveProperty('blank');
  });
  it('ldp/stp prologue and epilogue round-trip', () => {
    const { program } = load('stp x29, x30, [sp, #-0x10]!\nmov x29, sp\nldp x29, x30, [sp], #0x10\nret');
    const m = machine();
    const traces = run(m, program);
    expect(m.sp).toBe(0xf000n);
    expect(m.X[29]).toBe(0xf040n);
    expect(traces.at(-1)!.end).toMatchObject({ ok: true });
  });
  it('str writes and ldr reads back, with a post-indexed pointer', () => {
    const { program } = load('mov x1, #0x1000\nmov x2, #77\nstr x2, [x1, #8]\nstr w2, [x1], #4\nldr x3, [x1, #4]\nstr q0, [x1, #16]');
    const m = machine({ regions: [{ name: 'buf', base: 0x1000n, bytes: new Uint8Array(64) }] });
    m.setLane(0, 2, 32, 9n);
    run(m, program, 6);
    expect(m.read(0x1008n, 8)).toBe(77n);
    expect(m.X[1]).toBe(0x1004n);
    expect(m.X[3]).toBe(77n);
    expect(m.read(0x1014n + 8n, 4)).toBe(9n);
  });
  it('addresses memory with a register offset, ldrsw sign-extends, ldur/stur take an unscaled offset', () => {
    const { program } = load('mov x1, #0x1000\nmov x2, #3\nmov w3, #-5\nstr w3, [x1, x2, lsl #2]\nldrsw x4, [x1, x2, lsl #2]\nmov w5, #-1\nmov x8, #0x1010\nstur w3, [x1, #1]\nldur w6, [x1, #1]\nldr w7, [x8, w5, sxtw #2]');
    const m = machine({ regions: [{ name: 'buf', base: 0x1000n, bytes: new Uint8Array(64) }] });
    run(m, program, 10);
    expect(m.read(0x100cn, 4)).toBe(0xfffffffbn);
    expect(m.X[4]).toBe(0xfffffffffffffffbn);
    expect(m.X[6]).toBe(0xfffffffbn);
    expect(m.X[7]).toBe(0xfffffffbn);
  });
  it('rejects a w register offset without an extend', () => {
    expect(arm64.parse('ldr x0, [x1, w2]').errors[0].message).toMatch(/uxtw or sxtw/);
  });
  it('cmn, ccmp, lsl and movi .4s', () => {
    const { program } = load('mov x1, #128\ncmn x1, #32\nmov w2, #27\nccmp w2, #8, #0, ls\nlsl x3, x2, #2\nmovi v0.4s, #1');
    const m = machine();
    run(m, program, 6);
    expect(m.flags).toEqual({ n: 0, z: 0, c: 1, v: 0 }); // ls held (C = 0), so 27 - 8 was compared
    expect(m.X[3]).toBe(108n);
    expect([0, 1, 2, 3].map((i) => m.getLane(0, i, 32))).toEqual([1n, 1n, 1n, 1n]);
  });
  it('ccmp uses its constant when the condition is false', () => {
    const { program } = load('mov w2, #27\ncmp w2, #1\nccmp w2, #8, #4, lt');
    const m = machine();
    run(m, program, 3);
    expect(m.flags).toEqual({ n: 0, z: 1, c: 0, v: 0 });
  });
  it('bl calls and ret returns to the instruction after it', () => {
    const { program, machine: m } = fromSource('inc:\n add x0, x0, #1\n ret\nmain:\n mov x19, x30\n mov x0, #1\n bl inc\n bl inc\n mov x30, x19\n ret');
    const traces = run(m, program);
    expect(m.X[0]).toBe(3n);
    expect(traces.map((t) => t.mnemonic)).toEqual(['mov', 'mov', 'bl', 'add', 'ret', 'bl', 'add', 'ret', 'mov', 'ret']);
    expect(m.halted).toMatchObject({ ok: true });
  });
  it('stops at a call to a function that is not in the code', () => {
    const { program, machine: m } = fromSource('main:\n bl printf\n ret');
    const t = arm64.step(m, program);
    expect(t.end).toMatchObject({ ok: false });
    expect(t.end!.msg).toBe('Stopped: call to printf is not simulated');
  });
  it('raises a readable error outside memory', () => {
    const { program } = load('ldr x1, [x0, #0x18]');
    const m = machine({ x: { 0: 0x1000n }, regions: [{ name: 'arr', base: 0x1000n, bytes: new Uint8Array(16) }] });
    expect(() => arm64.step(m, program)).toThrow(/outside the memory/);
  });
});

describe('SumArray of examples/sum-array, called directly', () => {
  const { program } = load(SUM_ARRAY);
  const start = program.labels.get('SumArray(ArrayInt*)')!.addr;
  const patterns: Record<string, (i: number) => number> = { seq: (i) => i + 1, neg: (i) => (i % 2 ? -(i * 3) : i * 7 - 20), big: (i) => 2147483000 + i };
  for (let n = 0; n <= 40; n++) {
    for (const [name, f] of Object.entries(patterns)) {
      it(`sums ${n} values (${name})`, () => {
        const vals = Array.from({ length: n }, (_, i) => f(i));
        const m = machine({ x: { 0: 0x1000n }, regions: [listBlock(vals)] });
        m.pc = start;
        run(m, program);
        const expected = BigInt.asUintN(32, BigInt(vals.reduce((a, b) => a + b, 0)));
        expect(m.halted).toMatchObject({ ok: true });
        expect(m.X[0]).toBe(expected);
      });
    }
  }
});
