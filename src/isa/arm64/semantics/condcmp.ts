import type { Flags, Val } from '../../../core/types';
import type { ImmOp, RegOp } from '../ast';
import { type Handler, fmtImm, gprLoc, isGpr, mask, readGpr } from '../common';
import { addc } from './alu';
import { CT, nowText } from './branch';

const flagsVal = (f: Flags): Val => ({ raw: BigInt(f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 4, kind: 'flags', text: nowText(f) });

/** ccmp / ccmn: compare only when the condition holds; otherwise set the flags to the constant given. */
function make(neg: boolean): Handler {
  const name = neg ? 'ccmn' : 'ccmp';
  return {
    check(i) {
      const [n, b, nzcv] = i.ops;
      if (i.ops.length !== 3 || !isGpr(n) || (b.k !== 'reg' && b.k !== 'imm') || nzcv.k !== 'imm') return `"${name}" needs a register, a register or immediate, a flags constant like #0, and a condition`;
      if (b.k === 'reg' && (!isGpr(b) || b.cls !== (n as RegOp).cls)) return `Mixed x and w registers in "${name}"`;
      if (nzcv.v < 0n || nzcv.v > 15n) return `The flags constant of "${name}" must be between 0 and 15`;
      return null;
    },
    run(c) {
      const [n, b, k] = c.ins.ops as [RegOp, RegOp | ImmOp, ImmOp];
      const cond = c.ins.ccond!;
      const info = CT[cond];
      const bits = n.cls === 'w' ? 32 : 64;
      const M = mask(bits);
      const holds = info.test(c.m.flags);
      const av = readGpr(c.m, n);
      const bv = b.k === 'reg' ? readGpr(c.m, b) : BigInt.asUintN(bits, b.v);
      const old = c.m.flags;
      let f: Flags;
      if (holds) f = neg ? addc(av, bv, 0n, bits).f : addc(av, ~bv & M, 1n, bits).f;
      else f = { n: Number((k.v >> 3n) & 1n), z: Number((k.v >> 2n) & 1n), c: Number((k.v >> 1n) & 1n), v: Number(k.v & 1n) };
      const A = n.text.toLowerCase();
      const B = b.k === 'reg' ? b.text.toLowerCase() : fmtImm(b.v);
      const F = nowText(f);
      c.role(n.tok, 'src1', 'first value');
      c.role(b.tok, 'src2', 'second value');
      c.role(k.tok, 'src2', 'flags to use when the condition is false');
      c.role(c.ins.tokens.length - 1, 'flags', `condition: ${info.n}`);
      c.flagsIn = true;
      c.flagsOut = true;
      c.title = `Compare only if ${info.n}`;
      c.pseudo = `flags = ${cond} ? ${neg ? 'compare negated' : 'compare'}({0}, {1}) : ${k.v}`;
      const lf = c.m.flagsFrom;
      c.explain = `A conditional compare. It first checks "${cond}" (${info.n}, true when ${info.rule}) against the flags${lf ? ` that \`${lf.text}\` set` : ''}, which are ${nowText(old)}. ` +
        (holds
          ? `The condition holds, so it compares ${A} with ${B} and sets the flags to ${F}.`
          : `The condition does not hold, so it skips the comparison and sets the flags to the constant ${k.v}, which is ${F}.`) +
        ' Compilers chain it after a `cmp` to test two conditions with one branch: the second test only counts when the first passed.';
      c.P({ t: 'formula', lane: 0, label: `condition "${cond}"`, template: `{a} ⇒ ${info.rule}?  {r}` });
      c.P({ t: 'flags', mode: 'read', flags: old }, { t: 'move', from: { k: 'flags' }, to: { k: 'eu', lane: 0, slot: 'a' }, val: flagsVal(old), role: 'flags' });
      c.P({ t: 'produce', lane: 0, val: { raw: holds ? 1n : 0n, bits: 1, kind: 'text', text: holds ? 'true: compare' : 'false: use constant' } });
      if (holds) {
        c.P({ t: 'formula', lane: 1, label: neg ? 'compare negated' : 'compare', template: `{a} ${neg ? '+' : '−'} {b} = {r}` });
        c.P(
          { t: 'move', from: gprLoc(n), to: { k: 'eu', lane: 1, slot: 'a' }, val: c.val(av, bits), role: 'src1' },
          { t: 'move', from: b.k === 'reg' ? gprLoc(b) : { k: 'imm', tok: b.tok }, to: { k: 'eu', lane: 1, slot: 'b' }, val: c.val(bv, bits, b.k === 'imm' ? fmtImm(b.v) : undefined), role: 'src2' },
        );
        c.P({ t: 'produce', lane: 1, val: c.val(neg ? (av + bv) & M : (av - bv) & M, bits) });
        c.P({ t: 'move', from: { k: 'eu', lane: 1, slot: 'r' }, to: { k: 'flags' }, val: flagsVal(f), role: 'flags' }, { t: 'flags', mode: 'write', flags: f });
      } else {
        c.P({ t: 'move', from: { k: 'imm', tok: k.tok }, to: { k: 'flags' }, val: flagsVal(f), role: 'flags' }, { t: 'flags', mode: 'write', flags: f });
      }
      c.m.flags = f;
      c.m.flagsFrom = holds ? { text: c.ins.text, kind: neg ? 'result' : 'cmp', a: av, b: bv, r: neg ? (av + bv) & M : (av - bv) & M, bits } : null;
    },
  };
}

export const condcmpHandlers: Record<string, Handler> = { ccmp: make(false), ccmn: make(true) };
