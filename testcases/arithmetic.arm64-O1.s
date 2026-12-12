	.file	"arithmetic.c"
	.text
	.globl	mix32                           // -- Begin function mix32
	.p2align	2
	.type	mix32,@function
mix32:                                  // @mix32
// %bb.0:
	sdiv	w9, w0, w1
	mov	w8, #10                         // =0xa
	sub	w10, w0, #7
	neg	w11, w1
	madd	w8, w0, w8, w11
	madd	w8, w10, w1, w8
	neg	w10, w0
	madd	w10, w9, w1, w10
	add	w8, w8, w9
	add	w0, w8, w10
	ret
.Lfunc_end0:
	.size	mix32, .Lfunc_end0-mix32
                                        // -- End function
	.globl	mixu32                          // -- Begin function mixu32
	.p2align	2
	.type	mixu32,@function
mixu32:                                 // @mixu32
// %bb.0:
	udiv	w8, w0, w1
	msub	w9, w0, w1, w0
	msub	w10, w8, w1, w0
	add	w8, w8, w9
	add	w0, w8, w10
	ret
.Lfunc_end1:
	.size	mixu32, .Lfunc_end1-mixu32
                                        // -- End function
	.globl	mix64                           // -- Begin function mix64
	.p2align	2
	.type	mix64,@function
mix64:                                  // @mix64
// %bb.0:
	sdiv	x8, x2, x1
	madd	x10, x1, x0, x2
	sdiv	x9, x0, x1
	msub	x8, x8, x1, x2
	sub	x9, x10, x9
	add	x0, x9, x8
	ret
.Lfunc_end2:
	.size	mix64, .Lfunc_end2-mix64
                                        // -- End function
	.globl	mixu64                          // -- Begin function mixu64
	.p2align	2
	.type	mixu64,@function
mixu64:                                 // @mixu64
// %bb.0:
	udiv	x8, x0, x1
	msub	x9, x8, x1, x0
	add	x8, x8, x8, lsl #1
	add	x0, x8, x9
	ret
.Lfunc_end3:
	.size	mixu64, .Lfunc_end3-mixu64
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	stp	x29, x30, [sp, #-48]!           // 16-byte Folded Spill
	mov	x29, sp
	mov	w8, #17                         // =0x11
	str	x21, [sp, #16]                  // 8-byte Folded Spill
	stp	x20, x19, [sp, #32]             // 16-byte Folded Spill
	mov	w1, #7                          // =0x7
	str	w8, [x29, #28]
	ldrsw	x21, [x29, #28]
	add	w0, w21, w21, lsl #3
	bl	mix32
	mov	w19, w0
	neg	w0, w21
	mov	w1, #3                          // =0x3
	bl	mix32
	mov	w20, w0
	add	w0, w21, #1000
	mov	w1, #13                         // =0xd
	bl	mixu32
	lsl	x8, x21, #33
	add	w9, w20, w0
	mov	x1, #-5                         // =0xfffffffffffffffb
	mov	w2, #100                        // =0x64
	add	w19, w9, w19
	mov	x0, x8
	bl	mix64
	mov	w8, #51719                      // =0xca07
	add	w19, w19, w0
	mov	w1, #97                         // =0x61
	movk	w8, #15258, lsl #16
	smull	x8, w21, w8
	mov	x0, x8
	bl	mixu64
	add	w8, w19, w0
	ldp	x20, x19, [sp, #32]             // 16-byte Folded Reload
	ldr	x21, [sp, #16]                  // 8-byte Folded Reload
	and	w0, w8, #0xffff
	ldp	x29, x30, [sp], #48             // 16-byte Folded Reload
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
