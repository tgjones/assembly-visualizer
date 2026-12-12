// 64-bit sums, two lanes at a time.
// expect: -11879
#include <stdint.h>
#define N 32

__attribute__((noinline)) int64_t widening_sum(const int32_t *p) {
    int64_t t = 0;
    for (int i = 0; i < N; i++) t += p[i];
    return t;
}
__attribute__((noinline)) uint64_t widening_sum_unsigned(const uint32_t *p) {
    uint64_t t = 0;
    for (int i = 0; i < N; i++) t += p[i];
    return t;
}
__attribute__((noinline)) int64_t widening_dot(const int32_t *a, const int32_t *b) {
    int64_t t = 0;
    for (int i = 0; i < N; i++) t += (int64_t)a[i] * b[i];
    return t;
}
__attribute__((noinline)) void combine(uint64_t *restrict d, const uint64_t *restrict a, const uint64_t *restrict b) {
    for (int i = 0; i < N; i++) d[i] = ((a[i] + b[i]) ^ (a[i] << 5)) - (b[i] >> 3);
}

int main(void) {
    volatile int seed = 123456;
    int32_t a[N], b[N];
    uint64_t x[N], y[N], z[N];
    for (int i = 0; i < N; i++) {
        a[i] = (i - 16) * seed * 1000;
        b[i] = 1000 - i * 77;
        x[i] = (uint64_t)seed * (i + 1) * 0x100000001ull;
        y[i] = (uint64_t)i << 40;
    }
    combine(z, x, y);
    int64_t t = widening_sum(a) + (int64_t)widening_sum_unsigned((const uint32_t *)a) + widening_dot(a, b);
    for (int i = 0; i < N; i++) t += (int64_t)(z[i] % 1000);
    return (int)(t % 100003);
}
