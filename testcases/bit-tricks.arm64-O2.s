	.file	"bit-tricks.c"
	.text
	.globl	popcount_loop                   // -- Begin function popcount_loop
	.p2align	2
	.type	popcount_loop,@function
popcount_loop:                          // @popcount_loop
// %bb.0:
	fmov	s0, w0
	cnt	v0.8b, v0.8b
	addv	b0, v0.8b
	fmov	w0, s0
	ret
.Lfunc_end0:
	.size	popcount_loop, .Lfunc_end0-popcount_loop
                                        // -- End function
	.globl	rotate                          // -- Begin function rotate
	.p2align	2
	.type	rotate,@function
rotate:                                 // @rotate
// %bb.0:
	neg	w8, w1
	ror	w0, w0, w8
	ret
.Lfunc_end1:
	.size	rotate, .Lfunc_end1-rotate
                                        // -- End function
	.globl	rotate64                        // -- Begin function rotate64
	.p2align	2
	.type	rotate64,@function
rotate64:                               // @rotate64
// %bb.0:
                                        // kill: def $w1 killed $w1 def $x1
	ror	x0, x0, x1
	ret
.Lfunc_end2:
	.size	rotate64, .Lfunc_end2-rotate64
                                        // -- End function
	.globl	count_zeros                     // -- Begin function count_zeros
	.p2align	2
	.type	count_zeros,@function
count_zeros:                            // @count_zeros
// %bb.0:
	rbit	w8, w0
	clz	w9, w0
	clz	x10, x1
	rbit	x11, x1
	add	w9, w9, w10
	clz	w8, w8
	add	w8, w9, w8
	clz	x9, x11
	add	w0, w8, w9
	ret
.Lfunc_end3:
	.size	count_zeros, .Lfunc_end3-count_zeros
                                        // -- End function
	.globl	swap_bytes                      // -- Begin function swap_bytes
	.p2align	2
	.type	swap_bytes,@function
swap_bytes:                             // @swap_bytes
// %bb.0:
	rev	w8, w0
	rev	x9, x1
	add	x0, x9, x8
	ret
.Lfunc_end4:
	.size	swap_bytes, .Lfunc_end4-swap_bytes
                                        // -- End function
	.globl	shifts                          // -- Begin function shifts
	.p2align	2
	.type	shifts,@function
shifts:                                 // @shifts
// %bb.0:
	lsl	w8, w0, w2
	mov	w9, #4080                       // =0xff0
	asr	w10, w0, w2
	bic	w9, w9, w0
	eon	w11, w0, w1
	add	w9, w9, w0, asr #4
	add	w8, w11, w8
	lsr	w11, w1, w2
	add	w8, w8, w10
	add	w8, w9, w8
	add	w0, w8, w11
	ret
.Lfunc_end5:
	.size	shifts, .Lfunc_end5-shifts
                                        // -- End function
	.globl	test_bit                        // -- Begin function test_bit
	.p2align	2
	.type	test_bit,@function
test_bit:                               // @test_bit
// %bb.0:
                                        // kill: def $w1 killed $w1 def $x1
	lsr	x9, x0, x1
	mov	w8, #10                         // =0xa
	tst	x9, #0x1
	mov	w9, #20                         // =0x14
	csel	w0, w9, w8, eq
	ret
.Lfunc_end6:
	.size	test_bit, .Lfunc_end6-test_bit
                                        // -- End function
	.globl	fields                          // -- Begin function fields
	.p2align	2
	.type	fields,@function
fields:                                 // @fields
// %bb.0:
	ubfx	w8, w0, #5, #6
	ubfx	w9, w0, #17, #11
	lsl	w10, w0, #9
	add	w8, w8, w9
	add	w0, w8, w10, asr #25
	ret
.Lfunc_end7:
	.size	fields, .Lfunc_end7-fields
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #64
	mov	w8, #48879                      // =0xbeef
	stp	x29, x30, [sp, #16]             // 16-byte Folded Spill
	add	x29, sp, #16
	movk	w8, #57005, lsl #16
	stp	x22, x21, [sp, #32]             // 16-byte Folded Spill
	stp	x20, x19, [sp, #48]             // 16-byte Folded Spill
	stur	w8, [x29, #-4]
	ldur	w19, [x29, #-4]
	add	x8, x19, x19, lsl #16
	mov	w0, w19
	lsl	x20, x8, #3
	bl	popcount_loop
	mov	w21, w0
	mov	w0, w19
	mov	w1, #7                          // =0x7
	bl	rotate
	mov	w8, w0
	mov	x0, x20
	mov	w1, #13                         // =0xd
	add	x21, x8, w21, uxtw
	bl	rotate64
	lsr	w8, w19, #3
	add	x21, x21, x0
	mov	x1, x20
	mov	w0, w8
	bl	count_zeros
	add	x21, x21, w0, uxtw
	mov	w0, w19
	mov	x1, x20
	bl	swap_bytes
	mov	w8, wzr
	add	x21, x21, x0
	mov	w1, w19
	sub	w8, w8, w19, uxth
	mov	w2, #5                          // =0x5
	mov	w0, w8
	bl	shifts
	add	x22, x21, w0, sxtw
	mov	x0, x20
	mov	w1, #3                          // =0x3
	bl	test_bit
	mov	w21, w0
	mov	x0, x20
	mov	w1, #40                         // =0x28
	bl	test_bit
	add	w8, w0, w21
	mov	w0, w19
	add	x20, x22, x8
	bl	fields
	mov	x9, #7831                       // =0x1e97
	add	x8, x20, w0, sxtw
	mov	w10, #34467                     // =0x86a3
	movk	x9, #9617, lsl #16
	ldp	x20, x19, [sp, #48]             // 16-byte Folded Reload
	movk	x9, #25199, lsl #32
	ldp	x22, x21, [sp, #32]             // 16-byte Folded Reload
	movk	x9, #42948, lsl #48
	ldp	x29, x30, [sp, #16]             // 16-byte Folded Reload
	umulh	x9, x8, x9
	movk	w10, #1, lsl #16
	lsr	x9, x9, #16
	msub	w0, w9, w10, w8
	add	sp, sp, #64
	ret
.Lfunc_end8:
	.size	main, .Lfunc_end8-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
