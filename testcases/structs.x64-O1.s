	.intel_syntax noprefix
	.file	"structs.c"
	.text
	.globl	init                            # -- Begin function init
	.p2align	4
	.type	init,@function
init:                                   # @init
# %bb.0:
	movsxd	rax, esi
	imul	rcx, rax, 1431655766
	mov	rdx, rcx
	shr	rdx, 63
	shr	rcx, 32
	add	ecx, edx
	lea	ecx, [rcx + 2*rcx]
	lea	edx, [rax + 8*rax]
	lea	edx, [rax + 4*rdx]
	imul	esi, eax, 1000
	imul	r8d, eax, -30
                                        # kill: def $eax killed $eax killed $rax
	sub	eax, ecx
	mov	byte ptr [rdi], al
	mov	byte ptr [rdi + 1], dl
	mov	word ptr [rdi + 2], si
	add	r8d, 100
	mov	dword ptr [rdi + 4], r8d
	mov	qword ptr [rdi + 8], 0
	ret
.Lfunc_end0:
	.size	init, .Lfunc_end0-init
                                        # -- End function
	.globl	update                          # -- Begin function update
	.p2align	4
	.type	update,@function
update:                                 # @update
# %bb.0:
	movzx	eax, word ptr [rdi + 2]
	movsxd	rcx, dword ptr [rdi + 4]
	imul	rcx, rax
	movsx	rdx, byte ptr [rdi + 1]
	add	rdx, rcx
	mov	qword ptr [rdi + 8], rdx
	inc	eax
	mov	word ptr [rdi + 2], ax
	xor	byte ptr [rdi], 1
	ret
.Lfunc_end1:
	.size	update, .Lfunc_end1-update
                                        # -- End function
	.globl	add                             # -- Begin function add
	.p2align	4
	.type	add,@function
add:                                    # @add
# %bb.0:
	movabs	r8, -4294967296
	lea	eax, [rdi + rdx]
	and	rdi, r8
	mov	r9, rsi
	and	r9, r8
	sub	esi, ecx
	shr	rcx, 32
	imul	rcx, r9
	add	rdi, rdx
	and	rdi, r8
	or	rax, rdi
	or	rcx, rsi
	mov	rdx, rcx
	ret
.Lfunc_end2:
	.size	add, .Lfunc_end2-add
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbp
	push	r15
	push	r14
	push	r13
	push	r12
	push	rbx
	sub	rsp, 104
	mov	dword ptr [rsp + 12], 2
	mov	eax, dword ptr [rsp + 12]
	movabs	rbx, 8589934592
	or	rbx, rax
	mov	r15d, dword ptr [rsp + 12]
	shl	r15, 32
	or	r15, 30
	movabs	r14, 17179869187
	lea	r12, [rsp + 16]
	xor	r13d, r13d
	xor	ebp, ebp
	.p2align	4
.LBB3_1:                                # =>This Inner Loop Header: Depth=1
	mov	esi, dword ptr [rsp + 12]
	add	esi, r13d
	mov	rdi, r12
                                        # kill: def $esi killed $esi killed $rsi
	call	init
	mov	rdi, r12
	call	update
	movzx	eax, byte ptr [r12]
	add	rax, rbp
	movzx	ebp, word ptr [r12 + 2]
	add	rbp, rax
	add	rbp, qword ptr [r12 + 8]
	mov	rdi, rbx
	mov	rsi, r14
	movabs	rdx, 85899345930
	mov	rcx, r15
	call	add
	mov	rbx, rax
	mov	r14, rdx
	inc	r13
	add	r12, 16
	cmp	r13, 5
	jne	.LBB3_1
# %bb.2:
	mov	rax, rbx
	shr	rax, 32
	lea	eax, [rax + 2*rax]
	lea	ecx, [r14 + 4*r14]
	add	ecx, ebx
	add	ecx, eax
	shl	rcx, 32
	add	rcx, r14
	sar	rcx, 32
	add	rcx, rbp
	movabs	rdx, -6357848544429138281
	mov	rax, rcx
	imul	rdx
	add	rdx, rcx
	mov	rax, rdx
	shr	rax, 63
	shr	rdx, 16
	add	edx, eax
	imul	eax, edx, 100003
	sub	ecx, eax
	mov	eax, ecx
	add	rsp, 104
	pop	rbx
	pop	r12
	pop	r13
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end3:
	.size	main, .Lfunc_end3-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
