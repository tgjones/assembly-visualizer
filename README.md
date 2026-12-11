# ARM64 Visualizer

Paste the ARM64 output of a compiler (such as Godbolt) and step through it from `main`. The animation shows how
each instruction moves values between memory, general registers, vector registers and the execution unit.
Everything runs in the browser; the site is static and hosted on GitHub Pages.

*Screenshot: the CI job "screenshots" uploads current ones as an artifact; add one here after the first deploy.*

## Using it

1. **Code** (left): paste the assembly that Godbolt prints for a small C or C++ program. Choose the AArch64 clang
   compiler with `-O1` to `-O3`, leave "Compile to binary object" off, and copy the output pane. Labels
   (`.LBB0_3:`, `SumArray(ArrayInt*):`), comments, directives and literal pools (`adrp` with `:lo12:`, `.word`) work.
   The run starts at `main`, or at the first instruction when there is no `main`; `bl` really calls a function in the
   pasted code and `ret` returns. Calls to functions that are not in the code (`printf`, `malloc`, ...) are not
   simulated and stop the run. Errors are marked in the editor. The default example is
   [`examples/sum-array`](examples/sum-array).
2. **Call setup** (optional; header button): only needed to run a function that takes arguments when the code has no
   `main`. Describe the arguments and memory in a small language, or in the form view. For example, `SumArray` of
   the default example, run without its `main`, takes a pointer to a length followed by the numbers:

   ```
   x0 = &list

   list:
     length: u32 = count(data)
     data:   i32[27] = 1..27
   ```

   Fields are laid out in order with natural alignment (`@ +0x20` pins an offset, `align 16` pads). Types are
   `u8`–`u64`, `i8`–`i64`, `ptr` and `bytes[n]`; initialisers are `1..27`, `[3, 1, 4]`, `fill(0)` and
   `random(-20, 50, seed 1)`; expressions are `count(f)`, `sizeof(f)`, `&block`, `&block.field`, `null`.
   The ruler shows the layout and marks what the code reads; the sliders in the header change array lengths.
3. **Step** (→), **Back** (←), **Run** (Space), **Reset** (R), and the speed menu. **Share** copies a link that
   contains the program and the setup. Links made before the Godbolt format show a parse error: the old
   `addr:` disassembly style is no longer read.

## Develop

```
npm install
npm run dev          # local dev server
npm test             # unit tests (on Apple Silicon this includes the golden tests)
npm run test:golden  # compare the emulator with real hardware (Apple Silicon + clang only)
npm run build        # production build; VITE_BASE=/repo-name/ for GitHub Pages
node tools/screens/shoot.mjs <url> <outdir> [steps]   # screenshots at 1280×720, 1440×800 and 1920×1080
```

### How it fits together

`src/core` (machine state, effects and traces) and `src/ui` never import an ISA directly; they use the interface in
`src/isa/types.ts`. `src/isa/arm64` holds the parser, the semantics and the descriptions. Running one instruction
returns a **trace**: ordered phases of effects (`move`, `formula`, `produce`, `flags`, `relayout`, `branch`, `zero`).
The choreographer (`src/ui/choreo.ts`) plays a trace as moves of persistent value elements and always ends by
reconciling the screen with the machine.

### Adding an instruction

1. Add a handler to the table of its family in `src/isa/arm64/semantics/` (`check` validates the operand shape, `run`
   mutates the machine and emits phases of effects plus the title, explanation and pseudo-code). Write the
   description in your own words from the observed behaviour.
2. Add edge-value cases to `tools/golden/golden.test.ts`: they run the instruction natively and compare registers,
   flags and memory with the emulator.
3. Add the mnemonic to the parser only if it needs a new operand form (`src/isa/arm64/parser.ts`).

### Golden tests

`tools/golden` compiles a tiny C driver and one assembly wrapper per case with `clang -arch arm64`, runs each case
natively with given registers, flags and memory, and compares X0–X30, SP, NZCV, V0–V31 and two memory areas with
the emulator. Snippets must not use `x17` (the wrapper's scratch register) or `x18` (clobbered by the OS).

### Sources for instruction information

The instruction semantics come from running real hardware (the golden tests). Syntax and aliases come from
open-source toolchains. No proprietary Arm documentation is read, quoted or shipped.
