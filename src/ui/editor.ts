import * as monaco from 'monaco-editor/editor/editor.api.js';
import 'monaco-editor/editor/contrib/hover/browser/hoverContribution.js';
import 'monaco-editor/editor/contrib/clipboard/browser/clipboard.js';
import 'monaco-editor/editor/contrib/find/browser/findController.js';
import 'monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js';
import 'monaco-editor/editor/contrib/comment/browser/comment.js';
import 'monaco-editor/editor/contrib/indentation/browser/indentation.js';
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import type { ParseError, ProgramLine } from '../core/types';

(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = { getWorker: () => new EditorWorker() };

monaco.languages.register({ id: 'arm64asm' });
monaco.languages.setMonarchTokensProvider('arm64asm', {
  tokenizer: {
    root: [
      [/(;|\/\/).*$/, 'comment'],
      [/^\s*[^\s;]+:(?=\s|$)/, 'type.identifier'],
      [/^\s*\.[A-Za-z]+.*$/, 'comment'],
      [/\b[A-Za-z][A-Za-z0-9]*(\.[A-Za-z0-9]+)?(?=\s|$)/, { cases: { '@default': 'keyword' } }],
      [/\b(sp|wsp|xzr|wzr|[xwqvsd]\d+)(\.\w+)?(\[\d+\])?\b/, 'variable'],
      [/#-?(0x[0-9a-fA-F]+|\d+)/, 'number'],
      [/\b0x[0-9a-fA-F]+\b/, 'number.hex'],
      [/[A-Za-z_][\w.$]*/, 'identifier'],
    ],
  },
  ignoreCase: false,
});
monaco.languages.register({ id: 'avsetup' });
monaco.languages.setMonarchTokensProvider('avsetup', {
  tokenizer: {
    root: [
      [/(#|\/\/).*$/, 'comment'],
      [/\b(u8|u16|u32|u64|i8|i16|i32|i64|bytes|ptr)\b/, 'type'],
      [/\b(count|sizeof|random|fill|seed|align|at|null)\b/, 'keyword'],
      [/\bx\d+\b/, 'variable'],
      [/&[A-Za-z_][\w.]*/, 'variable'],
      [/-?(0x[0-9a-fA-F]+|\d+)/, 'number'],
    ],
  },
});
monaco.editor.defineTheme('viz', {
  base: 'vs-dark',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: 'c4a4ff', fontStyle: 'bold' },
    { token: 'variable', foreground: '7fc3ff' },
    { token: 'number', foreground: 'ffc53d' },
    { token: 'number.hex', foreground: '8393a7' },
    { token: 'type.identifier', foreground: '34d399' },
    { token: 'type', foreground: '34d399' },
    { token: 'comment', foreground: '5f6f86', fontStyle: 'italic' },
  ],
  colors: { 'editor.background': '#0c1016', 'editor.lineHighlightBackground': '#0c1016', 'editorGutter.background': '#0c1016' },
});

const baseOpts: monaco.editor.IStandaloneEditorConstructionOptions = {
  theme: 'viz',
  minimap: { enabled: false },
  fontSize: 13,
  lineHeight: 22,
  scrollBeyondLastLine: false,
  automaticLayout: true,
  renderLineHighlight: 'none',
  overviewRulerLanes: 0,
  folding: false,
  glyphMargin: false,
  contextmenu: false,
  scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
};

const toMarkers = (errors: ParseError[]): monaco.editor.IMarkerData[] =>
  errors.map((e) => ({ severity: monaco.MarkerSeverity.Error, message: e.message, startLineNumber: e.line + 1, startColumn: e.col + 1, endLineNumber: e.line + 1, endColumn: e.endCol + 1 }));

export interface TextEditor {
  editor: monaco.editor.IStandaloneCodeEditor;
  getText(): string;
  setText(t: string): void;
  setErrors(e: ParseError[]): void;
}

export function createTextEditor(host: HTMLElement, language: string, text: string, opts: monaco.editor.IStandaloneEditorConstructionOptions, onChange: (t: string) => void): TextEditor {
  const editor = monaco.editor.create(host, { ...baseOpts, language, value: text, ...opts });
  const model = editor.getModel()!;
  let silent = false;
  editor.onDidChangeModelContent(() => {
    if (!silent) onChange(editor.getValue());
  });
  return {
    editor,
    getText: () => editor.getValue(),
    setText(t) {
      if (t === editor.getValue()) return;
      silent = true;
      editor.setValue(t);
      silent = false;
    },
    setErrors: (e) => monaco.editor.setModelMarkers(model, language, toMarkers(e)),
  };
}

/** The code pane: Monaco plus the current-line mark, execution counts and branch arrows. */
export class CodeEditor {
  readonly te: TextEditor;
  private deco: monaco.editor.IEditorDecorationsCollection;
  private lines: ProgramLine[] = [];
  private current: number | null = null;
  private upcoming: number | null = null;
  private counts: Record<number, number> = {};
  private hotFrom: number | null = null;
  private style = document.createElement('style');
  private known = new Set<number>();

  constructor(host: HTMLElement, private arcs: SVGSVGElement, text: string, onChange: (t: string) => void) {
    document.head.appendChild(this.style);
    this.te = createTextEditor(host, 'arm64asm', text, { lineNumbers: 'off', lineDecorationsWidth: 72, lineNumbersMinChars: 0, wordWrap: 'off' }, onChange);
    this.deco = this.te.editor.createDecorationsCollection();
    this.te.editor.onDidScrollChange(() => this.drawArcs());
    this.te.editor.onDidLayoutChange(() => this.drawArcs());
    this.te.editor.onDidContentSizeChange(() => this.drawArcs());
  }

  setProgram(lines: ProgramLine[]): void {
    this.lines = lines;
    this.drawArcs();
  }

  /** Marks the line of the instruction shown (`pc`) and, faintly, the one that runs after it (`next`). */
  setCurrent(pc: number | null, next: number | null = null): void {
    const line = (p: number | null): number | null => (p === null ? null : (this.lines.find((l) => l.pc === p)?.srcLine ?? null));
    this.current = line(pc);
    this.upcoming = line(next);
    this.refresh();
    if (this.current !== null) this.te.editor.revealLineInCenterIfOutsideViewport(this.current + 1);
  }

  setCounts(counts: Record<number, number>): void {
    this.counts = counts;
    this.refresh();
  }

  setHot(fromPc: number | null): void {
    this.hotFrom = fromPc;
    this.drawArcs();
  }

  setReadOnly(ro: boolean): void {
    this.te.editor.updateOptions({ readOnly: ro });
  }

  private refresh(): void {
    const d: monaco.editor.IModelDeltaDecoration[] = [];
    for (const l of this.lines) {
      const n = this.counts[l.pc];
      if (n) {
        if (!this.known.has(n)) {
          this.known.add(n);
          this.style.textContent += `.cnt-${n}::after{content:"${n}×";}\n`;
        }
        const end = this.te.editor.getModel()!.getLineMaxColumn(l.srcLine + 1);
        d.push({ range: new monaco.Range(l.srcLine + 1, end, l.srcLine + 1, end), options: { afterContentClassName: `cnt-after cnt-${n}` } });
      }
    }
    if (this.upcoming !== null && this.upcoming !== this.current) d.push({ range: new monaco.Range(this.upcoming + 1, 1, this.upcoming + 1, 1), options: { isWholeLine: true, className: 'next-line', linesDecorationsClassName: 'next-line-glyph' } });
    if (this.current !== null) d.push({ range: new monaco.Range(this.current + 1, 1, this.current + 1, 1), options: { isWholeLine: true, className: 'cur-line', linesDecorationsClassName: 'cur-line-glyph' } });
    this.deco.set(d);
  }

  drawArcs(): void {
    const ed = this.te.editor;
    const lh = ed.getOption(monaco.editor.EditorOption.lineHeight);
    const scroll = ed.getScrollTop();
    const y = (srcLine: number): number => ed.getTopForLineNumber(srcLine + 1) - scroll + lh / 2;
    const arcs: { from: number; to: number; pc: number; lo: number; hi: number; L: number }[] = [];
    for (const l of this.lines) {
      if (l.target === null) continue;
      const to = this.lines.find((x) => x.pc === l.target);
      if (!to || to.srcLine === l.srcLine) continue;
      arcs.push({ from: l.srcLine, to: to.srcLine, pc: l.pc, lo: Math.min(l.srcLine, to.srcLine), hi: Math.max(l.srcLine, to.srcLine), L: 0 });
    }
    arcs.sort((a, b) => a.hi - a.lo - (b.hi - b.lo));
    const lanes: typeof arcs[] = [];
    for (const a of arcs) {
      let L = 0;
      while ((lanes[L] ?? []).some((o) => !(o.hi < a.lo || o.lo > a.hi))) L++;
      (lanes[L] ??= []).push(a);
      a.L = L;
    }
    const W = 60;
    const step = Math.min(7, (W - 8) / Math.max(1, lanes.length));
    this.arcs.innerHTML =
      `<defs><marker id="ah" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L6,3 L0,6 z" fill="#5b6b82"/></marker></defs>` +
      arcs.map((a) => { const x = W - 6 - a.L * step; return `<path class="arc${this.hotFrom === a.pc ? ' hot' : ''}" d="M ${W} ${y(a.from)} H ${x} V ${y(a.to)} H ${W - 1}" marker-end="url(#ah)"/>`; }).join('');
  }
}
