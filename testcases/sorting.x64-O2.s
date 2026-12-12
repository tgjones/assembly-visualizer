	.intel_syntax noprefix
	.file	"sorting.c"
	.text
	.globl	sort                            # -- Begin function sort
	.p2align	4
	.type	sort,@function
sort:                                   # @sort
# %bb.0:
	cmp	esi, 2
	jl	.LBB0_7
# %bb.1:
	mov	eax, esi
	mov	ecx, 1
	jmp	.LBB0_2
	.p2align	4
.LBB0_5:                                #   in Loop: Header=BB0_2 Depth=1
	xor	esi, esi
.LBB0_6:                                #   in Loop: Header=BB0_2 Depth=1
	movsxd	rsi, esi
	mov	dword ptr [rdi + 4*rsi], edx
	inc	rcx
	cmp	rcx, rax
	je	.LBB0_7
.LBB0_2:                                # =>This Loop Header: Depth=1
                                        #     Child Loop BB0_3 Depth 2
	mov	edx, dword ptr [rdi + 4*rcx]
	mov	rsi, rcx
	.p2align	4
.LBB0_3:                                #   Parent Loop BB0_2 Depth=1
                                        # =>  This Inner Loop Header: Depth=2
	mov	r8d, dword ptr [rdi + 4*rsi - 4]
	cmp	r8d, edx
	jle	.LBB0_6
# %bb.4:                                #   in Loop: Header=BB0_3 Depth=2
	mov	dword ptr [rdi + 4*rsi], r8d
	dec	rsi
	lea	r8, [rsi + 1]
	cmp	r8, 1
	jg	.LBB0_3
	jmp	.LBB0_5
.LBB0_7:
	ret
.Lfunc_end0:
	.size	sort, .Lfunc_end0-sort
                                        # -- End function
	.globl	find                            # -- Begin function find
	.p2align	4
	.type	find,@function
find:                                   # @find
# %bb.0:
                                        # kill: def $esi killed $esi def $rsi
	mov	eax, -1
	test	esi, esi
	jle	.LBB1_8
# %bb.1:
	dec	esi
	xor	ecx, ecx
	jmp	.LBB1_2
	.p2align	4
.LBB1_6:                                #   in Loop: Header=BB1_2 Depth=1
	dec	r8d
	mov	esi, r8d
	cmp	ecx, esi
	jg	.LBB1_8
.LBB1_2:                                # =>This Inner Loop Header: Depth=1
	lea	r8d, [rsi + rcx]
	shr	r8d
	mov	r9d, dword ptr [rdi + 4*r8]
	cmp	r9d, edx
	je	.LBB1_3
# %bb.4:                                #   in Loop: Header=BB1_2 Depth=1
	jge	.LBB1_6
# %bb.5:                                #   in Loop: Header=BB1_2 Depth=1
	inc	r8d
	mov	ecx, r8d
	cmp	ecx, esi
	jle	.LBB1_2
.LBB1_8:
	ret
.LBB1_3:
	mov	eax, r8d
	ret
.Lfunc_end1:
	.size	find, .Lfunc_end1-find
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	r14
	push	rbx
	sub	rsp, 88
	mov	dword ptr [rsp + 12], 7
	xor	eax, eax
	mov	ecx, dword ptr [rsp + 12]
	.p2align	4
.LBB2_1:                                # =>This Inner Loop Header: Depth=1
	imul	ecx, ecx, 1103515245
	add	ecx, 12345
	mov	edx, ecx
	shr	edx, 16
	mov	esi, ecx
	shr	esi, 18
	imul	esi, esi, 5243
	shr	esi, 17
	imul	esi, esi, 100
	sub	edx, esi
	movzx	edx, dx
	add	edx, -50
	mov	dword ptr [rsp + 4*rax + 16], edx
	inc	rax
	cmp	rax, 16
	jne	.LBB2_1
# %bb.2:
	mov	ebx, dword ptr [rsp + 36]
	lea	r14, [rsp + 16]
	mov	rdi, r14
	mov	esi, 16
	call	sort
	mov	rdi, r14
	mov	esi, 16
	mov	edx, ebx
	call	find
	imul	ebx, eax, 1000
	mov	rdi, r14
	mov	esi, 16
	mov	edx, 1000
	call	find
	add	eax, ebx
	xor	ecx, ecx
	.p2align	4
.LBB2_3:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rsp + 4*rcx + 16]
	imul	edx, ecx
	add	eax, edx
	inc	rcx
	cmp	rcx, 16
	jne	.LBB2_3
# %bb.4:
	add	rsp, 88
	pop	rbx
	pop	r14
	ret
.Lfunc_end2:
	.size	main, .Lfunc_end2-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
