	.intel_syntax noprefix
	.file	"vector-int64.c"
	.text
	.globl	widening_sum                    # -- Begin function widening_sum
	.p2align	4
	.type	widening_sum,@function
widening_sum:                           # @widening_sum
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB0_1:                                # =>This Inner Loop Header: Depth=1
	movsxd	rdx, dword ptr [rdi + 4*rcx]
	add	rax, rdx
	inc	rcx
	cmp	rcx, 32
	jne	.LBB0_1
# %bb.2:
	ret
.Lfunc_end0:
	.size	widening_sum, .Lfunc_end0-widening_sum
                                        # -- End function
	.globl	widening_sum_unsigned           # -- Begin function widening_sum_unsigned
	.p2align	4
	.type	widening_sum_unsigned,@function
widening_sum_unsigned:                  # @widening_sum_unsigned
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB1_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rdi + 4*rcx]
	add	rax, rdx
	inc	rcx
	cmp	rcx, 32
	jne	.LBB1_1
# %bb.2:
	ret
.Lfunc_end1:
	.size	widening_sum_unsigned, .Lfunc_end1-widening_sum_unsigned
                                        # -- End function
	.globl	widening_dot                    # -- Begin function widening_dot
	.p2align	4
	.type	widening_dot,@function
widening_dot:                           # @widening_dot
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB2_1:                                # =>This Inner Loop Header: Depth=1
	movsxd	rdx, dword ptr [rdi + 4*rcx]
	movsxd	r8, dword ptr [rsi + 4*rcx]
	imul	r8, rdx
	add	rax, r8
	inc	rcx
	cmp	rcx, 32
	jne	.LBB2_1
# %bb.2:
	ret
.Lfunc_end2:
	.size	widening_dot, .Lfunc_end2-widening_dot
                                        # -- End function
	.globl	combine                         # -- Begin function combine
	.p2align	4
	.type	combine,@function
combine:                                # @combine
# %bb.0:
	xor	eax, eax
	.p2align	4
.LBB3_1:                                # =>This Inner Loop Header: Depth=1
	mov	rcx, qword ptr [rsi + 8*rax]
	mov	r8, qword ptr [rdx + 8*rax]
	lea	r9, [r8 + rcx]
	shl	rcx, 5
	xor	rcx, r9
	shr	r8, 3
	sub	rcx, r8
	mov	qword ptr [rdi + 8*rax], rcx
	inc	rax
	cmp	rax, 32
	jne	.LBB3_1
# %bb.2:
	ret
.Lfunc_end3:
	.size	combine, .Lfunc_end3-combine
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	r15
	push	r14
	push	rbx
	sub	rsp, 1040
	movabs	rax, 4294967297
	mov	dword ptr [rsp + 12], 123456
	mov	ecx, 1000
	mov	edx, -16000
	xor	esi, esi
	movabs	rdi, 1099511627776
	mov	r8, rax
	xor	r9d, r9d
	.p2align	4
.LBB4_1:                                # =>This Inner Loop Header: Depth=1
	mov	r10d, dword ptr [rsp + 12]
	imul	r10d, edx
	mov	dword ptr [rsp + r9 + 144], r10d
	mov	dword ptr [rsp + r9 + 16], ecx
	movsxd	r10, dword ptr [rsp + 12]
	imul	r10, r8
	mov	qword ptr [rsp + 2*r9 + 784], r10
	mov	qword ptr [rsp + 2*r9 + 528], rsi
	add	ecx, -77
	add	edx, 1000
	add	r9, 4
	add	rsi, rdi
	add	r8, rax
	cmp	r9, 128
	jne	.LBB4_1
# %bb.2:
	lea	rdi, [rsp + 272]
	lea	rsi, [rsp + 784]
	lea	rdx, [rsp + 528]
	call	combine
	lea	rbx, [rsp + 144]
	mov	rdi, rbx
	call	widening_sum
	mov	r14, rax
	mov	rdi, rbx
	call	widening_sum_unsigned
	mov	r15, rax
	add	r15, r14
	lea	rsi, [rsp + 16]
	mov	rdi, rbx
	call	widening_dot
	mov	rcx, rax
	add	rcx, r15
	xor	esi, esi
	movabs	rdi, 2361183241434822607
	.p2align	4
.LBB4_3:                                # =>This Inner Loop Header: Depth=1
	mov	r8, qword ptr [rsp + 8*rsi + 272]
	mov	rax, r8
	shr	rax, 3
	mul	rdi
	shr	rdx, 4
	imul	rax, rdx, 1000
	sub	r8, rax
	add	rcx, r8
	inc	rsi
	cmp	rsi, 32
	jne	.LBB4_3
# %bb.4:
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
	add	rsp, 1040
	pop	rbx
	pop	r14
	pop	r15
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
