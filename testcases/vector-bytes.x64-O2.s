	.intel_syntax noprefix
	.file	"vector-bytes.c"
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function brighten
.LCPI0_0:
	.long	255                             # 0xff
	.long	255                             # 0xff
	.long	255                             # 0xff
	.long	255                             # 0xff
	.text
	.globl	brighten
	.p2align	4
	.type	brighten,@function
brighten:                               # @brighten
# %bb.0:
	movd	xmm0, edx
	pshufd	xmm2, xmm0, 0                   # xmm2 = xmm0[0,0,0,0]
	movdqu	xmm4, xmmword ptr [rsi]
	pxor	xmm3, xmm3
	movdqa	xmm6, xmm4
	punpcklbw	xmm6, xmm3              # xmm6 = xmm6[0],xmm3[0],xmm6[1],xmm3[1],xmm6[2],xmm3[2],xmm6[3],xmm3[3],xmm6[4],xmm3[4],xmm6[5],xmm3[5],xmm6[6],xmm3[6],xmm6[7],xmm3[7]
	movdqa	xmm8, xmm6
	punpcklwd	xmm8, xmm3              # xmm8 = xmm8[0],xmm3[0],xmm8[1],xmm3[1],xmm8[2],xmm3[2],xmm8[3],xmm3[3]
	punpckhwd	xmm6, xmm3              # xmm6 = xmm6[4],xmm3[4],xmm6[5],xmm3[5],xmm6[6],xmm3[6],xmm6[7],xmm3[7]
	punpckhbw	xmm4, xmm3              # xmm4 = xmm4[8],xmm3[8],xmm4[9],xmm3[9],xmm4[10],xmm3[10],xmm4[11],xmm3[11],xmm4[12],xmm3[12],xmm4[13],xmm3[13],xmm4[14],xmm3[14],xmm4[15],xmm3[15]
	movdqa	xmm7, xmm4
	punpcklwd	xmm7, xmm3              # xmm7 = xmm7[0],xmm3[0],xmm7[1],xmm3[1],xmm7[2],xmm3[2],xmm7[3],xmm3[3]
	punpckhwd	xmm4, xmm3              # xmm4 = xmm4[4],xmm3[4],xmm4[5],xmm3[5],xmm4[6],xmm3[6],xmm4[7],xmm3[7]
	paddd	xmm4, xmm2
	paddd	xmm7, xmm2
	paddd	xmm6, xmm2
	paddd	xmm8, xmm2
	movdqa	xmm0, xmmword ptr [rip + .LCPI0_0] # xmm0 = [255,255,255,255]
	movdqa	xmm5, xmm0
	pcmpgtd	xmm5, xmm8
	pand	xmm8, xmm5
	pcmpeqd	xmm1, xmm1
	pxor	xmm5, xmm1
	por	xmm5, xmm8
	movdqa	xmm8, xmm0
	pcmpgtd	xmm8, xmm6
	pand	xmm6, xmm8
	pxor	xmm8, xmm1
	por	xmm8, xmm6
	movdqa	xmm6, xmm0
	pcmpgtd	xmm6, xmm7
	pand	xmm7, xmm6
	pxor	xmm6, xmm1
	por	xmm6, xmm7
	movdqa	xmm7, xmm0
	pcmpgtd	xmm7, xmm4
	pand	xmm4, xmm7
	pxor	xmm7, xmm1
	por	xmm7, xmm4
	pand	xmm7, xmm0
	pand	xmm6, xmm0
	packuswb	xmm6, xmm7
	pand	xmm8, xmm0
	pand	xmm5, xmm0
	packuswb	xmm5, xmm8
	packuswb	xmm5, xmm6
	movdqu	xmmword ptr [rdi], xmm5
	movdqu	xmm4, xmmword ptr [rsi + 16]
	movdqa	xmm6, xmm4
	punpcklbw	xmm6, xmm3              # xmm6 = xmm6[0],xmm3[0],xmm6[1],xmm3[1],xmm6[2],xmm3[2],xmm6[3],xmm3[3],xmm6[4],xmm3[4],xmm6[5],xmm3[5],xmm6[6],xmm3[6],xmm6[7],xmm3[7]
	movdqa	xmm8, xmm6
	punpcklwd	xmm8, xmm3              # xmm8 = xmm8[0],xmm3[0],xmm8[1],xmm3[1],xmm8[2],xmm3[2],xmm8[3],xmm3[3]
	punpckhwd	xmm6, xmm3              # xmm6 = xmm6[4],xmm3[4],xmm6[5],xmm3[5],xmm6[6],xmm3[6],xmm6[7],xmm3[7]
	punpckhbw	xmm4, xmm3              # xmm4 = xmm4[8],xmm3[8],xmm4[9],xmm3[9],xmm4[10],xmm3[10],xmm4[11],xmm3[11],xmm4[12],xmm3[12],xmm4[13],xmm3[13],xmm4[14],xmm3[14],xmm4[15],xmm3[15]
	movdqa	xmm7, xmm4
	punpcklwd	xmm7, xmm3              # xmm7 = xmm7[0],xmm3[0],xmm7[1],xmm3[1],xmm7[2],xmm3[2],xmm7[3],xmm3[3]
	punpckhwd	xmm4, xmm3              # xmm4 = xmm4[4],xmm3[4],xmm4[5],xmm3[5],xmm4[6],xmm3[6],xmm4[7],xmm3[7]
	paddd	xmm4, xmm2
	paddd	xmm7, xmm2
	paddd	xmm6, xmm2
	paddd	xmm8, xmm2
	movdqa	xmm5, xmm0
	pcmpgtd	xmm5, xmm8
	pand	xmm8, xmm5
	pxor	xmm5, xmm1
	por	xmm5, xmm8
	movdqa	xmm8, xmm0
	pcmpgtd	xmm8, xmm6
	pand	xmm6, xmm8
	pxor	xmm8, xmm1
	por	xmm8, xmm6
	movdqa	xmm6, xmm0
	pcmpgtd	xmm6, xmm7
	pand	xmm7, xmm6
	pxor	xmm6, xmm1
	por	xmm6, xmm7
	movdqa	xmm7, xmm0
	pcmpgtd	xmm7, xmm4
	pand	xmm4, xmm7
	pxor	xmm7, xmm1
	por	xmm7, xmm4
	pand	xmm7, xmm0
	pand	xmm6, xmm0
	packuswb	xmm6, xmm7
	pand	xmm8, xmm0
	pand	xmm5, xmm0
	packuswb	xmm5, xmm8
	packuswb	xmm5, xmm6
	movdqu	xmmword ptr [rdi + 16], xmm5
	movdqu	xmm4, xmmword ptr [rsi + 32]
	movdqa	xmm6, xmm4
	punpcklbw	xmm6, xmm3              # xmm6 = xmm6[0],xmm3[0],xmm6[1],xmm3[1],xmm6[2],xmm3[2],xmm6[3],xmm3[3],xmm6[4],xmm3[4],xmm6[5],xmm3[5],xmm6[6],xmm3[6],xmm6[7],xmm3[7]
	movdqa	xmm8, xmm6
	punpcklwd	xmm8, xmm3              # xmm8 = xmm8[0],xmm3[0],xmm8[1],xmm3[1],xmm8[2],xmm3[2],xmm8[3],xmm3[3]
	punpckhwd	xmm6, xmm3              # xmm6 = xmm6[4],xmm3[4],xmm6[5],xmm3[5],xmm6[6],xmm3[6],xmm6[7],xmm3[7]
	punpckhbw	xmm4, xmm3              # xmm4 = xmm4[8],xmm3[8],xmm4[9],xmm3[9],xmm4[10],xmm3[10],xmm4[11],xmm3[11],xmm4[12],xmm3[12],xmm4[13],xmm3[13],xmm4[14],xmm3[14],xmm4[15],xmm3[15]
	movdqa	xmm7, xmm4
	punpcklwd	xmm7, xmm3              # xmm7 = xmm7[0],xmm3[0],xmm7[1],xmm3[1],xmm7[2],xmm3[2],xmm7[3],xmm3[3]
	punpckhwd	xmm4, xmm3              # xmm4 = xmm4[4],xmm3[4],xmm4[5],xmm3[5],xmm4[6],xmm3[6],xmm4[7],xmm3[7]
	paddd	xmm4, xmm2
	paddd	xmm7, xmm2
	paddd	xmm6, xmm2
	paddd	xmm8, xmm2
	movdqa	xmm5, xmm0
	pcmpgtd	xmm5, xmm8
	pand	xmm8, xmm5
	pxor	xmm5, xmm1
	por	xmm5, xmm8
	movdqa	xmm8, xmm0
	pcmpgtd	xmm8, xmm6
	pand	xmm6, xmm8
	pxor	xmm8, xmm1
	por	xmm8, xmm6
	movdqa	xmm6, xmm0
	pcmpgtd	xmm6, xmm7
	pand	xmm7, xmm6
	pxor	xmm6, xmm1
	por	xmm6, xmm7
	movdqa	xmm7, xmm0
	pcmpgtd	xmm7, xmm4
	pand	xmm4, xmm7
	pxor	xmm7, xmm1
	por	xmm7, xmm4
	pand	xmm7, xmm0
	pand	xmm6, xmm0
	packuswb	xmm6, xmm7
	pand	xmm8, xmm0
	pand	xmm5, xmm0
	packuswb	xmm5, xmm8
	packuswb	xmm5, xmm6
	movdqu	xmmword ptr [rdi + 32], xmm5
	movdqu	xmm4, xmmword ptr [rsi + 48]
	movdqa	xmm5, xmm4
	punpcklbw	xmm5, xmm3              # xmm5 = xmm5[0],xmm3[0],xmm5[1],xmm3[1],xmm5[2],xmm3[2],xmm5[3],xmm3[3],xmm5[4],xmm3[4],xmm5[5],xmm3[5],xmm5[6],xmm3[6],xmm5[7],xmm3[7]
	movdqa	xmm7, xmm5
	punpcklwd	xmm7, xmm3              # xmm7 = xmm7[0],xmm3[0],xmm7[1],xmm3[1],xmm7[2],xmm3[2],xmm7[3],xmm3[3]
	punpckhwd	xmm5, xmm3              # xmm5 = xmm5[4],xmm3[4],xmm5[5],xmm3[5],xmm5[6],xmm3[6],xmm5[7],xmm3[7]
	punpckhbw	xmm4, xmm3              # xmm4 = xmm4[8],xmm3[8],xmm4[9],xmm3[9],xmm4[10],xmm3[10],xmm4[11],xmm3[11],xmm4[12],xmm3[12],xmm4[13],xmm3[13],xmm4[14],xmm3[14],xmm4[15],xmm3[15]
	movdqa	xmm6, xmm4
	punpcklwd	xmm6, xmm3              # xmm6 = xmm6[0],xmm3[0],xmm6[1],xmm3[1],xmm6[2],xmm3[2],xmm6[3],xmm3[3]
	punpckhwd	xmm4, xmm3              # xmm4 = xmm4[4],xmm3[4],xmm4[5],xmm3[5],xmm4[6],xmm3[6],xmm4[7],xmm3[7]
	paddd	xmm4, xmm2
	paddd	xmm6, xmm2
	paddd	xmm5, xmm2
	paddd	xmm7, xmm2
	movdqa	xmm2, xmm0
	pcmpgtd	xmm2, xmm7
	pand	xmm7, xmm2
	pxor	xmm2, xmm1
	por	xmm2, xmm7
	movdqa	xmm3, xmm0
	pcmpgtd	xmm3, xmm5
	pand	xmm5, xmm3
	pxor	xmm3, xmm1
	por	xmm3, xmm5
	movdqa	xmm5, xmm0
	pcmpgtd	xmm5, xmm6
	pand	xmm6, xmm5
	pxor	xmm5, xmm1
	por	xmm5, xmm6
	movdqa	xmm6, xmm0
	pcmpgtd	xmm6, xmm4
	pand	xmm4, xmm6
	pxor	xmm6, xmm1
	por	xmm6, xmm4
	pand	xmm6, xmm0
	pand	xmm5, xmm0
	packuswb	xmm5, xmm6
	pand	xmm3, xmm0
	pand	xmm2, xmm0
	packuswb	xmm2, xmm3
	packuswb	xmm2, xmm5
	movdqu	xmmword ptr [rdi + 48], xmm2
	ret
.Lfunc_end0:
	.size	brighten, .Lfunc_end0-brighten
                                        # -- End function
	.globl	average                         # -- Begin function average
	.p2align	4
	.type	average,@function
average:                                # @average
# %bb.0:
	movdqu	xmm0, xmmword ptr [rsi]
	movdqu	xmm1, xmmword ptr [rsi + 16]
	movdqu	xmm2, xmmword ptr [rdx]
	pavgb	xmm2, xmm0
	movdqu	xmm0, xmmword ptr [rdx + 16]
	pavgb	xmm0, xmm1
	movdqu	xmmword ptr [rdi], xmm2
	movdqu	xmmword ptr [rdi + 16], xmm0
	movdqu	xmm0, xmmword ptr [rsi + 32]
	movdqu	xmm1, xmmword ptr [rsi + 48]
	movdqu	xmm2, xmmword ptr [rdx + 32]
	pavgb	xmm2, xmm0
	movdqu	xmm0, xmmword ptr [rdx + 48]
	pavgb	xmm0, xmm1
	movdqu	xmmword ptr [rdi + 32], xmm2
	movdqu	xmmword ptr [rdi + 48], xmm0
	ret
.Lfunc_end1:
	.size	average, .Lfunc_end1-average
                                        # -- End function
	.globl	total_bytes                     # -- Begin function total_bytes
	.p2align	4
	.type	total_bytes,@function
total_bytes:                            # @total_bytes
# %bb.0:
	movd	xmm1, dword ptr [rdi]           # xmm1 = mem[0],zero,zero,zero
	movd	xmm2, dword ptr [rdi + 4]       # xmm2 = mem[0],zero,zero,zero
	pxor	xmm0, xmm0
	punpcklbw	xmm1, xmm0              # xmm1 = xmm1[0],xmm0[0],xmm1[1],xmm0[1],xmm1[2],xmm0[2],xmm1[3],xmm0[3],xmm1[4],xmm0[4],xmm1[5],xmm0[5],xmm1[6],xmm0[6],xmm1[7],xmm0[7]
	punpcklwd	xmm1, xmm0              # xmm1 = xmm1[0],xmm0[0],xmm1[1],xmm0[1],xmm1[2],xmm0[2],xmm1[3],xmm0[3]
	punpcklbw	xmm2, xmm0              # xmm2 = xmm2[0],xmm0[0],xmm2[1],xmm0[1],xmm2[2],xmm0[2],xmm2[3],xmm0[3],xmm2[4],xmm0[4],xmm2[5],xmm0[5],xmm2[6],xmm0[6],xmm2[7],xmm0[7]
	punpcklwd	xmm2, xmm0              # xmm2 = xmm2[0],xmm0[0],xmm2[1],xmm0[1],xmm2[2],xmm0[2],xmm2[3],xmm0[3]
	movd	xmm4, dword ptr [rdi + 8]       # xmm4 = mem[0],zero,zero,zero
	movd	xmm3, dword ptr [rdi + 12]      # xmm3 = mem[0],zero,zero,zero
	punpcklbw	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1],xmm4[2],xmm0[2],xmm4[3],xmm0[3],xmm4[4],xmm0[4],xmm4[5],xmm0[5],xmm4[6],xmm0[6],xmm4[7],xmm0[7]
	punpcklwd	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1],xmm4[2],xmm0[2],xmm4[3],xmm0[3]
	paddd	xmm4, xmm1
	punpcklbw	xmm3, xmm0              # xmm3 = xmm3[0],xmm0[0],xmm3[1],xmm0[1],xmm3[2],xmm0[2],xmm3[3],xmm0[3],xmm3[4],xmm0[4],xmm3[5],xmm0[5],xmm3[6],xmm0[6],xmm3[7],xmm0[7]
	punpcklwd	xmm3, xmm0              # xmm3 = xmm3[0],xmm0[0],xmm3[1],xmm0[1],xmm3[2],xmm0[2],xmm3[3],xmm0[3]
	paddd	xmm3, xmm2
	movd	xmm5, dword ptr [rdi + 16]      # xmm5 = mem[0],zero,zero,zero
	movd	xmm6, dword ptr [rdi + 20]      # xmm6 = mem[0],zero,zero,zero
	punpcklbw	xmm5, xmm0              # xmm5 = xmm5[0],xmm0[0],xmm5[1],xmm0[1],xmm5[2],xmm0[2],xmm5[3],xmm0[3],xmm5[4],xmm0[4],xmm5[5],xmm0[5],xmm5[6],xmm0[6],xmm5[7],xmm0[7]
	punpcklwd	xmm5, xmm0              # xmm5 = xmm5[0],xmm0[0],xmm5[1],xmm0[1],xmm5[2],xmm0[2],xmm5[3],xmm0[3]
	punpcklbw	xmm6, xmm0              # xmm6 = xmm6[0],xmm0[0],xmm6[1],xmm0[1],xmm6[2],xmm0[2],xmm6[3],xmm0[3],xmm6[4],xmm0[4],xmm6[5],xmm0[5],xmm6[6],xmm0[6],xmm6[7],xmm0[7]
	punpcklwd	xmm6, xmm0              # xmm6 = xmm6[0],xmm0[0],xmm6[1],xmm0[1],xmm6[2],xmm0[2],xmm6[3],xmm0[3]
	movd	xmm2, dword ptr [rdi + 24]      # xmm2 = mem[0],zero,zero,zero
	movd	xmm1, dword ptr [rdi + 28]      # xmm1 = mem[0],zero,zero,zero
	punpcklbw	xmm2, xmm0              # xmm2 = xmm2[0],xmm0[0],xmm2[1],xmm0[1],xmm2[2],xmm0[2],xmm2[3],xmm0[3],xmm2[4],xmm0[4],xmm2[5],xmm0[5],xmm2[6],xmm0[6],xmm2[7],xmm0[7]
	punpcklwd	xmm2, xmm0              # xmm2 = xmm2[0],xmm0[0],xmm2[1],xmm0[1],xmm2[2],xmm0[2],xmm2[3],xmm0[3]
	paddd	xmm2, xmm5
	paddd	xmm2, xmm4
	punpcklbw	xmm1, xmm0              # xmm1 = xmm1[0],xmm0[0],xmm1[1],xmm0[1],xmm1[2],xmm0[2],xmm1[3],xmm0[3],xmm1[4],xmm0[4],xmm1[5],xmm0[5],xmm1[6],xmm0[6],xmm1[7],xmm0[7]
	punpcklwd	xmm1, xmm0              # xmm1 = xmm1[0],xmm0[0],xmm1[1],xmm0[1],xmm1[2],xmm0[2],xmm1[3],xmm0[3]
	paddd	xmm1, xmm6
	paddd	xmm1, xmm3
	movd	xmm3, dword ptr [rdi + 32]      # xmm3 = mem[0],zero,zero,zero
	movd	xmm4, dword ptr [rdi + 36]      # xmm4 = mem[0],zero,zero,zero
	punpcklbw	xmm3, xmm0              # xmm3 = xmm3[0],xmm0[0],xmm3[1],xmm0[1],xmm3[2],xmm0[2],xmm3[3],xmm0[3],xmm3[4],xmm0[4],xmm3[5],xmm0[5],xmm3[6],xmm0[6],xmm3[7],xmm0[7]
	punpcklwd	xmm3, xmm0              # xmm3 = xmm3[0],xmm0[0],xmm3[1],xmm0[1],xmm3[2],xmm0[2],xmm3[3],xmm0[3]
	punpcklbw	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1],xmm4[2],xmm0[2],xmm4[3],xmm0[3],xmm4[4],xmm0[4],xmm4[5],xmm0[5],xmm4[6],xmm0[6],xmm4[7],xmm0[7]
	punpcklwd	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1],xmm4[2],xmm0[2],xmm4[3],xmm0[3]
	movd	xmm5, dword ptr [rdi + 40]      # xmm5 = mem[0],zero,zero,zero
	movd	xmm6, dword ptr [rdi + 44]      # xmm6 = mem[0],zero,zero,zero
	punpcklbw	xmm5, xmm0              # xmm5 = xmm5[0],xmm0[0],xmm5[1],xmm0[1],xmm5[2],xmm0[2],xmm5[3],xmm0[3],xmm5[4],xmm0[4],xmm5[5],xmm0[5],xmm5[6],xmm0[6],xmm5[7],xmm0[7]
	punpcklwd	xmm5, xmm0              # xmm5 = xmm5[0],xmm0[0],xmm5[1],xmm0[1],xmm5[2],xmm0[2],xmm5[3],xmm0[3]
	paddd	xmm5, xmm3
	punpcklbw	xmm6, xmm0              # xmm6 = xmm6[0],xmm0[0],xmm6[1],xmm0[1],xmm6[2],xmm0[2],xmm6[3],xmm0[3],xmm6[4],xmm0[4],xmm6[5],xmm0[5],xmm6[6],xmm0[6],xmm6[7],xmm0[7]
	punpcklwd	xmm6, xmm0              # xmm6 = xmm6[0],xmm0[0],xmm6[1],xmm0[1],xmm6[2],xmm0[2],xmm6[3],xmm0[3]
	paddd	xmm6, xmm4
	movd	xmm3, dword ptr [rdi + 48]      # xmm3 = mem[0],zero,zero,zero
	movd	xmm4, dword ptr [rdi + 52]      # xmm4 = mem[0],zero,zero,zero
	punpcklbw	xmm3, xmm0              # xmm3 = xmm3[0],xmm0[0],xmm3[1],xmm0[1],xmm3[2],xmm0[2],xmm3[3],xmm0[3],xmm3[4],xmm0[4],xmm3[5],xmm0[5],xmm3[6],xmm0[6],xmm3[7],xmm0[7]
	punpcklwd	xmm3, xmm0              # xmm3 = xmm3[0],xmm0[0],xmm3[1],xmm0[1],xmm3[2],xmm0[2],xmm3[3],xmm0[3]
	paddd	xmm3, xmm5
	paddd	xmm3, xmm2
	punpcklbw	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1],xmm4[2],xmm0[2],xmm4[3],xmm0[3],xmm4[4],xmm0[4],xmm4[5],xmm0[5],xmm4[6],xmm0[6],xmm4[7],xmm0[7]
	punpcklwd	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1],xmm4[2],xmm0[2],xmm4[3],xmm0[3]
	paddd	xmm4, xmm6
	paddd	xmm4, xmm1
	movd	xmm1, dword ptr [rdi + 56]      # xmm1 = mem[0],zero,zero,zero
	movd	xmm2, dword ptr [rdi + 60]      # xmm2 = mem[0],zero,zero,zero
	punpcklbw	xmm1, xmm0              # xmm1 = xmm1[0],xmm0[0],xmm1[1],xmm0[1],xmm1[2],xmm0[2],xmm1[3],xmm0[3],xmm1[4],xmm0[4],xmm1[5],xmm0[5],xmm1[6],xmm0[6],xmm1[7],xmm0[7]
	punpcklwd	xmm1, xmm0              # xmm1 = xmm1[0],xmm0[0],xmm1[1],xmm0[1],xmm1[2],xmm0[2],xmm1[3],xmm0[3]
	paddd	xmm1, xmm3
	punpcklbw	xmm2, xmm0              # xmm2 = xmm2[0],xmm0[0],xmm2[1],xmm0[1],xmm2[2],xmm0[2],xmm2[3],xmm0[3],xmm2[4],xmm0[4],xmm2[5],xmm0[5],xmm2[6],xmm0[6],xmm2[7],xmm0[7]
	punpcklwd	xmm2, xmm0              # xmm2 = xmm2[0],xmm0[0],xmm2[1],xmm0[1],xmm2[2],xmm0[2],xmm2[3],xmm0[3]
	paddd	xmm2, xmm4
	paddd	xmm2, xmm1
	pshufd	xmm0, xmm2, 238                 # xmm0 = xmm2[2,3,2,3]
	paddd	xmm0, xmm2
	pshufd	xmm1, xmm0, 85                  # xmm1 = xmm0[1,1,1,1]
	paddd	xmm1, xmm0
	movd	eax, xmm1
	ret
.Lfunc_end2:
	.size	total_bytes, .Lfunc_end2-total_bytes
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function count_equal
.LCPI3_0:
	.long	1                               # 0x1
	.long	1                               # 0x1
	.long	1                               # 0x1
	.long	1                               # 0x1
	.text
	.globl	count_equal
	.p2align	4
	.type	count_equal,@function
count_equal:                            # @count_equal
# %bb.0:
	movd	xmm0, esi
	punpcklbw	xmm0, xmm0              # xmm0 = xmm0[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	pshuflw	xmm0, xmm0, 0                   # xmm0 = xmm0[0,0,0,0,4,5,6,7]
	movd	xmm3, dword ptr [rdi]           # xmm3 = mem[0],zero,zero,zero
	movd	xmm2, dword ptr [rdi + 4]       # xmm2 = mem[0],zero,zero,zero
	pcmpeqb	xmm3, xmm0
	punpcklbw	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3]
	movdqa	xmm1, xmmword ptr [rip + .LCPI3_0] # xmm1 = [1,1,1,1]
	pand	xmm3, xmm1
	pcmpeqb	xmm2, xmm0
	punpcklbw	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3]
	pand	xmm2, xmm1
	movd	xmm5, dword ptr [rdi + 8]       # xmm5 = mem[0],zero,zero,zero
	movd	xmm4, dword ptr [rdi + 12]      # xmm4 = mem[0],zero,zero,zero
	pcmpeqb	xmm5, xmm0
	punpcklbw	xmm5, xmm5              # xmm5 = xmm5[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm5, xmm5              # xmm5 = xmm5[0,0,1,1,2,2,3,3]
	pand	xmm5, xmm1
	paddd	xmm5, xmm3
	pcmpeqb	xmm4, xmm0
	punpcklbw	xmm4, xmm4              # xmm4 = xmm4[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm4, xmm4              # xmm4 = xmm4[0,0,1,1,2,2,3,3]
	pand	xmm4, xmm1
	paddd	xmm4, xmm2
	movd	xmm7, dword ptr [rdi + 16]      # xmm7 = mem[0],zero,zero,zero
	movd	xmm6, dword ptr [rdi + 20]      # xmm6 = mem[0],zero,zero,zero
	pcmpeqb	xmm7, xmm0
	punpcklbw	xmm7, xmm7              # xmm7 = xmm7[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm7, xmm7              # xmm7 = xmm7[0,0,1,1,2,2,3,3]
	pand	xmm7, xmm1
	pcmpeqb	xmm6, xmm0
	punpcklbw	xmm6, xmm6              # xmm6 = xmm6[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm6, xmm6              # xmm6 = xmm6[0,0,1,1,2,2,3,3]
	pand	xmm6, xmm1
	movd	xmm3, dword ptr [rdi + 24]      # xmm3 = mem[0],zero,zero,zero
	movd	xmm2, dword ptr [rdi + 28]      # xmm2 = mem[0],zero,zero,zero
	pcmpeqb	xmm3, xmm0
	punpcklbw	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3]
	pand	xmm3, xmm1
	paddd	xmm3, xmm7
	paddd	xmm3, xmm5
	pcmpeqb	xmm2, xmm0
	punpcklbw	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3]
	pand	xmm2, xmm1
	paddd	xmm2, xmm6
	paddd	xmm2, xmm4
	movd	xmm6, dword ptr [rdi + 32]      # xmm6 = mem[0],zero,zero,zero
	movd	xmm4, dword ptr [rdi + 36]      # xmm4 = mem[0],zero,zero,zero
	pcmpeqb	xmm6, xmm0
	punpcklbw	xmm6, xmm6              # xmm6 = xmm6[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm6, xmm6              # xmm6 = xmm6[0,0,1,1,2,2,3,3]
	pand	xmm6, xmm1
	pcmpeqb	xmm4, xmm0
	punpcklbw	xmm4, xmm4              # xmm4 = xmm4[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm4, xmm4              # xmm4 = xmm4[0,0,1,1,2,2,3,3]
	pand	xmm4, xmm1
	movd	xmm7, dword ptr [rdi + 40]      # xmm7 = mem[0],zero,zero,zero
	movd	xmm5, dword ptr [rdi + 44]      # xmm5 = mem[0],zero,zero,zero
	pcmpeqb	xmm7, xmm0
	punpcklbw	xmm7, xmm7              # xmm7 = xmm7[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm7, xmm7              # xmm7 = xmm7[0,0,1,1,2,2,3,3]
	pand	xmm7, xmm1
	paddd	xmm7, xmm6
	pcmpeqb	xmm5, xmm0
	punpcklbw	xmm5, xmm5              # xmm5 = xmm5[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm5, xmm5              # xmm5 = xmm5[0,0,1,1,2,2,3,3]
	pand	xmm5, xmm1
	paddd	xmm5, xmm4
	movd	xmm6, dword ptr [rdi + 48]      # xmm6 = mem[0],zero,zero,zero
	movd	xmm4, dword ptr [rdi + 52]      # xmm4 = mem[0],zero,zero,zero
	pcmpeqb	xmm6, xmm0
	punpcklbw	xmm6, xmm6              # xmm6 = xmm6[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm6, xmm6              # xmm6 = xmm6[0,0,1,1,2,2,3,3]
	pand	xmm6, xmm1
	paddd	xmm6, xmm7
	paddd	xmm6, xmm3
	pcmpeqb	xmm4, xmm0
	punpcklbw	xmm4, xmm4              # xmm4 = xmm4[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm4, xmm4              # xmm4 = xmm4[0,0,1,1,2,2,3,3]
	pand	xmm4, xmm1
	paddd	xmm4, xmm5
	paddd	xmm4, xmm2
	movd	xmm2, dword ptr [rdi + 56]      # xmm2 = mem[0],zero,zero,zero
	movd	xmm3, dword ptr [rdi + 60]      # xmm3 = mem[0],zero,zero,zero
	pcmpeqb	xmm2, xmm0
	punpcklbw	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3]
	pand	xmm2, xmm1
	paddd	xmm2, xmm6
	pcmpeqb	xmm3, xmm0
	punpcklbw	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7]
	punpcklwd	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3]
	pand	xmm3, xmm1
	paddd	xmm3, xmm4
	paddd	xmm3, xmm2
	pshufd	xmm0, xmm3, 238                 # xmm0 = xmm3[2,3,2,3]
	paddd	xmm0, xmm3
	pshufd	xmm1, xmm0, 85                  # xmm1 = xmm0[1,1,1,1]
	paddd	xmm1, xmm0
	movd	eax, xmm1
	ret
.Lfunc_end3:
	.size	count_equal, .Lfunc_end3-count_equal
                                        # -- End function
	.globl	largest                         # -- Begin function largest
	.p2align	4
	.type	largest,@function
largest:                                # @largest
# %bb.0:
	movdqu	xmm0, xmmword ptr [rdi]
	movdqu	xmm1, xmmword ptr [rdi + 16]
	movdqu	xmm2, xmmword ptr [rdi + 32]
	pmaxub	xmm2, xmm0
	movdqu	xmm0, xmmword ptr [rdi + 48]
	pmaxub	xmm0, xmm1
	pmaxub	xmm0, xmm2
	pshufd	xmm1, xmm0, 238                 # xmm1 = xmm0[2,3,2,3]
	pmaxub	xmm1, xmm0
	pshufd	xmm0, xmm1, 85                  # xmm0 = xmm1[1,1,1,1]
	pmaxub	xmm0, xmm1
	movdqa	xmm1, xmm0
	psrld	xmm1, 16
	pmaxub	xmm1, xmm0
	movdqa	xmm0, xmm1
	psrlw	xmm0, 8
	pmaxub	xmm0, xmm1
	movd	eax, xmm0
                                        # kill: def $al killed $al killed $eax
	ret
.Lfunc_end4:
	.size	largest, .Lfunc_end4-largest
                                        # -- End function
	.globl	mix16                           # -- Begin function mix16
	.p2align	4
	.type	mix16,@function
mix16:                                  # @mix16
# %bb.0:
	movdqu	xmm1, xmmword ptr [rsi]
	movdqu	xmm2, xmmword ptr [rsi + 16]
	movdqu	xmm3, xmmword ptr [rdx]
	movdqu	xmm4, xmmword ptr [rdx + 16]
	pcmpeqd	xmm0, xmm0
	movdqa	xmm5, xmm3
	psubw	xmm5, xmm0
	pmullw	xmm5, xmm1
	movdqa	xmm1, xmm4
	psubw	xmm1, xmm0
	pmullw	xmm1, xmm2
	psraw	xmm3, 2
	psubw	xmm5, xmm3
	psraw	xmm4, 2
	psubw	xmm1, xmm4
	movdqu	xmmword ptr [rdi], xmm5
	movdqu	xmmword ptr [rdi + 16], xmm1
	movdqu	xmm1, xmmword ptr [rsi + 32]
	movdqu	xmm2, xmmword ptr [rsi + 48]
	movdqu	xmm3, xmmword ptr [rdx + 32]
	movdqu	xmm4, xmmword ptr [rdx + 48]
	movdqa	xmm5, xmm3
	psubw	xmm5, xmm0
	pmullw	xmm5, xmm1
	movdqa	xmm1, xmm4
	psubw	xmm1, xmm0
	pmullw	xmm1, xmm2
	psraw	xmm3, 2
	psubw	xmm5, xmm3
	psraw	xmm4, 2
	psubw	xmm1, xmm4
	movdqu	xmmword ptr [rdi + 32], xmm5
	movdqu	xmmword ptr [rdi + 48], xmm1
	movdqu	xmm1, xmmword ptr [rsi + 64]
	movdqu	xmm2, xmmword ptr [rsi + 80]
	movdqu	xmm3, xmmword ptr [rdx + 64]
	movdqu	xmm4, xmmword ptr [rdx + 80]
	movdqa	xmm5, xmm3
	psubw	xmm5, xmm0
	pmullw	xmm5, xmm1
	movdqa	xmm1, xmm4
	psubw	xmm1, xmm0
	pmullw	xmm1, xmm2
	psraw	xmm3, 2
	psubw	xmm5, xmm3
	psraw	xmm4, 2
	psubw	xmm1, xmm4
	movdqu	xmmword ptr [rdi + 64], xmm5
	movdqu	xmmword ptr [rdi + 80], xmm1
	movdqu	xmm1, xmmword ptr [rsi + 96]
	movdqu	xmm2, xmmword ptr [rsi + 112]
	movdqu	xmm3, xmmword ptr [rdx + 96]
	movdqu	xmm4, xmmword ptr [rdx + 112]
	movdqa	xmm5, xmm3
	psubw	xmm5, xmm0
	pmullw	xmm5, xmm1
	movdqa	xmm1, xmm4
	psubw	xmm1, xmm0
	pmullw	xmm1, xmm2
	psraw	xmm3, 2
	psubw	xmm5, xmm3
	psraw	xmm4, 2
	psubw	xmm1, xmm4
	movdqu	xmmword ptr [rdi + 96], xmm5
	movdqu	xmmword ptr [rdi + 112], xmm1
	ret
.Lfunc_end5:
	.size	mix16, .Lfunc_end5-mix16
                                        # -- End function
	.globl	total_shorts                    # -- Begin function total_shorts
	.p2align	4
	.type	total_shorts,@function
total_shorts:                           # @total_shorts
# %bb.0:
	movq	xmm0, qword ptr [rdi]           # xmm0 = mem[0],zero
	movq	xmm1, qword ptr [rdi + 8]       # xmm1 = mem[0],zero
	punpcklwd	xmm0, xmm0              # xmm0 = xmm0[0,0,1,1,2,2,3,3]
	psrad	xmm0, 16
	punpcklwd	xmm1, xmm1              # xmm1 = xmm1[0,0,1,1,2,2,3,3]
	psrad	xmm1, 16
	movq	xmm2, qword ptr [rdi + 16]      # xmm2 = mem[0],zero
	movq	xmm3, qword ptr [rdi + 24]      # xmm3 = mem[0],zero
	punpcklwd	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3]
	psrad	xmm2, 16
	paddd	xmm2, xmm0
	punpcklwd	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3]
	psrad	xmm3, 16
	paddd	xmm3, xmm1
	movq	xmm0, qword ptr [rdi + 32]      # xmm0 = mem[0],zero
	movq	xmm1, qword ptr [rdi + 40]      # xmm1 = mem[0],zero
	punpcklwd	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1],xmm4[2],xmm0[2],xmm4[3],xmm0[3]
	psrad	xmm4, 16
	punpcklwd	xmm5, xmm1              # xmm5 = xmm5[0],xmm1[0],xmm5[1],xmm1[1],xmm5[2],xmm1[2],xmm5[3],xmm1[3]
	psrad	xmm5, 16
	movq	xmm0, qword ptr [rdi + 48]      # xmm0 = mem[0],zero
	movq	xmm1, qword ptr [rdi + 56]      # xmm1 = mem[0],zero
	punpcklwd	xmm0, xmm0              # xmm0 = xmm0[0,0,1,1,2,2,3,3]
	psrad	xmm0, 16
	paddd	xmm0, xmm4
	paddd	xmm0, xmm2
	punpcklwd	xmm1, xmm1              # xmm1 = xmm1[0,0,1,1,2,2,3,3]
	psrad	xmm1, 16
	paddd	xmm1, xmm5
	paddd	xmm1, xmm3
	movq	xmm2, qword ptr [rdi + 64]      # xmm2 = mem[0],zero
	movq	xmm3, qword ptr [rdi + 72]      # xmm3 = mem[0],zero
	punpcklwd	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3]
	psrad	xmm2, 16
	punpcklwd	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3]
	psrad	xmm3, 16
	movq	xmm4, qword ptr [rdi + 80]      # xmm4 = mem[0],zero
	movq	xmm5, qword ptr [rdi + 88]      # xmm5 = mem[0],zero
	punpcklwd	xmm4, xmm4              # xmm4 = xmm4[0,0,1,1,2,2,3,3]
	psrad	xmm4, 16
	paddd	xmm4, xmm2
	punpcklwd	xmm2, xmm5              # xmm2 = xmm2[0],xmm5[0],xmm2[1],xmm5[1],xmm2[2],xmm5[2],xmm2[3],xmm5[3]
	psrad	xmm2, 16
	paddd	xmm2, xmm3
	movq	xmm3, qword ptr [rdi + 96]      # xmm3 = mem[0],zero
	movq	xmm5, qword ptr [rdi + 104]     # xmm5 = mem[0],zero
	punpcklwd	xmm3, xmm3              # xmm3 = xmm3[0,0,1,1,2,2,3,3]
	psrad	xmm3, 16
	paddd	xmm3, xmm4
	paddd	xmm3, xmm0
	punpcklwd	xmm0, xmm5              # xmm0 = xmm0[0],xmm5[0],xmm0[1],xmm5[1],xmm0[2],xmm5[2],xmm0[3],xmm5[3]
	psrad	xmm0, 16
	paddd	xmm0, xmm2
	paddd	xmm0, xmm1
	movq	xmm1, qword ptr [rdi + 112]     # xmm1 = mem[0],zero
	movq	xmm2, qword ptr [rdi + 120]     # xmm2 = mem[0],zero
	punpcklwd	xmm1, xmm1              # xmm1 = xmm1[0,0,1,1,2,2,3,3]
	psrad	xmm1, 16
	paddd	xmm1, xmm3
	punpcklwd	xmm2, xmm2              # xmm2 = xmm2[0,0,1,1,2,2,3,3]
	psrad	xmm2, 16
	paddd	xmm2, xmm0
	paddd	xmm2, xmm1
	pshufd	xmm0, xmm2, 238                 # xmm0 = xmm2[2,3,2,3]
	paddd	xmm0, xmm2
	pshufd	xmm1, xmm0, 85                  # xmm1 = xmm0[1,1,1,1]
	paddd	xmm1, xmm0
	movd	eax, xmm1
	ret
.Lfunc_end6:
	.size	total_shorts, .Lfunc_end6-total_shorts
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbp
	push	r15
	push	r14
	push	r12
	push	rbx
	sub	rsp, 656
	mov	dword ptr [rsp + 12], 29
	mov	ax, 100
	mov	cl, -1
	xor	edx, edx
	.p2align	4
.LBB7_1:                                # =>This Inner Loop Header: Depth=1
	mov	esi, dword ptr [rsp + 12]
	imul	esi, edx
	mov	byte ptr [rsp + rdx + 80], sil
	mov	byte ptr [rsp + rdx + 16], cl
	mov	esi, dword ptr [rsp + 12]
	imul	esi, edx
	add	esi, -900
	mov	word ptr [rsp + 2*rdx + 272], si
	mov	word ptr [rsp + 2*rdx + 144], ax
	inc	rdx
	add	eax, -7
	add	cl, -3
	cmp	rdx, 64
	jne	.LBB7_1
# %bb.2:
	lea	r15, [rsp + 464]
	lea	rbx, [rsp + 80]
	mov	rdi, r15
	mov	rsi, rbx
	mov	edx, 90
	call	brighten
	lea	r12, [rsp + 400]
	lea	rdx, [rsp + 16]
	mov	rdi, r12
	mov	rsi, rbx
	call	average
	lea	r14, [rsp + 528]
	lea	rsi, [rsp + 272]
	lea	rdx, [rsp + 144]
	mov	rdi, r14
	call	mix16
	mov	rdi, r15
	call	total_bytes
	mov	ebp, eax
	mov	rdi, r12
	call	total_bytes
                                        # kill: def $eax killed $eax def $rax
	lea	r15d, [rax + 2*rax]
	add	r15d, ebp
	mov	rdi, rbx
	mov	esi, 29
	call	count_equal
	imul	ebp, eax, 1000
	mov	rdi, rbx
	call	largest
	movzx	ebx, al
	add	ebx, r15d
	add	ebx, ebp
	mov	rdi, r14
	call	total_shorts
	add	eax, ebx
	cdqe
	imul	rcx, rax, 175916583
	mov	rdx, rcx
	shr	rdx, 63
	sar	rcx, 44
	add	ecx, edx
	imul	ecx, ecx, 100003
	sub	eax, ecx
                                        # kill: def $eax killed $eax killed $rax
	add	rsp, 656
	pop	rbx
	pop	r12
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end7:
	.size	main, .Lfunc_end7-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
