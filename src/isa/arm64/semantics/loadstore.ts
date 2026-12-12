import type { Effect, Loc } from '../../../core/types';
import type { Instruction, MemOp, RegOp } from '../ast';
import { Ctx, type Handler, abs, addressPhases, fmtImm, gprLoc, isGpr, isVec, readGpr, sgn, writeGpr, writebackPhases } from '../common';

const SIZE: Record<string, number> = { x: 8, w: 4, q: 16 };
const okReg = (r: unknown): r is RegOp => isGpr(r as RegOp) || isVec(r as RegOp, 'q');

/** Moves one register-sized chunk between memory and a register, as effects. Returns the effects. */
function transfer(c: Ctx, r: RegOp, addr: bigint, load: boolean, role: 'dst' | 'dst2' | 'src1' | 'src2', signExtend = false): Effect[] {
  const out: Effect[] = [];
  const size = signExtend ? 4 : SIZE[r.cls];
  if (r.cls === 'q') {
    for (let i = 0; i < 4; i++) {
      const a = addr + BigInt(4 * i);
      const lane: Loc = { k: 'lane', v: r.n, i, bits: 32 };
      const mem: Loc = { k: 'mem', addr: a, size: 4 };
      if (load) {
        const x = c.m.read(a, 4);
        c.m.setLane(r.n, i, 32, x);
        out.push({ t: 'move', from: mem, to: lane, val: c.val(x, 32), role });
      } else {
        const x = c.m.getLane(r.n, i, 32);
        c.m.write(a, 4, x);
        out.push({ t: 'move', from: lane, to: mem, val: c.val(x, 32), role });
      }
    }
    return out;
  }
  const bits = size * 8;
  const mem: Loc = { k: 'mem', addr, size };
  if (load) {
    const raw = c.m.read(addr, size);
    const x = signExtend ? BigInt.asUintN(64, BigInt.asIntN(32, raw)) : raw;
    writeGpr(c.m, r, x);
    out.push({ t: 'move', from: mem, to: gprLoc(r), val: signExtend ? c.val(x, 64) : c.val(x, bits), role });
    if (r.cls === 'w' && !r.zr) out.push({ t: 'zeroUpper', n: r.n });
  } else {
    const x = readGpr(c.m, r);
    c.m.write(addr, size, x);
    out.push({ t: 'move', from: gprLoc(r), to: mem, val: c.val(x, bits), role });
  }
  return out;
}

const offText = (m: MemOp): string => `${m.base.text.toLowerCase()} ${sgn(m.off)} ${fmtImm(abs(m.off))}`;

/** `ldr`/`str` and their unscaled-offset twins `ldur`/`stur`; `ldrsw` loads 32 bits and sign-extends them to 64. */
function single(load: boolean, name: string, signExtend = false): Handler {
  return {
    check(i: Instruction) {
      const [d, m] = i.ops;
      if (i.ops.length !== 2 || !okReg(d) || m?.k !== 'mem') return `"${name}" needs a register and a memory operand like [x0, #8]`;
      if (signExtend && (d as RegOp).cls !== 'x') return `"${name}" loads into an x register`;
      return null;
    },
    run(c) {
      const [d, mo] = c.ins.ops as [RegOp, MemOp];
      const size = signExtend ? 4 : SIZE[d.cls];
      const { addr, base } = addressPhases(c, mo);
      c.mem = { addr, size, write: !load };
      c.role(d.tok, load ? 'dst' : 'src1', load ? 'destination' : 'value to store');
      const pre = d.cls === 'q' ? c.relayout(d.n, '4s', load) : null;
      if (pre) c.P(pre);
      const eff = transfer(c, d, addr, load, load ? 'dst' : 'src1', signExtend);
      if (mo.mode === 'pre') {
        writeGpr(c.m, mo.base, addr);
        c.P(...eff, { t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(mo.base), val: c.val(addr, 64), role: 'addr' });
      } else c.P(...eff);
      if (mo.mode === 'post') writebackPhases(c, mo, (base + mo.off) & 0xffffffffffffffffn, false);
      const bn = mo.base.text.toLowerCase();
      const ix = mo.index;
      const ixText = ix ? `${ix.reg.text.toLowerCase()}${ix.extend !== 'lsl' ? ` ${ix.extend}` : ''}${ix.shift ? ` << ${ix.shift}` : ''}` : '';
      const off = ix ? `+ ${ixText}` : mo.lo12 ? `:lo12:${mo.lo12}` : `${sgn(mo.off)} ${fmtImm(abs(mo.off))}`;
      const where = ix ? `${bn} + ${ixText}` : mo.mode === 'post' ? `the address in ${bn}` : mo.off === 0n && !mo.lo12 ? `the address in ${bn}` : mo.lo12 ? `${bn} + ${fmtImm(mo.off)} (the low 12 bits of \`${mo.lo12}\`'s address)` : offText(mo);
      const pointer = mo.mode === 'post' ? ` Afterwards it adds ${mo.off} to ${bn}, so ${bn} points at the next chunk: a pointer walking through an array.` : '';
      if (load) {
        c.title = signExtend ? 'Load 32 bits and sign-extend to 64' : mo.mode === 'post' ? 'Load from memory, then advance the pointer' : mo.mode === 'pre' ? 'Advance the pointer, then load from memory' : 'Load from memory';
        c.pseudo = mo.mode === 'post' ? `{0} = mem${size * 8}[{1b}];   {1b} = {1b} ${sgn(mo.off)} ${fmtImm(abs(mo.off))}` : `{0} = mem${size * 8}[{1b}${mo.off !== 0n || ix ? ` ${off}` : ''}]`;
        c.explain =
          `Reads ${size} bytes from memory at ${where} into ${d.text.toLowerCase()}.` +
          (d.cls === 'q' ? ` q${d.n} is the whole 128-bit v${d.n}, so this loads four 32-bit ints in one go.` : '') +
          (signExtend ? ` The 32-bit value is sign-extended: its top bit is copied into the upper 32 bits of x${d.n}, so a negative int stays negative as a 64-bit value.` : '') +
          (d.cls === 'w' ? ` Loading into ${d.text.toLowerCase()} fills the low 32 bits of x${d.n} and clears the rest.` : '') +
          pointer;
      } else {
        c.title = mo.mode === 'post' ? 'Store to memory, then advance the pointer' : mo.mode === 'pre' ? 'Advance the pointer, then store to memory' : 'Store to memory';
        c.pseudo = mo.mode === 'post' ? `mem${size * 8}[{1b}] = {0};   {1b} = {1b} ${sgn(mo.off)} ${fmtImm(abs(mo.off))}` : `mem${size * 8}[{1b}${mo.off !== 0n || ix ? ` ${off}` : ''}] = {0}`;
        c.explain = `Writes the ${size} bytes of ${d.text.toLowerCase()} to memory at ${where}.` + (d.cls === 'q' ? ' q' + d.n + ' is the whole 128-bit vector register, so this stores four 32-bit ints at once.' : '') + pointer;
      }
    },
  };
}

function pair(load: boolean): Handler {
  return {
    check(i) {
      const [a, b, m] = i.ops;
      if (i.ops.length !== 3 || !okReg(a) || !okReg(b) || a.cls !== (b as RegOp).cls || m?.k !== 'mem' || m.index) {
        return `"${i.mnem}" needs two registers of the same kind and a memory operand like [sp, #16]`;
      }
      return null;
    },
    run(c) {
      const [r1, r2, mo] = c.ins.ops as [RegOp, RegOp, MemOp];
      const size = SIZE[r1.cls];
      const { addr, base } = addressPhases(c, mo);
      c.mem = { addr, size: size * 2, write: !load };
      c.role(r1.tok, load ? 'dst' : 'src1', load ? 'first destination' : 'first value to store');
      c.role(r2.tok, load ? 'dst2' : 'src2', load ? 'second destination' : 'second value to store');
      const pre = r1.cls === 'q' ? [c.relayout(r1.n, '4s', load), c.relayout(r2.n, '4s', load)] : [];
      c.P(...pre);
      const eff = [...transfer(c, r1, addr, load, load ? 'dst' : 'src1'), ...transfer(c, r2, addr + BigInt(size), load, load ? 'dst2' : 'src2')];
      if (mo.mode === 'pre') {
        writeGpr(c.m, mo.base, addr);
        c.P(...eff, { t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(mo.base), val: c.val(addr, 64), role: 'addr' });
      } else c.P(...eff);
      if (mo.mode === 'post') writebackPhases(c, mo, (base + mo.off) & 0xffffffffffffffffn, false);
      const bn = mo.base.text.toLowerCase();
      const frame = mo.base.sp && r1.text.toLowerCase() === 'x29' && r2.text.toLowerCase() === 'x30';
      const n1 = r1.text.toLowerCase();
      const n2 = r2.text.toLowerCase();
      const bits = size * 8;
      if (!load) {
        c.title = 'Store a pair of registers';
        c.pseudo = mo.mode === 'pre' ? `{2b} = {2b} − ${abs(mo.off)};   mem${bits}[{2b}] = {0};   mem${bits}[{2b} + ${size}] = {1}` : mo.mode === 'post' ? `mem${bits}[{2b}] = {0};   mem${bits}[{2b} + ${size}] = {1};   {2b} = {2b} + ${mo.off}` : `mem${bits}[{2b} + ${mo.off}] = {0};   mem${bits}[{2b} + ${mo.off} + ${size}] = {1}`;
        c.explain =
          (mo.mode === 'pre' ? `First moves ${bn} by ${mo.off} (the "!" means "update ${bn} before using it"), then stores` : 'Stores') +
          ` ${n1} and ${n2} side by side at that address.` +
          (frame ? ' This is the standard function prologue: it saves the caller\'s frame pointer (x29) and the return address (x30) on the stack.' : '');
      } else if (r1.cls === 'q') {
        c.title = 'Load a pair of vector registers';
        c.pseudo = '{0} = mem128[{2b} + off];   {1} = mem128[{2b} + off + 16]';
        c.explain = `Reads 32 bytes in a row (eight 32-bit ints) starting at ${offText(mo)}. The first four go into v${r1.n}, the next four into v${r2.n}: two full vector registers in one instruction.`;
      } else {
        c.title = 'Load a pair of registers';
        c.pseudo = mo.mode === 'post' ? `{0} = mem${bits}[{2b}];   {1} = mem${bits}[{2b} + ${size}];   {2b} = {2b} + ${mo.off}` : `{0} = mem${bits}[{2b} + ${mo.off}];   {1} = mem${bits}[{2b} + ${mo.off} + ${size}]`;
        c.explain = `Loads two ${bits}-bit values from memory into ${n1} and ${n2}` + (mo.mode === 'post' ? `, then adds ${mo.off} to ${bn}.` : '.') + (frame ? ' This is the standard function epilogue: it restores x29 and x30 and pops the stack frame.' : '');
      }
    },
  };
}

export const loadstoreHandlers: Record<string, Handler> = { ldr: single(true, 'ldr'), str: single(false, 'str'), ldur: single(true, 'ldur'), stur: single(false, 'stur'), ldrsw: single(true, 'ldrsw', true), ldp: pair(true), stp: pair(false) };
