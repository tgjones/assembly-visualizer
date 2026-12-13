// The `// expect:` value of every program in testcases/ is what the C source really returns: compiled and run natively.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { testCases } from '../../src/isa/testcases';
import { nativeAvailable, x64Available } from './native';

/** The `-arch` options for every architecture this machine can run. */
const archs = [
  ...(nativeAvailable() ? [{ arch: 'arm64', args: ['-arch', 'arm64'] }] : []),
  ...(x64Available() ? [{ arch: 'x86-64', args: process.platform === 'darwin' ? ['-arch', 'x86_64'] : [] }] : []),
];

function run(command: string, args: string[]): string {
  const r = spawnSync(command, args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`${command} ${args.join(' ')} failed:\n${r.stderr}`);
  return r.stdout;
}

describe.skipIf(!archs.length)('testcases: the expected values are the native results', () => {
  // skipIf still runs this body, so nothing is created out here.
  describe.each(testCases())('testcases/$program.c', ({ program, expect: value }) => {
    it.each(archs)('$arch', ({ args }) => {
      const dir = mkdtempSync(join(tmpdir(), 'testcase-'));
      const main = join(dir, 'main.c');
      const object = join(dir, 'case.o');
      const binary = join(dir, 'case');
      writeFileSync(main, '#include <stdio.h>\nint tc_main(void);\nint main(void) { printf("%d", tc_main()); return 0; }\n');
      run('clang', [...args, '-O1', '-Dmain=tc_main', '-c', `testcases/${program}.c`, '-o', object]);
      run('clang', [...args, main, object, '-o', binary, '-lm']); // Linux keeps sqrt() in libm
      expect(Number(run(binary, []))).toBe(value);
    });
  });
});
