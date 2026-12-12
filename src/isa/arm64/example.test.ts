import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { arm64 } from './index';
import { fromSource, run } from './testutil';

const SUM_ARRAY = readFileSync(new URL('../../../examples/sum-array/sum-array.s', import.meta.url), 'utf8');

describe('examples/sum-array (Godbolt output)', () => {
  it('parses without errors and starts at main', () => {
    const r = arm64.parse(SUM_ARRAY);
    expect(r.errors).toEqual([]);
    const { program } = fromSource(SUM_ARRAY);
    expect(program.labels.get('main')).toMatchObject({ kind: 'code' });
    expect(program.entry).toBe(program.labels.get('main')!.addr);
    expect(program.labels.get('SumArray(ArrayInt*)')!.addr).toBe(0);
    expect(program.data.map((d) => d.bytes.length)).toEqual([112]);
  });
  it('runs from main to the end and returns 684', () => {
    const { program, machine } = fromSource(SUM_ARRAY);
    run(machine, program);
    expect(machine.halted).toMatchObject({ ok: true });
    expect(machine.halted!.msg).toContain('Function returned');
    expect(machine.X[0]).toBe(684n);
  });
});

const COPY_ADD = readFileSync(new URL('../../../examples/copy-add/copy-add.s', import.meta.url), 'utf8');

describe('examples/copy-add (Godbolt output)', () => {
  it('parses without errors and starts at main', () => {
    expect(arm64.parse(COPY_ADD).errors).toEqual([]);
    const { program } = fromSource(COPY_ADD);
    expect(program.entry).toBe(program.labels.get('main')!.addr);
  });
  it('runs from main to the end and returns 14', () => {
    const { program, machine } = fromSource(COPY_ADD);
    run(machine, program);
    expect(machine.halted).toMatchObject({ ok: true });
    expect(machine.X[0]).toBe(14n);
  });
});

const COPY_ADD_VEC = readFileSync(new URL('../../../examples/copy-add-vectorizable/copy-add-vectorizable.s', import.meta.url), 'utf8');

describe('examples/copy-add-vectorizable (Godbolt output)', () => {
  it('parses without errors and starts at main', () => {
    expect(arm64.parse(COPY_ADD_VEC).errors).toEqual([]);
    const { program } = fromSource(COPY_ADD_VEC);
    expect(program.entry).toBe(program.labels.get('main')!.addr);
  });
  it('runs from main to the end and returns 14', () => {
    const { program, machine } = fromSource(COPY_ADD_VEC);
    run(machine, program);
    expect(machine.halted).toMatchObject({ ok: true });
    expect(machine.X[0]).toBe(14n);
  });
});

const SUM_ARRAY_GCC = readFileSync(new URL('../../../examples/sum-array-gcc/sum-array-gcc.s', import.meta.url), 'utf8');

describe('examples/sum-array-gcc (GNU assembler syntax)', () => {
  it('parses without errors and starts at main', () => {
    expect(arm64.parse(SUM_ARRAY_GCC).errors).toEqual([]);
    const { program } = fromSource(SUM_ARRAY_GCC);
    expect(program.entry).toBe(program.labels.get('main')!.addr);
    expect(program.data.map((d) => d.bytes.length)).toEqual([112]);
  });
  it('runs from main to the end and returns 684', () => {
    const { program, machine } = fromSource(SUM_ARRAY_GCC);
    run(machine, program);
    expect(machine.halted).toMatchObject({ ok: true });
    expect(machine.X[0]).toBe(684n);
  });
  it('ignores the debug directives that Godbolt prints without "Filter directives"', () => {
    const src = [
      '        .arch armv8-a', '        .file   "example.cpp"', '        .text', '.Ltext0:', '        .file 0 "/app" "/app/example.cpp"', '        .p2align 5,,15',
      '        .global f(int*)', '        .type   f(int*), %function', 'f(int*):', '.LFB0:', '        .loc 1 9 1 view -0', '        .cfi_startproc',
      '        ldr     w0, [x0]', '        .loc 1 11 24 is_stmt 0 discriminator 2 view .LVU3', '        ret', '        .cfi_endproc', '.LFE0:',
      '        .size   f(int*), .-f(int*)', '        .section        .text.startup,"ax",@progbits', '        .align  2', '        .global main', '        .type   main, %function', 'main:',
      '        .cfi_startproc', '        adrp    x1, .LANCHOR0', '        add     x1, x1, :lo12:.LANCHOR0', '        stp     x29, x30, [sp, -16]!', '        .cfi_def_cfa_offset 16',
      '        mov     x0, x1', '        bl      f(int*)', '        ldp     x29, x30, [sp], 16', '        ret', '        .cfi_endproc', '        .section        .rodata', '        .align  4',
      '        .set    .LANCHOR0,. + 0', '.LC0:', '        .word   7',
    ].join('\n');
    const { program, machine } = fromSource(src);
    run(machine, program);
    expect(machine.X[0]).toBe(7n);
  });
});
