CopyAddVectorizable(ArrayInt*, ArrayInt*):
        mov     eax, dword ptr [rsi]
        test    eax, eax
        jle     .LBB0_11
        cmp     eax, 8
        setb    cl
        mov     rdx, rsi
        sub     rdx, rdi
        cmp     rdx, -31
        setae   dl
        or      dl, cl
        je      .LBB0_3
        xor     ecx, ecx
        jmp     .LBB0_6
.LBB0_3:
        mov     ecx, eax
        and     ecx, 2147483640
        mov     edx, eax
        shr     edx, 3
        and     edx, 268435455
        shl     rdx, 5
        xor     r8d, r8d
        pcmpeqd xmm0, xmm0
.LBB0_4:
        movdqu  xmm1, xmmword ptr [rsi + r8 + 4]
        movdqu  xmm2, xmmword ptr [rsi + r8 + 20]
        psubd   xmm1, xmm0
        psubd   xmm2, xmm0
        movdqu  xmmword ptr [rdi + r8 + 4], xmm1
        movdqu  xmmword ptr [rdi + r8 + 20], xmm2
        add     r8, 32
        cmp     rdx, r8
        jne     .LBB0_4
        cmp     ecx, eax
        je      .LBB0_11
.LBB0_6:
        mov     r8, rax
        mov     rdx, rcx
        and     r8, 3
        je      .LBB0_9
        mov     rdx, rcx
.LBB0_8:
        mov     r9d, dword ptr [rsi + 4*rdx + 4]
        inc     r9d
        mov     dword ptr [rdi + 4*rdx + 4], r9d
        inc     rdx
        dec     r8
        jne     .LBB0_8
.LBB0_9:
        sub     rcx, rax
        cmp     rcx, -4
        ja      .LBB0_11
.LBB0_10:
        mov     ecx, dword ptr [rsi + 4*rdx + 4]
        inc     ecx
        mov     dword ptr [rdi + 4*rdx + 4], ecx
        mov     ecx, dword ptr [rsi + 4*rdx + 8]
        inc     ecx
        mov     dword ptr [rdi + 4*rdx + 8], ecx
        mov     ecx, dword ptr [rsi + 4*rdx + 12]
        inc     ecx
        mov     dword ptr [rdi + 4*rdx + 12], ecx
        mov     ecx, dword ptr [rsi + 4*rdx + 16]
        inc     ecx
        mov     dword ptr [rdi + 4*rdx + 16], ecx
        add     rdx, 4
        cmp     rax, rdx
        jne     .LBB0_10
.LBB0_11:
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
        sub     rsp, 264
        movaps  xmm0, xmmword ptr [rip + .LCPI1_0]
        movaps  xmmword ptr [rsp + 128], xmm0
        movaps  xmm1, xmmword ptr [rip + .LCPI1_1]
        movaps  xmmword ptr [rsp + 144], xmm1
        movaps  xmm2, xmmword ptr [rip + .LCPI1_2]
        movaps  xmmword ptr [rsp + 160], xmm2
        movaps  xmm3, xmmword ptr [rip + .LCPI1_3]
        movaps  xmmword ptr [rsp + 176], xmm3
        movaps  xmm4, xmmword ptr [rip + .LCPI1_4]
        movaps  xmmword ptr [rsp + 192], xmm4
        movaps  xmm5, xmmword ptr [rip + .LCPI1_5]
        movaps  xmmword ptr [rsp + 208], xmm5
        movaps  xmm6, xmmword ptr [rip + .LCPI1_6]
        movaps  xmmword ptr [rsp + 224], xmm6
        movups  xmm7, xmmword ptr [rsp + 236]
        movups  xmmword ptr [rsp + 108], xmm7
        movaps  xmmword ptr [rsp + 96], xmm6
        movaps  xmmword ptr [rsp + 80], xmm5
        movaps  xmmword ptr [rsp + 64], xmm4
        movaps  xmmword ptr [rsp + 48], xmm3
        movaps  xmmword ptr [rsp + 32], xmm2
        movaps  xmmword ptr [rsp + 16], xmm1
        movaps  xmmword ptr [rsp], xmm0
        mov     rdi, rsp
        lea     rsi, [rsp + 128]
        call    CopyAddVectorizable(ArrayInt*, ArrayInt*)
        mov     eax, dword ptr [rsp + 108]
        add     rsp, 264
        ret
