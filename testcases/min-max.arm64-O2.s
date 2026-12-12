	.file	"min-max.c"
	.text
	.globl	clamp                           // -- Begin function clamp
	.p2align	2
	.type	clamp,@function
clamp:                                  // @clamp
// %bb.0:
	cmp	w0, w2
	csel	w8, w0, w2, lt
	cmp	w0, w1
	csel	w0, w1, w8, lt
	ret
.Lfunc_end0:
	.size	clamp, .Lfunc_end0-clamp
                                        // -- End function
	.globl	sign                            // -- Begin function sign
	.p2align	2
	.type	sign,@function
sign:                                   // @sign
// %bb.0:
	cmp	w0, #0
	cset	w8, ne
	orr	w0, w8, w0, asr #31
	ret
.Lfunc_end1:
	.size	sign, .Lfunc_end1-sign
                                        // -- End function
	.globl	iabs                            // -- Begin function iabs
	.p2align	2
	.type	iabs,@function
iabs:                                   // @iabs
// %bb.0:
	cmp	w0, #0
	cneg	w0, w0, mi
	ret
.Lfunc_end2:
	.size	iabs, .Lfunc_end2-iabs
                                        // -- End function
	.globl	labs64                          // -- Begin function labs64
	.p2align	2
	.type	labs64,@function
labs64:                                 // @labs64
// %bb.0:
	cmp	x0, #0
	cneg	x0, x0, mi
	ret
.Lfunc_end3:
	.size	labs64, .Lfunc_end3-labs64
                                        // -- End function
	.globl	umax                            // -- Begin function umax
	.p2align	2
	.type	umax,@function
umax:                                   // @umax
// %bb.0:
	cmp	w0, w1
	csel	w0, w0, w1, hi
	ret
.Lfunc_end4:
	.size	umax, .Lfunc_end4-umax
                                        // -- End function
	.globl	pick                            // -- Begin function pick
	.p2align	2
	.type	pick,@function
pick:                                   // @pick
// %bb.0:
	cmp	w0, #0
	csinv	w8, w3, wzr, le
	cmp	w0, w1
	csel	w9, w2, w3, eq
	csinc	w10, w3, w2, ge
	csinv	w11, w3, w2, lt
	csneg	w12, w3, w2, eq
	cinc	w10, w10, ls
	add	w9, w9, w11
	add	w9, w10, w9
	add	w8, w12, w8
	add	w0, w9, w8
	ret
.Lfunc_end5:
	.size	pick, .Lfunc_end5-pick
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #112
	stp	x29, x30, [sp, #16]             // 16-byte Folded Spill
	add	x29, sp, #16
	mov	w8, #5                          // =0x5
	stp	x28, x27, [sp, #32]             // 16-byte Folded Spill
	mov	x27, #-23                       // =0xffffffffffffffe9
	stp	x26, x25, [sp, #48]             // 16-byte Folded Spill
	mov	x25, xzr
	stp	x24, x23, [sp, #64]             // 16-byte Folded Spill
	mov	x24, #-65536                    // =0xffffffffffff0000
	mov	w23, #-40                       // =0xffffffd8
	stp	x22, x21, [sp, #80]             // 16-byte Folded Spill
	movk	x24, #65216, lsl #16
	stp	x20, x19, [sp, #96]             // 16-byte Folded Spill
	mov	w20, #-20                       // =0xffffffec
	stur	w8, [x29, #-4]
	ldur	w19, [x29, #-4]
	mul	w21, w19, w20
	add	w26, w19, w19, lsl #1
	sub	w22, w20, w19
.LBB6_1:                                // =>This Inner Loop Header: Depth=1
	mov	w0, w21
	mov	w1, #-30                        // =0xffffffe2
	mov	w2, #40                         // =0x28
	bl	clamp
	add	x25, x25, w0, sxtw
	add	w0, w19, w20
	bl	sign
	mov	w8, #100                        // =0x64
	mul	w8, w0, w8
	mov	w0, w22
	add	x25, x25, w8, sxtw
	bl	iabs
	add	x28, x25, w0, uxtw
	mov	x0, x24
	bl	labs64
	mov	x25, x0
	mov	w0, w20
	mov	w1, w19
	bl	umax
	and	w8, w0, #0xfff
	mov	w0, w20
	mov	w1, w19
	add	x8, x25, x8
	mov	w2, w23
	mov	w3, #7                          // =0x7
	add	x25, x28, x8
	bl	pick
	add	x27, x27, #3
	add	x25, x25, w0, sxtw
	add	w22, w22, #3
	add	w20, w20, #3
	cmp	x27, #17
	add	w21, w21, w26
	add	w23, w23, #6
	add	x24, x24, #768, lsl #12         // =3145728
	b.lt	.LBB6_1
// %bb.2:
	mov	x8, #7831                       // =0x1e97
	ldp	x20, x19, [sp, #96]             // 16-byte Folded Reload
	movk	x8, #9617, lsl #16
	ldp	x22, x21, [sp, #80]             // 16-byte Folded Reload
	movk	x8, #25199, lsl #32
	ldp	x24, x23, [sp, #64]             // 16-byte Folded Reload
	movk	x8, #42948, lsl #48
	ldp	x28, x27, [sp, #32]             // 16-byte Folded Reload
	smulh	x8, x25, x8
	ldp	x29, x30, [sp, #16]             // 16-byte Folded Reload
	add	x8, x8, x25
	lsr	x9, x8, #63
	lsr	x8, x8, #16
	add	w8, w8, w9
	mov	w9, #34467                      // =0x86a3
	movk	w9, #1, lsl #16
	msub	w0, w8, w9, w25
	ldp	x26, x25, [sp, #48]             // 16-byte Folded Reload
	add	sp, sp, #112
	ret
.Lfunc_end6:
	.size	main, .Lfunc_end6-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
