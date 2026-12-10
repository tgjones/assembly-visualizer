// The slim Monaco entry points ship without their own type declarations: reuse the ones of the package root.
declare module 'monaco-editor/editor/editor.api.js' {
  export * from 'monaco-editor';
}
declare module 'monaco-editor/editor/contrib/hover/browser/hoverContribution.js';
declare module 'monaco-editor/editor/contrib/clipboard/browser/clipboard.js';
declare module 'monaco-editor/editor/contrib/find/browser/findController.js';
declare module 'monaco-editor/editor/contrib/wordOperations/browser/wordOperations.js';
declare module 'monaco-editor/editor/contrib/comment/browser/comment.js';
declare module 'monaco-editor/editor/contrib/indentation/browser/indentation.js';
declare module 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching.js';
declare module 'monaco-editor/editor/editor.worker.js?worker' {
  const W: new () => Worker;
  export default W;
}
