// 8-bit and 16-bit integers: loads that widen, stores that truncate, arithmetic that wraps.
// expect: 61733
#include <stdint.h>

__attribute__((noinline)) int32_t sum16(const int16_t *p, int n) {
    int32_t t = 0;
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < n; i++) t += p[i] * 3;
    return t;
}
__attribute__((noinline)) uint32_t sumu16(const uint16_t *p, int n) {
    uint32_t t = 0;
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < n; i++) t += p[i];
    return t;
}
__attribute__((noinline)) void fill(int16_t *s, uint16_t *u, uint8_t *b, int n, int step) {
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < n; i++) {
        s[i] = (int16_t)(i * step - 20000);
        u[i] = (uint16_t)(i * step * 7);
        b[i] = (uint8_t)(i * step);
    }
}
__attribute__((noinline)) int wrap(uint8_t a, uint8_t b, int16_t c, int8_t d) {
    uint8_t x = a + b;
    int16_t y = c * d;
    int8_t z = a - b;
    uint16_t w = c + a;
    return x + y * 2 + z * 3 + w + (a < b) + (c < d);
}

int main(void) {
    volatile int seed = 3111;
    int s = seed;
    int16_t a[12];
    uint16_t b[12];
    uint8_t c[12];
    fill(a, b, c, 12, s);
    int total = sum16(a, 12) + (int)sumu16(b, 12);
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < 12; i++) total += wrap(c[i], c[11 - i], a[i], (int8_t)b[i]);
    return total % 100003;
}
