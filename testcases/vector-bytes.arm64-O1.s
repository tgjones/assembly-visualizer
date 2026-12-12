	.file	"vector-bytes.c"
	.text
	.globl	brighten                        // -- Begin function brighten
	.p2align	2
	.type	brighten,@function
brighten:                               // @brighten
// %bb.0:
	mov	x8, xzr
	mov	w9, #255                        // =0xff
.LBB0_1:                                // =>This Inner Loop Header: Depth=1
	ldrb	w10, [x1, x8]
	add	w10, w2, w10
	cmp	w10, #255
	csel	w10, w10, w9, lt
	strb	w10, [x0, x8]
	add	x8, x8, #1
	cmp	x8, #64
	b.ne	.LBB0_1
// %bb.2:
	ret
.Lfunc_end0:
	.size	brighten, .Lfunc_end0-brighten
                                        // -- End function
	.globl	average                         // -- Begin function average
	.p2align	2
	.type	average,@function
average:                                // @average
// %bb.0:
	mov	x8, xzr
.LBB1_1:                                // =>This Inner Loop Header: Depth=1
	ldrb	w9, [x1, x8]
	ldrb	w10, [x2, x8]
	add	w9, w9, w10
	add	w9, w9, #1
	lsr	w9, w9, #1
	strb	w9, [x0, x8]
	add	x8, x8, #1
	cmp	x8, #64
	b.ne	.LBB1_1
// %bb.2:
	ret
.Lfunc_end1:
	.size	average, .Lfunc_end1-average
                                        // -- End function
	.globl	total_bytes                     // -- Begin function total_bytes
	.p2align	2
	.type	total_bytes,@function
total_bytes:                            // @total_bytes
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
.LBB2_1:                                // =>This Inner Loop Header: Depth=1
	ldrb	w10, [x0, x9]
	add	x9, x9, #1
	cmp	x9, #64
	add	w8, w8, w10
	b.ne	.LBB2_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end2:
	.size	total_bytes, .Lfunc_end2-total_bytes
                                        // -- End function
	.globl	count_equal                     // -- Begin function count_equal
	.p2align	2
	.type	count_equal,@function
count_equal:                            // @count_equal
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
	and	w10, w1, #0xff
.LBB3_1:                                // =>This Inner Loop Header: Depth=1
	ldrb	w11, [x0, x9]
	add	x9, x9, #1
	cmp	w11, w10
	cinc	w8, w8, eq
	cmp	x9, #64
	b.ne	.LBB3_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end3:
	.size	count_equal, .Lfunc_end3-count_equal
                                        // -- End function
	.globl	largest                         // -- Begin function largest
	.p2align	2
	.type	largest,@function
largest:                                // @largest
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
.LBB4_1:                                // =>This Inner Loop Header: Depth=1
	ldrb	w10, [x0, x9]
	and	w8, w8, #0xff
	add	x9, x9, #1
	cmp	w10, w8
	csel	w8, w10, w8, hi
	cmp	x9, #64
	b.ne	.LBB4_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end4:
	.size	largest, .Lfunc_end4-largest
                                        // -- End function
	.globl	mix16                           // -- Begin function mix16
	.p2align	2
	.type	mix16,@function
mix16:                                  // @mix16
// %bb.0:
	mov	x8, xzr
.LBB5_1:                                // =>This Inner Loop Header: Depth=1
	ldrh	w9, [x1, x8]
	ldrsh	w10, [x2, x8]
	madd	w9, w9, w10, w9
	sub	w9, w9, w10, lsr #2
	strh	w9, [x0, x8]
	add	x8, x8, #2
	cmp	x8, #128
	b.ne	.LBB5_1
// %bb.2:
	ret
.Lfunc_end5:
	.size	mix16, .Lfunc_end5-mix16
                                        // -- End function
	.globl	total_shorts                    // -- Begin function total_shorts
	.p2align	2
	.type	total_shorts,@function
total_shorts:                           // @total_shorts
// %bb.0:
	mov	x9, xzr
	mov	w8, wzr
.LBB6_1:                                // =>This Inner Loop Header: Depth=1
	ldrsh	w10, [x0, x9]
	add	x9, x9, #2
	cmp	x9, #128
	add	w8, w8, w10
	b.ne	.LBB6_1
// %bb.2:
	mov	w0, w8
	ret
.Lfunc_end6:
	.size	total_shorts, .Lfunc_end6-total_shorts
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	stp	x29, x30, [sp, #-32]!           // 16-byte Folded Spill
	stp	x28, x19, [sp, #16]             // 16-byte Folded Spill
	mov	x29, sp
	sub	sp, sp, #656
	mov	w12, #29                        // =0x1d
	mov	x8, xzr
	sub	x9, x29, #68
	mov	w10, #-1                        // =0xffffffff
	sub	x11, x29, #132
	stur	w12, [x29, #-4]
	mov	w12, #-900                      // =0xfffffc7c
	add	x13, sp, #268
	add	x14, sp, #140
.LBB7_1:                                // =>This Inner Loop Header: Depth=1
	ldur	w15, [x29, #-4]
	eor	w16, w10, w8, lsl #2
	mul	w15, w15, w8
	add	w16, w16, w8
	strb	w16, [x11, x8]
	sub	w16, w8, w8, lsl #3
	strb	w15, [x9, x8]
	ldur	w15, [x29, #-4]
	madd	w15, w15, w8, w12
	strh	w15, [x13, x8, lsl #1]
	add	w15, w16, #100
	strh	w15, [x14, x8, lsl #1]
	add	x8, x8, #1
	cmp	x8, #64
	b.ne	.LBB7_1
// %bb.2:
	sub	x0, x29, #196
	sub	x1, x29, #68
	mov	w2, #90                         // =0x5a
	bl	brighten
	add	x0, sp, #396
	sub	x1, x29, #68
	sub	x2, x29, #132
	bl	average
	add	x0, sp, #12
	add	x1, sp, #268
	add	x2, sp, #140
	bl	mix16
	sub	x0, x29, #196
	bl	total_bytes
	mov	w19, w0
	add	x0, sp, #396
	bl	total_bytes
	add	w8, w0, w0, lsl #1
	sub	x0, x29, #68
	mov	w1, #29                         // =0x1d
	add	w19, w8, w19
	bl	count_equal
	mov	w8, #1000                       // =0x3e8
	madd	w19, w0, w8, w19
	sub	x0, x29, #68
	bl	largest
	add	w19, w19, w0, uxtb
	add	x0, sp, #12
	bl	total_shorts
	mov	w8, #17959                      // =0x4627
	add	w9, w19, w0
	mov	w10, #34467                     // =0x86a3
	movk	w8, #2684, lsl #16
	movk	w10, #1, lsl #16
	smull	x8, w9, w8
	asr	x8, x8, #44
	add	w8, w8, w8, lsr #31
	msub	w0, w8, w10, w9
	add	sp, sp, #656
	ldp	x28, x19, [sp, #16]             // 16-byte Folded Reload
	ldp	x29, x30, [sp], #32             // 16-byte Folded Reload
	ret
.Lfunc_end7:
	.size	main, .Lfunc_end7-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
