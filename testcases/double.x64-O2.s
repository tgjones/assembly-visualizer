	.intel_syntax noprefix
	.file	"double.c"
	.section	.rodata.cst8,"aM",@progbits,8
	.p2align	3, 0x0                          # -- Begin function root
.LCPI0_0:
	.quad	0x3fe0000000000000              # double 0.5
.LCPI0_2:
	.quad	0x3d719799812dea11              # double 9.9999999999999998E-13
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0
.LCPI0_1:
	.quad	0x7fffffffffffffff              # double NaN
	.quad	0x7fffffffffffffff              # double NaN
	.text
	.globl	root
	.p2align	4
	.type	root,@function
root:                                   # @root
# %bb.0:
	mov	eax, 20
	movsd	xmm2, qword ptr [rip + .LCPI0_0] # xmm2 = [5.0E-1,0.0E+0]
	movapd	xmm3, xmmword ptr [rip + .LCPI0_1] # xmm3 = [NaN,NaN]
	movsd	xmm4, qword ptr [rip + .LCPI0_2] # xmm4 = [9.9999999999999998E-13,0.0E+0]
	movapd	xmm5, xmm0
	.p2align	4
.LBB0_3:                                # =>This Inner Loop Header: Depth=1
	movapd	xmm6, xmm0
	divsd	xmm6, xmm5
	addsd	xmm6, xmm5
	mulsd	xmm6, xmm2
	movapd	xmm1, xmm6
	subsd	xmm1, xmm5
	andpd	xmm1, xmm3
	ucomisd	xmm4, xmm1
	movapd	xmm1, xmm5
	ja	.LBB0_4
# %bb.1:                                #   in Loop: Header=BB0_3 Depth=1
	movapd	xmm5, xmm0
	divsd	xmm5, xmm6
	addsd	xmm5, xmm6
	mulsd	xmm5, xmm2
	movapd	xmm1, xmm5
	subsd	xmm1, xmm6
	andpd	xmm1, xmm3
	ucomisd	xmm4, xmm1
	movapd	xmm1, xmm6
	ja	.LBB0_4
# %bb.2:                                #   in Loop: Header=BB0_3 Depth=1
	movapd	xmm1, xmm5
	add	eax, -2
	jne	.LBB0_3
.LBB0_4:
	movapd	xmm0, xmm1
	ret
.Lfunc_end0:
	.size	root, .Lfunc_end0-root
                                        # -- End function
	.globl	poly                            # -- Begin function poly
	.p2align	4
	.type	poly,@function
poly:                                   # @poly
# %bb.0:
	test	esi, esi
	jle	.LBB1_1
# %bb.2:
	mov	edx, esi
	mov	eax, edx
	and	eax, 3
	cmp	esi, 4
	jae	.LBB1_8
# %bb.3:
	xorpd	xmm1, xmm1
	xor	ecx, ecx
	jmp	.LBB1_4
.LBB1_1:
	xorps	xmm0, xmm0
	ret
.LBB1_8:
	and	edx, 2147483644
	xorpd	xmm1, xmm1
	xor	ecx, ecx
	.p2align	4
.LBB1_9:                                # =>This Inner Loop Header: Depth=1
	mulsd	xmm1, xmm0
	addsd	xmm1, qword ptr [rdi + 8*rcx]
	mulsd	xmm1, xmm0
	addsd	xmm1, qword ptr [rdi + 8*rcx + 8]
	mulsd	xmm1, xmm0
	addsd	xmm1, qword ptr [rdi + 8*rcx + 16]
	mulsd	xmm1, xmm0
	addsd	xmm1, qword ptr [rdi + 8*rcx + 24]
	add	rcx, 4
	cmp	rdx, rcx
	jne	.LBB1_9
.LBB1_4:
	test	rax, rax
	je	.LBB1_7
# %bb.5:
	lea	rcx, [rdi + 8*rcx]
	xor	edx, edx
	.p2align	4
.LBB1_6:                                # =>This Inner Loop Header: Depth=1
	mulsd	xmm1, xmm0
	addsd	xmm1, qword ptr [rcx + 8*rdx]
	inc	rdx
	cmp	rax, rdx
	jne	.LBB1_6
.LBB1_7:
	movapd	xmm0, xmm1
	ret
.Lfunc_end1:
	.size	poly, .Lfunc_end1-poly
                                        # -- End function
	.section	.rodata.cst8,"aM",@progbits,8
	.p2align	3, 0x0                          # -- Begin function extremes
.LCPI2_0:
	.quad	0x3ff0000000000000              # double 1
	.text
	.globl	extremes
	.p2align	4
	.type	extremes,@function
extremes:                               # @extremes
# %bb.0:
	movapd	xmm2, xmm0
	minsd	xmm2, xmm1
	maxsd	xmm0, xmm1
	movapd	xmm1, xmm0
	subsd	xmm1, xmm2
	mulsd	xmm0, xmm0
	addsd	xmm0, qword ptr [rip + .LCPI2_0]
	sqrtsd	xmm0, xmm0
	addsd	xmm0, xmm1
	subsd	xmm0, xmm2
	ret
.Lfunc_end2:
	.size	extremes, .Lfunc_end2-extremes
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function mixed
.LCPI3_0:
	.long	1127219200                      # 0x43300000
	.long	1160773632                      # 0x45300000
	.long	0                               # 0x0
	.long	0                               # 0x0
.LCPI3_1:
	.quad	0x4330000000000000              # double 4503599627370496
	.quad	0x4530000000000000              # double 1.9342813113834067E+25
	.text
	.globl	mixed
	.p2align	4
	.type	mixed,@function
mixed:                                  # @mixed
# %bb.0:
	cvtss2sd	xmm0, xmm0
	cvtsi2sd	xmm2, edi
	mulsd	xmm0, xmm1
	addsd	xmm0, xmm2
	movq	xmm2, rsi
	punpckldq	xmm2, xmmword ptr [rip + .LCPI3_0] # xmm2 = xmm2[0],mem[0],xmm2[1],mem[1]
	subpd	xmm2, xmmword ptr [rip + .LCPI3_1]
	movapd	xmm3, xmm2
	unpckhpd	xmm3, xmm2                      # xmm3 = xmm3[1],xmm2[1]
	addsd	xmm3, xmm2
	subsd	xmm0, xmm3
	xorps	xmm2, xmm2
	cvtsd2ss	xmm2, xmm0
	cvttsd2si	rax, xmm0
	cvttss2si	ecx, xmm2
	xor	edx, edx
	ucomisd	xmm0, xmm0
	setp	dl
	ucomisd	xmm1, xmm0
	sbb	rax, -1
	movsxd	rcx, ecx
	add	rax, rdx
	add	rax, rcx
	ret
.Lfunc_end3:
	.size	mixed, .Lfunc_end3-mixed
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function main
.LCPI4_0:
	.quad	0x3ff0000000000000              # double 1
	.quad	0xc000000000000000              # double -2
.LCPI4_1:
	.quad	0x400c000000000000              # double 3.5
	.quad	0xc011000000000000              # double -4.25
	.section	.rodata.cst8,"aM",@progbits,8
	.p2align	3, 0x0
.LCPI4_2:
	.quad	0x408f400000000000              # double 1000
.LCPI4_3:
	.quad	0x3ff8000000000000              # double 1.5
.LCPI4_4:
	.quad	0x4024000000000000              # double 10
.LCPI4_5:
	.quad	0x4059000000000000              # double 100
.LCPI4_6:
	.quad	0x3fe0000000000000              # double 0.5
.LCPI4_8:
	.quad	0x4002000000000000              # double 2.25
	.section	.rodata.cst4,"aM",@progbits,4
	.p2align	2, 0x0
.LCPI4_7:
	.long	0x3fc00000                      # float 1.5
	.text
	.globl	main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbx
	sub	rsp, 64
	mov	dword ptr [rsp + 4], 5
	movaps	xmm0, xmmword ptr [rip + .LCPI4_0] # xmm0 = [1.0E+0,-2.0E+0]
	movaps	xmmword ptr [rsp + 16], xmm0
	movaps	xmm0, xmmword ptr [rip + .LCPI4_1] # xmm0 = [3.5E+0,-4.25E+0]
	movaps	xmmword ptr [rsp + 32], xmm0
	xorps	xmm0, xmm0
	cvtsi2sd	xmm0, dword ptr [rsp + 4]
	movsd	qword ptr [rsp + 48], xmm0
	xorps	xmm0, xmm0
	cvtsi2sd	xmm0, dword ptr [rsp + 4]
	mulsd	xmm0, qword ptr [rip + .LCPI4_2]
	call	root
	movsd	qword ptr [rsp + 8], xmm0       # 8-byte Spill
	lea	rdi, [rsp + 16]
	movsd	xmm0, qword ptr [rip + .LCPI4_3] # xmm0 = [1.5E+0,0.0E+0]
	mov	esi, 5
	call	poly
	mulsd	xmm0, qword ptr [rip + .LCPI4_4]
	movsd	xmm1, qword ptr [rsp + 8]       # 8-byte Reload
                                        # xmm1 = mem[0],zero
	mulsd	xmm1, qword ptr [rip + .LCPI4_5]
	addsd	xmm1, xmm0
	movsd	qword ptr [rsp + 8], xmm1       # 8-byte Spill
	xorps	xmm0, xmm0
	cvtsi2sd	xmm0, dword ptr [rsp + 4]
	xor	ebx, ebx
	xor	eax, eax
	sub	eax, dword ptr [rsp + 4]
	xorps	xmm1, xmm1
	cvtsi2sd	xmm1, eax
	mulsd	xmm1, qword ptr [rip + .LCPI4_6]
	call	extremes
	addsd	xmm0, qword ptr [rsp + 8]       # 8-byte Folded Reload
	movsd	qword ptr [rsp + 8], xmm0       # 8-byte Spill
	sub	ebx, dword ptr [rsp + 4]
	mov	eax, dword ptr [rsp + 4]
	lea	esi, [rax + 2*rax]
	movss	xmm0, dword ptr [rip + .LCPI4_7] # xmm0 = [1.5E+0,0.0E+0,0.0E+0,0.0E+0]
	movsd	xmm1, qword ptr [rip + .LCPI4_8] # xmm1 = [2.25E+0,0.0E+0]
	mov	edi, ebx
	call	mixed
	xorps	xmm0, xmm0
	cvtsi2sd	xmm0, rax
	addsd	xmm0, qword ptr [rsp + 8]       # 8-byte Folded Reload
	cvttsd2si	eax, xmm0
	add	rsp, 64
	pop	rbx
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
