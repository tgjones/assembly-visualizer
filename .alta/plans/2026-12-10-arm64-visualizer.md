---
title: ARM64 assembly visualizer (v1)
status: in-progress
created: 2026-12-10
summary: Client-side web app (Vite + TypeScript + Monaco, hosted on GitHub Pages) that steps through pasted ARM64 assembly and animates values moving between memory, registers (scalar and vector) and the execution unit. v1 covers exactly the instructions in assembly.txt.
---

# ARM64 assembly visualizer (v1)

## Goal

A competent high-level programmer pastes ARM64 assembly, sets up the arguments (for example an `int[]` of 27 elements), presses **Step** or **Run**, and understands from the animation how each instruction moves data between memory, general registers, vector registers and the execution unit.

The approved proof of concept is [mockup/index.html](../../mockup/index.html). The colors, the pacing and the "execution unit" idea are approved. Two changes come out of the mockup review:

1. **Values are objects, not text.** A value that flies to a register, a lane, a memory cell or the execution unit *stays there as that same element*. It is never swapped for a text label. In the execution unit, operands fly into their exact slots of the formula (`13 + 0 = ⬚`), and the result appears afterwards as a separate animation.
2. **It must fit a laptop.** It must look alright at about 1440×800 CSS px (a MacBook with browser chrome), and be roomier on large monitors.

## Decisions

| Topic | Decision |
|---|---|
| Hosting | Static site on **GitHub Pages**, built and deployed by a GitHub Actions workflow. No server. |
| Build | **Vite + TypeScript** (strict). No UI framework: plain DOM modules. The animation layer needs direct control over elements, and a virtual DOM would fight it. |
| Editor | **Monaco** (as Godbolt uses), bundled through Vite with its web workers. No CDN dependency, so the Pages site is self-contained. |
| Animation | **Web Animations API** with FLIP-style moves of the persistent value elements. No animation library. |
| Tests | **Vitest** for unit tests. A **golden test harness** runs assembly snippets natively on Apple Silicon and compares the registers, flags and memory with the emulator's. It runs in CI on GitHub's macOS arm64 runners. |
| ISA scope v1 | Exactly the 22 instruction forms of [assembly.txt](../../assembly.txt). The ISA module is table-driven, so adding instructions later means adding a semantics function and a description, not touching the UI. |
| Syntax | Accept the Apple/LLVM disassembly style (`add.4s v0, v4, v0`, `addr:` prefixes, branch targets as addresses) **and** standard ARM syntax (`add v0.4s, v4.4s, v0.4s`, labels). Both normalise to one operand model. |
| Call setup | **No presets.** The app knows no data layouts. The user describes arguments and memory in a short setup language, with a form view, live layout preview and hints taken from the code (see "Call setup"). |
| Instruction information | **No proprietary Arm material is read, used or copied** (see "Sources for instruction information"). |
| Commits | One commit per completed and verified step, on a branch (see "Commits"). |
| Sharing | The program and the call setup are encoded in the URL hash, so any state can be shared as a link without a server. |

## Architecture

```mermaid
flowchart LR
  subgraph core [src/core: ISA-agnostic]
    M[Machine state<br/>regs · lanes · memory · flags]
    FX[Effect + Trace types]
    H[History<br/>snapshots for Back]
  end
  subgraph isa [src/isa/arm64]
    P[Parser<br/>Apple + standard syntax]
    S[Semantics<br/>one function per instruction form]
    D[Descriptions<br/>title · explanation · pseudocode · roles]
    RF[Register file description<br/>names · views w/x/q/s · ABI roles]
  end
  subgraph setup [src/setup]
    CS[Call setup: language · form view · layout preview · code hints]
  end
  subgraph ui [src/ui]
    ED[Monaco editor + gutter arrows]
    ST[Stage: registers · lanes · memory · execution unit]
    CARD[Instruction card]
    CH[Choreographer<br/>effects → timeline]
    VE[Value elements<br/>persistent, movable]
  end
  P --> S --> FX
  CS --> M
  S --> M
  FX --> CH --> VE --> ST
  FX --> CARD
  D --> CARD
  H --> ST
```

**The key interface is the trace.** Executing one instruction mutates a copy of the machine state and returns a `Trace`:

- `ins`, operand `roles` (dst, dst2, src1, src2, addr, tgt), labels, the description (title, alias note, explanation, pseudocode)
- `phases`: ordered groups of effects that run in parallel

The effect types:

- `move`: a value goes from a location to a location. Locations are a register view (`x8` / `w8`), a vector lane, a memory cell, an immediate in the instruction, or an execution-unit slot (`lane i`, `operand a|b|result`). The value carries a bit width and a display format: signed int, hex pointer, or a pointer with its label.
- `compute`: an execution-unit lane shows its formula template, e.g. `{a} + ({b} << 2) = {r}`, with the operation label.
- `produce`: the result value is born in a formula's result slot.
- `flags`: NZCV are written, or read by a branch.
- `relayout`: a vector register changes its lane arrangement (`.2d` ↔ `.4s`).
- `branch`: taken or not, with the target.
- `zero`: lanes or upper bits are cleared (a `w` write, or the rest of the vector after `addv`).

The UI never re-derives semantics. An ISA module supplies a parser, semantics, descriptions and a register-file description, so a second ISA does not change the UI.

## Value elements and the animation model

This is the main change from the mockup.

- Every displayed value is a **value element**: a `<span class="val">` with a stable identity, its own color and its own text. Registers, lanes, memory cells and execution-unit slots are *hosts* that hold value elements.
- **Read (copy):** a clone of the source element lifts off; the source keeps its value. The clone travels and **becomes** the destination's value element. The old destination value pops out (fades and shrinks) at the moment of landing. Nothing is relabelled.
- **Execution unit:** each lane renders its formula with empty, correctly sized slots before anything flies (`⬚ + ⬚ = ⬚`). Operands land *exactly in their slots* and stay there. Then the result element appears in the result slot (scale-in plus glow), and a copy of it flies to the destination. The formula stays complete and readable until the next instruction starts, when it clears.
- **Implementation:** measure the target slot's box, animate the element with a transform from its old box to the new box (FLIP), then re-parent it into the host at the end of the animation. A choreographer turns a trace into a timeline of these moves, with staggering, and can jump to the end instantly for "instant" speed, Back and Run at high speed.
- Pointer tags in memory (`x8 ▸`), the `w`-write "upper 32 bits → 0" note, branch arrows and the PC chip on the code gutter stay as they were in the mockup.

## Call setup: no presets, easy to describe

The app has no built-in layouts. Instead, describing "what the function is called with" is made quick, visible and checked.

**1. A small setup language, the single source of truth.** It is saved in the URL hash with the program. For `assembly.txt`:

```
x0 = &arr                    # arguments: x0..x7 (later v0..v7)

arr:                         # a block of memory; its fields are laid out in order
  header: bytes[24]          # opaque bytes, shown greyed out
  length: u64 = count(data)  # computed from the array below
  data:   i32[27] = 1..27    # also: [3, 1, 4], random(-20, 50, seed 1), fill(0)
```

- **Types:** `u8`–`u64`, `i8`–`i64`, `bytes[n]`, `ptr` (holds `&block` / `&block.field` / `null`), arrays of any of these.
- **Layout:** fields are laid out in order with natural alignment by default. `@ +0x20` pins an offset and `align 16` pads; both are reported if they conflict.
- **Expressions:** `count(f)`, `sizeof(f)`, `&block`, `&block.field`, `null`, integers in decimal or hex.
- **Defaults:** each block gets a readable base address (0x1000, 0x2000, …) unless given one with `at 0x…`. The stack and the return-to-caller sentinel are always set up and never written by the user.

**2. A form view of the same model.** Blocks appear as cards with field rows (name, type, count, initialiser), and you can reorder fields by dragging. Editing the form rewrites the text and the other way round, so a user who doesn't want to learn the syntax never has to.

**3. A live layout preview.** A byte ruler under the setup shows each field's offset and size as you type (`header 0x00–0x17 · length @ 0x18 · data @ 0x20 …`). It is the same picture as the memory pane, so you can match `[x0, #0x18]` to `length` before running anything.

**4. Hints from the code.** A static scan lists the direct base+offset accesses on argument registers, e.g. "reads 8 bytes at x0 + 0x18" and "x8 = x0 + 0x50". The preview marks each one: green when it falls on a field of the right size, amber when it falls in padding or crosses a field boundary. This turns "what layout does this function expect?" into something you can see.

**5. Clear runtime errors.** An access outside the set-up memory stops the run and says exactly what happened, e.g. "`ldr x11, [x0, #0x18]` read 8 bytes at x0 + 0x18, but `arr` is only 16 bytes long". It also offers to jump to the setup.

**6. Quick knobs.** Any array with a literal length gets a slider in the header (`data: 27`), and an initialiser picker (range, random, fill, list). These cover the "try 27 elements, now try 5" loop without opening the setup.

## Sources for instruction information

Arm's Architecture Reference Manual and its full machine-readable spec are proprietary. To keep the public repo clean, we don't read, quote, paraphrase or ship them, while building this or when running the plan:

- **Semantics:** from real hardware. The golden tests (step 4) run each instruction form natively on Apple Silicon and compare the result. That is the ground truth, and it is how a mistake gets caught.
- **Syntax, operand forms and aliases** (e.g. `cmp` = `subs` to the zero register, `mov` = `orr`/`movz`/`add`): from open-source toolchains. LLVM's AArch64 target is Apache-2.0 with the LLVM exception. We use these facts to write our own parser and tables; we copy no files. Assembling with `clang` and disassembling with `llvm-objdump` on the user's Mac confirms them.
- **Descriptions:** written fresh, for beginners, from the observed behaviour ("adds each of the 4 lanes…"). They don't follow the manual's wording, and the UI shows no manual section titles such as "ADD (vector)". It shows our own titles and the alias fact instead.
- **Optional, only if needed later:** Arm publishes a reduced machine-readable package under the BSD-3-Clause licence. Before any use, we confirm its licence file and keep its attribution in the repo.

> [!NOTE]
> This is an engineering policy, not legal advice. Facts about an instruction set, such as mnemonics, operand forms and what an instruction does, are generally free to use; the manual's text and its files are not. If the project's licensing ever matters commercially, have a lawyer confirm it.

## Commits

- The work happens on a branch (`feat/v1`) of a new git repository. Nothing is pushed or merged unless the user asks.
- **One commit per completed step**, made only after that step's verification passes. Steps 3 and 6 are large, so they get one commit per checked sub-item group (e.g. parser, then semantics, then descriptions). Each commit includes the plan file with that step's boxes ticked.
- If the user turns on review before commit in CodeAlta, or asks for it, each step instead ends with a review request, and the commit follows approval.

## Layout for laptop and large screens

Target: **good at 1440×800**, usable at 1280×720, spacious at 1920×1080 and above. The mockup wastes space in four places: a header that wraps to two rows, the 2-line register boxes, the tall instruction card and its operand table, and a fixed-width code pane. The real layout:

```
┌ header (one row, 40px): title · setup summary (opens a popover) · Reset Back Step Run · speed ┐
├ code (Monaco, ~280px, collapsible) ┬ instruction strip ──────────────────────────┬ memory ─────┤
│                                    │ insn tokens with live value chips below    │ (~300px,    │
│                                    │ title · one-line explanation · [more ▾]    │  compact    │
│                                    ├ execution unit (formula lanes) ────────────┤  rows,      │
│                                    ├ general regs (rows) ─┬ vector regs (rows) ─┤  auto-      │
│                                    │ x0  0x1000 → start   │ v0 .4s │ 1│ 2│ 3│ 4 │  scroll)    │
│                                    │ x8  0x1050 → [12]    │ v1 .4s │ 5│ 6│ 7│ 8 │             │
│                                    ├ all-registers strip ─┴────────────────────┤             │
└────────────────────────────────────┴────────────────────────────────────────────┴─────────────┘
```

- **Instruction strip instead of a card:** the instruction tokens carry their live values as small chips underneath ("now → after"). That replaces the operand table. The pseudocode, the alias note and the long explanation go behind a "more" toggle, which stays open once opened.
- **Compact register rows** (about 28px): name, value, pointer label and role badges on one line. Scalar registers sit in two columns. The `w`/`x` halves bar becomes an underline of the value.
- **Density modes** from container queries, not just viewport width: *compact* below about 1600px wide or 900px tall, *comfortable* above. All sizes are in `rem`, and a zoom control scales the whole stage.
- **Nothing important goes off-screen without notice.** An involved element that is scrolled out of view is scrolled into view before its move. A register not in the visible set gets a ghost pin at the edge of its panel ("x23, scrolled out") so the flight has somewhere to land. The all-registers strip always shows all 64 registers.
- The code pane collapses to a slim column showing only the current line's neighbourhood. The memory pane can switch between the "block" view (typed cells) and a denser "rows" view.

## Steps

### 1. Project skeleton and hosting
- [x] `git init`, branch `feat/v1`, `.gitignore` (node_modules, dist), MIT `LICENSE` (or the user's choice), a README with the goal and a screenshot placeholder.
- [x] Vite + TypeScript (strict) project; Vitest; ESLint + Prettier with minimal config.
- [x] Vite `base` set from an environment variable so the build works both locally and under `/<repo-name>/` on Pages.
- [x] GitHub Actions: `ci.yml` (typecheck, lint, unit tests on ubuntu; golden tests on `macos-latest`, arm64) and `pages.yml` (build and `actions/deploy-pages` on pushes to `main`).
- [x] Keep [mockup/index.html](../../mockup/index.html) as the reference until step 7 replaces it, then delete it.

### 2. Core model (`src/core`)
- [x] Types: `Value` (bits, raw `bigint`, display format), `Location`, `Effect`, `Phase`, `Trace`, `Role`.
- [x] `Machine`: X registers and SP as `bigint`, 32 × 128-bit vector registers as `Uint8Array` with a per-register display arrangement, NZCV, PC, and memory as named regions with bounds checks. A clear error for out-of-region access.
- [x] `History`: structural-sharing snapshots per step (memory regions copied on write), unlimited Back.
- [x] Unit tests for memory little-endian access, lane access and history.

### 3. ARM64 ISA module (`src/isa/arm64`)
- [x] Parser: Apple/LLVM style (address prefixes, `.4s` suffix forms, `addr` branch targets, `; comments`) and standard syntax (`v0.4s` operands, labels, `//` comments). Both produce one normalised `Instruction` with typed operands (register view, lane, immediate, memory with pre/post-index, shift).
- [x] Parse errors as Monaco markers (line, column, message).
- [x] Register-file description: names, views (x/w, v/q/s/d, lanes), ABI roles, display order.
- [x] Semantics for the 22 forms in [assembly.txt](../../assembly.txt), ported from the mockup into one file per family: load/store (`ldr`, `ldp`, `stp`), integer ALU (`add`, `sub`, `and`, `subs`, `adds`, `cmp`, `tst`, `mov`), branches (`b`, `b.cond`, `cbz`, `bl`, `ret`), SIMD (`movi`, `add` vector, `addv`, `fmov` general, `ins`/`mov.s`). Each emits effects with formula templates.
- [x] Descriptions written fresh for beginners, following "Sources for instruction information": title, alias note (e.g. "`cmp` is `subs` that discards its result"), explanation with live values, pseudocode with operand placeholders, operand roles and labels. Kept next to the semantics.
- [x] `bl` to code outside the program stops with its comment; `ret` to the caller sentinel ends with the return value.
- [x] Unit tests: every length from 0 to 40 with 3 value patterns returns the right sum, and the null case stops at `bl` (as the mockup's Node test does today).

### 4. Golden tests against real hardware (`tools/golden`)
- [x] A harness that wraps a snippet in a tiny C driver (`clang -arch arm64`), sets the input registers and memory, runs it natively, and dumps X0–X30, SP-relative memory, V0–V31 and NZCV as JSON.
- [x] A Vitest suite that runs the same snippet in the emulator and compares the results, skipped where `process.arch !== 'arm64'` or not on macOS.
- [x] Cases: each instruction form with edge values (carry, signed overflow, zero, negative, `w` writes clearing the upper bits, post- and pre-index writeback, lane wrap-around), plus the full `assembly.txt` function for several lengths.

### 5. Call setup (`src/setup`)
- [x] Setup language: parser, evaluator (to memory regions and register values), and errors as Monaco markers. Unit tests for the layout rules (offsets, alignment, `count`/`sizeof`, initialisers, seeds).
- [x] Setup panel: a Monaco tab for the text, the form view editing the same model, and the byte-ruler preview.
- [x] Sliders in the header for literal array lengths, and pickers for initialisers.
- [x] Code hints: a static scan of base+offset accesses on argument registers, shown in the preview and checked against the layout.
- [x] Runtime errors for out-of-memory accesses, phrased against the layout and the base register.
- [x] Pointer labelling from field names (`→ data[12]`, `→ length`, `→ one past the end of data`), used by registers and memory tags.

### 6. Stage UI (`src/ui`)
- [x] App shell with the header, panes and density modes as described in "Layout".
- [x] Monaco editor: a light ARM64 tokenizer, current-line decoration, per-line execution counts as inline decorations, branch arrows drawn in an overlay aligned to Monaco's line positions, read-only while running, and edits reset the run.
- [x] Value elements and hosts: register rows, vector rows with relayout animation, memory cells, execution-unit formula slots, the flags row, PC.
- [x] Choreographer: trace → timeline. Copy-on-read moves, landing re-parents, the old value pops out, the result is produced in its slot and then copied to the destination. Instant mode applies the end state with no animation.
- [x] Instruction strip: colored tokens with value chips, title, one-line explanation, "more" (pseudocode, alias note, full explanation), the previous instruction's summary, and the finished/stopped state.
- [x] Role highlighting on register rows, memory cells about to be read or written, and the all-registers strip.
- [x] Off-screen handling: scroll into view before a move. (Deviation: no ghost pins; the register panel shows every register the program uses, so a move always has a visible target. Unknown hosts fall back to the panel.)
- [x] Controls: Step, Run/Pause, Back, Reset, speed (0.5×, 1×, 2×, 4×, instant), and keys → ← Space R.
- [x] Share links: the program and setup are compressed into the URL hash; loading a link restores them.

> Note: the UI was checked in headless Chromium (Playwright) at 1280×720, 1440×800 and 1920×1080, in animated and instant mode, under a Pages-style base path, plus unit and jsdom tests. Safari's remote automation was disabled, so Safari was not checked.

### 7. Polish and launch
- [x] Check visually at 1280×720, 1440×800 and 1920×1080 with screenshots from Playwright (in CI as an artifact, not as failing tests).
- [x] Accessibility basics: keyboard control, `prefers-reduced-motion` (short fades instead of flights), focus styles, colors also carried by text labels (dst, src 1, src 2, addr).
- [x] `assembly.txt` loads as the default program, with its setup written out as ordinary, editable setup text (the same text a user would write; nothing built into the app).
- [x] README: how to use it, how to add an instruction, how to run the golden tests. Delete the mockup.
- [ ] First deploy to GitHub Pages and check the site from its public URL.

## Verification

- Unit tests (Vitest) for the core, the parser, the semantics and the setup run in CI on every push.
- Golden tests prove the semantics match real ARM64 hardware. They run on the user's Mac and in CI on macOS arm64.
- The choreographer is tested on traces: every `move` lands in an existing host, every formula slot gets filled, and instant mode gives the same final DOM state as animated mode.
- Manual check of the full 27-element run at each density, plus the paths for lengths 0, 3, 5, 16 and null.

## Out of scope for v1 (designed for, not built)

- Instructions beyond `assembly.txt`: floating point, other NEON arrangements (`.16b`, `.8h`, `.2d` arithmetic), stores of vectors, multiply, shifts, conditional selects, calls between functions in the pasted code.
- Other ISAs (x86-64). The core and UI must not import anything from `src/isa/arm64`, except through the ISA module interface.
- Mobile layout.

## Risks

> [!WARNING]
> **Monaco on GitHub Pages:** its workers must be bundled and served from the same origin under the `base` path. Mitigation: set up Monaco in step 1 and deploy a skeleton to Pages early, so path problems show up before the UI work.

> [!WARNING]
> **Animation complexity:** persistent value elements that move between hosts are harder than throwaway chips, especially with Back and instant mode. Mitigation: the choreographer always ends a step by reconciling the DOM with the machine state, so an interrupted or skipped animation can never leave a wrong value on screen.

- **Golden harness flakiness:** native snippets need a careful driver (stack alignment, restoring callee-saved registers). Mitigation: keep the snippets free of calls, and save and restore registers in the driver.
