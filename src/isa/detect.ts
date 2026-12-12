import { arm64 } from './arm64';
import type { Isa } from './types';
import { x64 } from './x64';

const X64 = /\b(?:[re](?:ax|bx|cx|dx|si|di|sp|bp)|xmm\d+|(?:dword|qword|xmmword)\s+ptr)\b/i;
const ARM64 = /\b(?:[xw](?:[12]?\d|30)|[xw]zr|[qv]\d+)\b/i;

/** Which instruction set pasted assembly is written in, judged by the registers its instructions name. ARM64 when unsure. */
export function detectIsa(src: string): Isa {
  const code = src
    .split('\n')
    .map((l) => l.replace(/(;|\/\/|# ).*$/, '').trim())
    // Labels and directives name functions and symbols, which may look like registers.
    .filter((l) => l && !l.endsWith(':') && !l.startsWith('.'))
    .join('\n');
  return X64.test(code) && !ARM64.test(code) ? x64 : arm64;
}
