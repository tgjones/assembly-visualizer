	.intel_syntax noprefix
	.file	"min-max.c"
	.text
	.globl	clamp                           # -- Begin function clamp
	.p2align	4
	.type	clamp,@function
clamp:                                  # @clamp
# %bb.0:
	mov	eax, edx
	cmp	edi, edx
	cmovl	eax, edi
	cmp	edi, esi
	cmovl	eax, esi
	ret
.Lfunc_end0:
	.size	clamp, .Lfunc_end0-clamp
                                        # -- End function
	.globl	sign                            # -- Begin function sign
	.p2align	4
	.type	sign,@function
sign:                                   # @sign
# %bb.0:
	mov	ecx, edi
	sar	ecx, 31
	xor	eax, eax
	test	edi, edi
	setne	al
	or	eax, ecx
	ret
.Lfunc_end1:
	.size	sign, .Lfunc_end1-sign
                                        # -- End function
	.globl	iabs                            # -- Begin function iabs
	.p2align	4
	.type	iabs,@function
iabs:                                   # @iabs
# %bb.0:
	mov	eax, edi
	neg	eax
	cmovs	eax, edi
	ret
.Lfunc_end2:
	.size	iabs, .Lfunc_end2-iabs
                                        # -- End function
	.globl	labs64                          # -- Begin function labs64
	.p2align	4
	.type	labs64,@function
labs64:                                 # @labs64
# %bb.0:
	mov	rax, rdi
	neg	rax
	cmovs	rax, rdi
	ret
.Lfunc_end3:
	.size	labs64, .Lfunc_end3-labs64
                                        # -- End function
	.globl	umax                            # -- Begin function umax
	.p2align	4
	.type	umax,@function
umax:                                   # @umax
# %bb.0:
	mov	eax, esi
	cmp	edi, esi
	cmova	eax, edi
	ret
.Lfunc_end4:
	.size	umax, .Lfunc_end4-umax
                                        # -- End function
	.globl	pick                            # -- Begin function pick
	.p2align	4
	.type	pick,@function
pick:                                   # @pick
# %bb.0:
                                        # kill: def $edx killed $edx def $rdx
	mov	eax, edx
	neg	eax
	xor	r8d, r8d
	cmp	edi, esi
	mov	esi, ecx
	cmove	esi, edx
	lea	r9d, [rdx + 1]
	cmovge	r9d, ecx
	not	edx
	cmovl	edx, ecx
	cmove	eax, ecx
	setbe	r8b
	test	edi, edi
	mov	edi, -1
	cmovle	edi, ecx
	add	r9d, esi
	add	r9d, r8d
	add	eax, edx
	add	eax, edi
	add	eax, r9d
	ret
.Lfunc_end5:
	.size	pick, .Lfunc_end5-pick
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
	sub	rsp, 56
	mov	dword ptr [rsp + 20], 5
	mov	ecx, dword ptr [rsp + 20]
	mov	eax, ecx
	neg	eax
	mov	qword ptr [rsp + 24], rax       # 8-byte Spill
	lea	eax, [4*rcx]
	lea	edx, [rax + 4*rax]
	neg	edx
	mov	qword ptr [rsp + 32], rcx       # 8-byte Spill
	lea	eax, [rcx + 2*rcx]
	mov	dword ptr [rsp + 16], eax       # 4-byte Spill
	mov	r14d, -20
	mov	r15d, -40
	mov	rax, -23
	mov	r12, -20971520
	xor	r13d, r13d
	.p2align	4
.LBB6_1:                                # =>This Inner Loop Header: Depth=1
	mov	qword ptr [rsp + 48], rax       # 8-byte Spill
	mov	dword ptr [rsp + 12], edx       # 4-byte Spill
	mov	edi, dword ptr [rsp + 12]       # 4-byte Reload
	mov	esi, -30
	mov	edx, 40
	call	clamp
	movsxd	rbx, eax
	add	rbx, r13
	mov	r13, qword ptr [rsp + 32]       # 8-byte Reload
	lea	edi, [r14 + r13]
	call	sign
	imul	eax, eax, 100
	cdqe
	mov	qword ptr [rsp + 40], rax       # 8-byte Spill
	mov	rax, qword ptr [rsp + 24]       # 8-byte Reload
	lea	edi, [rax + r14]
	call	iabs
	mov	ebp, eax
	add	rbp, rbx
	mov	rdi, r12
	call	labs64
	mov	rbx, rax
	add	rbx, rbp
	add	rbx, qword ptr [rsp + 40]       # 8-byte Folded Reload
	mov	edi, r14d
	mov	esi, r13d
	call	umax
	mov	ebp, eax
	and	ebp, 4095
	mov	edi, r14d
	mov	esi, r13d
	mov	edx, r15d
	mov	ecx, 7
	call	pick
	mov	edx, dword ptr [rsp + 12]       # 4-byte Reload
	movsxd	r13, eax
	mov	rax, qword ptr [rsp + 48]       # 8-byte Reload
	add	r13, rbp
	add	r13, rbx
	add	r14d, 3
	add	edx, dword ptr [rsp + 16]       # 4-byte Folded Reload
	add	r15d, 6
	add	rax, 3
	add	r12, 3145728
	cmp	rax, 17
	jl	.LBB6_1
# %bb.2:
	movabs	rcx, -6357848544429138281
	mov	rax, r13
	imul	rcx
	add	rdx, r13
	mov	rax, rdx
	shr	rax, 63
	shr	rdx, 16
	add	edx, eax
	imul	eax, edx, 100003
	sub	r13d, eax
	mov	eax, r13d
	add	rsp, 56
	pop	rbx
	pop	r12
	pop	r13
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end6:
	.size	main, .Lfunc_end6-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
