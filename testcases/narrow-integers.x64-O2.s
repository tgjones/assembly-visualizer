	.intel_syntax noprefix
	.file	"narrow-integers.c"
	.text
	.globl	sum16                           # -- Begin function sum16
	.p2align	4
	.type	sum16,@function
sum16:                                  # @sum16
# %bb.0:
	test	esi, esi
	jle	.LBB0_1
# %bb.3:
	mov	ecx, esi
	xor	edx, edx
	xor	eax, eax
	.p2align	4
.LBB0_4:                                # =>This Inner Loop Header: Depth=1
	movsx	esi, word ptr [rdi + 2*rdx]
	lea	esi, [rsi + 2*rsi]
	add	eax, esi
	inc	rdx
	cmp	rcx, rdx
	jne	.LBB0_4
# %bb.2:
	ret
.LBB0_1:
	xor	eax, eax
	ret
.Lfunc_end0:
	.size	sum16, .Lfunc_end0-sum16
                                        # -- End function
	.globl	sumu16                          # -- Begin function sumu16
	.p2align	4
	.type	sumu16,@function
sumu16:                                 # @sumu16
# %bb.0:
	test	esi, esi
	jle	.LBB1_1
# %bb.3:
	mov	ecx, esi
	xor	edx, edx
	xor	eax, eax
	.p2align	4
.LBB1_4:                                # =>This Inner Loop Header: Depth=1
	movzx	esi, word ptr [rdi + 2*rdx]
	add	eax, esi
	inc	rdx
	cmp	rcx, rdx
	jne	.LBB1_4
# %bb.2:
	ret
.LBB1_1:
	xor	eax, eax
	ret
.Lfunc_end1:
	.size	sumu16, .Lfunc_end1-sumu16
                                        # -- End function
	.globl	fill                            # -- Begin function fill
	.p2align	4
	.type	fill,@function
fill:                                   # @fill
# %bb.0:
                                        # kill: def $r8d killed $r8d def $r8
	test	ecx, ecx
	jle	.LBB2_4
# %bb.1:
	push	rbx
	mov	eax, ecx
	lea	ecx, [8*r8]
	sub	ecx, r8d
	mov	r10w, -20000
	xor	r9d, r9d
	xor	r11d, r11d
	.p2align	4
.LBB2_2:                                # =>This Inner Loop Header: Depth=1
	mov	word ptr [rdi + 2*r11], r10w
	lea	ebx, [r10 + r8]
	mov	word ptr [rsi + 2*r11], r9w
	add	r9d, ecx
	add	r10b, 32
	mov	byte ptr [rdx + r11], r10b
	inc	r11
	mov	r10d, ebx
	cmp	rax, r11
	jne	.LBB2_2
# %bb.3:
	pop	rbx
.LBB2_4:
	ret
.Lfunc_end2:
	.size	fill, .Lfunc_end2-fill
                                        # -- End function
	.globl	wrap                            # -- Begin function wrap
	.p2align	4
	.type	wrap,@function
wrap:                                   # @wrap
# %bb.0:
                                        # kill: def $esi killed $esi def $rsi
                                        # kill: def $edi killed $edi def $rdi
	lea	eax, [rsi + rdi]
	mov	r8d, ecx
	imul	r8d, edx
	mov	r9d, edx
	add	r9d, edi
	xor	r10d, r10d
	cmp	dx, cx
	setl	r10b
	sub	dil, sil
	movzx	eax, al
	movsx	ecx, r8w
	movsx	edx, dil
	lea	edx, [rdx + 2*rdx]
	movzx	esi, r9w
	adc	edx, eax
	add	r10d, esi
	add	r10d, edx
	lea	eax, [r10 + 2*rcx]
	ret
.Lfunc_end3:
	.size	wrap, .Lfunc_end3-wrap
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
	sub	rsp, 72
	mov	dword ptr [rsp], 3111
	mov	r8d, dword ptr [rsp]
	lea	rbx, [rsp + 48]
	lea	r14, [rsp + 16]
	lea	rdx, [rsp + 4]
	mov	rdi, rbx
	mov	rsi, r14
	mov	ecx, 12
	call	fill
	mov	rdi, rbx
	mov	esi, 12
	call	sum16
	mov	ebp, eax
	mov	rdi, r14
	mov	esi, 12
	call	sumu16
	mov	ebx, eax
	add	ebx, ebp
	lea	r14, [rsp + 15]
	xor	r15d, r15d
	.p2align	4
.LBB4_1:                                # =>This Inner Loop Header: Depth=1
	movzx	edi, byte ptr [rsp + r15 + 4]
	movzx	esi, byte ptr [r14]
	movsx	edx, word ptr [rsp + 2*r15 + 48]
	movsx	ecx, byte ptr [rsp + 2*r15 + 16]
	call	wrap
	add	ebx, eax
	inc	r15
	dec	r14
	cmp	r15, 12
	jne	.LBB4_1
# %bb.2:
	movsxd	rax, ebx
	imul	rcx, rax, 175916583
	mov	rdx, rcx
	shr	rdx, 63
	sar	rcx, 44
	add	ecx, edx
	imul	ecx, ecx, 100003
	sub	eax, ecx
                                        # kill: def $eax killed $eax killed $rax
	add	rsp, 72
	pop	rbx
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
