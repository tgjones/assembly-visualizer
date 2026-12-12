import { describe, expect, it } from 'vitest';
import { explainFault, newMachine } from '../core/start';
import { scanSource } from './asm';
import { arm64 } from './arm64';
import type { Isa } from './types';
import { x64 } from './x64';

/** Runs a program to its end; returns the machine, or what the fault says. */
function run(isa: Isa, src: string) {
  const { program, errors } = isa.parse(src);
  expect(errors).toEqual([]);
  const m = newMachine();
  isa.prepare(m, program);
  for (let i = 0; i < 100 && !m.halted; i++) {
    try {
      isa.step(m, program);
    } catch (e) {
      return { m, fault: explainFault(isa.describeFault(e, m)!) };
    }
  }
  return { m, fault: null };
}

describe('data sections', () => {
  const blockOf = (directive: string) => scanSource(`${directive}\nv:\n  .long 1`, [';']).data[0].name;
  it.each(['', '.data', '.bss', '.section .bss', '.section .data.x,"aw",@progbits', '.section mine,"aw"'])('%j is writable', (d) => {
    expect(blockOf(d)).toBe('data');
  });
  it.each(['.text', '.section .rodata', '.section .rodata.cst16,"aM",@progbits,16', '.section .data.rel.ro,"aw"', '.section mine,"a"'])('%j is read-only', (d) => {
    expect(blockOf(d)).toBe('rodata');
  });

  it('keeps each kind of data together, with labels, anchors and label values in the right block', () => {
    const { data, labels, errors } = scanSource(
      ['.data', 'a:', '.long 1', '.section .rodata', 'c:', '.long 2', '.bss', '.set anchor,. + 0', 'b:', '.zero 4', '.data', 'p:', '.quad c', '.local n', '.comm n,8,8', '.text', 'k:', '.quad b'].join('\n'),
      [';'],
    );
    expect(errors).toEqual([]);
    const at = (name: string): number => labels.get(name)!.addr;
    expect([at('c'), at('k')]).toEqual([0x10000, 0x10004]);
    expect([at('a'), at('anchor'), at('b'), at('p'), at('n')]).toEqual([0x11000, 0x11004, 0x11004, 0x11008, 0x11010]);
    expect(data.map((d) => [d.name, d.base, d.readonly])).toEqual([['rodata', 0x10000n, true], ['data', 0x11000n, false]]);
    expect(data[0].bytes[4]).toBe(0x04);
    expect([...data[1].bytes.slice(8, 11)]).toEqual([0, 0, 1]);
  });

  const X64 = (section: string) => `
main:
  inc dword ptr [rip + count]
  mov eax, dword ptr [rip + count]
  ret
${section}
count:
  .long 41`;
  const ARM64 = (section: string) => `
main:
  adrp x8, count
  ldr w0, [x8, :lo12:count]
  add w0, w0, #1
  str w0, [x8, :lo12:count]
  ret
${section}
count:
  .long 41`;

  it.each([
    ['x64', x64, X64],
    ['arm64', arm64, ARM64],
  ] as const)('%s writes a global variable, but not a constant', (_, isa, src) => {
    const ok = run(isa, src('.data'));
    expect(ok.fault).toBeNull();
    expect(ok.m.X[0]).toBe(42n);
    expect(run(isa, src('.section .rodata')).fault).toContain('is in "rodata", which is read-only');
  });

  it('reaches into a global array at a constant offset (arm64)', () => {
    const { m, fault } = run(arm64, 'main:\n  adrp x8, a+4\n  mov w9, #5\n  str w9, [x8, :lo12:a+4]\n  ldr w0, [x8, :lo12:a+4]\n  ret\n  .bss\na:\n  .zero 8');
    expect(fault).toBeNull();
    expect(m.X[0]).toBe(5n);
  });

  it('writes a variable reserved by .comm', () => {
    const { m, fault } = run(x64, 'main:\n  add dword ptr [rip + n], 7\n  mov eax, dword ptr [rip + n]\n  ret\n  .local n\n  .comm n,4,4');
    expect(fault).toBeNull();
    expect(m.X[0]).toBe(7n);
  });
});
