import sumArray from '../examples/sum-array/sum-array.s?raw';
import copyAdd from '../examples/copy-add/copy-add.s?raw';

export interface Example {
  id: string;
  name: string;
  code: string;
}

/** Compiler output that starts at `main`. The first example is the default. */
export const EXAMPLES: readonly Example[] = [
  { id: 'sum-array', name: 'SumArray', code: sumArray },
  { id: 'copy-add', name: 'CopyAdd', code: copyAdd },
];

export const DEFAULT_CODE: string = EXAMPLES[0].code;
