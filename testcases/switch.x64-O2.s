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
	push	r13
	push	r12
	push	rbx
	sub	rsp, 72
	mov	dword ptr [rsp + 36], 41
	mov	ebx, dword ptr [rsp + 36]
	xor	edi, edi
	mov	esi, ebx
	mov	edx, 3
	call	op
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bp
	mov	edi, 1
	mov	edx, 4
	call	op
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bx
	mov	edi, 2
	mov	edx, 5
	call	op
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bp
	mov	edi, 3
	mov	edx, 6
	call	op
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bx
	mov	edi, 4
	mov	edx, 7
	call	op
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bp
	mov	edi, 5
	mov	edx, 8
	call	op
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bx
	mov	edi, 6
	mov	edx, 9
	call	op
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bp
	mov	edi, 7
	mov	edx, 10
	call	op
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bx
	mov	edi, 8
	mov	edx, 11
	call	op
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bp
	mov	edi, 9
	mov	edx, 12
	call	op
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bx
	xor	edi, edi
	mov	edx, 13
	call	op
	add	eax, ebx
	movzx	ebx, ax
	mov	edi, 1
	mov	esi, ebx
	mov	edx, 14
	call	op
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bpl
	xor	edi, edi
	call	apply
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bl
	mov	edi, 1
	call	apply
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bpl
	mov	edi, 2
	call	apply
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bl
	mov	edi, 3
	call	apply
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bpl
	mov	edi, 4
	call	apply
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bl
	mov	edi, 5
	call	apply
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bpl
	mov	edi, 6
	call	apply
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bl
	mov	edi, 7
	call	apply
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bpl
	mov	edi, 8
	call	apply
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bl
	mov	edi, 9
	call	apply
	mov	ebp, eax
	add	ebp, ebx
	movzx	esi, bpl
	mov	edi, 10
	call	apply
	mov	ebx, eax
	add	ebx, ebp
	movzx	esi, bl
	mov	edi, 11
	call	apply
	add	eax, ebx
	movzx	eax, ax
	mov	dword ptr [rsp + 32], eax       # 4-byte Spill
	mov	edi, 113
	call	weight
	mov	dword ptr [rsp + 28], eax       # 4-byte Spill
	mov	edi, 117
	call	weight
	mov	dword ptr [rsp + 24], eax       # 4-byte Spill
	mov	edi, 105
	call	weight
	mov	dword ptr [rsp + 20], eax       # 4-byte Spill
	mov	edi, 99
	call	weight
	mov	ebp, eax
	mov	edi, 107
	call	weight
                                        # kill: def $eax killed $eax def $rax
	mov	qword ptr [rsp + 64], rax       # 8-byte Spill
	mov	edi, 32
	call	weight
                                        # kill: def $eax killed $eax def $rax
	mov	qword ptr [rsp + 56], rax       # 8-byte Spill
	mov	edi, 122
	call	weight
	mov	dword ptr [rsp + 16], eax       # 4-byte Spill
	mov	edi, 101
	call	weight
	mov	r14d, eax
	mov	edi, 98
	call	weight
	mov	r13d, eax
	mov	edi, 114
	call	weight
	mov	dword ptr [rsp + 12], eax       # 4-byte Spill
	mov	edi, 97
	call	weight
                                        # kill: def $eax killed $eax def $rax
	mov	qword ptr [rsp + 48], rax       # 8-byte Spill
	mov	edi, 115
	call	weight
	mov	r15d, eax
	mov	edi, 108
	call	weight
	mov	ebx, eax
	mov	edi, 110
	call	weight
                                        # kill: def $eax killed $eax def $rax
	mov	qword ptr [rsp + 40], rax       # 8-byte Spill
	mov	edi, 121
	call	weight
	mov	r12d, eax
	mov	edi, 111
	call	weight
	mov	rcx, qword ptr [rsp + 56]       # 8-byte Reload
	lea	ecx, [rcx + 4*rcx]
	mov	rdx, qword ptr [rsp + 64]       # 8-byte Reload
	lea	edx, [rdx + 2*rdx]
	add	edx, ecx
	mov	rcx, qword ptr [rsp + 48]       # 8-byte Reload
	lea	ecx, [rcx + 2*rcx]
	add	ecx, edx
	add	r15d, dword ptr [rsp + 24]      # 4-byte Folded Reload
	add	r14d, dword ptr [rsp + 20]      # 4-byte Folded Reload
	add	r14d, r15d
	lea	ecx, [rcx + 2*r14]
	mov	rdx, qword ptr [rsp + 40]       # 8-byte Reload
	lea	edx, [r12 + 2*rdx]
	add	ebx, dword ptr [rsp + 12]       # 4-byte Folded Reload
	add	r13d, dword ptr [rsp + 16]      # 4-byte Folded Reload
	add	r13d, ebx
	add	eax, edx
	add	eax, r13d
	add	eax, ecx
	add	ebp, dword ptr [rsp + 28]       # 4-byte Folded Reload
	add	ebp, dword ptr [rsp + 32]       # 4-byte Folded Reload
	add	eax, ebp
	add	rsp, 72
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
