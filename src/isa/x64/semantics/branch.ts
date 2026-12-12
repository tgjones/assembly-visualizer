import { RETURN_SENTINEL } from '../../../core/machine';
import type { Flags } from '../../../core/types';
import { flagQuestion } from '../../trace';
import type { RegOp, TargetOp } from '../ast';
import type { Ctx, Handler } from '../common';
import { RSP } from '../registers';
import { flagVal } from './alu';
import { isGpr, lower, toRegister } from '../common';

const COND: Record<string, { n: string; rule: string; sym: string; test: (f: Flags) => boolean }> = {
  e: { n: 'equal (zero)', rule: 'ZF = 1', sym: '==', test: (f) => f.z === 1 },
  ne: { n: 'not equal (not zero)', rule: 'ZF = 0', sym: '≠', test: (f) => f.z === 0 },
  b: { n: 'below (unsigned <)', rule: 'CF = 1', sym: '< (unsigned)', test: (f) => f.c === 1 },
  ae: { n: 'above or equal (unsigned ≥)', rule: 'CF = 0', sym: '≥ (unsigned)', test: (f) => f.c === 0 },
  be: { n: 'below or equal (unsigned ≤)', rule: 'CF = 1 or ZF = 1', sym: '≤ (unsigned)', test: (f) => f.c === 1 || f.z === 1 },
  a: { n: 'above (unsigned >)', rule: 'CF = 0 and ZF = 0', sym: '> (unsigned)', test: (f) => f.c === 0 && f.z === 0 },
  l: { n: 'less (signed <)', rule: 'SF ≠ OF', sym: '<', test: (f) => f.n !== f.v },
  ge: { n: 'greater or equal (signed ≥)', rule: 'SF = OF', sym: '≥', test: (f) => f.n === f.v },
  le: { n: 'less or equal (signed ≤)', rule: 'ZF = 1 or SF ≠ OF', sym: '≤', test: (f) => f.z === 1 || f.n !== f.v },
  g: { n: 'greater (signed >)', rule: 'ZF = 0 and SF = OF', sym: '>', test: (f) => f.z === 0 && f.n === f.v },
  s: { n: 'negative', rule: 'SF = 1', sym: '<', test: (f) => f.n === 1 },
  ns: { n: 'not negative', rule: 'SF = 0', sym: '≥', test: (f) => f.n === 0 },
  o: { n: 'overflow', rule: 'OF = 1', sym: 'overflowed', test: (f) => f.v === 1 },
  no: { n: 'no overflow', rule: 'OF = 0', sym: 'did not overflow', test: (f) => f.v === 0 },
};
const SIGNED = ['l', 'ge', 'le', 'g'];

const target = (c: Ctx): TargetOp => c.ins.ops[0] as TargetOp;
const oneTarget: Handler['check'] = (i) => (i.ops.length === 1 && i.ops[0].k === 'target' ? null : `"${i.mnem}" needs a label`);

export const jcc: Handler = {
  check: oneTarget,
  run(c) {
    const t = target(c);
    const info = COND[c.ins.cond!];
    const f = c.m.flags;
    const taken = info.test(f);
    const from = c.m.flagsFrom;
    c.role(t.tok, 'tgt', 'jump target');
    c.flagsIn = true;
    c.title = `Jump if ${info.n}`;
    c.pseudo = `if (${info.rule}) goto {0}`;
    c.explain = `Reads the flags${from ? ` that \`${from.text}\` set` : ''}. "${c.ins.mnem}" jumps if ${info.n}, which is when ${info.rule}.${flagQuestion(from, info.sym, SIGNED.includes(c.ins.cond!))} If so, continue at ${t.name}; otherwise carry on.`;
    c.P({ t: 'formula', lane: 0, label: `condition "${c.ins.mnem}"`, template: `{a} ⇒ ${info.rule}?  {r}` });
    c.P({ t: 'flags', mode: 'read', flags: f }, { t: 'move', from: { k: 'flags' }, to: { k: 'eu', lane: 0, slot: 'a' }, val: flagVal(f), role: 'flags' });
    c.P({ t: 'produce', lane: 0, val: { raw: taken ? 1n : 0n, bits: 1, kind: 'text', text: taken ? 'true: jump' : 'false: no jump' } });
    c.P({ t: 'branch', taken, from: c.ins.pc, to: taken ? t.pc! : c.ins.pc + 4 });
    if (taken) c.nextPc = t.pc!;
  },
};

/** `sete`, `setb` and the rest: 1 in a byte register when the condition holds, else 0. */
export const setcc: Handler = {
  check: (i) => (i.ops.length === 1 && isGpr(i.ops[0]) && i.ops[0].cls === 'r8' ? null : `"${i.mnem}" needs an 8-bit register`),
  run(c) {
    const d = c.ins.ops[0] as RegOp;
    const info = COND[c.ins.cond!];
    const f = c.m.flags;
    const bit = info.test(f) ? 1n : 0n;
    const from = c.m.flagsFrom;
    c.role(d.tok, 'dst', 'destination byte');
    c.flagsIn = true;
    c.title = `Set a byte if ${info.n}`;
    c.pseudo = `{0} = (${info.rule}) ? 1 : 0`;
    c.explain = `Reads the flags${from ? ` that \`${from.text}\` set` : ''} and writes 1 to ${lower(d)} if ${info.n}, which is when ${info.rule}, and 0 if not.${flagQuestion(from, info.sym, SIGNED.includes(c.ins.cond!))} Only the lowest 8 bits of the full register change.`;
    c.P({ t: 'formula', lane: 0, label: `condition "${c.ins.mnem}"`, template: `{a} ⇒ ${info.rule}?  {r}` });
    c.P({ t: 'flags', mode: 'read', flags: f }, { t: 'move', from: { k: 'flags' }, to: { k: 'eu', lane: 0, slot: 'a' }, val: flagVal(f), role: 'flags' });
    c.P({ t: 'produce', lane: 0, val: c.val(bit, 8) });
    c.P(toRegister(c, d, { k: 'eu', lane: 0, slot: 'r' }, c.val(bit, 8), 'dst'));
  },
};

/** `call` and `ret` move rsp by 8; this shows the calculation and applies it. */
function moveRsp(c: Ctx, by: 8n | -8n): void {
  const old = c.m.X[RSP];
  const now = BigInt.asUintN(64, old + by);
  c.P({ t: 'formula', lane: 0, label: by < 0n ? 'make room on the stack' : 'take it off the stack', template: `{a} ${by < 0n ? '−' : '+'} 8 = {r}` });
  c.P({ t: 'move', from: { k: 'reg', n: RSP }, to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(old, 64), role: 'addr' });
  c.P({ t: 'produce', lane: 0, val: c.val(now, 64) });
  c.m.X[RSP] = now;
  c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: { k: 'reg', n: RSP }, val: c.val(now, 64), role: 'addr' });
}

export const branchHandlers: Record<string, Handler> = {
  jmp: {
    check: oneTarget,
    run(c) {
      const t = target(c);
      c.role(t.tok, 'tgt', 'jump target');
      c.title = 'Jump';
      c.pseudo = 'goto {0}';
      c.explain = `Always continues execution at ${t.name}, like a goto.`;
      c.P({ t: 'branch', taken: true, from: c.ins.pc, to: t.pc! });
      c.nextPc = t.pc!;
    },
  },
  call: {
    check: oneTarget,
    run(c) {
      const t = target(c);
      c.role(t.tok, 'tgt', 'function to call');
      c.title = 'Call a function';
      c.pseudo = 'rsp = rsp − 8;  mem64[rsp] = next address;  goto {0}';
      if (t.pc === null) {
        c.explain = `Calls a function. \`${t.name}\` is not in the pasted code (library calls are not simulated), so execution stops here.`;
        c.end = { ok: false, msg: `Stopped: call to ${t.name} is not simulated` };
        c.nextPc = c.ins.pc;
        return;
      }
      const ret = BigInt(c.ins.pc + 4);
      c.explain = `Calls \`${t.name}\`: pushes the address of the next instruction onto the stack, then jumps. The function's \`ret\` pops that address to know where to come back to.`;
      moveRsp(c, -8n);
      const rsp = c.m.X[RSP];
      c.m.write(rsp, 8, ret);
      c.mem = { addr: rsp, size: 8, write: true };
      c.P({ t: 'move', from: { k: 'pc' }, to: { k: 'mem', addr: rsp, size: 8 }, val: c.val(ret, 64), role: 'dst' });
      c.P({ t: 'branch', taken: true, from: c.ins.pc, to: t.pc });
      c.nextPc = t.pc;
    },
  },
  ret: {
    check: (i) => (i.ops.length === 0 ? null : '"ret" is supported without operands'),
    run(c) {
      const rsp = c.m.X[RSP];
      const to = c.m.read(rsp, 8);
      const result = BigInt.asIntN(64, c.m.X[0]);
      c.title = 'Return to the caller';
      c.pseudo = 'pc = mem64[rsp];  rsp = rsp + 8   // return';
      c.explain = `Pops the return address off the stack, which \`call\` pushed, and jumps to it. By convention the function's result is left in rax (here ${result}).`;
      c.mem = { addr: rsp, size: 8, write: false };
      c.P({ t: 'move', from: { k: 'mem', addr: rsp, size: 8 }, to: { k: 'pc' }, val: c.val(to, 64), role: 'src1' });
      moveRsp(c, 8n);
      if (to === RETURN_SENTINEL) {
        c.end = { ok: true, msg: `Function returned rax = ${result}` };
        c.nextPc = c.ins.pc;
      } else {
        c.explain += ' This returns to the instruction after the call.';
        c.nextPc = Number(to);
      }
    },
  },
};
