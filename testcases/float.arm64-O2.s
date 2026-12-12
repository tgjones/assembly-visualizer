	.file	"float.c"
	.text
	.globl	dot                             // -- Begin function dot
	.p2align	2
	.type	dot,@function
dot:                                    // @dot
// %bb.0:
	cmp	w2, #1
	b.lt	.LBB0_3
// %bb.1:
	movi	d0, #0000000000000000
	cmp	w2, #8
	mov	w8, w2
	b.hs	.LBB0_4
// %bb.2:
	mov	x9, xzr
	b	.LBB0_7
.LBB0_3:
	movi	d0, #0000000000000000
	ret
.LBB0_4:
	and	x9, x8, #0x7ffffff8
	add	x10, x1, #16
	add	x11, x0, #16
	mov	x12, x9
.LBB0_5:                                // =>This Inner Loop Header: Depth=1
	ldp	q1, q4, [x10, #-16]
	subs	x12, x12, #8
	ldp	q2, q3, [x11, #-16]
	add	x10, x10, #32
	add	x11, x11, #32
	fmul	v1.4s, v2.4s, v1.4s
	mov	s2, v1.s[1]
	fadd	s0, s0, s1
	mov	s5, v1.s[2]
	mov	s1, v1.s[3]
	fadd	s0, s0, s2
	fmul	v2.4s, v3.4s, v4.4s
	fadd	s0, s0, s5
	mov	s3, v2.s[2]
	fadd	s0, s0, s1
	mov	s1, v2.s[1]
	fadd	s0, s0, s2
	fadd	s0, s0, s1
	mov	s1, v2.s[3]
	fadd	s0, s0, s3
	fadd	s0, s0, s1
	b.ne	.LBB0_5
// %bb.6:
	cmp	x9, x8
	b.eq	.LBB0_9
.LBB0_7:
	lsl	x11, x9, #2
	sub	x8, x8, x9
	add	x10, x1, x11
	add	x11, x0, x11
.LBB0_8:                                // =>This Inner Loop Header: Depth=1
	ldr	s1, [x11], #4
	subs	x8, x8, #1
	ldr	s2, [x10], #4
	fmadd	s0, s1, s2, s0
	b.ne	.LBB0_8
.LBB0_9:
	ret
.Lfunc_end0:
	.size	dot, .Lfunc_end0-dot
                                        // -- End function
	.globl	largest                         // -- Begin function largest
	.p2align	2
	.type	largest,@function
largest:                                // @largest
// %bb.0:
	ldr	s0, [x0]
	cmp	w1, #2
	b.lt	.LBB1_3
// %bb.1:
	mov	w9, w1
	add	x8, x0, #4
	sub	x9, x9, #1
.LBB1_2:                                // =>This Inner Loop Header: Depth=1
	ldr	s1, [x8], #4
	fcmp	s1, s0
	fcsel	s0, s1, s0, gt
	subs	x9, x9, #1
	b.ne	.LBB1_2
.LBB1_3:
	ret
.Lfunc_end1:
	.size	largest, .Lfunc_end1-largest
                                        // -- End function
	.globl	formula                         // -- Begin function formula
	.p2align	2
	.type	formula,@function
formula:                                // @formula
// %bb.0:
	fmul	s3, s1, s1
	fmov	s2, #1.50000000
	fadd	s2, s1, s2
	fmadd	s3, s0, s0, s3
	fsqrt	s3, s3
	fsub	s3, s3, s0
	fabd	s0, s0, s1
	fdiv	s2, s3, s2
	fmadd	s0, s0, s1, s2
	ret
.Lfunc_end2:
	.size	formula, .Lfunc_end2-formula
                                        // -- End function
	.globl	convert                         // -- Begin function convert
	.p2align	2
	.type	convert,@function
convert:                                // @convert
// %bb.0:
	ucvtf	s1, w0
	scvtf	s2, x1
	mov	w9, #10                         // =0xa
	fmov	s3, #2.50000000
	fadd	s4, s0, s0
	fadd	s1, s0, s1
	fcmp	s0, s3
	fcvtzu	w8, s4
	csel	w9, w9, wzr, eq
	fcmp	s0, #0.0
	fadd	s1, s1, s2
	fmov	s2, #3.00000000
	cinc	w8, w8, mi
	add	w8, w8, w9
	fdiv	s2, s1, s2
	fcvtzs	w10, s1
	add	w8, w8, w10
	fcvtzs	x11, s2
	add	w0, w8, w11
	ret
.Lfunc_end3:
	.size	convert, .Lfunc_end3-convert
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #112
	fmov	s0, #1.25000000
	stp	x29, x30, [sp, #80]             // 16-byte Folded Spill
	add	x29, sp, #80
	mov	w9, #3                          // =0x3
	str	d8, [sp, #64]                   // 8-byte Folded Spill
	mov	x8, xzr
	stp	x20, x19, [sp, #96]             // 16-byte Folded Spill
	add	x10, sp, #32
	mov	x11, sp
	stur	w9, [x29, #-4]
	mov	w9, #8                          // =0x8
.LBB4_1:                                // =>This Inner Loop Header: Depth=1
	ldur	w12, [x29, #-4]
	ucvtf	s1, w9
	subs	x9, x9, #1
	mul	w12, w12, w8
	fmul	s1, s1, s0
	scvtf	s2, w12, #1
	str	s1, [x11, x8, lsl #2]
	str	s2, [x10, x8, lsl #2]
	add	x8, x8, #1
	b.ne	.LBB4_1
// %bb.2:
	add	x0, sp, #32
	mov	x1, sp
	mov	w2, #8                          // =0x8
	bl	dot
	add	x0, sp, #32
	mov	w1, #8                          // =0x8
	fmov	s8, s0
	bl	largest
	mov	w8, #1120403456                 // =0x42c80000
	ldur	w9, [x29, #-4]
	fmov	s1, w8
	fmadd	s8, s0, s1, s8
	scvtf	s0, w9
	fmov	s1, #4.00000000
	bl	formula
	ldur	w8, [x29, #-4]
	fadd	s0, s8, s0
	fmov	s2, #-0.50000000
	mov	x10, #-1000                     // =0xfffffffffffffc18
	scvtf	s1, w8
	ldur	w8, [x29, #-4]
	ldursw	x9, [x29, #-4]
	fcvtzs	w20, s0
	lsl	w11, w8, #3
	smull	x1, w9, w10
	fadd	s0, s1, s2
	sub	w0, w11, w8
	bl	convert
	fmov	s0, #-0.25000000
	mov	w19, w0
	mov	w0, #1                          // =0x1
	mov	w1, #2                          // =0x2
	bl	convert
	add	w8, w19, w0
	ldp	x29, x30, [sp, #80]             // 16-byte Folded Reload
	add	w0, w8, w20
	ldp	x20, x19, [sp, #96]             // 16-byte Folded Reload
	ldr	d8, [sp, #64]                   // 8-byte Folded Reload
	add	sp, sp, #112
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
