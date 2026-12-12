	.intel_syntax noprefix
	.file	"recursion.c"
	.text
	.globl	fib                             # -- Begin function fib
	.p2align	4
	.type	fib,@function
fib:                                    # @fib
# %bb.0:
	push	r14
	push	rbx
	push	rax
	mov	r14d, edi
	xor	ebx, ebx
	cmp	edi, 2
	jge	.LBB0_2
# %bb.1:
	mov	ecx, r14d
	jmp	.LBB0_4
.LBB0_2:
	xor	ebx, ebx
	.p2align	4
.LBB0_3:                                # =>This Inner Loop Header: Depth=1
	lea	edi, [r14 - 1]
	call	fib
	lea	ecx, [r14 - 2]
	add	ebx, eax
	cmp	r14d, 3
	mov	r14d, ecx
	ja	.LBB0_3
.LBB0_4:
	add	ebx, ecx
	mov	eax, ebx
	add	rsp, 8
	pop	rbx
	pop	r14
	ret
.Lfunc_end0:
	.size	fib, .Lfunc_end0-fib
                                        # -- End function
	.globl	gcd                             # -- Begin function gcd
	.p2align	4
	.type	gcd,@function
gcd:                                    # @gcd
# %bb.0:
	mov	eax, edi
	test	esi, esi
	je	.LBB1_4
# %bb.1:
	mov	edx, esi
	.p2align	4
.LBB1_2:                                # =>This Inner Loop Header: Depth=1
	mov	ecx, edx
	xor	edx, edx
	div	ecx
	mov	eax, ecx
	test	edx, edx
	jne	.LBB1_2
# %bb.3:
	mov	eax, ecx
.LBB1_4:
	ret
.Lfunc_end1:
	.size	gcd, .Lfunc_end1-gcd
                                        # -- End function
	.globl	collatz                         # -- Begin function collatz
	.p2align	4
	.type	collatz,@function
collatz:                                # @collatz
# %bb.0:
	xor	eax, eax
	cmp	rdi, 1
	je	.LBB2_3
# %bb.1:
	xor	eax, eax
	mov	rcx, rdi
	.p2align	4
.LBB2_2:                                # =>This Inner Loop Header: Depth=1
	lea	rdx, [rdi + 2*rdi]
	inc	rdx
	sar	rcx
	test	dil, 1
	cmovne	rcx, rdx
	inc	eax
	mov	rdi, rcx
	cmp	rcx, 1
	jne	.LBB2_2
.LBB2_3:
	ret
.Lfunc_end2:
	.size	collatz, .Lfunc_end2-collatz
                                        # -- End function
	.globl	apply                           # -- Begin function apply
	.p2align	4
	.type	apply,@function
apply:                                  # @apply
# %bb.0:
	push	rax
	mov	rax, rdi
	mov	edi, esi
	call	rax
	inc	eax
	pop	rcx
	ret
.Lfunc_end3:
	.size	apply, .Lfunc_end3-apply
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
	mov	dword ptr [rsp + 4], 12
	movsxd	rbx, dword ptr [rsp + 4]
	mov	edi, ebx
	call	fib
	lea	r14, [rip + fib]
	imul	r15d, eax, 1000
	imul	edi, ebx, 91
	imul	esi, ebx, 35
	call	gcd
                                        # kill: def $eax killed $eax def $rax
	lea	eax, [rax + 4*rax]
	lea	ebp, [r15 + 2*rax]
	lea	rdi, [rbx + 8*rbx]
	call	collatz
	mov	ebx, eax
	mov	rdi, r14
	mov	esi, 7
	call	apply
	add	eax, ebx
	add	eax, ebp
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
