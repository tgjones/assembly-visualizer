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
import type { Isa } from '../isa/types';

(self as unknown as { MonacoEnvironment: monaco.Environment }).MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
};

const registered = new Set<string>();

/** The editor language that colours an ISA's assembly, registered on first use. */
function languageFor(isa: Isa): string {
  const id = `asm-${isa.id}`;
  if (registered.has(id)) return id;
  registered.add(id);
  monaco.languages.register({ id });
  monaco.languages.setMonarchTokensProvider(id, {
    tokenizer: {
      root: [
        [isa.syntax.comment, 'comment'],
        [/^\s*[^\s;#]+:(?=\s|$)/, 'type.identifier'],
        [/^\s*\.[A-Za-z]+.*$/, 'comment'],
        [/^\s*[A-Za-z][A-Za-z0-9]*(\.[A-Za-z0-9]+)?(?=\s|$)/, 'keyword'],
        [isa.syntax.register, 'variable'],
        [/#?-?\b(0x[0-9a-fA-F]+)\b/, 'number.hex'],
        [/#-?\d+|\b\d+\b/, 'number'],
        [/[A-Za-z_][\w.$]*/, 'identifier'],
      ],
    },
    ignoreCase: false,
  });
  return id;
}
monaco.editor.defineTheme('viz-dark', {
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
  colors: {
    'editor.background': '#0c1016',
    'editor.lineHighlightBackground': '#0c1016',
    'editorGutter.background': '#0c1016',
  },
});
monaco.editor.defineTheme('viz-light', {
  base: 'vs',
  inherit: true,
  rules: [
    { token: 'keyword', foreground: '7a3fd1', fontStyle: 'bold' },
    { token: 'variable', foreground: '1d6fd8' },
    { token: 'number', foreground: 'a5650d' },
    { token: 'number.hex', foreground: '5b6a7e' },
    { token: 'type.identifier', foreground: '0d8a5f' },
    { token: 'type', foreground: '0d8a5f' },
    { token: 'comment', foreground: '7a889b', fontStyle: 'italic' },
  ],
  colors: {
    'editor.background': '#ffffff',
    'editor.lineHighlightBackground': '#ffffff',
    'editorGutter.background': '#ffffff',
  },
});
/** Follows the device's colour scheme, now and when it changes. */
const scheme = window.matchMedia('(prefers-color-scheme: light)');
const applyTheme = (): void => monaco.editor.setTheme(scheme.matches ? 'viz-light' : 'viz-dark');
scheme.addEventListener('change', applyTheme);

const baseOpts: monaco.editor.IStandaloneEditorConstructionOptions = {
  theme: scheme.matches ? 'viz-light' : 'viz-dark',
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
  errors.map((e) => ({
    severity: monaco.MarkerSeverity.Error,
    message: e.message,
    startLineNumber: e.line + 1,
    startColumn: e.col + 1,
    endLineNumber: e.line + 1,
    endColumn: e.endCol + 1,
  }));

export interface TextEditor {
  editor: monaco.editor.IStandaloneCodeEditor;
  getText(): string;
  setText(t: string): void;
  setErrors(e: ParseError[]): void;
}

export function createTextEditor(
  host: HTMLElement,
  language: string,
  text: string,
  opts: monaco.editor.IStandaloneEditorConstructionOptions,
  onChange: (t: string) => void,
): TextEditor {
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
    setErrors: (e) => monaco.editor.setModelMarkers(model, 'asm', toMarkers(e)),
  };
}

/** The code pane: Monaco plus the current-line mark and execution counts. */
export class CodeEditor {
  readonly te: TextEditor;
  private deco: monaco.editor.IEditorDecorationsCollection;
  private lines: ProgramLine[] = [];
  private current: number | null = null;
  private upcoming: number | null = null;
  private counts: Record<number, number> = {};
  private style = document.createElement('style');
  private known = new Set<number>();
  private hover: monaco.editor.IEditorDecorationsCollection;
  /** Called with the pc of the instruction whose "run to here" button was clicked. */
  onRunTo: ((pc: number) => void) | null = null;

  constructor(host: HTMLElement, isa: Isa, text: string, onChange: (t: string) => void) {
    document.head.appendChild(this.style);
    this.te = createTextEditor(
      host,
      languageFor(isa),
      text,
      {
        lineNumbers: 'off',
        glyphMargin: true,
        lineDecorationsWidth: 12,
        lineNumbersMinChars: 0,
        wordWrap: 'off',
      },
      onChange,
    );
    this.deco = this.te.editor.createDecorationsCollection();
    this.hover = this.te.editor.createDecorationsCollection();
    const ed = this.te.editor;
    const pcAt = (line: number): number | null => this.lines.find((l) => l.srcLine === line - 1)?.pc ?? null;
    ed.onMouseMove((e) => {
      const line = e.target.position?.lineNumber;
      const inGutter =
        e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN ||
        e.target.type === monaco.editor.MouseTargetType.GUTTER_LINE_DECORATIONS;
      this.hover.set(
        line &&
          (inGutter || e.target.type === monaco.editor.MouseTargetType.CONTENT_TEXT) &&
          pcAt(line) !== null
          ? [
              {
                range: new monaco.Range(line, 1, line, 1),
                options: {
                  glyphMarginClassName: 'run-here',
                  glyphMarginHoverMessage: { value: 'Run to here' },
                },
              },
            ]
          : [],
      );
    });
    ed.onMouseLeave(() => this.hover.clear());
    ed.onMouseDown((e) => {
      if (e.target.type !== monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN || !e.target.position) return;
      const pc = pcAt(e.target.position.lineNumber);
      if (pc !== null) this.onRunTo?.(pc);
    });
  }

  setIsa(isa: Isa): void {
    monaco.editor.setModelLanguage(this.te.editor.getModel()!, languageFor(isa));
  }

  setProgram(lines: ProgramLine[]): void {
    this.lines = lines;
  }

  /** Marks the line of the instruction shown (`pc`) and, faintly, the one that runs after it (`next`). */
  setCurrent(pc: number | null, next: number | null = null): void {
    const line = (p: number | null): number | null =>
      p === null ? null : (this.lines.find((l) => l.pc === p)?.srcLine ?? null);
    this.current = line(pc);
    this.upcoming = line(next);
    this.refresh();
    if (this.current !== null) this.te.editor.revealLineInCenterIfOutsideViewport(this.current + 1);
  }

  setCounts(counts: Record<number, number>): void {
    this.counts = counts;
    this.refresh();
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
        d.push({
          range: new monaco.Range(l.srcLine + 1, end, l.srcLine + 1, end),
          options: { afterContentClassName: `cnt-after cnt-${n}` },
        });
      }
    }
    if (this.upcoming !== null && this.upcoming !== this.current)
      d.push({
        range: new monaco.Range(this.upcoming + 1, 1, this.upcoming + 1, 1),
        options: { isWholeLine: true, className: 'next-line', linesDecorationsClassName: 'next-line-glyph' },
      });
    if (this.current !== null)
      d.push({
        range: new monaco.Range(this.current + 1, 1, this.current + 1, 1),
        options: { isWholeLine: true, className: 'cur-line', linesDecorationsClassName: 'cur-line-glyph' },
      });
    this.deco.set(d);
  }
}
