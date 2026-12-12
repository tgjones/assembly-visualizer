	.file	"switch.c"
	.text
	.globl	op                              // -- Begin function op
	.p2align	2
	.type	op,@function
op:                                     // @op
// %bb.0:
	mov	w8, w0
	cmp	w0, #3
	mov	w0, #-1                         // =0xffffffff
	b.gt	.LBB0_5
// %bb.1:
	cmp	w8, #1
	b.gt	.LBB0_9
// %bb.2:
	cbz	w8, .LBB0_16
// %bb.3:
	cmp	w8, #1
	b.ne	.LBB0_15
// %bb.4:
	sub	w0, w1, w2
	ret
.LBB0_5:
	cmp	w8, #5
	b.gt	.LBB0_12
// %bb.6:
	cmp	w8, #4
	b.eq	.LBB0_17
// %bb.7:
	cmp	w8, #5
	b.ne	.LBB0_15
// %bb.8:
	orr	w0, w2, w1
	ret
.LBB0_9:
	cmp	w8, #2
	b.eq	.LBB0_18
// %bb.10:
	cmp	w8, #3
	b.ne	.LBB0_15
// %bb.11:
	and	w8, w2, #0x7
	lsl	w0, w1, w8
	ret
.LBB0_12:
	cmp	w8, #6
	b.eq	.LBB0_19
// %bb.13:
	cmp	w8, #7
	b.ne	.LBB0_15
// %bb.14:
	bic	w0, w1, w2
.LBB0_15:
	ret
.LBB0_16:
	add	w0, w2, w1
	ret
.LBB0_17:
	eor	w0, w2, w1
	ret
.LBB0_18:
	mul	w0, w2, w1
	ret
.LBB0_19:
	cmp	w1, w2
	csel	w0, w1, w2, gt
	ret
.Lfunc_end0:
	.size	op, .Lfunc_end0-op
                                        // -- End function
	.globl	weight                          // -- Begin function weight
	.p2align	2
	.type	weight,@function
weight:                                 // @weight
// %bb.0:
	and	w8, w0, #0xff
	sub	w9, w8, #97
	cmp	w9, #25
	b.hi	.LBB1_7
// %bb.1:
	mov	w0, #1                          // =0x1
	mov	w11, #16657                     // =0x4111
	lsl	w10, w0, w9
	movk	w11, #16, lsl #16
	tst	w10, w11
	b.eq	.LBB1_3
// %bb.2:
	ret
.LBB1_3:
	mov	w10, #1                         // =0x1
	mov	w11, #33619968                  // =0x2010000
	lsl	w10, w10, w9
	tst	w10, w11
	b.eq	.LBB1_5
// %bb.4:
	mov	w0, #10                         // =0xa
	ret
.LBB1_5:
	cmp	w9, #10
	b.ne	.LBB1_7
// %bb.6:
	mov	w0, #5                          // =0x5
	ret
.LBB1_7:
	cmp	w8, #32
	b.ne	.LBB1_9
// %bb.8:
	mov	w0, wzr
	ret
.LBB1_9:
	mov	w0, #2                          // =0x2
	ret
.Lfunc_end1:
	.size	weight, .Lfunc_end1-weight
                                        // -- End function
	.globl	add3                            // -- Begin function add3
	.p2align	2
	.type	add3,@function
add3:                                   // @add3
// %bb.0:
	add	w0, w0, #3
	ret
.Lfunc_end2:
	.size	add3, .Lfunc_end2-add3
                                        // -- End function
	.globl	twice                           // -- Begin function twice
	.p2align	2
	.type	twice,@function
twice:                                  // @twice
// %bb.0:
	lsl	w0, w0, #1
	ret
.Lfunc_end3:
	.size	twice, .Lfunc_end3-twice
                                        // -- End function
	.globl	flip                            // -- Begin function flip
	.p2align	2
	.type	flip,@function
flip:                                   // @flip
// %bb.0:
	mov	w8, #85                         // =0x55
	eor	w0, w0, w8
	ret
.Lfunc_end4:
	.size	flip, .Lfunc_end4-flip
                                        // -- End function
	.globl	down                            // -- Begin function down
	.p2align	2
	.type	down,@function
down:                                   // @down
// %bb.0:
	sub	w0, w0, #7
	ret
.Lfunc_end5:
	.size	down, .Lfunc_end5-down
                                        // -- End function
	.globl	apply                           // -- Begin function apply
	.p2align	2
	.type	apply,@function
apply:                                  // @apply
// %bb.0:
	stp	x29, x30, [sp, #-32]!           // 16-byte Folded Spill
	cmp	w0, #9
	str	x19, [sp, #16]                  // 8-byte Folded Spill
	mov	x29, sp
	b.hi	.LBB6_11
// %bb.1:
	mov	w8, w0
	adrp	x9, .LJTI6_0
	add	x9, x9, :lo12:.LJTI6_0
	adr	x10, .LBB6_2
	ldrb	w11, [x9, x8]
	add	x10, x10, x11, lsl #2
	br	x10
.LBB6_2:
	mov	w0, w1
	bl	add3
	add	w0, w0, #1
	b	.LBB6_12
.LBB6_3:
	mov	w0, w1
	bl	add3
	mov	w8, #9                          // =0x9
	eor	w0, w0, w8
	b	.LBB6_12
.LBB6_4:
	mov	w0, w1
	bl	flip
	ldr	x19, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #32             // 16-byte Folded Reload
	b	down
.LBB6_5:
	mov	w0, w1
	bl	flip
	add	w0, w0, w0, lsl #1
	b	.LBB6_12
.LBB6_6:
	mov	w0, w1
	bl	down
	lsl	w0, w0, #1
	b	.LBB6_12
.LBB6_7:
	mov	w0, w1
	bl	down
	add	w0, w0, w0, lsl #2
	b	.LBB6_12
.LBB6_8:
	mov	w0, w1
	bl	twice
	sub	w0, w0, #2
	b	.LBB6_12
.LBB6_9:
	mov	w0, w1
	mov	w19, w1
	bl	twice
	add	w0, w0, w19
	b	.LBB6_12
.LBB6_10:
	mov	w0, w1
	bl	flip
	add	w0, w0, #11
	b	.LBB6_12
.LBB6_11:
	mov	w0, #-1                         // =0xffffffff
.LBB6_12:
	ldr	x19, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #32             // 16-byte Folded Reload
	ret
.LBB6_13:
	mov	w0, w1
	bl	twice
	ldr	x19, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #32             // 16-byte Folded Reload
	b	add3
.Lfunc_end6:
	.size	apply, .Lfunc_end6-apply
	.section	.rodata,"a",@progbits
.LJTI6_0:
	.byte	(.LBB6_2-.LBB6_2)>>2
	.byte	(.LBB6_8-.LBB6_2)>>2
	.byte	(.LBB6_5-.LBB6_2)>>2
	.byte	(.LBB6_6-.LBB6_2)>>2
	.byte	(.LBB6_3-.LBB6_2)>>2
	.byte	(.LBB6_9-.LBB6_2)>>2
	.byte	(.LBB6_10-.LBB6_2)>>2
	.byte	(.LBB6_7-.LBB6_2)>>2
	.byte	(.LBB6_13-.LBB6_2)>>2
	.byte	(.LBB6_4-.LBB6_2)>>2
                                        // -- End function
	.text
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	stp	x29, x30, [sp, #-64]!           // 16-byte Folded Spill
	mov	x29, sp
	mov	w8, #41                         // =0x29
	str	x23, [sp, #16]                  // 8-byte Folded Spill
	stp	x22, x21, [sp, #32]             // 16-byte Folded Spill
	mov	w22, #52429                     // =0xcccd
	mov	w21, wzr
	stp	x20, x19, [sp, #48]             // 16-byte Folded Spill
	mov	w20, #3                         // =0x3
	movk	w22, #52428, lsl #16
	str	w8, [x29, #28]
	mov	w23, #-10                       // =0xfffffff6
	ldr	w19, [x29, #28]
.LBB7_1:                                // =>This Inner Loop Header: Depth=1
	umull	x8, w21, w22
	mov	w1, w19
	mov	w2, w20
	lsr	x8, x8, #35
	madd	w8, w8, w23, w20
	sub	w0, w8, #3
	bl	op
	add	w20, w20, #1
	add	w8, w0, w19
	add	w21, w21, #1
	cmp	w20, #15
	and	w19, w8, #0xffff
	b.ne	.LBB7_1
// %bb.2:
	mov	w20, wzr
.LBB7_3:                                // =>This Inner Loop Header: Depth=1
	and	w1, w19, #0xff
	mov	w0, w20
	bl	apply
	add	w20, w20, #1
	add	w8, w0, w19
	cmp	w20, #12
	and	w19, w8, #0xffff
	b.ne	.LBB7_3
// %bb.4:
	mov	w0, #113                        // =0x71
	mov	w20, #1                         // =0x1
	adrp	x21, .L.str
	add	x21, x21, :lo12:.L.str
.LBB7_5:                                // =>This Inner Loop Header: Depth=1
	bl	weight
	mov	w8, w0
	ldrb	w0, [x21, x20]
	add	x20, x20, #1
	cmp	x20, #30
	add	w19, w8, w19
	b.ne	.LBB7_5
// %bb.6:
	mov	w0, w19
	ldp	x20, x19, [sp, #48]             // 16-byte Folded Reload
	ldp	x22, x21, [sp, #32]             // 16-byte Folded Reload
	ldr	x23, [sp, #16]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp], #64             // 16-byte Folded Reload
	ret
.Lfunc_end7:
	.size	main, .Lfunc_end7-main
                                        // -- End function
	.type	.L.str,@object                  // @.str
	.section	.rodata.str1.1,"aMS",@progbits,1
.L.str:
	.asciz	"quick zebras like a sunny oak"
	.size	.L.str, 30

	.section	".note.GNU-stack","",@progbits
