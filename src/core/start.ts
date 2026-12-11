import { Machine, RETURN_SENTINEL } from './machine';

export const STACK = { base: 0xe000n, size: 0x1050, top: 0xf000n, callerFrame: 0xf040n };

const hex = (v: bigint): string => '0x' + v.toString(16);

/** A machine with an empty stack, a caller's frame and a return address; the ISA's `prepare` then points it at the program. */
export function newMachine(): Machine {
  const m = new Machine();
  m.addRegion({ name: 'stack', base: STACK.base, bytes: new Uint8Array(STACK.size) });
  m.sp = STACK.top;
  m.X[29] = STACK.callerFrame;
  m.X[30] = RETURN_SENTINEL;
  return m;
}

/** Names what a pointer points at when it is the return address or on the stack, else null. */
export function labelPointer(v: bigint): string | null {
  if (v === RETURN_SENTINEL) return 'return address (in caller)';
  if (v === STACK.callerFrame) return "caller's frame";
  if (v >= STACK.base && v <= STACK.base + BigInt(STACK.size)) {
    if (v === STACK.top) return '→ top of stack at call';
    return `→ stack (call sp ${v < STACK.top ? '−' : '+'} ${hex(v < STACK.top ? STACK.top - v : v - STACK.top)})`;
  }
  return null;
}

export interface MemFault {
  insText: string;
  addr: bigint;
  size: number;
  write: boolean;
  base?: { name: string; value: bigint; offset: bigint };
}

/** Phrases an access outside every region of memory. */
export function explainFault(f: MemFault): string {
  const via = f.base ? `${f.base.name} ${f.base.offset < 0n ? '−' : '+'} ${hex(f.base.offset < 0n ? -f.base.offset : f.base.offset)}` : hex(f.addr);
  const s = `\`${f.insText}\` tried to ${f.write ? 'write' : 'read'} ${f.size} bytes at ${via} (${hex(f.addr)}), which is not inside any memory the program has.`;
  return f.base && f.base.value === 0n ? `${s} The base register is 0 (a null pointer).` : s;
}
