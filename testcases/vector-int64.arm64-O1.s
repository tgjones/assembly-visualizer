	.file	"vector-int64.c"
	.text
	.globl	widening_sum                    // -- Begin function widening_sum
	.p2align	2
	.type	widening_sum,@function
widening_sum:                           // @widening_sum
// %bb.0:
	mov	x9, xzr
	mov	x8, xzr
.LBB0_1:                                // =>This Inner Loop Header: Depth=1
	ldrsw	x10, [x0, x9]
	add	x9, x9, #4
	cmp	x9, #128
	add	x8, x8, x10
	b.ne	.LBB0_1
// %bb.2:
	mov	x0, x8
	ret
.Lfunc_end0:
	.size	widening_sum, .Lfunc_end0-widening_sum
                                        // -- End function
	.globl	widening_sum_unsigned           // -- Begin function widening_sum_unsigned
	.p2align	2
	.type	widening_sum_unsigned,@function
widening_sum_unsigned:                  // @widening_sum_unsigned
// %bb.0:
	mov	x9, xzr
	mov	x8, xzr
.LBB1_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w10, [x0, x9]
	add	x9, x9, #4
	cmp	x9, #128
	add	x8, x8, x10
	b.ne	.LBB1_1
// %bb.2:
	mov	x0, x8
	ret
.Lfunc_end1:
	.size	widening_sum_unsigned, .Lfunc_end1-widening_sum_unsigned
                                        // -- End function
	.globl	widening_dot                    // -- Begin function widening_dot
	.p2align	2
	.type	widening_dot,@function
widening_dot:                           // @widening_dot
// %bb.0:
	mov	x9, xzr
	mov	x8, xzr
.LBB2_1:                                // =>This Inner Loop Header: Depth=1
	ldrsw	x10, [x0, x9]
	ldrsw	x11, [x1, x9]
	add	x9, x9, #4
	cmp	x9, #128
	smaddl	x8, w11, w10, x8
	b.ne	.LBB2_1
// %bb.2:
	mov	x0, x8
	ret
.Lfunc_end2:
	.size	widening_dot, .Lfunc_end2-widening_dot
                                        // -- End function
	.globl	combine                         // -- Begin function combine
	.p2align	2
	.type	combine,@function
combine:                                // @combine
// %bb.0:
	mov	x8, xzr
.LBB3_1:                                // =>This Inner Loop Header: Depth=1
	ldr	x9, [x1, x8]
	ldr	x10, [x2, x8]
	add	x11, x10, x9
	eor	x9, x11, x9, lsl #5
	sub	x9, x9, x10, lsr #3
	str	x9, [x0, x8]
	add	x8, x8, #8
	cmp	x8, #256
	b.ne	.LBB3_1
// %bb.2:
	ret
.Lfunc_end3:
	.size	combine, .Lfunc_end3-combine
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	stp	x29, x30, [sp, #-48]!           // 16-byte Folded Spill
	str	x28, [sp, #16]                  // 8-byte Folded Spill
	mov	x29, sp
	stp	x20, x19, [sp, #32]             // 16-byte Folded Spill
	sub	sp, sp, #1024
	mov	w11, #57920                     // =0xe240
	mov	x8, xzr
	mov	x17, xzr
	movk	w11, #1, lsl #16
	mov	w9, #1000                       // =0x3e8
	mov	w10, #-16000                    // =0xffffc180
	str	w11, [x29, #28]
	mov	x11, #4294967297                // =0x100000001
	sub	x12, x29, #128
	sub	x13, x29, #256
	add	x14, sp, #512
	add	x15, sp, #256
	mov	x16, #1099511627776             // =0x10000000000
	mov	x18, #4294967297                // =0x100000001
.LBB4_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w0, [x29, #28]
	str	w9, [x13, x17, lsl #2]
	sub	w9, w9, #77
	mul	w0, w10, w0
	add	w10, w10, #1000
	str	w0, [x12, x17, lsl #2]
	ldrsw	x0, [x29, #28]
	str	x8, [x15, x17, lsl #3]
	add	x8, x8, x16
	mul	x0, x18, x0
	add	x18, x18, x11
	str	x0, [x14, x17, lsl #3]
	add	x17, x17, #1
	cmp	x17, #32
	b.ne	.LBB4_1
// %bb.2:
	mov	x0, sp
	add	x1, sp, #512
	add	x2, sp, #256
	mov	x20, sp
	bl	combine
	sub	x0, x29, #128
	bl	widening_sum
	mov	x19, x0
	sub	x0, x29, #128
	bl	widening_sum_unsigned
	add	x19, x0, x19
	sub	x0, x29, #128
	sub	x1, x29, #256
	bl	widening_dot
	mov	x10, #63439                     // =0xf7cf
	mov	x9, xzr
	add	x8, x19, x0
	movk	x10, #58195, lsl #16
	mov	w11, #1000                      // =0x3e8
	movk	x10, #39845, lsl #32
	movk	x10, #8388, lsl #48
.LBB4_3:                                // =>This Inner Loop Header: Depth=1
	ldr	x12, [x20, x9]
	add	x9, x9, #8
	cmp	x9, #256
	lsr	x13, x12, #3
	umulh	x13, x13, x10
	lsr	x13, x13, #4
	msub	x12, x13, x11, x12
	add	x8, x12, x8
	b.ne	.LBB4_3
// %bb.4:
	mov	x9, #7831                       // =0x1e97
	movk	x9, #9617, lsl #16
	movk	x9, #25199, lsl #32
	movk	x9, #42948, lsl #48
	smulh	x9, x8, x9
	add	x9, x9, x8
	lsr	x10, x9, #63
	lsr	x9, x9, #16
	add	w9, w9, w10
	mov	w10, #34467                     // =0x86a3
	movk	w10, #1, lsl #16
	msub	w0, w9, w10, w8
	add	sp, sp, #1024
	ldp	x20, x19, [sp, #32]             // 16-byte Folded Reload
	ldr	x28, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #48             // 16-byte Folded Reload
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
