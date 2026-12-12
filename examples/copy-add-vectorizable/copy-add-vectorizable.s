CopyAddVectorizable(ArrayInt*, ArrayInt*):
        ldr     w8, [x1]
        cmp     w8, #1
        b.lt    .LBB0_8
        sub     x9, x1, x0
        cmn     x9, #32
        ccmp    w8, #8, #0, ls
        b.hs    .LBB0_3
        mov     x9, xzr
        b       .LBB0_6
.LBB0_3:
        movi    v0.4s, #1
        and     x9, x8, #0x7ffffff8
        add     x10, x0, #20
        add     x11, x1, #20
        and     x12, x8, #0x7ffffff8
.LBB0_4:
        ldp     q1, q2, [x11, #-16]
        subs    x12, x12, #8
        add     x11, x11, #32
        add     v1.4s, v1.4s, v0.4s
        add     v2.4s, v2.4s, v0.4s
        stp     q1, q2, [x10, #-16]
        add     x10, x10, #32
        b.ne    .LBB0_4
        cmp     x9, x8
        b.eq    .LBB0_8
.LBB0_6:
        lsl     x10, x9, #2
        sub     x8, x8, x9
        add     x11, x10, #4
        add     x10, x0, x11
        add     x11, x1, x11
.LBB0_7:
        ldr     w9, [x11], #4
        subs    x8, x8, #1
        add     w9, w9, #1
        str     w9, [x10], #4
        b.ne    .LBB0_7
.LBB0_8:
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
        sub     sp, sp, #288
        stp     x29, x30, [sp, #256]
        str     x28, [sp, #272]
        add     x29, sp, #256
        adrp    x8, .LCPI1_0
        mov     x0, sp
        add     x1, sp, #128
        ldr     q0, [x8, :lo12:.LCPI1_0]
        adrp    x8, .LCPI1_1
        ldr     q1, [x8, :lo12:.LCPI1_1]
        adrp    x8, .LCPI1_2
        ldr     q2, [x8, :lo12:.LCPI1_2]
        adrp    x8, .LCPI1_3
        ldr     q3, [x8, :lo12:.LCPI1_3]
        adrp    x8, .LCPI1_4
        stp     q0, q1, [sp]
        ldr     q4, [x8, :lo12:.LCPI1_4]
        adrp    x8, .LCPI1_5
        stp     q0, q1, [sp, #128]
        ldr     q5, [x8, :lo12:.LCPI1_5]
        adrp    x8, .LCPI1_6
        stp     q2, q3, [sp, #32]
        ldr     q6, [x8, :lo12:.LCPI1_6]
        stp     q2, q3, [sp, #160]
        stp     q4, q5, [sp, #64]
        str     q6, [sp, #224]
        stp     q4, q5, [sp, #192]
        ldur    q4, [sp, #236]
        str     q6, [sp, #96]
        stur    q4, [sp, #108]
        bl      CopyAddVectorizable(ArrayInt*, ArrayInt*)
        ldr     w0, [sp, #108]
        ldp     x29, x30, [sp, #256]
        ldr     x28, [sp, #272]
        add     sp, sp, #288
        ret
