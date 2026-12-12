import sumArray from '../examples/sum-array/sum-array.s?raw';
import sumArrayGcc from '../examples/sum-array-gcc/sum-array-gcc.s?raw';
import sumArrayX64 from '../examples/sum-array-x64/sum-array-x64.s?raw';
import copyAdd from '../examples/copy-add/copy-add.s?raw';
import copyAddVectorizable from '../examples/copy-add-vectorizable/copy-add-vectorizable.s?raw';
import copyAddX64 from '../examples/copy-add-x64/copy-add-x64.s?raw';
import copyAddVectorizableX64 from '../examples/copy-add-vectorizable-x64/copy-add-vectorizable-x64.s?raw';

export interface Example {
  id: string;
  name: string;
  code: string;
}

/** Compiler output that starts at `main`. The first example is the default. */
export const EXAMPLES: readonly Example[] = [
  { id: 'sum-array', name: 'SumArray (ARM64, Clang)', code: sumArray },
  { id: 'sum-array-gcc', name: 'SumArray (ARM64, GCC)', code: sumArrayGcc },
  { id: 'sum-array-x64', name: 'SumArray (x64, Clang)', code: sumArrayX64 },
  { id: 'copy-add', name: 'CopyAdd (ARM64, Clang)', code: copyAdd },
  { id: 'copy-add-x64', name: 'CopyAdd (x64, Clang)', code: copyAddX64 },
  { id: 'copy-add-vectorizable', name: 'CopyAddVectorizable (ARM64, Clang)', code: copyAddVectorizable },
  { id: 'copy-add-vectorizable-x64', name: 'CopyAddVectorizable (x64, Clang)', code: copyAddVectorizableX64 },
];

export const DEFAULT_CODE: string = EXAMPLES[0].code;
