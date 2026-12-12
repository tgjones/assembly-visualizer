import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Machine, RETURN_SENTINEL, putLE } from '../../src/core/machine';
import { arm64 } from '../../src/isa/arm64';
import type { Program } from '../../src/isa/arm64';
import { AREA, NativeSuite, layout, nativeAvailable, type NativeCase, type State } from './native';
import { DOUBLES, FLOATS, INT_LANES, fillLanes } from './values';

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
  const buf = new Uint8Array(AREA).map(() => Math.floor(r() * 256));
  const stack = new Uint8Array(AREA).map(() => Math.floor(r() * 256));
  return {
    x: Array.from({ length: 31 }, () => rnd64(r)),
    sp: layout.stack + 0x2000n,
    nzcv: 0,
    v: Array.from({ length: 32 }, () => new Uint8Array(16).map(() => Math.floor(r() * 256))),
    buf,
    stack,
  };
}

const EDGE = [0n, 1n, 5n, 0x7fffffffn, 0x80000000n, 0xffffffffn, 0x7fffffffffffffffn, 0x8000000000000000n, 0xffffffffffffffffn, 0x100000000n];
const A = (): bigint => layout.buf + 0x100n;

type Input = (s: State) => void;
interface Case extends NativeCase {
  inputs: Input[];
}

const pairInputs: Input[] = EDGE.flatMap((a) => EDGE.map((b): Input => (s) => { s.x[0] = a; s.x[1] = b; }));
const flagInputs: Input[] = Array.from({ length: 16 }, (_, f): Input => (s) => { s.nzcv = f; });
const memInput: Input[] = [(s) => { s.x[0] = A(); }];
const vecInputs: Input[] = EDGE.flatMap((a) => EDGE.slice(0, 7).map((b): Input => (s) => {
  for (let i = 0; i < 4; i++) {
    putLE(s.v[1], 4 * i, 4, a + BigInt(i) * 0x11111111n);
    putLE(s.v[2], 4 * i, 4, b - BigInt(i));
  }
  putLE(s.v[0], 0, 8, a);
  s.x[1] = b;
}));

const cases: Case[] = [];
const add = (name: string, asm: string, inputs: Input[], call = false): void => { cases.push({ name, asm, inputs, call }); };

// Integer ALU
for (const op of ['add', 'sub', 'adds', 'subs', 'and', 'ands']) {
  add(`${op} x2, x0, x1`, `${op} x2, x0, x1`, pairInputs);
  add(`${op} w2, w0, w1`, `${op} w2, w0, w1`, pairInputs);
}
for (const [op, imm] of [['add', '#1'], ['add', '#0xfff'], ['add', '#0x1000'], ['sub', '#1'], ['sub', '#0xfff'], ['adds', '#7'], ['subs', '#1'], ['subs', '#0x10'], ['and', '#0xff'], ['and', '#0x7fffffff'], ['and', '#0x7ffffff0'], ['and', '#0xc']]) {
  add(`${op} x2, x0, ${imm}`, `${op} x2, x0, ${imm}`, pairInputs);
  add(`${op} w2, w0, ${imm}`, `${op} w2, w0, ${imm}`, pairInputs);
}
for (const op of ['add', 'sub', 'adds', 'subs']) {
  add(`${op} x2, x0, x1, lsl #2`, `${op} x2, x0, x1, lsl #2`, pairInputs);
  add(`${op} w2, w0, w1, lsl #3`, `${op} w2, w0, w1, lsl #3`, pairInputs);
}
add('cmp x', 'cmp x0, x1', pairInputs);
add('cmp w', 'cmp w0, w1', pairInputs);
add('cmp imm', 'cmp x0, #1\ncmp w1, #0xff', pairInputs);
add('tst x', 'tst x0, x1', pairInputs);
add('tst imm', 'tst x0, #0xc\ntst w1, #1', pairInputs);
add('mov imm', 'mov x2, #0\nmov x3, #1\nmov x4, #0xffff\nmov x5, #0x10000\nmov x6, #-1\nmov x7, #-2\nmov w8, #-1\nmov w10, #0x1234\nmov x11, #0x12340000', [(s) => { s.x[8] = rnd64(prng(1)); }]);
add('mov reg', 'mov x2, x0\nmov w3, w1\nmov x4, xzr\nmov w5, wzr', pairInputs);
add('sp arithmetic', 'add x2, sp, #0x30\nsub sp, sp, #0x20\nmov x3, sp\nadd sp, sp, #0x10\nmov x29, sp', [(s) => s.x.splice(0, 0)]);
add('mov sp', 'mov sp, x0\nmov x1, sp', [(s) => { s.x[0] = layout.stack + 0x1000n; }]);

// Branches
for (const c of ['eq', 'ne', 'hs', 'lo', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le']) {
  add(`b.${c}`, `mov x2, #0\nb.${c} taken\nmov x2, #1\nb done\ntaken:\nmov x2, #2\ndone:\nmov x3, #3`, flagInputs);
}
for (const op of ['cbz', 'cbnz']) {
  for (const r of ['x', 'w']) add(`${op} ${r}`, `${op} ${r}0, t\nmov x2, #1\nb e\nt:\nmov x2, #2\ne:\nmov x3, #3`, [...EDGE.map((a): Input => (s) => { s.x[0] = a; }), (s) => { s.x[0] = 0x100000000n; }]);
}
add('counting loop', 'mov x2, #0\nmov x3, #5\nloop:\nadd x2, x2, x3\nsubs x3, x3, #1\nb.ne loop\nmov x4, #4', [() => undefined]);

// Loads and stores
const mem = (name: string, asm: string): void => add(name, asm, memInput);
for (const f of ['ldr x1, [x0]', 'ldr x1, [x0, #8]', 'ldr x1, [x0, #-8]', 'ldr x1, [x0, #0x7f8]', 'ldr w1, [x0]', 'ldr w1, [x0, #4]', 'ldr w1, [x0, #-4]', 'ldr q1, [x0]', 'ldr q1, [x0, #16]', 'ldr q1, [x0, #-16]',
  'ldr x1, [x0, #8]!', 'ldr x1, [x0, #-8]!', 'ldr x1, [x0], #8', 'ldr x1, [x0], #-8', 'ldr w1, [x0], #4', 'ldr w1, [x0, #4]!', 'ldr q2, [x0], #16', 'ldr q2, [x0, #32]!',
  'ldp x1, x2, [x0]', 'ldp x1, x2, [x0, #16]', 'ldp x1, x2, [x0, #-16]', 'ldp x1, x2, [x0, #16]!', 'ldp x1, x2, [x0], #16', 'ldp x1, x2, [x0], #-16', 'ldp w1, w2, [x0, #8]', 'ldp w1, w2, [x0], #8',
  'ldp q1, q2, [x0]', 'ldp q1, q2, [x0, #32]', 'ldp q1, q2, [x0, #-32]', 'ldp q1, q2, [x0], #32', 'ldp q1, q2, [x0, #32]!',
  'stp x1, x2, [x0]', 'stp x1, x2, [x0, #16]', 'stp x1, x2, [x0, #-16]', 'stp x1, x2, [x0, #16]!', 'stp x1, x2, [x0], #16', 'stp w1, w2, [x0, #8]', 'stp w1, w2, [x0], #8',
  'stp q1, q2, [x0]', 'stp q1, q2, [x0, #32]', 'stp q1, q2, [x0], #32', 'stp q1, q2, [x0, #-32]!']) mem(f, f);
add('prologue/epilogue', 'stp x29, x30, [sp, #-0x10]!\nmov x29, sp\nsub sp, sp, #0x20\nadd sp, sp, #0x20\nldp x29, x30, [sp], #0x10', [() => undefined]);
add('stack stores', 'sub sp, sp, #0x40\nstp x1, x2, [sp, #0x10]\nldp x3, x4, [sp, #0x10]\nstp q1, q2, [sp, #0x20]\nldp q3, q4, [sp, #0x20]', [() => undefined]);

// SIMD
add('movi.2d zero', 'movi v0.2d, #0\nmovi v7.2d, #0', [() => undefined]);
add('movi.2d ones', 'movi v1.2d, #0xffffffffffffffff\nmovi v2.2d, #0xff00ff00ff00ff00\nmovi v3.2d, #0xff\nmovi v4.2d, #0x00ff0000ff000000', [() => undefined]);
add('add.4s', 'add v0.4s, v1.4s, v2.4s', vecInputs);
add('add.4s aliasing', 'add v1.4s, v1.4s, v1.4s\nadd v2.4s, v1.4s, v2.4s', vecInputs);
add('addv.4s', 'addv s0, v1.4s\nfmov w3, s0', vecInputs);
add('addv.4s into source', 'addv s1, v1.4s', vecInputs);
add('fmov w/x', 'fmov w3, s1\nfmov x4, d2', vecInputs);
add('mov.s insert', 'mov v0.s[0], w1\nmov v0.s[3], w1\nmov v1.s[2], wzr', vecInputs);
add('movi then insert then add', 'movi v0.2d, #0\nmov v0.s[0], w1\nadd v0.4s, v0.4s, v1.4s\naddv s0, v0.4s\nfmov w8, s0', vecInputs);

// SumArray, the function of examples/sum-array, called like a C function. Godbolt's names are made valid for the native assembler.
const SUM_ARRAY = readFileSync(new URL('../../examples/sum-array/sum-array.s', import.meta.url), 'utf8');
const sumArray = SUM_ARRAY.slice(0, SUM_ARRAY.indexOf('.LCPI1_0:')).replace('SumArray(ArrayInt*):', 'SumArray:').replace(/\.LBB0_/g, 'LBB0_');
const lengthInputs: Input[] = [0, 1, 2, 3, 4, 5, 7, 8, 9, 15, 16, 17, 20, 27, 31, 32, 33, 40, 100].flatMap((n) => [1, 2].map((pat): Input => (s) => {
  const r = prng(n * 7 + pat);
  s.x[0] = layout.buf;
  putLE(s.buf, 0, 4, BigInt(n));
  for (let i = 0; i < n; i++) putLE(s.buf, 4 + 4 * i, 4, pat === 1 ? BigInt(i + 1) : BigInt(Math.floor(r() * 2 ** 32)));
}));
add('SumArray of examples/sum-array', sumArray, lengthInputs, true);

// A literal pool read with adrp + :lo12:. The native (Mach-O) assembler spells the relocations @PAGE and @PAGEOFF.
const pool = (reloc: (label: string, kind: 'page' | 'off') => string): string =>
  `fn:\nadrp x8, tbl\nldr q0, [x8, ${reloc('tbl', 'off')}]\nadrp x9, tbl2\nadd x9, x9, ${reloc('tbl2', 'off')}\nldr q1, [x9]\nldr w10, [x9, #4]\nmov x8, xzr\nmov x9, xzr\nret\n.p2align 4\ntbl:\n.word 1\n.word 2\n.word 3\n.word 4\ntbl2:\n.word 0x80000000\n.word 0xdeadbeef\n.word 7\n.word 8\n`;
cases.push({ name: 'literal pool: adrp + :lo12:', asm: pool((l) => `:lo12:${l}`), nativeAsm: pool((l) => `${l}@PAGEOFF`).replace(/adrp (x\d+), (\w+)/g, 'adrp $1, $2@PAGE'), inputs: [() => undefined], call: true });

// ---------- the wider integer set ----------
const each = (asm: string, inputs: Input[]): void => add(asm, asm, inputs);
/** The same instruction on x and on w registers: `R` stands for the register letter. */
const xw = (asm: string, inputs: Input[] = tripleInputs): void => {
  for (const r of ['x', 'w']) each(asm.replace(/R/g, r), inputs);
};
const tripleInputs: Input[] = pairInputs.map((f, k): Input => (s) => {
  f(s);
  s.x[3] = EDGE[(k * 7 + 3) % EDGE.length];
  s.nzcv = k % 16;
});

for (const op of ['and', 'orr', 'eor', 'bic', 'orn', 'eon', 'ands', 'bics', 'add', 'sub']) {
  xw(`${op} R2, R0, R1`);
  for (const sh of ['lsl #5', 'lsr #3', 'asr #7']) xw(`${op} R2, R0, R1, ${sh}`);
}
for (const op of ['and', 'orr', 'eor', 'bic']) xw(`${op} R2, R0, R1, ror #9`);
for (const imm of ['#0xff', '#0x80000000', '#0x7ffffffe']) {
  xw(`orr R2, R0, ${imm}`);
  xw(`eor R2, R0, ${imm}`);
}
for (const op of ['adc', 'adcs', 'sbc', 'sbcs']) xw(`${op} R2, R0, R1`);
for (const op of ['neg', 'negs', 'mvn', 'ngc']) xw(`${op} R2, R1`);
xw('neg R2, R1, lsl #3');
xw('mvn R2, R1, asr #4');
xw('cmp R0, R1, asr #3');
xw('cmn R0, R1, lsr #2');
xw('tst R0, R1, lsl #8');
for (const ext of ['uxtb', 'uxth', 'uxtw', 'sxtb', 'sxth', 'sxtw']) {
  each(`add x2, x0, w1, ${ext}`, tripleInputs);
  each(`sub x2, x0, w1, ${ext} #2`, tripleInputs);
  each(`cmp x0, w1, ${ext}`, tripleInputs);
  if (ext !== 'uxtw' && ext !== 'sxtw') {
    each(`add w2, w0, w1, ${ext} #1`, tripleInputs);
    each(`cmp w0, w1, ${ext}`, tripleInputs);
  }
}
for (const op of ['lsl', 'lsr', 'asr', 'ror']) {
  xw(`${op} R2, R0, R1`);
  for (const n of [0, 1, 17, 31]) xw(`${op} R2, R0, #${n}`);
}
xw('extr R2, R0, R1, #13');
xw('extr R2, R0, R1, #0');
for (const [lsb, width] of [[0, 1], [3, 7], [12, 20], [31, 1], [0, 32]]) {
  for (const op of ['ubfx', 'sbfx', 'ubfiz', 'sbfiz', 'bfi', 'bfxil']) xw(`${op} R2, R0, #${lsb}, #${width}`);
}
for (const op of ['mul', 'mneg', 'sdiv', 'udiv']) xw(`${op} R2, R0, R1`);
for (const op of ['madd', 'msub']) xw(`${op} R2, R0, R1, R3`);
for (const op of ['smull', 'umull', 'smnegl', 'umnegl']) each(`${op} x2, w0, w1`, tripleInputs);
for (const op of ['smaddl', 'umaddl', 'smsubl', 'umsubl']) each(`${op} x2, w0, w1, x3`, tripleInputs);
each('smulh x2, x0, x1', tripleInputs);
each('umulh x2, x0, x1', tripleInputs);
for (const op of ['sxtb', 'sxth']) {
  each(`${op} w2, w0`, pairInputs);
  each(`${op} x2, w0`, pairInputs);
}
each('sxtw x2, w0', pairInputs);
each('uxtb w2, w0', pairInputs);
each('uxth w2, w0', pairInputs);
for (const op of ['clz', 'cls', 'rbit', 'rev', 'rev16']) xw(`${op} R2, R0`, pairInputs);
each('rev32 x2, x0', pairInputs);
const condInputs: Input[] = flagInputs.map((f, k): Input => (s) => { f(s); s.x[0] = EDGE[k % EDGE.length]; s.x[1] = EDGE[(k + 3) % EDGE.length]; });
for (const c of ['eq', 'ne', 'hs', 'lo', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le']) {
  for (const op of ['csel', 'csinc', 'csinv', 'csneg']) xw(`${op} R2, R0, R1, ${c}`, condInputs);
  for (const op of ['cinc', 'cinv', 'cneg']) xw(`${op} R2, R0, ${c}`, condInputs);
  xw(`cset R2, ${c}`, condInputs);
  xw(`csetm R2, ${c}`, condInputs);
}
xw('csel R2, R0, Rzr, eq', condInputs);
xw('csinc R2, Rzr, R1, ne', condInputs);
each('movz x2, #0x1234, lsl #48\nmovz w3, #7, lsl #16\nmovn x4, #5\nmovn w5, #5, lsl #16', pairInputs);
each('movk x0, #0xabcd, lsl #32\nmovk w1, #0x1234\nmovk x3, #1, lsl #48', tripleInputs);
for (const op of ['tbz', 'tbnz']) {
  add(`${op} low`, `mov x2, #0\n${op} w0, #3, t\nmov x2, #1\nt:\nmov x3, #3`, pairInputs);
  add(`${op} high`, `mov x2, #0\n${op} x0, #63, t\nmov x2, #1\nt:\nmov x3, #3`, pairInputs);
}
add('br and blr', 'fn:\nmov x9, x30\nadrp x0, twice\nadd x0, x0, :lo12:twice\nblr x0\nadrp x1, over\nadd x1, x1, :lo12:over\nbr x1\nmov x2, #9\nover:\nmov x0, xzr\nmov x1, xzr\nmov x30, x9\nmov x9, xzr\nret\ntwice:\nadd w3, w3, w3\nret', [() => undefined], true);
cases[cases.length - 1].nativeAsm = cases[cases.length - 1].asm.replace(/adrp (x\d), (\w+)/g, 'adrp $1, $2@PAGE').replace(/:lo12:(\w+)/g, '$1@PAGEOFF');

// ---------- narrow and vector-register memory accesses ----------
for (const f of ['ldrb w1, [x0, #3]', 'ldurb w1, [x0, #-3]', 'ldrh w1, [x0, #6]', 'ldurh w1, [x0, #-1]', 'ldrsb w1, [x0, #3]', 'ldrsb x1, [x0, #3]', 'ldursb w1, [x0, #-1]', 'ldrsh w1, [x0, #2]', 'ldrsh x1, [x0, #2]', 'ldursh x1, [x0, #-2]', 'ldursw x1, [x0, #-4]', 'ldrb w1, [x0], #1', 'ldrh w1, [x0, #2]!',
  'strb w1, [x0, #5]', 'sturb w1, [x0, #-5]', 'strh w1, [x0, #6]', 'sturh w1, [x0, #-3]', 'strb w1, [x0], #1', 'strb wzr, [x0]',
  'ldr b1, [x0, #3]', 'ldr h1, [x0, #6]', 'ldr s1, [x0, #4]', 'ldr d1, [x0, #8]', 'ldur d1, [x0, #-8]', 'ldr d1, [x0], #8', 'str b1, [x0, #3]', 'str h1, [x0, #6]', 'str s1, [x0, #4]', 'str d1, [x0, #8]', 'stur s1, [x0, #-4]',
  'ldp d1, d2, [x0]', 'ldp s1, s2, [x0, #8]', 'stp d1, d2, [x0, #16]', 'stp s1, s2, [x0], #8',
  'ld1r { v1.16b }, [x0]', 'ld1r { v1.8h }, [x0]', 'ld1r { v1.4s }, [x0]', 'ld1r { v1.2d }, [x0]', 'ld1r { v1.2s }, [x0], #4']) mem(f, f);

// ---------- NEON integer ----------
const lanes = (values: bigint[], bits: number): Input[] => values.map((_, k): Input => (s) => {
  fillLanes(s.v[1], values, bits, k);
  fillLanes(s.v[2], values, bits, k * 3 + 1);
  fillLanes(s.v[3], values, bits, k * 5 + 2);
  s.x[0] = values[k];
  s.x[1] = values[(k + 4) % values.length];
});
const intInputs = [...lanes(INT_LANES, 64), ...lanes(INT_LANES, 32), ...vecInputs.slice(0, 8)];
const neon = (asm: string): void => add(asm, asm, intInputs);
const INT_ARRS = ['8b', '16b', '4h', '8h', '2s', '4s'];
for (const arr of [...INT_ARRS, '2d']) {
  for (const op of ['add', 'sub', 'cmeq', 'cmgt', 'cmge', 'cmhi', 'cmhs', 'cmtst', 'sshl', 'ushl', 'uqadd', 'uqsub', 'sqadd', 'sqsub']) neon(`${op} v0.${arr}, v1.${arr}, v2.${arr}`);
  for (const op of ['cmeq', 'cmgt', 'cmge', 'cmlt', 'cmle']) neon(`${op} v0.${arr}, v1.${arr}, #0`);
  neon(`neg v0.${arr}, v1.${arr}`);
  neon(`abs v0.${arr}, v1.${arr}`);
}
for (const arr of INT_ARRS) {
  for (const op of ['mul', 'smax', 'smin', 'umax', 'umin', 'sabd', 'uabd', 'urhadd', 'uhadd', 'srhadd', 'shadd', 'mla', 'mls']) neon(`${op} v0.${arr}, v1.${arr}, v2.${arr}`);
  neon(`mla v3.${arr}, v1.${arr}, v2.${arr}`);
}
for (const arr of ['8b', '16b']) {
  for (const op of ['and', 'orr', 'eor', 'bic', 'orn', 'bsl', 'bit', 'bif']) neon(`${op} v3.${arr}, v1.${arr}, v2.${arr}`);
  neon(`mvn v0.${arr}, v1.${arr}`);
  neon(`not v0.${arr}, v1.${arr}`);
  neon(`cnt v0.${arr}, v1.${arr}`);
}
neon('mul v0.4s, v1.4s, v2.s[1]\nmla v3.4s, v1.4s, v2.s[3]\nmls v2.4s, v1.4s, v2.s[0]');
neon('mul v0.8h, v1.8h, v2.h[5]\nmla v3.4h, v1.4h, v2.h[2]');
for (const [arr, bits] of [['8b', 8], ['16b', 8], ['4h', 16], ['8h', 16], ['2s', 32], ['4s', 32], ['2d', 64]] as const) {
  for (const n of [0, 1, bits - 1]) neon(`shl v0.${arr}, v1.${arr}, #${n}`);
  for (const n of [1, 3, bits]) {
    for (const op of ['sshr', 'ushr']) neon(`${op} v0.${arr}, v1.${arr}, #${n}`);
    for (const op of ['ssra', 'usra']) neon(`${op} v3.${arr}, v1.${arr}, #${n}`);
  }
}
for (const arr of ['8b', '16b', '4h', '8h', '2s', '4s', '2d']) {
  for (const op of ['uzp1', 'uzp2', 'zip1', 'zip2', 'trn1', 'trn2']) neon(`${op} v0.${arr}, v1.${arr}, v2.${arr}`);
  neon(`addp v0.${arr}, v1.${arr}, v2.${arr}`);
}
for (const n of [0, 1, 4, 7, 8, 12, 15]) neon(`ext v0.16b, v1.16b, v2.16b, #${n}`);
for (const n of [0, 3, 4, 7]) neon(`ext v0.8b, v1.8b, v2.8b, #${n}`);
neon('ext v1.16b, v1.16b, v1.16b, #8');
for (const f of ['rev16 v0.16b', 'rev32 v0.16b', 'rev32 v0.8h', 'rev64 v0.16b', 'rev64 v0.8h', 'rev64 v0.4s']) neon(`${f}, v1.${f.split('.')[1]}`);
for (const [s, arr] of [['b', '16b'], ['b', '8b'], ['h', '8h'], ['h', '4h'], ['s', '4s']]) {
  for (const op of ['addv', 'smaxv', 'sminv', 'umaxv', 'uminv']) neon(`${op} ${s}0, v1.${arr}`);
  const wide = { b: 'h', h: 's', s: 'd' }[s as 'b' | 'h' | 's'];
  for (const op of ['saddlv', 'uaddlv']) neon(`${op} ${wide}0, v1.${arr}`);
}
neon('addp d0, v1.2d');
for (const [wide, low, high] of [['8h', '8b', '16b'], ['4s', '4h', '8h'], ['2d', '2s', '4s']]) {
  for (const sign of ['u', 's']) {
    for (const op of ['addl', 'subl', 'mull', 'mlal', 'mlsl']) {
      neon(`${sign}${op} v3.${wide}, v1.${low}, v2.${low}`);
      neon(`${sign}${op}2 v3.${wide}, v1.${high}, v2.${high}`);
    }
    for (const op of ['addw', 'subw']) {
      neon(`${sign}${op} v0.${wide}, v1.${wide}, v2.${low}`);
      neon(`${sign}${op}2 v0.${wide}, v1.${wide}, v2.${high}`);
    }
    neon(`${sign}xtl v0.${wide}, v1.${low}`);
    neon(`${sign}xtl2 v0.${wide}, v1.${high}`);
    for (const n of [0, 1, 7]) {
      neon(`${sign}shll v0.${wide}, v1.${low}, #${n}`);
      neon(`${sign}shll2 v0.${wide}, v1.${high}, #${n}`);
    }
  }
  neon(`xtn v0.${low}, v1.${wide}`);
  neon(`xtn2 v0.${high}, v1.${wide}`);
  neon(`umull v1.${wide}, v1.${low}, v1.${low}`);
}
for (const f of ['dup v0.16b, w0', 'dup v0.8h, w0', 'dup v0.4s, w0', 'dup v0.2s, w0', 'dup v0.2d, x0', 'dup v0.4s, v1.s[2]', 'dup v0.2d, v1.d[1]', 'dup v0.16b, v1.b[9]', 'mov s0, v1.s[1]', 'mov d0, v1.d[1]', 'mov b0, v1.b[3]',
  'mov v0.16b, v1.16b', 'mov v0.8b, v1.8b', 'mov v0.b[5], w0', 'mov v0.h[3], w0', 'mov v0.d[1], x0', 'mov v0.s[2], v1.s[3]', 'mov v0.d[0], v1.d[1]', 'ins v0.s[1], w1',
  'mov w2, v1.s[3]', 'mov x2, v1.d[1]', 'umov w2, v1.b[7]', 'umov w2, v1.h[5]', 'smov w2, v1.b[7]', 'smov x2, v1.h[5]', 'smov x2, v1.s[1]']) neon(f);
for (const f of ['movi v0.16b, #200', 'movi v0.8b, #7', 'movi v0.8h, #129', 'movi v0.8h, #1, lsl #8', 'movi v0.4s, #63, lsl #24', 'movi v0.2s, #5, lsl #8', 'movi d0, #0x00ff00ff00ff00ff', 'mvni v0.4s, #1', 'mvni v0.8h, #3, lsl #8',
  'orr v1.4s, #128, lsl #24', 'orr v1.8h, #1', 'bic v1.4s, #255', 'bic v1.4h, #128, lsl #8']) neon(f);

// ---------- floating point ----------
const floats = lanes(FLOATS, 32);
const doubles = lanes(DOUBLES, 64);
for (const [s, arrs, inputs] of [['s', ['2s', '4s'], floats], ['d', ['2d'], doubles]] as const) {
  const fp = (asm: string): void => add(`${asm} (${s})`, asm, inputs);
  for (const op of ['fadd', 'fsub', 'fmul', 'fdiv', 'fmax', 'fmin', 'fmaxnm', 'fminnm', 'fnmul', 'fabd']) fp(`${op} ${s}0, ${s}1, ${s}2`);
  for (const op of ['fabs', 'fneg', 'fsqrt']) fp(`${op} ${s}0, ${s}1`);
  for (const op of ['fmadd', 'fmsub', 'fnmadd', 'fnmsub']) fp(`${op} ${s}0, ${s}1, ${s}2, ${s}3`);
  for (const arr of arrs) {
    for (const op of ['fadd', 'fsub', 'fmul', 'fdiv', 'fmax', 'fmin', 'fmaxnm', 'fminnm', 'fabd', 'fcmeq', 'fcmge', 'fcmgt']) fp(`${op} v0.${arr}, v1.${arr}, v2.${arr}`);
    for (const op of ['fabs', 'fneg', 'fsqrt']) fp(`${op} v0.${arr}, v1.${arr}`);
    for (const op of ['fcmeq', 'fcmge', 'fcmgt', 'fcmlt', 'fcmle']) fp(`${op} v0.${arr}, v1.${arr}, #0.0`);
    fp(`fmla v3.${arr}, v1.${arr}, v2.${arr}`);
    fp(`fmls v3.${arr}, v1.${arr}, v2.${arr}`);
    fp(`fmla v3.${arr}, v1.${arr}, v2.${s}[1]`);
    fp(`fmls v3.${arr}, v1.${arr}, v2.${s}[0]`);
    fp(`fmul v0.${arr}, v1.${arr}, v2.${s}[1]`);
  }
  fp(`faddp ${s}0, v1.2${s}`);
  fp(`fcmp ${s}1, ${s}2`);
  fp(`fcmpe ${s}1, ${s}1`);
  fp(`fcmp ${s}1, #0.0`);
  for (const c of ['eq', 'gt', 'mi', 'vs', 'le']) fp(`fcmp ${s}1, ${s}2\nfcsel ${s}0, ${s}1, ${s}3, ${c}`);
  for (const op of ['fcvtzs', 'fcvtzu']) {
    fp(`${op} w2, ${s}1\n${op} x3, ${s}2`);
    fp(`${op} ${s}0, ${s}1`);
    fp(`${op} w2, ${s}1, #4\n${op} x3, ${s}2, #16`);
    for (const arr of arrs) {
      fp(`${op} v0.${arr}, v1.${arr}`);
      fp(`${op} v0.${arr}, v1.${arr}, #8`);
    }
  }
  fp(`fmov ${s}0, ${s}1`);
}
add('fcvt s to d', 'fcvt d0, s1\nfcvt d2, s2', floats);
add('fcvt d to s', 'fcvt s0, d1\nfcvt s2, d2', doubles);
for (const op of ['scvtf', 'ucvtf']) {
  add(`${op} from registers`, `${op} s0, w0\n${op} d1, w0\n${op} s2, x1\n${op} d3, x1`, [...pairInputs, ...[0x1000001n, 0x20000000000001n, 0x20000020000001n, 0xffffff7fffffffffn].map((v): Input => (s) => { s.x[0] = v; s.x[1] = v; })]);
  add(`${op} fixed point`, `${op} s0, w0, #4\n${op} d1, x1, #60`, pairInputs);
  add(`${op} vector`, `${op} v0.4s, v1.4s\n${op} v3.2d, v2.2d\n${op} v4.2s, v1.2s\n${op} s5, s1\n${op} d6, d2\n${op} v7.4s, v1.4s, #12`, intInputs);
}
add('fmov bits', 'fmov s0, w0\nfmov d1, x1\nfmov w2, s3\nfmov x3, d3\nfmov s4, wzr\nfmov d5, xzr\nfmov x4, v1.d[1]\nfmov v6.d[1], x0', intInputs);
add('fmov constants', 'fmov s0, #1.00000000\nfmov d1, #-2.50000000\nfmov v2.4s, #0.50000000\nfmov v3.2d, #31.00000000\nfmov v4.2s, #-0.12500000', [() => undefined]);

// ---------- the comparison ----------
function emulate(c: Case, input: State): State {
  const r = arm64.parse(c.asm);
  if (r.errors.length) throw new Error(`emulator rejected "${c.name}": ${r.errors.map((e) => e.message).join('; ')}`);
  const program = r.program as Program;
  const m = new Machine();
  arm64.prepare(m, program);
  m.X = input.x.slice();
  m.sp = input.sp;
  m.flags = { n: (input.nzcv >> 3) & 1, z: (input.nzcv >> 2) & 1, c: (input.nzcv >> 1) & 1, v: input.nzcv & 1 };
  m.V = input.v.map((v) => v.slice());
  m.addRegion({ name: 'buf', base: layout.buf, bytes: input.buf.slice() });
  m.addRegion({ name: 'stack', base: layout.stack, bytes: input.stack.slice() });
  if (c.call) m.X[30] = RETURN_SENTINEL;
  m.pc = program.entry;
  let n = 0;
  while (!m.halted && program.byPc.has(m.pc)) {
    arm64.step(m, program);
    if (++n > 100000) throw new Error('runaway');
  }
  const region = (name: string): Uint8Array => m.regions.find((x) => x.name === name)!.bytes;
  return { x: m.X, sp: m.sp, nzcv: m.flags.n * 8 + m.flags.z * 4 + m.flags.c * 2 + m.flags.v, v: m.V, buf: region('buf'), stack: region('stack') };
}

function diff(c: Case, a0: State, b0: State): string[] {
  const out: string[] = [];
  // A called function saves the link register on the stack: natively that is a real return address, in the emulator a sentinel.
  const scrub = (s: State): State => {
    if (!c.call) return s;
    const stack = s.stack.slice();
    stack.fill(0, 0x2000 - 16, 0x2000);
    return { ...s, stack };
  };
  const a = scrub(a0);
  const b = scrub(b0);
  // x17 is the driver's scratch register; x18 is reserved by macOS, so the kernel may clobber it.
  for (let i = 0; i < 31; i++) if (i !== 17 && i !== 18 && !(c.call && i === 30) && a.x[i] !== b.x[i]) out.push(`x${i}: native ${a.x[i].toString(16)} emulator ${b.x[i].toString(16)}`);
  if (a.sp !== b.sp) out.push(`sp: native ${a.sp.toString(16)} emulator ${b.sp.toString(16)}`);
  if (a.nzcv !== b.nzcv) out.push(`nzcv: native ${a.nzcv.toString(2)} emulator ${b.nzcv.toString(2)}`);
  for (let i = 0; i < 32; i++) if (Buffer.compare(Buffer.from(a.v[i]), Buffer.from(b.v[i])) !== 0) out.push(`v${i}: native ${Buffer.from(a.v[i]).toString('hex')} emulator ${Buffer.from(b.v[i]).toString('hex')}`);
  if (Buffer.compare(Buffer.from(a.buf), Buffer.from(b.buf)) !== 0) out.push('buf memory differs');
  if (Buffer.compare(Buffer.from(a.stack), Buffer.from(b.stack)) !== 0) out.push('stack memory differs');
  return out;
}

describe.skipIf(!nativeAvailable())('golden: emulator vs. native Apple Silicon', () => {
  // skipIf still runs this body, so build the native binary lazily, only when a test actually runs.
  let built: NativeSuite | undefined;
  const suite = { run: (i: number, s: State): State => (built ??= new NativeSuite(cases)).run(i, s) };
  cases.forEach((c, idx) => {
    it(c.name, () => {
      const failures: string[] = [];
      c.inputs.forEach((fill, k) => {
        const s = baseState(idx * 1000 + k);
        fill(s);
        const native = suite.run(idx, s);
        let emu: State;
        try {
          emu = emulate(c, s);
        } catch (e) {
          failures.push(`input ${k}: emulator threw ${(e as Error).message}`);
          return;
        }
        const d = diff(c, native, emu);
        if (d.length) failures.push(`input ${k} (x0=${s.x[0].toString(16)}, x1=${s.x[1].toString(16)}, nzcv=${s.nzcv}):\n    ${d.slice(0, 4).join('\n    ')}`);
      });
      expect(failures.slice(0, 3).join('\n')).toBe('');
    }, 120000);
  });
});
