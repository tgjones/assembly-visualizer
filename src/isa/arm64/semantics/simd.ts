import { M32 } from '../../../core/machine';
import type { Effect } from '../../../core/types';
import type { ImmOp, RegOp } from '../ast';
import { type Handler, gprLoc, hex, isGpr, isVec, readGpr, writeGpr } from '../common';

const LANES = [0, 1, 2, 3];
const L = (v: number, i: number, bits = 32) => ({ k: 'lane' as const, v, i, bits });

export const simdHandlers: Record<string, Handler> = {
  'movi.2d': {
    check(i) {
      const [d, imm] = i.ops;
      if (i.ops.length !== 2 || !isVec(d, 'v') || imm?.k !== 'imm') return '"movi" needs a vector register and an immediate';
      for (let b = 0; b < 8; b++) {
        const byte = (imm.v >> BigInt(8 * b)) & 0xffn;
        if (byte !== 0n && byte !== 0xffn) return 'For ".2d", each of the 8 bytes of the constant must be 0x00 or 0xff';
      }
      return null;
    },
    run(c) {
      const [d, imm] = c.ins.ops as [RegOp, ImmOp];
      const v = BigInt.asUintN(64, imm.v);
      c.role(d.tok, 'dst', 'destination');
      c.role(imm.tok, 'src1', 'constant (per 64-bit lane)');
      c.title = 'Fill a vector register with a constant';
      c.pseudo = '{0}[0] = {0}[1] = {1}';
      c.explain = `".2d" means "treat v${d.n} as 2 lanes of 64 bits". Both lanes get the constant ${v === 0n ? '0, which clears all 128 bits. Compilers do this to zero a vector accumulator before a loop.' : hex(v)}.`;
      c.note = '';
      const pre = c.relayout(d.n, '2d', true);
      if (pre) c.P(pre);
      c.m.setLane(d.n, 0, 64, v);
      c.m.setLane(d.n, 1, 64, v);
      const text = v === 0n ? '0' : hex(v);
      c.P(...[0, 1].map((i): Effect => ({ t: 'move', from: { k: 'imm', tok: imm.tok }, to: L(d.n, i, 64), val: c.val(v, 64, text), role: 'src1' })));
    },
  },
  'movi.4s': {
    check(i) {
      const [d, imm] = i.ops;
      if (i.ops.length !== 2 || !isVec(d, 'v') || imm?.k !== 'imm') return '"movi" needs a vector register and an immediate';
      if (imm.shift !== undefined) return '"movi" with a shifted immediate is not supported yet';
      if (imm.v < 0n || imm.v > 255n) return 'For ".4s", the constant must be between 0 and 255';
      return null;
    },
    run(c) {
      const [d, imm] = c.ins.ops as [RegOp, ImmOp];
      c.role(d.tok, 'dst', 'destination');
      c.role(imm.tok, 'src1', 'constant (per 32-bit lane)');
      c.title = 'Fill a vector register with a constant';
      c.pseudo = '{0}[i] = {1}     for i = 0, 1, 2, 3';
      c.explain = `".4s" means "treat v${d.n} as 4 lanes of 32 bits". Every lane gets the constant ${imm.v}. A loop that adds ${imm.v} to every element keeps this register as the "+${imm.v}" operand of a vector add.`;
      const pre = c.relayout(d.n, '4s', true);
      if (pre) c.P(pre);
      for (const i of LANES) c.m.setLane(d.n, i, 32, imm.v);
      c.P(...LANES.map((i): Effect => ({ t: 'move', from: { k: 'imm', tok: imm.tok }, to: L(d.n, i), val: c.val(imm.v, 32), role: 'src1' })));
    },
  },
  'add.4s': {
    check: (i) => (i.ops.length === 3 && i.ops.every((o) => isVec(o, 'v')) ? null : '"add" with .4s needs three vector registers'),
    run(c) {
      const [d, a, b] = c.ins.ops as RegOp[];
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', 'first source');
      c.role(b.tok, 'src2', 'second source');
      c.title = 'Add, 4 lanes at once (SIMD)';
      c.pseudo = '{0}[i] = {1}[i] + {2}[i]     for i = 0, 1, 2, 3';
      c.explain = `".4s" means 4 lanes of 32 bits. One instruction does four separate additions side by side: each lane of v${a.n} is added to the matching lane of v${b.n}. This is SIMD: Single Instruction, Multiple Data.`;
      const pre = [...new Set([a.n, b.n, d.n])].map((v) => c.relayout(v, '4s', v === d.n && v !== a.n && v !== b.n));
      c.P(...pre);
      const av = LANES.map((i) => c.m.getLane(a.n, i, 32));
      const bv = LANES.map((i) => c.m.getLane(b.n, i, 32));
      const r = av.map((x, i) => (x + bv[i]) & M32);
      c.P(...LANES.map((i): Effect => ({ t: 'formula', lane: i, label: `lane ${i}`, template: '{a} + {b} = {r}' })));
      c.P(...LANES.flatMap((i): Effect[] => [
        { t: 'move', from: L(a.n, i), to: { k: 'eu', lane: i, slot: 'a' }, val: c.val(av[i], 32), role: 'src1' },
        { t: 'move', from: L(b.n, i), to: { k: 'eu', lane: i, slot: 'b' }, val: c.val(bv[i], 32), role: 'src2' },
      ]));
      c.P(...LANES.map((i): Effect => ({ t: 'produce', lane: i, val: c.val(r[i], 32) })));
      r.forEach((x, i) => c.m.setLane(d.n, i, 32, x));
      c.P(...LANES.map((i): Effect => ({ t: 'move', from: { k: 'eu', lane: i, slot: 'r' }, to: L(d.n, i), val: c.val(r[i], 32), role: 'dst' })));
    },
  },
  'addv.4s': {
    check: (i) => (i.ops.length === 2 && isVec(i.ops[0], 's') && isVec(i.ops[1], 'v') ? null : '"addv" needs an s register and a vector register'),
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      c.role(d.tok, 'dst', `destination (low 32 bits of v${d.n})`);
      c.role(a.tok, 'src1', 'source vector');
      c.title = 'Add across a vector (horizontal sum)';
      c.pseudo = '{0} = {1}[0] + {1}[1] + {1}[2] + {1}[3]';
      c.explain = `Adds all four 32-bit lanes of v${a.n} together and puts the total in s${d.n}, the name for the lowest 32 bits of v${d.n}. The rest of v${d.n} becomes zero. This collapses four partial sums into one number.`;
      const pre = c.relayout(a.n, '4s');
      if (pre) c.P(pre);
      const av = LANES.map((i) => c.m.getLane(a.n, i, 32));
      const sum = av.reduce((x, y) => x + y, 0n) & M32;
      c.P({ t: 'formula', lane: 0, label: 'add across', template: '{a} + {b} + {c} + {d} = {r}' });
      c.P(...LANES.map((i): Effect => ({ t: 'move', from: L(a.n, i), to: { k: 'eu', lane: 0, slot: 'abcd'[i] }, val: c.val(av[i], 32), role: 'src1' })));
      c.P({ t: 'produce', lane: 0, val: c.val(sum, 32) });
      c.m.V[d.n] = new Uint8Array(16);
      c.m.setLane(d.n, 0, 32, sum);
      const post = c.relayout(d.n, '4s', true);
      c.P(post, { t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: L(d.n, 0), val: c.val(sum, 32), role: 'dst' }, { t: 'zero', v: d.n, fromLane: 1 });
    },
  },
  fmov: {
    check(i) {
      const [d, s] = i.ops;
      const ok = i.ops.length === 2 && isGpr(d) && isVec(s) && ((d.cls === 'w' && s.cls === 's') || (d.cls === 'x' && s.cls === 'd'));
      return ok ? null : '"fmov" is supported only as "fmov w, s" or "fmov x, d" (vector to general register)';
    },
    run(c) {
      const [d, a] = c.ins.ops as RegOp[];
      const bits = d.cls === 'w' ? 32 : 64;
      c.role(d.tok, 'dst', 'destination');
      c.role(a.tok, 'src1', `source (lane 0 of v${a.n})`);
      c.title = 'Copy from a vector register to a general register';
      c.pseudo = '{0} = {1}';
      c.explain = `Copies the ${bits} bits of ${a.text.toLowerCase()} (the bottom of v${a.n}) into ${d.text.toLowerCase()}, bit for bit. Despite the "f", no floating-point maths happens here. It just moves bits from the vector registers to the general-purpose ones.`;
      const v = c.m.getLane(a.n, 0, bits);
      writeGpr(c.m, d, v);
      c.P({ t: 'move', from: L(a.n, 0, bits), to: gprLoc(d), val: c.val(v, bits), role: 'src1' }, d.cls === 'w' ? { t: 'zeroUpper', n: d.n } : null);
    },
  },
  'mov.s': {
    check(i) {
      const [d, s] = i.ops;
      if (i.ops.length !== 2 || !isVec(d, 'v') || d.lane === undefined || !isGpr(s) || s.cls !== 'w') return '"mov" into a vector lane needs "v0.s[0], w8" (or "mov.s v0[0], w8")';
      if (d.lane > 3) return 'A .s vector has lanes 0 to 3';
      return null;
    },
    run(c) {
      const [d, s] = c.ins.ops as RegOp[];
      c.role(d.tok, 'dst', `destination (lane ${d.lane} of v${d.n})`);
      c.role(s.tok, 'src1', 'source');
      c.title = 'Insert into one vector lane';
      c.note = '`mov` into a vector lane is a shorthand for `ins`.';
      c.pseudo = '{0} = {1}';
      c.explain = `Copies ${s.text.toLowerCase()} into lane ${d.lane} of v${d.n}. The other three lanes are unchanged.`;
      const pre = c.relayout(d.n, '4s');
      if (pre) c.P(pre);
      const v = readGpr(c.m, s) & M32;
      c.m.setLane(d.n, d.lane!, 32, v);
      c.P({ t: 'move', from: gprLoc(s), to: L(d.n, d.lane!), val: c.val(v, 32), role: 'src1' });
    },
  },
};
