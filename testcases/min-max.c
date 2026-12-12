// Branch-free selection: minimum, maximum, absolute value, sign and conditional counting.
// expect: 65195
#include <stdint.h>

__attribute__((noinline)) int clamp(int x, int lo, int hi) {
    return x < lo ? lo : x > hi ? hi : x;
}
__attribute__((noinline)) int sign(int x) {
    return (x > 0) - (x < 0);
}
__attribute__((noinline)) int iabs(int x) {
    return x < 0 ? -x : x;
}
__attribute__((noinline)) int64_t labs64(int64_t x) {
    return x < 0 ? -x : x;
}
__attribute__((noinline)) uint32_t umax(uint32_t a, uint32_t b) {
    return a > b ? a : b;
}
__attribute__((noinline)) int pick(int a, int b, int c, int d) {
    int r = a == b ? c : d;
    r += a < b ? c + 1 : d;
    r += a >= b ? ~c : d;
    r += a != b ? -c : d;
    r += (unsigned)a <= (unsigned)b ? 1 : 0;
    r += a > 0 ? -1 : d;
    return r;
}

int main(void) {
    volatile int seed = 5;
    int s = seed;
    int64_t total = 0;
    for (int i = -20; i < 20; i += 3) {
        total += clamp(i * s, -30, 40);
        total += sign(i + s) * 100;
        total += iabs(i - s);
        total += labs64((int64_t)i << 20);
        total += umax((uint32_t)i, (uint32_t)s) & 0xfff;
        total += pick(i, s, i * 2, 7);
    }
    return (int)(total % 100003);
}
