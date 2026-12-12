CopyAdd(ArrayInt*, ArrayInt*):
        ldr     w8, [x1]
        cmp     w8, #1
        b.lt    .LBB0_3
        mov     w8, #1
.LBB0_2:
        ldr     w9, [x1, x8, lsl #2]
        add     w9, w9, #1
        str     w9, [x0, x8, lsl #2]
        ldrsw   x9, [x1]
        cmp     x8, x9
        add     x8, x8, #1
        b.lt    .LBB0_2
.LBB0_3:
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
        bl      CopyAdd(ArrayInt*, ArrayInt*)
        ldr     w0, [sp, #108]
        ldp     x29, x30, [sp, #256]
        ldr     x28, [sp, #272]
        add     sp, sp, #288
        ret
