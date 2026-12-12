import { mask } from '../../../core/machine';
import type { Effect, Flags, Loc, Val } from '../../../core/types';
import { fmtImm, hex } from '../../trace';
import type { ImmOp, Instruction, MemOp, RegOp } from '../ast';
import { type Ctx, type Handler, addressPhases, bitsOf, gprLoc, immFits, isGpr, lower, source, toRegister, writeGpr } from '../common';

type Kind = 'add' | 'sub' | 'cmp' | 'and' | 'or' | 'test' | 'xor' | 'inc' | 'dec' | 'shl' | 'shr';

/** ZF and SF of a result; CF and OF as given. */
const flagsOf = (r: bigint, bits: number, cf: boolean, of: boolean): Flags => ({ n: Number((r >> BigInt(bits - 1)) & 1n), z: r === 0n ? 1 : 0, c: cf ? 1 : 0, v: of ? 1 : 0 });

export function addFlags(a: bigint, b: bigint, bits: number): { r: bigint; f: Flags } {
  const r = (a + b) & mask(bits);
  const overflow = BigInt.asIntN(bits, r) !== BigInt.asIntN(bits, a) + BigInt.asIntN(bits, b);
  return { r, f: flagsOf(r, bits, a + b > mask(bits), overflow) };
}
/** CF after a subtraction is the borrow: it is set when `a` is below `b` as unsigned numbers. */
export function subFlags(a: bigint, b: bigint, bits: number): { r: bigint; f: Flags } {
  const r = (a - b) & mask(bits);
  const overflow = BigInt.asIntN(bits, r) !== BigInt.asIntN(bits, a) - BigInt.asIntN(bits, b);
  return { r, f: flagsOf(r, bits, a < b, overflow) };
}

export const flagText = (f: Flags): string => `CF${f.c} ZF${f.z} SF${f.n} OF${f.v}`;
/** The flags as the value that travels to the flags register. */
export const flagVal = (f: Flags): Val => ({ raw: BigInt(f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 4, kind: 'flags', text: flagText(f) });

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
  c.m.flags = f;
  c.flagsOut = true;
  out.push({ t: 'move', from, to: { k: 'flags' }, val: flagVal(f), role: 'flags' }, { t: 'flags', mode: 'write', flags: f });
  c.P(...out);
}

const SYM: Record<Kind, string> = { add: '+', sub: '−', cmp: '−', and: '&', or: '|', test: '&', xor: '^', inc: '+', dec: '−', shl: '<<', shr: '>>' };
const TITLE: Record<Kind, string> = { add: 'Add', sub: 'Subtract', cmp: 'Compare', and: 'Bitwise AND', or: 'Bitwise OR', test: 'Test bits', xor: 'Bitwise exclusive OR', inc: 'Add one', dec: 'Subtract one', shl: 'Shift left', shr: 'Shift right' };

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
      let r: bigint;
      let f: Flags;
      if (bitwise) {
        r = kind === 'xor' ? a.v ^ b.v : kind === 'or' ? a.v | b.v : a.v & b.v;
        f = flagsOf(r, bits, false, false);
      } else ({ r, f } = kind === 'add' ? addFlags(a.v, b.v, bits) : subFlags(a.v, b.v, bits));

      c.role(dOp.tok, discard ? 'src1' : 'dst', discard ? 'first value' : 'source 1 and destination');
      c.role(sOp.tok, 'src2', discard ? 'second value' : 'source 2');
      const A = lower(dOp);
      const B = sOp.k === 'imm' ? fmtImm(sOp.v) : lower(sOp);
      c.title = TITLE[kind];
      c.pseudo = discard ? `flags = ${kind === 'cmp' ? 'compare' : 'test'}({0}, {1})` : `{0} = {0} ${SYM[kind]} {1};   flags = facts about the result`;
      const fromMem = sOp.k === 'mem' ? ' The second operand is read from memory by this same instruction.' : '';
      switch (kind) {
        case 'add':
        case 'sub':
          c.explain = `${A} = ${A} ${SYM[kind]} ${B}. The first operand is both an input and where the result goes. It also sets the flags.${fromMem}`;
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
      if (bits === 8 && !discard) c.explain += ` Only the lowest 8 bits of the full register change.`;
      c.m.flagsFrom = { text: c.ins.text, kind: kind === 'cmp' ? 'cmp' : 'result', a: a.v, b: b.v, r, bits };
      c.P({ t: 'formula', lane: 0, label: TITLE[kind].toLowerCase(), template: `{a} ${SYM[kind]} {b} = {r}${discard ? '   (result discarded)' : ''}` });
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

function shift(left: boolean): Handler {
  const kind: Kind = left ? 'shl' : 'shr';
  return {
    check: (i) => (i.ops.length === 2 && isGpr(i.ops[0]) && i.ops[0].cls !== 'r8' && i.ops[1].k === 'imm' && i.ops[1].v >= 0n && i.ops[1].v < 256n ? null : `"${i.mnem}" needs a 32-bit or 64-bit register and a constant shift amount`),
    run(c) {
      const [d, s] = c.ins.ops as [RegOp, ImmOp];
      const bits = bitsOf(d);
      // The processor only uses the low 5 bits of the amount (6 for a 64-bit register).
      const n = s.v & BigInt(bits - 1);
      const a = source(c, d, bits);
      const r = left ? (a.v << n) & mask(bits) : a.v >> n;
      c.role(d.tok, 'dst', 'value to shift and destination');
      c.role(s.tok, 'src2', `shift ${left ? 'left' : 'right'} by ${n}`);
      c.title = TITLE[kind];
      c.pseudo = `{0} = {0} ${SYM[kind]} {1}`;
      c.explain = left
        ? `Moves every bit of ${lower(d)} ${n} places to the left and fills with zeros, which multiplies it by ${1n << n}. Compilers use it to turn a count of elements or groups into bytes.`
        : `Moves every bit of ${lower(d)} ${n} places to the right and fills with zeros, which divides it by ${1n << n} and drops the remainder. Compilers use it to count how many groups of ${1n << n} fit in a length.`;
      c.P({ t: 'formula', lane: 0, label: TITLE[kind].toLowerCase(), template: `{a} ${SYM[kind]} {b} = {r}` });
      c.P(
        { t: 'move', from: a.from, to: { k: 'eu', lane: 0, slot: 'a' }, val: a.val, role: 'src1' },
        { t: 'move', from: { k: 'imm', tok: s.tok }, to: { k: 'eu', lane: 0, slot: 'b' }, val: c.val(n, bits, n.toString()), role: 'src2' },
      );
      c.P({ t: 'produce', lane: 0, val: c.val(r, bits) });
      if (n === 0n) {
        // Shifting by nothing changes no flag.
        writeGpr(c.m, d, r);
        c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(d), val: c.val(r, bits), role: 'dst' }, d.cls === 'r32' ? { t: 'zeroUpper', n: d.n } : null);
        return;
      }
      // CF is the last bit that left. OF is only defined for a shift by 1; for longer shifts it is shown as 0.
      const cf = ((left ? a.v >> (BigInt(bits) - n) : a.v >> (n - 1n)) & 1n) === 1n;
      const top = (x: bigint): boolean => ((x >> BigInt(bits - 1)) & 1n) === 1n;
      const of = n === 1n && (left ? top(r) !== cf : top(a.v));
      c.m.flagsFrom = { text: c.ins.text, kind: 'result', a: a.v, b: n, r, bits };
      finish(c, d, null, c.val(r, bits), flagsOf(r, bits, cf, of));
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
  shl: shift(true),
  shr: shift(false),
};
