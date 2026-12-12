	.file	"vector-int64.c"
	.text
	.globl	widening_sum                    // -- Begin function widening_sum
	.p2align	2
	.type	widening_sum,@function
widening_sum:                           // @widening_sum
// %bb.0:
	ldp	q0, q3, [x0, #16]
	ldr	q4, [x0, #112]
	ldp	q1, q5, [x0, #80]
	ldr	q6, [x0]
	ldp	q2, q7, [x0, #48]
	saddl2	v17.2d, v0.4s, v1.4s
	saddl2	v18.2d, v3.4s, v5.4s
	saddl	v0.2d, v0.2s, v1.2s
	saddl2	v16.2d, v2.4s, v4.4s
	saddl	v2.2d, v2.2s, v4.2s
	saddl2	v4.2d, v6.4s, v7.4s
	saddl	v1.2d, v3.2s, v5.2s
	saddl	v3.2d, v6.2s, v7.2s
	add	v5.2d, v17.2d, v16.2d
	add	v4.2d, v4.2d, v18.2d
	add	v0.2d, v0.2d, v2.2d
	add	v1.2d, v3.2d, v1.2d
	add	v2.2d, v4.2d, v5.2d
	add	v0.2d, v1.2d, v0.2d
	add	v0.2d, v0.2d, v2.2d
	addp	d0, v0.2d
	fmov	x0, d0
	ret
.Lfunc_end0:
	.size	widening_sum, .Lfunc_end0-widening_sum
                                        // -- End function
	.globl	widening_sum_unsigned           // -- Begin function widening_sum_unsigned
	.p2align	2
	.type	widening_sum_unsigned,@function
widening_sum_unsigned:                  // @widening_sum_unsigned
// %bb.0:
	ldp	q0, q3, [x0, #16]
	ldr	q4, [x0, #112]
	ldp	q1, q5, [x0, #80]
	ldr	q6, [x0]
	ldp	q2, q7, [x0, #48]
	uaddl2	v17.2d, v0.4s, v1.4s
	uaddl2	v18.2d, v3.4s, v5.4s
	uaddl	v0.2d, v0.2s, v1.2s
	uaddl2	v16.2d, v2.4s, v4.4s
	uaddl	v2.2d, v2.2s, v4.2s
	uaddl2	v4.2d, v6.4s, v7.4s
	uaddl	v1.2d, v3.2s, v5.2s
	uaddl	v3.2d, v6.2s, v7.2s
	add	v5.2d, v17.2d, v16.2d
	add	v4.2d, v4.2d, v18.2d
	add	v0.2d, v0.2d, v2.2d
	add	v1.2d, v3.2d, v1.2d
	add	v2.2d, v4.2d, v5.2d
	add	v0.2d, v1.2d, v0.2d
	add	v0.2d, v0.2d, v2.2d
	addp	d0, v0.2d
	fmov	x0, d0
	ret
.Lfunc_end1:
	.size	widening_sum_unsigned, .Lfunc_end1-widening_sum_unsigned
                                        // -- End function
	.globl	widening_dot                    // -- Begin function widening_dot
	.p2align	2
	.type	widening_dot,@function
widening_dot:                           // @widening_dot
// %bb.0:
	ldp	q0, q3, [x1, #32]
	ldp	q1, q2, [x0, #32]
	ldp	q5, q6, [x0]
	smull	v4.2d, v0.2s, v1.2s
	smull2	v0.2d, v0.4s, v1.4s
	smull2	v1.2d, v3.4s, v2.4s
	smull	v2.2d, v3.2s, v2.2s
	ldp	q3, q7, [x1]
	smlal	v4.2d, v3.2s, v5.2s
	smlal2	v0.2d, v3.4s, v5.4s
	smlal2	v1.2d, v7.4s, v6.4s
	smlal	v2.2d, v7.2s, v6.2s
	ldp	q3, q7, [x1, #64]
	ldp	q5, q6, [x0, #64]
	smlal	v4.2d, v3.2s, v5.2s
	smlal2	v0.2d, v3.4s, v5.4s
	smlal2	v1.2d, v7.4s, v6.4s
	smlal	v2.2d, v7.2s, v6.2s
	ldp	q3, q7, [x1, #96]
	ldp	q5, q6, [x0, #96]
	smlal	v4.2d, v3.2s, v5.2s
	smlal2	v0.2d, v3.4s, v5.4s
	smlal	v2.2d, v7.2s, v6.2s
	smlal2	v1.2d, v7.4s, v6.4s
	add	v0.2d, v1.2d, v0.2d
	add	v1.2d, v2.2d, v4.2d
	add	v0.2d, v1.2d, v0.2d
	addp	d0, v0.2d
	fmov	x0, d0
	ret
.Lfunc_end2:
	.size	widening_dot, .Lfunc_end2-widening_dot
                                        // -- End function
	.globl	combine                         // -- Begin function combine
	.p2align	2
	.type	combine,@function
combine:                                // @combine
// %bb.0:
	ldp	q0, q3, [x2]
	ldp	q1, q2, [x1]
	ldp	q4, q5, [x1, #32]
	ldp	q16, q17, [x2, #32]
	add	v6.2d, v0.2d, v1.2d
	shl	v1.2d, v1.2d, #5
	add	v7.2d, v3.2d, v2.2d
	shl	v2.2d, v2.2d, #5
	ldp	q18, q19, [x1, #64]
	ushr	v0.2d, v0.2d, #3
	ushr	v3.2d, v3.2d, #3
	add	v20.2d, v17.2d, v5.2d
	eor	v1.16b, v6.16b, v1.16b
	add	v6.2d, v16.2d, v4.2d
	shl	v4.2d, v4.2d, #5
	eor	v2.16b, v7.16b, v2.16b
	shl	v5.2d, v5.2d, #5
	ushr	v16.2d, v16.2d, #3
	ldp	q7, q21, [x2, #64]
	sub	v0.2d, v1.2d, v0.2d
	eor	v4.16b, v6.16b, v4.16b
	sub	v2.2d, v2.2d, v3.2d
	ushr	v3.2d, v17.2d, #3
	eor	v5.16b, v20.16b, v5.16b
	add	v1.2d, v7.2d, v18.2d
	shl	v18.2d, v18.2d, #5
	add	v6.2d, v21.2d, v19.2d
	shl	v17.2d, v19.2d, #5
	stp	q0, q2, [x0]
	sub	v2.2d, v4.2d, v16.2d
	sub	v3.2d, v5.2d, v3.2d
	eor	v0.16b, v1.16b, v18.16b
	ushr	v1.2d, v7.2d, #3
	ldp	q4, q5, [x1, #96]
	eor	v6.16b, v6.16b, v17.16b
	ldp	q7, q16, [x2, #96]
	ushr	v17.2d, v21.2d, #3
	sub	v0.2d, v0.2d, v1.2d
	ldp	q20, q21, [x2, #128]
	stp	q2, q3, [x0, #32]
	add	v1.2d, v7.2d, v4.2d
	shl	v4.2d, v4.2d, #5
	sub	v6.2d, v6.2d, v17.2d
	ldp	q19, q17, [x1, #128]
	add	v18.2d, v16.2d, v5.2d
	shl	v5.2d, v5.2d, #5
	ushr	v7.2d, v7.2d, #3
	ushr	v16.2d, v16.2d, #3
	eor	v1.16b, v1.16b, v4.16b
	ushr	v3.2d, v20.2d, #3
	stp	q0, q6, [x0, #64]
	add	v4.2d, v20.2d, v19.2d
	shl	v19.2d, v19.2d, #5
	eor	v5.16b, v18.16b, v5.16b
	add	v18.2d, v21.2d, v17.2d
	shl	v17.2d, v17.2d, #5
	sub	v0.2d, v1.2d, v7.2d
	eor	v2.16b, v4.16b, v19.16b
	eor	v4.16b, v18.16b, v17.16b
	ushr	v17.2d, v21.2d, #3
	sub	v1.2d, v5.2d, v16.2d
	ldp	q5, q7, [x2, #160]
	sub	v2.2d, v2.2d, v3.2d
	ldp	q3, q6, [x1, #160]
	sub	v4.2d, v4.2d, v17.2d
	stp	q0, q1, [x0, #96]
	ldp	q18, q20, [x1, #224]
	add	v16.2d, v5.2d, v3.2d
	shl	v3.2d, v3.2d, #5
	add	v0.2d, v7.2d, v6.2d
	shl	v1.2d, v6.2d, #5
	stp	q2, q4, [x0, #128]
	ushr	v4.2d, v5.2d, #3
	ldp	q19, q21, [x2, #224]
	ushr	v7.2d, v7.2d, #3
	eor	v2.16b, v16.16b, v3.16b
	ldp	q3, q6, [x2, #192]
	eor	v0.16b, v0.16b, v1.16b
	ldp	q1, q5, [x1, #192]
	add	v22.2d, v21.2d, v20.2d
	shl	v20.2d, v20.2d, #5
	sub	v2.2d, v2.2d, v4.2d
	add	v16.2d, v3.2d, v1.2d
	shl	v1.2d, v1.2d, #5
	add	v17.2d, v6.2d, v5.2d
	shl	v5.2d, v5.2d, #5
	ushr	v3.2d, v3.2d, #3
	sub	v0.2d, v0.2d, v7.2d
	ushr	v7.2d, v19.2d, #3
	eor	v1.16b, v16.16b, v1.16b
	add	v16.2d, v19.2d, v18.2d
	shl	v18.2d, v18.2d, #5
	eor	v4.16b, v17.16b, v5.16b
	ushr	v5.2d, v6.2d, #3
	stp	q2, q0, [x0, #160]
	eor	v6.16b, v16.16b, v18.16b
	sub	v1.2d, v1.2d, v3.2d
	eor	v3.16b, v22.16b, v20.16b
	ushr	v16.2d, v21.2d, #3
	sub	v4.2d, v4.2d, v5.2d
	sub	v0.2d, v6.2d, v7.2d
	sub	v2.2d, v3.2d, v16.2d
	stp	q1, q4, [x0, #192]
	stp	q0, q2, [x0, #224]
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
	stp	x28, x21, [sp, #16]             // 16-byte Folded Spill
	mov	x29, sp
	stp	x20, x19, [sp, #32]             // 16-byte Folded Spill
	sub	sp, sp, #1040
	mov	w11, #57920                     // =0xe240
	mov	x8, xzr
	mov	x17, xzr
	movk	w11, #1, lsl #16
	mov	w9, #1000                       // =0x3e8
	mov	w10, #-16000                    // =0xffffc180
	stur	w11, [x29, #-4]
	mov	x11, #4294967297                // =0x100000001
	sub	x12, x29, #132
	add	x13, sp, #780
	add	x14, sp, #520
	add	x15, sp, #264
	mov	x16, #1099511627776             // =0x10000000000
	mov	x18, #4294967297                // =0x100000001
.LBB4_1:                                // =>This Inner Loop Header: Depth=1
	ldur	w0, [x29, #-4]
	str	w9, [x13, x17, lsl #2]
	sub	w9, w9, #77
	mul	w0, w10, w0
	add	w10, w10, #1000
	str	w0, [x12, x17, lsl #2]
	ldursw	x0, [x29, #-4]
	str	x8, [x15, x17, lsl #3]
	add	x8, x8, x16
	mul	x0, x18, x0
	add	x18, x18, x11
	str	x0, [x14, x17, lsl #3]
	add	x17, x17, #1
	cmp	x17, #32
	b.ne	.LBB4_1
// %bb.2:
	add	x0, sp, #8
	add	x1, sp, #520
	add	x2, sp, #264
	add	x21, sp, #8
	bl	combine
	sub	x0, x29, #132
	add	x1, sp, #780
	bl	widening_dot
	mov	x19, x0
	sub	x0, x29, #132
	bl	widening_sum_unsigned
	mov	x20, x0
	sub	x0, x29, #132
	bl	widening_sum
	mov	x11, #63439                     // =0xf7cf
	add	x10, x20, x0
	mov	x9, xzr
	movk	x11, #58195, lsl #16
	mov	x8, xzr
	add	x10, x10, x19
	movk	x11, #39845, lsl #32
	mov	w12, #1000                      // =0x3e8
	movk	x11, #8388, lsl #48
.LBB4_3:                                // =>This Inner Loop Header: Depth=1
	add	x13, x21, x9
	add	x9, x9, #16
	ldp	x14, x13, [x13]
	cmp	x9, #256
	lsr	x15, x14, #3
	lsr	x16, x13, #3
	umulh	x15, x15, x11
	umulh	x16, x16, x11
	lsr	x15, x15, #4
	lsr	x16, x16, #4
	msub	x14, x15, x12, x14
	msub	x13, x16, x12, x13
	add	x10, x14, x10
	add	x8, x13, x8
	b.ne	.LBB4_3
// %bb.4:
	mov	x9, #7831                       // =0x1e97
	add	x8, x8, x10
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
	add	sp, sp, #1040
	ldp	x20, x19, [sp, #32]             // 16-byte Folded Reload
	ldp	x28, x21, [sp, #16]             // 16-byte Folded Reload
	ldp	x29, x30, [sp], #48             // 16-byte Folded Reload
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
