	.intel_syntax noprefix
	.file	"divide-by-constant.c"
	.text
	.globl	signed_by_constants             # -- Begin function signed_by_constants
	.p2align	4
	.type	signed_by_constants,@function
signed_by_constants:                    # @signed_by_constants
# %bb.0:
	movsxd	rcx, edi
	imul	rdx, rcx, 1431655766
	mov	rax, rdx
	shr	rax, 63
	shr	rdx, 32
	add	edx, eax
	imul	rax, rcx, -1840700269
	shr	rax, 32
	add	eax, ecx
	mov	esi, eax
	shr	esi, 31
	sar	eax, 2
	add	eax, esi
	add	eax, edx
	imul	rdx, rcx, 1717986919
	mov	rsi, rdx
	shr	rsi, 63
	sar	rdx, 34
	add	edx, esi
	add	edx, edx
	lea	esi, [rdx + 4*rdx]
	mov	edx, ecx
	sub	edx, esi
	add	edx, eax
	lea	esi, [rcx + 15]
	test	ecx, ecx
	cmovns	esi, ecx
	lea	edi, [rcx + 7]
	cmovns	edi, ecx
	sar	esi, 4
	and	edi, -8
	imul	rax, rcx, -1717986919
                                        # kill: def $ecx killed $ecx killed $rcx
	sub	ecx, edi
	add	ecx, esi
	mov	rsi, rax
	shr	rsi, 63
	sar	rax, 33
	add	eax, esi
	add	eax, ecx
	add	eax, edx
                                        # kill: def $eax killed $eax killed $rax
	ret
.Lfunc_end0:
	.size	signed_by_constants, .Lfunc_end0-signed_by_constants
                                        # -- End function
	.globl	unsigned_by_constants           # -- Begin function unsigned_by_constants
	.p2align	4
	.type	unsigned_by_constants,@function
unsigned_by_constants:                  # @unsigned_by_constants
# %bb.0:
	mov	eax, edi
	mov	ecx, 2863311531
	imul	rcx, rax
	shr	rcx, 33
	imul	rdx, rax, 613566757
	shr	rdx, 32
	mov	esi, edi
	sub	esi, edx
	shr	esi
	add	esi, edx
	shr	esi, 2
	mov	edx, 3435973837
	imul	rdx, rax
	shr	rdx, 35
	add	edx, edx
	lea	edx, [rdx + 4*rdx]
	sub	edi, edx
	add	ecx, edi
	add	ecx, esi
	imul	rax, rax, 1125899907
	shr	rax, 50
	add	eax, ecx
                                        # kill: def $eax killed $eax killed $rax
	ret
.Lfunc_end1:
	.size	unsigned_by_constants, .Lfunc_end1-unsigned_by_constants
                                        # -- End function
	.globl	signed64                        # -- Begin function signed64
	.p2align	4
	.type	signed64,@function
signed64:                               # @signed64
# %bb.0:
	movabs	rcx, 2361183241434822607
	mov	rax, rdi
	imul	rcx
	mov	rcx, rdx
	shr	rcx, 63
	sar	rdx, 7
	add	rcx, rdx
	movabs	rdx, 5247073869855161349
	mov	rax, rdi
	imul	rdx
	mov	rax, rdx
	shr	rax, 63
	sar	rdx, 10
	add	rdx, rax
	imul	rax, rdx, 3600
	sub	rdi, rax
	add	rcx, rdi
	mov	rax, rcx
	ret
.Lfunc_end2:
	.size	signed64, .Lfunc_end2-signed64
                                        # -- End function
	.globl	unsigned64                      # -- Begin function unsigned64
	.p2align	4
	.type	unsigned64,@function
unsigned64:                             # @unsigned64
# %bb.0:
	movabs	rcx, -8543223828751151131
	mov	rax, rdi
	mul	rcx
	mov	rcx, rdx
	movabs	rdx, -3689348814741910323
	mov	rax, rdi
	mul	rdx
	shr	rcx, 29
	shr	rdx, 2
	and	rdx, -2
	lea	rax, [rdx + 4*rdx]
	sub	rdi, rax
	add	rcx, rdi
	mov	rax, rcx
	ret
.Lfunc_end3:
	.size	unsigned64, .Lfunc_end3-unsigned64
                                        # -- End function
	.globl	main                            # -- Begin function main
	.p2align	4
	.type	main,@function
main:                                   # @main
# %bb.0:
	push	r15
	push	r14
	push	r12
	push	rbx
	push	rax
	mov	dword ptr [rsp + 4], 1234567
	movsxd	rbx, dword ptr [rsp + 4]
	mov	edi, ebx
	call	signed_by_constants
	movsxd	r14, eax
	mov	edi, ebx
	neg	edi
	call	signed_by_constants
	movsxd	r15, eax
	add	r15, r14
	imul	edi, ebx, 3000
	call	unsigned_by_constants
	mov	r12d, eax
	imul	rdi, rbx, -987654
	call	signed64
	mov	r14, rax
	add	r14, r15
	add	r14, r12
	movabs	rdi, 4886718345
	imul	rdi, rbx
	call	unsigned64
	mov	rcx, rax
	add	rcx, r14
	movabs	rdx, -6357848544429138281
	mov	rax, rcx
	imul	rdx
	add	rdx, rcx
	mov	rax, rdx
	shr	rax, 63
	shr	rdx, 16
	add	edx, eax
	imul	eax, edx, 100003
	sub	ecx, eax
	mov	eax, ecx
	add	rsp, 8
	pop	rbx
	pop	r12
	pop	r14
	pop	r15
	ret
.Lfunc_end4:
	.size	main, .Lfunc_end4-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
