	.file	"divide-by-constant.c"
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          // -- Begin function signed_by_constants
.LCPI0_0:
	.word	1431655766                      // 0x55555556
	.word	2454267027                      // 0x92492493
	.word	2147483649                      // 0x80000001
	.word	2576980377                      // 0x99999999
.LCPI0_1:
	.word	0                               // 0x0
	.word	4294967295                      // 0xffffffff
	.word	4294967295                      // 0xffffffff
	.word	0                               // 0x0
.LCPI0_2:
	.word	0                               // 0x0
	.word	4294967294                      // 0xfffffffe
	.word	4294967293                      // 0xfffffffd
	.word	4294967295                      // 0xffffffff
	.text
	.globl	signed_by_constants
	.p2align	2
	.type	signed_by_constants,@function
signed_by_constants:                    // @signed_by_constants
// %bb.0:
	adrp	x8, .LCPI0_0
	dup	v0.4s, w0
	mov	w9, #10                         // =0xa
	ldr	q1, [x8, :lo12:.LCPI0_0]
	adrp	x8, .LCPI0_1
	and	w10, w0, #0x7
	ldr	q3, [x8, :lo12:.LCPI0_1]
	adrp	x8, .LCPI0_2
	smull2	v2.2d, v0.4s, v1.4s
	smull	v1.2d, v0.2s, v1.2s
	and	v0.16b, v0.16b, v3.16b
	uzp2	v1.4s, v1.4s, v2.4s
	add	v0.4s, v1.4s, v0.4s
	ldr	q1, [x8, :lo12:.LCPI0_2]
	mov	w8, #26215                      // =0x6667
	movk	w8, #26214, lsl #16
	smull	x8, w0, w8
	sshl	v1.4s, v0.4s, v1.4s
	asr	x8, x8, #34
	usra	v1.4s, v0.4s, #31
	add	w8, w8, w8, lsr #31
	addv	s0, v1.4s
	msub	w8, w8, w9, w0
	negs	w9, w0
	and	w9, w9, #0x7
	csneg	w9, w10, w9, mi
	fmov	w11, s0
	add	w8, w11, w8
	add	w0, w8, w9
	ret
.Lfunc_end0:
	.size	signed_by_constants, .Lfunc_end0-signed_by_constants
                                        // -- End function
	.globl	unsigned_by_constants           // -- Begin function unsigned_by_constants
	.p2align	2
	.type	unsigned_by_constants,@function
unsigned_by_constants:                  // @unsigned_by_constants
// %bb.0:
	mov	w8, #18725                      // =0x4925
	mov	w9, #52429                      // =0xcccd
	mov	w10, #43691                     // =0xaaab
	movk	w8, #9362, lsl #16
	movk	w9, #52428, lsl #16
	movk	w10, #43690, lsl #16
	umull	x8, w0, w8
	mov	w11, #56963                     // =0xde83
	mov	w13, #10                        // =0xa
	umull	x9, w0, w9
	movk	w11, #17179, lsl #16
	umull	x10, w0, w10
	lsr	x8, x8, #32
	umull	x11, w0, w11
	lsr	x9, x9, #35
	sub	w12, w0, w8
	lsr	x10, x10, #33
	msub	w9, w9, w13, w0
	add	w8, w8, w12, lsr #1
	lsr	x11, x11, #50
	add	w8, w10, w8, lsr #2
	add	w9, w9, w11
	add	w0, w8, w9
	ret
.Lfunc_end1:
	.size	unsigned_by_constants, .Lfunc_end1-unsigned_by_constants
                                        // -- End function
	.globl	signed64                        // -- Begin function signed64
	.p2align	2
	.type	signed64,@function
signed64:                               // @signed64
// %bb.0:
	mov	x8, #31749                      // =0x7c05
	mov	x9, #63439                      // =0xf7cf
	movk	x8, #27379, lsl #16
	movk	x9, #58195, lsl #16
	movk	x8, #23010, lsl #32
	movk	x9, #39845, lsl #32
	movk	x8, #18641, lsl #48
	movk	x9, #8388, lsl #48
	smulh	x8, x0, x8
	smulh	x9, x0, x9
	asr	x10, x8, #10
	add	x8, x10, x8, lsr #63
	mov	w10, #3600                      // =0xe10
	msub	x8, x8, x10, x0
	asr	x10, x9, #7
	add	x9, x10, x9, lsr #63
	add	x0, x9, x8
	ret
.Lfunc_end2:
	.size	signed64, .Lfunc_end2-signed64
                                        // -- End function
	.globl	unsigned64                      // -- Begin function unsigned64
	.p2align	2
	.type	unsigned64,@function
unsigned64:                             // @unsigned64
// %bb.0:
	mov	x8, #-3689348814741910324       // =0xcccccccccccccccc
	mov	x9, #36837                      // =0x8fe5
	mov	w10, #10                        // =0xa
	movk	x8, #52429
	movk	x9, #4770, lsl #16
	umulh	x8, x0, x8
	movk	x9, #24369, lsl #32
	movk	x9, #35184, lsl #48
	umulh	x9, x0, x9
	lsr	x8, x8, #3
	msub	x8, x8, x10, x0
	add	x0, x8, x9, lsr #29
	ret
.Lfunc_end3:
	.size	unsigned64, .Lfunc_end3-unsigned64
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #48
	mov	w8, #54919                      // =0xd687
	stp	x29, x30, [sp, #16]             // 16-byte Folded Spill
	add	x29, sp, #16
	movk	w8, #18, lsl #16
	stp	x20, x19, [sp, #32]             // 16-byte Folded Spill
	stur	w8, [x29, #-4]
	ldursw	x19, [x29, #-4]
	mov	w0, w19
	bl	signed_by_constants
	mov	w20, w0
	neg	w0, w19
	bl	signed_by_constants
                                        // kill: def $w0 killed $w0 def $x0
	mov	w8, #3000                       // =0xbb8
	sxtw	x9, w0
	mul	w0, w19, w8
	add	x20, x9, w20, sxtw
	bl	unsigned_by_constants
	mov	x8, #-4614                      // =0xffffffffffffedfa
	add	x20, x20, w0, uxtw
	movk	x8, #65520, lsl #16
	smull	x8, w19, w8
	mov	x0, x8
	bl	signed64
	mov	x8, #26505                      // =0x6789
	movk	x8, #9029, lsl #16
	movk	x8, #1, lsl #32
	mul	x8, x19, x8
	mov	x19, x0
	mov	x0, x8
	bl	unsigned64
	mov	x8, #7831                       // =0x1e97
	add	x9, x19, x0
	movk	x8, #9617, lsl #16
	add	x9, x20, x9
	movk	x8, #25199, lsl #32
	ldp	x20, x19, [sp, #32]             // 16-byte Folded Reload
	movk	x8, #42948, lsl #48
	ldp	x29, x30, [sp, #16]             // 16-byte Folded Reload
	smulh	x8, x9, x8
	add	x8, x8, x9
	lsr	x10, x8, #63
	lsr	x8, x8, #16
	add	w8, w8, w10
	mov	w10, #34467                     // =0x86a3
	movk	w10, #1, lsl #16
	msub	w0, w8, w10, w9
	add	sp, sp, #48
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
