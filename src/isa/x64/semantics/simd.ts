import { M32 } from '../../../core/machine';
import type { Effect, Loc } from '../../../core/types';
import { fmtImm } from '../../trace';
import type { ImmOp, Instruction, MemOp, RegOp } from '../ast';
import { type Ctx, type Handler, addressPhases, checkAligned, gprLoc, isGpr, isXmm, lower, readGpr, writeGpr } from '../common';

const LANES = [0, 1, 2, 3];
const L = (v: number, i: number): Loc => ({ k: 'lane', v, i, bits: 32 });
const M = (addr: bigint, i: number): Loc => ({ k: 'mem', addr: addr + BigInt(4 * i), size: 4 });

const isXmmOrMem128 = (o: unknown): boolean => isXmm(o as RegOp) || ((o as MemOp)?.k === 'mem' && (o as MemOp).size === 16);

/** The four lanes of a source that is a vector register or 16 bytes of memory, and where each one is. */
function lanes(c: Ctx, o: RegOp | MemOp, aligned: boolean): { v: bigint[]; from: Loc[] } {
  if (o.k === 'reg') {
    const pre = c.relayout(o.n, '4s');
    if (pre) c.P(pre);
    return { v: LANES.map((i) => c.m.getLane(o.n, i, 32)), from: LANES.map((i) => L(o.n, i)) };
  }
  const addr = addressPhases(c, o);
  if (aligned) checkAligned(c, addr);
  c.mem = { addr, size: 16, write: false };
  return { v: LANES.map((i) => c.m.read(addr + BigInt(4 * i), 4)), from: LANES.map((i) => M(addr, i)) };
}

/** `movdqu` and friends: 128 bits between a register and a register or memory. */
function move128(aligned: boolean): Handler {
  return {
    check(i: Instruction) {
      const [d, s] = i.ops;
      const ok = i.ops.length === 2 && ((isXmm(d) && isXmmOrMem128(s)) || (isXmm(s) && isXmmOrMem128(d)));
      return ok ? null : `"${i.mnem}" needs xmm registers and at most one "xmmword ptr" memory operand`;
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp | MemOp, RegOp | MemOp];
      const must = aligned ? ' The address must be a multiple of 16, or the processor faults.' : ' Unlike the "aligned" moves, it works at any address.';
      c.pseudo = '{0} = {1}';
      if (d.k === 'mem') {
        const src = lanes(c, s, aligned);
        const addr = addressPhases(c, d);
        if (aligned) checkAligned(c, addr);
        c.mem = { addr, size: 16, write: true };
        c.role(d.tok, 'dst', 'destination');
        c.role(s.tok, 'src1', 'value to store');
        c.title = 'Store 128 bits to memory';
        c.explain = `Writes all 16 bytes of ${lower(s)}, four 32-bit lanes, to memory.${must}`;
        src.v.forEach((x, i) => c.m.write(addr + BigInt(4 * i), 4, x));
        c.P(...LANES.map((i): Effect => ({ t: 'move', from: src.from[i], to: M(addr, i), val: c.val(src.v[i], 32), role: 'src1' })));
        return;
      }
      const src = lanes(c, s, aligned);
      c.role(d.tok, 'dst', 'destination');
      c.role(s.tok, s.k === 'mem' ? 'addr' : 'src1', s.k === 'mem' ? 'memory to read' : 'source');
      c.title = s.k === 'mem' ? 'Load 128 bits from memory' : 'Copy a vector register';
      c.explain = s.k === 'mem' ? `Reads 16 bytes, four 32-bit ints, into ${lower(d)} in one go.${must}` : `Copies all 128 bits of ${lower(s)} into ${lower(d)}.`;
      const pre = c.relayout(d.n, '4s', s.k === 'mem' || s.n !== d.n);
      if (pre) c.P(pre);
      src.v.forEach((x, i) => c.m.setLane(d.n, i, 32, x));
      c.P(...LANES.map((i): Effect => ({ t: 'move', from: src.from[i], to: L(d.n, i), val: c.val(src.v[i], 32), role: 'src1' })));
    },
  };
}

/** `paddd`, `psubd`, `pxor` and `pcmpeqd`: the first register and a source, lane by lane, into the first register. */
function lanewise(name: 'paddd' | 'psubd' | 'pxor' | 'pcmpeqd', sym: string, title: string, op: (a: bigint, b: bigint) => bigint): Handler {
  return {
    check: (i) => (i.ops.length === 2 && isXmm(i.ops[0]) && isXmmOrMem128(i.ops[1]) ? null : `"${name}" needs an xmm register and an xmm register or "xmmword ptr" memory`),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      c.role(d.tok, 'dst', 'source 1 and destination');
      c.role(s.tok, 'src2', 'source 2');
      c.title = title;
      c.pseudo = `{0}[i] = {0}[i] ${sym} {1}[i]     for i = 0, 1, 2, 3`;
      // A register XORed or compared with itself gives the same result whatever it held: the old lanes are not worth showing.
      const self = s.k === 'reg' && s.n === d.n;
      if (name === 'pxor' && self) {
        c.explain = `Anything XORed with itself is 0, so this clears all 128 bits of ${lower(d)}. Compilers do this to zero a vector accumulator before a loop.`;
        c.pseudo = '{0} = 0';
        const pre = c.relayout(d.n, '4s');
        if (pre) c.P(pre);
        c.m.V[d.n] = new Uint8Array(16);
        c.P({ t: 'zero', v: d.n, fromLane: 0 });
        return;
      }
      if (name === 'pcmpeqd' && self) {
        c.explain = `Every lane equals itself, so this sets all 128 bits of ${lower(d)} to 1: each 32-bit lane reads as −1. It is a short way to make that constant without reading memory.`;
        c.pseudo = '{0}[i] = -1     for i = 0, 1, 2, 3';
        const pre = c.relayout(d.n, '4s', true);
        if (pre) c.P(pre);
        LANES.forEach((i) => c.m.setLane(d.n, i, 32, M32));
        c.P(...LANES.map((i): Effect => ({ t: 'move', from: { k: 'imm', tok: s.tok }, to: L(d.n, i), val: c.val(M32, 32), role: 'src1' })));
        return;
      }
      const other = s.k === 'mem' ? 'the 16 bytes in memory' : lower(s);
      c.explain = {
        paddd: `"d" means 32-bit lanes. One instruction does four separate additions side by side: each lane of ${lower(d)} gets the matching lane of ${other} added to it. This is SIMD: Single Instruction, Multiple Data.`,
        psubd: `Four separate 32-bit subtractions side by side: the matching lane of ${other} is subtracted from each lane of ${lower(d)}. Subtracting a lane of −1 adds 1.`,
        pxor: `Sets each bit of ${lower(d)} to 1 where it differs from the same bit of the source. It works on all 128 bits.`,
        pcmpeqd: `Compares the four 32-bit lanes side by side: a lane of ${lower(d)} becomes −1 (all bits 1) if it equals the matching lane of ${other}, and 0 if not.`,
      }[name];
      const src = lanes(c, s, true);
      const pre = c.relayout(d.n, '4s');
      if (pre) c.P(pre);
      const a = LANES.map((i) => c.m.getLane(d.n, i, 32));
      const r = a.map((x, i) => op(x, src.v[i]) & M32);
      c.P(...LANES.map((i): Effect => ({ t: 'formula', lane: i, label: `lane ${i}`, template: `{a} ${sym} {b} = {r}` })));
      c.P(
        ...LANES.flatMap((i): Effect[] => [
          { t: 'move', from: L(d.n, i), to: { k: 'eu', lane: i, slot: 'a' }, val: c.val(a[i], 32), role: 'src1' },
          { t: 'move', from: src.from[i], to: { k: 'eu', lane: i, slot: 'b' }, val: c.val(src.v[i], 32), role: 'src2' },
        ]),
      );
      c.P(...LANES.map((i): Effect => ({ t: 'produce', lane: i, val: c.val(r[i], 32) })));
      r.forEach((x, i) => c.m.setLane(d.n, i, 32, x));
      c.P(...LANES.map((i): Effect => ({ t: 'move', from: { k: 'eu', lane: i, slot: 'r' }, to: L(d.n, i), val: c.val(r[i], 32), role: 'dst' })));
    },
  };
}

const pshufd: Handler = {
  check: (i) => (i.ops.length === 3 && isXmm(i.ops[0]) && isXmmOrMem128(i.ops[1]) && i.ops[2].k === 'imm' && i.ops[2].v >= 0n && i.ops[2].v < 256n ? null : '"pshufd" needs an xmm register, a source and a constant from 0 to 255'),
  run(c) {
    const [d, s, imm] = c.ins.ops as [RegOp, RegOp | MemOp, ImmOp];
    const pick = LANES.map((i) => Number((imm.v >> BigInt(2 * i)) & 3n));
    c.role(d.tok, 'dst', 'destination');
    c.role(s.tok, 'src1', 'source lanes');
    c.role(imm.tok, 'src2', `lanes ${pick.join(', ')}`);
    c.title = 'Rearrange 32-bit lanes';
    c.pseudo = `{0}[0..3] = {1}[${pick.join('], {1}[')}]`;
    c.explain = `Fills each lane of ${lower(d)} with a lane of the source, chosen by two bits of ${fmtImm(imm.v)}: lanes ${pick.join(', ')} of the source, in that order. Compilers use it to bring the upper lanes down, so that a vector can be added up into one number.`;
    const src = lanes(c, s, true);
    const pre = c.relayout(d.n, '4s', !(s.k === 'reg' && s.n === d.n));
    if (pre) c.P(pre);
    pick.forEach((from, i) => c.m.setLane(d.n, i, 32, src.v[from]));
    c.P(...pick.map((from, i): Effect => ({ t: 'move', from: src.from[from], to: L(d.n, i), val: c.val(src.v[from], 32), role: 'src1' })));
  },
};

/** `movd`: 32 bits between lane 0 of a vector register and a general register or memory. */
const movd: Handler = {
  check(i) {
    const [d, s] = i.ops;
    const other = (o: typeof d): boolean => (isGpr(o) && o.cls === 'r32') || (o?.k === 'mem' && o.size === 4);
    return i.ops.length === 2 && ((isXmm(d) && other(s)) || (isXmm(s) && other(d))) ? null : '"movd" needs an xmm register and a 32-bit register or "dword ptr" memory';
  },
  run(c) {
    const [d, s] = c.ins.ops as [RegOp | MemOp, RegOp | MemOp];
    c.pseudo = '{0} = {1}';
    if (d.k === 'reg' && d.cls === 'xmm') {
      let v: bigint;
      let from: Loc;
      if (s.k === 'mem') {
        const addr = addressPhases(c, s);
        v = c.m.read(addr, 4);
        from = { k: 'mem', addr, size: 4 };
        c.mem = { addr, size: 4, write: false };
      } else {
        v = readGpr(c.m, s);
        from = gprLoc(s);
      }
      c.role(d.tok, 'dst', 'destination (lane 0)');
      c.role(s.tok, 'src1', 'source');
      c.title = 'Copy 32 bits into a vector register';
      c.explain = `Copies 32 bits into lane 0 of ${lower(d)} and clears the other three lanes.`;
      const pre = c.relayout(d.n, '4s', true);
      c.m.V[d.n] = new Uint8Array(16);
      c.m.setLane(d.n, 0, 32, v);
      if (pre) c.P(pre);
      c.P({ t: 'move', from, to: L(d.n, 0), val: c.val(v, 32), role: 'src1' }, { t: 'zero', v: d.n, fromLane: 1 });
      return;
    }
    const src = s as RegOp;
    const pre = c.relayout(src.n, '4s');
    if (pre) c.P(pre);
    const v = c.m.getLane(src.n, 0, 32);
    c.role(src.tok, 'src1', `source (lane 0)`);
    c.title = 'Copy 32 bits out of a vector register';
    c.explain = `Copies lane 0 of ${lower(src)}, its lowest 32 bits, into ${lower(d)}.`;
    c.role(d.tok, 'dst', 'destination');
    if (d.k === 'mem') {
      const addr = addressPhases(c, d);
      c.m.write(addr, 4, v);
      c.mem = { addr, size: 4, write: true };
      c.P({ t: 'move', from: L(src.n, 0), to: { k: 'mem', addr, size: 4 }, val: c.val(v, 32), role: 'src1' });
    } else {
      writeGpr(c.m, d, v);
      c.P({ t: 'move', from: L(src.n, 0), to: gprLoc(d), val: c.val(v, 32), role: 'src1' }, { t: 'zeroUpper', n: d.n });
    }
  },
};

export const simdHandlers: Record<string, Handler> = {
  movdqu: move128(false),
  movups: move128(false),
  movdqa: move128(true),
  movaps: move128(true),
  paddd: lanewise('paddd', '+', 'Add, 4 lanes at once (SIMD)', (a, b) => a + b),
  psubd: lanewise('psubd', '−', 'Subtract, 4 lanes at once (SIMD)', (a, b) => a - b),
  pxor: lanewise('pxor', '^', 'Exclusive OR of 128 bits', (a, b) => a ^ b),
  pcmpeqd: lanewise('pcmpeqd', '==', 'Compare 4 lanes for equality (SIMD)', (a, b) => (a === b ? M32 : 0n)),
  pshufd,
  movd,
};
