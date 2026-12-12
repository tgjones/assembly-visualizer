	.file	"int64.c"
	.text
	.globl	xorshift                        // -- Begin function xorshift
	.p2align	2
	.type	xorshift,@function
xorshift:                               // @xorshift
// %bb.0:
	ldr	x9, [x0]
	mov	x10, #56605                     // =0xdd1d
	mov	x8, x0
	movk	x10, #20332, lsl #16
	eor	x9, x9, x9, lsl #13
	movk	x10, #62609, lsl #32
	movk	x10, #9541, lsl #48
	eor	x9, x9, x9, lsr #7
	eor	x9, x9, x9, lsl #17
	mul	x0, x9, x10
	str	x9, [x8]
	ret
.Lfunc_end0:
	.size	xorshift, .Lfunc_end0-xorshift
                                        // -- End function
	.globl	mul_high                        // -- Begin function mul_high
	.p2align	2
	.type	mul_high,@function
mul_high:                               // @mul_high
// %bb.0:
	umulh	x0, x1, x0
	ret
.Lfunc_end1:
	.size	mul_high, .Lfunc_end1-mul_high
                                        // -- End function
	.globl	mul_high_signed                 // -- Begin function mul_high_signed
	.p2align	2
	.type	mul_high_signed,@function
mul_high_signed:                        // @mul_high_signed
// %bb.0:
	smulh	x0, x1, x0
	ret
.Lfunc_end2:
	.size	mul_high_signed, .Lfunc_end2-mul_high_signed
                                        // -- End function
	.globl	add128                          // -- Begin function add128
	.p2align	2
	.type	add128,@function
add128:                                 // @add128
// %bb.0:
	extr	x8, x3, x2, #3
	lsr	x9, x3, #3
	subs	x8, x0, x8
	sbc	x9, x1, x9
	adds	x10, x2, x0
	adc	w11, w3, w1
	eor	x8, x8, x10
	eor	w9, w9, w11
	extr	x0, x9, x8, #32
	ret
.Lfunc_end3:
	.size	add128, .Lfunc_end3-add128
                                        // -- End function
	.globl	widen                           // -- Begin function widen
	.p2align	2
	.type	widen,@function
widen:                                  // @widen
// %bb.0:
                                        // kill: def $w0 killed $w0 def $x0
	sxtw	x8, w0
	smaddl	x8, w0, w1, x8
	add	x8, x8, w2, uxtw
	umaddl	x0, w3, w2, x8
	ret
.Lfunc_end4:
	.size	widen, .Lfunc_end4-widen
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #80
	mov	x8, #31300                      // =0x7a44
	stp	x29, x30, [sp, #16]             // 16-byte Folded Spill
	add	x29, sp, #16
	movk	x8, #52159, lsl #16
	str	x23, [sp, #32]                  // 8-byte Folded Spill
	mov	w23, #6                         // =0x6
	movk	x8, #16525, lsl #32
	stp	x22, x21, [sp, #48]             // 16-byte Folded Spill
	mov	x21, xzr
	movk	x8, #313, lsl #48
	stp	x20, x19, [sp, #64]             // 16-byte Folded Spill
	str	x8, [x29, #24]
	ldr	x8, [x29, #24]
	str	x8, [sp, #8]
.LBB5_1:                                // =>This Inner Loop Header: Depth=1
	add	x0, sp, #8
	bl	xorshift
	ldr	x19, [sp, #8]
	mov	x20, x0
	mov	x1, x19
	bl	mul_high
	neg	x1, x19
	add	x21, x0, x21
	mov	x0, x20
	bl	mul_high_signed
	lsr	x3, x20, #1
	eor	x21, x21, x0
	mov	x0, x20
	mov	x1, x19
	mov	x2, x21
	bl	add128
	lsr	x2, x20, #32
	lsr	x3, x19, #32
	mov	x22, x0
	mov	w0, w20
	mov	w1, w19
                                        // kill: def $w2 killed $w2 killed $x2
                                        // kill: def $w3 killed $w3 killed $x3
	bl	widen
	add	x8, x21, x0
	subs	w23, w23, #1
	add	x21, x8, x22
	b.ne	.LBB5_1
// %bb.2:
	mov	x8, #7831                       // =0x1e97
	mov	w9, #34467                      // =0x86a3
	ldr	x23, [sp, #32]                  // 8-byte Folded Reload
	movk	x8, #9617, lsl #16
	movk	w9, #1, lsl #16
	movk	x8, #25199, lsl #32
	ldp	x20, x19, [sp, #64]             // 16-byte Folded Reload
	movk	x8, #42948, lsl #48
	ldp	x29, x30, [sp, #16]             // 16-byte Folded Reload
	umulh	x8, x21, x8
	lsr	x8, x8, #16
	msub	w0, w8, w9, w21
	ldp	x22, x21, [sp, #48]             // 16-byte Folded Reload
	add	sp, sp, #80
	ret
.Lfunc_end5:
	.size	main, .Lfunc_end5-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
