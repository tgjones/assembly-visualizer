import { Machine, RETURN_SENTINEL } from './machine';

export const STACK = { base: 0xe000n, size: 0x1050, top: 0xf000n, callerFrame: 0xf040n };

const hex = (v: bigint): string => '0x' + v.toString(16);

/** A machine with an empty stack; the ISA's `prepare` then sets the registers and points it at the program. */
export function newMachine(): Machine {
  const m = new Machine();
  m.addRegion({ name: 'stack', base: STACK.base, bytes: new Uint8Array(STACK.size) });
  return m;
}

/** The regions that hold the program's own data: every region but the stack. */
export const dataRegions = (m: Machine): Machine['regions'] => m.regions.filter((r) => r.name !== 'stack');

/** Names what a pointer points at when it is the return address or on the stack, else null. */
export function labelPointer(v: bigint, spName = 'sp'): string | null {
  if (v === RETURN_SENTINEL) return 'return address (in caller)';
  if (v === STACK.callerFrame) return "caller's frame";
  if (v >= STACK.base && v <= STACK.base + BigInt(STACK.size)) {
    if (v === STACK.top) return '→ top of stack at call';
    return `→ stack (call ${spName} ${v < STACK.top ? '−' : '+'} ${hex(v < STACK.top ? STACK.top - v : v - STACK.top)})`;
  }
  return null;
}

export interface MemFault {
  insText: string;
  addr: bigint;
  size: number;
  write: boolean;
  readonlyIn?: string;
  base?: { name: string; value: bigint; offset: bigint };
}

/** Phrases an access that failed. */
export function explainFault(f: MemFault): string {
  const via = f.base ? `${f.base.name} ${f.base.offset < 0n ? '−' : '+'} ${hex(f.base.offset < 0n ? -f.base.offset : f.base.offset)}` : hex(f.addr);
  const s = `\`${f.insText}\` tried to ${f.write ? 'write' : 'read'} ${f.size} bytes at ${via} (${hex(f.addr)}), which ${f.readonlyIn ? `is in "${f.readonlyIn}", which is read-only` : 'is not inside any memory the program has'}.`;
  return f.base && f.base.value === 0n ? `${s} The base register is 0 (a null pointer).` : s;
}
