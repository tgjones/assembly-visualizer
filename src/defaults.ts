import assembly from '../assembly.txt?raw';

/** The default program, and its call setup written as ordinary, editable setup text. */
export const DEFAULT_CODE: string = assembly;
export const DEFAULT_SETUP = `# What the function is called with. x0 points at a block called "arr".
x0 = &arr

arr:
  header: bytes[24]
  length: u64 = count(data)    # computed from the array below
  data:   i32[27] = 1..27
`;
