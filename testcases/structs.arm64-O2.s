	.file	"structs.c"
	.text
	.globl	init                            // -- Begin function init
	.p2align	2
	.type	init,@function
init:                                   // @init
// %bb.0:
	mov	w8, #21846                      // =0x5556
	mov	w9, #37                         // =0x25
	mov	w10, #1000                      // =0x3e8
	movk	w8, #21845, lsl #16
	mov	w12, #-30                       // =0xffffffe2
	mul	w9, w1, w9
	smull	x8, w1, w8
	mov	w13, #100                       // =0x64
	str	xzr, [x0, #8]
	mul	w10, w1, w10
	madd	w12, w1, w12, w13
	strb	w9, [x0, #1]
	lsr	x11, x8, #63
	lsr	x8, x8, #32
	strh	w10, [x0, #2]
	add	w8, w8, w11
	str	w12, [x0, #4]
	add	w8, w8, w8, lsl #1
	sub	w8, w1, w8
	strb	w8, [x0]
	ret
.Lfunc_end0:
	.size	init, .Lfunc_end0-init
                                        // -- End function
	.globl	update                          // -- Begin function update
	.p2align	2
	.type	update,@function
update:                                 // @update
// %bb.0:
	ldrh	w8, [x0, #2]
	ldrsw	x9, [x0, #4]
	ldrsb	x10, [x0, #1]
	smaddl	x9, w9, w8, x10
	ldrb	w10, [x0]
	add	w8, w8, #1
	strh	w8, [x0, #2]
	eor	w8, w10, #0x1
	str	x9, [x0, #8]
	strb	w8, [x0]
	ret
.Lfunc_end1:
	.size	update, .Lfunc_end1-update
                                        // -- End function
	.globl	add                             // -- Begin function add
	.p2align	2
	.type	add,@function
add:                                    // @add
// %bb.0:
	lsr	x8, x3, #32
	and	x9, x1, #0xffffffff00000000
	add	w10, w2, w0
	sub	w11, w1, w3
	mul	x8, x9, x8
	and	x9, x0, #0xffffffff00000000
	add	x9, x2, x9
	and	x9, x9, #0xffffffff00000000
	orr	x0, x9, x10
	orr	x1, x8, x11
	ret
.Lfunc_end2:
	.size	add, .Lfunc_end2-add
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #160
	stp	x29, x30, [sp, #96]             // 16-byte Folded Spill
	add	x29, sp, #96
	mov	w8, #2                          // =0x2
	stp	x24, x23, [sp, #112]            // 16-byte Folded Spill
	mov	w9, #30                         // =0x1e
	add	x0, sp, #8
	stp	x22, x21, [sp, #128]            // 16-byte Folded Spill
	add	x22, sp, #8
	stp	x20, x19, [sp, #144]            // 16-byte Folded Spill
	stur	w8, [x29, #-4]
	ldur	w20, [x29, #-4]
	ldur	w8, [x29, #-4]
	ldur	w1, [x29, #-4]
	orr	x19, x9, x8, lsl #32
	bl	init
	add	x0, sp, #8
	bl	update
	ldrb	w8, [sp, #8]
	ldrh	w9, [sp, #10]
	mov	x1, #3                          // =0x3
	mov	x2, #10                         // =0xa
	ldr	x23, [sp, #16]
	orr	x0, x20, #0x200000000
	movk	x1, #4, lsl #32
	movk	x2, #20, lsl #32
	mov	x3, x19
	add	x24, x8, x9
	bl	add
	ldur	w8, [x29, #-4]
	mov	x20, x0
	mov	x21, x1
	add	x0, x22, #16
	add	w1, w8, #1
	bl	init
	add	x0, x22, #16
	bl	update
	ldrb	w8, [sp, #24]
	ldrh	w9, [sp, #26]
	mov	x2, #10                         // =0xa
	ldr	x10, [sp, #32]
	mov	x0, x20
	mov	x1, x21
	add	x8, x23, x8
	movk	x2, #20, lsl #32
	mov	x3, x19
	add	x23, x24, x8
	add	x24, x9, x10
	bl	add
	ldur	w8, [x29, #-4]
	mov	x20, x0
	mov	x21, x1
	add	x0, x22, #32
	add	w1, w8, #2
	bl	init
	add	x0, x22, #32
	bl	update
	ldrb	w8, [sp, #40]
	ldrh	w9, [sp, #42]
	mov	x2, #10                         // =0xa
	ldr	x10, [sp, #48]
	mov	x0, x20
	mov	x1, x21
	add	x8, x24, x8
	movk	x2, #20, lsl #32
	mov	x3, x19
	add	x23, x23, x8
	add	x24, x9, x10
	bl	add
	ldur	w8, [x29, #-4]
	mov	x20, x0
	mov	x21, x1
	add	x0, x22, #48
	add	w1, w8, #3
	bl	init
	add	x0, x22, #48
	bl	update
	ldrb	w8, [sp, #56]
	ldrh	w9, [sp, #58]
	mov	x2, #10                         // =0xa
	mov	x0, x20
	mov	x1, x21
	movk	x2, #20, lsl #32
	add	x8, x24, x8
	ldr	x24, [sp, #64]
	mov	x3, x19
	add	x8, x8, x9
	add	x23, x23, x8
	bl	add
	ldur	w8, [x29, #-4]
	mov	x20, x0
	mov	x21, x1
	add	x0, x22, #64
	add	w1, w8, #4
	bl	init
	add	x0, x22, #64
	bl	update
	ldrb	w8, [sp, #72]
	ldrh	w9, [sp, #74]
	mov	x2, #10                         // =0xa
	ldr	x10, [sp, #80]
	mov	x0, x20
	mov	x1, x21
	add	x8, x24, x8
	movk	x2, #20, lsl #32
	mov	x3, x19
	add	x8, x8, x9
	add	x8, x8, x10
	add	x22, x23, x8
	bl	add
	lsr	x9, x0, #32
	add	w10, w1, w1, lsl #2
	mov	x8, #7831                       // =0x1e97
	movk	x8, #9617, lsl #16
	ldp	x20, x19, [sp, #144]            // 16-byte Folded Reload
	add	w9, w9, w9, lsl #1
	add	w10, w0, w10
	movk	x8, #25199, lsl #32
	movk	x8, #42948, lsl #48
	ldp	x24, x23, [sp, #112]            // 16-byte Folded Reload
	add	w9, w9, w10
	ldp	x29, x30, [sp, #96]             // 16-byte Folded Reload
	add	x9, x1, x9, lsl #32
	add	x9, x22, x9, asr #32
	ldp	x22, x21, [sp, #128]            // 16-byte Folded Reload
	smulh	x8, x9, x8
	add	x8, x8, x9
	lsr	x10, x8, #63
	lsr	x8, x8, #16
	add	w8, w8, w10
	mov	w10, #34467                     // =0x86a3
	movk	w10, #1, lsl #16
	msub	w0, w8, w10, w9
	add	sp, sp, #160
	ret
.Lfunc_end3:
	.size	main, .Lfunc_end3-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
