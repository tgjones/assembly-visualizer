import { describe, expect, it } from 'vitest';
import { arm64 } from '../isa/arm64';
import { ExecError } from '../isa/arm64/common';
import { explainFault, labelPointer, newMachine } from './start';

describe('start', () => {
  it('labels the return address and the stack', () => {
    expect(labelPointer(0xf000n)).toBe('→ top of stack at call');
    expect(labelPointer(0xefe0n)).toBe('→ stack (call sp − 0x20)');
    expect(labelPointer(0x1000n)).toBeNull();
  });
  it('explains an access outside memory', () => {
    const m = newMachine();
    const p = arm64.parse('ldr x11, [x0, #0x18]');
    try {
      arm64.step(m, p.program);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ExecError);
      expect(explainFault(arm64.describeFault(e, m)!)).toBe(
        '`ldr x11, [x0, #0x18]` tried to read 8 bytes at x0 + 0x18 (0x18), which is not inside any memory the program has. The base register is 0 (a null pointer).',
      );
    }
  });
});
