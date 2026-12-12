	.intel_syntax noprefix
	.file	"globals.c"
	.text
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rax
	xor	edi, edi
	call	record
	mov	edi, 1
	call	record
	mov	edi, 2
	call	record
	mov	edi, 3
	call	record
	mov	edi, 4
	call	record
	mov	edi, 5
	call	record
	mov	edi, 6
	call	record
	mov	edi, 7
	call	record
	mov	edi, 8
	call	record
	mov	edi, 9
	call	record
	mov	edi, 10
	call	record
	mov	edi, 11
	call	record
	mov	edi, 12
	call	record
	mov	edi, 13
	call	record
	mov	edi, 14
	call	record
	mov	edi, 15
	call	record
	mov	eax, dword ptr [rip + calls]
	add	eax, dword ptr [rip + total]
	add	eax, dword ptr [rip + histogram+12]
	add	eax, dword ptr [rip + step]
	pop	rcx
	ret
.Lfunc_end0:
	.size	main, .Lfunc_end0-main
                                        # -- End function
	.p2align	4                               # -- Begin function record
	.type	record,@function
record:                                 # @record
# %bb.0:
	inc	dword ptr [rip + calls]
	add	dword ptr [rip + total], edi
	mov	eax, edi
	and	eax, 7
	lea	rcx, [rip + histogram]
	inc	dword ptr [rcx + 4*rax]
	mov	eax, dword ptr [rip + step]
	mov	ecx, eax
	and	ecx, 1
	add	ecx, eax
	mov	dword ptr [rip + step], ecx
	ret
.Lfunc_end1:
	.size	record, .Lfunc_end1-record
                                        # -- End function
	.type	step,@object                    # @step
	.data
	.globl	step
	.p2align	2, 0x0
step:
	.long	3                               # 0x3
	.size	step, 4

	.type	target,@object                  # @target
	.section	.data.rel.ro,"aw",@progbits
	.globl	target
	.p2align	3, 0x0
target:
	.quad	step
	.size	target, 8

	.type	total,@object                   # @total
	.bss
	.globl	total
	.p2align	2, 0x0
total:
	.long	0                               # 0x0
	.size	total, 4

	.type	calls,@object                   # @calls
	.local	calls
	.comm	calls,4,4
	.type	histogram,@object               # @histogram
	.local	histogram
	.comm	histogram,32,16
	.section	".note.GNU-stack","",@progbits
