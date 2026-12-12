import type { Effect, Loc } from '../../../core/types';
import { laneShape } from '../../../core/lanes';
import { arrOf, laneVal, permute, show } from '../../vector';
import type { Instruction, MemOp, RegOp } from '../ast';
import { Ctx, type Handler, abs, addressPhases, fmtImm, gprLoc, isGpr, isVec, mask, readGpr, sgn, writeGpr, writebackPhases } from '../common';

const SIZE: Record<string, number> = { x: 8, w: 4, q: 16, d: 8, s: 4, h: 2, b: 1 };
const okReg = (r: unknown): r is RegOp => isGpr(r as RegOp) || (isVec(r as RegOp) && (r as RegOp).cls !== 'v');
const isFp = (r: RegOp): boolean => r.cls !== 'x' && r.cls !== 'w';

/** A narrow load: how many bytes, and whether the top bit is copied into the rest of the register. */
interface Narrow {
  size: 1 | 2 | 4;
  signed: boolean;
}

/** How a vector register is shown while `r` is loaded or stored: as it is now when that fits, else as plain integers. */
function viewOf(c: Ctx, r: RegOp, load: boolean): string {
  const bits = r.cls === 'q' ? 32 : SIZE[r.cls] * 8;
  const now = laneShape(c.m.arr[r.n]);
  // Memory is shown in 4-byte cells, so a whole register is never stored in narrower lanes than that.
  if (!load && (r.cls === 'q' ? now.bits >= 32 : now.bits === bits)) return c.m.arr[r.n];
  return arrOf(bits);
}

/** Moves one register-sized chunk between memory and a register, as effects. Returns the effects. */
function transfer(c: Ctx, r: RegOp, addr: bigint, load: boolean, role: 'dst' | 'dst2' | 'src1' | 'src2', narrow?: Narrow): Effect[] {
  const out: Effect[] = [];
  const size = narrow?.size ?? SIZE[r.cls];
  if (isFp(r)) {
    const { bits, float } = laneShape(c.m.arr[r.n]);
    const count = Math.max(1, (size * 8) / bits);
    if (load) c.m.V[r.n] = new Uint8Array(16);
    for (let i = 0; i < count; i++) {
      const step = bits / 8;
      const a = addr + BigInt(i * step);
      const lane: Loc = { k: 'lane', v: r.n, i, bits };
      const mem: Loc = { k: 'mem', addr: a, size: step };
      if (load) {
        const x = c.m.read(a, step);
        c.m.setLane(r.n, i, bits, x);
        out.push({ t: 'move', from: mem, to: lane, val: laneVal(c, x, bits, float), role });
      } else {
        const x = c.m.getLane(r.n, i, bits);
        c.m.write(a, step, x);
        out.push({ t: 'move', from: lane, to: mem, val: laneVal(c, x, bits, float), role });
      }
    }
    // A load narrower than the register clears the rest of it.
    if (load && r.cls !== 'q') out.push({ t: 'zero', v: r.n, fromByte: size });
    return out;
  }
  const bits = size * 8;
  const mem: Loc = { k: 'mem', addr, size };
  if (load) {
    const raw = c.m.read(addr, size);
    const wide = r.cls === 'x' ? 64 : 32;
    const x = narrow?.signed ? BigInt.asUintN(wide, BigInt.asIntN(bits, raw)) : raw;
    writeGpr(c.m, r, x);
    out.push({ t: 'move', from: mem, to: gprLoc(r), val: c.val(x, wide), role });
    if (r.cls === 'w' && !r.zr) out.push({ t: 'zeroUpper', n: r.n });
  } else {
    const x = readGpr(c.m, r) & mask(bits);
    c.m.write(addr, size, x);
    out.push({ t: 'move', from: gprLoc(r), to: mem, val: c.val(x, bits), role });
  }
  return out;
}

const offText = (m: MemOp): string => `${m.base.text.toLowerCase()} ${sgn(m.off)} ${fmtImm(abs(m.off))}`;

/** `ldr`/`str` and their unscaled-offset twins `ldur`/`stur`, plus the forms that move a byte, a halfword or a signed word. */
function single(load: boolean, name: string, narrow?: Narrow): Handler {
  return {
    check(i: Instruction) {
      const [d, m] = i.ops;
      if (i.ops.length !== 2 || !okReg(d) || m?.k !== 'mem') return `"${name}" needs a register and a memory operand like [x0, #8]`;
      if (narrow && !isGpr(d)) return `"${name}" needs an x or w register`;
      if (narrow?.signed && narrow.size === 4 && (d as RegOp).cls !== 'x') return `"${name}" loads into an x register`;
      if (narrow && !narrow.signed && (d as RegOp).cls !== 'w') return `"${name}" needs a w register`;
      return null;
    },
    run(c) {
      const [d, mo] = c.ins.ops as [RegOp, MemOp];
      const size = narrow?.size ?? SIZE[d.cls];
      const signExtend = !!narrow?.signed;
      const wide = d.cls === 'x' ? 64 : 32;
      const { addr, base } = addressPhases(c, mo);
      c.mem = { addr, size, write: !load };
      c.role(d.tok, load ? 'dst' : 'src1', load ? 'destination' : 'value to store');
      if (isFp(d)) show(c, d.n, viewOf(c, d, load), load);
      const eff = transfer(c, d, addr, load, load ? 'dst' : 'src1', narrow);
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
        c.title = signExtend ? `Load ${size * 8} bits and sign-extend to ${wide}` : narrow ? `Load ${size === 1 ? 'a byte' : 'a halfword'}` : mo.mode === 'post' ? 'Load from memory, then advance the pointer' : mo.mode === 'pre' ? 'Advance the pointer, then load from memory' : 'Load from memory';
        c.pseudo = mo.mode === 'post' ? `{0} = ${signExtend ? 'sign_extend ' : ''}mem${size * 8}[{1b}];   {1b} = {1b} ${sgn(mo.off)} ${fmtImm(abs(mo.off))}` : `{0} = ${signExtend ? 'sign_extend ' : ''}mem${size * 8}[{1b}${mo.off !== 0n || ix ? ` ${off}` : ''}]`;
        c.explain =
          `Reads ${size === 1 ? '1 byte' : `${size} bytes`} from memory at ${where} into ${d.text.toLowerCase()}.` +
          (d.cls === 'q' ? ` q${d.n} is the whole 128-bit v${d.n}, so this loads four 32-bit ints in one go.` : '') +
          (signExtend ? ` The ${size * 8}-bit value is sign-extended: its top bit is copied into all the higher bits of ${d.text.toLowerCase()}, so a negative number stays negative as a ${wide}-bit value.` : '') +
          (isFp(d) && d.cls !== 'q' ? ` ${d.text.toLowerCase()} is the lowest ${size * 8} bits of v${d.n}; the rest of v${d.n} is cleared.` : '') +
          (narrow && !signExtend ? ` The bits above the lowest ${size * 8} are filled with zeros.` : '') +
          (d.cls === 'w' && !narrow ? ` Loading into ${d.text.toLowerCase()} fills the low 32 bits of x${d.n} and clears the rest.` : '') +
          pointer;
      } else {
        c.title = mo.mode === 'post' ? 'Store to memory, then advance the pointer' : mo.mode === 'pre' ? 'Advance the pointer, then store to memory' : 'Store to memory';
        c.pseudo = mo.mode === 'post' ? `mem${size * 8}[{1b}] = {0};   {1b} = {1b} ${sgn(mo.off)} ${fmtImm(abs(mo.off))}` : `mem${size * 8}[{1b}${mo.off !== 0n || ix ? ` ${off}` : ''}] = {0}`;
        c.explain = (narrow ? `Writes the lowest ${size === 1 ? 'byte' : '2 bytes'} of ${d.text.toLowerCase()} to memory at ${where}.` : `Writes the ${size} bytes of ${d.text.toLowerCase()} to memory at ${where}.`) + (d.cls === 'q' ? ' q' + d.n + ' is the whole 128-bit vector register, so this stores four 32-bit ints at once.' : '') + pointer;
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
      if (isFp(r1)) for (const r of [r1, r2]) show(c, r.n, viewOf(c, r, load), load);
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
      } else if (isFp(r1) && r1.cls !== 'q') {
        c.title = 'Load a pair of registers';
        c.pseudo = `{0} = mem${bits}[{2b} + off];   {1} = mem${bits}[{2b} + off + ${size}]`;
        c.explain = `Loads two ${bits}-bit values from memory into ${n1} and ${n2}, the lowest bits of v${r1.n} and v${r2.n}; the rest of those registers is cleared.`;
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

/** `ld1r`: one element from memory, repeated in every lane. */
const ld1r: Handler = {
  check(i) {
    const [d, m] = i.ops;
    return i.ops.length === 2 && d.k === 'reg' && d.cls === 'v' && d.arr && m.k === 'mem' && !m.index ? null : '"ld1r" needs a vector register list like { v0.4s } and an address';
  },
  run(c) {
    const [d, mo] = c.ins.ops as [RegOp, MemOp];
    const bits = { b: 8, h: 16, s: 32, d: 64 }[d.arr!.slice(-1) as 'b' | 'h' | 's' | 'd'];
    const n = parseInt(d.arr!, 10);
    const { addr, base } = addressPhases(c, mo);
    c.mem = { addr, size: bits / 8, write: false };
    c.role(d.tok, 'dst', 'destination (every lane)');
    const x = c.m.read(addr, bits / 8);
    const item = { from: { k: 'mem' as const, addr, size: bits / 8 }, val: laneVal(c, x, bits) };
    permute(c, { d: d.n, arr: arrOf(bits), items: Array.from({ length: n }, () => item), clear: true });
    if (mo.mode === 'post') writebackPhases(c, mo, (base + mo.off) & 0xffffffffffffffffn, false);
    c.title = 'Load one value into every lane';
    c.pseudo = `{0}[i] = mem${bits}[{1b}]     for every lane`;
    c.explain = `Reads one ${bits}-bit value from memory and repeats it in all ${n} lanes of v${d.n}. Compilers use it to set up a constant or an argument for a vector loop.`;
  },
};

const byte: Narrow = { size: 1, signed: false };
const half: Narrow = { size: 2, signed: false };
const sbyte: Narrow = { size: 1, signed: true };
const shalf: Narrow = { size: 2, signed: true };
const sword: Narrow = { size: 4, signed: true };

export const loadstoreHandlers: Record<string, Handler> = {
  ...Object.fromEntries(['ldr', 'ldur'].map((n) => [n, single(true, n)])),
  ...Object.fromEntries(['str', 'stur'].map((n) => [n, single(false, n)])),
  ...Object.fromEntries(
    ([['ldrb', byte], ['ldurb', byte], ['ldrh', half], ['ldurh', half], ['ldrsb', sbyte], ['ldursb', sbyte], ['ldrsh', shalf], ['ldursh', shalf], ['ldrsw', sword], ['ldursw', sword]] as const).map(([n, w]) => [n, single(true, n, w)]),
  ),
  ...Object.fromEntries(([['strb', byte], ['sturb', byte], ['strh', half], ['sturh', half]] as const).map(([n, w]) => [n, single(false, n, w)])),
  ld1r,
  ldp: pair(true),
  stp: pair(false),
};
