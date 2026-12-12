import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Machine } from '../../core/machine';
import { explainFault, newMachine } from '../../core/start';
import type { Trace } from '../../core/types';
import { detectIsa } from '../detect';
import { x64 } from './index';
import { parseProgram } from './parser';

function start(src: string): { m: Machine; run: () => Trace[]; program: unknown } {
  const r = parseProgram(src);
  expect(r.errors).toEqual([]);
  const m = newMachine();
  x64.prepare(m, r.program);
  const run = (): Trace[] => {
    const out: Trace[] = [];
    while (!m.halted && out.length < 10000) out.push(x64.step(m, r.program));
    return out;
  };
  return { m, run, program: r.program };
}

const errorsOf = (src: string): string => parseProgram(src).errors.map((e) => e.message).join('; ');

const SUM_ARRAY = readFileSync(new URL('../../../examples/sum-array-x64/sum-array-x64.s', import.meta.url), 'utf8');

describe('examples/sum-array-x64 (Godbolt output)', () => {
  it('starts at main and returns 684', () => {
    const { m, run } = start(SUM_ARRAY);
    run();
    expect(m.halted).toEqual({ ok: true, msg: 'Function returned rax = 684' });
  });
});

describe.each(['copy-add-x64', 'copy-add-vectorizable-x64'])('examples/%s (Godbolt output)', (name) => {
  it('starts at main and returns the last item plus one', () => {
    const { m, run } = start(readFileSync(new URL(`../../../examples/${name}/${name}.s`, import.meta.url), 'utf8'));
    run();
    expect(m.halted).toEqual({ ok: true, msg: 'Function returned rax = 14' });
  });
});

describe('x64 parser', () => {
  it('reads every part of an address', () => {
    const r = parseProgram('add eax, DWORD PTR [rdi + 4*rdx - 8]');
    expect(r.errors).toEqual([]);
    expect(r.program.ins[0].ops[1]).toMatchObject({ k: 'mem', size: 4, base: { n: 7 }, index: { n: 2 }, scale: 4, disp: -8n });
  });
  it('takes # as a comment', () => {
    expect(parseProgram('main:   # @main\n  ret  # done').lines[0].comment).toBe('done');
  });
  it.each([
    ['vpaddd ymm0, ymm1, ymm2', 'wider than 128 bits'],
    ['mov ax, 1', '16-bit and high-byte'],
    ['mov ah, 1', '16-bit and high-byte'],
    ['mov al, byte ptr [rdi]', '8-bit and 16-bit'],
    ['mov [rdi], al', '8-bit and 16-bit'],
    ['shl al, 1', '32-bit or 64-bit register'],
    ['sete eax', 'needs an 8-bit register'],
    ['mov al, 256', 'does not fit'],
    ['movl %edi, %eax', 'AT&T'],
    ['imul eax, ecx', '"imul" is not supported yet'],
    ['constructor eax', 'not supported yet'],
    ['jne nowhere', 'Unknown label'],
    ['add eax, rcx', 'same size'],
    ['add rax, 4294967295', 'does not fit'],
  ])('rejects %s', (src, message) => {
    expect(errorsOf(src)).toContain(message);
  });
});

describe('x64 faults', () => {
  it('explains a null pointer', () => {
    const { m, program } = start('mov eax, dword ptr [rdi]');
    try {
      x64.step(m, program);
      expect.unreachable();
    } catch (e) {
      expect(explainFault(x64.describeFault(e, m)!)).toContain('rdi + 0x0 (0x0)');
    }
  });
  it('stops an aligned move at an address that is not a multiple of 16', () => {
    const { m, program } = start('movaps xmm0, xmmword ptr [rsp]');
    expect(() => x64.step(m, program)).toThrow('multiple of 16');
  });
});

describe('detectIsa', () => {
  const example = (name: string): string => readFileSync(new URL(`../../../examples/${name}/${name}.s`, import.meta.url), 'utf8');
  it.each(['sum-array', 'sum-array-gcc', 'copy-add', 'copy-add-vectorizable'])('%s is ARM64', (name) => {
    expect(detectIsa(example(name)).id).toBe('arm64');
  });
  it('knows x64 by its registers', () => {
    expect(detectIsa(SUM_ARRAY).id).toBe('x64');
    expect(detectIsa(example('copy-add-x64')).id).toBe('x64');
    expect(detectIsa(example('copy-add-vectorizable-x64')).id).toBe('x64');
    expect(detectIsa('main:\n xor eax, eax\n ret').id).toBe('x64');
  });
  it('ignores names that only look like registers', () => {
    expect(detectIsa('rax:\n ret // eax').id).toBe('arm64');
  });
});
