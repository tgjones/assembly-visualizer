	.intel_syntax noprefix
	.file	"vector-int.c"
	.text
	.globl	dot                             # -- Begin function dot
	.p2align	4
	.type	dot,@function
dot:                                    # @dot
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB0_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rsi + 4*rcx]
	imul	edx, dword ptr [rdi + 4*rcx]
	add	eax, edx
	inc	rcx
	cmp	rcx, 40
	jne	.LBB0_1
# %bb.2:
	ret
.Lfunc_end0:
	.size	dot, .Lfunc_end0-dot
                                        # -- End function
	.globl	largest                         # -- Begin function largest
	.p2align	4
	.type	largest,@function
largest:                                # @largest
# %bb.0:
	mov	eax, dword ptr [rdi]
	xor	ecx, ecx
	.p2align	4
.LBB1_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rdi + 4*rcx]
	cmp	edx, eax
	cmovg	eax, edx
	inc	rcx
	cmp	rcx, 40
	jne	.LBB1_1
# %bb.2:
	ret
.Lfunc_end1:
	.size	largest, .Lfunc_end1-largest
                                        # -- End function
	.globl	smallest                        # -- Begin function smallest
	.p2align	4
	.type	smallest,@function
smallest:                               # @smallest
# %bb.0:
	mov	eax, dword ptr [rdi]
	xor	ecx, ecx
	.p2align	4
.LBB2_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rdi + 4*rcx]
	cmp	edx, eax
	cmovl	eax, edx
	inc	rcx
	cmp	rcx, 40
	jne	.LBB2_1
# %bb.2:
	ret
.Lfunc_end2:
	.size	smallest, .Lfunc_end2-smallest
                                        # -- End function
	.globl	largest_unsigned                # -- Begin function largest_unsigned
	.p2align	4
	.type	largest_unsigned,@function
largest_unsigned:                       # @largest_unsigned
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB3_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rdi + 4*rcx]
	cmp	edx, eax
	cmova	eax, edx
	inc	rcx
	cmp	rcx, 40
	jne	.LBB3_1
# %bb.2:
	ret
.Lfunc_end3:
	.size	largest_unsigned, .Lfunc_end3-largest_unsigned
                                        # -- End function
	.globl	count_above                     # -- Begin function count_above
	.p2align	4
	.type	count_above,@function
count_above:                            # @count_above
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB4_1:                                # =>This Inner Loop Header: Depth=1
	xor	edx, edx
	cmp	dword ptr [rdi + 4*rcx], esi
	setg	dl
	add	eax, edx
	inc	rcx
	cmp	rcx, 40
	jne	.LBB4_1
# %bb.2:
	ret
.Lfunc_end4:
	.size	count_above, .Lfunc_end4-count_above
                                        # -- End function
	.globl	transform                       # -- Begin function transform
	.p2align	4
	.type	transform,@function
transform:                              # @transform
# %bb.0:
	push	rbp
	push	rbx
	xor	eax, eax
	.p2align	4
.LBB5_1:                                # =>This Inner Loop Header: Depth=1
	mov	ecx, dword ptr [rsi + 4*rax]
	mov	r8d, ecx
	neg	r8d
	cmovs	r8d, ecx
	mov	r9d, ecx
	sar	r9d
	mov	r10d, ecx
	shr	r10d, 29
	mov	r11d, ecx
	and	r11d, 15
	imul	r11d, edx
	mov	ebx, ecx
	or	ebx, 3
	mov	ebp, ecx
	xor	ebp, edx
	add	ebp, r10d
	not	ecx
	add	ecx, r9d
	add	ecx, ebx
	sub	ecx, ebp
	lea	ecx, [rcx + 4*r8]
	add	ecx, r11d
	mov	dword ptr [rdi + 4*rax], ecx
	inc	rax
	cmp	rax, 40
	jne	.LBB5_1
# %bb.2:
	pop	rbx
	pop	rbp
	ret
.Lfunc_end5:
	.size	transform, .Lfunc_end5-transform
                                        # -- End function
	.globl	sum                             # -- Begin function sum
	.p2align	4
	.type	sum,@function
sum:                                    # @sum
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB6_1:                                # =>This Inner Loop Header: Depth=1
	add	eax, dword ptr [rdi + 4*rcx]
	inc	rcx
	cmp	rcx, 40
	jne	.LBB6_1
# %bb.2:
	ret
.Lfunc_end6:
	.size	sum, .Lfunc_end6-sum
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbp
	push	r15
	push	r14
	push	r12
	push	rbx
	sub	rsp, 496
	mov	dword ptr [rsp + 12], 13
	mov	eax, 7
	xor	ecx, ecx
	.p2align	4
.LBB7_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rsp + 12]
	imul	edx, ecx
	movsxd	rdx, edx
	imul	rsi, rdx, 680390859
	mov	rdi, rsi
	shr	rdi, 63
	sar	rsi, 36
	add	esi, edi
	imul	esi, esi, 101
	neg	esi
	add	edx, esi
	add	edx, -50
	mov	dword ptr [rsp + 4*rcx + 176], edx
	mov	dword ptr [rsp + 4*rcx + 16], eax
	inc	rcx
	dec	eax
	cmp	rcx, 40
	jne	.LBB7_1
# %bb.2:
	mov	edx, dword ptr [rsp + 12]
	lea	rbx, [rsp + 336]
	lea	r14, [rsp + 176]
	mov	rdi, rbx
	mov	rsi, r14
	call	transform
	lea	rsi, [rsp + 16]
	mov	rdi, r14
	call	dot
	mov	ebp, eax
	mov	rdi, r14
	call	largest
                                        # kill: def $eax killed $eax def $rax
	lea	r15d, [rax + 2*rax]
	add	r15d, ebp
	mov	rdi, r14
	call	smallest
                                        # kill: def $eax killed $eax def $rax
	lea	r12d, [rax + 4*rax]
	mov	rdi, r14
	call	largest_unsigned
	mov	ebp, eax
	add	ebp, r12d
	add	ebp, r15d
	mov	rdi, r14
	mov	esi, 10
	call	count_above
	imul	r14d, eax, 1000
	add	r14d, ebp
	mov	rdi, rbx
	call	sum
	add	eax, r14d
	cdqe
	imul	rcx, rax, 175916583
	mov	rdx, rcx
	shr	rdx, 63
	sar	rcx, 44
	add	ecx, edx
	imul	ecx, ecx, 100003
	sub	eax, ecx
                                        # kill: def $eax killed $eax killed $rax
	add	rsp, 496
	pop	rbx
	pop	r12
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end7:
	.size	main, .Lfunc_end7-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
