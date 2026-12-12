	.intel_syntax noprefix
	.file	"float.c"
	.text
	.globl	dot                             # -- Begin function dot
	.p2align	4
	.type	dot,@function
dot:                                    # @dot
# %bb.0:
	test	edx, edx
	jle	.LBB0_1
# %bb.2:
	mov	r8d, edx
	mov	eax, r8d
	and	eax, 3
	cmp	edx, 4
	jae	.LBB0_8
# %bb.3:
	xorps	xmm0, xmm0
	xor	ecx, ecx
	jmp	.LBB0_4
.LBB0_1:
	xorps	xmm0, xmm0
	ret
.LBB0_8:
	and	r8d, 2147483644
	xorps	xmm0, xmm0
	xor	ecx, ecx
	.p2align	4
.LBB0_9:                                # =>This Inner Loop Header: Depth=1
	movss	xmm1, dword ptr [rdi + 4*rcx]   # xmm1 = mem[0],zero,zero,zero
	movss	xmm2, dword ptr [rdi + 4*rcx + 4] # xmm2 = mem[0],zero,zero,zero
	mulss	xmm1, dword ptr [rsi + 4*rcx]
	mulss	xmm2, dword ptr [rsi + 4*rcx + 4]
	addss	xmm1, xmm0
	movss	xmm3, dword ptr [rdi + 4*rcx + 8] # xmm3 = mem[0],zero,zero,zero
	mulss	xmm3, dword ptr [rsi + 4*rcx + 8]
	addss	xmm2, xmm1
	movss	xmm0, dword ptr [rdi + 4*rcx + 12] # xmm0 = mem[0],zero,zero,zero
	mulss	xmm0, dword ptr [rsi + 4*rcx + 12]
	addss	xmm3, xmm2
	addss	xmm0, xmm3
	add	rcx, 4
	cmp	r8, rcx
	jne	.LBB0_9
.LBB0_4:
	test	rax, rax
	je	.LBB0_7
# %bb.5:
	lea	rdx, [rsi + 4*rcx]
	lea	rcx, [rdi + 4*rcx]
	xor	esi, esi
	.p2align	4
.LBB0_6:                                # =>This Inner Loop Header: Depth=1
	movss	xmm1, dword ptr [rcx + 4*rsi]   # xmm1 = mem[0],zero,zero,zero
	mulss	xmm1, dword ptr [rdx + 4*rsi]
	addss	xmm0, xmm1
	inc	rsi
	cmp	rax, rsi
	jne	.LBB0_6
.LBB0_7:
	ret
.Lfunc_end0:
	.size	dot, .Lfunc_end0-dot
                                        # -- End function
	.globl	largest                         # -- Begin function largest
	.p2align	4
	.type	largest,@function
largest:                                # @largest
# %bb.0:
	movss	xmm1, dword ptr [rdi]           # xmm1 = mem[0],zero,zero,zero
	cmp	esi, 2
	jl	.LBB1_1
# %bb.2:
	mov	edx, esi
	dec	rdx
	mov	eax, edx
	and	eax, 3
	add	esi, -2
	cmp	esi, 3
	jae	.LBB1_9
# %bb.3:
	mov	ecx, 1
	jmp	.LBB1_5
.LBB1_1:
	movaps	xmm0, xmm1
	ret
.LBB1_9:
	and	rdx, -4
	xor	ecx, ecx
	.p2align	4
.LBB1_10:                               # =>This Inner Loop Header: Depth=1
	movss	xmm0, dword ptr [rdi + 4*rcx + 4] # xmm0 = mem[0],zero,zero,zero
	maxss	xmm0, xmm1
	movss	xmm1, dword ptr [rdi + 4*rcx + 8] # xmm1 = mem[0],zero,zero,zero
	maxss	xmm1, xmm0
	movss	xmm0, dword ptr [rdi + 4*rcx + 12] # xmm0 = mem[0],zero,zero,zero
	maxss	xmm0, xmm1
	movss	xmm1, dword ptr [rdi + 4*rcx + 16] # xmm1 = mem[0],zero,zero,zero
	maxss	xmm1, xmm0
	add	rcx, 4
	cmp	rdx, rcx
	jne	.LBB1_10
# %bb.4:
	inc	rcx
.LBB1_5:
	movaps	xmm0, xmm1
	test	rax, rax
	je	.LBB1_8
# %bb.6:
	lea	rcx, [rdi + 4*rcx]
	xor	edx, edx
	.p2align	4
.LBB1_7:                                # =>This Inner Loop Header: Depth=1
	movss	xmm0, dword ptr [rcx + 4*rdx]   # xmm0 = mem[0],zero,zero,zero
	maxss	xmm0, xmm1
	inc	rdx
	movaps	xmm1, xmm0
	cmp	rax, rdx
	jne	.LBB1_7
.LBB1_8:
	ret
.Lfunc_end1:
	.size	largest, .Lfunc_end1-largest
                                        # -- End function
	.section	.rodata.cst4,"aM",@progbits,4
	.p2align	2, 0x0                          # -- Begin function formula
.LCPI2_0:
	.long	0x3fc00000                      # float 1.5
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0
.LCPI2_1:
	.long	0x7fffffff                      # float NaN
	.long	0x7fffffff                      # float NaN
	.long	0x7fffffff                      # float NaN
	.long	0x7fffffff                      # float NaN
	.text
	.globl	formula
	.p2align	4
	.type	formula,@function
formula:                                # @formula
# %bb.0:
	movaps	xmm2, xmm1
	mulss	xmm2, xmm1
	movaps	xmm3, xmm0
	mulss	xmm3, xmm0
	addss	xmm3, xmm2
	xorps	xmm2, xmm2
	sqrtss	xmm2, xmm3
	subss	xmm2, xmm0
	movss	xmm3, dword ptr [rip + .LCPI2_0] # xmm3 = [1.5E+0,0.0E+0,0.0E+0,0.0E+0]
	addss	xmm3, xmm1
	subss	xmm0, xmm1
	andps	xmm0, xmmword ptr [rip + .LCPI2_1]
	divss	xmm2, xmm3
	mulss	xmm0, xmm1
	addss	xmm0, xmm2
	ret
.Lfunc_end2:
	.size	formula, .Lfunc_end2-formula
                                        # -- End function
	.section	.rodata.cst4,"aM",@progbits,4
	.p2align	2, 0x0                          # -- Begin function convert
.LCPI3_0:
	.long	0x40400000                      # float 3
.LCPI3_1:
	.long	0x40200000                      # float 2.5
	.text
	.globl	convert
	.p2align	4
	.type	convert,@function
convert:                                # @convert
# %bb.0:
	mov	eax, edi
	cvtsi2ss	xmm1, rax
	addss	xmm1, xmm0
	cvtsi2ss	xmm2, rsi
	addss	xmm2, xmm1
	cvttss2si	ecx, xmm2
	xorps	xmm1, xmm1
	xor	eax, eax
	ucomiss	xmm1, xmm0
	seta	al
	xor	edx, edx
	ucomiss	xmm0, dword ptr [rip + .LCPI3_1]
	addss	xmm0, xmm0
	cvttss2si	rsi, xmm0
	divss	xmm2, dword ptr [rip + .LCPI3_0]
	cvttss2si	rdi, xmm2
	mov	r8d, 10
	cmovne	r8d, edx
	cmovp	r8d, edx
	add	eax, esi
	add	eax, r8d
	add	eax, ecx
	add	eax, edi
	ret
.Lfunc_end3:
	.size	convert, .Lfunc_end3-convert
                                        # -- End function
	.section	.rodata.cst4,"aM",@progbits,4
	.p2align	2, 0x0                          # -- Begin function main
.LCPI4_0:
	.long	0x3f000000                      # float 0.5
.LCPI4_1:
	.long	0x3fa00000                      # float 1.25
.LCPI4_2:
	.long	0x42c80000                      # float 100
.LCPI4_3:
	.long	0x40800000                      # float 4
.LCPI4_4:
	.long	0xbf000000                      # float -0.5
.LCPI4_5:
	.long	0xbe800000                      # float -0.25
	.text
	.globl	main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbp
	push	rbx
	sub	rsp, 88
	mov	dword ptr [rsp + 8], 3
	mov	eax, 8
	xor	ecx, ecx
	movss	xmm0, dword ptr [rip + .LCPI4_0] # xmm0 = [5.0E-1,0.0E+0,0.0E+0,0.0E+0]
	movss	xmm1, dword ptr [rip + .LCPI4_1] # xmm1 = [1.25E+0,0.0E+0,0.0E+0,0.0E+0]
	.p2align	4
.LBB4_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rsp + 8]
	imul	edx, ecx
	xorps	xmm2, xmm2
	cvtsi2ss	xmm2, edx
	mulss	xmm2, xmm0
	movss	dword ptr [rsp + 4*rcx + 48], xmm2
	xorps	xmm2, xmm2
	cvtsi2ss	xmm2, eax
	mulss	xmm2, xmm1
	movss	dword ptr [rsp + 4*rcx + 16], xmm2
	inc	rcx
	dec	rax
	jne	.LBB4_1
# %bb.2:
	lea	rbx, [rsp + 48]
	lea	rsi, [rsp + 16]
	mov	rdi, rbx
	mov	edx, 8
	call	dot
	movss	dword ptr [rsp + 12], xmm0      # 4-byte Spill
	mov	rdi, rbx
	mov	esi, 8
	call	largest
	mulss	xmm0, dword ptr [rip + .LCPI4_2]
	addss	xmm0, dword ptr [rsp + 12]      # 4-byte Folded Reload
	movss	dword ptr [rsp + 12], xmm0      # 4-byte Spill
	xorps	xmm0, xmm0
	cvtsi2ss	xmm0, dword ptr [rsp + 8]
	movss	xmm1, dword ptr [rip + .LCPI4_3] # xmm1 = [4.0E+0,0.0E+0,0.0E+0,0.0E+0]
	call	formula
	addss	xmm0, dword ptr [rsp + 12]      # 4-byte Folded Reload
	cvttss2si	ebp, xmm0
	xorps	xmm0, xmm0
	cvtsi2ss	xmm0, dword ptr [rsp + 8]
	addss	xmm0, dword ptr [rip + .LCPI4_4]
	mov	eax, dword ptr [rsp + 8]
	lea	edi, [8*rax]
	sub	edi, eax
	movsxd	rax, dword ptr [rsp + 8]
	imul	rsi, rax, -1000
	call	convert
	mov	ebx, eax
	movss	xmm0, dword ptr [rip + .LCPI4_5] # xmm0 = [-2.5E-1,0.0E+0,0.0E+0,0.0E+0]
	mov	esi, 2
	mov	edi, 1
	call	convert
	add	eax, ebx
	add	eax, ebp
	add	rsp, 88
	pop	rbx
	pop	rbp
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
