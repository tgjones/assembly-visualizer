SumArray(ArrayInt*):
        mov     ecx, dword ptr [rdi]
        test    ecx, ecx
        jle     .LBB0_1
        cmp     ecx, 8
        jae     .LBB0_4
        xor     edx, edx
        xor     eax, eax
        jmp     .LBB0_7
.LBB0_1:
        xor     eax, eax
        ret
.LBB0_4:
        mov     edx, ecx
        and     edx, 2147483640
        mov     eax, ecx
        shr     eax, 3
        and     eax, 268435455
        shl     rax, 5
        pxor    xmm0, xmm0
        xor     esi, esi
        pxor    xmm1, xmm1
.LBB0_5:
        movdqu  xmm2, xmmword ptr [rdi + rsi + 4]
        paddd   xmm1, xmm2
        movdqu  xmm2, xmmword ptr [rdi + rsi + 20]
        paddd   xmm0, xmm2
        add     rsi, 32
        cmp     rax, rsi
        jne     .LBB0_5
        paddd   xmm0, xmm1
        pshufd  xmm1, xmm0, 238
        paddd   xmm1, xmm0
        pshufd  xmm0, xmm1, 85
        paddd   xmm0, xmm1
        movd    eax, xmm0
        cmp     edx, ecx
        je      .LBB0_8
.LBB0_7:
        add     eax, dword ptr [rdi + 4*rdx + 4]
        inc     rdx
        cmp     rcx, rdx
        jne     .LBB0_7
.LBB0_8:
        ret

.LCPI1_0:
        .long   27
        .long   42
        .long   41
        .long   17
.LCPI1_1:
        .long   8
        .long   33
        .long   25
        .long   4
.LCPI1_2:
        .long   49
        .long   12
        .long   37
        .long   21
.LCPI1_3:
        .long   6
        .long   44
        .long   29
        .long   15
.LCPI1_4:
        .long   3
        .long   38
        .long   22
        .long   47
.LCPI1_5:
        .long   10
        .long   31
        .long   19
        .long   50
.LCPI1_6:
        .long   7
        .long   26
        .long   35
        .long   13
main:
        sub     rsp, 136
        movaps  xmm0, xmmword ptr [rip + .LCPI1_0]
        movaps  xmmword ptr [rsp], xmm0
        movaps  xmm0, xmmword ptr [rip + .LCPI1_1]
        movaps  xmmword ptr [rsp + 16], xmm0
        movaps  xmm0, xmmword ptr [rip + .LCPI1_2]
        movaps  xmmword ptr [rsp + 32], xmm0
        movaps  xmm0, xmmword ptr [rip + .LCPI1_3]
        movaps  xmmword ptr [rsp + 48], xmm0
        movaps  xmm0, xmmword ptr [rip + .LCPI1_4]
        movaps  xmmword ptr [rsp + 64], xmm0
        movaps  xmm0, xmmword ptr [rip + .LCPI1_5]
        movaps  xmmword ptr [rsp + 80], xmm0
        movaps  xmm0, xmmword ptr [rip + .LCPI1_6]
        movaps  xmmword ptr [rsp + 96], xmm0
        mov     rdi, rsp
        call    SumArray(ArrayInt*)
        add     rsp, 136
        ret
