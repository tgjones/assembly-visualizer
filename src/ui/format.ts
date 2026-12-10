import type { Val } from '../core/types';

export const hex = (v: bigint): string => (v < 0n ? '-0x' + (-v).toString(16) : '0x' + v.toString(16));

export function fmtVal(v: Val): string {
  if (v.text !== undefined) return v.text;
  if (v.kind === 'ptr') return hex(v.raw);
  if (v.kind === 'flags' || v.kind === 'text') return v.text ?? '';
  return BigInt.asIntN(v.bits, v.raw).toString();
}

/** Main text and secondary text (hex for big numbers) of a 64-bit register value. */
export function regTexts(raw: bigint, isPtr: boolean, label: string | null): { main: string; sub: string; ptr: boolean } {
  if (isPtr) return { main: hex(raw), sub: label ?? '', ptr: true };
  const s = BigInt.asIntN(64, raw);
  return { main: s.toString(), sub: s < 0n || s > 9n ? '0x' + raw.toString(16) : '', ptr: false };
}
