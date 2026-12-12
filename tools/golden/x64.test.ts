import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RETURN_SENTINEL, putLE } from '../../src/core/machine';
import { newMachine } from '../../src/core/start';
import { x64, type Program } from '../../src/isa/x64';
import { AREA, Driver, layout, x64Available, type NativeCase } from './native';
import { DOUBLES, FLOATS, INT_LANES, fillLanes } from './values';

// ---------- registers ----------
const NAMES = ['rax', 'rcx', 'rdx', 'rbx', 'rsp', 'rbp', 'rsi', 'rdi', 'r8', 'r9', 'r10', 'r11', 'r12', 'r13', 'r14', 'r15'];
const [RAX, RCX, RDX, RSP, RSI, RDI] = [0, 1, 2, 4, 6, 7];
/** Where CF, ZF, SF and OF sit in RFLAGS. */
const CF = 0x1;
const ZF = 0x40;
const SF = 0x80;
const OF = 0x800;
const PF = 0x4;
const FLAGS = CF | ZF | SF | OF | PF;
const STATE = 16 * 8 + 16 + 16 * 16;
const RECORD = STATE + 2 * AREA;

interface State {
  x: bigint[];
  flags: number;
  v: Uint8Array[];
  buf: Uint8Array;
  stack: Uint8Array;
}

function encode(s: State): Buffer {
  const b = Buffer.alloc(RECORD);
  s.x.forEach((v, i) => b.writeBigUInt64LE(v, i * 8));
  b.writeBigUInt64LE(BigInt(s.flags | 2), 128); // bit 1 of RFLAGS is always set
  s.v.forEach((v, i) => b.set(v, 144 + 16 * i));
  b.set(s.buf, STATE);
  b.set(s.stack, STATE + AREA);
  return b;
}

function decode(b: Buffer): State {
  return {
    x: Array.from({ length: 16 }, (_, i) => b.readBigUInt64LE(i * 8)),
    flags: Number(b.readBigUInt64LE(128)) & FLAGS,
    v: Array.from({ length: 16 }, (_, i) => new Uint8Array(b.subarray(144 + 16 * i, 160 + 16 * i))),
    buf: new Uint8Array(b.subarray(STATE, STATE + AREA)),
    stack: new Uint8Array(b.subarray(STATE + AREA, STATE + 2 * AREA)),
  };
}

// ---------- the native side ----------
const SYM = process.platform === 'darwin' ? '_' : '';

/** A function that loads the registers from the state, runs the snippet and saves them again. */
function wrapper(i: number, c: NativeCase): string {
  const at = (off: number): string => `[rax + ${off}]`;
  const ctx = (off: number): string => `qword ptr [rip + ${SYM}g_ctx + ${off}]`;
  const L: string[] = ['.intel_syntax noprefix', '.text', '.p2align 4', `.globl ${SYM}snip${i}`, `${SYM}snip${i}:`];
  const saved = ['rbx', 'rbp', 'r12', 'r13', 'r14', 'r15'];
  for (const r of saved) L.push(`push ${r}`);
  L.push(`mov ${ctx(0)}, rdi`, `mov ${ctx(8)}, rsp`, 'mov rax, rdi', `push qword ptr ${at(128)}`, 'popfq');
  for (let k = 0; k < 16; k++) L.push(`movdqu xmm${k}, xmmword ptr ${at(144 + 16 * k)}`);
  for (let r = 1; r < 16; r++) L.push(`mov ${NAMES[r]}, qword ptr ${at(8 * r)}`);
  L.push('mov rax, qword ptr [rax]');
  // The snippet, with labels made unique to this case.
  const labels = [...c.asm.matchAll(/^\s*([A-Za-z_]\w*):/gm)].map((m) => m[1]);
  let body = c.asm;
  for (const l of labels) body = body.replace(new RegExp(`\\b${l}\\b`, 'g'), `c${i}_${l}`);
  L.push(c.call ? `call fn${i}` : body);
  // Save the results. None of these moves changes a flag.
  L.push(`mov ${ctx(8 * 2)}, rax`, `mov rax, ${ctx(0)}`);
  for (let r = 1; r < 16; r++) L.push(`mov qword ptr ${at(8 * r)}, ${NAMES[r]}`);
  L.push(`mov rcx, ${ctx(16)}`, 'mov qword ptr [rax], rcx');
  L.push(`mov rsp, ${ctx(8)}`, 'pushfq', `pop qword ptr ${at(128)}`);
  for (let k = 0; k < 16; k++) L.push(`movdqu xmmword ptr ${at(144 + 16 * k)}, xmm${k}`);
  for (const r of [...saved].reverse()) L.push(`pop ${r}`);
  L.push('ret');
  if (c.call) L.push('.p2align 4', `fn${i}:`, body);
  L.push('.att_syntax');
  return L.join('\n') + '\n';
}

// ---------- deterministic data ----------
function prng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd64 = (r: () => number): bigint => (BigInt(Math.floor(r() * 2 ** 32)) << 32n) | BigInt(Math.floor(r() * 2 ** 32));

function baseState(seed: number): State {
  const r = prng(seed);
  const x = Array.from({ length: 16 }, () => rnd64(r));
  x[RSP] = layout.stack + 0x2000n;
  return {
    x,
    flags: Math.floor(r() * 4096) & FLAGS,
    v: Array.from({ length: 16 }, () => new Uint8Array(16).map(() => Math.floor(r() * 256))),
    buf: new Uint8Array(AREA).map(() => Math.floor(r() * 256)),
    stack: new Uint8Array(AREA).map(() => Math.floor(r() * 256)),
  };
}

// ---------- cases ----------
type Input = (s: State) => void;
interface Case extends NativeCase {
  inputs: Input[];
  /** The flags the processor defines for this case; the others are not compared. */
  flags: number;
}

const EDGE = [0n, 1n, 5n, 0x7fffffffn, 0x80000000n, 0xffffffffn, 0x7fffffffffffffffn, 0x8000000000000000n, 0xffffffffffffffffn, 0x100000000n];
const A = (): bigint => layout.buf + 0x100n;
const pairInputs: Input[] = EDGE.flatMap((a) => EDGE.map((b): Input => (s) => { s.x[RAX] = a; s.x[RCX] = b; }));
const flagInputs: Input[] = Array.from({ length: 32 }, (_, f): Input => (s) => {
  s.flags = (f & 1 ? CF : 0) | (f & 2 ? ZF : 0) | (f & 4 ? SF : 0) | (f & 8 ? OF : 0) | (f & 16 ? PF : 0);
});
const memInputs: Input[] = EDGE.map((a): Input => (s) => { s.x[RDI] = A(); s.x[RSI] = 32n; s.x[RDX] = 3n; s.x[RAX] = a; });
const vecInputs: Input[] = EDGE.flatMap((a) => EDGE.slice(0, 7).map((b): Input => (s) => {
  for (let i = 0; i < 4; i++) {
    putLE(s.v[1], 4 * i, 4, a + BigInt(i) * 0x11111111n);
    putLE(s.v[2], 4 * i, 4, b - BigInt(i));
  }
  s.x[RDI] = A();
  s.x[RSI] = 32n;
  s.x[RAX] = a;
}));

const cases: Case[] = [];
const add = (name: string, asm: string, inputs: Input[], flags = FLAGS, call = false): void => { cases.push({ name, asm, inputs, flags, call }); };

// Integer ALU
for (const op of ['add', 'sub', 'and', 'xor', 'cmp', 'test']) {
  add(`${op} rax, rcx`, `${op} rax, rcx`, pairInputs);
  add(`${op} eax, ecx`, `${op} eax, ecx`, pairInputs);
  for (const imm of ['1', '-1', '8', '2147483640', '-2147483648']) {
    add(`${op} rax, ${imm}`, `${op} rax, ${imm}`, pairInputs);
    add(`${op} eax, ${imm}`, `${op} eax, ${imm}`, pairInputs);
  }
}
add('xor zero idiom', 'xor eax, eax\nxor rcx, rcx', pairInputs);
add('inc', 'inc rax', pairInputs);
add('inc 32', 'inc eax', pairInputs);
for (const op of ['shl', 'shr']) {
  for (const n of [0, 1, 3, 5, 31, 32, 33, 63, 64]) {
    // OF is only defined after a shift by 1 (and a shift by nothing leaves it alone).
    for (const [r, bits] of [['eax', 32], ['rax', 64]] as const) {
      add(`${op} ${r}, ${n}`, `${op} ${r}, ${n}`, pairInputs, n % bits <= 1 ? FLAGS : FLAGS & ~OF);
    }
  }
}
add('mov', 'mov rdx, rax\nmov ebx, ecx\nmov r8, -1\nmov r9d, -1\nmov r10, 1234605616436508552\nmov r11d, 2147483648\nmov r12, -2147483648\nmov r15d, 7', pairInputs);
add('sub rsp', 'sub rsp, 136\nmov rax, rsp\nmov qword ptr [rsp + 16], rax\nadd rsp, 136', [() => undefined]);

// Branches
for (const c of ['e', 'z', 'ne', 'nz', 'b', 'c', 'ae', 'nb', 'be', 'a', 'l', 'ge', 'le', 'g', 's', 'ns', 'o', 'no', 'nae', 'nc', 'na', 'nbe', 'nge', 'nl', 'ng', 'nle']) {
  add(`j${c}`, `mov edx, 0\nj${c} taken\nmov edx, 1\njmp done\ntaken:\nmov edx, 2\ndone:\nmov ebx, 3`, flagInputs);
}
add('counting loop', 'mov edx, 0\nmov ecx, 5\nloop1:\nadd edx, ecx\nsub ecx, 1\njne loop1\nmov ebx, 4', [() => undefined]);

// Memory
const mem = (asm: string): void => add(asm, asm, memInputs);
for (const f of [
  'mov ecx, dword ptr [rdi]', 'mov rcx, qword ptr [rdi + 8]', 'mov ecx, dword ptr [rdi - 4]', 'mov ecx, dword ptr [rdi + 4*rdx + 4]', 'mov rcx, qword ptr [rdi + rsi]',
  'mov dword ptr [rdi], eax', 'mov qword ptr [rdi + rdx*8 - 8], rax', 'mov dword ptr [rdi + 4], -7', 'mov qword ptr [rdi], -7',
  'add eax, dword ptr [rdi + 4*rdx + 4]', 'sub rax, qword ptr [rdi]', 'and eax, dword ptr [rdi + 4]', 'xor rax, qword ptr [rdi + 8]', 'cmp eax, dword ptr [rdi]', 'cmp dword ptr [rdi], 5', 'test dword ptr [rdi], eax',
  'add dword ptr [rdi], eax', 'sub qword ptr [rdi + 8], 3', 'inc dword ptr [rdi]',
]) mem(f);

// SIMD
for (const f of [
  'movdqu xmm0, xmmword ptr [rdi + rsi + 4]', 'movdqu xmm0, xmmword ptr [rdi + rsi + 20]', 'movups xmm3, xmmword ptr [rdi + 1]', 'movaps xmm0, xmmword ptr [rdi + 16]', 'movdqa xmm0, xmmword ptr [rdi]',
  'movdqu xmmword ptr [rdi + 4], xmm1', 'movaps xmmword ptr [rdi + 32], xmm1', 'movdqa xmm3, xmm1', 'paddd xmm1, xmm2', 'paddd xmm1, xmm1', 'paddd xmm1, xmmword ptr [rdi]',
  'pxor xmm0, xmm0', 'pxor xmm1, xmm2', 'pxor xmm1, xmmword ptr [rdi + 16]',
  'movd eax, xmm1', 'movd xmm3, eax', 'movd xmm3, dword ptr [rdi + 4]', 'movd dword ptr [rdi + 4], xmm1',
]) add(f, f, vecInputs);
for (const imm of [0, 27, 68, 85, 177, 228, 238, 255]) {
  add(`pshufd ${imm}`, `pshufd xmm0, xmm1, ${imm}\npshufd xmm2, xmm2, ${imm}`, vecInputs);
}
add('pshufd from memory', 'pshufd xmm0, xmmword ptr [rdi], 238', vecInputs);

// A call: the return address goes on the stack and comes off again.
add('call and ret', 'fn:\ncall double\ncall double\nret\ndouble:\nadd eax, eax\nret', pairInputs, FLAGS, true);

// SumArray, the function of examples/sum-array-x64. Godbolt's names are made valid for the native assembler.
const SUM_ARRAY = readFileSync(new URL('../../examples/sum-array-x64/sum-array-x64.s', import.meta.url), 'utf8');
const sumArray = SUM_ARRAY.slice(0, SUM_ARRAY.indexOf('.LCPI1_0:')).replace('SumArray(ArrayInt*):', 'SumArray:').replace(/\.LBB0_/g, 'LBB0_');
const lengthInputs: Input[] = [0, 1, 2, 3, 4, 5, 7, 8, 9, 15, 16, 17, 20, 27, 31, 32, 33, 40, 100].flatMap((n) => [1, 2].map((pat): Input => (s) => {
  const r = prng(n * 7 + pat);
  s.x[RDI] = layout.buf;
  putLE(s.buf, 0, 4, BigInt(n));
  for (let i = 0; i < n; i++) putLE(s.buf, 4 + 4 * i, 4, pat === 1 ? BigInt(i + 1) : BigInt(Math.floor(r() * 2 ** 32)));
}));
add('SumArray of examples/sum-array-x64', sumArray, lengthInputs, FLAGS, true);

// Instructions of the CopyAdd examples.
for (const op of ['add', 'sub', 'and', 'or', 'xor', 'cmp', 'test']) {
  add(`${op} al, cl`, `${op} al, cl`, pairInputs);
  add(`${op} al, -128`, `${op} al, -128`, pairInputs);
}
for (const f of ['or rax, rcx', 'or eax, ecx', 'or eax, -31', 'dec rax', 'dec eax', 'dec al', 'inc al', 'mov dl, cl\nmov sil, -1\nmov r8b, 200', 'movsxd rdx, eax', 'lea rdx, [rax + 4*rcx - 8]', 'lea edx, [rax + rcx]', 'lea rdx, [rax]']) add(f, f, pairInputs);
for (const c of ['e', 'ne', 'b', 'ae', 'be', 'a', 'l', 'ge', 'le', 'g', 's', 'ns', 'o', 'no']) add(`set${c}`, `set${c} al\nset${c} r9b`, flagInputs);
for (const f of ['movsxd rcx, dword ptr [rdi]', 'dec dword ptr [rdi]']) mem(f);
for (const f of ['psubd xmm1, xmm2', 'psubd xmm1, xmmword ptr [rdi]', 'pcmpeqd xmm0, xmm0', 'pcmpeqd xmm1, xmm2', 'pcmpeqd xmm1, xmmword ptr [rdi]']) add(f, f, vecInputs);

// The functions of the CopyAdd examples, with separate and overlapping arrays (the vectorized one checks for overlap).
for (const [name, fn] of [['copy-add-x64', 'CopyAdd'], ['copy-add-vectorizable-x64', 'CopyAddVectorizable']]) {
  const src = readFileSync(new URL(`../../examples/${name}/${name}.s`, import.meta.url), 'utf8');
  const body = src.slice(0, src.indexOf('.LCPI1_0:')).replace(`${fn}(ArrayInt*, ArrayInt*):`, `${fn}:`).replace(/\.LBB0_/g, 'LBB0_');
  const inputs: Input[] = [0, 1, 3, 4, 7, 8, 9, 12, 16, 27, 33].flatMap((n) => [0x400, 0, 4, 16, 32, -4, -32].map((gap): Input => (s) => {
    const from = layout.buf + 0x200n;
    s.x[RSI] = from;
    s.x[RDI] = from + BigInt(gap);
    putLE(s.buf, 0x200, 4, BigInt(n));
    // A destination that starts inside the source overwrites its length: keep the loop bounded.
    for (let i = 0; i < 64; i++) putLE(s.buf, 0x204 + 4 * i, 4, BigInt(i % 7));
  }));
  add(`${fn} of examples/${name}`, body, inputs, FLAGS, true);
}

// A literal pool read relative to rip.
add(
  'literal pool',
  'fn:\nmovaps xmm0, xmmword ptr [rip + tbl]\nmovdqu xmm1, xmmword ptr [rip + tbl + 16]\nmov eax, dword ptr [rip + tbl + 4]\nret\n.p2align 4\ntbl:\n.long 1\n.long 2\n.long 3\n.long 4\n.long 2147483648\n.long 3735928559\n.long 7\n.long 8\n',
  [() => undefined],
  FLAGS,
  true,
);

// ---------- the wider integer set ----------
const both = (name: string, asm: (a: string, c: string, d: string) => string, inputs: Input[], flags = FLAGS): void => {
  add(`${name} 32`, asm('eax', 'ecx', 'edx'), inputs, flags);
  add(`${name} 64`, asm('rax', 'rcx', 'rdx'), inputs, flags);
};
const usable = (ok: (a: bigint, c: bigint) => boolean): Input[] => EDGE.flatMap((a) => EDGE.filter((c) => ok(a, c)).map((c): Input => (s) => { s.x[RAX] = a; s.x[RCX] = c; }));
const nonZero = usable((_a, c) => (c & 0xffffffffn) !== 0n);

both('adc', (a, c) => `adc ${a}, ${c}`, pairInputs);
both('sbb', (a, c) => `sbb ${a}, ${c}`, pairInputs);
both('adc imm', (a) => `adc ${a}, -1`, pairInputs);
both('neg', (a) => `neg ${a}`, pairInputs);
both('not', (a) => `not ${a}`, pairInputs);
for (const op of ['shl', 'shr', 'sar', 'rol', 'ror']) {
  for (const n of [1, 5, 31, 63]) both(`${op} ${n}`, (a) => `${op} ${a}, ${n}`, pairInputs, n === 1 ? FLAGS : FLAGS & ~OF);
  both(`${op} by one`, (a) => `${op} ${a}`, pairInputs);
  // By cl the count is whatever rcx holds: OF is defined only for a count of 1.
  both(`${op} cl`, (a) => `mov ecx, edx\n${op} ${a}, cl`, pairInputs, FLAGS & ~OF);
}
for (const op of ['add', 'sub', 'adc', 'and', 'or', 'xor', 'cmp', 'test']) {
  add(`${op} ax, cx`, `${op} ax, cx`, pairInputs);
  add(`${op} dl, cl`, `${op} dl, cl`, pairInputs);
}
for (const f of ['inc ax', 'dec dx', 'neg cl', 'not dx', 'mov dx, cx', 'mov r9w, -2', 'movzx edx, cl', 'movzx edx, cx', 'movsx edx, cl', 'movsx edx, cx', 'movsx rdx, cl', 'movsx rdx, cx', 'movzx dx, cl', 'movsxd rdx, ecx', 'cdqe', 'cdq', 'cqo', 'nop', 'movabs rdx, -81985529216486896']) add(f, f, pairInputs);
for (const op of ['shl', 'shr', 'sar']) add(`${op} al, 3`, `${op} al, 3`, pairInputs, FLAGS & ~(OF | CF));
for (const f of ['movzx ecx, byte ptr [rdi + 3]', 'movzx ecx, word ptr [rdi + 2]', 'movsx ecx, byte ptr [rdi + 3]', 'movsx rcx, word ptr [rdi + 2]', 'mov cl, byte ptr [rdi]', 'mov cx, word ptr [rdi + 2]', 'mov byte ptr [rdi + 1], al', 'mov word ptr [rdi + 2], ax', 'mov byte ptr [rdi], -3', 'mov word ptr [rdi], 4660', 'add byte ptr [rdi], al', 'xor byte ptr [rdi + 1], 32', 'cmp byte ptr [rdi], 97', 'cmp byte ptr [rdi], al', 'add word ptr [rdi], 7']) mem(f);

// Multiply and divide. After `imul` only CF and OF are defined; after a division, no flag is.
both('imul two', (a, c) => `imul ${a}, ${c}`, pairInputs, CF | OF);
both('imul three', (_a, c, d) => `imul ${d}, ${c}, -7`, pairInputs, CF | OF);
both('imul large constant', (a, _c, d) => `imul ${d}, ${a}, 1000003`, pairInputs, CF | OF);
add('imul 16', 'imul ax, cx', pairInputs, CF | OF);
both('imul one', (_a, c) => `imul ${c}`, pairInputs, CF | OF);
both('mul', (_a, c) => `mul ${c}`, pairInputs, CF | OF);
add('div 32', 'xor edx, edx\ndiv ecx', nonZero, 0);
add('div 64', 'xor edx, edx\ndiv rcx', usable((_a, c) => c !== 0n), 0);
add('idiv 32', 'cdq\nidiv ecx', usable((a, c) => (c & 0xffffffffn) !== 0n && !((a & 0xffffffffn) === 0x80000000n && (c & 0xffffffffn) === 0xffffffffn)), 0);
add('idiv 64', 'cqo\nidiv rcx', usable((a, c) => c !== 0n && !(a === 0x8000000000000000n && c === 0xffffffffffffffffn)), 0);
// Of the flags of a bit scan only ZF is defined, and of `tzcnt` CF and ZF.
both('bsf', (_a, c, d) => `bsf ${d}, ${c}`, nonZero, ZF);
both('bsr', (_a, c, d) => `bsr ${d}, ${c}`, nonZero, ZF);
both('rep bsf', (_a, c, d) => `rep bsf ${d}, ${c}`, pairInputs, CF | ZF);
both('bswap', (a) => `bswap ${a}`, pairInputs);
both('bt', (a, c) => `bt ${a}, ${c}`, pairInputs, CF);
both('bt imm', (a) => `bt ${a}, 37`, pairInputs, CF);
for (const op of ['shld', 'shrd']) for (const n of [1, 7, 31]) both(`${op} ${n}`, (a, c) => `${op} ${a}, ${c}, ${n}`, pairInputs, n === 1 ? CF | ZF | SF | PF | OF : CF | ZF | SF | PF);

// Conditional moves and the parity conditions.
for (const c of ['e', 'ne', 'b', 'ae', 'be', 'a', 'l', 'ge', 'le', 'g', 's', 'ns', 'o', 'no', 'p', 'np']) add(`cmov${c}`, `cmov${c} edx, ecx\ncmov${c} rbx, rsi`, flagInputs);
add('cmov from memory', 'cmove ecx, dword ptr [rdi]\ncmovne rbx, qword ptr [rdi + 8]', memInputs);
for (const c of ['p', 'np', 'pe', 'po']) add(`j${c}`, `mov edx, 0\nj${c} taken\nmov edx, 1\ntaken:\nmov ebx, 3`, flagInputs);
add('setp', 'setp al\nsetnp cl', flagInputs);

// The stack and indirect jumps.
add('push and pop', 'push rax\npush rcx\npop rdx\npop rbx', pairInputs);
add('jmp register', 'lea rax, [rip + there]\njmp rax\nmov edx, 1\nthere:\nmov ebx, 2\nmov eax, 0', [() => undefined]);
add('call register', 'fn:\nlea rax, [rip + twice]\ncall rax\nxor eax, eax\nret\ntwice:\nadd ecx, ecx\nret', pairInputs, FLAGS, true);
add('jump table', 'fn:\nlea rax, [rip + table]\nmovsxd rcx, dword ptr [rax + 4*rdx]\nadd rcx, rax\nxor eax, eax\njmp rcx\none:\nmov ebx, 1\nmov eax, 0\nmov ecx, 0\nret\ntwo:\nmov ebx, 2\nmov eax, 0\nmov ecx, 0\nret\n.p2align 2\ntable:\n.long one-table\n.long two-table\n', [0n, 1n].map((n): Input => (s) => { s.x[RDX] = n; }), FLAGS, true);

for (const f of ['lea rdx, [4*rax]', 'lea edx, [8*rax + 7]', 'lea rdx, [2*rcx - 1]', 'lea rdx, [1*rcx]']) add(f, f, pairInputs);

// ---------- SSE2 ----------
const sse = (value: bigint[], bits: number): Input[] => value.map((_, k): Input => (s) => {
  fillLanes(s.v[1], value, bits, k);
  fillLanes(s.v[2], value, bits, k * 3 + 1);
  s.x[RDI] = A();
  putLE(s.buf, 0x100, 8, value[k]);
  s.x[RSI] = 32n;
  s.x[RAX] = value[k];
  s.x[RCX] = value[(k + 5) % value.length];
});
const intInputs = [...sse(INT_LANES, 64), ...sse(INT_LANES, 32), ...vecInputs.slice(0, 8)];
const intOps = [
  ...['b', 'w', 'd', 'q'].flatMap((s) => [`padd${s}`, `psub${s}`]),
  ...['b', 'w', 'd'].flatMap((s) => [`pcmpeq${s}`, `pcmpgt${s}`]),
  'pand', 'pandn', 'por', 'pxor', 'andps', 'andpd', 'andnps', 'andnpd', 'orps', 'orpd', 'xorps', 'xorpd',
  'pminub', 'pmaxub', 'pminsw', 'pmaxsw', 'pavgb', 'pavgw', 'paddusb', 'paddusw', 'psubusb', 'psubusw', 'paddsb', 'paddsw', 'psubsb', 'psubsw',
  'pmullw', 'pmulhw', 'pmulhuw', 'pmuludq',
  'punpcklbw', 'punpckhbw', 'punpcklwd', 'punpckhwd', 'punpckldq', 'punpckhdq', 'punpcklqdq', 'punpckhqdq', 'unpcklps', 'unpckhps', 'unpcklpd', 'unpckhpd', 'movlhps', 'movhlps',
  'packuswb', 'packsswb', 'packssdw',
];
for (const op of intOps) add(op, `${op} xmm1, xmm2\n${op} xmm3, xmm3`, intInputs);
for (const op of ['paddb', 'pand', 'punpckldq', 'pmuludq', 'packssdw']) add(`${op} from memory`, `${op} xmm1, xmmword ptr [rdi]`, intInputs);
for (const op of ['psllw', 'pslld', 'psllq', 'psrlw', 'psrld', 'psrlq', 'psraw', 'psrad']) {
  for (const n of [0, 1, 7, 15, 16, 31, 32, 63, 64, 255]) add(`${op} ${n}`, `${op} xmm1, ${n}`, intInputs);
}
for (const op of ['pslldq', 'psrldq']) for (const n of [0, 1, 4, 7, 8, 12, 15, 16, 200]) add(`${op} ${n}`, `${op} xmm1, ${n}`, intInputs);
for (const op of ['pshufd', 'pshuflw', 'pshufhw', 'shufps']) for (const imm of [0, 27, 78, 177, 228, 255]) add(`${op} ${imm} two registers`, `${op} xmm1, xmm2, ${imm}\n${op} xmm3, xmm3, ${imm}`, intInputs);
for (const imm of [0, 1, 2, 3]) add(`shufpd ${imm}`, `shufpd xmm1, xmm2, ${imm}`, intInputs);
for (const f of ['movq xmm0, rax', 'movq rax, xmm1', 'movq xmm3, xmm1', 'movq xmm0, qword ptr [rdi]', 'movq qword ptr [rdi + 8], xmm1', 'movd xmm1, ecx', 'movss xmm1, xmm2', 'movsd xmm1, xmm2', 'movss xmm1, dword ptr [rdi]', 'movsd xmm1, qword ptr [rdi]', 'movss dword ptr [rdi], xmm1', 'movsd qword ptr [rdi], xmm1', 'movupd xmm0, xmmword ptr [rdi + 4]', 'movupd xmmword ptr [rdi + 4], xmm1', 'movapd xmm0, xmm1', 'paddb xmm1, xmm2\nmovdqa xmm3, xmm1\nmovdqu xmmword ptr [rdi], xmm3']) add(f, f, intInputs);

// ---------- floating point ----------
const floats = sse(FLOATS, 32);
const doubles = sse(DOUBLES, 64);
for (const [suffix, inputs, size] of [['ss', floats, 'dword'], ['sd', doubles, 'qword'], ['ps', floats, 'xmmword'], ['pd', doubles, 'xmmword']] as const) {
  for (const op of ['add', 'sub', 'mul', 'div', 'min', 'max', 'sqrt', 'cmpeq', 'cmplt', 'cmple', 'cmpunord', 'cmpneq', 'cmpnlt', 'cmpnle', 'cmpord']) add(`${op}${suffix}`, `${op}${suffix} xmm1, xmm2\n${op}${suffix} xmm2, xmm2`, inputs);
  add(`add${suffix} from memory`, `add${suffix} xmm1, ${size} ptr [rdi]`, inputs);
}
for (const [suffix, inputs] of [['ss', floats], ['sd', doubles]] as const) {
  add(`ucomi${suffix}`, `ucomi${suffix} xmm1, xmm2`, inputs);
  add(`comi${suffix}`, `comi${suffix} xmm1, xmm2`, inputs);
  add(`ucomi${suffix} same`, `ucomi${suffix} xmm1, xmm1`, inputs);
}
add('cvtsi2ss/sd', 'cvtsi2ss xmm1, eax\ncvtsi2ss xmm2, rax\ncvtsi2sd xmm3, ecx\ncvtsi2sd xmm4, rcx\ncvtsi2sd xmm5, dword ptr [rdi]', pairInputs.map((f): Input => (s) => { f(s); s.x[RDI] = A(); }));
add('cvtsi2ss rounding', 'cvtsi2ss xmm1, rax\ncvtsi2sd xmm2, rax', [0x0020000000000001n, 0x0020000000000003n, 0xffdfffffffffffffn, 0x1000001n, 0x1000003n, 0x7fffffffffffffffn, 0x20000020000001n].map((v): Input => (s) => { s.x[RAX] = v; }));
add('cvttss2si', 'cvttss2si eax, xmm1\ncvttss2si rcx, xmm2', floats);
add('cvttsd2si', 'cvttsd2si eax, xmm1\ncvttsd2si rcx, xmm2', doubles);
add('cvtss2sd', 'cvtss2sd xmm3, xmm1\ncvtps2pd xmm4, xmm2', floats);
add('cvtsd2ss', 'cvtsd2ss xmm3, xmm1\ncvtpd2ps xmm4, xmm2', doubles);
add('cvttps2dq', 'cvttps2dq xmm3, xmm1', floats);
add('cvttpd2dq', 'cvttpd2dq xmm3, xmm1', doubles);
add('cvtdq2ps', 'cvtdq2ps xmm3, xmm1\ncvtdq2pd xmm4, xmm2', intInputs);

// ---------- the comparison ----------
function emulate(c: Case, input: State): State {
  const r = x64.parse(c.asm);
  if (r.errors.length) throw new Error(`emulator rejected "${c.name}": ${r.errors.map((e) => e.message).join('; ')}`);
  const program = r.program as Program;
  const m = newMachine();
  x64.prepare(m, program);
  m.addRegion({ name: 'buf', base: layout.buf, bytes: input.buf.slice() });
  m.addRegion({ name: 'area', base: layout.stack, bytes: input.stack.slice() });
  m.X.splice(0, 16, ...input.x);
  m.flags = { c: input.flags & CF ? 1 : 0, z: input.flags & ZF ? 1 : 0, n: input.flags & SF ? 1 : 0, v: input.flags & OF ? 1 : 0, p: input.flags & PF ? 1 : 0 };
  m.V.splice(0, 16, ...input.v.map((v) => v.slice()));
  if (c.call) {
    m.X[RSP] -= 8n;
    m.write(m.X[RSP], 8, RETURN_SENTINEL);
  }
  let n = 0;
  while (!m.halted && program.byPc.has(m.pc)) {
    x64.step(m, program);
    if (++n > 100000) throw new Error('runaway');
  }
  // The final `ret` to the caller ends the run before the emulator would leave the program.
  const region = (name: string): Uint8Array => m.regions.find((x) => x.name === name)!.bytes;
  const f = m.flags;
  return { x: m.X.slice(0, 16), flags: (f.c ? CF : 0) | (f.z ? ZF : 0) | (f.n ? SF : 0) | (f.v ? OF : 0) | (f.p ? PF : 0), v: m.V.slice(0, 16), buf: region('buf'), stack: region('area') };
}

const bytesHex = (b: Uint8Array): string => Buffer.from(b).toString('hex');

function diff(c: Case, a: State, b: State): string[] {
  const out: string[] = [];
  for (let i = 0; i < 16; i++) if (a.x[i] !== b.x[i]) out.push(`${NAMES[i]}: native ${a.x[i].toString(16)} emulator ${b.x[i].toString(16)}`);
  if ((a.flags & c.flags) !== (b.flags & c.flags)) out.push(`flags: native ${a.flags.toString(16)} emulator ${b.flags.toString(16)}`);
  for (let i = 0; i < 16; i++) if (bytesHex(a.v[i]) !== bytesHex(b.v[i])) out.push(`xmm${i}: native ${bytesHex(a.v[i])} emulator ${bytesHex(b.v[i])}`);
  if (bytesHex(a.buf) !== bytesHex(b.buf)) out.push('buf memory differs');
  // A call leaves its return address below the stack pointer: a real one natively, a made-up one in the emulator.
  const stack = (s: State): string => bytesHex(c.call ? s.stack.slice(0x2000) : s.stack);
  if (stack(a) !== stack(b)) out.push('stack memory differs');
  return out;
}

describe.skipIf(!x64Available())('golden: emulator vs. native x86-64', () => {
  // skipIf still runs this body, so build the native binary lazily, only when a test actually runs.
  let built: Driver | undefined;
  const driver = (): Driver => (built ??= new Driver(cases, wrapper, process.platform === 'darwin' ? ['-arch', 'x86_64'] : []));
  cases.forEach((c, idx) => {
    it(c.name, () => {
      const failures: string[] = [];
      // Building the driver finds where the memory areas can be mapped, so it comes before the inputs.
      const native = driver();
      const states = c.inputs.map((fill, k) => {
        const s = baseState(idx * 1000 + k);
        fill(s);
        return s;
      });
      // One process for all the inputs: starting one under Rosetta costs far more than running it.
      const out = native.exec(idx, Buffer.concat(states.map(encode)));
      states.forEach((s, k) => {
        const real = decode(out.subarray(k * RECORD, (k + 1) * RECORD));
        let emu: State;
        try {
          emu = emulate(c, s);
        } catch (e) {
          failures.push(`input ${k}: emulator threw ${(e as Error).message}`);
          return;
        }
        const d = diff(c, real, emu);
        if (d.length) failures.push(`input ${k} (rax=${s.x[RAX].toString(16)}, rcx=${s.x[RCX].toString(16)}, flags=${s.flags.toString(16)}):\n    ${d.slice(0, 4).join('\n    ')}`);
      });
      expect(failures.slice(0, 3).join('\n')).toBe('');
    }, 120000);
  });
});
