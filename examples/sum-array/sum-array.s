SumArray(ArrayInt*):
        ldr     w9, [x0]
        cmp     w9, #1
        b.lt    .LBB0_3
        cmp     w9, #4
        b.hs    .LBB0_4
        mov     x10, xzr
        mov     w8, wzr
        b       .LBB0_13
.LBB0_3:
        mov     w0, wzr
        ret
.LBB0_4:
        cmp     w9, #16
        b.hs    .LBB0_6
        mov     x10, xzr
        mov     w8, wzr
        b       .LBB0_10
.LBB0_6:
        movi    v0.2d, #0000000000000000
        movi    v1.2d, #0000000000000000
        and     x11, x9, #0xc
        movi    v2.2d, #0000000000000000
        movi    v3.2d, #0000000000000000
        and     x10, x9, #0x7ffffff0
        add     x8, x0, #36
        and     x12, x9, #0x7ffffff0
.LBB0_7:
        ldp     q4, q5, [x8, #-32]
        subs    x12, x12, #16
        ldp     q6, q7, [x8], #64
        add     v0.4s, v4.4s, v0.4s
        add     v1.4s, v5.4s, v1.4s
        add     v2.4s, v6.4s, v2.4s
        add     v3.4s, v7.4s, v3.4s
        b.ne    .LBB0_7
        add     v0.4s, v1.4s, v0.4s
        cmp     x10, x9
        add     v0.4s, v2.4s, v0.4s
        add     v0.4s, v3.4s, v0.4s
        addv    s0, v0.4s
        fmov    w8, s0
        b.eq    .LBB0_15
        cbz     x11, .LBB0_13
.LBB0_10:
        movi    v0.2d, #0000000000000000
        add     x12, x0, x10, lsl #2
        mov     x11, x10
        and     x10, x9, #0x7ffffffc
        mov     v0.s[0], w8
        sub     x8, x11, x10
        add     x11, x12, #4
.LBB0_11:
        ldr     q1, [x11], #16
        adds    x8, x8, #4
        add     v0.4s, v1.4s, v0.4s
        b.ne    .LBB0_11
        addv    s0, v0.4s
        cmp     x10, x9
        fmov    w8, s0
        b.eq    .LBB0_15
.LBB0_13:
        add     x11, x0, x10, lsl #2
        sub     x9, x9, x10
        add     x11, x11, #4
.LBB0_14:
        ldr     w10, [x11], #4
        subs    x9, x9, #1
        add     w8, w10, w8
        b.ne    .LBB0_14
.LBB0_15:
        mov     w0, w8
        ret

.LCPI1_0:
        .word   27
        .word   42
        .word   41
        .word   17
.LCPI1_1:
        .word   8
        .word   33
        .word   25
        .word   4
.LCPI1_2:
        .word   49
        .word   12
        .word   37
        .word   21
.LCPI1_3:
        .word   6
        .word   44
        .word   29
        .word   15
.LCPI1_4:
        .word   3
        .word   38
        .word   22
        .word   47
.LCPI1_5:
        .word   10
        .word   31
        .word   19
        .word   50
.LCPI1_6:
        .word   7
        .word   26
        .word   35
        .word   13
main:
        sub     sp, sp, #144
        stp     x29, x30, [sp, #128]
        add     x29, sp, #128
        adrp    x8, .LCPI1_0
        mov     x0, sp
        ldr     q0, [x8, :lo12:.LCPI1_0]
        adrp    x8, .LCPI1_1
        ldr     q1, [x8, :lo12:.LCPI1_1]
        adrp    x8, .LCPI1_2
        ldr     q2, [x8, :lo12:.LCPI1_2]
        adrp    x8, .LCPI1_3
        stp     q0, q1, [sp]
        ldr     q0, [x8, :lo12:.LCPI1_3]
        adrp    x8, .LCPI1_4
        ldr     q1, [x8, :lo12:.LCPI1_4]
        adrp    x8, .LCPI1_5
        stp     q2, q0, [sp, #32]
        ldr     q0, [x8, :lo12:.LCPI1_5]
        adrp    x8, .LCPI1_6
        ldr     q2, [x8, :lo12:.LCPI1_6]
        stp     q1, q0, [sp, #64]
        str     q2, [sp, #96]
        bl      SumArray(ArrayInt*)
        ldp     x29, x30, [sp, #128]
        add     sp, sp, #144
        ret
