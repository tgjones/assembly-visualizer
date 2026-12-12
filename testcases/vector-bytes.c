// Loops over bytes and shorts that the compiler vectorizes 16 or 8 at a time.
// expect: 93721
#include <stdint.h>
#define N 64

__attribute__((noinline)) void brighten(uint8_t *restrict d, const uint8_t *restrict s, int by) {
    for (int i = 0; i < N; i++) {
        int v = s[i] + by;
        d[i] = v > 255 ? 255 : v;
    }
}
__attribute__((noinline)) void average(uint8_t *restrict d, const uint8_t *restrict a, const uint8_t *restrict b) {
    for (int i = 0; i < N; i++) d[i] = (a[i] + b[i] + 1) >> 1;
}
__attribute__((noinline)) int total_bytes(const uint8_t *p) {
    int t = 0;
    for (int i = 0; i < N; i++) t += p[i];
    return t;
}
__attribute__((noinline)) int count_equal(const char *p, char c) {
    int n = 0;
    for (int i = 0; i < N; i++) n += p[i] == c;
    return n;
}
__attribute__((noinline)) uint8_t largest(const uint8_t *p) {
    uint8_t m = 0;
    for (int i = 0; i < N; i++) m = p[i] > m ? p[i] : m;
    return m;
}
__attribute__((noinline)) void mix16(int16_t *restrict d, const int16_t *restrict a, const int16_t *restrict b) {
    for (int i = 0; i < N; i++) d[i] = a[i] * b[i] + a[i] - (b[i] >> 2);
}
__attribute__((noinline)) int total_shorts(const int16_t *p) {
    int t = 0;
    for (int i = 0; i < N; i++) t += p[i];
    return t;
}

int main(void) {
    volatile int seed = 29;
    uint8_t a[N], b[N], c[N], d[N];
    int16_t x[N], y[N], z[N];
    for (int i = 0; i < N; i++) {
        a[i] = (uint8_t)(i * seed);
        b[i] = (uint8_t)(255 - i * 3);
        x[i] = (int16_t)(i * seed - 900);
        y[i] = (int16_t)(100 - i * 7);
    }
    brighten(c, a, 90);
    average(d, a, b);
    mix16(z, x, y);
    int total = total_bytes(c) + total_bytes(d) * 3 + count_equal((const char *)a, 29) * 1000 + largest(a) + total_shorts(z);
    return total % 100003;
}
