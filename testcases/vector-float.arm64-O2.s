	.file	"vector-float.c"
	.text
	.globl	saxpy                           // -- Begin function saxpy
	.p2align	2
	.type	saxpy,@function
saxpy:                                  // @saxpy
// %bb.0:
	ldp	q1, q4, [x0]
                                        // kill: def $s0 killed $s0 def $q0
	ldp	q2, q3, [x1]
	ldp	q5, q7, [x0, #32]
	fmla	v1.4s, v2.4s, v0.s[0]
	ldp	q2, q6, [x1, #32]
	fmla	v4.4s, v3.4s, v0.s[0]
	fmla	v5.4s, v2.4s, v0.s[0]
	ldp	q2, q16, [x1, #64]
	fmla	v7.4s, v6.4s, v0.s[0]
	ldp	q3, q6, [x0, #64]
	stp	q1, q4, [x0]
	fmla	v3.4s, v2.4s, v0.s[0]
	fmla	v6.4s, v16.4s, v0.s[0]
	stp	q5, q7, [x0, #32]
	stp	q3, q6, [x0, #64]
	ret
.Lfunc_end0:
	.size	saxpy, .Lfunc_end0-saxpy
                                        // -- End function
	.globl	shape                           // -- Begin function shape
	.p2align	2
	.type	shape,@function
shape:                                  // @shape
// %bb.0:
	ldp	q2, q5, [x2]
	movi	v3.4s, #63, lsl #24
	ldp	q1, q0, [x1]
	mov	w8, #1120403456                 // =0x42c80000
	ldp	q16, q17, [x1, #32]
	ldp	q20, q21, [x1, #64]
	fcmgt	v4.4s, v1.4s, v2.4s
	fcmgt	v7.4s, v0.4s, v5.4s
	mov	v6.16b, v4.16b
	dup	v4.4s, w8
	bsl	v6.16b, v1.16b, v2.16b
	fadd	v2.4s, v2.4s, v4.4s
	fmls	v6.4s, v3.4s, v1.4s
	fabs	v1.4s, v1.4s
	fdiv	v2.4s, v6.4s, v2.4s
	mov	v6.16b, v7.16b
	ldp	q7, q18, [x2, #32]
	bsl	v6.16b, v0.16b, v5.16b
	fadd	v5.4s, v5.4s, v4.4s
	fcmgt	v19.4s, v16.4s, v7.4s
	fmls	v6.4s, v3.4s, v0.4s
	fabs	v0.4s, v0.4s
	fsqrt	v1.4s, v1.4s
	fdiv	v5.4s, v6.4s, v5.4s
	mov	v6.16b, v19.16b
	fcmgt	v19.4s, v17.4s, v18.4s
	bsl	v6.16b, v16.16b, v7.16b
	fadd	v7.4s, v7.4s, v4.4s
	fadd	v1.4s, v1.4s, v2.4s
	fmls	v6.4s, v3.4s, v16.4s
	fsqrt	v0.4s, v0.4s
	fdiv	v6.4s, v6.4s, v7.4s
	mov	v7.16b, v19.16b
	ldp	q19, q22, [x2, #64]
	bsl	v7.16b, v17.16b, v18.16b
	fadd	v18.4s, v18.4s, v4.4s
	fadd	v0.4s, v0.4s, v5.4s
	fcmgt	v23.4s, v20.4s, v19.4s
	fmls	v7.4s, v3.4s, v17.4s
	stp	q1, q0, [x0]
	fdiv	v7.4s, v7.4s, v18.4s
	mov	v18.16b, v23.16b
	fcmgt	v23.4s, v21.4s, v22.4s
	bsl	v18.16b, v20.16b, v19.16b
	fadd	v19.4s, v19.4s, v4.4s
	fmls	v18.4s, v3.4s, v20.4s
	fdiv	v18.4s, v18.4s, v19.4s
	mov	v19.16b, v23.16b
	bsl	v19.16b, v21.16b, v22.16b
	fmls	v19.4s, v3.4s, v21.4s
	fadd	v3.4s, v22.4s, v4.4s
	fabs	v4.4s, v16.4s
	fabs	v16.4s, v17.4s
	fabs	v17.4s, v20.4s
	fdiv	v3.4s, v19.4s, v3.4s
	fabs	v19.4s, v21.4s
	fsqrt	v4.4s, v4.4s
	fsqrt	v16.4s, v16.4s
	fadd	v2.4s, v4.4s, v6.4s
	fsqrt	v17.4s, v17.4s
	fadd	v4.4s, v16.4s, v7.4s
	stp	q2, q4, [x0, #32]
	fsqrt	v19.4s, v19.4s
	fadd	v5.4s, v17.4s, v18.4s
	fadd	v0.4s, v19.4s, v3.4s
	stp	q5, q0, [x0, #64]
	ret
.Lfunc_end1:
	.size	shape, .Lfunc_end1-shape
                                        // -- End function
	.globl	scale                           // -- Begin function scale
	.p2align	2
	.type	scale,@function
scale:                                  // @scale
// %bb.0:
	fmov	v0.2d, #-2.00000000
	fmov	v1.2d, #1.50000000
	ldp	q2, q3, [x1]
	mov	v4.16b, v0.16b
	mov	v5.16b, v0.16b
	mov	v7.16b, v0.16b
	fmla	v4.2d, v1.2d, v2.2d
	ldp	q2, q6, [x1, #32]
	fmla	v5.2d, v1.2d, v3.2d
	mov	v3.16b, v0.16b
	fmla	v7.2d, v1.2d, v2.2d
	ldp	q2, q16, [x1, #64]
	fmla	v3.2d, v1.2d, v6.2d
	mov	v6.16b, v0.16b
	stp	q4, q5, [x0]
	mov	v4.16b, v0.16b
	fmla	v6.2d, v1.2d, v2.2d
	mov	v2.16b, v0.16b
	stp	q7, q3, [x0, #32]
	fmla	v2.2d, v1.2d, v16.2d
	ldp	q7, q16, [x1, #160]
	stp	q6, q2, [x0, #64]
	ldp	q3, q2, [x1, #96]
	ldp	q5, q6, [x1, #128]
	fmla	v4.2d, v1.2d, v3.2d
	mov	v3.16b, v0.16b
	fmla	v3.2d, v1.2d, v2.2d
	mov	v2.16b, v0.16b
	fmla	v2.2d, v1.2d, v5.2d
	mov	v5.16b, v0.16b
	stp	q4, q3, [x0, #96]
	fmla	v5.2d, v1.2d, v6.2d
	mov	v6.16b, v0.16b
	fmla	v0.2d, v1.2d, v16.2d
	fmla	v6.2d, v1.2d, v7.2d
	stp	q2, q5, [x0, #128]
	stp	q6, q0, [x0, #160]
	ret
.Lfunc_end2:
	.size	scale, .Lfunc_end2-scale
                                        // -- End function
	.globl	to_float                        // -- Begin function to_float
	.p2align	2
	.type	to_float,@function
to_float:                               // @to_float
// %bb.0:
	ldp	q0, q1, [x1]
	ldp	q2, q3, [x1, #32]
	ldp	q4, q5, [x1, #64]
	scvtf	v0.4s, v0.4s
	scvtf	v1.4s, v1.4s
	scvtf	v2.4s, v2.4s
	scvtf	v3.4s, v3.4s
	scvtf	v4.4s, v4.4s
	stp	q0, q1, [x0]
	scvtf	v0.4s, v5.4s
	stp	q2, q3, [x0, #32]
	stp	q4, q0, [x0, #64]
	ret
.Lfunc_end3:
	.size	to_float, .Lfunc_end3-to_float
                                        // -- End function
	.globl	to_int                          // -- Begin function to_int
	.p2align	2
	.type	to_int,@function
to_int:                                 // @to_int
// %bb.0:
	ldp	q0, q1, [x1]
	ldp	q2, q3, [x1, #32]
	ldp	q4, q5, [x1, #64]
	fcvtzs	v0.4s, v0.4s, #4
	fcvtzs	v1.4s, v1.4s, #4
	fcvtzs	v2.4s, v2.4s, #4
	fcvtzs	v3.4s, v3.4s, #4
	fcvtzs	v4.4s, v4.4s, #4
	stp	q0, q1, [x0]
	fcvtzs	v0.4s, v5.4s, #4
	stp	q2, q3, [x0, #32]
	stp	q4, q0, [x0, #64]
	ret
.Lfunc_end4:
	.size	to_int, .Lfunc_end4-to_int
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	stp	x29, x30, [sp, #-32]!           // 16-byte Folded Spill
	stp	x28, x19, [sp, #16]             // 16-byte Folded Spill
	mov	x29, sp
	sub	sp, sp, #880
	mov	w8, #6                          // =0x6
	mov	w9, #-10                        // =0xfffffff6
	add	x0, sp, #588
	stur	w8, [x29, #-4]
	sub	x1, x29, #100
	sub	x19, x29, #196
	ldur	w8, [x29, #-4]
	mul	w10, w8, w9
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #3
	neg	w8, w8
	stp	w10, w8, [x29, #-100]
	ldur	w8, [x29, #-4]
	neg	w9, w8, lsl #3
	ldur	w8, [x29, #-4]
	sub	w8, w8, w8, lsl #3
	stp	w9, w8, [x29, #-92]
	ldur	w8, [x29, #-4]
	lsl	w9, w8, #1
	sub	w10, w9, w8, lsl #3
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #2
	neg	w8, w8
	stp	w10, w8, [x29, #-84]
	ldur	w8, [x29, #-4]
	neg	w9, w8, lsl #2
	ldur	w8, [x29, #-4]
	sub	w8, w8, w8, lsl #2
	stp	w9, w8, [x29, #-76]
	ldur	w8, [x29, #-4]
	neg	w9, w8, lsl #1
	ldur	w8, [x29, #-4]
	neg	w8, w8
	stp	w9, w8, [x29, #-68]
	ldur	w8, [x29, #-4]
	ldur	w8, [x29, #-4]
	stp	wzr, w8, [x29, #-60]
	ldur	w8, [x29, #-4]
	lsl	w9, w8, #1
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #1
	stp	w9, w8, [x29, #-52]
	ldur	w8, [x29, #-4]
	lsl	w9, w8, #2
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #2
	stp	w9, w8, [x29, #-44]
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #1
	lsl	w10, w8, #1
	ldur	w8, [x29, #-4]
	lsl	w9, w8, #3
	sub	w8, w9, w8
	stp	w10, w8, [x29, #-36]
	ldur	w8, [x29, #-4]
	lsl	w9, w8, #3
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #3
	stp	w9, w8, [x29, #-28]
	mov	w9, #11                         // =0xb
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #2
	lsl	w10, w8, #1
	ldur	w8, [x29, #-4]
	mul	w8, w8, w9
	mov	w9, #13                         // =0xd
	stp	w10, w8, [x29, #-20]
	ldur	w8, [x29, #-4]
	add	w8, w8, w8, lsl #1
	lsl	w10, w8, #2
	ldur	w8, [x29, #-4]
	mul	w8, w8, w9
	stp	w10, w8, [x29, #-12]
	bl	to_float
	mov	w8, wzr
	mov	x9, xzr
	add	x10, sp, #492
	add	x11, sp, #200
.LBB5_1:                                // =>This Inner Loop Header: Depth=1
	ucvtf	s0, w8
	add	w8, w8, #2
	str	s0, [x10, x9, lsl #2]
	ucvtf	d0, w9
	ldur	w12, [x29, #-4]
	scvtf	d1, w12
	fmul	d0, d0, d1
	str	d0, [x11, x9, lsl #3]
	add	x9, x9, #1
	cmp	x9, #24
	b.ne	.LBB5_1
// %bb.2:
	fmov	s0, #0.25000000
	add	x0, sp, #492
	add	x1, sp, #588
	bl	saxpy
	add	x0, sp, #396
	add	x1, sp, #588
	add	x2, sp, #492
	bl	shape
	add	x0, sp, #8
	add	x1, sp, #200
	bl	scale
	sub	x0, x29, #196
	add	x1, sp, #396
	bl	to_int
	ldur	q0, [sp, #8]
	ldur	q1, [sp, #24]
	ldur	q2, [sp, #56]
	ldur	q3, [sp, #40]
	ldur	q4, [sp, #136]
	ldur	q5, [sp, #152]
	fcvtzs	v1.2d, v1.2d
	fcvtzs	v0.2d, v0.2d
	fcvtzs	v2.2d, v2.2d
	ldur	q6, [sp, #168]
	ldur	q7, [sp, #184]
	fcvtzs	v3.2d, v3.2d
	ldur	q16, [sp, #72]
	ldur	q17, [sp, #88]
	fcvtzs	v5.2d, v5.2d
	fcvtzs	v4.2d, v4.2d
	fcvtzs	v7.2d, v7.2d
	fcvtzs	v6.2d, v6.2d
	ldur	q18, [sp, #104]
	ldur	q19, [sp, #120]
	fcvtzs	v17.2d, v17.2d
	fcvtzs	v16.2d, v16.2d
	uzp1	v0.4s, v0.4s, v1.4s
	uzp1	v1.4s, v3.4s, v2.4s
	fcvtzs	v19.2d, v19.2d
	fcvtzs	v18.2d, v18.2d
	uzp1	v2.4s, v4.4s, v5.4s
	uzp1	v3.4s, v6.4s, v7.4s
	ldp	q5, q6, [x19, #64]
	uzp1	v4.4s, v16.4s, v17.4s
	ldp	q16, q7, [x19]
	uzp1	v17.4s, v18.4s, v19.4s
	add	v1.4s, v1.4s, v3.4s
	add	v0.4s, v0.4s, v2.4s
	add	v2.4s, v7.4s, v6.4s
	add	v3.4s, v16.4s, v5.4s
	ldp	q5, q6, [x19, #32]
	add	v1.4s, v2.4s, v1.4s
	add	v0.4s, v3.4s, v0.4s
	add	v4.4s, v5.4s, v4.4s
	add	v5.4s, v6.4s, v17.4s
	add	v1.4s, v1.4s, v5.4s
	add	v0.4s, v0.4s, v4.4s
	add	v0.4s, v0.4s, v1.4s
	addv	s0, v0.4s
	fmov	w0, s0
	add	sp, sp, #880
	ldp	x28, x19, [sp, #16]             // 16-byte Folded Reload
	ldp	x29, x30, [sp], #32             // 16-byte Folded Reload
	ret
.Lfunc_end5:
	.size	main, .Lfunc_end5-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
