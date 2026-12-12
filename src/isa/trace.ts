/** What every ISA's semantics use to build the trace of one instruction. */
import type { Machine } from '../core/machine';
import type { Effect, Operand, Role, Trace, Val } from '../core/types';

export const hex = (v: bigint): string => (v < 0n ? '-0x' + (-v).toString(16) : '0x' + v.toString(16));
/** Small numbers in decimal, large ones in hex. */
export const fmtImm = (v: bigint): string => ((v < 0n ? -v : v) < 256n ? v.toString() : hex(v));
export const sgn = (v: bigint): string => (v < 0n ? '−' : '+');
export const abs = (v: bigint): bigint => (v < 0n ? -v : v);

export class ExecError extends Error {
  constructor(
    message: string,
    public ins: { text: string },
    public cause?: unknown,
  ) {
    super(message);
  }
}

/** Says what a condition after `cmp` or a flag-setting instruction asks, e.g. " Was 5 < 7?". */
export function flagQuestion(from: Machine['flagsFrom'], sym: string, signed: boolean): string {
  if (!from) return '';
  const f = (v: bigint): string => (signed ? BigInt.asIntN(from.bits, v) : BigInt.asUintN(from.bits, v)).toString();
  return from.kind === 'cmp' ? ` Was ${f(from.a)} ${sym} ${f(from.b)}?` : ` Was the result (${BigInt.asIntN(from.bits, from.r)}) ${sym} 0?`;
}

export abstract class TraceBuilder {
  phases: Effect[][] = [];
  roles = new Map<number, { role: Role; label: string }>();
  title = '';
  note = '';
  explain = '';
  pseudo = '';
  nextPc: number;
  end: Trace['end'] = null;
  mem: Trace['mem'] = null;
  flagsIn = false;
  flagsOut = false;

  constructor(
    public m: Machine,
    private at: { pc: number; tokens: string[] },
    public index: number,
  ) {
    this.nextPc = at.pc + 4;
  }

  /** The instruction's name as the UI shows it. */
  protected abstract mnemonic(): string;
  /** The register that operand token `tok` names, if it names one. */
  protected abstract regOf(tok: number): Operand['reg'];

  P(...e: (Effect | null | false | undefined)[]): void {
    const a = e.filter((x): x is Effect => !!x);
    if (a.length) this.phases.push(a);
  }
  role(tok: number | undefined, role: Role, label: string): void {
    if (tok !== undefined) this.roles.set(tok, { role, label });
  }
  /** A value for display: pointers (64-bit values inside set-up memory) are shown as such. */
  val(raw: bigint, bits: number, text?: string): Val {
    raw = BigInt.asUintN(bits, raw);
    return { raw, bits, kind: bits === 64 && this.m.isPointer(raw) ? 'ptr' : 'int', text };
  }
  /**
   * Makes sure the vector register is laid out as `arr`; returns the effect that shows the change.
   * `overwritten` says the instruction replaces all of the register, so its old bytes are not shown in the new layout.
   */
  relayout(v: number, arr: string, overwritten = false): Effect | null {
    if (this.m.arr[v] === arr) return null;
    this.m.arr[v] = arr;
    return overwritten ? { t: 'relayout', v, arr, blank: true } : { t: 'relayout', v, arr };
  }

  trace(): Trace {
    return {
      pc: this.at.pc,
      index: this.index,
      mnemonic: this.mnemonic(),
      operands: this.at.tokens.map((text, i) => {
        const r = this.roles.get(i);
        return { text, role: r?.role ?? null, label: r?.label ?? '', reg: this.regOf(i) };
      }),
      title: this.title,
      note: this.note,
      explain: this.explain,
      pseudo: this.pseudo,
      phases: this.phases,
      nextPc: this.nextPc,
      end: this.end,
      mem: this.mem,
      flagsIn: this.flagsIn,
      flagsOut: this.flagsOut,
    };
  }
}
