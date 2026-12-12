import sumArray from '../examples/sum-array/sum-array.s?raw';
import sumArrayGcc from '../examples/sum-array-gcc/sum-array-gcc.s?raw';
import sumArrayX64 from '../examples/sum-array-x64/sum-array-x64.s?raw';
import copyAdd from '../examples/copy-add/copy-add.s?raw';
import copyAddVectorizable from '../examples/copy-add-vectorizable/copy-add-vectorizable.s?raw';

export interface Example {
  id: string;
  name: string;
  code: string;
}

/** Compiler output that starts at `main`. The first example is the default. */
export const EXAMPLES: readonly Example[] = [
  { id: 'sum-array', name: 'SumArray', code: sumArray },
  { id: 'sum-array-gcc', name: 'SumArray (GCC)', code: sumArrayGcc },
  { id: 'sum-array-x64', name: 'SumArray (x64)', code: sumArrayX64 },
  { id: 'copy-add', name: 'CopyAdd', code: copyAdd },
  { id: 'copy-add-vectorizable', name: 'CopyAddVectorizable', code: copyAddVectorizable },
];

export const DEFAULT_CODE: string = EXAMPLES[0].code;
