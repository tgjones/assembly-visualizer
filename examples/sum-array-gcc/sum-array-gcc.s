SumArray(ArrayInt*):
        ldr     w3, [x0]
        cmp     w3, 0
        ble     .L11
        sub     w1, w3, #1
        cmp     w1, 2
        bls     .L12
        lsr     w1, w3, 2
        ldr     q31, [x0, 4]
        cmp     w1, 1
        beq     .L4
        ldr     q30, [x0, 20]
        add     v31.4s, v31.4s, v30.4s
        cmp     w1, 2
        beq     .L4
        ldr     q30, [x0, 36]
        add     v31.4s, v31.4s, v30.4s
        cmp     w1, 3
        beq     .L4
        ldr     q30, [x0, 52]
        add     v31.4s, v31.4s, v30.4s
        cmp     w1, 4
        beq     .L4
        ldr     q30, [x0, 68]
        add     v31.4s, v31.4s, v30.4s
        cmp     w1, 5
        beq     .L4
        ldr     q30, [x0, 84]
        add     v31.4s, v31.4s, v30.4s
        cmp     w1, 6
        beq     .L4
        ldr     q30, [x0, 100]
        add     v31.4s, v31.4s, v30.4s
        cmp     w1, 7
        beq     .L4
        add     x4, x0, 116
        mov     w2, 7
.L10:
        ldr     q30, [x4], 16
        add     w2, w2, 1
        add     v31.4s, v30.4s, v31.4s
        cmp     w1, w2
        bne     .L10
.L4:
        addv    s31, v31.4s
        lsl     w2, w1, 2
        fmov    w1, s31
        cmp     w3, w2
        beq     .L1
.L3:
        add     x0, x0, w2, uxtw 2
        add     w4, w2, 1
        ldr     w5, [x0, 4]
        add     w1, w1, w5
        cmp     w4, w3
        bge     .L1
        ldr     w4, [x0, 8]
        add     w2, w2, 2
        add     w1, w1, w4
        cmp     w3, w2
        ble     .L1
        ldr     w0, [x0, 12]
        add     w1, w1, w0
.L1:
        mov     w0, w1
        ret
.L11:
        mov     w1, 0
        mov     w0, w1
        ret
.L12:
        mov     w2, 0
        mov     w1, 0
        b       .L3
main:
        adrp    x2, .LANCHOR0
        add     x1, x2, :lo12:.LANCHOR0
        stp     x29, x30, [sp, -144]!
        mov     x29, sp
        add     x0, sp, 16
        ldp     q31, q30, [x1, 16]
        ldr     q29, [x2, #:lo12:.LANCHOR0]
        stp     q29, q31, [sp, 16]
        ldp     q31, q29, [x1, 48]
        stp     q30, q31, [sp, 48]
        ldp     q30, q31, [x1, 80]
        stp     q29, q30, [sp, 80]
        str     q31, [sp, 112]
        bl      SumArray(ArrayInt*)
        ldp     x29, x30, [sp], 144
        ret
        .set    .LANCHOR0,. + 0
.LC0:
        .word   27
        .word   42
        .word   41
        .word   17
        .word   8
        .word   33
        .word   25
        .word   4
        .word   49
        .word   12
        .word   37
        .word   21
        .word   6
        .word   44
        .word   29
        .word   15
        .word   3
        .word   38
        .word   22
        .word   47
        .word   10
        .word   31
        .word   19
        .word   50
        .word   7
        .word   26
        .word   35
        .word   13
