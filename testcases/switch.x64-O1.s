	.intel_syntax noprefix
	.file	"switch.c"
	.text
	.globl	op                              # -- Begin function op
	.p2align	4
	.type	op,@function
op:                                     # @op
# %bb.0:
	cmp	edi, 7
	ja	.LBB0_1
# %bb.2:
	mov	eax, edx
	mov	ecx, edi
	lea	rdx, [rip + .LJTI0_0]
	movsxd	rcx, dword ptr [rdx + 4*rcx]
	add	rcx, rdx
	jmp	rcx
.LBB0_3:
	add	eax, esi
	ret
.LBB0_7:
	xor	eax, esi
	ret
.LBB0_5:
	imul	eax, esi
	ret
.LBB0_6:
	and	al, 7
	mov	ecx, eax
	shl	esi, cl
	mov	eax, esi
	ret
.LBB0_10:
	not	eax
	and	eax, esi
	ret
.LBB0_4:
	sub	esi, eax
	mov	eax, esi
	ret
.LBB0_8:
	or	eax, esi
	ret
.LBB0_9:
	cmp	esi, eax
	cmovg	eax, esi
	ret
.LBB0_1:
	mov	eax, -1
	ret
.Lfunc_end0:
	.size	op, .Lfunc_end0-op
	.section	.rodata,"a",@progbits
	.p2align	2, 0x0
.LJTI0_0:
	.long	.LBB0_3-.LJTI0_0
	.long	.LBB0_4-.LJTI0_0
	.long	.LBB0_5-.LJTI0_0
	.long	.LBB0_6-.LJTI0_0
	.long	.LBB0_7-.LJTI0_0
	.long	.LBB0_8-.LJTI0_0
	.long	.LBB0_9-.LJTI0_0
	.long	.LBB0_10-.LJTI0_0
                                        # -- End function
	.text
	.globl	weight                          # -- Begin function weight
	.p2align	4
	.type	weight,@function
weight:                                 # @weight
# %bb.0:
                                        # kill: def $edi killed $edi def $rdi
	lea	ecx, [rdi - 97]
	cmp	ecx, 25
	ja	.LBB1_1
# %bb.3:
	mov	eax, 1
	mov	edx, 1065233
	bt	edx, ecx
	jae	.LBB1_4
# %bb.9:
	ret
.LBB1_4:
	mov	eax, 33619968
	bt	eax, ecx
	jae	.LBB1_5
# %bb.7:
	mov	eax, 10
	ret
.LBB1_5:
	cmp	ecx, 10
	jne	.LBB1_1
# %bb.6:
	mov	eax, 5
	ret
.LBB1_1:
	cmp	edi, 32
	jne	.LBB1_8
# %bb.2:
	xor	eax, eax
	ret
.LBB1_8:
	mov	eax, 2
	ret
.Lfunc_end1:
	.size	weight, .Lfunc_end1-weight
                                        # -- End function
	.globl	add3                            # -- Begin function add3
	.p2align	4
	.type	add3,@function
add3:                                   # @add3
# %bb.0:
                                        # kill: def $edi killed $edi def $rdi
	lea	eax, [rdi + 3]
	ret
.Lfunc_end2:
	.size	add3, .Lfunc_end2-add3
                                        # -- End function
	.globl	twice                           # -- Begin function twice
	.p2align	4
	.type	twice,@function
twice:                                  # @twice
# %bb.0:
                                        # kill: def $edi killed $edi def $rdi
	lea	eax, [rdi + rdi]
	ret
.Lfunc_end3:
	.size	twice, .Lfunc_end3-twice
                                        # -- End function
	.globl	flip                            # -- Begin function flip
	.p2align	4
	.type	flip,@function
flip:                                   # @flip
# %bb.0:
	mov	eax, edi
	xor	eax, 85
	ret
.Lfunc_end4:
	.size	flip, .Lfunc_end4-flip
                                        # -- End function
	.globl	down                            # -- Begin function down
	.p2align	4
	.type	down,@function
down:                                   # @down
# %bb.0:
                                        # kill: def $edi killed $edi def $rdi
	lea	eax, [rdi - 7]
	ret
.Lfunc_end5:
	.size	down, .Lfunc_end5-down
                                        # -- End function
	.globl	apply                           # -- Begin function apply
	.p2align	4
	.type	apply,@function
apply:                                  # @apply
# %bb.0:
	push	rbx
	cmp	edi, 9
	ja	.LBB6_1
# %bb.2:
	mov	eax, edi
	lea	rcx, [rip + .LJTI6_0]
	movsxd	rax, dword ptr [rcx + 4*rax]
	add	rax, rcx
	jmp	rax
.LBB6_12:
	mov	edi, esi
	call	add3
	inc	eax
	pop	rbx
	ret
.LBB6_6:
	mov	edi, esi
	call	add3
	xor	eax, 9
	pop	rbx
	ret
.LBB6_11:
	mov	edi, esi
	call	flip
	mov	edi, eax
	pop	rbx
	jmp	down                            # TAILCALL
.LBB6_4:
	mov	edi, esi
	call	flip
                                        # kill: def $eax killed $eax def $rax
	lea	eax, [rax + 2*rax]
	pop	rbx
	ret
.LBB6_5:
	mov	edi, esi
	call	down
	add	eax, eax
	pop	rbx
	ret
.LBB6_9:
	mov	edi, esi
	call	down
                                        # kill: def $eax killed $eax def $rax
	lea	eax, [rax + 4*rax]
	pop	rbx
	ret
.LBB6_3:
	mov	edi, esi
	call	twice
	add	eax, -2
	pop	rbx
	ret
.LBB6_7:
	mov	edi, esi
	mov	ebx, esi
	call	twice
	add	eax, ebx
	pop	rbx
	ret
.LBB6_8:
	mov	edi, esi
	call	flip
	add	eax, 11
	pop	rbx
	ret
.LBB6_1:
	mov	eax, -1
	pop	rbx
	ret
.LBB6_10:
	mov	edi, esi
	call	twice
	mov	edi, eax
	pop	rbx
	jmp	add3                            # TAILCALL
.Lfunc_end6:
	.size	apply, .Lfunc_end6-apply
	.section	.rodata,"a",@progbits
	.p2align	2, 0x0
.LJTI6_0:
	.long	.LBB6_12-.LJTI6_0
	.long	.LBB6_3-.LJTI6_0
	.long	.LBB6_4-.LJTI6_0
	.long	.LBB6_5-.LJTI6_0
	.long	.LBB6_6-.LJTI6_0
	.long	.LBB6_7-.LJTI6_0
	.long	.LBB6_8-.LJTI6_0
	.long	.LBB6_9-.LJTI6_0
	.long	.LBB6_10-.LJTI6_0
	.long	.LBB6_11-.LJTI6_0
                                        # -- End function
	.text
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbp
	push	r15
	push	r14
	push	rbx
	push	rax
	mov	dword ptr [rsp + 4], 41
	xor	ebp, ebp
	mov	r14d, 3
	mov	ebx, dword ptr [rsp + 4]
	mov	r15d, 3435973837
	.p2align	4
.LBB7_1:                                # =>This Inner Loop Header: Depth=1
	mov	eax, ebp
	imul	rax, r15
	shr	rax, 35
	add	eax, eax
	lea	eax, [rax + 4*rax]
	neg	eax
	lea	edi, [r14 + rax]
	add	edi, -3
	mov	esi, ebx
	mov	edx, r14d
	call	op
	add	eax, ebx
	movzx	ebx, ax
	inc	ebp
	inc	r14d
	cmp	r14d, 15
	jne	.LBB7_1
# %bb.2:
	xor	ebp, ebp
	.p2align	4
.LBB7_3:                                # =>This Inner Loop Header: Depth=1
	movzx	esi, bl
	mov	edi, ebp
	call	apply
	add	eax, ebx
	movzx	ebx, ax
	inc	ebp
	cmp	ebp, 12
	jne	.LBB7_3
# %bb.4:
	mov	al, 113
	mov	r14d, 1
	lea	r15, [rip + .L.str]
	.p2align	4
.LBB7_5:                                # =>This Inner Loop Header: Depth=1
	movsx	edi, al
	call	weight
	add	ebx, eax
	movzx	eax, byte ptr [r14 + r15]
	inc	r14
	cmp	r14, 30
	jne	.LBB7_5
# %bb.6:
	mov	eax, ebx
	add	rsp, 8
	pop	rbx
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end7:
	.size	main, .Lfunc_end7-main
                                        # -- End function
	.type	.L.str,@object                  # @.str
	.section	.rodata.str1.1,"aMS",@progbits,1
.L.str:
	.asciz	"quick zebras like a sunny oak"
	.size	.L.str, 30

	.section	".note.GNU-stack","",@progbits
