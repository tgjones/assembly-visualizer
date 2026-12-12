	.file	"narrow-integers.c"
	.text
	.globl	sum16                           // -- Begin function sum16
	.p2align	2
	.type	sum16,@function
sum16:                                  // @sum16
// %bb.0:
	cmp	w1, #1
	b.lt	.LBB0_4
// %bb.1:
	mov	x8, x0
	mov	w0, wzr
	mov	w9, w1
.LBB0_2:                                // =>This Inner Loop Header: Depth=1
	ldrsh	w10, [x8], #2
	subs	x9, x9, #1
	add	w10, w10, w10, lsl #1
	add	w0, w10, w0
	b.ne	.LBB0_2
// %bb.3:
	ret
.LBB0_4:
	mov	w0, wzr
	ret
.Lfunc_end0:
	.size	sum16, .Lfunc_end0-sum16
                                        // -- End function
	.globl	sumu16                          // -- Begin function sumu16
	.p2align	2
	.type	sumu16,@function
sumu16:                                 // @sumu16
// %bb.0:
	cmp	w1, #1
	b.lt	.LBB1_4
// %bb.1:
	mov	x8, x0
	mov	w0, wzr
	mov	w9, w1
.LBB1_2:                                // =>This Inner Loop Header: Depth=1
	ldrh	w10, [x8], #2
	subs	x9, x9, #1
	add	w0, w0, w10
	b.ne	.LBB1_2
// %bb.3:
	ret
.LBB1_4:
	mov	w0, wzr
	ret
.Lfunc_end1:
	.size	sumu16, .Lfunc_end1-sumu16
                                        // -- End function
	.globl	fill                            // -- Begin function fill
	.p2align	2
	.type	fill,@function
fill:                                   // @fill
// %bb.0:
	cmp	w3, #1
	b.lt	.LBB2_3
// %bb.1:
	mov	x8, xzr
	mov	w9, w4
	mov	w10, w3
	mov	w11, #-20000                    // =0xffffb1e0
.LBB2_2:                                // =>This Inner Loop Header: Depth=1
	lsl	w12, w8, #3
	add	w13, w8, w11
	subs	x10, x10, #1
	strh	w13, [x0], #2
	sub	w12, w12, w8
	strh	w12, [x1], #2
	strb	w8, [x2], #1
	add	x8, x8, x9
	b.ne	.LBB2_2
.LBB2_3:
	ret
.Lfunc_end2:
	.size	fill, .Lfunc_end2-fill
                                        // -- End function
	.globl	wrap                            // -- Begin function wrap
	.p2align	2
	.type	wrap,@function
wrap:                                   // @wrap
// %bb.0:
	sub	w9, w0, w1
	add	w11, w1, w0
	and	w12, w0, #0xff
	sxtb	w10, w9
	and	w11, w11, #0xff
	cmp	w12, w1, uxtb
	sxtb	w8, w3
	add	w9, w10, w9, sxtb #1
	cinc	w10, w11, lo
	add	w11, w2, w12
	cmp	w8, w2, sxth
	add	w9, w10, w9
	mul	w10, w2, w8
	add	w9, w9, w11, uxth
	cinc	w8, w9, gt
	add	w0, w8, w10, sxth #1
	ret
.Lfunc_end3:
	.size	wrap, .Lfunc_end3-wrap
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #128
	stp	x29, x30, [sp, #64]             // 16-byte Folded Spill
	add	x29, sp, #64
	mov	w8, #3111                       // =0xc27
	stp	x24, x23, [sp, #80]             // 16-byte Folded Spill
	sub	x0, x29, #28
	add	x1, sp, #12
	stp	x22, x21, [sp, #96]             // 16-byte Folded Spill
	mov	x2, sp
	mov	w3, #12                         // =0xc
	stp	x20, x19, [sp, #112]            // 16-byte Folded Spill
	sub	x20, x29, #28
	add	x21, sp, #12
	stur	w8, [x29, #-4]
	mov	x22, sp
	ldur	w4, [x29, #-4]
	bl	fill
	sub	x0, x29, #28
	mov	w1, #12                         // =0xc
	bl	sum16
	mov	w19, w0
	add	x0, sp, #12
	mov	w1, #12                         // =0xc
	bl	sumu16
	mov	x23, xzr
	mov	w24, #11                        // =0xb
	add	w19, w0, w19
.LBB4_1:                                // =>This Inner Loop Header: Depth=1
	lsl	x8, x23, #1
	ldrh	w2, [x20, x23, lsl #1]
	ldrb	w1, [x22, x24]
	ldrb	w0, [x22, x23]
	ldrb	w3, [x21, x8]
	bl	wrap
	sub	x24, x24, #1
	add	w19, w0, w19
	add	x23, x23, #1
	cmn	x24, #1
	b.ne	.LBB4_1
// %bb.2:
	mov	w8, #17959                      // =0x4627
	mov	w9, #34467                      // =0x86a3
	movk	w8, #2684, lsl #16
	movk	w9, #1, lsl #16
	smull	x8, w19, w8
	ldp	x22, x21, [sp, #96]             // 16-byte Folded Reload
	ldp	x24, x23, [sp, #80]             // 16-byte Folded Reload
	ldp	x29, x30, [sp, #64]             // 16-byte Folded Reload
	asr	x8, x8, #44
	add	w8, w8, w8, lsr #31
	msub	w0, w8, w9, w19
	ldp	x20, x19, [sp, #112]            // 16-byte Folded Reload
	add	sp, sp, #128
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
