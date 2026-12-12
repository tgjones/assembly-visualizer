	.intel_syntax noprefix
	.file	"vector-int64.c"
	.text
	.globl	widening_sum                    # -- Begin function widening_sum
	.p2align	4
	.type	widening_sum,@function
widening_sum:                           # @widening_sum
# %bb.0:
	movdqu	xmm1, xmmword ptr [rdi + 96]
	movdqu	xmm4, xmmword ptr [rdi + 64]
	movdqu	xmm6, xmmword ptr [rdi + 112]
	movdqu	xmm2, xmmword ptr [rdi]
	movdqu	xmm7, xmmword ptr [rdi + 16]
	movdqu	xmm0, xmmword ptr [rdi + 32]
	movdqu	xmm3, xmmword ptr [rdi + 48]
	movdqu	xmm8, xmmword ptr [rdi + 80]
	pshufd	xmm9, xmm8, 238                 # xmm9 = xmm8[2,3,2,3]
	pxor	xmm5, xmm5
	pxor	xmm10, xmm10
	pcmpgtd	xmm10, xmm9
	punpckldq	xmm9, xmm10             # xmm9 = xmm9[0],xmm10[0],xmm9[1],xmm10[1]
	pshufd	xmm11, xmm7, 238                # xmm11 = xmm7[2,3,2,3]
	pxor	xmm10, xmm10
	pcmpgtd	xmm10, xmm11
	punpckldq	xmm11, xmm10            # xmm11 = xmm11[0],xmm10[0],xmm11[1],xmm10[1]
	paddq	xmm11, xmm9
	pshufd	xmm9, xmm6, 238                 # xmm9 = xmm6[2,3,2,3]
	pxor	xmm10, xmm10
	pcmpgtd	xmm10, xmm9
	punpckldq	xmm9, xmm10             # xmm9 = xmm9[0],xmm10[0],xmm9[1],xmm10[1]
	pshufd	xmm10, xmm3, 238                # xmm10 = xmm3[2,3,2,3]
	pxor	xmm12, xmm12
	pcmpgtd	xmm12, xmm10
	punpckldq	xmm10, xmm12            # xmm10 = xmm10[0],xmm12[0],xmm10[1],xmm12[1]
	paddq	xmm10, xmm9
	paddq	xmm10, xmm11
	pshufd	xmm9, xmm4, 238                 # xmm9 = xmm4[2,3,2,3]
	pxor	xmm11, xmm11
	pcmpgtd	xmm11, xmm9
	punpckldq	xmm9, xmm11             # xmm9 = xmm9[0],xmm11[0],xmm9[1],xmm11[1]
	pshufd	xmm11, xmm2, 238                # xmm11 = xmm2[2,3,2,3]
	pxor	xmm12, xmm12
	pcmpgtd	xmm12, xmm11
	punpckldq	xmm11, xmm12            # xmm11 = xmm11[0],xmm12[0],xmm11[1],xmm12[1]
	paddq	xmm11, xmm9
	pshufd	xmm12, xmm1, 238                # xmm12 = xmm1[2,3,2,3]
	pxor	xmm9, xmm9
	pcmpgtd	xmm9, xmm12
	punpckldq	xmm12, xmm9             # xmm12 = xmm12[0],xmm9[0],xmm12[1],xmm9[1]
	pshufd	xmm9, xmm0, 238                 # xmm9 = xmm0[2,3,2,3]
	pxor	xmm13, xmm13
	pcmpgtd	xmm13, xmm9
	punpckldq	xmm9, xmm13             # xmm9 = xmm9[0],xmm13[0],xmm9[1],xmm13[1]
	paddq	xmm9, xmm12
	paddq	xmm9, xmm11
	paddq	xmm9, xmm10
	pxor	xmm10, xmm10
	pcmpgtd	xmm10, xmm8
	punpckldq	xmm8, xmm10             # xmm8 = xmm8[0],xmm10[0],xmm8[1],xmm10[1]
	pxor	xmm10, xmm10
	pcmpgtd	xmm10, xmm7
	punpckldq	xmm7, xmm10             # xmm7 = xmm7[0],xmm10[0],xmm7[1],xmm10[1]
	paddq	xmm7, xmm8
	pxor	xmm8, xmm8
	pcmpgtd	xmm8, xmm6
	punpckldq	xmm6, xmm8              # xmm6 = xmm6[0],xmm8[0],xmm6[1],xmm8[1]
	pxor	xmm8, xmm8
	pcmpgtd	xmm8, xmm3
	punpckldq	xmm3, xmm8              # xmm3 = xmm3[0],xmm8[0],xmm3[1],xmm8[1]
	paddq	xmm3, xmm6
	paddq	xmm3, xmm7
	pxor	xmm6, xmm6
	pcmpgtd	xmm6, xmm4
	punpckldq	xmm4, xmm6              # xmm4 = xmm4[0],xmm6[0],xmm4[1],xmm6[1]
	pxor	xmm6, xmm6
	pcmpgtd	xmm6, xmm2
	punpckldq	xmm2, xmm6              # xmm2 = xmm2[0],xmm6[0],xmm2[1],xmm6[1]
	paddq	xmm2, xmm4
	pxor	xmm4, xmm4
	pcmpgtd	xmm4, xmm1
	punpckldq	xmm1, xmm4              # xmm1 = xmm1[0],xmm4[0],xmm1[1],xmm4[1]
	pcmpgtd	xmm5, xmm0
	punpckldq	xmm0, xmm5              # xmm0 = xmm0[0],xmm5[0],xmm0[1],xmm5[1]
	paddq	xmm0, xmm1
	paddq	xmm0, xmm2
	paddq	xmm0, xmm3
	paddq	xmm0, xmm9
	pshufd	xmm1, xmm0, 238                 # xmm1 = xmm0[2,3,2,3]
	paddq	xmm1, xmm0
	movq	rax, xmm1
	ret
.Lfunc_end0:
	.size	widening_sum, .Lfunc_end0-widening_sum
                                        # -- End function
	.globl	widening_sum_unsigned           # -- Begin function widening_sum_unsigned
	.p2align	4
	.type	widening_sum_unsigned,@function
widening_sum_unsigned:                  # @widening_sum_unsigned
# %bb.0:
	movdqu	xmm1, xmmword ptr [rdi + 96]
	movdqu	xmm4, xmmword ptr [rdi + 64]
	movdqu	xmm6, xmmword ptr [rdi + 112]
	movdqu	xmm2, xmmword ptr [rdi]
	movdqu	xmm7, xmmword ptr [rdi + 16]
	movdqu	xmm0, xmmword ptr [rdi + 32]
	movdqu	xmm3, xmmword ptr [rdi + 48]
	movdqu	xmm9, xmmword ptr [rdi + 80]
	pxor	xmm5, xmm5
	movdqa	xmm8, xmm9
	punpckldq	xmm8, xmm5              # xmm8 = xmm8[0],xmm5[0],xmm8[1],xmm5[1]
	movdqa	xmm10, xmm7
	punpckldq	xmm10, xmm5             # xmm10 = xmm10[0],xmm5[0],xmm10[1],xmm5[1]
	paddq	xmm10, xmm8
	movdqa	xmm8, xmm6
	punpckldq	xmm8, xmm5              # xmm8 = xmm8[0],xmm5[0],xmm8[1],xmm5[1]
	movdqa	xmm11, xmm3
	punpckldq	xmm11, xmm5             # xmm11 = xmm11[0],xmm5[0],xmm11[1],xmm5[1]
	paddq	xmm11, xmm8
	paddq	xmm11, xmm10
	movdqa	xmm8, xmm4
	punpckldq	xmm8, xmm5              # xmm8 = xmm8[0],xmm5[0],xmm8[1],xmm5[1]
	movdqa	xmm10, xmm2
	punpckldq	xmm10, xmm5             # xmm10 = xmm10[0],xmm5[0],xmm10[1],xmm5[1]
	paddq	xmm10, xmm8
	movdqa	xmm12, xmm1
	punpckldq	xmm12, xmm5             # xmm12 = xmm12[0],xmm5[0],xmm12[1],xmm5[1]
	movdqa	xmm8, xmm0
	punpckldq	xmm8, xmm5              # xmm8 = xmm8[0],xmm5[0],xmm8[1],xmm5[1]
	paddq	xmm8, xmm12
	paddq	xmm8, xmm10
	paddq	xmm8, xmm11
	punpckhdq	xmm9, xmm5              # xmm9 = xmm9[2],xmm5[2],xmm9[3],xmm5[3]
	punpckhdq	xmm7, xmm5              # xmm7 = xmm7[2],xmm5[2],xmm7[3],xmm5[3]
	paddq	xmm7, xmm9
	punpckhdq	xmm6, xmm5              # xmm6 = xmm6[2],xmm5[2],xmm6[3],xmm5[3]
	punpckhdq	xmm3, xmm5              # xmm3 = xmm3[2],xmm5[2],xmm3[3],xmm5[3]
	paddq	xmm3, xmm6
	paddq	xmm3, xmm7
	punpckhdq	xmm4, xmm5              # xmm4 = xmm4[2],xmm5[2],xmm4[3],xmm5[3]
	punpckhdq	xmm2, xmm5              # xmm2 = xmm2[2],xmm5[2],xmm2[3],xmm5[3]
	paddq	xmm2, xmm4
	punpckhdq	xmm1, xmm5              # xmm1 = xmm1[2],xmm5[2],xmm1[3],xmm5[3]
	punpckhdq	xmm0, xmm5              # xmm0 = xmm0[2],xmm5[2],xmm0[3],xmm5[3]
	paddq	xmm0, xmm1
	paddq	xmm0, xmm2
	paddq	xmm0, xmm3
	paddq	xmm0, xmm8
	pshufd	xmm1, xmm0, 238                 # xmm1 = xmm0[2,3,2,3]
	paddq	xmm1, xmm0
	movq	rax, xmm1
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
	add	r8, rax
	movsxd	rax, dword ptr [rdi + 4*rcx + 4]
	movsxd	rdx, dword ptr [rsi + 4*rcx + 4]
	imul	rdx, rax
	movsxd	rax, dword ptr [rdi + 4*rcx + 8]
	movsxd	r9, dword ptr [rsi + 4*rcx + 8]
	imul	r9, rax
	add	r9, rdx
	add	r9, r8
	movsxd	rdx, dword ptr [rdi + 4*rcx + 12]
	movsxd	rax, dword ptr [rsi + 4*rcx + 12]
	imul	rax, rdx
	add	rax, r9
	add	rcx, 4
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
	movdqu	xmm0, xmmword ptr [rsi]
	movdqu	xmm1, xmmword ptr [rsi + 16]
	movdqu	xmm2, xmmword ptr [rdx]
	movdqu	xmm3, xmmword ptr [rdx + 16]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi], xmm0
	movdqu	xmmword ptr [rdi + 16], xmm1
	movdqu	xmm0, xmmword ptr [rsi + 32]
	movdqu	xmm1, xmmword ptr [rsi + 48]
	movdqu	xmm2, xmmword ptr [rdx + 32]
	movdqu	xmm3, xmmword ptr [rdx + 48]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi + 32], xmm0
	movdqu	xmmword ptr [rdi + 48], xmm1
	movdqu	xmm0, xmmword ptr [rsi + 64]
	movdqu	xmm1, xmmword ptr [rsi + 80]
	movdqu	xmm2, xmmword ptr [rdx + 64]
	movdqu	xmm3, xmmword ptr [rdx + 80]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi + 64], xmm0
	movdqu	xmmword ptr [rdi + 80], xmm1
	movdqu	xmm0, xmmword ptr [rsi + 96]
	movdqu	xmm1, xmmword ptr [rsi + 112]
	movdqu	xmm2, xmmword ptr [rdx + 96]
	movdqu	xmm3, xmmword ptr [rdx + 112]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi + 96], xmm0
	movdqu	xmmword ptr [rdi + 112], xmm1
	movdqu	xmm0, xmmword ptr [rsi + 128]
	movdqu	xmm1, xmmword ptr [rsi + 144]
	movdqu	xmm2, xmmword ptr [rdx + 128]
	movdqu	xmm3, xmmword ptr [rdx + 144]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi + 128], xmm0
	movdqu	xmmword ptr [rdi + 144], xmm1
	movdqu	xmm0, xmmword ptr [rsi + 160]
	movdqu	xmm1, xmmword ptr [rsi + 176]
	movdqu	xmm2, xmmword ptr [rdx + 160]
	movdqu	xmm3, xmmword ptr [rdx + 176]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi + 160], xmm0
	movdqu	xmmword ptr [rdi + 176], xmm1
	movdqu	xmm0, xmmword ptr [rsi + 192]
	movdqu	xmm1, xmmword ptr [rsi + 208]
	movdqu	xmm2, xmmword ptr [rdx + 192]
	movdqu	xmm3, xmmword ptr [rdx + 208]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi + 192], xmm0
	movdqu	xmmword ptr [rdi + 208], xmm1
	movdqu	xmm0, xmmword ptr [rsi + 224]
	movdqu	xmm1, xmmword ptr [rsi + 240]
	movdqu	xmm2, xmmword ptr [rdx + 224]
	movdqu	xmm3, xmmword ptr [rdx + 240]
	movdqa	xmm4, xmm2
	paddq	xmm4, xmm0
	movdqa	xmm5, xmm3
	paddq	xmm5, xmm1
	psllq	xmm0, 5
	pxor	xmm0, xmm4
	psllq	xmm1, 5
	pxor	xmm1, xmm5
	psrlq	xmm2, 3
	psubq	xmm0, xmm2
	psrlq	xmm3, 3
	psubq	xmm1, xmm3
	movdqu	xmmword ptr [rdi + 224], xmm0
	movdqu	xmmword ptr [rdi + 240], xmm1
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
	add	r8, rcx
	mov	rcx, qword ptr [rsp + 8*rsi + 280]
	mov	rax, rcx
	shr	rax, 3
	mul	rdi
	shr	rdx, 4
	imul	rax, rdx, 1000
	sub	rcx, rax
	add	rcx, r8
	add	rsi, 2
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
