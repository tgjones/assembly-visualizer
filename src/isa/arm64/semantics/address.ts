import type { RegOp, TargetOp } from '../ast';
import { Ctx, type Handler, gprLoc, hex, isGpr, writeGpr } from '../common';

function make(page: boolean): Handler {
  const name = page ? 'adrp' : 'adr';
  return {
    check: (i) => (i.ops.length === 2 && isGpr(i.ops[0]) && (i.ops[0] as RegOp).cls === 'x' && i.ops[1].k === 'target' ? null : `"${name}" needs an x register and a label`),
    run(c: Ctx) {
      const d = c.ins.ops[0] as RegOp;
      const t = c.ins.ops[1] as TargetOp;
      const addr = BigInt(t.pc!);
      const r = page ? addr & ~0xfffn : addr;
      c.role(d.tok, 'dst', 'destination');
      c.role(t.tok, 'src1', page ? 'label whose page is wanted' : 'label whose address is wanted');
      c.title = page ? 'Address of a 4 KiB page' : 'Address of a label';
      c.pseudo = page ? '{0} = &label & ~0xfff' : '{0} = &label';
      c.explain = page
        ? `Puts the address of the 4 KiB page that holds \`${t.name}\` in ${d.text.toLowerCase()} (${hex(addr)} with the low 12 bits cleared = ${hex(r)}). An instruction cannot hold a full address, so the compiler builds it in two steps: \`adrp\` gets the page, then an \`ldr\` or \`add\` with \`:lo12:${t.name}\` adds the offset inside the page (${hex(addr & 0xfffn)}).`
        : `Puts the address of \`${t.name}\` (${hex(addr)}) in ${d.text.toLowerCase()}.`;
      c.P({ t: 'formula', lane: 0, label: page ? 'page of label' : 'address of label', template: page ? '{a} & ~0xfff = {r}' : '{a} = {r}' });
      c.P({ t: 'move', from: { k: 'imm', tok: t.tok }, to: { k: 'eu', lane: 0, slot: 'a' }, val: c.val(addr, 64, hex(addr)), role: 'src1' });
      c.P({ t: 'produce', lane: 0, val: c.val(r, 64, hex(r)) });
      writeGpr(c.m, d, r);
      c.P({ t: 'move', from: { k: 'eu', lane: 0, slot: 'r' }, to: gprLoc(d), val: c.val(r, 64, hex(r)), role: 'dst' });
    },
  };
}

export const addressHandlers: Record<string, Handler> = { adrp: make(true), adr: make(false) };
