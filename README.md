# Assembly Visualizer

Paste the ARM64 or x64 output of a compiler (such as Godbolt) and step through it from `main`. The animation shows how
each instruction moves values between memory, general registers, vector registers and the execution unit.
Everything runs in the browser; the site is static and hosted on GitHub Pages.

*Screenshot: the CI job "screenshots" uploads current ones as an artifact; add one here after the first deploy.*

## Using it

1. **Code** (left): paste the assembly that Godbolt prints for a small C or C++ program, with `-O1` to `-O3`,
   "Compile to binary object" off. The architecture is detected from the registers the code names.
   - **ARM64:** an AArch64 clang or GCC compiler (GCC's plain `ble`, `cmp w3, 0` and `.set .LANCHOR0,. + 0`
     spellings work too). Literal pools use `adrp` with `:lo12:`. Supported: the common integer instructions, loads and
     stores of 8 to 128 bits, scalar floating point (single and double) and much of NEON. Not supported: atomics,
     structure loads and stores (`ld1`-`ld4`, `st1`-`st4`, other than `ld1r`), half-precision, the `frint`
     rounding instructions, saturating narrows, `tbl` and SVE.
   - **x64:** an x86-64 clang compiler with Intel syntax and no `-march` or `-mavx` option, so that vectors stay
     128-bit (SSE2). Supported: the common integer instructions, and SSE/SSE2 integer and floating point. Not
     supported: AVX and 256-bit registers, SSE3 and later, `popcnt`/`lzcnt` and the BMI instructions, string and
     atomic instructions, the high-byte registers (`ah`, `bh` ...), and 8-bit or 16-bit `mul` and `div`.

   Labels (`.LBB0_3:`, `SumArray(ArrayInt*):`), comments, directives and data (`.word`, `.asciz`, jump tables) work.
   Global variables can be written; constants and literal pools (`.rodata`, `.data.rel.ro`, `.text`) cannot. Without
   section directives, as with Godbolt's "Directives" filter, all data can be written. Code addresses are made up:
   4 bytes per instruction. The run starts at `main`, or at the first instruction when there is no `main`; `bl` or
   `call` really calls a function in the pasted code and `ret` returns. Calls to functions that are not in the code
   (`printf`, `malloc`, ...) are not simulated and stop the run. In the memory panel the stack starts with its top part
   and extends downwards as the program uses more of it; memory is shown as integers, floating-point data too. Errors are marked in the editor. The examples are in
   [`examples/`](examples); the picker in the header switches between them, and `sum-array` is the default.
2. **Step** (→), **Back** (←), **Run** (Space), **Reset** (R), and the speed menu. The address bar holds a link to the
   program and the step you are on, and **Share** copies it. Links made before the Godbolt format show a parse error: the old
   `addr:` disassembly style is no longer read.

## Develop

```
npm install
npm run dev          # local dev server
npm test             # unit tests, plus the golden tests that this machine can run
npm run test:golden  # compare the emulator with native execution (needs clang)
npm run build        # production build; VITE_BASE=/repo-name/ for GitHub Pages
node tools/screens/shoot.mjs <url> <outdir> [steps]   # screenshots at 1280×720, 1440×800 and 1920×1080
```

### How it fits together

`src/core` (machine state, effects and traces) and `src/ui` never import an ISA directly; they use the interface in
`src/isa/types.ts`. `src/isa/arm64` and `src/isa/x64` hold each parser, the semantics and the descriptions; `src/isa`
itself has what they share (labels and data directives, including the label differences of jump tables, lanes and
floating point, building a trace, detecting the architecture). Running one instruction
returns a **trace**: ordered phases of effects (`move`, `formula`, `produce`, `flags`, `relayout`, `branch`, `zero`).
The choreographer (`src/ui/choreo.ts`) plays a trace as moves of persistent value elements and always ends by
reconciling the screen with the machine.

### Adding an instruction

1. Add a handler to the table of its family in `src/isa/<arch>/semantics/` (`check` validates the operand shape, `run`
   mutates the machine and emits phases of effects plus the title, explanation and pseudo-code). Write the
   description in your own words from the observed behaviour.
2. Add edge-value cases to `tools/golden/golden.test.ts` (ARM64) or `tools/golden/x64.test.ts`: they run the instruction natively and compare registers,
   flags and memory with the emulator.
3. Change the parser only if the instruction needs a new operand form (`src/isa/<arch>/parser.ts`).

### Test programs

`testcases/` holds small C programs, each with the value `main` returns (`// expect: N`), and their assembly for x64
and ARM64 at `-O1` and `-O2`. The tests run every `.s` file in the emulator, play it on the stage and, where the
machine can, compile the C natively to check the expected value. After changing or adding a `.c` file, run
`testcases/compile.sh`.

### Golden tests

`tools/golden` compiles a tiny C driver and one assembly wrapper per case with `clang`, runs each case natively with
given registers, flags and memory, and compares the registers, flags and two memory areas with the emulator.

- **ARM64** (Apple Silicon only): X0–X30, SP, NZCV and V0–V31. Snippets must not use `x17` (the wrapper's scratch
  register) or `x18` (clobbered by the OS).
- **x64** (an x86-64 Linux or macOS machine, or Apple Silicon through Rosetta): the 16 general registers, CF, ZF, SF,
  OF, PF and XMM0–XMM15. Flags that the processor leaves undefined (OF after a shift by more than 1) are not compared. On
  Apple Silicon this checks against Rosetta's translation; the Linux CI job runs it on x86-64 hardware.

### Sources for instruction information

The instruction semantics are checked by running them natively (the golden tests). Syntax and aliases come from
open-source toolchains. No proprietary Arm or Intel documentation is read, quoted or shipped.
