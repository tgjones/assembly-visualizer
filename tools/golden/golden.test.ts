import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Machine, RETURN_SENTINEL, putLE } from '../../src/core/machine';
import { arm64 } from '../../src/isa/arm64';
import type { Program } from '../../src/isa/arm64';
import { AREA, NativeSuite, layout, nativeAvailable, type NativeCase, type State } from './native';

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

// The whole function of assembly.txt, converted to standard syntax and called like a C function
function toStandard(src: string): string {
  const out: string[] = [];
  for (const raw of src.split('\n')) {
    const m = raw.match(/^\s*([0-9a-f]+):\s+(\S+)\s*([^;]*)/i);
    if (!m) continue;
    const [, addr, mn] = m;
    const ops = m[3].trim();
    let line: string;
    const sfx = mn.match(/^(add|movi|addv|mov)\.(4s|2d|s)$/);
    if (sfx && sfx[1] === 'add') line = `add ${ops.split(/,\s*/).map((r) => `${r}.4s`).join(', ')}`;
    else if (sfx && sfx[1] === 'movi') line = `movi ${ops.replace(/^(v\d+),\s*#0+$/, '$1.2d, #0')}`;
    else if (sfx && sfx[1] === 'addv') line = `addv ${ops.replace(/(v\d+)$/, '$1.4s')}`;
    else if (sfx && sfx[1] === 'mov') line = `mov ${ops.replace(/^(v\d+)\[(\d)\]/, '$1.s[$2]')}`;
    else line = `${mn} ${ops}`;
    line = line.replace(/0x([0-9a-f]+)$/i, (t) => (/^(b|b\.\w+|bl|cbz|cbnz)$/.test(mn) ? `L_${t.slice(2)}` : t));
    out.push(`L_${addr}:`, line);
  }
  return out.join('\n');
}
const ASM = readFileSync(new URL('../../assembly.txt', import.meta.url), 'utf8');
const lengthInputs: Input[] = [0, 1, 2, 3, 4, 5, 7, 8, 9, 15, 16, 17, 20, 27, 31, 32, 33, 40, 100].flatMap((n) => [1, 2].map((pat): Input => (s) => {
  const r = prng(n * 7 + pat);
  s.x[0] = layout.buf;
  putLE(s.buf, 0x18, 8, BigInt(n));
  for (let i = 0; i < n; i++) putLE(s.buf, 0x20 + 4 * i, 4, pat === 1 ? BigInt(i + 1) : BigInt(Math.floor(r() * 2 ** 32)));
}));
add('assembly.txt function', toStandard(ASM).replace(/bl L_11c/, 'bl L_11c'), lengthInputs, true);

// ---------- the comparison ----------
function emulate(c: Case, input: State): State {
  const r = arm64.parse(c.asm);
  if (r.errors.length) throw new Error(`emulator rejected "${c.name}": ${r.errors.map((e) => e.message).join('; ')}`);
  const program = r.program as Program;
  const m = new Machine();
  m.X = input.x.slice();
  m.sp = input.sp;
  m.flags = { n: (input.nzcv >> 3) & 1, z: (input.nzcv >> 2) & 1, c: (input.nzcv >> 1) & 1, v: input.nzcv & 1 };
  m.V = input.v.map((v) => v.slice());
  m.addRegion({ name: 'buf', base: layout.buf, bytes: input.buf.slice() });
  m.addRegion({ name: 'stack', base: layout.stack, bytes: input.stack.slice() });
  if (c.call) m.X[30] = RETURN_SENTINEL;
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
