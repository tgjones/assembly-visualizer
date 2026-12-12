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
	movabs	r15, 8589934592
	or	r15, rax
	mov	ebx, dword ptr [rsp + 12]
	shl	rbx, 32
	or	rbx, 30
	mov	esi, dword ptr [rsp + 12]
	lea	r14, [rsp + 16]
	mov	rdi, r14
	call	init
	mov	rdi, r14
	call	update
	movzx	eax, byte ptr [rsp + 16]
	movzx	ebp, word ptr [rsp + 18]
	add	rbp, rax
	add	rbp, qword ptr [rsp + 24]
	movabs	rsi, 17179869187
	movabs	rdx, 85899345930
	mov	rdi, r15
	mov	rcx, rbx
	call	add
	mov	r15, rax
	mov	r12, rdx
	lea	r13, [rsp + 32]
	mov	esi, dword ptr [rsp + 12]
	inc	esi
	mov	rdi, r13
	call	init
	mov	rdi, r13
	call	update
	movzx	eax, byte ptr [rsp + 32]
	movzx	r14d, word ptr [rsp + 34]
	add	r14, rax
	add	r14, rbp
	add	r14, qword ptr [rsp + 40]
	mov	rdi, r15
	mov	rsi, r12
	movabs	rdx, 85899345930
	mov	rcx, rbx
	call	add
	mov	r15, rax
	mov	r12, rdx
	lea	r13, [rsp + 48]
	mov	esi, dword ptr [rsp + 12]
	add	esi, 2
	mov	rdi, r13
	call	init
	mov	rdi, r13
	call	update
	movzx	eax, byte ptr [rsp + 48]
	movzx	ebp, word ptr [rsp + 50]
	add	rbp, rax
	add	rbp, r14
	add	rbp, qword ptr [rsp + 56]
	mov	rdi, r15
	mov	rsi, r12
	movabs	rdx, 85899345930
	mov	rcx, rbx
	call	add
	mov	r15, rax
	mov	r12, rdx
	lea	r13, [rsp + 64]
	mov	esi, dword ptr [rsp + 12]
	add	esi, 3
	mov	rdi, r13
	call	init
	mov	rdi, r13
	call	update
	movzx	eax, byte ptr [rsp + 64]
	movzx	r14d, word ptr [rsp + 66]
	add	r14, rax
	add	r14, rbp
	add	r14, qword ptr [rsp + 72]
	mov	rdi, r15
	mov	rsi, r12
	movabs	rbp, 85899345930
	mov	rdx, rbp
	mov	rcx, rbx
	call	add
	mov	r15, rax
	mov	r12, rdx
	lea	r13, [rsp + 80]
	mov	esi, dword ptr [rsp + 12]
	add	esi, 4
	mov	rdi, r13
	call	init
	mov	rdi, r13
	call	update
	movzx	eax, byte ptr [rsp + 80]
	movzx	r13d, word ptr [rsp + 82]
	add	r13, rax
	add	r13, r14
	add	r13, qword ptr [rsp + 88]
	mov	rdi, r15
	mov	rsi, r12
	mov	rdx, rbp
	mov	rcx, rbx
	call	add
	mov	rcx, rax
	shr	rax, 32
	lea	eax, [rax + 2*rax]
	lea	esi, [rdx + 4*rdx]
	add	ecx, esi
	add	ecx, eax
	shl	rcx, 32
	add	rcx, rdx
	sar	rcx, 32
	add	rcx, r13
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
