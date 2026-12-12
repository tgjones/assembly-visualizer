	.file	"globals.c"
	.text
	.globl	main                            // -- Begin function main
	.p2align	2
	.type	main,@function
main:                                   // @main
// %bb.0:
	stp	x29, x30, [sp, #-16]!           // 16-byte Folded Spill
	mov	w0, wzr
	mov	x29, sp
	bl	record
	mov	w0, #1                          // =0x1
	bl	record
	mov	w0, #2                          // =0x2
	bl	record
	mov	w0, #3                          // =0x3
	bl	record
	mov	w0, #4                          // =0x4
	bl	record
	mov	w0, #5                          // =0x5
	bl	record
	mov	w0, #6                          // =0x6
	bl	record
	mov	w0, #7                          // =0x7
	bl	record
	mov	w0, #8                          // =0x8
	bl	record
	mov	w0, #9                          // =0x9
	bl	record
	mov	w0, #10                         // =0xa
	bl	record
	mov	w0, #11                         // =0xb
	bl	record
	mov	w0, #12                         // =0xc
	bl	record
	mov	w0, #13                         // =0xd
	bl	record
	mov	w0, #14                         // =0xe
	bl	record
	mov	w0, #15                         // =0xf
	bl	record
	adrp	x8, total
	adrp	x9, calls
	adrp	x10, histogram+12
	adrp	x11, step
	ldr	w8, [x8, :lo12:total]
	ldr	w9, [x9, :lo12:calls]
	ldr	w10, [x10, :lo12:histogram+12]
	ldr	w11, [x11, :lo12:step]
	add	w8, w9, w8
	add	w9, w10, w11
	add	w0, w8, w9
	ldp	x29, x30, [sp], #16             // 16-byte Folded Reload
	ret
.Lfunc_end0:
	.size	main, .Lfunc_end0-main
                                        // -- End function
	.p2align	2                               // -- Begin function record
	.type	record,@function
record:                                 // @record
// %bb.0:
	adrp	x8, histogram
	add	x8, x8, :lo12:histogram
	adrp	x9, calls
	and	w11, w0, #0x7
	adrp	x10, total
	adrp	x12, step
	ldr	w13, [x9, :lo12:calls]
	ldr	w14, [x8, w11, uxtw #2]
	ldr	w15, [x10, :lo12:total]
	ldr	w16, [x12, :lo12:step]
	add	w14, w14, #1
	str	w14, [x8, w11, uxtw #2]
	add	w8, w13, #1
	str	w8, [x9, :lo12:calls]
	add	w8, w15, w0
	and	w9, w16, #0x1
	str	w8, [x10, :lo12:total]
	add	w8, w9, w16
	str	w8, [x12, :lo12:step]
	ret
.Lfunc_end1:
	.size	record, .Lfunc_end1-record
                                        // -- End function
	.type	step,@object                    // @step
	.data
	.globl	step
	.p2align	2, 0x0
step:
	.word	3                               // 0x3
	.size	step, 4

	.type	target,@object                  // @target
	.section	.data.rel.ro,"aw",@progbits
	.globl	target
	.p2align	3, 0x0
target:
	.xword	step
	.size	target, 8

	.type	total,@object                   // @total
	.bss
	.globl	total
	.p2align	2, 0x0
total:
	.word	0                               // 0x0
	.size	total, 4

	.type	calls,@object                   // @calls
	.local	calls
	.comm	calls,4,4
	.type	histogram,@object               // @histogram
	.local	histogram
	.comm	histogram,32,4
	.section	".note.GNU-stack","",@progbits
