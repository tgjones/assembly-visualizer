export const R64 = ['rax', 'rcx', 'rdx', 'rbx', 'rsp', 'rbp', 'rsi', 'rdi', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15'];
export const R32 = ['eax', 'ecx', 'edx', 'ebx', 'esp', 'ebp', 'esi', 'edi', 'r8d', 'r9d', 'r10d', 'r11d', 'r12d', 'r13d', 'r14d', 'r15d'];
export const R16 = ['ax', 'cx', 'dx', 'bx', 'sp', 'bp', 'si', 'di', 'r8w', 'r9w', 'r10w', 'r11w', 'r12w', 'r13w', 'r14w', 'r15w'];
/** The low byte of each register. The high-byte names (ah, ch, dh, bh) are not supported. */
export const R8 = ['al', 'cl', 'dl', 'bl', 'spl', 'bpl', 'sil', 'dil', 'r8b', 'r9b', 'r10b', 'r11b', 'r12b', 'r13b', 'r14b', 'r15b'];
export const RCX = 1;
export const RDX = 2;
export const RSP = 4;
export const RBP = 5;

/** ABI role of a register (System V, as used on Linux and macOS). */
export function abiRole(kind: 'x' | 'v', n: number): string {
  if (kind === 'v') return n === 0 ? 'arg 1 / result' : n <= 7 ? `arg ${n + 1}` : 'scratch';
  const args = ['rdi', 'rsi', 'rdx', 'rcx', 'r8', 'r9'];
  const name = R64[n];
  if (name === 'rax') return 'result';
  if (name === 'rsp') return 'stack pointer';
  if (args.includes(name)) return `arg ${args.indexOf(name) + 1}`;
  return name === 'r10' || name === 'r11' ? 'scratch' : 'callee-saved';
}
