	.file	"sorting.c"
	.text
	.globl	sort                            // -- Begin function sort
	.p2align	2
	.type	sort,@function
sort:                                   // @sort
// %bb.0:
	cmp	w1, #2
	b.lt	.LBB0_7
// %bb.1:
	mov	w8, w1
	add	x9, x0, #4
	mov	w10, #1                         // =0x1
	mov	w11, #2                         // =0x2
	b	.LBB0_4
.LBB0_2:                                //   in Loop: Header=BB0_4 Depth=1
	mov	x13, xzr
.LBB0_3:                                //   in Loop: Header=BB0_4 Depth=1
	sbfiz	x13, x13, #2, #32
	add	x10, x10, #1
	add	x11, x11, #1
	cmp	x10, x8
	add	x9, x9, #4
	str	w12, [x0, x13]
	b.eq	.LBB0_7
.LBB0_4:                                // =>This Loop Header: Depth=1
                                        //     Child Loop BB0_5 Depth 2
	ldr	w12, [x0, x10, lsl #2]
	mov	x14, x9
	mov	x13, x11
.LBB0_5:                                //   Parent Loop BB0_4 Depth=1
                                        // =>  This Inner Loop Header: Depth=2
	ldur	w15, [x14, #-4]
	sub	x13, x13, #1
	cmp	w15, w12
	b.le	.LBB0_3
// %bb.6:                               //   in Loop: Header=BB0_5 Depth=2
	cmp	x13, #1
	str	w15, [x14], #-4
	b.gt	.LBB0_5
	b	.LBB0_2
.LBB0_7:
	ret
.Lfunc_end0:
	.size	sort, .Lfunc_end0-sort
                                        // -- End function
	.globl	find                            // -- Begin function find
	.p2align	2
	.type	find,@function
find:                                   // @find
// %bb.0:
	mov	w9, wzr
	sub	w10, w1, #1
                                        // implicit-def: $w8
.LBB1_1:                                // =>This Inner Loop Header: Depth=1
	cmp	w9, w10
	b.gt	.LBB1_4
// %bb.2:                               //   in Loop: Header=BB1_1 Depth=1
	add	w11, w10, w9
	lsr	w11, w11, #1
	ldr	w12, [x0, w11, uxtw #2]
	sub	w13, w11, #1
	cmp	w12, w2
	csinc	w14, w9, w11, ge
	csel	w13, w10, w13, lt
	csel	w8, w11, w8, eq
	csel	w9, w9, w14, eq
	csel	w10, w10, w13, eq
	cmp	w12, w2
	b.ne	.LBB1_1
// %bb.3:
	mov	w0, w8
	ret
.LBB1_4:
	mov	w0, #-1                         // =0xffffffff
	ret
.Lfunc_end1:
	.size	find, .Lfunc_end1-find
                                        // -- End function
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	sub	sp, sp, #112
	stp	x29, x30, [sp, #64]             // 16-byte Folded Spill
	add	x29, sp, #64
	mov	w9, #7                          // =0x7
	str	x21, [sp, #80]                  // 8-byte Folded Spill
	mov	w10, #20077                     // =0x4e6d
	mov	w12, #23593                     // =0x5c29
	stp	x20, x19, [sp, #96]             // 16-byte Folded Spill
	mov	x8, xzr
	movk	w10, #16838, lsl #16
	str	w9, [x29, #28]
	mov	w11, #12345                     // =0x3039
	movk	w12, #655, lsl #16
	ldr	w9, [x29, #28]
	mov	w13, #100                       // =0x64
	mov	x14, sp
.LBB2_1:                                // =>This Inner Loop Header: Depth=1
	madd	w9, w9, w10, w11
	lsr	w15, w9, #16
	umull	x16, w15, w12
	lsr	x16, x16, #32
	msub	w15, w16, w13, w15
	sub	w15, w15, #50
	str	w15, [x14, x8]
	add	x8, x8, #4
	cmp	x8, #64
	b.ne	.LBB2_1
// %bb.2:
	ldr	w19, [sp, #20]
	mov	x0, sp
	mov	w1, #16                         // =0x10
	mov	x20, sp
	bl	sort
	mov	x0, sp
	mov	w1, #16                         // =0x10
	mov	w2, w19
	bl	find
	mov	w19, w0
	mov	x0, sp
	mov	w1, #16                         // =0x10
	mov	w2, #1000                       // =0x3e8
	mov	w21, #1000                      // =0x3e8
	bl	find
	madd	w0, w19, w21, w0
	mov	x8, xzr
.LBB2_3:                                // =>This Inner Loop Header: Depth=1
	ldr	w9, [x20, x8, lsl #2]
	madd	w0, w9, w8, w0
	add	x8, x8, #1
	cmp	x8, #16
	b.ne	.LBB2_3
// %bb.4:
	ldp	x20, x19, [sp, #96]             // 16-byte Folded Reload
	ldr	x21, [sp, #80]                  // 8-byte Folded Reload
	ldp	x29, x30, [sp, #64]             // 16-byte Folded Reload
	add	sp, sp, #112
	ret
.Lfunc_end2:
	.size	main, .Lfunc_end2-main
                                        // -- End function
	.section	".note.GNU-stack","",@progbits
