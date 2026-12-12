	.intel_syntax noprefix
	.file	"vector-float.c"
	.text
	.globl	saxpy                           # -- Begin function saxpy
	.p2align	4
	.type	saxpy,@function
saxpy:                                  # @saxpy
# %bb.0:
	shufps	xmm0, xmm0, 0                   # xmm0 = xmm0[0,0,0,0]
	movups	xmm1, xmmword ptr [rsi]
	movups	xmm2, xmmword ptr [rsi + 16]
	mulps	xmm1, xmm0
	movups	xmm3, xmmword ptr [rdi]
	addps	xmm3, xmm1
	movups	xmm1, xmmword ptr [rdi + 16]
	movups	xmm4, xmmword ptr [rdi + 32]
	movups	xmm5, xmmword ptr [rdi + 48]
	mulps	xmm2, xmm0
	addps	xmm2, xmm1
	movups	xmmword ptr [rdi], xmm3
	movups	xmmword ptr [rdi + 16], xmm2
	movups	xmm1, xmmword ptr [rsi + 32]
	movups	xmm2, xmmword ptr [rsi + 48]
	mulps	xmm1, xmm0
	addps	xmm1, xmm4
	mulps	xmm2, xmm0
	addps	xmm2, xmm5
	movups	xmmword ptr [rdi + 32], xmm1
	movups	xmmword ptr [rdi + 48], xmm2
	movups	xmm1, xmmword ptr [rsi + 64]
	movups	xmm2, xmmword ptr [rsi + 80]
	movups	xmm3, xmmword ptr [rdi + 64]
	movups	xmm4, xmmword ptr [rdi + 80]
	mulps	xmm1, xmm0
	addps	xmm1, xmm3
	mulps	xmm2, xmm0
	addps	xmm2, xmm4
	movups	xmmword ptr [rdi + 64], xmm1
	movups	xmmword ptr [rdi + 80], xmm2
	ret
.Lfunc_end0:
	.size	saxpy, .Lfunc_end0-saxpy
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function shape
.LCPI1_0:
	.long	0x3f000000                      # float 0.5
	.long	0x3f000000                      # float 0.5
	.long	0x3f000000                      # float 0.5
	.long	0x3f000000                      # float 0.5
.LCPI1_1:
	.long	0x42c80000                      # float 100
	.long	0x42c80000                      # float 100
	.long	0x42c80000                      # float 100
	.long	0x42c80000                      # float 100
.LCPI1_2:
	.long	0x7fffffff                      # float NaN
	.long	0x7fffffff                      # float NaN
	.long	0x7fffffff                      # float NaN
	.long	0x7fffffff                      # float NaN
	.text
	.globl	shape
	.p2align	4
	.type	shape,@function
shape:                                  # @shape
# %bb.0:
	movups	xmm3, xmmword ptr [rsi]
	movups	xmm2, xmmword ptr [rdx]
	movaps	xmm4, xmm3
	maxps	xmm4, xmm2
	movaps	xmm0, xmmword ptr [rip + .LCPI1_0] # xmm0 = [5.0E-1,5.0E-1,5.0E-1,5.0E-1]
	movaps	xmm1, xmm3
	mulps	xmm1, xmm0
	subps	xmm4, xmm1
	movaps	xmm1, xmmword ptr [rip + .LCPI1_1] # xmm1 = [1.0E+2,1.0E+2,1.0E+2,1.0E+2]
	addps	xmm2, xmm1
	divps	xmm4, xmm2
	movaps	xmm2, xmmword ptr [rip + .LCPI1_2] # xmm2 = [NaN,NaN,NaN,NaN]
	andps	xmm3, xmm2
	sqrtps	xmm3, xmm3
	addps	xmm3, xmm4
	movups	xmmword ptr [rdi], xmm3
	movups	xmm3, xmmword ptr [rsi + 16]
	movups	xmm4, xmmword ptr [rdx + 16]
	movaps	xmm5, xmm3
	maxps	xmm5, xmm4
	movaps	xmm6, xmm3
	mulps	xmm6, xmm0
	subps	xmm5, xmm6
	addps	xmm4, xmm1
	divps	xmm5, xmm4
	andps	xmm3, xmm2
	sqrtps	xmm3, xmm3
	addps	xmm3, xmm5
	movups	xmmword ptr [rdi + 16], xmm3
	movups	xmm3, xmmword ptr [rsi + 32]
	movups	xmm4, xmmword ptr [rdx + 32]
	movaps	xmm5, xmm3
	maxps	xmm5, xmm4
	movaps	xmm6, xmm3
	mulps	xmm6, xmm0
	subps	xmm5, xmm6
	addps	xmm4, xmm1
	divps	xmm5, xmm4
	andps	xmm3, xmm2
	sqrtps	xmm3, xmm3
	addps	xmm3, xmm5
	movups	xmmword ptr [rdi + 32], xmm3
	movups	xmm3, xmmword ptr [rsi + 48]
	movups	xmm4, xmmword ptr [rdx + 48]
	movaps	xmm5, xmm3
	maxps	xmm5, xmm4
	movaps	xmm6, xmm3
	mulps	xmm6, xmm0
	subps	xmm5, xmm6
	addps	xmm4, xmm1
	divps	xmm5, xmm4
	andps	xmm3, xmm2
	sqrtps	xmm3, xmm3
	addps	xmm3, xmm5
	movups	xmmword ptr [rdi + 48], xmm3
	movups	xmm3, xmmword ptr [rsi + 64]
	movups	xmm4, xmmword ptr [rdx + 64]
	movaps	xmm5, xmm3
	maxps	xmm5, xmm4
	movaps	xmm6, xmm3
	mulps	xmm6, xmm0
	subps	xmm5, xmm6
	addps	xmm4, xmm1
	divps	xmm5, xmm4
	andps	xmm3, xmm2
	sqrtps	xmm3, xmm3
	addps	xmm3, xmm5
	movups	xmmword ptr [rdi + 64], xmm3
	movups	xmm3, xmmword ptr [rsi + 80]
	movups	xmm4, xmmword ptr [rdx + 80]
	movaps	xmm5, xmm3
	maxps	xmm5, xmm4
	mulps	xmm0, xmm3
	subps	xmm5, xmm0
	addps	xmm4, xmm1
	divps	xmm5, xmm4
	andps	xmm3, xmm2
	sqrtps	xmm0, xmm3
	addps	xmm0, xmm5
	movups	xmmword ptr [rdi + 80], xmm0
	ret
.Lfunc_end1:
	.size	shape, .Lfunc_end1-shape
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function scale
.LCPI2_0:
	.quad	0x3ff8000000000000              # double 1.5
	.quad	0x3ff8000000000000              # double 1.5
.LCPI2_1:
	.quad	0xc000000000000000              # double -2
	.quad	0xc000000000000000              # double -2
	.text
	.globl	scale
	.p2align	4
	.type	scale,@function
scale:                                  # @scale
# %bb.0:
	movupd	xmm2, xmmword ptr [rsi]
	movapd	xmm0, xmmword ptr [rip + .LCPI2_0] # xmm0 = [1.5E+0,1.5E+0]
	mulpd	xmm2, xmm0
	movapd	xmm1, xmmword ptr [rip + .LCPI2_1] # xmm1 = [-2.0E+0,-2.0E+0]
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi], xmm2
	movupd	xmm2, xmmword ptr [rsi + 16]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 16], xmm2
	movupd	xmm2, xmmword ptr [rsi + 32]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 32], xmm2
	movupd	xmm2, xmmword ptr [rsi + 48]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 48], xmm2
	movupd	xmm2, xmmword ptr [rsi + 64]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 64], xmm2
	movupd	xmm2, xmmword ptr [rsi + 80]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 80], xmm2
	movupd	xmm2, xmmword ptr [rsi + 96]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 96], xmm2
	movupd	xmm2, xmmword ptr [rsi + 112]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 112], xmm2
	movupd	xmm2, xmmword ptr [rsi + 128]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 128], xmm2
	movupd	xmm2, xmmword ptr [rsi + 144]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 144], xmm2
	movupd	xmm2, xmmword ptr [rsi + 160]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 160], xmm2
	movupd	xmm2, xmmword ptr [rsi + 176]
	mulpd	xmm2, xmm0
	addpd	xmm2, xmm1
	movupd	xmmword ptr [rdi + 176], xmm2
	ret
.Lfunc_end2:
	.size	scale, .Lfunc_end2-scale
                                        # -- End function
	.globl	to_float                        # -- Begin function to_float
	.p2align	4
	.type	to_float,@function
to_float:                               # @to_float
# %bb.0:
	movups	xmm0, xmmword ptr [rsi]
	cvtdq2ps	xmm0, xmm0
	movups	xmmword ptr [rdi], xmm0
	movups	xmm0, xmmword ptr [rsi + 16]
	cvtdq2ps	xmm0, xmm0
	movups	xmmword ptr [rdi + 16], xmm0
	movups	xmm0, xmmword ptr [rsi + 32]
	cvtdq2ps	xmm0, xmm0
	movups	xmmword ptr [rdi + 32], xmm0
	movups	xmm0, xmmword ptr [rsi + 48]
	cvtdq2ps	xmm0, xmm0
	movups	xmmword ptr [rdi + 48], xmm0
	movups	xmm0, xmmword ptr [rsi + 64]
	cvtdq2ps	xmm0, xmm0
	movups	xmmword ptr [rdi + 64], xmm0
	movups	xmm0, xmmword ptr [rsi + 80]
	cvtdq2ps	xmm0, xmm0
	movups	xmmword ptr [rdi + 80], xmm0
	ret
.Lfunc_end3:
	.size	to_float, .Lfunc_end3-to_float
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function to_int
.LCPI4_0:
	.long	0x41800000                      # float 16
	.long	0x41800000                      # float 16
	.long	0x41800000                      # float 16
	.long	0x41800000                      # float 16
	.text
	.globl	to_int
	.p2align	4
	.type	to_int,@function
to_int:                                 # @to_int
# %bb.0:
	movups	xmm0, xmmword ptr [rsi]
	movaps	xmm1, xmmword ptr [rip + .LCPI4_0] # xmm1 = [1.6E+1,1.6E+1,1.6E+1,1.6E+1]
	mulps	xmm0, xmm1
	cvttps2dq	xmm0, xmm0
	movups	xmmword ptr [rdi], xmm0
	movups	xmm0, xmmword ptr [rsi + 16]
	mulps	xmm0, xmm1
	cvttps2dq	xmm0, xmm0
	movups	xmmword ptr [rdi + 16], xmm0
	movups	xmm0, xmmword ptr [rsi + 32]
	mulps	xmm0, xmm1
	cvttps2dq	xmm0, xmm0
	movups	xmmword ptr [rdi + 32], xmm0
	movups	xmm0, xmmword ptr [rsi + 48]
	mulps	xmm0, xmm1
	cvttps2dq	xmm0, xmm0
	movups	xmmword ptr [rdi + 48], xmm0
	movups	xmm0, xmmword ptr [rsi + 64]
	mulps	xmm0, xmm1
	cvttps2dq	xmm0, xmm0
	movups	xmmword ptr [rdi + 64], xmm0
	movups	xmm0, xmmword ptr [rsi + 80]
	mulps	xmm0, xmm1
	cvttps2dq	xmm0, xmm0
	movups	xmmword ptr [rdi + 80], xmm0
	ret
.Lfunc_end4:
	.size	to_int, .Lfunc_end4-to_int
                                        # -- End function
	.section	.rodata.cst4,"aM",@progbits,4
	.p2align	2, 0x0                          # -- Begin function main
.LCPI5_0:
	.long	0x3e800000                      # float 0.25
	.text
	.globl	main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	r15
	push	r14
	push	rbx
	sub	rsp, 880
	mov	dword ptr [rsp + 12], 6
	mov	eax, dword ptr [rsp + 12]
	add	eax, eax
	lea	eax, [rax + 4*rax]
	neg	eax
	mov	dword ptr [rsp + 16], eax
	mov	eax, dword ptr [rsp + 12]
	lea	eax, [rax + 8*rax]
	neg	eax
	mov	dword ptr [rsp + 20], eax
	mov	eax, dword ptr [rsp + 12]
	shl	eax, 3
	neg	eax
	mov	dword ptr [rsp + 24], eax
	mov	eax, dword ptr [rsp + 12]
	lea	ecx, [8*rax]
	sub	eax, ecx
	mov	dword ptr [rsp + 28], eax
	mov	eax, dword ptr [rsp + 12]
	add	eax, eax
	lea	eax, [rax + 2*rax]
	neg	eax
	mov	dword ptr [rsp + 32], eax
	mov	eax, dword ptr [rsp + 12]
	lea	eax, [rax + 4*rax]
	neg	eax
	mov	dword ptr [rsp + 36], eax
	mov	eax, dword ptr [rsp + 12]
	shl	eax, 2
	neg	eax
	mov	dword ptr [rsp + 40], eax
	mov	eax, dword ptr [rsp + 12]
	lea	eax, [rax + 2*rax]
	neg	eax
	mov	dword ptr [rsp + 44], eax
	mov	eax, dword ptr [rsp + 12]
	add	eax, eax
	neg	eax
	mov	dword ptr [rsp + 48], eax
	xor	eax, eax
	sub	eax, dword ptr [rsp + 12]
	xor	ebx, ebx
	mov	dword ptr [rsp + 52], eax
	mov	eax, dword ptr [rsp + 12]
	mov	dword ptr [rsp + 56], 0
	mov	eax, dword ptr [rsp + 12]
	mov	dword ptr [rsp + 60], eax
	mov	eax, dword ptr [rsp + 12]
	add	eax, eax
	mov	dword ptr [rsp + 64], eax
	mov	eax, dword ptr [rsp + 12]
	lea	eax, [rax + 2*rax]
	mov	dword ptr [rsp + 68], eax
	mov	eax, dword ptr [rsp + 12]
	shl	eax, 2
	mov	dword ptr [rsp + 72], eax
	mov	eax, dword ptr [rsp + 12]
	lea	eax, [rax + 4*rax]
	mov	dword ptr [rsp + 76], eax
	mov	eax, dword ptr [rsp + 12]
	add	eax, eax
	lea	eax, [rax + 2*rax]
	mov	dword ptr [rsp + 80], eax
	mov	eax, dword ptr [rsp + 12]
	lea	ecx, [8*rax]
	sub	ecx, eax
	mov	dword ptr [rsp + 84], ecx
	mov	eax, dword ptr [rsp + 12]
	shl	eax, 3
	mov	dword ptr [rsp + 88], eax
	mov	eax, dword ptr [rsp + 12]
	lea	eax, [rax + 8*rax]
	mov	dword ptr [rsp + 92], eax
	mov	eax, dword ptr [rsp + 12]
	add	eax, eax
	lea	eax, [rax + 4*rax]
	mov	dword ptr [rsp + 96], eax
	mov	eax, dword ptr [rsp + 12]
	lea	ecx, [rax + 4*rax]
	lea	eax, [rax + 2*rcx]
	mov	dword ptr [rsp + 100], eax
	mov	eax, dword ptr [rsp + 12]
	shl	eax, 2
	lea	eax, [rax + 2*rax]
	mov	dword ptr [rsp + 104], eax
	mov	eax, dword ptr [rsp + 12]
	lea	ecx, [rax + 2*rax]
	lea	eax, [rax + 4*rcx]
	mov	dword ptr [rsp + 108], eax
	lea	rdi, [rsp + 496]
	lea	rsi, [rsp + 16]
	call	to_float
	mov	eax, 2
	.p2align	4
.LBB5_1:                                # =>This Inner Loop Header: Depth=1
	lea	ecx, [rax - 2]
	xorps	xmm0, xmm0
	cvtsi2ss	xmm0, ecx
	movss	dword ptr [rsp + 4*rbx + 400], xmm0
	xorps	xmm0, xmm0
	cvtsi2sd	xmm0, ebx
	xorps	xmm1, xmm1
	cvtsi2sd	xmm1, dword ptr [rsp + 12]
	mulsd	xmm1, xmm0
	xorps	xmm0, xmm0
	cvtsi2ss	xmm0, eax
	movsd	qword ptr [rsp + 8*rbx + 592], xmm1
	lea	ecx, [rbx + 1]
	xorps	xmm1, xmm1
	cvtsi2sd	xmm1, ecx
	movss	dword ptr [rsp + 4*rbx + 404], xmm0
	xorps	xmm0, xmm0
	cvtsi2sd	xmm0, dword ptr [rsp + 12]
	mulsd	xmm0, xmm1
	movsd	qword ptr [rsp + 8*rbx + 600], xmm0
	add	eax, 4
	add	rbx, 2
	cmp	rbx, 24
	jne	.LBB5_1
# %bb.2:
	lea	rbx, [rsp + 400]
	lea	r14, [rsp + 496]
	movss	xmm0, dword ptr [rip + .LCPI5_0] # xmm0 = [2.5E-1,0.0E+0,0.0E+0,0.0E+0]
	mov	rdi, rbx
	mov	rsi, r14
	call	saxpy
	lea	r15, [rsp + 784]
	mov	rdi, r15
	mov	rsi, r14
	mov	rdx, rbx
	call	shape
	lea	rdi, [rsp + 208]
	lea	rsi, [rsp + 592]
	call	scale
	lea	rdi, [rsp + 112]
	mov	rsi, r15
	call	to_int
	cvttpd2dq	xmm3, xmmword ptr [rsp + 256]
	cvttpd2dq	xmm0, xmmword ptr [rsp + 240]
	cvttpd2dq	xmm4, xmmword ptr [rsp + 384]
	cvttpd2dq	xmm1, xmmword ptr [rsp + 368]
	cvttpd2dq	xmm5, xmmword ptr [rsp + 320]
	cvttpd2dq	xmm2, xmmword ptr [rsp + 304]
	unpcklpd	xmm0, xmm3                      # xmm0 = xmm0[0],xmm3[0]
	cvttpd2dq	xmm6, xmmword ptr [rsp + 224]
	unpcklpd	xmm1, xmm4                      # xmm1 = xmm1[0],xmm4[0]
	cvttpd2dq	xmm3, xmmword ptr [rsp + 208]
	unpcklpd	xmm2, xmm5                      # xmm2 = xmm2[0],xmm5[0]
	cvttpd2dq	xmm4, xmmword ptr [rsp + 352]
	unpcklpd	xmm3, xmm6                      # xmm3 = xmm3[0],xmm6[0]
	cvttpd2dq	xmm5, xmmword ptr [rsp + 336]
	unpcklpd	xmm5, xmm4                      # xmm5 = xmm5[0],xmm4[0]
	cvttpd2dq	xmm4, xmmword ptr [rsp + 288]
	cvttpd2dq	xmm6, xmmword ptr [rsp + 272]
	unpcklpd	xmm6, xmm4                      # xmm6 = xmm6[0],xmm4[0]
	paddd	xmm6, xmmword ptr [rsp + 144]
	paddd	xmm5, xmmword ptr [rsp + 176]
	paddd	xmm3, xmmword ptr [rsp + 112]
	paddd	xmm3, xmm5
	paddd	xmm3, xmm6
	paddd	xmm2, xmmword ptr [rsp + 160]
	paddd	xmm1, xmmword ptr [rsp + 192]
	paddd	xmm0, xmmword ptr [rsp + 128]
	paddd	xmm0, xmm1
	paddd	xmm0, xmm2
	paddd	xmm0, xmm3
	movd	eax, xmm0
	pshufd	xmm1, xmm0, 85                  # xmm1 = xmm0[1,1,1,1]
	movd	ecx, xmm1
	add	ecx, eax
	pshufd	xmm1, xmm0, 238                 # xmm1 = xmm0[2,3,2,3]
	movd	edx, xmm1
	pshufd	xmm0, xmm0, 255                 # xmm0 = xmm0[3,3,3,3]
	movd	eax, xmm0
	add	eax, edx
	add	eax, ecx
	add	rsp, 880
	pop	rbx
	pop	r14
	pop	r15
	ret
.Lfunc_end5:
	.size	main, .Lfunc_end5-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
