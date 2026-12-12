	.file	"vector-bytes.c"
	.text
	.globl	brighten                        // -- Begin function brighten
	.p2align	2
	.type	brighten,@function
brighten:                               // @brighten
// %bb.0:
	ldp	q2, q3, [x1]
	dup	v0.4s, w2
	ldp	q5, q6, [x1, #32]
	movi	v1.2d, #0x0000ff000000ff
	ushll2	v4.8h, v2.16b, #0
	ushll	v2.8h, v2.8b, #0
	ushll	v7.8h, v3.8b, #0
	ushll2	v3.8h, v3.16b, #0
	ushll	v16.8h, v5.8b, #0
	ushll2	v5.8h, v5.16b, #0
	ushll2	v20.8h, v6.16b, #0
	ushll	v6.8h, v6.8b, #0
	uaddw	v17.4s, v0.4s, v4.4h
	uaddw2	v4.4s, v0.4s, v4.8h
	uaddw	v18.4s, v0.4s, v2.4h
	uaddw2	v2.4s, v0.4s, v2.8h
	uaddw	v19.4s, v0.4s, v3.4h
	uaddw2	v3.4s, v0.4s, v3.8h
	uaddw	v21.4s, v0.4s, v7.4h
	uaddw2	v7.4s, v0.4s, v7.8h
	uaddw	v22.4s, v0.4s, v5.4h
	uaddw2	v5.4s, v0.4s, v5.8h
	uaddw	v23.4s, v0.4s, v16.4h
	uaddw2	v16.4s, v0.4s, v16.8h
	uaddw	v24.4s, v0.4s, v20.4h
	uaddw2	v20.4s, v0.4s, v20.8h
	uaddw	v25.4s, v0.4s, v6.4h
	uaddw2	v0.4s, v0.4s, v6.8h
	smin	v2.4s, v2.4s, v1.4s
	smin	v6.4s, v18.4s, v1.4s
	smin	v4.4s, v4.4s, v1.4s
	smin	v17.4s, v17.4s, v1.4s
	smin	v7.4s, v7.4s, v1.4s
	smin	v18.4s, v21.4s, v1.4s
	smin	v3.4s, v3.4s, v1.4s
	smin	v19.4s, v19.4s, v1.4s
	smin	v16.4s, v16.4s, v1.4s
	smin	v21.4s, v23.4s, v1.4s
	smin	v5.4s, v5.4s, v1.4s
	smin	v22.4s, v22.4s, v1.4s
	smin	v0.4s, v0.4s, v1.4s
	smin	v23.4s, v25.4s, v1.4s
	smin	v20.4s, v20.4s, v1.4s
	smin	v1.4s, v24.4s, v1.4s
	uzp1	v4.8h, v17.8h, v4.8h
	uzp1	v2.8h, v6.8h, v2.8h
	uzp1	v3.8h, v19.8h, v3.8h
	uzp1	v6.8h, v18.8h, v7.8h
	uzp1	v7.8h, v21.8h, v16.8h
	uzp1	v5.8h, v22.8h, v5.8h
	uzp1	v0.8h, v23.8h, v0.8h
	uzp1	v1.8h, v1.8h, v20.8h
	uzp1	v2.16b, v2.16b, v4.16b
	uzp1	v3.16b, v6.16b, v3.16b
	uzp1	v4.16b, v7.16b, v5.16b
	uzp1	v0.16b, v0.16b, v1.16b
	stp	q2, q3, [x0]
	stp	q4, q0, [x0, #32]
	ret
.Lfunc_end0:
	.size	brighten, .Lfunc_end0-brighten
                                        // -- End function
	.globl	average                         // -- Begin function average
	.p2align	2
	.type	average,@function
average:                                // @average
// %bb.0:
	ldp	q0, q3, [x2]
	ldp	q1, q2, [x1]
	urhadd	v0.16b, v1.16b, v0.16b
	ldp	q1, q5, [x1, #32]
	urhadd	v2.16b, v2.16b, v3.16b
	ldp	q4, q3, [x2, #32]
	urhadd	v1.16b, v1.16b, v4.16b
	urhadd	v3.16b, v5.16b, v3.16b
	stp	q0, q2, [x0]
	stp	q1, q3, [x0, #32]
	ret
.Lfunc_end1:
	.size	average, .Lfunc_end1-average
                                        // -- End function
	.globl	total_bytes                     // -- Begin function total_bytes
	.p2align	2
	.type	total_bytes,@function
total_bytes:                            // @total_bytes
// %bb.0:
	ldp	q0, q1, [x0]
	ldp	q2, q3, [x0, #32]
	uaddl2	v4.8h, v0.16b, v2.16b
	uaddl2	v5.8h, v1.16b, v3.16b
	uaddl	v0.8h, v0.8b, v2.8b
	uaddl	v1.8h, v1.8b, v3.8b
	uaddl	v2.4s, v5.4h, v4.4h
	uaddl2	v4.4s, v5.8h, v4.8h
	uaddl	v3.4s, v1.4h, v0.4h
	uaddl2	v0.4s, v1.8h, v0.8h
	add	v0.4s, v0.4s, v4.4s
	add	v1.4s, v3.4s, v2.4s
	add	v0.4s, v1.4s, v0.4s
	addv	s0, v0.4s
	fmov	w0, s0
	ret
.Lfunc_end2:
	.size	total_bytes, .Lfunc_end2-total_bytes
                                        // -- End function
	.globl	count_equal                     // -- Begin function count_equal
	.p2align	2
	.type	count_equal,@function
count_equal:                            // @count_equal
// %bb.0:
	dup	v1.16b, w1
	ldp	q2, q3, [x0]
	ldp	q4, q5, [x0, #32]
	movi	v0.4s, #1
	cmeq	v2.16b, v2.16b, v1.16b
	cmeq	v3.16b, v3.16b, v1.16b
	cmeq	v4.16b, v4.16b, v1.16b
	cmeq	v1.16b, v5.16b, v1.16b
	ushll2	v6.8h, v2.16b, #0
	ushll	v2.8h, v2.8b, #0
	ushll2	v5.8h, v3.16b, #0
	ushll	v3.8h, v3.8b, #0
	ushll2	v7.8h, v4.16b, #0
	ushll	v4.8h, v4.8b, #0
	ushll2	v20.8h, v1.16b, #0
	ushll	v1.8h, v1.8b, #0
	ushll	v16.4s, v6.4h, #0
	ushll	v17.4s, v2.4h, #0
	ushll2	v6.4s, v6.8h, #0
	ushll2	v2.4s, v2.8h, #0
	ushll	v18.4s, v5.4h, #0
	ushll	v19.4s, v3.4h, #0
	ushll2	v5.4s, v5.8h, #0
	ushll2	v3.4s, v3.8h, #0
	ushll2	v21.4s, v7.8h, #0
	ushll2	v22.4s, v4.8h, #0
	ushll	v7.4s, v7.4h, #0
	ushll	v4.4s, v4.4h, #0
	ushll	v23.4s, v20.4h, #0
	ushll	v24.4s, v1.4h, #0
	ushll2	v20.4s, v20.8h, #0
	ushll2	v1.4s, v1.8h, #0
	and	v16.16b, v16.16b, v0.16b
	and	v17.16b, v17.16b, v0.16b
	and	v6.16b, v6.16b, v0.16b
	and	v2.16b, v2.16b, v0.16b
	and	v18.16b, v18.16b, v0.16b
	and	v19.16b, v19.16b, v0.16b
	and	v5.16b, v5.16b, v0.16b
	and	v3.16b, v3.16b, v0.16b
	and	v21.16b, v21.16b, v0.16b
	and	v22.16b, v22.16b, v0.16b
	and	v7.16b, v7.16b, v0.16b
	and	v4.16b, v4.16b, v0.16b
	and	v23.16b, v23.16b, v0.16b
	and	v24.16b, v24.16b, v0.16b
	and	v20.16b, v20.16b, v0.16b
	and	v0.16b, v1.16b, v0.16b
	add	v1.4s, v2.4s, v22.4s
	add	v2.4s, v6.4s, v21.4s
	add	v6.4s, v16.4s, v7.4s
	add	v4.4s, v17.4s, v4.4s
	add	v7.4s, v18.4s, v23.4s
	add	v0.4s, v3.4s, v0.4s
	add	v3.4s, v5.4s, v20.4s
	add	v5.4s, v19.4s, v24.4s
	add	v6.4s, v7.4s, v6.4s
	add	v4.4s, v5.4s, v4.4s
	add	v2.4s, v3.4s, v2.4s
	add	v0.4s, v0.4s, v1.4s
	add	v0.4s, v0.4s, v2.4s
	add	v1.4s, v4.4s, v6.4s
	add	v0.4s, v1.4s, v0.4s
	addv	s0, v0.4s
	fmov	w0, s0
	ret
.Lfunc_end3:
	.size	count_equal, .Lfunc_end3-count_equal
                                        // -- End function
	.globl	largest                         // -- Begin function largest
	.p2align	2
	.type	largest,@function
largest:                                // @largest
// %bb.0:
	ldp	q0, q1, [x0]
	ldp	q2, q3, [x0, #32]
	umax	v0.16b, v2.16b, v0.16b
	umax	v1.16b, v3.16b, v1.16b
	umax	v0.16b, v0.16b, v1.16b
	umaxv	b0, v0.16b
	fmov	w0, s0
	ret
.Lfunc_end4:
	.size	largest, .Lfunc_end4-largest
                                        // -- End function
	.globl	mix16                           // -- Begin function mix16
	.p2align	2
	.type	mix16,@function
mix16:                                  // @mix16
// %bb.0:
	ldp	q1, q2, [x2]
	movi	v0.8h, #1
	ldp	q17, q18, [x2, #32]
	ldp	q4, q5, [x1]
	sshr	v3.8h, v1.8h, #2
	sshr	v16.8h, v2.8h, #2
	add	v1.8h, v1.8h, v0.8h
	ldp	q19, q20, [x2, #64]
	sshr	v21.8h, v17.8h, #2
	sshr	v22.8h, v18.8h, #2
	add	v2.8h, v2.8h, v0.8h
	neg	v3.8h, v3.8h
	ldp	q6, q7, [x1, #32]
	neg	v16.8h, v16.8h
	mla	v3.8h, v1.8h, v4.8h
	sshr	v1.8h, v19.8h, #2
	add	v4.8h, v17.8h, v0.8h
	add	v17.8h, v18.8h, v0.8h
	add	v18.8h, v19.8h, v0.8h
	neg	v19.8h, v21.8h
	neg	v21.8h, v22.8h
	mla	v16.8h, v2.8h, v5.8h
	sshr	v5.8h, v20.8h, #2
	ldp	q2, q22, [x2, #96]
	neg	v1.8h, v1.8h
	mla	v19.8h, v4.8h, v6.8h
	mla	v21.8h, v17.8h, v7.8h
	ldp	q4, q7, [x1, #64]
	sshr	v6.8h, v2.8h, #2
	sshr	v17.8h, v22.8h, #2
	neg	v5.8h, v5.8h
	stp	q3, q16, [x0]
	add	v2.8h, v2.8h, v0.8h
	mla	v1.8h, v18.8h, v4.8h
	add	v4.8h, v20.8h, v0.8h
	add	v0.8h, v22.8h, v0.8h
	neg	v3.8h, v6.8h
	neg	v17.8h, v17.8h
	stp	q19, q21, [x0, #32]
	mla	v5.8h, v4.8h, v7.8h
	ldp	q6, q4, [x1, #96]
	mla	v3.8h, v2.8h, v6.8h
	mla	v17.8h, v0.8h, v4.8h
	stp	q1, q5, [x0, #64]
	stp	q3, q17, [x0, #96]
	ret
.Lfunc_end5:
	.size	mix16, .Lfunc_end5-mix16
                                        // -- End function
	.globl	total_shorts                    // -- Begin function total_shorts
	.p2align	2
	.type	total_shorts,@function
total_shorts:                           // @total_shorts
// %bb.0:
	ldp	q2, q0, [x0, #16]
	ldr	q1, [x0]
	ldp	q5, q3, [x0, #48]
	saddl	v4.4s, v1.4h, v0.4h
	saddl2	v0.4s, v1.8h, v0.8h
	saddl	v1.4s, v2.4h, v5.4h
	saddl2	v2.4s, v2.8h, v5.8h
	ldr	q5, [x0, #80]
	saddw2	v0.4s, v0.4s, v3.8h
	saddw	v3.4s, v4.4s, v3.4h
	saddw2	v2.4s, v2.4s, v5.8h
	saddw	v1.4s, v1.4s, v5.4h
	ldp	q4, q5, [x0, #96]
	saddw	v3.4s, v3.4s, v4.4h
	saddw2	v0.4s, v0.4s, v4.8h
	saddw	v1.4s, v1.4s, v5.4h
	saddw2	v2.4s, v2.4s, v5.8h
	add	v1.4s, v1.4s, v3.4s
	add	v0.4s, v2.4s, v0.4s
	add	v0.4s, v1.4s, v0.4s
	addv	s0, v0.4s
	fmov	w0, s0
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
