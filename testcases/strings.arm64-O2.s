	.file	"strings.c"
	.text
	.globl	length                          // -- Begin function length
	.p2align	2
	.type	length,@function
length:                                 // @length
// %bb.0:
	mov	x8, x0
	mov	w0, #-1                         // =0xffffffff
.LBB0_1:                                // =>This Inner Loop Header: Depth=1
	ldrb	w9, [x8], #1
	add	w0, w0, #1
	cbnz	w9, .LBB0_1
// %bb.2:
	ret
.Lfunc_end0:
	.size	length, .Lfunc_end0-length
                                        // -- End function
	.globl	to_upper                        // -- Begin function to_upper
	.p2align	2
	.type	to_upper,@function
to_upper:                               // @to_upper
// %bb.0:
	ldrb	w8, [x0]
	cbz	w8, .LBB1_5
// %bb.1:
	add	x9, x0, #1
	b	.LBB1_3
.LBB1_2:                                //   in Loop: Header=BB1_3 Depth=1
	ldrb	w8, [x9], #1
	cbz	w8, .LBB1_5
.LBB1_3:                                // =>This Inner Loop Header: Depth=1
	sub	w10, w8, #97
	and	w10, w10, #0xff
	cmp	w10, #25
	b.hi	.LBB1_2
// %bb.4:                               //   in Loop: Header=BB1_3 Depth=1
	sub	w8, w8, #32
	sturb	w8, [x9, #-1]
	b	.LBB1_2
.LBB1_5:
	ret
.Lfunc_end1:
	.size	to_upper, .Lfunc_end1-to_upper
                                        // -- End function
	.globl	vowels                          // -- Begin function vowels
	.p2align	2
	.type	vowels,@function
vowels:                                 // @vowels
// %bb.0:
	ldrb	w9, [x0]
	cbz	w9, .LBB2_4
// %bb.1:
	mov	x8, x0
	mov	w0, wzr
	mov	w10, #251                       // =0xfb
	add	x8, x8, #1
	mov	w11, #97                        // =0x61
	mov	w12, #111                       // =0x6f
	mov	w13, #117                       // =0x75
.LBB2_2:                                // =>This Inner Loop Header: Depth=1
	orr	w14, w9, #0x20
	ldrb	w9, [x8], #1
	and	w15, w14, w10
	cmp	w14, #105
	ccmp	w15, w11, #4, ne
	ccmp	w14, w12, #4, ne
	ccmp	w14, w13, #4, ne
	cinc	w0, w0, eq
	cbnz	w9, .LBB2_2
// %bb.3:
	ret
.LBB2_4:
	mov	w0, wzr
	ret
.Lfunc_end2:
	.size	vowels, .Lfunc_end2-vowels
                                        // -- End function
	.globl	hash                            // -- Begin function hash
	.p2align	2
	.type	hash,@function
hash:                                   // @hash
// %bb.0:
	mov	x8, x0
	ldrb	w9, [x0]
	mov	w0, #40389                      // =0x9dc5
	movk	w0, #33052, lsl #16
	cbz	w9, .LBB3_3
// %bb.1:
	mov	w10, #403                       // =0x193
	add	x8, x8, #1
	movk	w10, #256, lsl #16
.LBB3_2:                                // =>This Inner Loop Header: Depth=1
	eor	w11, w0, w9
	ldrb	w9, [x8], #1
	mul	w0, w11, w10
	cbnz	w9, .LBB3_2
.LBB3_3:
	ret
.Lfunc_end3:
	.size	hash, .Lfunc_end3-hash
                                        // -- End function
	.globl	signed_bytes                    // -- Begin function signed_bytes
	.p2align	2
	.type	signed_bytes,@function
signed_bytes:                           // @signed_bytes
// %bb.0:
	cmp	w1, #1
	b.lt	.LBB4_4
// %bb.1:
	mov	x8, x0
	mov	w0, wzr
	mov	w9, w1
.LBB4_2:                                // =>This Inner Loop Header: Depth=1
	ldrsb	w10, [x8], #1
	lsl	w11, w10, #1
	cmp	w10, #0
	csneg	w10, w10, w11, ge
	subs	x9, x9, #1
	add	w0, w10, w0
	b.ne	.LBB4_2
// %bb.3:
	ret
.LBB4_4:
	mov	w0, wzr
	ret
.Lfunc_end4:
	.size	signed_bytes, .Lfunc_end4-signed_bytes
                                        // -- End function
	.globl	reverse                         // -- Begin function reverse
	.p2align	2
	.type	reverse,@function
reverse:                                // @reverse
// %bb.0:
	cmp	w1, #2
	b.lt	.LBB5_3
// %bb.1:
	mov	w9, w1
	mov	x8, xzr
	sub	x9, x9, #1
.LBB5_2:                                // =>This Inner Loop Header: Depth=1
	ldrb	w10, [x0, x9]
	ldrb	w11, [x0, x8]
	strb	w10, [x0, x8]
	add	x8, x8, #1
	strb	w11, [x0, x9]
	sub	x9, x9, #1
	cmp	x8, x9
	b.lt	.LBB5_2
.LBB5_3:
	ret
.Lfunc_end5:
	.size	reverse, .Lfunc_end5-reverse
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #64
	stp	x29, x30, [sp, #32]             // 16-byte Folded Spill
	add	x29, sp, #32
	mov	w9, #104                        // =0x68
	stp	x20, x19, [sp, #48]             // 16-byte Folded Spill
	mov	x8, xzr
	add	x10, sp, #4
	sturb	w9, [x29, #-4]
	adrp	x9, .L.str
	add	x9, x9, :lo12:.L.str
.LBB6_1:                                // =>This Inner Loop Header: Depth=1
	ldrb	w11, [x9, x8]
	strb	w11, [x10, x8]
	add	x8, x8, #1
	cmp	x8, #23
	b.ne	.LBB6_1
// %bb.2:
	ldurb	w8, [x29, #-4]
	add	x0, sp, #4
	strb	w8, [sp, #4]
	bl	length
	mov	w8, #1000                       // =0x3e8
	mul	w19, w0, w8
	add	x0, sp, #4
	bl	vowels
	mov	w8, #100                        // =0x64
	madd	w19, w0, w8, w19
	add	x0, sp, #4
	bl	hash
	mov	w8, #52193                      // =0xcbe1
	movk	w8, #1774, lsl #16
	umull	x8, w0, w8
	lsr	x8, x8, #32
	sub	w9, w0, w8
	add	w8, w8, w9, lsr #1
	mov	w9, #997                        // =0x3e5
	lsr	w8, w8, #9
	msub	w8, w8, w9, w0
	add	x0, sp, #4
	add	w19, w19, w8
	bl	to_upper
	add	x0, sp, #4
	bl	length
	mov	w1, w0
	add	x0, sp, #4
	bl	reverse
	add	x0, sp, #4
	bl	hash
	mov	w8, #21559                      // =0x5437
	mov	w1, #6                          // =0x6
	movk	w8, #2182, lsl #16
	umull	x8, w0, w8
	lsr	x8, x8, #32
	sub	w9, w0, w8
	add	w8, w8, w9, lsr #1
	mov	w9, #991                        // =0x3df
	lsr	w8, w8, #9
	msub	w20, w8, w9, w0
	adrp	x0, .L.str.1
	add	x0, x0, :lo12:.L.str.1
	bl	signed_bytes
	add	w8, w20, w0
	ldp	x29, x30, [sp, #32]             // 16-byte Folded Reload
	add	w0, w19, w8
	ldp	x20, x19, [sp, #48]             // 16-byte Folded Reload
	add	sp, sp, #64
	ret
.Lfunc_end6:
	.size	main, .Lfunc_end6-main
                                        // -- End function
	.type	.L.str,@object                  // @.str
	.section	.rodata.str1.1,"aMS",@progbits,1
.L.str:
	.asciz	"xello, assembly world!"
	.size	.L.str, 23

	.type	.L.str.1,@object                // @.str.1
.L.str.1:
	.asciz	"\001\377\200\177\020\360"
	.size	.L.str.1, 7

	.section	".note.GNU-stack","",@progbits
