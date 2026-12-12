	.file	"vector-int.c"
	.text
	.globl	dot                             // -- Begin function dot
	.p2align	2
	.type	dot,@function
dot:                                    // @dot
// %bb.0:
	ldp	q0, q1, [x0]
	ldp	q2, q3, [x1]
	ldp	q4, q5, [x1, #32]
	mul	v0.4s, v2.4s, v0.4s
	mul	v1.4s, v3.4s, v1.4s
	ldp	q2, q3, [x0, #32]
	mla	v0.4s, v4.4s, v2.4s
	mla	v1.4s, v5.4s, v3.4s
	ldp	q2, q3, [x0, #64]
	ldp	q4, q5, [x1, #64]
	mla	v0.4s, v4.4s, v2.4s
	mla	v1.4s, v5.4s, v3.4s
	ldp	q2, q3, [x0, #96]
	ldp	q4, q5, [x1, #96]
	mla	v0.4s, v4.4s, v2.4s
	mla	v1.4s, v5.4s, v3.4s
	ldp	q2, q3, [x0, #128]
	ldp	q4, q5, [x1, #128]
	mla	v0.4s, v4.4s, v2.4s
	mla	v1.4s, v5.4s, v3.4s
	add	v0.4s, v1.4s, v0.4s
	addv	s0, v0.4s
	fmov	w0, s0
	ret
.Lfunc_end0:
	.size	dot, .Lfunc_end0-dot
                                        // -- End function
	.globl	largest                         // -- Begin function largest
	.p2align	2
	.type	largest,@function
largest:                                // @largest
// %bb.0:
	ld1r	{ v0.4s }, [x0]
	ldp	q1, q2, [x0]
	smax	v1.4s, v1.4s, v0.4s
	smax	v0.4s, v2.4s, v0.4s
	ldp	q2, q3, [x0, #32]
	smax	v1.4s, v2.4s, v1.4s
	smax	v0.4s, v3.4s, v0.4s
	ldp	q2, q3, [x0, #64]
	smax	v1.4s, v2.4s, v1.4s
	smax	v0.4s, v3.4s, v0.4s
	ldp	q2, q3, [x0, #96]
	smax	v1.4s, v2.4s, v1.4s
	smax	v0.4s, v3.4s, v0.4s
	ldp	q2, q3, [x0, #128]
	smax	v1.4s, v2.4s, v1.4s
	smax	v0.4s, v3.4s, v0.4s
	smax	v0.4s, v1.4s, v0.4s
	smaxv	s0, v0.4s
	fmov	w0, s0
	ret
.Lfunc_end1:
	.size	largest, .Lfunc_end1-largest
                                        // -- End function
	.globl	smallest                        // -- Begin function smallest
	.p2align	2
	.type	smallest,@function
smallest:                               // @smallest
// %bb.0:
	ld1r	{ v0.4s }, [x0]
	ldp	q1, q2, [x0]
	smin	v1.4s, v1.4s, v0.4s
	smin	v0.4s, v2.4s, v0.4s
	ldp	q2, q3, [x0, #32]
	smin	v1.4s, v2.4s, v1.4s
	smin	v0.4s, v3.4s, v0.4s
	ldp	q2, q3, [x0, #64]
	smin	v1.4s, v2.4s, v1.4s
	smin	v0.4s, v3.4s, v0.4s
	ldp	q2, q3, [x0, #96]
	smin	v1.4s, v2.4s, v1.4s
	smin	v0.4s, v3.4s, v0.4s
	ldp	q2, q3, [x0, #128]
	smin	v1.4s, v2.4s, v1.4s
	smin	v0.4s, v3.4s, v0.4s
	smin	v0.4s, v1.4s, v0.4s
	sminv	s0, v0.4s
	fmov	w0, s0
	ret
.Lfunc_end2:
	.size	smallest, .Lfunc_end2-smallest
                                        // -- End function
	.globl	largest_unsigned                // -- Begin function largest_unsigned
	.p2align	2
	.type	largest_unsigned,@function
largest_unsigned:                       // @largest_unsigned
// %bb.0:
	ldp	q0, q1, [x0]
	ldp	q2, q3, [x0, #32]
	umax	v0.4s, v2.4s, v0.4s
	umax	v1.4s, v3.4s, v1.4s
	ldp	q2, q3, [x0, #64]
	umax	v0.4s, v2.4s, v0.4s
	umax	v1.4s, v3.4s, v1.4s
	ldp	q2, q3, [x0, #96]
	umax	v0.4s, v2.4s, v0.4s
	umax	v1.4s, v3.4s, v1.4s
	ldp	q2, q3, [x0, #128]
	umax	v0.4s, v2.4s, v0.4s
	umax	v1.4s, v3.4s, v1.4s
	umax	v0.4s, v0.4s, v1.4s
	umaxv	s0, v0.4s
	fmov	w0, s0
	ret
.Lfunc_end3:
	.size	largest_unsigned, .Lfunc_end3-largest_unsigned
                                        // -- End function
	.globl	count_above                     // -- Begin function count_above
	.p2align	2
	.type	count_above,@function
count_above:                            // @count_above
// %bb.0:
	dup	v1.4s, w1
	ldp	q2, q3, [x0]
	movi	v0.4s, #1
	ldp	q4, q5, [x0, #32]
	cmgt	v2.4s, v2.4s, v1.4s
	cmgt	v3.4s, v3.4s, v1.4s
	cmgt	v4.4s, v4.4s, v1.4s
	cmgt	v5.4s, v5.4s, v1.4s
	and	v2.16b, v2.16b, v0.16b
	and	v0.16b, v3.16b, v0.16b
	ldp	q3, q6, [x0, #64]
	sub	v2.4s, v2.4s, v4.4s
	sub	v0.4s, v0.4s, v5.4s
	cmgt	v3.4s, v3.4s, v1.4s
	cmgt	v4.4s, v6.4s, v1.4s
	ldp	q5, q6, [x0, #96]
	sub	v2.4s, v2.4s, v3.4s
	sub	v0.4s, v0.4s, v4.4s
	cmgt	v5.4s, v5.4s, v1.4s
	cmgt	v3.4s, v6.4s, v1.4s
	ldp	q4, q6, [x0, #128]
	sub	v2.4s, v2.4s, v5.4s
	sub	v0.4s, v0.4s, v3.4s
	cmgt	v3.4s, v4.4s, v1.4s
	cmgt	v1.4s, v6.4s, v1.4s
	sub	v2.4s, v2.4s, v3.4s
	sub	v0.4s, v0.4s, v1.4s
	add	v0.4s, v0.4s, v2.4s
	addv	s0, v0.4s
	fmov	w0, s0
	ret
.Lfunc_end4:
	.size	count_above, .Lfunc_end4-count_above
                                        // -- End function
	.globl	transform                       // -- Begin function transform
	.p2align	2
	.type	transform,@function
transform:                              // @transform
// %bb.0:
	movi	v0.4s, #15
	dup	v1.4s, w2
	add	x8, x0, #16
	fmov	s2, w2
	add	x9, x1, #16
	mov	w10, #40                        // =0x28
.LBB5_1:                                // =>This Inner Loop Header: Depth=1
	ldp	q3, q4, [x9, #-16]
	subs	x10, x10, #8
	add	x9, x9, #32
	mvn	v5.16b, v3.16b
	mvn	v6.16b, v4.16b
	mov	v16.16b, v3.16b
	mov	v17.16b, v4.16b
	eor	v7.16b, v3.16b, v1.16b
	eor	v18.16b, v4.16b, v1.16b
	abs	v19.4s, v3.4s
	ssra	v5.4s, v3.4s, #1
	orr	v16.4s, #3
	ssra	v6.4s, v4.4s, #1
	orr	v17.4s, #3
	usra	v7.4s, v3.4s, #29
	usra	v18.4s, v4.4s, #29
	and	v3.16b, v3.16b, v0.16b
	add	v5.4s, v5.4s, v16.4s
	abs	v16.4s, v4.4s
	and	v4.16b, v4.16b, v0.16b
	add	v6.4s, v6.4s, v17.4s
	shl	v17.4s, v19.4s, #2
	sub	v5.4s, v5.4s, v7.4s
	shl	v7.4s, v16.4s, #2
	sub	v6.4s, v6.4s, v18.4s
	add	v5.4s, v5.4s, v17.4s
	add	v6.4s, v6.4s, v7.4s
	mla	v5.4s, v3.4s, v2.s[0]
	mla	v6.4s, v4.4s, v2.s[0]
	stp	q5, q6, [x8, #-16]
	add	x8, x8, #32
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
	ldp	q0, q1, [x0, #128]
	ldp	q2, q3, [x0]
	ldp	q4, q5, [x0, #96]
	ldp	q6, q7, [x0, #64]
	add	v1.4s, v3.4s, v1.4s
	add	v0.4s, v2.4s, v0.4s
	ldp	q3, q2, [x0, #32]
	add	v1.4s, v1.4s, v7.4s
	add	v0.4s, v0.4s, v6.4s
	add	v2.4s, v2.4s, v5.4s
	add	v3.4s, v3.4s, v4.4s
	add	v1.4s, v1.4s, v2.4s
	add	v0.4s, v0.4s, v3.4s
	add	v0.4s, v0.4s, v1.4s
	addv	s0, v0.4s
	fmov	w0, s0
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
