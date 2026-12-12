import type { Flags, Loc, Val } from '../../../core/types';
import type { Extend, ImmOp, Instruction, RegOp } from '../ast';
import { Ctx, type Handler, abs, fmtImm, gprLoc, hex, isGpr, mask, readGpr, writeGpr } from '../common';

type Kind = 'add' | 'sub' | 'adds' | 'subs' | 'adc' | 'adcs' | 'sbc' | 'sbcs' | 'and' | 'ands' | 'orr' | 'eor' | 'bic' | 'bics' | 'orn' | 'eon' | 'cmp' | 'cmn' | 'tst' | 'neg' | 'negs' | 'mvn' | 'ngc';

export function addc(a: bigint, b: bigint, cin: bigint, bits: number): { r: bigint; f: Flags } {
  const M = mask(bits);
  a &= M;
  b &= M;
  const u = a + b + cin;
  const r = u & M;
  const sr = BigInt.asIntN(bits, a) + BigInt.asIntN(bits, b) + cin;
  return { r, f: { n: Number((r >> BigInt(bits - 1)) & 1n), z: r === 0n ? 1 : 0, c: u > M ? 1 : 0, v: BigInt.asIntN(bits, r) !== sr ? 1 : 0 } };
}

interface Info {
  sym: string;
  title: string;
  note: string;
  /** What kind of operation; `sub` adds the inverted second operand. */
  op: 'add' | 'sub' | 'and' | 'or' | 'xor';
  /** `first`: there is no destination. `second`: there is no first source (it is zero, or does not take part). */
  shape: 'three' | 'first' | 'second';
  setF?: boolean;
  carry?: boolean;
  /** The second operand is inverted before the operation (`bic`, `orn`, `eon`, `mvn`). */
  invert?: boolean;
}

const INFO: Record<Kind, Info> = {
  add: { op: 'add', shape: 'three', sym: '+', title: 'Add', note: '' },
  sub: { op: 'sub', shape: 'three', sym: '−', title: 'Subtract', note: '' },
  adds: { op: 'add', shape: 'three', sym: '+', title: 'Add and set flags', note: '', setF: true },
  subs: { op: 'sub', shape: 'three', sym: '−', title: 'Subtract and set flags', note: '', setF: true },
  adc: { op: 'add', shape: 'three', sym: '+', title: 'Add with carry', note: '', carry: true },
  adcs: { op: 'add', shape: 'three', sym: '+', title: 'Add with carry and set flags', note: '', carry: true, setF: true },
  sbc: { op: 'sub', shape: 'three', sym: '−', title: 'Subtract with borrow', note: '', carry: true },
  sbcs: { op: 'sub', shape: 'three', sym: '−', title: 'Subtract with borrow and set flags', note: '', carry: true, setF: true },
  and: { op: 'and', shape: 'three', sym: '&', title: 'Bitwise AND', note: '' },
  ands: { op: 'and', shape: 'three', sym: '&', title: 'Bitwise AND and set flags', note: '', setF: true },
  orr: { op: 'or', shape: 'three', sym: '|', title: 'Bitwise OR', note: '' },
  eor: { op: 'xor', shape: 'three', sym: '^', title: 'Bitwise exclusive OR', note: '' },
  bic: { op: 'and', shape: 'three', sym: '& ~', title: 'Clear bits', note: '', invert: true },
  bics: { op: 'and', shape: 'three', sym: '& ~', title: 'Clear bits and set flags', note: '', invert: true, setF: true },
  orn: { op: 'or', shape: 'three', sym: '| ~', title: 'OR with the inverse', note: '', invert: true },
  eon: { op: 'xor', shape: 'three', sym: '^ ~', title: 'Exclusive OR with the inverse', note: '', invert: true },
  cmp: { op: 'sub', shape: 'first', sym: '−', title: 'Compare', note: '`cmp` is `subs` that throws its result away and keeps only the flags.', setF: true },
  cmn: { op: 'add', shape: 'first', sym: '+', title: 'Compare with the negative', note: '`cmn` is `adds` that throws its result away and keeps only the flags.', setF: true },
  tst: { op: 'and', shape: 'first', sym: '&', title: 'Test bits', note: '`tst` is `ands` that throws its result away and keeps only the flags.', setF: true },
  neg: { op: 'sub', shape: 'second', sym: '−', title: 'Negate', note: '`neg` is `sub` from the zero register.' },
  negs: { op: 'sub', shape: 'second', sym: '−', title: 'Negate and set flags', note: '`negs` is `subs` from the zero register.', setF: true },
  ngc: { op: 'sub', shape: 'second', sym: '−', title: 'Negate with borrow', note: '`ngc` is `sbc` from the zero register.', carry: true },
  mvn: { op: 'or', shape: 'second', sym: '~', title: 'Flip every bit', note: '`mvn` is `orn` with the zero register.', invert: true },
};

function shape(kind: Kind) {
  const info = INFO[kind];
  return (i: Instruction): string | null => {
    const want = info.shape === 'three' ? 3 : 2;
    if (i.ops.length !== want) return `"${i.mnem}" takes ${want} operands`;
    const regs = i.ops.slice(0, want - 1);
    if (!regs.every(isGpr)) return `"${i.mnem}" works on x or w registers`;
    const last = i.ops[want - 1];
    if (last.k !== 'reg' && last.k !== 'imm') return `The last operand of "${i.mnem}" must be a register or an immediate`;
    if (last.k === 'reg' && !isGpr(last)) return `"${i.mnem}" works on x or w registers`;
    const cls = (regs[0] as RegOp).cls;
    // An extended register is narrower than the others: "add x0, x1, w2, sxtw".
    if ([...regs, last].some((o) => o.k === 'reg' && !(o === last && last.ext) && o.cls !== cls)) return `Mixed x and w registers in "${i.mnem}"`;
    return null;
  };
}

const EXT_BITS: Record<Extend, number> = { uxtb: 8, uxth: 16, uxtw: 32, uxtx: 64, sxtb: 8, sxth: 16, sxtw: 32, sxtx: 64 };

/** The second operand: an immediate, or a register that is first extended and then shifted. */
export function operand2(c: Ctx, o: RegOp | ImmOp, bits: number): { raw: bigint; v: bigint; from: Loc } {
  const M = mask(bits);
  let from: Loc;
  let ext: bigint;
  if (o.k === 'reg') {
    ext = readGpr(c.m, o);
    from = gprLoc(o);
    if (o.ext) {
      const width = EXT_BITS[o.ext];
      ext &= mask(width);
      if (o.ext.startsWith('s')) ext = BigInt.asUintN(bits, BigInt.asIntN(width, ext));
    }
    ext &= M;
  } else {
    ext = BigInt.asUintN(bits, o.v);
    from = { k: 'imm', tok: o.tok };
  }
  const by = BigInt(o.shift ?? 0) % BigInt(bits);
  const kind = o.k === 'reg' ? (o.shiftKind ?? 'lsl') : 'lsl';
  let v = ext;
  if (by) {
    if (kind === 'lsl') v = (ext << by) & M;
    else if (kind === 'lsr') v = ext >> by;
    else if (kind === 'asr') v = BigInt.asUintN(bits, BigInt.asIntN(bits, ext) >> by);
    else v = ((ext >> by) | (ext << (BigInt(bits) - by))) & M;
  }
  return { raw: ext, v, from };
}

const SHIFT_SYM = { lsl: '<<', lsr: '>>', asr: '>>', ror: 'ror' };
const SHIFT_WORDS = { lsl: 'shifted left', lsr: 'shifted right (zeros come in)', asr: 'shifted right (copies of the sign bit come in)', ror: 'rotated right' };

function run(kind: Kind) {
  const info = INFO[kind];
  return (c: Ctx): void => {
    const ins = c.ins;
    const discard = info.shape === 'first';
    const unary = info.shape === 'second';
    const d = discard ? null : (ins.ops[0] as RegOp);
    const n = unary ? null : (ins.ops[discard ? 0 : 1] as RegOp);
    const bOp = ins.ops[info.shape === 'three' ? 2 : 1] as RegOp | ImmOp;
    const bits = (d ?? n!).cls === 'w' ? 32 : 64;
    const M = mask(bits);
    const logic = info.op === 'and' || info.op === 'or' || info.op === 'xor';
    const mk = (raw: bigint): Val => {
      const v = c.val(raw, bits);
      if (logic && raw >= 256n) v.text = hex(raw);
      return v;
    };
    const av = n ? readGpr(c.m, n) : 0n;
    const b = operand2(c, bOp, bits);
    const bs = b.v;
    const bi = info.invert ? ~bs & M : bs;
    let r: bigint;
    let f: Flags;
    const carry = info.carry ? BigInt(c.m.flags.c) : info.op === 'sub' ? 1n : 0n;
    if (info.carry) c.flagsIn = true;
    if (logic) {
      r = info.op === 'and' ? av & bi : info.op === 'or' ? av | bi : av ^ bi;
      f = { n: Number((r >> BigInt(bits - 1)) & 1n), z: r === 0n ? 1 : 0, c: 0, v: 0 };
    } else {
      ({ r, f } = info.op === 'sub' ? addc(av, ~bs & M, carry, bits) : addc(av, bs, carry, bits));
    }
    const A = n ? n.text.toLowerCase() : '';
    const B = bOp.k === 'reg' ? bOp.text.toLowerCase() : fmtImm(bOp.v);
    const sh = BigInt(bOp.shift ?? 0);
    const how = bOp.k === 'reg' ? (bOp.shiftKind ?? 'lsl') : 'lsl';
    const shifted = bOp.shift !== undefined && sh !== 0n;
    const Bx = shifted ? `(${B} ${SHIFT_SYM[how]} ${sh})` : B;
    const bText = mk(b.raw);
    if (bOp.k === 'imm') bText.text = fmtImm(bOp.v < 0n ? -abs(bOp.v) : bOp.v);
    const ext = bOp.k === 'reg' ? bOp.ext : undefined;
    const signed = ext?.startsWith('s') ? 'sign' : 'zero';
    if (d) c.role(d.tok, 'dst', 'destination');
    if (n) c.role(n.tok, 'src1', discard ? 'first value' : 'first source');
    c.role(bOp.tok, 'src2', discard ? 'second value' : unary ? 'source' : 'second source');
    if (bOp.shiftTok !== undefined) {
      const widen = ext ? `${ext}: ${signed}-extend the low ${EXT_BITS[ext]} bits` : '';
      c.role(bOp.shiftTok, 'src2', widen ? (shifted ? `${widen}, then shift left by ${sh}` : widen) : `${SHIFT_WORDS[how]} by ${sh}${how === 'lsl' ? ` (× ${1n << sh})` : ''}`);
    }
    const bSlot = `${info.invert ? '~' : ''}${shifted ? `({b} ${SHIFT_SYM[how]} ${sh})` : '{b}'}`;
    const sym = info.sym.replace(' ~', '');
    const carryText = info.carry ? (info.op === 'sub' ? ` − ${1n - carry}` : ` + ${carry}`) : '';
    const tpl = unary ? `${info.op === 'sub' ? '0 − ' : ''}${bSlot}${carryText} = {r}` : `{a} ${sym} ${bSlot}${carryText} = {r}${discard ? '   (result discarded)' : ''}`;
    c.title = info.title;
    c.note = info.note;
    const P1 = info.shape === 'three' ? '{2}' : '{1}';
    const Px = shifted ? `(${P1} ${SHIFT_SYM[how]} ${sh})` : P1;
    const carryPseudo = info.carry ? (info.op === 'sub' ? ' − (1 − C)' : ' + C') : '';
    c.pseudo = discard
      ? `flags = ${kind === 'cmp' ? 'compare' : kind === 'cmn' ? 'compare negated' : 'test'}({0}, ${shifted ? `{1} ${SHIFT_SYM[how]} ${sh}` : '{1}'})`
      : `{0} = ${unary ? `${info.op === 'sub' ? '−' : '~'}${Px}` : `{1} ${info.sym} ${Px}`}${carryPseudo}${info.setF ? ';   flags = facts about the result' : ''}`;
    const extNote = ext ? ` Only the low ${EXT_BITS[ext]} bits of ${B} are used, ${signed}-extended to ${bits} bits first.` : '';
    const shiftNote = extNote + (shifted ? ` ${ext ? 'That' : B} is ${ext ? 'then' : 'first'} ${SHIFT_WORDS[how]} by ${sh} bits${how === 'lsl' ? `, i.e. multiplied by ${1n << sh}. Compilers use that to turn an element index into a byte offset` : ''}.` : '');
    const D = d?.text.toLowerCase();
    switch (kind) {
      case 'add': c.explain = `${D} = ${A} + ${Bx}.${shiftNote}`; break;
      case 'sub': c.explain = `${D} = ${A} − ${Bx}.${shiftNote}`; break;
      case 'ands':
      case 'and': {
        const tz = bs === 0n || bOp.k === 'reg' ? 0 : [...bs.toString(2)].reverse().indexOf('1');
        c.explain = `Keeps only the bits of ${A} that are also 1 in ${B}.` + (tz > 0 ? ` The low ${tz} bits of the mask are 0, so this also rounds down to a multiple of ${2 ** tz}.` : bits === 64 && bs === 0x7fffffffn ? ' Here it clears every bit above the low 31, so the value can be treated as a non-negative count.' : '') + shiftNote;
        break;
      }
      case 'orr': c.explain = `Sets each bit of ${D} that is 1 in ${A} or in ${Bx}.${shiftNote}`; break;
      case 'eor': c.explain = `Sets each bit of ${D} to 1 where ${A} and ${Bx} differ.${shiftNote}`; break;
      case 'bic':
      case 'bics': c.explain = `Keeps the bits of ${A} that are 0 in ${Bx}: ${B} is a mask of the bits to clear.${shiftNote}`; break;
      case 'orn': c.explain = `${D} = ${A} OR the inverse of ${Bx}.${shiftNote}`; break;
      case 'eon': c.explain = `${D} = ${A} XOR the inverse of ${Bx}: a bit is 1 where the two are the same.${shiftNote}`; break;
      case 'adc':
      case 'adcs': c.explain = `${D} = ${A} + ${Bx} + C, where the carry flag C is ${carry}. It takes in the carry of the instruction before, which is how numbers wider than one register are added, the low half first.`; break;
      case 'sbc':
      case 'sbcs': c.explain = `${D} = ${A} − ${Bx} − (1 − C), where C is ${carry}: C = 0 after a subtraction means it borrowed. This is the upper half of a subtraction that is wider than one register.`; break;
      case 'subs': c.explain = `${D} = ${A} − ${Bx}, and also records facts about the result in the flags (Z = 1 if it is zero). A conditional branch after it can then ask "did we reach zero?". This is the usual way to count down a loop.`; break;
      case 'adds': c.explain = `${D} = ${A} + ${Bx}, and also records facts about the result in the flags (Z = 1 if it is zero). Here the counter starts negative and counts up to zero.`; break;
      case 'cmp': c.explain = `Computes ${A} − ${Bx} only to set the condition flags (N Z C V), then throws the result away. The conditional branch right after it reads those flags.${shiftNote}`; break;
      case 'cmn': c.explain = `Computes ${A} + ${Bx} only to set the condition flags (N Z C V), then throws the result away. It is how the compiler asks whether ${A} equals the negative of ${B}, or checks a range without a separate subtraction.${shiftNote}`; break;
      case 'tst': c.explain = `Computes ${A} & ${Bx} only to set the flags, then throws the result away. Z = 1 means none of those bits were set.${shiftNote}`; break;
      case 'neg':
      case 'negs': c.explain = `${D} = 0 − ${Bx}: changes the sign.${shiftNote}`; break;
      case 'ngc': c.explain = `${D} = 0 − ${Bx} − (1 − C): the upper half of negating a number wider than one register.`; break;
      case 'mvn': c.explain = `Turns every 0 bit of ${Bx} into 1 and every 1 into 0, and puts that in ${D}.${shiftNote}`; break;
    }
    c.P({ t: 'formula', lane: 0, label: info.title.toLowerCase(), template: tpl });
    c.P(
      n ? { t: 'move', from: gprLoc(n), to: { k: 'eu', lane: 0, slot: 'a' }, val: mk(av), role: 'src1' } : null,
      { t: 'move', from: b.from, to: { k: 'eu', lane: 0, slot: 'b' }, val: bText, role: 'src2' },
    );
    c.P({ t: 'produce', lane: 0, val: mk(r) });
    const last = [];
    if (d && !d.zr) {
      writeGpr(c.m, d, r);
      last.push({ t: 'move' as const, from: { k: 'eu' as const, lane: 0, slot: 'r' }, to: gprLoc(d), val: mk(r), role: 'dst' as const });
      if (d.cls === 'w') last.push({ t: 'zeroUpper' as const, n: d.n });
    }
    if (info.setF) {
      c.m.flags = f;
      c.m.flagsFrom = { text: ins.text, kind: kind === 'cmp' ? 'cmp' : 'result', a: av, b: bs, r, bits };
      c.flagsOut = true;
      last.push({ t: 'move' as const, from: { k: 'eu' as const, lane: 0, slot: 'r' }, to: { k: 'flags' as const }, val: { raw: BigInt(f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 4, kind: 'flags' as const, text: `N${f.n} Z${f.z} C${f.c} V${f.v}` }, role: 'flags' as const });
      last.push({ t: 'flags' as const, mode: 'write' as const, flags: f });
    }
    c.P(...last);
  };
}

export const aluHandlers: Record<string, Handler> = {};
for (const k of Object.keys(INFO) as Kind[]) aluHandlers[k] = { check: shape(k), run: run(k) };

/** mov: register, immediate, or to/from sp. */
aluHandlers['mov'] = {
  check(i) {
    if (i.ops.length !== 2) return '"mov" takes 2 operands';
    const [d, s] = i.ops;
    if (!isGpr(d)) return '"mov" needs an x or w destination register (vector forms are not supported yet)';
    if (s.k === 'imm') return null;
    if (!isGpr(s) || s.cls !== d.cls) return '"mov" needs matching x/w registers or an immediate';
    return null;
  },
  run(c) {
    const [d, s] = c.ins.ops as [RegOp, RegOp | ImmOp];
    const bits = d.cls === 'w' ? 32 : 64;
    c.role(d.tok, 'dst', 'destination');
    c.role(s.tok, 'src1', 'source');
    let v: bigint;
    let from: Loc;
    let val: Val;
    if (s.k === 'reg') {
      v = readGpr(c.m, s);
      from = gprLoc(s);
      val = c.val(v, bits);
      const sp = d.sp || s.sp;
      c.note = sp ? '`mov` to or from `sp` is a shorthand for `add` with an offset of 0.' : '`mov` between registers is a shorthand for `orr` with the zero register.';
      c.title = 'Copy a register';
      c.explain = `Copies the value in ${s.text.toLowerCase()} into ${d.text.toLowerCase()}. ${s.text.toLowerCase()} itself is unchanged.`;
    } else {
      v = BigInt.asUintN(bits, s.v);
      from = { k: 'imm', tok: s.tok };
      val = c.val(v, bits, fmtImm(s.v));
      c.note = '`mov` with a constant is a shorthand for `movz` (or `movn` / `orr` for some constants).';
      c.title = 'Put a constant in a register';
      c.explain = `Writes the constant ${fmtImm(s.v)} into ${d.text.toLowerCase()}. The constant is stored inside the instruction itself, so no memory is read.`;
    }
    c.pseudo = '{0} = {1}';
    if (d.cls === 'w') c.explain += ` Writing ${d.text.toLowerCase()} (the low 32 bits of x${d.n}) also clears the upper 32 bits of x${d.n}.`;
    writeGpr(c.m, d, v);
    c.P({ t: 'move', from, to: gprLoc(d), val, role: 'src1' }, d.cls === 'w' && !d.zr ? { t: 'zeroUpper', n: d.n } : null);
  },
};
