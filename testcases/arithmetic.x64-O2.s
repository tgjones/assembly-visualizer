	.intel_syntax noprefix
	.file	"arithmetic.c"
	.text
	.globl	mix32                           # -- Begin function mix32
	.p2align	4
	.type	mix32,@function
mix32:                                  # @mix32
# %bb.0:
                                        # kill: def $edi killed $edi def $rdi
	mov	eax, edi
	cdq
	idiv	esi
	lea	ecx, [rdi + rdi]
	lea	ecx, [rcx + 4*rcx]
	add	edi, -7
	imul	edi, esi
	sub	ecx, esi
	add	ecx, edi
	add	eax, ecx
	sub	eax, edx
	ret
.Lfunc_end0:
	.size	mix32, .Lfunc_end0-mix32
                                        # -- End function
	.globl	mixu32                          # -- Begin function mixu32
	.p2align	4
	.type	mixu32,@function
mixu32:                                 # @mixu32
# %bb.0:
	mov	eax, edi
	xor	edx, edx
	div	esi
	mov	ecx, 1
	sub	ecx, esi
	imul	ecx, edi
	add	ecx, edx
	add	eax, ecx
	ret
.Lfunc_end1:
	.size	mixu32, .Lfunc_end1-mixu32
                                        # -- End function
	.globl	mix64                           # -- Begin function mix64
	.p2align	4
	.type	mix64,@function
mix64:                                  # @mix64
# %bb.0:
	mov	r8, rdx
	mov	rax, rdi
	mov	rcx, rsi
	imul	rcx, rdi
	add	rcx, rdx
	mov	rdx, rdi
	or	rdx, rsi
	shr	rdx, 32
	je	.LBB2_1
# %bb.2:
	cqo
	idiv	rsi
	jmp	.LBB2_3
.LBB2_1:
                                        # kill: def $eax killed $eax killed $rax
	xor	edx, edx
	div	esi
                                        # kill: def $eax killed $eax def $rax
.LBB2_3:
	sub	rcx, rax
	mov	rax, r8
	or	rax, rsi
	shr	rax, 32
	je	.LBB2_4
# %bb.5:
	mov	rax, r8
	cqo
	idiv	rsi
	jmp	.LBB2_6
.LBB2_4:
	mov	eax, r8d
	xor	edx, edx
	div	esi
                                        # kill: def $edx killed $edx def $rdx
.LBB2_6:
	add	rcx, rdx
	mov	rax, rcx
	ret
.Lfunc_end2:
	.size	mix64, .Lfunc_end2-mix64
                                        # -- End function
	.globl	mixu64                          # -- Begin function mixu64
	.p2align	4
	.type	mixu64,@function
mixu64:                                 # @mixu64
# %bb.0:
	mov	rax, rdi
	mov	rcx, rdi
	or	rcx, rsi
	shr	rcx, 32
	je	.LBB3_1
# %bb.2:
	xor	edx, edx
	div	rsi
	jmp	.LBB3_3
.LBB3_1:
                                        # kill: def $eax killed $eax killed $rax
	xor	edx, edx
	div	esi
                                        # kill: def $edx killed $edx def $rdx
                                        # kill: def $eax killed $eax def $rax
.LBB3_3:
	lea	rax, [rax + 2*rax]
	add	rax, rdx
	ret
.Lfunc_end3:
	.size	mixu64, .Lfunc_end3-mixu64
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbp
	push	r15
	push	r14
	push	rbx
	push	rax
	mov	dword ptr [rsp + 4], 17
	movsxd	r15, dword ptr [rsp + 4]
	lea	edi, [r15 + 8*r15]
	mov	esi, 7
	call	mix32
	mov	ebx, eax
	mov	edi, r15d
	neg	edi
	mov	esi, 3
	call	mix32
	mov	ebp, eax
	add	ebp, ebx
	lea	edi, [r15 + 1000]
	mov	esi, 13
	call	mixu32
	mov	ebx, eax
	mov	rdi, r15
	shl	rdi, 33
	mov	edx, 100
	mov	rsi, -5
	call	mix64
	mov	r14, rax
	add	r14d, ebx
	add	r14d, ebp
	imul	rdi, r15, 1000000007
	mov	esi, 97
	call	mixu64
	add	eax, r14d
	movzx	eax, ax
	add	rsp, 8
	pop	rbx
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
