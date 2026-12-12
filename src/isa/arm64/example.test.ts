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
    expect(program.data?.bytes.length).toBe(112);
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
