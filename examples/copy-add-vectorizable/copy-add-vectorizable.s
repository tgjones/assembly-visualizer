CopyAddVectorizable(ArrayInt*, ArrayInt*):
        ldr     w8, [x1]
        cmp     w8, #1
        b.lt    .LBB0_14
        sub     x9, x1, x0
        cmn     x9, #64
        ccmp    w8, #4, #0, ls
        b.hs    .LBB0_3
        mov     x9, #0
        b       .LBB0_12
.LBB0_3:
        cmp     w8, #16
        b.hs    .LBB0_5
        mov     x9, #0
        b       .LBB0_9
.LBB0_5:
        and     x10, x8, #0xc
        and     x9, x8, #0x7ffffff0
        add     x11, x1, #36
        add     x12, x0, #36
        movi    v0.4s, #1
        and     x13, x8, #0x7ffffff0
.LBB0_6:
        ldp     q1, q2, [x11, #-32]
        ldp     q3, q4, [x11], #64
        add     v1.4s, v1.4s, v0.4s
        add     v2.4s, v2.4s, v0.4s
        add     v3.4s, v3.4s, v0.4s
        add     v4.4s, v4.4s, v0.4s
        stp     q1, q2, [x12, #-32]
        stp     q3, q4, [x12], #64
        subs    x13, x13, #16
        b.ne    .LBB0_6
        cmp     x9, x8
        b.eq    .LBB0_14
        cbz     x10, .LBB0_12
.LBB0_9:
        mov     x11, x9
        and     x9, x8, #0x7ffffffc
        sub     x10, x11, x9
        lsl     x11, x11, #2
        add     x12, x11, #4
        add     x11, x0, x12
        add     x12, x1, x12
        movi    v0.4s, #1
.LBB0_10:
        ldr     q1, [x12], #16
        add     v1.4s, v1.4s, v0.4s
        str     q1, [x11], #16
        adds    x10, x10, #4
        b.ne    .LBB0_10
        cmp     x9, x8
        b.eq    .LBB0_14
.LBB0_12:
        lsl     x10, x9, #2
        add     x11, x10, #4
        add     x10, x0, x11
        add     x11, x1, x11
        sub     x8, x8, x9
.LBB0_13:
        ldr     w9, [x11], #4
        add     w9, w9, #1
        str     w9, [x10], #4
        subs    x8, x8, #1
        b.ne    .LBB0_13
.LBB0_14:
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
        ldr     q0, [x8, :lo12:.LCPI1_0]
        adrp    x8, .LCPI1_1
        ldr     q1, [x8, :lo12:.LCPI1_1]
        stp     q0, q1, [sp, #128]
        adrp    x8, .LCPI1_2
        ldr     q2, [x8, :lo12:.LCPI1_2]
        adrp    x8, .LCPI1_3
        ldr     q3, [x8, :lo12:.LCPI1_3]
        stp     q2, q3, [sp, #160]
        adrp    x8, .LCPI1_4
        ldr     q4, [x8, :lo12:.LCPI1_4]
        adrp    x8, .LCPI1_5
        ldr     q5, [x8, :lo12:.LCPI1_5]
        stp     q4, q5, [sp, #192]
        adrp    x8, .LCPI1_6
        ldr     q6, [x8, :lo12:.LCPI1_6]
        str     q6, [sp, #224]
        stp     q4, q5, [sp, #64]
        str     q6, [sp, #96]
        ldur    q4, [sp, #236]
        stur    q4, [sp, #108]
        stp     q0, q1, [sp]
        stp     q2, q3, [sp, #32]
        mov     x0, sp
        add     x1, sp, #128
        bl      CopyAddVectorizable(ArrayInt*, ArrayInt*)
        ldr     w0, [sp, #108]
        ldr     x28, [sp, #272]
        ldp     x29, x30, [sp, #256]
        add     sp, sp, #288
        ret
