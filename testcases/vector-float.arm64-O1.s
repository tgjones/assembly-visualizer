	.file	"vector-float.c"
	.text
	.globl	saxpy                           // -- Begin function saxpy
	.p2align	2
	.type	saxpy,@function
saxpy:                                  // @saxpy
// %bb.0:
	mov	x8, xzr
.LBB0_1:                                // =>This Inner Loop Header: Depth=1
	ldr	s1, [x1, x8]
	ldr	s2, [x0, x8]
	fmadd	s1, s0, s1, s2
	str	s1, [x0, x8]
	add	x8, x8, #4
	cmp	x8, #96
	b.ne	.LBB0_1
// %bb.2:
	ret
.Lfunc_end0:
	.size	saxpy, .Lfunc_end0-saxpy
                                        // -- End function
	.globl	shape                           // -- Begin function shape
	.p2align	2
	.type	shape,@function
shape:                                  // @shape
// %bb.0:
	mov	w9, #1120403456                 // =0x42c80000
	fmov	s0, #-0.50000000
	mov	x8, xzr
	fmov	s1, w9
.LBB1_1:                                // =>This Inner Loop Header: Depth=1
	ldr	s2, [x1, x8]
	ldr	s4, [x2, x8]
	fabs	s3, s2
	fcmp	s2, s4
	fcsel	s5, s2, s4, gt
	fadd	s4, s4, s1
	fsqrt	s3, s3
	fmadd	s2, s2, s0, s5
	fdiv	s2, s2, s4
	fadd	s2, s3, s2
	str	s2, [x0, x8]
	add	x8, x8, #4
	cmp	x8, #96
	b.ne	.LBB1_1
// %bb.2:
	ret
.Lfunc_end1:
	.size	shape, .Lfunc_end1-shape
                                        // -- End function
	.globl	scale                           // -- Begin function scale
	.p2align	2
	.type	scale,@function
scale:                                  // @scale
// %bb.0:
	fmov	d0, #-2.00000000
	fmov	d1, #1.50000000
	mov	x8, xzr
.LBB2_1:                                // =>This Inner Loop Header: Depth=1
	ldr	d2, [x1, x8]
	fmadd	d2, d2, d1, d0
	str	d2, [x0, x8]
	add	x8, x8, #8
	cmp	x8, #192
	b.ne	.LBB2_1
// %bb.2:
	ret
.Lfunc_end2:
	.size	scale, .Lfunc_end2-scale
                                        // -- End function
	.globl	to_float                        // -- Begin function to_float
	.p2align	2
	.type	to_float,@function
to_float:                               // @to_float
// %bb.0:
	mov	x8, xzr
.LBB3_1:                                // =>This Inner Loop Header: Depth=1
	ldr	s0, [x1, x8]
	scvtf	s0, s0
	str	s0, [x0, x8]
	add	x8, x8, #4
	cmp	x8, #96
	b.ne	.LBB3_1
// %bb.2:
	ret
.Lfunc_end3:
	.size	to_float, .Lfunc_end3-to_float
                                        // -- End function
	.globl	to_int                          // -- Begin function to_int
	.p2align	2
	.type	to_int,@function
to_int:                                 // @to_int
// %bb.0:
	fmov	s0, #16.00000000
	mov	x8, xzr
.LBB4_1:                                // =>This Inner Loop Header: Depth=1
	ldr	s1, [x1, x8]
	fmul	s1, s1, s0
	fcvtzs	s1, s1
	str	s1, [x0, x8]
	add	x8, x8, #4
	cmp	x8, #96
	b.ne	.LBB4_1
// %bb.2:
	ret
.Lfunc_end4:
	.size	to_int, .Lfunc_end4-to_int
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
	sub	sp, sp, #864
	mov	w9, #6                          // =0x6
	mov	x8, xzr
	sub	x10, x29, #96
	str	w9, [x29, #28]
	mov	w9, #-10                        // =0xfffffff6
.LBB5_1:                                // =>This Inner Loop Header: Depth=1
	ldr	w11, [x29, #28]
	mul	w11, w11, w9
	add	w9, w9, #1
	str	w11, [x10, x8]
	add	x8, x8, #4
	cmp	x8, #96
	b.ne	.LBB5_1
// %bb.2:
	add	x0, sp, #576
	sub	x1, x29, #96
	bl	to_float
	mov	w8, wzr
	mov	x9, xzr
	add	x10, sp, #480
	add	x11, sp, #192
.LBB5_3:                                // =>This Inner Loop Header: Depth=1
	ucvtf	s0, w8
	add	w8, w8, #2
	str	s0, [x10, x9, lsl #2]
	ucvtf	d0, w9
	ldr	w12, [x29, #28]
	scvtf	d1, w12
	fmul	d0, d0, d1
	str	d0, [x11, x9, lsl #3]
	add	x9, x9, #1
	cmp	x9, #24
	b.ne	.LBB5_3
// %bb.4:
	fmov	s0, #0.25000000
	add	x0, sp, #480
	add	x1, sp, #576
	bl	saxpy
	add	x0, sp, #384
	add	x1, sp, #576
	add	x2, sp, #480
	bl	shape
	mov	x0, sp
	add	x1, sp, #192
	mov	x19, sp
	bl	scale
	sub	x0, x29, #192
	add	x1, sp, #384
	sub	x20, x29, #192
	bl	to_int
	mov	x8, xzr
	mov	w0, wzr
.LBB5_5:                                // =>This Inner Loop Header: Depth=1
	ldr	d0, [x19, x8, lsl #3]
	ldr	w10, [x20, x8, lsl #2]
	add	x8, x8, #1
	cmp	x8, #24
	fcvtzs	w9, d0
	add	w10, w10, w0
	add	w0, w10, w9
	b.ne	.LBB5_5
// %bb.6:
	add	sp, sp, #864
	ldp	x20, x19, [sp, #32]             // 16-byte Folded Reload
	ldr	x28, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #48             // 16-byte Folded Reload
	ret
.Lfunc_end5:
	.size	main, .Lfunc_end5-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
