---
title: Finish the wider x64 and ARM64 instruction coverage
status: done
created: 2026-12-12
summary: The new instructions and the C test programs are written and the programs return the right values. What remains is turning the temporary check into real tests, a UI playback test, the README, the final checks and a report.
---

# Finish the wider x64 and ARM64 instruction coverage

## The request

> Let's broaden the x64 and ARM64 support by supporting more instructions. Can you create a bunch of test cases, by
> creating C examples and compiling them with a local Clang. Add both the C and the asm to the repo, not as examples,
> just as test cases for the test suite. Then implement whatever instructions you need to make the test cases work.
> I'm not interested in 256-bit instructions for x64, just stick to 128-bit.

The test cases stay out of `examples/` and the UI picker. No commit was asked for.

## Where things stand

All of it is **uncommitted** in the working tree on `main`. Read `git status` and `git diff` before editing; do not
discard or redo what is there.

Done:

- `testcases/`: 17 C programs, each with `// expect: N` (the same natively on arm64 and x86-64 at `-O0` and `-O2`),
  `compile.sh`, and 68 generated `.s` files (x64 and arm64, `-O1` and `-O2`).
- Semantics: new `src/isa/{arm64,x64}/semantics/{int,float}.ts`, `src/isa/{fp,vector}.ts`, `src/core/lanes.ts`,
  extended parsers, ALU, SIMD and load/store handlers, the x64 parity flag, and 8/16-lane display in the UI.
- Golden cases for both architectures (`tools/golden/golden.test.ts`, `x64.test.ts`, `values.ts`).
- Two older bugs fixed on the way: x64 addresses with an index and no base (`lea eax, [4*rax+7]`) dropped the index;
  a comma inside a quoted string (`.asciz`) split the directive.

Last results:

| Check | Result |
|---|---|
| `GOLDEN=1 npx vitest run tools/golden/golden.test.ts` (ARM64, all new cases) | 1531 passed (about 6 min) |
| `npx vitest run` (before the ARM64 golden cases were added) | 1039 passed |
| All 68 `.s` files parsed and run to the expected value | 34/34 per architecture |
| `npx tsc --noEmit` | clean, also with the new golden cases |
| `npm run lint`, `npm run build`, a look at the UI | **not run yet** |

The x64 golden cases last ran on their own with 2 failures (real native addresses left in registers). The cases were
fixed and `lea` cases added after that, so confirm them once.

## Steps

- [x] **Test-case suite.** Add `src/isa/cases.test.ts`: for every `testcases/*.c` read `// expect:`; for each of its
  4 `.s` files check that it parses without errors, that the detected architecture is right, and that running from
  `main` leaves the expected value in the low 32 bits of `X[0]`. `src/zz_tmp.test.ts` already has the run loop
  (`newMachine`, `isa.prepare`, `isa.step` until `halted`, capped at 200000 steps): move it over, then **delete
  `src/zz_tmp.test.ts`**.
- [x] **UI playback test.** Add `src/ui/cases.test.ts` (jsdom), built like `src/ui/choreo.test.ts` (`makeStage`,
  `runSteps`, with `phaseMs` 0; move shared helpers rather than copying them). Play each static instruction of every
  `.s` file the first time it runs; assert no throw, no unresolved host, no empty slot, and that the screen agrees
  with the machine. Keep the run time reasonable.
- [x] **ARM64 jump table (small).** The arm64 programs never emit `br` (`switch.c` compiles to selects). Try adding a
  dense switch whose cases each call a different `noinline` function, run `testcases/compile.sh`, and check that the
  new forms run (`adr` and table loads may need support). Verify the new `// expect:` natively.
- [x] **Sources stay honest.** Optional: `tools/golden/cases.test.ts` compiles each C file natively (x86-64 through
  Rosetta on Apple Silicon) and compares with `// expect:`, skipped where `nativeAvailable()` is false.
- [x] **Dead code.** `keyOf` in `src/isa/arm64/semantics/index.ts`: a search of `src` found no user. Confirm, then
  remove it.
- [x] **README.**
  - "Using it", x64 bullet: "Only the instructions in the x64 examples … are supported so far" and the 8/16-bit
    sentence are now untrue. Say what is supported (common integer, SSE/SSE2 integer and floating point) and what is
    not: 256-bit/AVX, the high-byte registers (`ah` …), library calls, writing to global data (read-only here).
    Check each statement against the code; say what ARM64 covers as well.
  - "Golden tests": the x64 flags now include PF.
  - "How it fits together": data directives also take labels and label differences (jump tables).
  - Mention `testcases/` and `compile.sh` under "Develop" or "Adding an instruction".
- [x] **Checks.** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, and
  `GOLDEN=1 npx vitest run tools/golden/x64.test.ts`. Golden runs take several minutes: run them as background jobs.
- [x] **Look at it.** Run the dev server, paste vector test programs (8 and 16 lanes, float lanes) and an x64 one
  that sets flags (now five), and screenshot (`tools/screens/shoot.mjs` or Playwright). Write the images outside the
  repository. Fix overflowing lanes or a broken flag row.
- [x] **Review and report.** Read through the whole diff once. Report what is supported, the two older bugs fixed,
  the limitations (those above, plus the memory panel showing floating-point memory as integers) and that nothing is
  committed.

## Outcome (2026-12-12)

- `keyOf` was already gone.
- The playback test compares registers and lanes by value. Memory cells are left out (a narrower or wider store
  looks different in flight), as are moves to stack addresses below the panel's window.
- Fixed on the way: zeroing after 8- and 16-bit across-lane results and `b`/`h` loads; `ldrb`/`ldrh` chips shown
  signed; a value chip left in the memory panel; role badges over narrow lanes; a garbled operand error; `extr`
  accepting any shift amount.

## Keep in mind

- Explanations and descriptions in handlers are written in our own words; no Arm or Intel manuals (see the README).
- ARM64 golden snippets must not use `x17` or `x18`.
- Do not commit unless the user asks. If they do: branch first, and end the message with
  `Co-authored-by: CodeAlta <noreply@codealta.io>`.
