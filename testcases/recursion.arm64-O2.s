	.file	"recursion.c"
	.text
	.globl	fib                             // -- Begin function fib
	.p2align	2
	.type	fib,@function
fib:                                    // @fib
// %bb.0:
	stp	x29, x30, [sp, #-32]!           // 16-byte Folded Spill
	cmp	w0, #2
	stp	x20, x19, [sp, #16]             // 16-byte Folded Spill
	mov	x29, sp
	b.ge	.LBB0_2
// %bb.1:
	mov	w19, wzr
	b	.LBB0_4
.LBB0_2:
	mov	w19, wzr
	mov	w20, w0
.LBB0_3:                                // =>This Inner Loop Header: Depth=1
	sub	w0, w20, #1
	bl	fib
	mov	w8, w0
	sub	w0, w20, #2
	cmp	w20, #3
	add	w19, w8, w19
	mov	w20, w0
	b.hi	.LBB0_3
.LBB0_4:
	add	w0, w0, w19
	ldp	x20, x19, [sp, #16]             // 16-byte Folded Reload
	ldp	x29, x30, [sp], #32             // 16-byte Folded Reload
	ret
.Lfunc_end0:
	.size	fib, .Lfunc_end0-fib
                                        // -- End function
	.globl	gcd                             // -- Begin function gcd
	.p2align	2
	.type	gcd,@function
gcd:                                    // @gcd
// %bb.0:
	cbz	w1, .LBB1_3
.LBB1_1:                                // =>This Inner Loop Header: Depth=1
	udiv	w9, w0, w1
	mov	w8, w1
	msub	w1, w9, w1, w0
	mov	w0, w8
	cbnz	w1, .LBB1_1
// %bb.2:
	mov	w0, w8
.LBB1_3:
	ret
.Lfunc_end1:
	.size	gcd, .Lfunc_end1-gcd
                                        // -- End function
	.globl	collatz                         // -- Begin function collatz
	.p2align	2
	.type	collatz,@function
collatz:                                // @collatz
// %bb.0:
	cmp	x0, #1
	b.ne	.LBB2_2
// %bb.1:
	mov	w0, wzr
	ret
.LBB2_2:
	mov	w8, wzr
.LBB2_3:                                // =>This Inner Loop Header: Depth=1
	add	x9, x0, x0, lsl #1
	asr	x10, x0, #1
	tst	x0, #0x1
	add	w8, w8, #1
	csinc	x0, x10, x9, eq
	cmp	x0, #1
	b.ne	.LBB2_3
// %bb.4:
	mov	w0, w8
	ret
.Lfunc_end2:
	.size	collatz, .Lfunc_end2-collatz
                                        // -- End function
	.globl	apply                           // -- Begin function apply
	.p2align	2
	.type	apply,@function
apply:                                  // @apply
// %bb.0:
	stp	x29, x30, [sp, #-16]!           // 16-byte Folded Spill
	mov	x8, x0
	mov	w0, w1
	mov	x29, sp
	blr	x8
	add	w0, w0, #1
	ldp	x29, x30, [sp], #16             // 16-byte Folded Reload
	ret
.Lfunc_end3:
	.size	apply, .Lfunc_end3-apply
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	stp	x29, x30, [sp, #-48]!           // 16-byte Folded Spill
	mov	x29, sp
	mov	w8, #12                         // =0xc
	str	x21, [sp, #16]                  // 8-byte Folded Spill
	stp	x20, x19, [sp, #32]             // 16-byte Folded Spill
	str	w8, [x29, #28]
	ldrsw	x19, [x29, #28]
	mov	w0, w19
	bl	fib
	mov	w8, #1000                       // =0x3e8
	mov	w9, #91                         // =0x5b
	adrp	x20, fib
	add	x20, x20, :lo12:fib
	mul	w21, w0, w8
	mov	w8, #35                         // =0x23
	mul	w0, w19, w9
	mul	w1, w19, w8
	bl	gcd
	mov	w8, #10                         // =0xa
	madd	w21, w0, w8, w21
	add	x0, x19, x19, lsl #3
	bl	collatz
	mov	w19, w0
	mov	x0, x20
	mov	w1, #7                          // =0x7
	bl	apply
	add	w8, w19, w0
	ldp	x20, x19, [sp, #32]             // 16-byte Folded Reload
	add	w0, w21, w8
	ldr	x21, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #48             // 16-byte Folded Reload
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
