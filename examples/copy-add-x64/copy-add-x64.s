CopyAdd(ArrayInt*, ArrayInt*):
        cmp     dword ptr [rsi], 0
        jle     .LBB0_3
        xor     eax, eax
.LBB0_2:
        mov     ecx, dword ptr [rsi + 4*rax + 4]
        inc     ecx
        mov     dword ptr [rdi + 4*rax + 4], ecx
        inc     rax
        movsxd  rcx, dword ptr [rsi]
        cmp     rax, rcx
        jl      .LBB0_2
.LBB0_3:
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
        call    CopyAdd(ArrayInt*, ArrayInt*)
        mov     eax, dword ptr [rsp + 108]
        add     rsp, 264
        ret
