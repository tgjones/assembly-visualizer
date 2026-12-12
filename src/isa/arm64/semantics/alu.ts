import type { Flags, Loc, Val } from '../../../core/types';
import type { ImmOp, Instruction, RegOp } from '../ast';
import { Ctx, type Handler, abs, fmtImm, gprLoc, hex, isGpr, mask, readGpr, writeGpr } from '../common';

type Kind = 'add' | 'sub' | 'adds' | 'subs' | 'and' | 'ands' | 'cmp' | 'cmn' | 'tst';

export function addc(a: bigint, b: bigint, cin: bigint, bits: number): { r: bigint; f: Flags } {
  const M = mask(bits);
  a &= M;
  b &= M;
  const u = a + b + cin;
  const r = u & M;
  const sr = BigInt.asIntN(bits, a) + BigInt.asIntN(bits, b) + cin;
  return { r, f: { n: Number((r >> BigInt(bits - 1)) & 1n), z: r === 0n ? 1 : 0, c: u > M ? 1 : 0, v: BigInt.asIntN(bits, r) !== sr ? 1 : 0 } };
}

function shape(kind: Kind) {
  return (i: Instruction): string | null => {
    const discard = kind === 'cmp' || kind === 'cmn' || kind === 'tst';
    const want = discard ? 2 : 3;
    if (i.ops.length !== want) return `"${i.mnem}" takes ${want} operands`;
    const regs = i.ops.slice(0, want - 1);
    if (!regs.every(isGpr)) return `"${i.mnem}" works on x or w registers`;
    const last = i.ops[want - 1];
    if (last.k !== 'reg' && last.k !== 'imm') return `The last operand of "${i.mnem}" must be a register or an immediate`;
    if (last.k === 'reg' && !isGpr(last)) return `"${i.mnem}" works on x or w registers`;
    const cls = (regs[0] as RegOp).cls;
    if (last.k === 'reg' && last.ext && last.cls !== 'w') return `"${last.ext}" widens a w register`;
    if ([...regs, last].some((o) => o.k === 'reg' && !(o === last && last.ext) && o.cls !== cls)) return `Mixed x and w registers in "${i.mnem}"`;
    return null;
  };
}

const INFO: Record<Kind, { sym: string; title: string; note: string }> = {
  add: { sym: '+', title: 'Add', note: '' },
  sub: { sym: '−', title: 'Subtract', note: '' },
  adds: { sym: '+', title: 'Add and set flags', note: '' },
  subs: { sym: '−', title: 'Subtract and set flags', note: '' },
  and: { sym: '&', title: 'Bitwise AND', note: '' },
  ands: { sym: '&', title: 'Bitwise AND and set flags', note: '' },
  cmp: { sym: '−', title: 'Compare', note: '`cmp` is `subs` that throws its result away and keeps only the flags.' },
  cmn: { sym: '+', title: 'Compare with the negative', note: '`cmn` is `adds` that throws its result away and keeps only the flags.' },
  tst: { sym: '&', title: 'Test bits', note: '`tst` is `ands` that throws its result away and keeps only the flags.' },
};

function run(kind: Kind) {
  return (c: Ctx): void => {
    const ins = c.ins;
    const discard = kind === 'cmp' || kind === 'cmn' || kind === 'tst';
    const setF = discard || kind === 'adds' || kind === 'subs' || kind === 'ands';
    const d = discard ? null : (ins.ops[0] as RegOp);
    const n = ins.ops[discard ? 0 : 1] as RegOp;
    const bOp = ins.ops[discard ? 1 : 2] as RegOp | ImmOp;
    const bits = (d ?? n).cls === 'w' ? 32 : 64;
    const M = mask(bits);
    const hexy = kind === 'and' || kind === 'ands' || kind === 'tst';
    const mk = (raw: bigint): Val => {
      const v = c.val(raw, bits);
      if (hexy && raw >= 256n) v.text = hex(raw);
      return v;
    };
    const av = readGpr(c.m, n);
    let bv: bigint;
    let bLoc: Loc;
    if (bOp.k === 'reg') {
      bv = readGpr(c.m, bOp);
      if (bOp.ext === 'sxtw') bv = BigInt.asUintN(64, BigInt.asIntN(32, bv));
      bLoc = gprLoc(bOp);
    } else {
      bv = BigInt.asUintN(bits, bOp.v);
      bLoc = { k: 'imm', tok: bOp.tok };
    }
    const sh = BigInt(bOp.shift ?? 0);
    const bs = (bv << sh) & M;
    const isSub = kind === 'sub' || kind === 'subs' || kind === 'cmp';
    let r: bigint;
    let f: Flags;
    if (kind === 'and' || kind === 'ands' || kind === 'tst') {
      r = av & bs;
      f = { n: Number((r >> BigInt(bits - 1)) & 1n), z: r === 0n ? 1 : 0, c: 0, v: 0 };
    } else {
      ({ r, f } = isSub ? addc(av, ~bs & M, 1n, bits) : addc(av, bs, 0n, bits));
    }
    const info = INFO[kind];
    const A = n.text.toLowerCase();
    const B = bOp.k === 'reg' ? bOp.text.toLowerCase() : fmtImm(bOp.v);
    const Bx = bOp.shift !== undefined ? `(${B} << ${sh})` : B;
    const bText = bOp.k === 'imm' ? mk(bv) : mk(bv);
    if (bOp.k === 'imm') bText.text = fmtImm(bOp.v < 0n ? -abs(bOp.v) : bOp.v);
    if (d) c.role(d.tok, 'dst', 'destination');
    c.role(n.tok, 'src1', discard ? 'first value' : 'first source');
    c.role(bOp.tok, 'src2', discard ? 'second value' : 'second source');
    if (bOp.shiftTok !== undefined) {
      const widen = bOp.k === 'reg' && bOp.ext ? `${bOp.ext}: widen to 64 bits (${bOp.ext === 'sxtw' ? 'sign' : 'zero'}-extend)` : '';
      c.role(bOp.shiftTok, 'src2', widen ? (bOp.shift !== undefined ? `${widen}, then shift left by ${sh}` : widen) : `shift left by ${sh} (× ${1n << sh})`);
    }
    const tpl = `{a} ${info.sym} ${bOp.shift !== undefined ? `({b} << ${sh})` : '{b}'} = {r}${discard ? '   (result discarded)' : ''}`;
    c.title = info.title;
    c.note = info.note;
    const P0 = d ? '{0} = {1}' : '{0}';
    const P1 = d ? '{2}' : '{1}';
    const Px = bOp.shift !== undefined ? `(${P1} << ${sh})` : P1;
    c.pseudo = discard ? `flags = ${kind === 'cmp' ? 'compare' : kind === 'cmn' ? 'compare negated' : 'test'}({0}, ${bOp.shift !== undefined ? `{1} << ${sh}` : '{1}'})` : `${P0} ${info.sym} ${Px}${setF ? ';   flags = facts about the result' : ''}`;
    const extNote = bOp.k === 'reg' && bOp.ext ? ` ${B} is a 32-bit register, so it is ${bOp.ext === 'sxtw' ? 'sign' : 'zero'}-extended to 64 bits first, which lets it be added to a 64-bit address.` : '';
    const shiftNote = extNote + (bOp.shift !== undefined ? ` ${B} is first shifted left by ${sh} bits, i.e. multiplied by ${1n << sh}. That turns an element index into a byte offset, because each int is ${1n << sh} bytes.` : '');
    const D = d?.text.toLowerCase();
    switch (kind) {
      case 'add': c.explain = `${D} = ${A} + ${Bx}.${shiftNote}`; break;
      case 'sub': c.explain = `${D} = ${A} − ${Bx}.${shiftNote}`; break;
      case 'ands':
      case 'and': {
        const tz = bv === 0n || bOp.k === 'reg' ? 0 : [...bv.toString(2)].reverse().indexOf('1');
        c.explain = `Keeps only the bits of ${A} that are also 1 in ${B}.` + (tz > 0 ? ` The low ${tz} bits of the mask are 0, so this also rounds down to a multiple of ${2 ** tz}.` : bits === 64 && bv === 0x7fffffffn ? ' Here it clears every bit above the low 31, so the value can be treated as a non-negative count.' : '');
        break;
      }
      case 'subs': c.explain = `${D} = ${A} − ${Bx}, and also records facts about the result in the flags (Z = 1 if it is zero). A conditional branch after it can then ask "did we reach zero?". This is the usual way to count down a loop.`; break;
      case 'adds': c.explain = `${D} = ${A} + ${Bx}, and also records facts about the result in the flags (Z = 1 if it is zero). Here the counter starts negative and counts up to zero.`; break;
      case 'cmp': c.explain = `Computes ${A} − ${B} only to set the condition flags (N Z C V), then throws the result away. The conditional branch right after it reads those flags.`; break;
      case 'cmn': c.explain = `Computes ${A} + ${B} only to set the condition flags (N Z C V), then throws the result away. It is how the compiler asks whether ${A} equals the negative of ${B}, or checks a range without a separate subtraction.`; break;
      case 'tst': c.explain = `Computes ${A} & ${B} only to set the flags, then throws the result away. Z = 1 means none of those bits were set.`; break;
    }
    c.P({ t: 'formula', lane: 0, label: info.title.toLowerCase(), template: tpl });
    c.P(
      { t: 'move', from: gprLoc(n), to: { k: 'eu', lane: 0, slot: 'a' }, val: mk(av), role: 'src1' },
      { t: 'move', from: bLoc, to: { k: 'eu', lane: 0, slot: 'b' }, val: bText, role: 'src2' },
    );
    c.P({ t: 'produce', lane: 0, val: mk(r) });
    const last = [];
    if (d && !d.zr) {
      writeGpr(c.m, d, r);
      last.push({ t: 'move' as const, from: { k: 'eu' as const, lane: 0, slot: 'r' }, to: gprLoc(d), val: mk(r), role: 'dst' as const });
      if (d.cls === 'w') last.push({ t: 'zeroUpper' as const, n: d.n });
    }
    if (setF) {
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
for (const k of ['add', 'sub', 'adds', 'subs', 'and', 'ands', 'cmp', 'cmn', 'tst'] as Kind[]) aluHandlers[k] = { check: shape(k), run: run(k) };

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

/** lsl / lsr by an immediate: shift left (multiply) or logically right (divide, rounding down). */
function shiftImm(left: boolean): Handler {
  const name = left ? 'lsl' : 'lsr';
  return {
    check(i) {
      const [d, n, s] = i.ops;
      if (i.ops.length !== 3 || !isGpr(d) || !isGpr(n) || s.k !== 'imm' || (d as RegOp).cls !== (n as RegOp).cls) return `"${name}" needs two matching x/w registers and a shift amount like #2`;
      if (s.v < 0n || s.v >= ((d as RegOp).cls === 'w' ? 32n : 64n)) return `"${name}" cannot shift by ${s.v} bits`;
      return null;
    },
    run(c) {
      const [d, n, s] = c.ins.ops as [RegOp, RegOp, ImmOp];
      const bits = d.cls === 'w' ? 32 : 64;
      const av = readGpr(c.m, n);
      const r = left ? (av << s.v) & mask(bits) : av >> s.v;
      c.role(d.tok, 'dst', 'destination');
      c.role(n.tok, 'src1', 'value to shift');
      c.role(s.tok, 'src2', `shift ${left ? 'left' : 'right'} by ${s.v}`);
      c.title = left ? 'Shift left' : 'Shift right';
      c.pseudo = `{0} = {1} ${left ? '<<' : '>>'} {2}`;
      c.explain = left
        ? `Moves every bit of ${n.text.toLowerCase()} ${s.v} places to the left and fills with zeros, which multiplies it by ${1n << s.v}. Compilers use it to turn an element index into a byte offset.`
        : `Moves every bit of ${n.text.toLowerCase()} ${s.v} places to the right and fills with zeros, which divides it by ${1n << s.v} and drops the remainder. Compilers use it to count how many groups of ${1n << s.v} fit in a length.`;
      c.P({ t: 'formula', lane: 0, label: left ? 'shift left' : 'shift right', template: `{a} ${left ? '<<' : '>>'} {b} = {r}` });
      c.P(
        { t: 'move', from: gprLoc(n), to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(av, bits), role: 'src1' },
        { t: 'move', from: { k: 'imm', tok: s.tok }, to: { k: 'eu', lane: 0, slot: 'b' }, val: c.val(s.v, bits, fmtImm(s.v)), role: 'src2' },
      );
      c.P({ t: 'produce', lane: 0, val: c.val(r, bits) });
      writeGpr(c.m, d, r);
      c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(d), val: c.val(r, bits), role: 'dst' }, d.cls === 'w' && !d.zr ? { t: 'zeroUpper', n: d.n } : null);
    },
  };
}
aluHandlers['lsl'] = shiftImm(true);
aluHandlers['lsr'] = shiftImm(false);
