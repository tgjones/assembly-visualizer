import type { ImmOp, MemOp, RegOp } from '../ast';
import { type Handler, addressPhases, bitsOf, gprLoc, immFits, isGpr, lower, source, writeGpr } from '../common';
import { fmtImm } from '../../trace';

export const moveHandlers: Record<string, Handler> = {
  mov: {
    check(i) {
      const [d, s] = i.ops;
      if (i.ops.length !== 2 || (d.k !== 'mem' && !isGpr(d)) || s.k === 'target') return '"mov" needs a register or memory destination and a source';
      if (d.k === 'mem' && s.k === 'mem') return '"mov" cannot copy from memory to memory';
      const bits = d.k === 'mem' ? d.size * 8 : bitsOf(d as RegOp);
      if (bits > 64 || (s.k === 'mem' && s.size * 8 !== bits) || (s.k === 'reg' && (!isGpr(s) || bitsOf(s) !== bits))) return 'The two operands of "mov" must be the same size';
      // Only a move into a 64-bit register can hold a 64-bit constant.
      if (s.k === 'imm' && !immFits(s.v, bits) && !(d.k === 'reg' && bits === 64)) return `The constant ${s.v} does not fit in ${bits} bits`;
      return null;
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp | MemOp, RegOp | ImmOp | MemOp];
      const bits = bitsOf(d);
      c.role(d.tok, 'dst', 'destination');
      if (d.k === 'mem') {
        const addr = addressPhases(c, d);
        const src = source(c, s, bits);
        c.role(s.tok, 'src1', 'value to store');
        c.mem = { addr, size: d.size, write: true };
        c.m.write(addr, d.size, src.v);
        c.title = 'Store to memory';
        c.pseudo = '{0} = {1}';
        c.explain = `Writes the ${d.size} bytes of ${s.k === 'imm' ? `the constant ${fmtImm(s.v)}` : lower(s)} to memory.`;
        c.P({ t: 'move', from: src.from, to: { k: 'mem', addr, size: d.size }, val: src.val, role: 'src1' });
        return;
      }
      const src = source(c, s, bits);
      c.role(s.tok, s.k === 'mem' ? 'addr' : 'src1', s.k === 'mem' ? 'memory to read' : 'source');
      writeGpr(c.m, d, src.v);
      c.pseudo = '{0} = {1}';
      if (s.k === 'mem') {
        c.title = 'Load from memory';
        c.explain = `Reads ${s.size} bytes from memory into ${lower(d)}.`;
      } else if (s.k === 'imm') {
        c.title = 'Put a constant in a register';
        c.explain = `Writes the constant ${fmtImm(s.v)} into ${lower(d)}. The constant is part of the instruction, so no memory is read.`;
      } else {
        c.title = 'Copy a register';
        c.explain = `Copies the value in ${lower(s)} into ${lower(d)}. ${lower(s)} itself is unchanged.`;
      }
      if (bits === 32) c.explain += ` Writing a 32-bit register also clears the upper 32 bits of the 64-bit one.`;
      c.P({ t: 'move', from: src.from, to: gprLoc(d), val: src.val, role: 'src1' }, bits === 32 ? { t: 'zeroUpper', n: d.n } : null);
    },
  },
};
