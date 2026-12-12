	.intel_syntax noprefix
	.file	"bit-tricks.c"
	.text
	.globl	popcount_loop                   # -- Begin function popcount_loop
	.p2align	4
	.type	popcount_loop,@function
popcount_loop:                          # @popcount_loop
# %bb.0:
                                        # kill: def $edi killed $edi def $rdi
	xor	eax, eax
	test	edi, edi
	je	.LBB0_2
	.p2align	4
.LBB0_1:                                # =>This Inner Loop Header: Depth=1
	lea	ecx, [rdi - 1]
	inc	eax
	and	ecx, edi
	mov	edi, ecx
	jne	.LBB0_1
.LBB0_2:
	ret
.Lfunc_end0:
	.size	popcount_loop, .Lfunc_end0-popcount_loop
                                        # -- End function
	.globl	rotate                          # -- Begin function rotate
	.p2align	4
	.type	rotate,@function
rotate:                                 # @rotate
# %bb.0:
	mov	ecx, esi
	mov	eax, edi
                                        # kill: def $cl killed $cl killed $ecx
	rol	eax, cl
	ret
.Lfunc_end1:
	.size	rotate, .Lfunc_end1-rotate
                                        # -- End function
	.globl	rotate64                        # -- Begin function rotate64
	.p2align	4
	.type	rotate64,@function
rotate64:                               # @rotate64
# %bb.0:
	mov	ecx, esi
	mov	rax, rdi
                                        # kill: def $cl killed $cl killed $ecx
	ror	rax, cl
	ret
.Lfunc_end2:
	.size	rotate64, .Lfunc_end2-rotate64
                                        # -- End function
	.globl	count_zeros                     # -- Begin function count_zeros
	.p2align	4
	.type	count_zeros,@function
count_zeros:                            # @count_zeros
# %bb.0:
	bsr	eax, edi
	xor	eax, 31
	rep		bsf	ecx, edi
	add	ecx, eax
	bsr	rdx, rsi
	xor	edx, 63
	rep		bsf	rax, rsi
	add	eax, edx
	add	eax, ecx
                                        # kill: def $eax killed $eax killed $rax
	ret
.Lfunc_end3:
	.size	count_zeros, .Lfunc_end3-count_zeros
                                        # -- End function
	.globl	swap_bytes                      # -- Begin function swap_bytes
	.p2align	4
	.type	swap_bytes,@function
swap_bytes:                             # @swap_bytes
# %bb.0:
                                        # kill: def $edi killed $edi def $rdi
	bswap	edi
	bswap	rsi
	lea	rax, [rsi + rdi]
	ret
.Lfunc_end4:
	.size	swap_bytes, .Lfunc_end4-swap_bytes
                                        # -- End function
	.globl	shifts                          # -- Begin function shifts
	.p2align	4
	.type	shifts,@function
shifts:                                 # @shifts
# %bb.0:
	mov	ecx, edx
	mov	edx, edi
	sar	edx, cl
	mov	r8d, edi
	shl	r8d, cl
	mov	eax, edi
	not	eax
	add	r8d, edx
	sar	edi, 4
	mov	edx, eax
	and	edx, 4080
	add	edx, edi
	xor	eax, esi
                                        # kill: def $cl killed $cl killed $ecx
	shr	esi, cl
	add	eax, edx
	add	eax, r8d
	add	eax, esi
	ret
.Lfunc_end5:
	.size	shifts, .Lfunc_end5-shifts
                                        # -- End function
	.globl	test_bit                        # -- Begin function test_bit
	.p2align	4
	.type	test_bit,@function
test_bit:                               # @test_bit
# %bb.0:
                                        # kill: def $esi killed $esi def $rsi
	bt	rdi, rsi
	mov	ecx, 20
	mov	eax, 10
	cmovae	eax, ecx
	ret
.Lfunc_end6:
	.size	test_bit, .Lfunc_end6-test_bit
                                        # -- End function
	.globl	fields                          # -- Begin function fields
	.p2align	4
	.type	fields,@function
fields:                                 # @fields
# %bb.0:
	mov	ecx, edi
	shr	ecx, 5
	and	ecx, 63
	mov	eax, edi
	shr	eax, 17
	and	eax, 2047
	add	eax, ecx
	shl	edi, 9
	sar	edi, 25
	add	eax, edi
	ret
.Lfunc_end7:
	.size	fields, .Lfunc_end7-fields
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
	push	rax
	mov	dword ptr [rsp + 4], -559038737
	mov	ebx, dword ptr [rsp + 4]
	mov	rax, rbx
	shl	rax, 19
	lea	r14, [rax + 8*rbx]
	mov	edi, ebx
	call	popcount_loop
	movsxd	r15, eax
	mov	edi, ebx
	mov	esi, 7
	call	rotate
	mov	r12d, eax
	add	r12, r15
	mov	rdi, r14
	mov	esi, 13
	call	rotate64
	mov	r15, rax
	add	r15, r12
	mov	edi, ebx
	shr	edi, 3
	mov	rsi, r14
	call	count_zeros
	mov	r12d, eax
	add	r12, r15
	mov	edi, ebx
	mov	rsi, r14
	call	swap_bytes
	mov	r15, rax
	movzx	edi, bx
	neg	edi
	mov	esi, ebx
	mov	edx, 5
	call	shifts
	movsxd	r13, eax
	add	r13, r15
	add	r13, r12
	mov	rdi, r14
	mov	esi, 3
	call	test_bit
	mov	ebp, eax
	mov	rdi, r14
	mov	esi, 40
	call	test_bit
	mov	r14d, eax
	add	r14d, ebp
	mov	edi, ebx
	call	fields
	movsxd	rcx, eax
	add	rcx, r14
	add	rcx, r13
	movabs	rdx, -6357848544429138281
	mov	rax, rcx
	mul	rdx
	shr	rdx, 16
	imul	eax, edx, 100003
	sub	ecx, eax
	mov	eax, ecx
	add	rsp, 8
	pop	rbx
	pop	r12
	pop	r13
	pop	r14
	pop	r15
	pop	rbp
	ret
.Lfunc_end8:
	.size	main, .Lfunc_end8-main
                                        # -- End function
	.section	".note.GNU-stack","",@progbits
