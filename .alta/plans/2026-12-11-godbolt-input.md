---
title: Godbolt-style input and a `main` entry point
status: done
created: 2026-12-11
summary: Replace the home-made disassembly format and the call-setup requirement with Godbolt (compiler) output. The program starts at `main`, calls between functions really execute, and literal pools (`adrp` + `:lo12:`) and data directives (`.word`) work. The default example becomes `examples/sum-array`.
---

# Godbolt-style input and a `main` entry point

## Goal

Paste the output of Godbolt (clang, AArch64) for a small C or C++ program, press **Step**, and watch it run from `main`
with no argument setup. The default example is `examples/sum-array/` (`sum-array.cpp`, `sum-array.s`; expected exit
value `main` returns: **684**, the sum of the 27 items).

## Decisions

| Topic | Decision |
|---|---|
| Input format | Compiler assembly as printed by Godbolt: labels (`.LBB0_3:`, `SumArray(ArrayInt*):`), no addresses, directives, literal pools. **The old `addr:` disassembly style is dropped**, together with `assembly.txt`, hex branch targets and Apple-style `add.4s v0, v4, v0`. Addresses are synthetic (4 bytes per instruction) and never shown. |
| Entry point | `main` if the program has that label, else the first instruction. |
| Calls | `bl` really calls (sets `x30`, jumps); `ret` returns to `x30`; `ret` to the outermost sentinel ends the run. A `bl` to a label that does not exist stops the run with "call to `name` is not simulated". |
| Call setup | Stays, but optional and empty by default. It is the only way to run a function with arguments (a snippet without `main`). |
| Data | Data directives place bytes in a read-only `data` region at a page-aligned base. Data labels get real addresses, so `adrp` shows a page and `:lo12:` the offset in it. |
| Scope | Instructions needed by the example, plus what typical `-O0`/`-O1` output of small integer functions uses. Not libc calls, atomics, `mrs`, jump tables. |

## Verified facts (from reading the code)

- The parser already assigns addresses to lines without a prefix, accepts `.`-prefixed label names, and skips every directive ([src/isa/arm64/parser.ts](../../src/isa/arm64/parser.ts#L120)). Label operands of branches resolve through a label map.
- It cannot parse `SumArray(ArrayInt*):` (label regex stops at `(`) or `bl SumArray(ArrayInt*)` (operand splitting).
- `bl` stops the run instead of calling ([src/isa/arm64/semantics/branch.ts](../../src/isa/arm64/semantics/branch.ts#L73)).
- The run starts at the first instruction ([src/ui/app.ts](../../src/ui/app.ts#L194)).
- The memory panel shows the setup blocks and a stack of 8-byte cells around `sp` at call ([src/ui/stage.ts](../../src/ui/stage.ts#L149)); it knows no `data` region.
- `assembly.txt` is used by four test files and `src/defaults.ts`.
- Missing instructions the example needs: `adrp`, `str`, and the `[reg, :lo12:label]` operand. Everything else was in the old file or is plain `ldr`/`stp`/`sub`/`mov` forms. Step 3 confirms the list by parsing the real file.

## Steps

### 1. Example files and a failing test (done first, small)

- [x] `examples/sum-array/sum-array.cpp` and `sum-array.s` saved verbatim from Godbolt (link in the `.cpp` header).
- [x] Test `src/isa/arm64/example.test.ts`: loads `sum-array.s` (`?raw` or `readFileSync`), expects no parse errors, runs from `main` to the end, expects `x0 = 684` and `Function returned`. It fails now and is the acceptance test for steps 2 to 5.

### 2. Parser: Godbolt syntax

- [x] Labels: a line that ends with `:` and has no whitespace-separated instruction is a label, whatever characters the name holds (`SumArray(ArrayInt*)`, `.LBB0_3`, `std::foo<int, char>`). Remove the "hex name is an address" rule together with the address prefix.
- [x] Operands: the target of `b`, `bl`, `cbz`, `adrp`, `adr` is the rest of the line as one token, so commas and parentheses inside a demangled name survive.
- [x] Directives: skip `.text .globl .type .size .file .loc .cfi_* .p2align .section ident-like lines`; collect data directives instead (step 3).
- [x] Drop the old paths: `addr:` prefix, `0x…` branch targets, `bare16` stays (Godbolt prints `movi v0.2d, #0000000000000000`). Standard-syntax arrangement parsing (`v0.4s`) stays; remove the Apple suffix form (`add.4s`) and `ProgramLine.pc` display uses.
- [x] Tests: labels with C++ names, label on its own line followed by a label, trailing comments (`// …`, `; …`), blank lines, directives in between. Delete tests that cover the removed formats.

### 3. Data: directives, `adrp`, `:lo12:`

- [x] Parse `.word .xword .quad .hword .short .byte .zero .space .string .asciz .ascii .float .double`, `.p2align/.balign` (data only). A label directly above data names its address.
- [x] Lay the data out in one `data` region (read-only, base `0x10000`, 16-byte aligned start, each label's offset = its position). Expose `labels: Map<string, {kind: 'code'|'data', addr}>` from the parser.
- [x] New operands: `:lo12:name` as the offset of a memory operand and as an immediate; `:got:`, `:got_lo12:` rejected with a clear message.
- [x] `adrp xN, label`: `xN = label & ~0xfff`; `adr xN, label`: `xN = label`. Trace text shows page and offset, with a short explanation of why two instructions are needed.
- [x] `str`/`stp`/`ldp`/`ldr` with `q` registers and an unaligned-free offset check; `str` added if `loadstore.ts` lacks it (only `ldr/ldp/stp` exist).
- [x] Golden cases for `adrp`+`ldr q` (against native: assemble a tiny data table with `clang` and compare registers).

### 4. Entry point and calls

- [x] `Program` gets `entry: number` (address of `main`, else of the first instruction). The app and the tests use it instead of `lines[0].pc`.
- [x] `bl`: sets `x30 = pc + 4`, jumps to the label; unknown label → stop with a clear message (no longer the only behaviour). `blr`, `br` out of scope.
- [ ] Call-depth display in the strip ("in SumArray, called from main") if cheap; otherwise leave for later. _Left for later: the strip does not show call depth._
- [x] `src/isa/arm64/index.ts`: `accesses()` / `workingSet()` walk from `entry` and follow `bl` into callees, so registers touched in `SumArray` appear on the stage.
- [x] Machine: add the `data` region to `buildMachine`; the stack stays as it is (`main`'s frame is `sp - 144`, inside it).

### 5. Instruction coverage

- [x] Run the example through `check()` and list "not supported yet". Implement exactly those, one family per commit (expected: `adrp`, `str`; `ldr`/`stp` with `q`, `sub sp`, `mov` from `xzr/wzr`, `add … lsl #2`, `mov v0.s[0], w8` should already work).
- [ ] Compile three or four more small functions on Godbolt (a loop with `-O0`, a `switch`-free `if/else`, a struct pointer read) and add them under `examples/` with a test that each parses and runs. Anything unsupported is a follow-up task, not part of this plan. _Not done: only `sum-array` exists; the SumArray golden and unit tests cover the loop forms._
- [x] Golden tests: replace the "full `assembly.txt` function for several lengths" case with `SumArray` from `sum-array.s` (labels sanitised for `clang`: `SumArray(ArrayInt*)` becomes `_SumArray`).

### 6. UI

- [x] Editor gutter: show labels (function names as headings, `.LBB…` as small tags) instead of hex addresses; branch arcs keep working because they use source lines. _The editor shows the source text, which has no addresses now; labels are highlighted as identifiers._
- [x] Memory panel: add the `data` region ("literal pool, read-only") and mark where the stack frame of the current function is (sp, x29). The setup panel is collapsed when it is empty; its button reads "Call setup (optional)".
- [x] Default example in `src/defaults.ts` imports `examples/sum-array/sum-array.s`; default setup text is empty; share links keep `v1=` for old links but old `addr:` programs show a parse error with a hint (no silent conversion).
- [x] Pointer labels: `x0 = sp` shows as "pointer into stack (`values`)". Name the stack frame from comments if present; no source mapping in v1. _Done as `→ stack (call sp − 0x90)` and `→ <label>` for data; frames are not named._
- [x] Screenshot tool and the README example reflect the new default.

### 7. Cleanup and docs

- [x] Delete `assembly.txt`; update the four tests that import it; remove `bare16` and the Apple-suffix code if nothing uses them any more.
- [x] README: input section describes Godbolt output (compiler flags suggestion: AArch64 clang, `-O1` to `-O3`, "Compile to binary object" off, "Demangle identifiers" either way); remove the old format and the "default setup" snippet; mention that calls to library functions are not simulated.
- [x] `npm run typecheck && npm run lint && npm test && npm run test:golden` pass.
- [ ] Push and check the Pages and CI runs (not done: pushing is the user's call).

## Risks

- **Memory panel.** It was designed for one argument block plus a caller's stack. The example's interesting data (`values`, 27 ints) lives in `main`'s frame on the stack, so the stack view needs more than "8-byte cells around `sp`": a frame view with typed words is likely. Step 6 may need a design pass; budget for it.
- **Auto-vectorised loops** make the first run long (the 27-element loop takes three phases). Run speed and the "skip to end of loop" idea are follow-ups.
- **Golden tests** against native hardware need valid `clang` syntax: C++ names with parentheses are not valid symbols, so the harness sanitises labels.
- **`.LCPI` pools sit in `.text`** in Godbolt's output without a `.section` line. We treat any data directive as data regardless of section, which is correct here but would mis-place data that is meant to be executable (it never is).

## Out of scope

Calls to library functions, `printf`/`malloc` stubs, jump tables (`br`), thread-local access (`mrs`), floating-point scalar arithmetic beyond `fmov`, a C/C++ source pane, mapping source lines to assembly.
