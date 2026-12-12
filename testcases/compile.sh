#!/bin/sh
# Regenerates the assembly of every C file in this folder, for x64 and ARM64 at -O1 and -O2.
# The flags keep the output close to what Godbolt shows. Vectors stay 128-bit (no -march).
set -eu
cd "$(dirname "$0")"
clang=${CLANG:-clang}
common="-S -ffreestanding -fno-asynchronous-unwind-tables -fno-addrsig -fno-math-errno -fno-ident"
for c in *.c; do
    name=${c%.c}
    for level in O1 O2; do
        # shellcheck disable=SC2086
        "$clang" $common "-$level" --target=x86_64-linux-gnu -masm=intel "$c" -o "$name.x64-$level.s"
        # shellcheck disable=SC2086
        "$clang" $common "-$level" --target=aarch64-linux-gnu "$c" -o "$name.arm64-$level.s"
    done
done
