// The compiled test programs of `testcases/`, for the tests (see testcases/compile.sh).
import { readFileSync, readdirSync } from 'node:fs';

export interface TestCase {
  /** File name without extension, such as `switch`. */
  program: string;
  /** What `main` returns. */
  expect: number;
  /** The compiler's output, one entry per architecture and optimisation level. */
  asm: { file: string; isa: 'x64' | 'arm64'; src: string }[];
}

export function testCases(): TestCase[] {
  const files = readdirSync('testcases');
  return files
    .filter((f) => f.endsWith('.c'))
    .map((f) => {
      const name = f.slice(0, -2);
      const expect = readFileSync(`testcases/${f}`, 'utf8').match(/^\/\/ expect: (-?\d+)$/m);
      if (!expect) throw new Error(`testcases/${f} has no "// expect:" line`);
      const asm = (['x64', 'arm64'] as const).flatMap((isa) =>
        ['O1', 'O2'].map((level) => {
          const file = `${name}.${isa}-${level}.s`;
          return { file, isa, src: readFileSync(`testcases/${file}`, 'utf8') };
        }),
      );
      return { program: name, expect: Number(expect[1]), asm };
    });
}
