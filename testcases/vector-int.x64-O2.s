	.intel_syntax noprefix
	.file	"vector-int.c"
	.text
	.globl	dot                             # -- Begin function dot
	.p2align	4
	.type	dot,@function
dot:                                    # @dot
# %bb.0:
	movdqu	xmm1, xmmword ptr [rdi]
	movdqu	xmm3, xmmword ptr [rdi + 16]
	movdqu	xmm4, xmmword ptr [rdi + 32]
	movdqu	xmm2, xmmword ptr [rdi + 48]
	movdqu	xmm5, xmmword ptr [rsi]
	movdqu	xmm6, xmmword ptr [rsi + 16]
	movdqu	xmm7, xmmword ptr [rsi + 32]
	movdqu	xmm0, xmmword ptr [rsi + 48]
	pshufd	xmm8, xmm5, 245                 # xmm8 = xmm5[1,1,3,3]
	pmuludq	xmm5, xmm1
	pshufd	xmm5, xmm5, 232                 # xmm5 = xmm5[0,2,2,3]
	pshufd	xmm1, xmm1, 245                 # xmm1 = xmm1[1,1,3,3]
	pmuludq	xmm1, xmm8
	pshufd	xmm1, xmm1, 232                 # xmm1 = xmm1[0,2,2,3]
	punpckldq	xmm5, xmm1              # xmm5 = xmm5[0],xmm1[0],xmm5[1],xmm1[1]
	pshufd	xmm1, xmm6, 245                 # xmm1 = xmm6[1,1,3,3]
	pmuludq	xmm6, xmm3
	pshufd	xmm6, xmm6, 232                 # xmm6 = xmm6[0,2,2,3]
	pshufd	xmm3, xmm3, 245                 # xmm3 = xmm3[1,1,3,3]
	pmuludq	xmm3, xmm1
	pshufd	xmm1, xmm3, 232                 # xmm1 = xmm3[0,2,2,3]
	punpckldq	xmm6, xmm1              # xmm6 = xmm6[0],xmm1[0],xmm6[1],xmm1[1]
	pshufd	xmm3, xmm7, 245                 # xmm3 = xmm7[1,1,3,3]
	pmuludq	xmm7, xmm4
	pshufd	xmm1, xmm7, 232                 # xmm1 = xmm7[0,2,2,3]
	pshufd	xmm4, xmm4, 245                 # xmm4 = xmm4[1,1,3,3]
	pmuludq	xmm4, xmm3
	pshufd	xmm3, xmm4, 232                 # xmm3 = xmm4[0,2,2,3]
	punpckldq	xmm1, xmm3              # xmm1 = xmm1[0],xmm3[0],xmm1[1],xmm3[1]
	paddd	xmm1, xmm5
	pshufd	xmm3, xmm0, 245                 # xmm3 = xmm0[1,1,3,3]
	pmuludq	xmm0, xmm2
	pshufd	xmm0, xmm0, 232                 # xmm0 = xmm0[0,2,2,3]
	pshufd	xmm2, xmm2, 245                 # xmm2 = xmm2[1,1,3,3]
	pmuludq	xmm2, xmm3
	pshufd	xmm2, xmm2, 232                 # xmm2 = xmm2[0,2,2,3]
	punpckldq	xmm0, xmm2              # xmm0 = xmm0[0],xmm2[0],xmm0[1],xmm2[1]
	paddd	xmm0, xmm6
	movdqu	xmm2, xmmword ptr [rdi + 64]
	movdqu	xmm4, xmmword ptr [rdi + 80]
	movdqu	xmm3, xmmword ptr [rsi + 64]
	movdqu	xmm5, xmmword ptr [rsi + 80]
	pshufd	xmm6, xmm3, 245                 # xmm6 = xmm3[1,1,3,3]
	pmuludq	xmm3, xmm2
	pshufd	xmm7, xmm3, 232                 # xmm7 = xmm3[0,2,2,3]
	pshufd	xmm2, xmm2, 245                 # xmm2 = xmm2[1,1,3,3]
	pmuludq	xmm2, xmm6
	pshufd	xmm2, xmm2, 232                 # xmm2 = xmm2[0,2,2,3]
	punpckldq	xmm7, xmm2              # xmm7 = xmm7[0],xmm2[0],xmm7[1],xmm2[1]
	pshufd	xmm2, xmm5, 245                 # xmm2 = xmm5[1,1,3,3]
	pmuludq	xmm5, xmm4
	pshufd	xmm3, xmm5, 232                 # xmm3 = xmm5[0,2,2,3]
	pshufd	xmm4, xmm4, 245                 # xmm4 = xmm4[1,1,3,3]
	pmuludq	xmm4, xmm2
	pshufd	xmm2, xmm4, 232                 # xmm2 = xmm4[0,2,2,3]
	punpckldq	xmm3, xmm2              # xmm3 = xmm3[0],xmm2[0],xmm3[1],xmm2[1]
	movdqu	xmm4, xmmword ptr [rdi + 96]
	movdqu	xmm5, xmmword ptr [rdi + 112]
	movdqu	xmm2, xmmword ptr [rsi + 96]
	movdqu	xmm6, xmmword ptr [rsi + 112]
	pshufd	xmm8, xmm2, 245                 # xmm8 = xmm2[1,1,3,3]
	pmuludq	xmm2, xmm4
	pshufd	xmm2, xmm2, 232                 # xmm2 = xmm2[0,2,2,3]
	pshufd	xmm4, xmm4, 245                 # xmm4 = xmm4[1,1,3,3]
	pmuludq	xmm4, xmm8
	pshufd	xmm4, xmm4, 232                 # xmm4 = xmm4[0,2,2,3]
	punpckldq	xmm2, xmm4              # xmm2 = xmm2[0],xmm4[0],xmm2[1],xmm4[1]
	paddd	xmm2, xmm7
	paddd	xmm2, xmm1
	pshufd	xmm4, xmm6, 245                 # xmm4 = xmm6[1,1,3,3]
	pmuludq	xmm6, xmm5
	pshufd	xmm1, xmm6, 232                 # xmm1 = xmm6[0,2,2,3]
	pshufd	xmm5, xmm5, 245                 # xmm5 = xmm5[1,1,3,3]
	pmuludq	xmm5, xmm4
	pshufd	xmm4, xmm5, 232                 # xmm4 = xmm5[0,2,2,3]
	punpckldq	xmm1, xmm4              # xmm1 = xmm1[0],xmm4[0],xmm1[1],xmm4[1]
	paddd	xmm1, xmm3
	paddd	xmm1, xmm0
	movdqu	xmm0, xmmword ptr [rdi + 128]
	movdqu	xmm3, xmmword ptr [rdi + 144]
	movdqu	xmm4, xmmword ptr [rsi + 128]
	movdqu	xmm5, xmmword ptr [rsi + 144]
	pshufd	xmm6, xmm4, 245                 # xmm6 = xmm4[1,1,3,3]
	pmuludq	xmm4, xmm0
	pshufd	xmm4, xmm4, 232                 # xmm4 = xmm4[0,2,2,3]
	pshufd	xmm0, xmm0, 245                 # xmm0 = xmm0[1,1,3,3]
	pmuludq	xmm0, xmm6
	pshufd	xmm0, xmm0, 232                 # xmm0 = xmm0[0,2,2,3]
	punpckldq	xmm4, xmm0              # xmm4 = xmm4[0],xmm0[0],xmm4[1],xmm0[1]
	paddd	xmm4, xmm2
	pshufd	xmm0, xmm5, 245                 # xmm0 = xmm5[1,1,3,3]
	pmuludq	xmm5, xmm3
	pshufd	xmm2, xmm5, 232                 # xmm2 = xmm5[0,2,2,3]
	pshufd	xmm3, xmm3, 245                 # xmm3 = xmm3[1,1,3,3]
	pmuludq	xmm3, xmm0
	pshufd	xmm0, xmm3, 232                 # xmm0 = xmm3[0,2,2,3]
	punpckldq	xmm2, xmm0              # xmm2 = xmm2[0],xmm0[0],xmm2[1],xmm0[1]
	paddd	xmm2, xmm1
	paddd	xmm2, xmm4
	pshufd	xmm0, xmm2, 238                 # xmm0 = xmm2[2,3,2,3]
	paddd	xmm0, xmm2
	pshufd	xmm1, xmm0, 85                  # xmm1 = xmm0[1,1,1,1]
	paddd	xmm1, xmm0
	movd	eax, xmm1
	ret
.Lfunc_end0:
	.size	dot, .Lfunc_end0-dot
                                        # -- End function
	.globl	largest                         # -- Begin function largest
	.p2align	4
	.type	largest,@function
largest:                                # @largest
# %bb.0:
	movd	xmm0, dword ptr [rdi]           # xmm0 = mem[0],zero,zero,zero
	pshufd	xmm0, xmm0, 0                   # xmm0 = xmm0[0,0,0,0]
	movdqu	xmm1, xmmword ptr [rdi]
	movdqu	xmm2, xmmword ptr [rdi + 16]
	movdqu	xmm3, xmmword ptr [rdi + 32]
	movdqu	xmm4, xmmword ptr [rdi + 48]
	movdqa	xmm5, xmm1
	pcmpgtd	xmm5, xmm0
	pand	xmm1, xmm5
	pandn	xmm5, xmm0
	por	xmm5, xmm1
	movdqa	xmm1, xmm2
	pcmpgtd	xmm1, xmm0
	pand	xmm2, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm2
	movdqa	xmm0, xmm3
	pcmpgtd	xmm0, xmm5
	pand	xmm3, xmm0
	pandn	xmm0, xmm5
	por	xmm0, xmm3
	movdqa	xmm2, xmm4
	pcmpgtd	xmm2, xmm1
	pand	xmm4, xmm2
	pandn	xmm2, xmm1
	por	xmm2, xmm4
	movdqu	xmm1, xmmword ptr [rdi + 64]
	movdqu	xmm3, xmmword ptr [rdi + 80]
	movdqa	xmm4, xmm1
	pcmpgtd	xmm4, xmm0
	pand	xmm1, xmm4
	pandn	xmm4, xmm0
	por	xmm4, xmm1
	movdqa	xmm0, xmm3
	pcmpgtd	xmm0, xmm2
	pand	xmm3, xmm0
	pandn	xmm0, xmm2
	por	xmm0, xmm3
	movdqu	xmm1, xmmword ptr [rdi + 96]
	movdqu	xmm2, xmmword ptr [rdi + 112]
	movdqa	xmm3, xmm1
	pcmpgtd	xmm3, xmm4
	pand	xmm1, xmm3
	pandn	xmm3, xmm4
	por	xmm3, xmm1
	movdqa	xmm1, xmm2
	pcmpgtd	xmm1, xmm0
	pand	xmm2, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm2
	movdqu	xmm0, xmmword ptr [rdi + 128]
	movdqu	xmm2, xmmword ptr [rdi + 144]
	movdqa	xmm4, xmm0
	pcmpgtd	xmm4, xmm3
	pand	xmm0, xmm4
	pandn	xmm4, xmm3
	por	xmm4, xmm0
	movdqa	xmm0, xmm2
	pcmpgtd	xmm0, xmm1
	pand	xmm2, xmm0
	pandn	xmm0, xmm1
	por	xmm0, xmm2
	movdqa	xmm1, xmm4
	pcmpgtd	xmm1, xmm0
	pand	xmm4, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm4
	pshufd	xmm0, xmm1, 238                 # xmm0 = xmm1[2,3,2,3]
	movdqa	xmm2, xmm1
	pcmpgtd	xmm2, xmm0
	pand	xmm1, xmm2
	pandn	xmm2, xmm0
	por	xmm2, xmm1
	pshufd	xmm0, xmm2, 85                  # xmm0 = xmm2[1,1,1,1]
	movdqa	xmm1, xmm2
	pcmpgtd	xmm1, xmm0
	pand	xmm2, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm2
	movd	eax, xmm1
	ret
.Lfunc_end1:
	.size	largest, .Lfunc_end1-largest
                                        # -- End function
	.globl	smallest                        # -- Begin function smallest
	.p2align	4
	.type	smallest,@function
smallest:                               # @smallest
# %bb.0:
	movd	xmm0, dword ptr [rdi]           # xmm0 = mem[0],zero,zero,zero
	pshufd	xmm0, xmm0, 0                   # xmm0 = xmm0[0,0,0,0]
	movdqu	xmm1, xmmword ptr [rdi]
	movdqu	xmm2, xmmword ptr [rdi + 16]
	movdqu	xmm3, xmmword ptr [rdi + 32]
	movdqu	xmm4, xmmword ptr [rdi + 48]
	movdqa	xmm5, xmm0
	pcmpgtd	xmm5, xmm1
	pand	xmm1, xmm5
	pandn	xmm5, xmm0
	por	xmm5, xmm1
	movdqa	xmm1, xmm0
	pcmpgtd	xmm1, xmm2
	pand	xmm2, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm2
	movdqa	xmm0, xmm5
	pcmpgtd	xmm0, xmm3
	pand	xmm3, xmm0
	pandn	xmm0, xmm5
	por	xmm0, xmm3
	movdqa	xmm2, xmm1
	pcmpgtd	xmm2, xmm4
	pand	xmm4, xmm2
	pandn	xmm2, xmm1
	por	xmm2, xmm4
	movdqu	xmm1, xmmword ptr [rdi + 64]
	movdqu	xmm3, xmmword ptr [rdi + 80]
	movdqa	xmm4, xmm0
	pcmpgtd	xmm4, xmm1
	pand	xmm1, xmm4
	pandn	xmm4, xmm0
	por	xmm4, xmm1
	movdqa	xmm0, xmm2
	pcmpgtd	xmm0, xmm3
	pand	xmm3, xmm0
	pandn	xmm0, xmm2
	por	xmm0, xmm3
	movdqu	xmm1, xmmword ptr [rdi + 96]
	movdqu	xmm2, xmmword ptr [rdi + 112]
	movdqa	xmm3, xmm4
	pcmpgtd	xmm3, xmm1
	pand	xmm1, xmm3
	pandn	xmm3, xmm4
	por	xmm3, xmm1
	movdqa	xmm1, xmm0
	pcmpgtd	xmm1, xmm2
	pand	xmm2, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm2
	movdqu	xmm0, xmmword ptr [rdi + 128]
	movdqu	xmm2, xmmword ptr [rdi + 144]
	movdqa	xmm4, xmm3
	pcmpgtd	xmm4, xmm0
	pand	xmm0, xmm4
	pandn	xmm4, xmm3
	por	xmm4, xmm0
	movdqa	xmm0, xmm1
	pcmpgtd	xmm0, xmm2
	pand	xmm2, xmm0
	pandn	xmm0, xmm1
	por	xmm0, xmm2
	movdqa	xmm1, xmm0
	pcmpgtd	xmm1, xmm4
	pand	xmm4, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm4
	pshufd	xmm0, xmm1, 238                 # xmm0 = xmm1[2,3,2,3]
	movdqa	xmm2, xmm0
	pcmpgtd	xmm2, xmm1
	pand	xmm1, xmm2
	pandn	xmm2, xmm0
	por	xmm2, xmm1
	pshufd	xmm0, xmm2, 85                  # xmm0 = xmm2[1,1,1,1]
	movdqa	xmm1, xmm0
	pcmpgtd	xmm1, xmm2
	pand	xmm2, xmm1
	pandn	xmm1, xmm0
	por	xmm1, xmm2
	movd	eax, xmm1
	ret
.Lfunc_end2:
	.size	smallest, .Lfunc_end2-smallest
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function largest_unsigned
.LCPI3_0:
	.long	2147483648                      # 0x80000000
	.long	2147483648                      # 0x80000000
	.long	2147483648                      # 0x80000000
	.long	2147483648                      # 0x80000000
	.text
	.globl	largest_unsigned
	.p2align	4
	.type	largest_unsigned,@function
largest_unsigned:                       # @largest_unsigned
# %bb.0:
	movdqu	xmm2, xmmword ptr [rdi]
	movdqu	xmm3, xmmword ptr [rdi + 16]
	movdqu	xmm4, xmmword ptr [rdi + 32]
	movdqu	xmm5, xmmword ptr [rdi + 48]
	movdqa	xmm0, xmmword ptr [rip + .LCPI3_0] # xmm0 = [2147483648,2147483648,2147483648,2147483648]
	movdqa	xmm6, xmm2
	pxor	xmm6, xmm0
	movdqa	xmm1, xmm4
	pxor	xmm1, xmm0
	pcmpgtd	xmm1, xmm6
	pand	xmm4, xmm1
	pandn	xmm1, xmm2
	por	xmm1, xmm4
	movdqa	xmm4, xmm3
	pxor	xmm4, xmm0
	movdqa	xmm2, xmm5
	pxor	xmm2, xmm0
	pcmpgtd	xmm2, xmm4
	pand	xmm5, xmm2
	pandn	xmm2, xmm3
	por	xmm2, xmm5
	movdqu	xmm4, xmmword ptr [rdi + 64]
	movdqu	xmm5, xmmword ptr [rdi + 80]
	movdqa	xmm6, xmm1
	pxor	xmm6, xmm0
	movdqa	xmm3, xmm4
	pxor	xmm3, xmm0
	pcmpgtd	xmm3, xmm6
	pand	xmm4, xmm3
	pandn	xmm3, xmm1
	por	xmm3, xmm4
	movdqa	xmm4, xmm2
	pxor	xmm4, xmm0
	movdqa	xmm1, xmm5
	pxor	xmm1, xmm0
	pcmpgtd	xmm1, xmm4
	pand	xmm5, xmm1
	pandn	xmm1, xmm2
	por	xmm1, xmm5
	movdqu	xmm4, xmmword ptr [rdi + 96]
	movdqu	xmm5, xmmword ptr [rdi + 112]
	movdqa	xmm6, xmm3
	pxor	xmm6, xmm0
	movdqa	xmm2, xmm4
	pxor	xmm2, xmm0
	pcmpgtd	xmm2, xmm6
	pand	xmm4, xmm2
	pandn	xmm2, xmm3
	por	xmm2, xmm4
	movdqa	xmm4, xmm1
	pxor	xmm4, xmm0
	movdqa	xmm3, xmm5
	pxor	xmm3, xmm0
	pcmpgtd	xmm3, xmm4
	pand	xmm5, xmm3
	pandn	xmm3, xmm1
	por	xmm3, xmm5
	movdqu	xmm4, xmmword ptr [rdi + 128]
	movdqu	xmm5, xmmword ptr [rdi + 144]
	movdqa	xmm6, xmm2
	pxor	xmm6, xmm0
	movdqa	xmm1, xmm4
	pxor	xmm1, xmm0
	pcmpgtd	xmm1, xmm6
	pand	xmm4, xmm1
	pandn	xmm1, xmm2
	por	xmm1, xmm4
	movdqa	xmm2, xmm3
	pxor	xmm2, xmm0
	movdqa	xmm4, xmm5
	pxor	xmm4, xmm0
	pcmpgtd	xmm4, xmm2
	pand	xmm5, xmm4
	pandn	xmm4, xmm3
	por	xmm4, xmm5
	movdqa	xmm2, xmm4
	pxor	xmm2, xmm0
	movdqa	xmm3, xmm1
	pxor	xmm3, xmm0
	pcmpgtd	xmm3, xmm2
	pand	xmm1, xmm3
	pandn	xmm3, xmm4
	por	xmm3, xmm1
	pshufd	xmm1, xmm3, 238                 # xmm1 = xmm3[2,3,2,3]
	movdqa	xmm2, xmm3
	pxor	xmm2, xmm0
	movdqa	xmm4, xmm1
	pxor	xmm4, xmm0
	pcmpgtd	xmm2, xmm4
	pand	xmm3, xmm2
	pandn	xmm2, xmm1
	por	xmm2, xmm3
	pshufd	xmm1, xmm2, 85                  # xmm1 = xmm2[1,1,1,1]
	movdqa	xmm3, xmm2
	pxor	xmm3, xmm0
	pxor	xmm0, xmm1
	pcmpgtd	xmm3, xmm0
	pand	xmm2, xmm3
	pandn	xmm3, xmm1
	por	xmm3, xmm2
	movd	eax, xmm3
	ret
.Lfunc_end3:
	.size	largest_unsigned, .Lfunc_end3-largest_unsigned
                                        # -- End function
	.globl	count_above                     # -- Begin function count_above
	.p2align	4
	.type	count_above,@function
count_above:                            # @count_above
# %bb.0:
	movd	xmm0, esi
	pshufd	xmm2, xmm0, 0                   # xmm2 = xmm0[0,0,0,0]
	movdqu	xmm1, xmmword ptr [rdi]
	movdqu	xmm0, xmmword ptr [rdi + 16]
	movdqu	xmm3, xmmword ptr [rdi + 32]
	movdqu	xmm4, xmmword ptr [rdi + 48]
	pcmpgtd	xmm1, xmm2
	psrld	xmm1, 31
	pcmpgtd	xmm0, xmm2
	psrld	xmm0, 31
	pcmpgtd	xmm3, xmm2
	psubd	xmm1, xmm3
	pcmpgtd	xmm4, xmm2
	psubd	xmm0, xmm4
	movdqu	xmm3, xmmword ptr [rdi + 64]
	movdqu	xmm4, xmmword ptr [rdi + 80]
	pcmpgtd	xmm3, xmm2
	psubd	xmm1, xmm3
	pcmpgtd	xmm4, xmm2
	psubd	xmm0, xmm4
	movdqu	xmm3, xmmword ptr [rdi + 96]
	movdqu	xmm4, xmmword ptr [rdi + 112]
	pcmpgtd	xmm3, xmm2
	psubd	xmm1, xmm3
	pcmpgtd	xmm4, xmm2
	psubd	xmm0, xmm4
	movdqu	xmm3, xmmword ptr [rdi + 128]
	movdqu	xmm4, xmmword ptr [rdi + 144]
	pcmpgtd	xmm3, xmm2
	psubd	xmm1, xmm3
	pcmpgtd	xmm4, xmm2
	psubd	xmm0, xmm4
	paddd	xmm0, xmm1
	pshufd	xmm1, xmm0, 238                 # xmm1 = xmm0[2,3,2,3]
	paddd	xmm1, xmm0
	pshufd	xmm0, xmm1, 85                  # xmm0 = xmm1[1,1,1,1]
	paddd	xmm0, xmm1
	movd	eax, xmm0
	ret
.Lfunc_end4:
	.size	count_above, .Lfunc_end4-count_above
                                        # -- End function
	.section	.rodata.cst16,"aM",@progbits,16
	.p2align	4, 0x0                          # -- Begin function transform
.LCPI5_0:
	.long	15                              # 0xf
	.long	15                              # 0xf
	.long	15                              # 0xf
	.long	15                              # 0xf
.LCPI5_1:
	.long	3                               # 0x3
	.long	3                               # 0x3
	.long	3                               # 0x3
	.long	3                               # 0x3
	.text
	.globl	transform
	.p2align	4
	.type	transform,@function
transform:                              # @transform
# %bb.0:
	movd	xmm0, edx
	pshufd	xmm0, xmm0, 0                   # xmm0 = xmm0[0,0,0,0]
	xor	eax, eax
	movdqa	xmm1, xmmword ptr [rip + .LCPI5_0] # xmm1 = [15,15,15,15]
	pshufd	xmm2, xmm0, 245                 # xmm2 = xmm0[1,1,3,3]
	movdqa	xmm3, xmmword ptr [rip + .LCPI5_1] # xmm3 = [3,3,3,3]
	pcmpeqd	xmm4, xmm4
	.p2align	4
.LBB5_1:                                # =>This Inner Loop Header: Depth=1
	movdqu	xmm5, xmmword ptr [rsi + 4*rax]
	movdqa	xmm7, xmm5
	psrad	xmm7, 31
	movdqa	xmm6, xmm5
	pxor	xmm6, xmm7
	psubd	xmm6, xmm7
	pslld	xmm6, 2
	movdqa	xmm7, xmm5
	psrad	xmm7, 1
	movdqa	xmm8, xmm5
	psrld	xmm8, 29
	movdqa	xmm9, xmm5
	pand	xmm9, xmm1
	pshufd	xmm10, xmm9, 245                # xmm10 = xmm9[1,1,3,3]
	pmuludq	xmm9, xmm0
	pshufd	xmm9, xmm9, 232                 # xmm9 = xmm9[0,2,2,3]
	pmuludq	xmm10, xmm2
	pshufd	xmm10, xmm10, 232               # xmm10 = xmm10[0,2,2,3]
	punpckldq	xmm9, xmm10             # xmm9 = xmm9[0],xmm10[0],xmm9[1],xmm10[1]
	movdqa	xmm10, xmm5
	por	xmm10, xmm3
	movdqa	xmm11, xmm5
	pxor	xmm11, xmm0
	paddd	xmm11, xmm8
	pxor	xmm5, xmm4
	paddd	xmm5, xmm7
	paddd	xmm5, xmm10
	psubd	xmm5, xmm11
	paddd	xmm5, xmm6
	paddd	xmm5, xmm9
	movdqu	xmmword ptr [rdi + 4*rax], xmm5
	add	rax, 4
	cmp	rax, 40
	jne	.LBB5_1
# %bb.2:
	ret
.Lfunc_end5:
	.size	transform, .Lfunc_end5-transform
                                        # -- End function
	.globl	sum                             # -- Begin function sum
	.p2align	4
	.type	sum,@function
sum:                                    # @sum
# %bb.0:
	movdqu	xmm0, xmmword ptr [rdi + 80]
	movdqu	xmm1, xmmword ptr [rdi + 112]
	movdqu	xmm2, xmmword ptr [rdi + 64]
	movdqu	xmm3, xmmword ptr [rdi + 96]
	movdqu	xmm4, xmmword ptr [rdi]
	movdqu	xmm5, xmmword ptr [rdi + 16]
	movdqu	xmm6, xmmword ptr [rdi + 32]
	paddd	xmm6, xmm3
	movdqu	xmm3, xmmword ptr [rdi + 48]
	paddd	xmm3, xmm1
	movdqu	xmm1, xmmword ptr [rdi + 128]
	paddd	xmm1, xmm4
	paddd	xmm1, xmm2
	paddd	xmm1, xmm6
	movdqu	xmm2, xmmword ptr [rdi + 144]
	paddd	xmm2, xmm5
	paddd	xmm2, xmm0
	paddd	xmm2, xmm3
	paddd	xmm2, xmm1
	pshufd	xmm0, xmm2, 238                 # xmm0 = xmm2[2,3,2,3]
	paddd	xmm0, xmm2
	pshufd	xmm1, xmm0, 85                  # xmm1 = xmm0[1,1,1,1]
	paddd	xmm1, xmm0
	movd	eax, xmm1
	ret
.Lfunc_end6:
	.size	sum, .Lfunc_end6-sum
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
	sub	rsp, 504
	lea	rbx, [rsp + 16]
	lea	r14, [rsp + 176]
	mov	dword ptr [rsp + 12], 13
	mov	eax, 6
	xor	ecx, ecx
	.p2align	4
.LBB7_1:                                # =>This Inner Loop Header: Depth=1
	mov	edx, dword ptr [rsp + 12]
	imul	edx, ecx
	movsxd	rdx, edx
	imul	rsi, rdx, 680390859
	mov	rdi, rsi
	shr	rdi, 63
	sar	rsi, 36
	add	esi, edi
	imul	esi, esi, 101
	neg	esi
	add	edx, esi
	add	edx, -50
	mov	dword ptr [rsp + 4*rcx + 16], edx
	lea	edx, [rax + 1]
	mov	dword ptr [rsp + 4*rcx + 176], edx
	lea	edx, [rcx + 1]
	imul	edx, dword ptr [rsp + 12]
	movsxd	rdx, edx
	imul	rsi, rdx, 680390859
	mov	rdi, rsi
	shr	rdi, 63
	sar	rsi, 36
	add	esi, edi
	imul	esi, esi, 101
	neg	esi
	add	edx, esi
	add	edx, -50
	mov	dword ptr [rsp + 4*rcx + 20], edx
	mov	dword ptr [rsp + 4*rcx + 180], eax
	add	rcx, 2
	add	eax, -2
	cmp	rcx, 40
	jne	.LBB7_1
# %bb.2:
	mov	edx, dword ptr [rsp + 12]
	lea	r15, [rsp + 336]
	lea	r12, [rsp + 16]
	mov	rdi, r15
	mov	rsi, r12
	call	transform
	mov	rdi, r12
	mov	rsi, r14
	call	dot
	mov	ebp, eax
	mov	rdi, r12
	call	largest
                                        # kill: def $eax killed $eax def $rax
	lea	r14d, [rax + 2*rax]
	add	r14d, ebp
	mov	rdi, r12
	call	smallest
                                        # kill: def $eax killed $eax def $rax
	lea	r13d, [rax + 4*rax]
	mov	rdi, r12
	call	largest_unsigned
	mov	ebp, eax
	add	ebp, r13d
	add	ebp, r14d
	mov	rdi, rbx
	mov	esi, 10
	call	count_above
	imul	ebx, eax, 1000
	add	ebx, ebp
	mov	rdi, r15
	call	sum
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
	add	rsp, 504
	pop	rbx
	pop	r12
	pop	r13
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end7:
	.size	main, .Lfunc_end7-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
