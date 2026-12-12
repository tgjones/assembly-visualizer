	.intel_syntax noprefix
	.file	"vector-bytes.c"
	.text
	.globl	brighten                        # -- Begin function brighten
	.p2align	4
	.type	brighten,@function
brighten:                               # @brighten
# %bb.0:
	xor	eax, eax
	mov	ecx, 255
	.p2align	4
.LBB0_1:                                # =>This Inner Loop Header: Depth=1
	movzx	r8d, byte ptr [rsi + rax]
	add	r8d, edx
	cmp	r8d, 255
	cmovge	r8d, ecx
	mov	byte ptr [rdi + rax], r8b
	inc	rax
	cmp	rax, 64
	jne	.LBB0_1
# %bb.2:
	ret
.Lfunc_end0:
	.size	brighten, .Lfunc_end0-brighten
                                        # -- End function
	.globl	average                         # -- Begin function average
	.p2align	4
	.type	average,@function
average:                                # @average
# %bb.0:
	xor	eax, eax
	.p2align	4
.LBB1_1:                                # =>This Inner Loop Header: Depth=1
	movzx	ecx, byte ptr [rsi + rax]
	movzx	r8d, byte ptr [rdx + rax]
	add	ecx, r8d
	inc	ecx
	shr	ecx
	mov	byte ptr [rdi + rax], cl
	inc	rax
	cmp	rax, 64
	jne	.LBB1_1
# %bb.2:
	ret
.Lfunc_end1:
	.size	average, .Lfunc_end1-average
                                        # -- End function
	.globl	total_bytes                     # -- Begin function total_bytes
	.p2align	4
	.type	total_bytes,@function
total_bytes:                            # @total_bytes
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB2_1:                                # =>This Inner Loop Header: Depth=1
	movzx	edx, byte ptr [rdi + rcx]
	add	eax, edx
	inc	rcx
	cmp	rcx, 64
	jne	.LBB2_1
# %bb.2:
	ret
.Lfunc_end2:
	.size	total_bytes, .Lfunc_end2-total_bytes
                                        # -- End function
	.globl	count_equal                     # -- Begin function count_equal
	.p2align	4
	.type	count_equal,@function
count_equal:                            # @count_equal
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB3_1:                                # =>This Inner Loop Header: Depth=1
	xor	edx, edx
	cmp	byte ptr [rdi + rcx], sil
	sete	dl
	add	eax, edx
	inc	rcx
	cmp	rcx, 64
	jne	.LBB3_1
# %bb.2:
	ret
.Lfunc_end3:
	.size	count_equal, .Lfunc_end3-count_equal
                                        # -- End function
	.globl	largest                         # -- Begin function largest
	.p2align	4
	.type	largest,@function
largest:                                # @largest
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB4_1:                                # =>This Inner Loop Header: Depth=1
	movzx	edx, byte ptr [rdi + rcx]
	movzx	eax, al
	cmp	dl, al
	cmova	eax, edx
	inc	rcx
	cmp	rcx, 64
	jne	.LBB4_1
# %bb.2:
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
	xor	eax, eax
	.p2align	4
.LBB5_1:                                # =>This Inner Loop Header: Depth=1
	movsx	ecx, word ptr [rdx + 2*rax]
	lea	r8d, [rcx + 1]
	imul	r8w, word ptr [rsi + 2*rax]
	sar	ecx, 2
	sub	r8d, ecx
	mov	word ptr [rdi + 2*rax], r8w
	inc	rax
	cmp	rax, 64
	jne	.LBB5_1
# %bb.2:
	ret
.Lfunc_end5:
	.size	mix16, .Lfunc_end5-mix16
                                        # -- End function
	.globl	total_shorts                    # -- Begin function total_shorts
	.p2align	4
	.type	total_shorts,@function
total_shorts:                           # @total_shorts
# %bb.0:
	xor	ecx, ecx
	xor	eax, eax
	.p2align	4
.LBB6_1:                                # =>This Inner Loop Header: Depth=1
	movsx	edx, word ptr [rdi + 2*rcx]
	add	eax, edx
	inc	rcx
	cmp	rcx, 64
	jne	.LBB6_1
# %bb.2:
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
