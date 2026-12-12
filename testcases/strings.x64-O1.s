	.intel_syntax noprefix
	.file	"strings.c"
	.text
	.globl	length                          # -- Begin function length
	.p2align	4
	.type	length,@function
length:                                 # @length
# %bb.0:
	mov	eax, -1
	.p2align	4
.LBB0_1:                                # =>This Inner Loop Header: Depth=1
	inc	eax
	cmp	byte ptr [rdi], 0
	lea	rdi, [rdi + 1]
	jne	.LBB0_1
# %bb.2:
	ret
.Lfunc_end0:
	.size	length, .Lfunc_end0-length
                                        # -- End function
	.globl	to_upper                        # -- Begin function to_upper
	.p2align	4
	.type	to_upper,@function
to_upper:                               # @to_upper
# %bb.0:
	movzx	eax, byte ptr [rdi]
	test	al, al
	je	.LBB1_5
# %bb.1:
	inc	rdi
	jmp	.LBB1_2
	.p2align	4
.LBB1_4:                                #   in Loop: Header=BB1_2 Depth=1
	movzx	eax, byte ptr [rdi]
	inc	rdi
	test	al, al
	je	.LBB1_5
.LBB1_2:                                # =>This Inner Loop Header: Depth=1
	lea	ecx, [rax - 97]
	cmp	cl, 25
	ja	.LBB1_4
# %bb.3:                                #   in Loop: Header=BB1_2 Depth=1
	add	al, -32
	mov	byte ptr [rdi - 1], al
	jmp	.LBB1_4
.LBB1_5:
	ret
.Lfunc_end1:
	.size	to_upper, .Lfunc_end1-to_upper
                                        # -- End function
	.globl	vowels                          # -- Begin function vowels
	.p2align	4
	.type	vowels,@function
vowels:                                 # @vowels
# %bb.0:
	movzx	ecx, byte ptr [rdi]
	test	cl, cl
	je	.LBB2_1
# %bb.3:
	inc	rdi
	xor	eax, eax
	.p2align	4
.LBB2_4:                                # =>This Inner Loop Header: Depth=1
	or	cl, 32
	mov	edx, ecx
	and	dl, -5
	cmp	dl, 97
	sete	dl
	cmp	cl, 105
	sete	sil
	cmp	cl, 111
	sete	r8b
	or	r8b, sil
	or	r8b, dl
	cmp	cl, 117
	sete	cl
	or	cl, r8b
	movzx	ecx, cl
	add	eax, ecx
	movzx	ecx, byte ptr [rdi]
	inc	rdi
	test	cl, cl
	jne	.LBB2_4
# %bb.2:
	ret
.LBB2_1:
	xor	eax, eax
	ret
.Lfunc_end2:
	.size	vowels, .Lfunc_end2-vowels
                                        # -- End function
	.globl	hash                            # -- Begin function hash
	.p2align	4
	.type	hash,@function
hash:                                   # @hash
# %bb.0:
	movzx	ecx, byte ptr [rdi]
	test	cl, cl
	je	.LBB3_1
# %bb.3:
	inc	rdi
	mov	eax, -2128831035
	.p2align	4
.LBB3_4:                                # =>This Inner Loop Header: Depth=1
	movzx	ecx, cl
	xor	ecx, eax
	imul	eax, ecx, 16777619
	movzx	ecx, byte ptr [rdi]
	inc	rdi
	test	cl, cl
	jne	.LBB3_4
# %bb.2:
	ret
.LBB3_1:
	mov	eax, -2128831035
	ret
.Lfunc_end3:
	.size	hash, .Lfunc_end3-hash
                                        # -- End function
	.globl	signed_bytes                    # -- Begin function signed_bytes
	.p2align	4
	.type	signed_bytes,@function
signed_bytes:                           # @signed_bytes
# %bb.0:
	test	esi, esi
	jle	.LBB4_1
# %bb.3:
	mov	ecx, esi
	xor	edx, edx
	xor	eax, eax
	.p2align	4
.LBB4_4:                                # =>This Inner Loop Header: Depth=1
	movsx	esi, byte ptr [rdi + rdx]
	lea	r8d, [rsi + rsi]
	neg	r8d
	test	esi, esi
	cmovns	r8d, esi
	add	eax, r8d
	inc	rdx
	cmp	rcx, rdx
	jne	.LBB4_4
# %bb.2:
	ret
.LBB4_1:
	xor	eax, eax
	ret
.Lfunc_end4:
	.size	signed_bytes, .Lfunc_end4-signed_bytes
                                        # -- End function
	.globl	reverse                         # -- Begin function reverse
	.p2align	4
	.type	reverse,@function
reverse:                                # @reverse
# %bb.0:
	cmp	esi, 2
	jl	.LBB5_3
# %bb.1:
	mov	eax, esi
	add	rax, -2
	xor	ecx, ecx
	.p2align	4
.LBB5_2:                                # =>This Inner Loop Header: Depth=1
	movzx	edx, byte ptr [rdi + rcx]
	movzx	esi, byte ptr [rdi + rax + 1]
	mov	byte ptr [rdi + rcx], sil
	mov	byte ptr [rdi + rax + 1], dl
	inc	rcx
	cmp	rcx, rax
	lea	rax, [rax - 1]
	jl	.LBB5_2
.LBB5_3:
	ret
.Lfunc_end5:
	.size	reverse, .Lfunc_end5-reverse
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	rbp
	push	r14
	push	rbx
	sub	rsp, 48
	mov	byte ptr [rsp + 15], 104
	xor	eax, eax
	lea	rcx, [rip + .L.str]
	.p2align	4
.LBB6_1:                                # =>This Inner Loop Header: Depth=1
	movzx	edx, byte ptr [rax + rcx]
	mov	byte ptr [rsp + rax + 16], dl
	inc	rax
	cmp	rax, 23
	jne	.LBB6_1
# %bb.2:
	movzx	eax, byte ptr [rsp + 15]
	mov	byte ptr [rsp + 16], al
	lea	r14, [rsp + 16]
	mov	rdi, r14
	call	length
	imul	ebx, eax, 1000
	mov	rdi, r14
	call	vowels
	imul	ebp, eax, 100
	add	ebp, ebx
	mov	rdi, r14
	call	hash
	mov	ebx, eax
	mov	eax, eax
	imul	rax, rax, 116313057
	shr	rax, 32
	mov	ecx, ebx
	sub	ecx, eax
	shr	ecx
	add	ecx, eax
	shr	ecx, 9
	imul	eax, ecx, 997
	sub	ebx, eax
	add	ebx, ebp
	mov	rdi, r14
	call	to_upper
	mov	rdi, r14
	call	length
	mov	rdi, r14
	mov	esi, eax
	call	reverse
	mov	rdi, r14
	call	hash
	mov	ebp, eax
	mov	eax, eax
	imul	rax, rax, 143021111
	shr	rax, 32
	mov	ecx, ebp
	sub	ecx, eax
	shr	ecx
	add	ecx, eax
	shr	ecx, 9
	imul	eax, ecx, 991
	sub	ebp, eax
	lea	rdi, [rip + .L.str.1]
	mov	esi, 6
	call	signed_bytes
	add	eax, ebp
	add	eax, ebx
	add	rsp, 48
	pop	rbx
	pop	r14
	pop	rbp
	ret
.Lfunc_end6:
	.size	main, .Lfunc_end6-main
                                        # -- End function
	.type	.L.str,@object                  # @.str
	.section	.rodata.str1.1,"aMS",@progbits,1
.L.str:
	.asciz	"xello, assembly world!"
	.size	.L.str, 23

	.type	.L.str.1,@object                # @.str.1
.L.str.1:
	.asciz	"\001\377\200\177\020\360"
	.size	.L.str.1, 7

	.section	".note.GNU-stack","",@progbits
