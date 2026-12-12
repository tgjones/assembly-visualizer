import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const AREA = 0x4000;
/** Where the two memory areas are mapped natively. Probed by the driver, because fixed addresses are not always free. */
export const layout = { buf: 0x400000000n, stack: 0x410000000n };
const STATE = 800;

export interface State {
  x: bigint[]; // x0..x30
  sp: bigint;
  nzcv: number; // 4 bits: N Z C V
  v: Uint8Array[]; // 32 × 16 bytes
  buf: Uint8Array;
  stack: Uint8Array;
}

export interface NativeCase {
  name: string;
  /** Standard-syntax assembly. */
  asm: string;
  /** The same program in the syntax of the native (Mach-O) assembler, when it differs. */
  nativeAsm?: string;
  /** The assembly is a whole function reached with `bl`; it ends with `ret`. */
  call?: boolean;
}

export function encode(s: State): Buffer {
  const b = Buffer.alloc(STATE + 2 * AREA);
  s.x.forEach((v, i) => b.writeBigUInt64LE(BigInt.asUintN(64, v), i * 8));
  b.writeBigUInt64LE(s.sp, 256);
  b.writeBigUInt64LE(BigInt(s.nzcv) << 28n, 264);
  s.v.forEach((v, i) => b.set(v, 288 + 16 * i));
  b.set(s.buf, STATE);
  b.set(s.stack, STATE + AREA);
  return b;
}

export function decode(b: Buffer): State {
  return {
    x: Array.from({ length: 31 }, (_, i) => b.readBigUInt64LE(i * 8)),
    sp: b.readBigUInt64LE(256),
    nzcv: Number(b.readBigUInt64LE(264) >> 28n) & 15,
    v: Array.from({ length: 32 }, (_, i) => new Uint8Array(b.subarray(288 + 16 * i, 304 + 16 * i))),
    buf: new Uint8Array(b.subarray(STATE, STATE + AREA)),
    stack: new Uint8Array(b.subarray(STATE + AREA, STATE + 2 * AREA)),
  };
}

const regs = Array.from({ length: 31 }, (_, i) => i).filter((i) => i !== 17);

function wrapper(i: number, c: NativeCase): string {
  const L: string[] = [];
  const saves = ['x29, x30', 'x27, x28', 'x25, x26', 'x23, x24', 'x21, x22', 'x19, x20', 'd8, d9', 'd10, d11', 'd12, d13', 'd14, d15'];
  L.push('.text', '.p2align 2', `.globl _snip${i}`, `_snip${i}:`);
  for (const s of saves) L.push(`stp ${s}, [sp, #-16]!`);
  L.push('adrp x17, _g_ctx@PAGE', 'add x17, x17, _g_ctx@PAGEOFF', 'mov x9, sp', 'str x9, [x17, #8]', 'str x0, [x17]', 'mov x9, x0');
  L.push('ldr x10, [x9, #264]', 'msr nzcv, x10');
  for (let k = 0; k < 32; k += 2) L.push(`ldp q${k}, q${k + 1}, [x9, #${288 + 16 * k}]`);
  L.push('ldr x10, [x9, #256]', 'mov sp, x10');
  for (const r of regs) if (r !== 9) L.push(`ldr x${r}, [x9, #${8 * r}]`);
  L.push('ldr x9, [x9, #72]');
  // The snippet
  const labels = [...c.asm.matchAll(/^\s*([A-Za-z_]\w*):/gm)].map((m) => m[1]);
  let body = c.nativeAsm ?? c.asm;
  for (const l of labels) body = body.replace(new RegExp(`\\b${l}\\b`, 'g'), `c${i}_${l}`);
  if (c.call) L.push(`bl _fn${i}`);
  else L.push(body);
  // Save the results (x17 is reserved on Apple platforms, so snippets never touch it).
  L.push('adrp x17, _g_ctx@PAGE', 'add x17, x17, _g_ctx@PAGEOFF', 'ldr x17, [x17]');
  for (const r of regs) L.push(`str x${r}, [x17, #${8 * r}]`);
  L.push('mov x0, sp', 'str x0, [x17, #256]', 'mrs x0, nzcv', 'str x0, [x17, #264]');
  for (let k = 0; k < 32; k += 2) L.push(`stp q${k}, q${k + 1}, [x17, #${288 + 16 * k}]`);
  L.push('adrp x0, _g_ctx@PAGE', 'add x0, x0, _g_ctx@PAGEOFF', 'ldr x1, [x0, #8]', 'mov sp, x1');
  for (const s of [...saves].reverse()) L.push(`ldp ${s}, [sp], #16`);
  L.push('ret');
  if (c.call) L.push('.p2align 2', `_fn${i}:`, body);
  return L.join('\n') + '\n';
}

/** Builds the driver with one wrapper per case, and runs cases in it. */
export class Driver {
  private dir: string;
  private bin: string;
  private n = 0;

  constructor(cases: NativeCase[], wrap: (i: number, c: NativeCase) => string, clangArgs: string[]) {
    this.dir = mkdtempSync(join(tmpdir(), 'golden-'));
    const root = fileURLToPath(new URL('./', import.meta.url));
    const asm = cases.map((c, i) => wrap(i, c)).join('\n');
    const table = `typedef struct state state_t;\n${cases.map((_, i) => `extern void snip${i}(void*);`).join('\n')}\nvoid (*cases[])(void*) = {${cases.map((_, i) => `snip${i}`).join(',')}};\nint ncases = ${cases.length};\n`;
    writeFileSync(join(this.dir, 'snips.s'), asm);
    writeFileSync(join(this.dir, 'table.c'), table.replace('typedef struct state state_t;\n', ''));
    this.bin = join(this.dir, 'driver');
    mkdirSync(this.dir, { recursive: true });
    // The driver declares `cases` with a typed argument; the table uses void*, which is ABI-identical.
    const r = spawnSync('clang', [...clangArgs, '-O0', '-Wno-incompatible-pointer-types', '-o', this.bin, root + 'driver.c', join(this.dir, 'table.c'), join(this.dir, 'snips.s')], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('clang failed:\n' + r.stderr);
    const probe = spawnSync(this.bin, ['probe'], { encoding: 'utf8' });
    if (probe.status !== 0) throw new Error('could not find free addresses for the test memory');
    const [a, b] = probe.stdout.trim().split(' ');
    layout.buf = BigInt(a);
    layout.stack = BigInt(b);
  }

  /** Runs case `index` once per record of `input` and returns the records it leaves. */
  exec(index: number, input: Buffer): Buffer {
    const inp = join(this.dir, `in${this.n}.bin`);
    const out = join(this.dir, `out${this.n}.bin`);
    this.n++;
    writeFileSync(inp, input);
    const r = spawnSync(this.bin, [String(index), inp, out, String(layout.buf), String(layout.stack)]);
    if (r.status !== 0) throw new Error(`native run of case ${index} failed (status ${r.status}, signal ${r.signal}) ${r.stderr} [${this.dir}]`);
    return readFileSync(out);
  }
}

export class NativeSuite {
  private driver: Driver;

  constructor(cases: NativeCase[]) {
    this.driver = new Driver(cases, wrapper, ['-arch', 'arm64']);
  }

  run(index: number, input: State): State {
    return decode(this.driver.exec(index, encode(input)));
  }
}

export function nativeAvailable(): boolean {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') return false;
  return spawnSync('clang', ['--version']).status === 0;
}

/** x86-64 code runs on an x86-64 machine, or on Apple Silicon through Rosetta. */
export function x64Available(): boolean {
  const mac = process.platform === 'darwin';
  if (!mac && !(process.platform === 'linux' && process.arch === 'x64')) return false;
  if (mac && process.arch === 'arm64' && spawnSync('arch', ['-x86_64', '/usr/bin/true']).status !== 0) return false;
  return spawnSync('clang', ['--version']).status === 0;
}
