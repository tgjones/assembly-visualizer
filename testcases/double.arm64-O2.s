	.file	"double.c"
	.section	.rodata.cst8,"aM",@progbits,8
	.p2align	3, 0x0                          // -- Begin function root
.LCPI0_0:
	.xword	0x3d719799812dea11              // double 9.9999999999999998E-13
	.text
	.globl	root
	.p2align	2
	.type	root,@function
root:                                   // @root
// %bb.0:
	adrp	x8, .LCPI0_0
	fmov	d2, #0.50000000
	fmov	d4, d0
	ldr	d3, [x8, :lo12:.LCPI0_0]
	mov	w8, #20                         // =0x14
.LBB0_1:                                // =>This Inner Loop Header: Depth=1
	fmov	d1, d4
	fdiv	d4, d0, d4
	fadd	d4, d1, d4
	fmul	d4, d4, d2
	fabd	d5, d4, d1
	fcmp	d5, d3
	b.mi	.LBB0_3
// %bb.2:                               //   in Loop: Header=BB0_1 Depth=1
	fmov	d1, d4
	subs	w8, w8, #1
	b.ne	.LBB0_1
.LBB0_3:
	fmov	d0, d1
	ret
.Lfunc_end0:
	.size	root, .Lfunc_end0-root
                                        // -- End function
	.globl	poly                            // -- Begin function poly
	.p2align	2
	.type	poly,@function
poly:                                   // @poly
// %bb.0:
	movi	d1, #0000000000000000
	cmp	w1, #1
	b.lt	.LBB1_3
// %bb.1:
	mov	w8, w1
.LBB1_2:                                // =>This Inner Loop Header: Depth=1
	ldr	d2, [x0], #8
	subs	x8, x8, #1
	fmadd	d1, d1, d0, d2
	b.ne	.LBB1_2
.LBB1_3:
	fmov	d0, d1
	ret
.Lfunc_end1:
	.size	poly, .Lfunc_end1-poly
                                        // -- End function
	.globl	extremes                        // -- Begin function extremes
	.p2align	2
	.type	extremes,@function
extremes:                               // @extremes
// %bb.0:
	fcmp	d0, d1
	fmov	d2, #1.00000000
	fcsel	d3, d0, d1, gt
	fcsel	d0, d0, d1, mi
	fmadd	d2, d3, d3, d2
	fsub	d1, d3, d0
	fsqrt	d2, d2
	fadd	d1, d1, d2
	fsub	d0, d1, d0
	ret
.Lfunc_end2:
	.size	extremes, .Lfunc_end2-extremes
                                        // -- End function
	.globl	mixed                           // -- Begin function mixed
	.p2align	2
	.type	mixed,@function
mixed:                                  // @mixed
// %bb.0:
	scvtf	d2, w0
	fcvt	d0, s0
	fmadd	d0, d0, d1, d2
	ucvtf	d2, x1
	fsub	d0, d0, d2
	fcvt	s2, d0
	fcvtzs	x8, d0
	fcmp	d0, d1
	fcvtzs	w9, s2
	cinc	x8, x8, ls
	fcmp	d0, d0
	cinc	x8, x8, vs
	add	x0, x8, w9, sxtw
	ret
.Lfunc_end3:
	.size	mixed, .Lfunc_end3-mixed
                                        // -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          // -- Begin function main
.LCPI4_0:
	.xword	0x3ff0000000000000              // double 1
	.xword	0xc000000000000000              // double -2
.LCPI4_1:
	.xword	0x400c000000000000              // double 3.5
	.xword	0xc011000000000000              // double -4.25
	.text
	.globl	main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #80
	adrp	x8, .LCPI4_0
	stp	x29, x30, [sp, #64]             // 16-byte Folded Spill
	add	x29, sp, #64
	ldr	q0, [x8, :lo12:.LCPI4_0]
	adrp	x8, .LCPI4_1
	mov	w9, #5                          // =0x5
	ldr	q1, [x8, :lo12:.LCPI4_1]
	str	d8, [sp, #48]                   // 8-byte Folded Spill
	stur	w9, [x29, #-4]
	stp	q0, q1, [sp]
	ldur	w8, [x29, #-4]
	scvtf	d0, w8
	str	d0, [sp, #32]
	ldur	w8, [x29, #-4]
	scvtf	d0, w8
	mov	x8, #70368744177664             // =0x400000000000
	movk	x8, #16527, lsl #48
	fmov	d1, x8
	fmul	d0, d0, d1
	bl	root
	fmov	d8, d0
	fmov	d0, #1.50000000
	mov	x0, sp
	mov	w1, #5                          // =0x5
	bl	poly
	fmov	d1, #10.00000000
	mov	x10, #4636737291354636288       // =0x4059000000000000
	ldur	w8, [x29, #-4]
	ldur	w9, [x29, #-4]
	fmul	d0, d0, d1
	fmov	d1, x10
	neg	w9, w9
	fmadd	d8, d8, d1, d0
	scvtf	d0, w8
	scvtf	d1, w9, #1
	bl	extremes
	ldur	w8, [x29, #-4]
	ldur	w9, [x29, #-4]
	fadd	d8, d8, d0
	fmov	s0, #1.50000000
	fmov	d1, #2.25000000
	add	w1, w9, w9, lsl #1
	neg	w0, w8
	bl	mixed
	scvtf	d0, x0
	ldp	x29, x30, [sp, #64]             // 16-byte Folded Reload
	fadd	d0, d8, d0
	ldr	d8, [sp, #48]                   // 8-byte Folded Reload
	fcvtzs	w0, d0
	add	sp, sp, #80
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
