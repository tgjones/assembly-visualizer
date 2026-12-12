import type { Loc } from '../../../core/types';
import type { ImmOp, MemOp, RegOp } from '../ast';
import { type Handler, addressPhases, bitsOf, gprLoc, immFits, isGpr, lower, source, toRegister } from '../common';
import { fmtImm } from '../../trace';

const mov: Handler = {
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
    if (bits < 32) c.explain += ` Only the lowest ${bits} bits of the full register change.`;
    c.P(toRegister(c, d, src.from, src.val, 'src1'), bits === 32 ? { t: 'zeroUpper', n: d.n } : null);
  },
};

/** `movzx`, `movsx` and `movsxd`: copy a narrow value into a wider register, filling the new bits with zeros or the sign. */
function widen(name: 'movzx' | 'movsx' | 'movsxd'): Handler {
  const signed = name !== 'movzx';
  return {
    check(i) {
      const [d, s] = i.ops;
      const from = s?.k === 'reg' && s.cls !== 'xmm' ? bitsOf(s) : s?.k === 'mem' ? s.size * 8 : 0;
      const narrow = name === 'movsxd' ? from === 32 : from === 8 || from === 16;
      return i.ops.length === 2 && d.k === 'reg' && d.cls !== 'xmm' && narrow && from < bitsOf(d) ? null : name === 'movsxd' ? '"movsxd" needs a 64-bit register and a 32-bit register or "dword ptr" memory' : `"${name}" needs a register and a narrower register or memory`;
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, RegOp | MemOp];
      const from = bitsOf(s);
      const bits = bitsOf(d);
      c.role(d.tok, 'dst', 'destination');
      const src = source(c, s, from);
      c.role(s.tok, s.k === 'mem' ? 'addr' : 'src1', s.k === 'mem' ? 'memory to read' : 'source');
      const wide = c.val(signed ? BigInt.asIntN(from, src.v) : src.v, bits);
      c.title = `Widen ${signed ? 'a signed' : 'an unsigned'} ${from}-bit number to ${bits} bits`;
      c.pseudo = `{0} = ${signed ? 'sign' : 'zero'}_extend({1})`;
      c.explain = `${s.k === 'mem' ? `Reads ${from / 8} byte${from > 8 ? 's' : ''} from memory` : `Takes ${lower(s)}`} and ${signed ? `copies its sign bit into the upper ${bits - from} bits of ${lower(d)}, so that a negative number stays negative.` : `fills the upper ${bits - from} bits of ${lower(d)} with zeros, so the number stays the same.`}${bits === 32 ? ' Writing a 32-bit register also clears the upper 32 bits of the 64-bit one.' : ''}`;
      c.P({ t: 'formula', lane: 0, label: signed ? 'sign extend' : 'zero extend', template: `${bits}-bit {a} = {r}` });
      c.P({ t: 'move', from: src.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: src.val, role: 'src1' });
      c.P({ t: 'produce', lane: 0, val: wide });
      c.P(toRegister(c, d, { k: 'eu', lane: 0, slot: 'r' }, wide, 'dst'), bits === 32 ? { t: 'zeroUpper', n: d.n } : null);
    },
  };
}

export const moveHandlers: Record<string, Handler> = {
  mov,
  movabs: mov,
  movzx: widen('movzx'),
  movsx: widen('movsx'),
  movsxd: widen('movsxd'),
  lea: {
    check(i) {
      const [d, s] = i.ops;
      return i.ops.length === 2 && d.k === 'reg' && (d.cls === 'r64' || d.cls === 'r32') && s.k === 'mem' ? null : '"lea" needs a 32-bit or 64-bit register and an address';
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, MemOp];
      const bits = bitsOf(d);
      c.role(d.tok, 'dst', 'destination');
      const addr = addressPhases(c, s);
      c.role(s.tok, 'src1', 'address to compute');
      c.title = 'Compute an address';
      c.pseudo = '{0} = address of {1}';
      c.explain = `Works out the address inside the brackets and puts the address itself in ${lower(d)}. No memory is read. Compilers use it to make pointers, and also for simple arithmetic.`;
      // With more than one term the execution unit has just added them up; otherwise the value comes straight from its one source.
      const summed = c.phases.length > 0;
      const from: Loc = summed ? { k: 'eu', lane: 0, slot: 'r' } : s.base && s.rip === undefined ? gprLoc(s.base) : { k: 'imm', tok: s.tok };
      c.P(toRegister(c, d, from, c.val(addr, bits), 'dst'), bits === 32 ? { t: 'zeroUpper', n: d.n } : null);
    },
  },
};
