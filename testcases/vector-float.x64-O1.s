	.intel_syntax noprefix
	.file	"vector-float.c"
	.text
	.globl	saxpy                           # -- Begin function saxpy
	.p2align	4
	.type	saxpy,@function
saxpy:                                  # @saxpy
# %bb.0:
	xor	eax, eax
	.p2align	4
.LBB0_1:                                # =>This Inner Loop Header: Depth=1
	movss	xmm1, dword ptr [rsi + 4*rax]   # xmm1 = mem[0],zero,zero,zero
	mulss	xmm1, xmm0
	addss	xmm1, dword ptr [rdi + 4*rax]
	movss	dword ptr [rdi + 4*rax], xmm1
	inc	rax
	cmp	rax, 24
	jne	.LBB0_1
# %bb.2:
	ret
.Lfunc_end0:
	.size	saxpy, .Lfunc_end0-saxpy
                                        # -- End function
	.section	.rodata.cst4,"aM",@progbits,4
	.p2align	2, 0x0                          # -- Begin function shape
.LCPI1_0:
	.long	0xbf000000                      # float -0.5
.LCPI1_1:
	.long	0x42c80000                      # float 100
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0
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
	xor	eax, eax
	movss	xmm0, dword ptr [rip + .LCPI1_0] # xmm0 = [-5.0E-1,0.0E+0,0.0E+0,0.0E+0]
	movss	xmm1, dword ptr [rip + .LCPI1_1] # xmm1 = [1.0E+2,0.0E+0,0.0E+0,0.0E+0]
	movaps	xmm2, xmmword ptr [rip + .LCPI1_2] # xmm2 = [NaN,NaN,NaN,NaN]
	.p2align	4
.LBB1_1:                                # =>This Inner Loop Header: Depth=1
	movss	xmm3, dword ptr [rsi + 4*rax]   # xmm3 = mem[0],zero,zero,zero
	movss	xmm4, dword ptr [rdx + 4*rax]   # xmm4 = mem[0],zero,zero,zero
	movaps	xmm5, xmm3
	maxss	xmm5, xmm4
	movaps	xmm6, xmm3
	mulss	xmm6, xmm0
	addss	xmm6, xmm5
	addss	xmm4, xmm1
	divss	xmm6, xmm4
	andps	xmm3, xmm2
	sqrtss	xmm3, xmm3
	addss	xmm3, xmm6
	movss	dword ptr [rdi + 4*rax], xmm3
	inc	rax
	cmp	rax, 24
	jne	.LBB1_1
# %bb.2:
	ret
.Lfunc_end1:
	.size	shape, .Lfunc_end1-shape
                                        # -- End function
	.section	.rodata.cst8,"aM",@progbits,8
	.p2align	3, 0x0                          # -- Begin function scale
.LCPI2_0:
	.quad	0x3ff8000000000000              # double 1.5
.LCPI2_1:
	.quad	0xc000000000000000              # double -2
	.text
	.globl	scale
	.p2align	4
	.type	scale,@function
scale:                                  # @scale
# %bb.0:
	xor	eax, eax
	movsd	xmm0, qword ptr [rip + .LCPI2_0] # xmm0 = [1.5E+0,0.0E+0]
	movsd	xmm1, qword ptr [rip + .LCPI2_1] # xmm1 = [-2.0E+0,0.0E+0]
	.p2align	4
.LBB2_1:                                # =>This Inner Loop Header: Depth=1
	movsd	xmm2, qword ptr [rsi + 8*rax]   # xmm2 = mem[0],zero
	mulsd	xmm2, xmm0
	addsd	xmm2, xmm1
	movsd	qword ptr [rdi + 8*rax], xmm2
	inc	rax
	cmp	rax, 24
	jne	.LBB2_1
# %bb.2:
	ret
.Lfunc_end2:
	.size	scale, .Lfunc_end2-scale
                                        # -- End function
	.globl	to_float                        # -- Begin function to_float
	.p2align	4
	.type	to_float,@function
to_float:                               # @to_float
# %bb.0:
	xor	eax, eax
	.p2align	4
.LBB3_1:                                # =>This Inner Loop Header: Depth=1
	xorps	xmm0, xmm0
	cvtsi2ss	xmm0, dword ptr [rsi + 4*rax]
	movss	dword ptr [rdi + 4*rax], xmm0
	inc	rax
	cmp	rax, 24
	jne	.LBB3_1
# %bb.2:
	ret
.Lfunc_end3:
	.size	to_float, .Lfunc_end3-to_float
                                        # -- End function
	.section	.rodata.cst4,"aM",@progbits,4
	.p2align	2, 0x0                          # -- Begin function to_int
.LCPI4_0:
	.long	0x41800000                      # float 16
	.text
	.globl	to_int
	.p2align	4
	.type	to_int,@function
to_int:                                 # @to_int
# %bb.0:
	xor	eax, eax
	movss	xmm0, dword ptr [rip + .LCPI4_0] # xmm0 = [1.6E+1,0.0E+0,0.0E+0,0.0E+0]
	.p2align	4
.LBB4_1:                                # =>This Inner Loop Header: Depth=1
	movss	xmm1, dword ptr [rsi + 4*rax]   # xmm1 = mem[0],zero,zero,zero
	mulss	xmm1, xmm0
	cvttss2si	ecx, xmm1
	mov	dword ptr [rdi + 4*rax], ecx
	inc	rax
	cmp	rax, 24
	jne	.LBB4_1
# %bb.2:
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
	xor	eax, eax
	.p2align	4
.LBB5_1:                                # =>This Inner Loop Header: Depth=1
	lea	ecx, [rax - 10]
	imul	ecx, dword ptr [rsp + 12]
	mov	dword ptr [rsp + 4*rax + 304], ecx
	inc	rax
	cmp	rax, 24
	jne	.LBB5_1
# %bb.2:
	lea	rdi, [rsp + 112]
	lea	rsi, [rsp + 304]
	call	to_float
	xor	eax, eax
	xor	ecx, ecx
	.p2align	4
.LBB5_3:                                # =>This Inner Loop Header: Depth=1
	xorps	xmm0, xmm0
	cvtsi2ss	xmm0, eax
	xorps	xmm1, xmm1
	cvtsi2sd	xmm1, ecx
	movss	dword ptr [rsp + 4*rcx + 16], xmm0
	xorps	xmm0, xmm0
	cvtsi2sd	xmm0, dword ptr [rsp + 12]
	mulsd	xmm0, xmm1
	movsd	qword ptr [rsp + 8*rcx + 592], xmm0
	inc	rcx
	add	eax, 2
	cmp	rcx, 24
	jne	.LBB5_3
# %bb.4:
	lea	rbx, [rsp + 16]
	lea	r14, [rsp + 112]
	movss	xmm0, dword ptr [rip + .LCPI5_0] # xmm0 = [2.5E-1,0.0E+0,0.0E+0,0.0E+0]
	mov	rdi, rbx
	mov	rsi, r14
	call	saxpy
	lea	r15, [rsp + 784]
	mov	rdi, r15
	mov	rsi, r14
	mov	rdx, rbx
	call	shape
	lea	rdi, [rsp + 400]
	lea	rsi, [rsp + 592]
	call	scale
	lea	rdi, [rsp + 208]
	mov	rsi, r15
	call	to_int
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB5_5:                                # =>This Inner Loop Header: Depth=1
	cvttsd2si	edx, qword ptr [rsp + 8*rcx + 400]
	add	eax, dword ptr [rsp + 4*rcx + 208]
	add	eax, edx
	inc	rcx
	cmp	rcx, 24
	jne	.LBB5_5
# %bb.6:
	add	rsp, 880
	pop	rbx
	pop	r14
	pop	r15
	ret
.Lfunc_end5:
	.size	main, .Lfunc_end5-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
