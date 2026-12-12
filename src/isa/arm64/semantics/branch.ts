import { RETURN_SENTINEL } from '../../../core/machine';
import type { Flags, Val } from '../../../core/types';
import type { ImmOp, RegOp, TargetOp } from '../ast';
import { flagQuestion, hex } from '../../trace';
import { Ctx, type Handler, gprLoc, isGpr, readGpr } from '../common';

export const CT: Record<string, { n: string; rule: string; sym: string; test: (f: Flags) => boolean }> = {
  eq: { n: 'equal', rule: 'Z = 1', sym: '==', test: (f) => f.z === 1 },
  ne: { n: 'not equal', rule: 'Z = 0', sym: '≠', test: (f) => f.z === 0 },
  hs: { n: 'higher or same (unsigned ≥)', rule: 'C = 1', sym: '≥ (unsigned)', test: (f) => f.c === 1 },
  lo: { n: 'lower (unsigned <)', rule: 'C = 0', sym: '< (unsigned)', test: (f) => f.c === 0 },
  mi: { n: 'negative', rule: 'N = 1', sym: '<', test: (f) => f.n === 1 },
  pl: { n: 'positive or zero', rule: 'N = 0', sym: '≥', test: (f) => f.n === 0 },
  vs: { n: 'overflow', rule: 'V = 1', sym: 'overflowed', test: (f) => f.v === 1 },
  vc: { n: 'no overflow', rule: 'V = 0', sym: 'did not overflow', test: (f) => f.v === 0 },
  hi: { n: 'higher (unsigned >)', rule: 'C = 1 and Z = 0', sym: '> (unsigned)', test: (f) => f.c === 1 && f.z === 0 },
  ls: { n: 'lower or same (unsigned ≤)', rule: 'C = 0 or Z = 1', sym: '≤ (unsigned)', test: (f) => f.c === 0 || f.z === 1 },
  lt: { n: 'less than (signed)', rule: 'N ≠ V', sym: '<', test: (f) => f.n !== f.v },
  ge: { n: 'greater or equal (signed)', rule: 'N = V', sym: '≥', test: (f) => f.n === f.v },
  gt: { n: 'greater than (signed)', rule: 'Z = 0 and N = V', sym: '>', test: (f) => f.z === 0 && f.n === f.v },
  le: { n: 'less or equal (signed)', rule: 'Z = 1 or N ≠ V', sym: '≤', test: (f) => f.z === 1 || f.n !== f.v },
  al: { n: 'always', rule: 'always', sym: 'always', test: () => true },
};

const tgtOf = (c: Ctx): TargetOp => c.ins.ops.find((o): o is TargetOp => o.k === 'target')!;
export const nowText = (f: Flags): string => `N${f.n} Z${f.z} C${f.c} V${f.v}`;

export const branchHandlers: Record<string, Handler> = {
  b: {
    check: (i) => (i.ops.length === 1 && i.ops[0].k === 'target' ? null : '"b" needs a label'),
    run(c) {
      const t = tgtOf(c);
      c.role(t.tok, 'tgt', 'jump target');
      c.title = 'Jump';
      c.pseudo = 'goto {0}';
      c.explain = `Always continues execution at ${t.name}, like a goto.`;
      c.P({ t: 'branch', taken: true, from: c.ins.pc, to: t.pc! });
      c.nextPc = t.pc!;
    },
  },
  'b.cond': {
    check: (i) => (i.ops.length === 1 && i.ops[0].k === 'target' ? null : `"b.${i.cond}" needs a label`),
    run(c) {
      const t = tgtOf(c);
      const cond = c.ins.cond!;
      const info = CT[cond];
      const taken = info.test(c.m.flags);
      const f = c.m.flags;
      c.role(t.tok, 'tgt', 'jump target');
      c.flagsIn = true;
      c.title = `Branch if ${info.n}`;
      c.pseudo = `if (${cond}) goto {0}`;
      const lf = c.m.flagsFrom;
      c.explain = `Reads the condition flags${lf ? ` that \`${lf.text}\` set` : ''}. "${cond}" means ${info.n}, which is true when ${info.rule}.${cond === 'al' ? '' : flagQuestion(lf, info.sym, ['lt', 'ge', 'gt', 'le'].includes(cond))} If so, jump to ${t.name}; otherwise carry on.`;
      const fv: Val = { raw: BigInt(f.n * 8 + f.z * 4 + f.c * 2 + f.v), bits: 4, kind: 'flags', text: nowText(f) };
      c.P({ t: 'formula', lane: 0, label: `condition "${cond}"`, template: `{a} ⇒ ${info.rule}?  {r}` });
      c.P({ t: 'flags', mode: 'read', flags: f }, { t: 'move', from: { k: 'flags' }, to: { k: 'eu', lane: 0, slot: 'a' }, val: fv, role: 'flags' });
      c.P({ t: 'produce', lane: 0, val: { raw: taken ? 1n : 0n, bits: 1, kind: 'text', text: taken ? 'true: jump' : 'false: no jump' } });
      c.P({ t: 'branch', taken, from: c.ins.pc, to: taken ? t.pc! : c.ins.pc + 4 });
      if (taken) c.nextPc = t.pc!;
    },
  },
  cbz: cb(true),
  cbnz: cb(false),
  bl: {
    check: (i) => (i.ops.length === 1 && i.ops[0].k === 'target' ? null : '"bl" needs a function label'),
    run(c) {
      const t = tgtOf(c);
      c.role(t.tok, 'tgt', 'function to call');
      c.title = 'Call a function';
      c.pseudo = 'x30 = pc + 4;  goto {0}';
      if (t.pc === null) {
        c.explain = `Calls a function: saves the return address in x30, then jumps. \`${t.name}\` is not in the pasted code (library calls are not simulated), so execution stops here.`;
        c.end = { ok: false, msg: `Stopped: call to ${t.name} is not simulated` };
        c.nextPc = c.ins.pc;
        return;
      }
      const ret = BigInt(c.ins.pc + 4);
      c.explain = `Calls \`${t.name}\`: saves the address of the next instruction in x30 (the link register) so the function knows where to return to, then jumps to it. A \`ret\` at the end of the function jumps back to x30.`;
      c.m.X[30] = ret;
      c.P({ t: 'move', from: { k: 'pc' }, to: { k: 'reg', n: 30 }, val: c.val(ret, 64), role: 'dst' });
      c.P({ t: 'branch', taken: true, from: c.ins.pc, to: t.pc });
      c.nextPc = t.pc;
    },
  },
  tbz: tb(true),
  tbnz: tb(false),
  br: indirect(false),
  blr: indirect(true),
  ret: {
    check: (i) => (i.ops.length === 0 || (i.ops.length === 1 && isGpr(i.ops[0]) && (i.ops[0] as RegOp).n === 30) ? null : '"ret" only supports the default x30'),
    run(c) {
      const lr = c.m.X[30];
      c.title = 'Return to the caller';
      c.pseudo = 'pc = x30   // return';
      c.explain = `Jumps to the address in x30, the link register, which the caller set when it called this function. By convention the function's result is left in x0 (here ${BigInt.asIntN(64, c.m.X[0])}).`;
      c.P({ t: 'move', from: { k: 'reg', n: 30 }, to: { k: 'pc' }, val: c.val(lr, 64), role: 'src1' });
      if (lr === RETURN_SENTINEL) {
        c.end = { ok: true, msg: `Function returned x0 = ${BigInt.asIntN(64, c.m.X[0])}` };
        c.nextPc = c.ins.pc;
      } else {
        c.explain += ' This returns to the instruction after the call.';
        c.nextPc = Number(lr);
      }
    },
  },
};

function cb(zero: boolean): Handler {
  return {
    check: (i) => (i.ops.length === 2 && isGpr(i.ops[0]) && i.ops[1].k === 'target' ? null : `"${i.mnem}" needs a register and a target`),
    run(c) {
      const r = c.ins.ops[0] as RegOp;
      const t = tgtOf(c);
      const v = readGpr(c.m, r);
      const isZero = v === 0n;
      const taken = zero ? isZero : !isZero;
      const bits = r.cls === 'w' ? 32 : 64;
      c.role(r.tok, 'src1', 'value tested');
      c.role(t.tok, 'tgt', 'jump target');
      c.title = zero ? 'Branch if zero' : 'Branch if not zero';
      c.pseudo = `if ({0} ${zero ? '==' : '!='} 0) goto {1}`;
      c.explain = `If ${r.text.toLowerCase()} is ${zero ? '' : 'not '}zero, jump to ${t.name}; otherwise carry on with the next instruction. ${zero ? 'Compilers use this for null-pointer checks. ' : ''}It does not touch the flags.`;
      c.P({ t: 'formula', lane: 0, label: 'test', template: `{a} ${zero ? '==' : '!='} 0 ?  {r}` });
      c.P({ t: 'move', from: gprLoc(r), to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(v, bits), role: 'src1' });
      c.P({ t: 'produce', lane: 0, val: { raw: taken ? 1n : 0n, bits: 1, kind: 'text', text: taken ? 'yes: jump' : 'no: fall through' } });
      c.P({ t: 'branch', taken, from: c.ins.pc, to: taken ? t.pc! : c.ins.pc + 4 });
      if (taken) c.nextPc = t.pc!;
    },
  };
}

/** `tbz` / `tbnz`: jump on one bit of a register. */
function tb(zero: boolean): Handler {
  return {
    check: (i) => (i.ops.length === 3 && isGpr(i.ops[0]) && i.ops[1].k === 'imm' && i.ops[1].v >= 0n && i.ops[1].v < 64n && i.ops[2].k === 'target' ? null : `"${i.mnem}" needs a register, a bit number and a label`),
    run(c) {
      const [r, k] = c.ins.ops as [RegOp, ImmOp];
      const t = tgtOf(c);
      const v = readGpr(c.m, r);
      const bit = (v >> k.v) & 1n;
      const taken = (bit === 0n) === zero;
      c.role(r.tok, 'src1', 'value tested');
      c.role(k.tok, 'src2', 'bit number');
      c.role(t.tok, 'tgt', 'jump target');
      c.title = `Branch if a bit is ${zero ? '0' : '1'}`;
      c.pseudo = `if (bit {1} of {0} == ${zero ? 0 : 1}) goto {2}`;
      c.explain = `Looks at bit ${k.v} of ${r.text.toLowerCase()}, which is ${bit}. It jumps to ${t.name} if the bit is ${zero ? 0 : 1}; otherwise it carries on. It does not touch the flags.`;
      c.P({ t: 'formula', lane: 0, label: 'test a bit', template: `bit ${k.v} of {a} ${zero ? '==' : '!='} 0 ?  {r}` });
      c.P({ t: 'move', from: gprLoc(r), to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(v, r.cls === 'w' ? 32 : 64), role: 'src1' });
      c.P({ t: 'produce', lane: 0, val: { raw: taken ? 1n : 0n, bits: 1, kind: 'text', text: taken ? 'yes: jump' : 'no: fall through' } });
      c.P({ t: 'branch', taken, from: c.ins.pc, to: taken ? t.pc! : c.ins.pc + 4 });
      if (taken) c.nextPc = t.pc!;
    },
  };
}

/** `br` and `blr`: jump to, or call, the address held in a register. */
function indirect(link: boolean): Handler {
  const name = link ? 'blr' : 'br';
  return {
    check: (i) => (i.ops.length === 1 && isGpr(i.ops[0]) && i.ops[0].cls === 'x' ? null : `"${name}" needs an x register`),
    run(c) {
      const r = c.ins.ops[0] as RegOp;
      const to = Number(readGpr(c.m, r));
      const reg = r.text.toLowerCase();
      c.role(r.tok, 'tgt', 'address to go to');
      c.title = link ? 'Call the function in a register' : 'Jump to the address in a register';
      c.pseudo = link ? 'x30 = pc + 4;  goto {0}' : 'goto {0}';
      c.explain = link
        ? `Calls the function whose address is in ${reg} (${hex(BigInt(to))}), such as one passed as a function pointer. The return address goes into x30.`
        : `Continues execution at the address held in ${reg} (${hex(BigInt(to))}). A \`switch\` often computes this address from a table.`;
      if (link) {
        const ret = BigInt(c.ins.pc + 4);
        c.m.X[30] = ret;
        c.P({ t: 'move', from: { k: 'pc' }, to: { k: 'reg', n: 30 }, val: c.val(ret, 64), role: 'dst' });
      }
      c.P({ t: 'branch', taken: true, from: c.ins.pc, to });
      c.nextPc = to;
    },
  };
}
