	.intel_syntax noprefix
	.file	"int64.c"
	.text
	.globl	xorshift                        # -- Begin function xorshift
	.p2align	4
	.type	xorshift,@function
xorshift:                               # @xorshift
# %bb.0:
	mov	rax, qword ptr [rdi]
	mov	rcx, rax
	shl	rcx, 13
	xor	rcx, rax
	mov	rax, rcx
	shr	rax, 7
	xor	rax, rcx
	mov	rcx, rax
	shl	rcx, 17
	xor	rcx, rax
	mov	qword ptr [rdi], rcx
	movabs	rax, 2685821657736338717
	imul	rax, rcx
	ret
.Lfunc_end0:
	.size	xorshift, .Lfunc_end0-xorshift
                                        # -- End function
	.globl	mul_high                        # -- Begin function mul_high
	.p2align	4
	.type	mul_high,@function
mul_high:                               # @mul_high
# %bb.0:
	mov	rax, rsi
	mul	rdi
	mov	rax, rdx
	ret
.Lfunc_end1:
	.size	mul_high, .Lfunc_end1-mul_high
                                        # -- End function
	.globl	mul_high_signed                 # -- Begin function mul_high_signed
	.p2align	4
	.type	mul_high_signed,@function
mul_high_signed:                        # @mul_high_signed
# %bb.0:
	mov	rax, rsi
	imul	rdi
	mov	rax, rdx
	ret
.Lfunc_end2:
	.size	mul_high_signed, .Lfunc_end2-mul_high_signed
                                        # -- End function
	.globl	add128                          # -- Begin function add128
	.p2align	4
	.type	add128,@function
add128:                                 # @add128
# %bb.0:
	mov	rax, rcx
	shld	rax, rdx, 61
	mov	r8, rcx
	shr	r8, 3
	mov	r9, rdi
	sub	r9, rax
	mov	rax, rsi
	sbb	rax, r8
	add	rdx, rdi
	adc	ecx, esi
	xor	r9, rdx
	xor	eax, ecx
	shld	rax, r9, 32
	ret
.Lfunc_end3:
	.size	add128, .Lfunc_end3-add128
                                        # -- End function
	.globl	widen                           # -- Begin function widen
	.p2align	4
	.type	widen,@function
widen:                                  # @widen
# %bb.0:
	movsxd	rdi, edi
	movsxd	rsi, esi
	mov	edx, edx
	mov	eax, ecx
	imul	rax, rdx
	inc	rsi
	imul	rsi, rdi
	add	rax, rdx
	add	rax, rsi
	ret
.Lfunc_end4:
	.size	widen, .Lfunc_end4-widen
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
	sub	rsp, 24
	movabs	rax, 88172645463325252
	mov	qword ptr [rsp + 16], rax
	mov	rax, qword ptr [rsp + 16]
	mov	qword ptr [rsp + 8], rax
	mov	ebx, 6
	xor	r14d, r14d
	.p2align	4
.LBB5_1:                                # =>This Inner Loop Header: Depth=1
	lea	rdi, [rsp + 8]
	call	xorshift
	mov	r15, rax
	mov	r12, qword ptr [rsp + 8]
	mov	rdi, rax
	mov	rsi, r12
	call	mul_high
	mov	r13, rax
	add	r13, r14
	mov	rsi, r12
	neg	rsi
	mov	rdi, r15
	call	mul_high_signed
	mov	rbp, rax
	xor	rbp, r13
	mov	rcx, r15
	shr	rcx
	mov	rdi, r15
	mov	rsi, r12
	mov	rdx, rbp
	call	add128
	mov	r13, rax
	mov	rdx, r15
	shr	rdx, 32
	mov	rcx, r12
	shr	rcx, 32
	mov	edi, r15d
	mov	esi, r12d
                                        # kill: def $edx killed $edx killed $rdx
                                        # kill: def $ecx killed $ecx killed $rcx
	call	widen
	mov	r14, rax
	add	r14, rbp
	add	r14, r13
	dec	ebx
	jne	.LBB5_1
# %bb.2:
	movabs	rcx, -6357848544429138281
	mov	rax, r14
	mul	rcx
	shr	rdx, 16
	imul	eax, edx, 100003
	sub	r14d, eax
	mov	eax, r14d
	add	rsp, 24
	pop	rbx
	pop	r12
	pop	r13
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end5:
	.size	main, .Lfunc_end5-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
