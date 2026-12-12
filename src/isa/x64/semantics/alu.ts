import { mask } from '../../../core/machine';
import type { Effect, Flags, Loc, Val } from '../../../core/types';
import { fmtImm, hex } from '../../trace';
import type { ImmOp, Instruction, MemOp, RegOp } from '../ast';
import { RCX } from '../registers';
import { type Ctx, type Handler, addressPhases, bitsOf, gprLoc, immFits, isGpr, lower, source, toRegister, writeGpr } from '../common';

type Kind = 'add' | 'adc' | 'sub' | 'sbb' | 'cmp' | 'and' | 'or' | 'test' | 'xor' | 'inc' | 'dec' | 'neg' | 'shl' | 'shr' | 'sar' | 'rol' | 'ror';

/** PF is 1 when the lowest byte of a result has an even number of 1 bits. */
const parity = (r: bigint): number => ((r & 0xffn).toString(2).split('1').length % 2 === 1 ? 1 : 0);
/** ZF, SF and PF of a result; CF and OF as given. */
export const flagsOf = (r: bigint, bits: number, cf: boolean, of: boolean): Flags => ({ n: Number((r >> BigInt(bits - 1)) & 1n), z: r === 0n ? 1 : 0, c: cf ? 1 : 0, v: of ? 1 : 0, p: parity(r) });

export function addFlags(a: bigint, b: bigint, bits: number, carry = 0n): { r: bigint; f: Flags } {
  const r = (a + b + carry) & mask(bits);
  const overflow = BigInt.asIntN(bits, r) !== BigInt.asIntN(bits, a) + BigInt.asIntN(bits, b) + carry;
  return { r, f: flagsOf(r, bits, a + b + carry > mask(bits), overflow) };
}
/** CF after a subtraction is the borrow: it is set when `a` is below `b` as unsigned numbers. */
export function subFlags(a: bigint, b: bigint, bits: number, borrow = 0n): { r: bigint; f: Flags } {
  const r = (a - b - borrow) & mask(bits);
  const overflow = BigInt.asIntN(bits, r) !== BigInt.asIntN(bits, a) - BigInt.asIntN(bits, b) - borrow;
  return { r, f: flagsOf(r, bits, a < b + borrow, overflow) };
}

export const flagText = (f: Flags): string => `CF${f.c} ZF${f.z} SF${f.n} OF${f.v} PF${f.p ?? 0}`;
/** The flags as the value that travels to the flags register. */
export const flagVal = (f: Flags): Val => ({ raw: BigInt((f.p ?? 0) * 16 + f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 5, kind: 'flags', text: flagText(f) });

/** Writes the flags; `from` is where the value that travels to the flags register starts. */
export function flagEffects(c: Ctx, f: Flags, from: Loc = { k: 'eu', lane: 0, slot: 'r' }): Effect[] {
  c.m.flags = f;
  c.flagsOut = true;
  return [{ t: 'move', from, to: { k: 'flags' }, val: flagVal(f), role: 'flags' }, { t: 'flags', mode: 'write', flags: f }];
}

/** The effects that end an instruction: the result to its destination (unless discarded) and the flags. */
function finish(c: Ctx, d: RegOp | null, mem: { addr: bigint; size: number } | null, val: Val, f: Flags): void {
  const out: Effect[] = [];
  const from: Loc = { k: 'eu', lane: 0, slot: 'r' };
  if (d) {
    out.push(toRegister(c, d, from, val, 'dst'));
    if (d.cls === 'r32') out.push({ t: 'zeroUpper', n: d.n });
  } else if (mem) {
    c.m.write(mem.addr, mem.size, val.raw);
    c.mem = { ...mem, write: true };
    out.push({ t: 'move', from, to: { k: 'mem', ...mem }, val, role: 'dst' });
  }
  c.P(...out, ...flagEffects(c, f, from));
}

const SYM: Record<Kind, string> = { add: '+', adc: '+', sub: '−', sbb: '−', cmp: '−', and: '&', or: '|', test: '&', xor: '^', inc: '+', dec: '−', neg: '−', shl: '<<', shr: '>>', sar: '>>', rol: 'rol', ror: 'ror' };
const TITLE: Record<Kind, string> = { add: 'Add', adc: 'Add with carry', sub: 'Subtract', sbb: 'Subtract with borrow', neg: 'Negate', sar: 'Shift right, keeping the sign', rol: 'Rotate left', ror: 'Rotate right', cmp: 'Compare', and: 'Bitwise AND', or: 'Bitwise OR', test: 'Test bits', xor: 'Bitwise exclusive OR', inc: 'Add one', dec: 'Subtract one', shl: 'Shift left', shr: 'Shift right' };

function checkBinary(kind: Kind) {
  return (i: Instruction): string | null => {
    const [d, s] = i.ops;
    if (i.ops.length !== 2 || (d.k !== 'mem' && !isGpr(d)) || s.k === 'target') return `"${i.mnem}" needs a register or memory destination and a source`;
    if (d.k === 'mem' && s.k === 'mem') return `"${i.mnem}" takes only one memory operand`;
    const bits = d.k === 'mem' ? d.size * 8 : bitsOf(d as RegOp);
    if (bits > 64 || (s.k === 'mem' && s.size * 8 !== bits) || (s.k === 'reg' && (!isGpr(s) || bitsOf(s) !== bits))) return `The two operands of "${i.mnem}" must be the same size`;
    if (s.k === 'imm' && !immFits(s.v, bits)) return `The constant ${s.v} does not fit this ${kind} instruction`;
    return null;
  };
}

/** `add`, `sub`, `and`, `xor` change their first operand; `cmp` and `test` keep only the flags. */
function binary(kind: Kind): Handler {
  const discard = kind === 'cmp' || kind === 'test';
  return {
    check: checkBinary(kind),
    run(c) {
      const [dOp, sOp] = c.ins.ops as [RegOp | MemOp, RegOp | ImmOp | MemOp];
      const bits = bitsOf(dOp);
      let addr: bigint | null = null;
      let a: { v: bigint; from: Loc; val: Val };
      if (dOp.k === 'mem') {
        addr = addressPhases(c, dOp);
        c.mem = { addr, size: dOp.size, write: false };
        const v = c.m.read(addr, dOp.size);
        a = { v, from: { k: 'mem', addr, size: dOp.size }, val: c.val(v, bits) };
      } else a = source(c, dOp, bits);
      const b = source(c, sOp, bits);
      const bitwise = kind === 'and' || kind === 'or' || kind === 'test' || kind === 'xor';
      const mk = (raw: bigint): Val => {
        const v = c.val(raw, bits);
        if (bitwise && raw >= 256n) v.text = hex(raw);
        return v;
      };
      const carry = kind === 'adc' || kind === 'sbb' ? BigInt(c.m.flags.c) : 0n;
      if (kind === 'adc' || kind === 'sbb') c.flagsIn = true;
      let r: bigint;
      let f: Flags;
      if (bitwise) {
        r = kind === 'xor' ? a.v ^ b.v : kind === 'or' ? a.v | b.v : a.v & b.v;
        f = flagsOf(r, bits, false, false);
      } else ({ r, f } = kind === 'add' || kind === 'adc' ? addFlags(a.v, b.v, bits, carry) : subFlags(a.v, b.v, bits, carry));

      c.role(dOp.tok, discard ? 'src1' : 'dst', discard ? 'first value' : 'source 1 and destination');
      c.role(sOp.tok, 'src2', discard ? 'second value' : 'source 2');
      const A = lower(dOp);
      const B = sOp.k === 'imm' ? fmtImm(sOp.v) : lower(sOp);
      c.title = TITLE[kind];
      const plusCarry = kind === 'adc' || kind === 'sbb' ? ` ${SYM[kind]} CF` : '';
      c.pseudo = discard ? `flags = ${kind === 'cmp' ? 'compare' : 'test'}({0}, {1})` : `{0} = {0} ${SYM[kind]} {1}${plusCarry};   flags = facts about the result`;
      const fromMem = sOp.k === 'mem' ? ' The second operand is read from memory by this same instruction.' : '';
      switch (kind) {
        case 'add':
        case 'sub':
          c.explain = `${A} = ${A} ${SYM[kind]} ${B}. The first operand is both an input and where the result goes. It also sets the flags.${fromMem}`;
          break;
        case 'adc':
        case 'sbb':
          c.explain = `${A} = ${A} ${SYM[kind]} ${B} ${SYM[kind]} CF, where CF is ${carry}. It takes in the ${kind === 'adc' ? 'carry' : 'borrow'} of the instruction before, which is how numbers wider than one register are ${kind === 'adc' ? 'added' : 'subtracted'}, the low half first.`;
          break;
        case 'and': {
          const tz = sOp.k !== 'imm' || b.v === 0n ? 0 : [...b.v.toString(2)].reverse().indexOf('1');
          c.explain = `Keeps only the bits of ${A} that are also 1 in ${B}.${tz > 0 ? ` The low ${tz} bits of the mask are 0, so this also rounds down to a multiple of ${2 ** tz}.` : ''}${fromMem}`;
          break;
        }
        case 'or':
          c.explain = `Sets each bit of ${A} to 1 where it is 1 in ${A} or in ${B}, so the result is 0 only when both are 0.${fromMem}`;
          break;
        case 'xor':
          c.explain =
            sOp.k === 'reg' && dOp.k === 'reg' && sOp.n === dOp.n
              ? `Anything XORed with itself is 0, so this sets ${A} to 0. Compilers use it because it is shorter than "mov ${A}, 0".${bits === 32 ? ' Writing the 32-bit register clears the whole 64-bit one.' : ''}`
              : `Sets each bit of ${A} to 1 where ${A} and ${B} differ.${fromMem}`;
          break;
        case 'cmp':
          c.explain = `Computes ${A} − ${B} only to set the flags, then throws the result away. The conditional jump after it reads those flags.${fromMem}`;
          break;
        case 'test':
          c.explain = `Computes ${A} & ${B} only to set the flags, then throws the result away.${sOp.k === 'reg' && dOp.k === 'reg' && sOp.n === dOp.n ? ` With the same register twice this asks whether ${A} is zero or negative.` : ' ZF = 1 means none of those bits were set.'}`;
          break;
      }
      if (bits < 32 && !discard) c.explain += ` Only the lowest ${bits} bits of the full register change.`;
      c.m.flagsFrom = { text: c.ins.text, kind: kind === 'cmp' ? 'cmp' : 'result', a: a.v, b: b.v, r, bits };
      c.P({ t: 'formula', lane: 0, label: TITLE[kind].toLowerCase(), template: `{a} ${SYM[kind]} {b}${plusCarry ? `${plusCarry === ' + CF' ? ' +' : ' −'} ${carry}` : ''} = {r}${discard ? '   (result discarded)' : ''}` });
      c.P(
        { t: 'move', from: a.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: mk(a.v), role: 'src1' },
        { t: 'move', from: b.from, to: { k: 'eu', lane: 0, slot: 'b' }, val: sOp.k === 'imm' ? b.val : mk(b.v), role: 'src2' },
      );
      c.P({ t: 'produce', lane: 0, val: mk(r) });
      finish(c, !discard && dOp.k === 'reg' ? dOp : null, !discard && dOp.k === 'mem' ? { addr: addr!, size: dOp.size } : null, mk(r), f);
    },
  };
}

/** `inc` and `dec` add or subtract 1. */
function step1(kind: 'inc' | 'dec'): Handler {
  return {
    check: (i) => (i.ops.length === 1 && (isGpr(i.ops[0]) || (i.ops[0].k === 'mem' && i.ops[0].size <= 8)) ? null : `"${i.mnem}" needs a register or memory operand`),
    run(c) {
      const d = c.ins.ops[0] as RegOp | MemOp;
      const bits = bitsOf(d);
      let addr: bigint | null = null;
      let v: bigint;
      let from: Loc;
      if (d.k === 'mem') {
        addr = addressPhases(c, d);
        v = c.m.read(addr, d.size);
        from = { k: 'mem', addr, size: d.size };
      } else {
        v = source(c, d, bits).v;
        from = gprLoc(d);
      }
      const { r, f } = kind === 'inc' ? addFlags(v, 1n, bits) : subFlags(v, 1n, bits);
      // Neither changes CF.
      f.c = c.m.flags.c;
      c.role(d.tok, 'dst', 'source and destination');
      c.title = TITLE[kind];
      c.pseudo = `{0} = {0} ${SYM[kind]} 1`;
      c.explain =
        kind === 'inc'
          ? `Adds 1 to ${lower(d)}. It sets the flags like an add, except that CF keeps its old value. Loops use it to move to the next element.`
          : `Subtracts 1 from ${lower(d)}. It sets the flags like a subtract, except that CF keeps its old value. Loops use it to count down until ZF = 1.`;
      c.m.flagsFrom = { text: c.ins.text, kind: 'result', a: v, b: 1n, r, bits };
      c.P({ t: 'formula', lane: 0, label: TITLE[kind].toLowerCase(), template: `{a} ${SYM[kind]} 1 = {r}` });
      c.P({ t: 'move', from, to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(v, bits), role: 'src1' });
      c.P({ t: 'produce', lane: 0, val: c.val(r, bits) });
      finish(c, d.k === 'reg' ? d : null, d.k === 'mem' ? { addr: addr!, size: d.size } : null, c.val(r, bits), f);
    },
  };
}

const neg: Handler = {
  check: (i) => (i.ops.length === 1 && isGpr(i.ops[0]) ? null : '"neg" needs a register'),
  run(c) {
    const d = c.ins.ops[0] as RegOp;
    const bits = bitsOf(d);
    const a = source(c, d, bits);
    const { r, f } = subFlags(0n, a.v, bits);
    c.role(d.tok, 'dst', 'source and destination');
    c.title = TITLE.neg;
    c.pseudo = '{0} = 0 − {0}';
    c.explain = `Changes the sign of ${lower(d)}: it subtracts it from 0 and sets the flags like that subtraction. Compilers follow it with a conditional move to get an absolute value.`;
    c.m.flagsFrom = { text: c.ins.text, kind: 'result', a: 0n, b: a.v, r, bits };
    c.P({ t: 'formula', lane: 0, label: 'negate', template: '0 − {a} = {r}' });
    c.P({ t: 'move', from: a.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: a.val, role: 'src1' });
    c.P({ t: 'produce', lane: 0, val: c.val(r, bits) });
    finish(c, d, null, c.val(r, bits), f);
  },
};

const not: Handler = {
  check: (i) => (i.ops.length === 1 && isGpr(i.ops[0]) ? null : '"not" needs a register'),
  run(c) {
    const d = c.ins.ops[0] as RegOp;
    const bits = bitsOf(d);
    const a = source(c, d, bits);
    const r = a.v ^ mask(bits);
    c.role(d.tok, 'dst', 'source and destination');
    c.title = 'Flip every bit';
    c.pseudo = '{0} = ~{0}';
    c.explain = `Turns every 0 bit of ${lower(d)} into 1 and every 1 into 0. It does not touch the flags.`;
    c.P({ t: 'formula', lane: 0, label: 'bitwise NOT', template: '~{a} = {r}' });
    c.P({ t: 'move', from: a.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: a.val, role: 'src1' });
    c.P({ t: 'produce', lane: 0, val: c.val(r, bits) });
    c.P(toRegister(c, d, { k: 'eu', lane: 0, slot: 'r' }, c.val(r, bits), 'dst'), d.cls === 'r32' ? { t: 'zeroUpper', n: d.n } : null);
  },
};

type ShiftKind = 'shl' | 'shr' | 'sar' | 'rol' | 'ror';
function shiftExplain(kind: ShiftKind, d: string, n: bigint): string {
  if (kind === 'shl') return `Moves every bit of ${d} ${n} places to the left and fills with zeros, which multiplies it by ${1n << n}. Compilers use it to turn a count of elements or groups into bytes.`;
  if (kind === 'shr') return `Moves every bit of ${d} ${n} places to the right and fills with zeros, which divides it by ${1n << n} and drops the remainder. Compilers use it to count how many groups of ${1n << n} fit in a length.`;
  if (kind === 'sar') return `Moves every bit of ${d} ${n} places to the right and fills with copies of the sign bit, so a negative number stays negative: it divides by ${1n << n}, rounding down.`;
  return `Moves every bit of ${d} ${n} places to the ${kind === 'rol' ? 'left' : 'right'}; the bits that fall off one end come back in at the other.`;
}

function shift(kind: ShiftKind): Handler {
  const rotate = kind === 'rol' || kind === 'ror';
  return {
    check(i) {
      const [d, s] = i.ops;
      const count = s === undefined || (s.k === 'imm' && s.v >= 0n && s.v < 256n) || (s.k === 'reg' && s.cls === 'r8' && s.n === RCX);
      return i.ops.length <= 2 && isGpr(d) && count ? null : `"${i.mnem}" needs a register, then a constant shift amount or cl`;
    },
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, ImmOp | RegOp | undefined];
      const bits = bitsOf(d);
      const given = s === undefined ? 1n : s.k === 'imm' ? s.v : c.m.X[RCX] & 0xffn;
      // The processor only uses the low 5 bits of the amount (6 for a 64-bit register).
      const n = given & BigInt(bits === 64 ? 63 : 31);
      const a = source(c, d, bits);
      const width = BigInt(bits);
      let r: bigint;
      if (rotate) {
        const k = n % width;
        const left = kind === 'rol' ? k : (width - k) % width;
        r = ((a.v << left) | (a.v >> (width - left))) & mask(bits);
      } else if (kind === 'shl') r = (a.v << n) & mask(bits);
      else r = kind === 'shr' ? a.v >> n : BigInt.asUintN(bits, BigInt.asIntN(bits, a.v) >> n);
      c.role(d.tok, 'dst', `value to ${rotate ? 'rotate' : 'shift'} and destination`);
      if (s) c.role(s.tok, 'src2', `by ${n}`);
      c.title = TITLE[kind];
      c.pseudo = s ? `{0} = {0} ${SYM[kind]} {1}` : `{0} = {0} ${SYM[kind]} 1`;
      c.explain = shiftExplain(kind, lower(d), n) + (s?.k === 'reg' ? ` The amount comes from cl, the lowest byte of rcx.` : '');
      const from: Loc = { k: 'eu', lane: 0, slot: 'r' };
      c.P({ t: 'formula', lane: 0, label: TITLE[kind].toLowerCase(), template: `{a} ${SYM[kind]} {b} = {r}` });
      c.P(
        { t: 'move', from: a.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: a.val, role: 'src1' },
        { t: 'move', from: s?.k === 'reg' ? gprLoc(s) : { k: 'imm', tok: (s ?? d).tok }, to: { k: 'eu', lane: 0, slot: 'b' }, val: c.val(n, bits, n.toString()), role: 'src2' },
      );
      c.P({ t: 'produce', lane: 0, val: c.val(r, bits) });
      if (n === 0n) {
        // Shifting by nothing changes no flag.
        writeGpr(c.m, d, r);
        c.P({ t: 'move', from, to: gprLoc(d), val: c.val(r, bits), role: 'dst' }, d.cls === 'r32' ? { t: 'zeroUpper', n: d.n } : null);
        return;
      }
      const top = (x: bigint): boolean => ((x >> BigInt(bits - 1)) & 1n) === 1n;
      const bit = (x: bigint, i: bigint): boolean => i >= 0n && ((x >> i) & 1n) === 1n;
      // CF is the last bit that left. OF is only defined for a shift by 1; for longer shifts it is shown as 0.
      const cf = kind === 'rol' ? bit(r, 0n) : kind === 'ror' ? top(r) : kind === 'shl' ? bit(a.v, width - n) : kind === 'sar' ? bit(BigInt.asIntN(bits, a.v), n - 1n) : bit(a.v, n - 1n);
      const of = n === 1n && (kind === 'rol' || kind === 'shl' ? top(r) !== cf : kind === 'ror' ? top(r) !== bit(r, width - 2n) : kind === 'shr' && top(a.v));
      c.m.flagsFrom = { text: c.ins.text, kind: 'result', a: a.v, b: n, r, bits };
      // A rotate changes only CF and OF.
      const f = rotate ? { ...c.m.flags, c: cf ? 1 : 0, v: of ? 1 : 0 } : flagsOf(r, bits, cf, of);
      finish(c, d, null, c.val(r, bits), f);
    },
  };
}

export const aluHandlers: Record<string, Handler> = {
  add: binary('add'),
  sub: binary('sub'),
  cmp: binary('cmp'),
  and: binary('and'),
  test: binary('test'),
  or: binary('or'),
  xor: binary('xor'),
  inc: step1('inc'),
  dec: step1('dec'),
  adc: binary('adc'),
  sbb: binary('sbb'),
  neg,
  not,
  shl: shift('shl'),
  sal: shift('shl'),
  shr: shift('shr'),
  sar: shift('sar'),
  rol: shift('rol'),
  ror: shift('ror'),
};
