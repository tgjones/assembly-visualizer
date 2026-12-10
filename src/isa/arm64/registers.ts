/** ABI role of a register (AAPCS64 as used on Apple platforms). */
export function abiRole(kind: 'x' | 'v', n: number): string {
  if (kind === 'v') return n <= 7 ? `arg ${n} / result` : n <= 15 ? 'callee-saved (low 64 bits)' : n <= 23 ? 'scratch' : 'scratch';
  if (n === 31) return 'stack pointer';
  if (n === 0) return 'arg 0 / result';
  if (n <= 7) return `arg ${n}`;
  if (n === 8) return 'indirect result';
  if (n <= 15) return 'scratch';
  if (n <= 18) return 'platform';
  if (n <= 28) return 'callee-saved';
  return n === 29 ? 'frame pointer' : 'link (return addr)';
}
