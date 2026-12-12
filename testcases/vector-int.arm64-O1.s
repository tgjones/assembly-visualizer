	.file	"vector-int.c"
	.text
	.globl	dot                             // -- Begin function dot
	.p2align	2
	.type	dot,@function
dot:                                    // @dot
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
.LBB0_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w10, [x0, x9]
	ldr	w11, [x1, x9]
	add	x9, x9, #4
	cmp	x9, #160
	madd	w8, w11, w10, w8
	b.ne	.LBB0_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end0:
	.size	dot, .Lfunc_end0-dot
                                        // -- End function
	.globl	largest                         // -- Begin function largest
	.p2align	2
	.type	largest,@function
largest:                                // @largest
// %bb.0:
	mov	x8, x0
	ldr	w0, [x0]
	mov	x9, xzr
.LBB1_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w10, [x8, x9]
	add	x9, x9, #4
	cmp	w10, w0
	csel	w0, w10, w0, gt
	cmp	x9, #160
	b.ne	.LBB1_1
// %bb.2:
	ret
.Lfunc_end1:
	.size	largest, .Lfunc_end1-largest
                                        // -- End function
	.globl	smallest                        // -- Begin function smallest
	.p2align	2
	.type	smallest,@function
smallest:                               // @smallest
// %bb.0:
	mov	x8, x0
	ldr	w0, [x0]
	mov	x9, xzr
.LBB2_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w10, [x8, x9]
	add	x9, x9, #4
	cmp	w10, w0
	csel	w0, w10, w0, lt
	cmp	x9, #160
	b.ne	.LBB2_1
// %bb.2:
	ret
.Lfunc_end2:
	.size	smallest, .Lfunc_end2-smallest
                                        // -- End function
	.globl	largest_unsigned                // -- Begin function largest_unsigned
	.p2align	2
	.type	largest_unsigned,@function
largest_unsigned:                       // @largest_unsigned
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
.LBB3_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w10, [x0, x9]
	add	x9, x9, #4
	cmp	w10, w8
	csel	w8, w10, w8, hi
	cmp	x9, #160
	b.ne	.LBB3_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end3:
	.size	largest_unsigned, .Lfunc_end3-largest_unsigned
                                        // -- End function
	.globl	count_above                     // -- Begin function count_above
	.p2align	2
	.type	count_above,@function
count_above:                            // @count_above
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
.LBB4_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w10, [x0, x9]
	add	x9, x9, #4
	cmp	w10, w1
	cinc	w8, w8, gt
	cmp	x9, #160
	b.ne	.LBB4_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end4:
	.size	count_above, .Lfunc_end4-count_above
                                        // -- End function
	.globl	transform                       // -- Begin function transform
	.p2align	2
	.type	transform,@function
transform:                              // @transform
// %bb.0:
	mov	x8, xzr
.LBB5_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w9, [x1, x8]
	mvn	w10, w9
	eor	w11, w9, w2
	orr	w12, w9, #0x3
	add	w10, w10, w9, asr #1
	add	w11, w11, w9, lsr #29
	cmp	w9, #0
	add	w10, w10, w12
	cneg	w12, w9, mi
	and	w9, w9, #0xf
	sub	w10, w10, w11
	add	w10, w10, w12, lsl #2
	madd	w9, w9, w2, w10
	str	w9, [x0, x8]
	add	x8, x8, #4
	cmp	x8, #160
	b.ne	.LBB5_1
// %bb.2:
	ret
.Lfunc_end5:
	.size	transform, .Lfunc_end5-transform
                                        // -- End function
	.globl	sum                             // -- Begin function sum
	.p2align	2
	.type	sum,@function
sum:                                    // @sum
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
.LBB6_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w10, [x0, x9]
	add	x9, x9, #4
	cmp	x9, #160
	add	w8, w10, w8
	b.ne	.LBB6_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end6:
	.size	sum, .Lfunc_end6-sum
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
	sub	sp, sp, #480
	mov	w11, #13                        // =0xd
	mov	w10, #61643                     // =0xf0cb
	mov	x8, xzr
	mov	w9, #7                          // =0x7
	movk	w10, #10381, lsl #16
	str	w11, [x29, #28]
	mov	w11, #101                       // =0x65
	sub	x12, x29, #160
	add	x13, sp, #160
.LBB7_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w14, [x29, #28]
	str	w9, [x13, x8, lsl #2]
	sub	w9, w9, #1
	mul	w14, w14, w8
	smull	x15, w14, w10
	asr	x15, x15, #36
	add	w15, w15, w15, lsr #31
	msub	w14, w15, w11, w14
	sub	w14, w14, #50
	str	w14, [x12, x8, lsl #2]
	add	x8, x8, #1
	cmp	x8, #40
	b.ne	.LBB7_1
// %bb.2:
	ldr	w2, [x29, #28]
	mov	x0, sp
	sub	x1, x29, #160
	bl	transform
	sub	x0, x29, #160
	add	x1, sp, #160
	bl	dot
	mov	w19, w0
	sub	x0, x29, #160
	bl	largest
	add	w8, w0, w0, lsl #1
	sub	x0, x29, #160
	add	w19, w8, w19
	bl	smallest
	add	w20, w0, w0, lsl #2
	sub	x0, x29, #160
	bl	largest_unsigned
	add	w8, w20, w0
	sub	x0, x29, #160
	mov	w1, #10                         // =0xa
	add	w19, w19, w8
	bl	count_above
	mov	w8, #1000                       // =0x3e8
	madd	w19, w0, w8, w19
	mov	x0, sp
	bl	sum
	mov	w8, #17959                      // =0x4627
	add	w9, w19, w0
	mov	w10, #34467                     // =0x86a3
	movk	w8, #2684, lsl #16
	movk	w10, #1, lsl #16
	smull	x8, w9, w8
	asr	x8, x8, #44
	add	w8, w8, w8, lsr #31
	msub	w0, w8, w10, w9
	add	sp, sp, #480
	ldp	x20, x19, [sp, #32]             // 16-byte Folded Reload
	ldr	x28, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #48             // 16-byte Folded Reload
	ret
.Lfunc_end7:
	.size	main, .Lfunc_end7-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
