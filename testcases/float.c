// Single-precision floating point: arithmetic, comparison and conversion.
// expect: -2739
#include <stdint.h>

__attribute__((noinline)) float dot(const float *a, const float *b, int n) {
    float t = 0;
    for (int i = 0; i < n; i++) t += a[i] * b[i];
    return t;
}
__attribute__((noinline)) float largest(const float *a, int n) {
    float m = a[0];
    for (int i = 1; i < n; i++)
        if (a[i] > m) m = a[i];
    return m;
}
__attribute__((noinline)) float formula(float x, float y) {
    float d = __builtin_sqrtf(x * x + y * y);
    return (d - x) / (y + 1.5f) - __builtin_fabsf(x - y) * -y;
}
__attribute__((noinline)) int convert(float f, unsigned u, long long big) {
    float g = f + (float)u + (float)big;
    return (int)g + (int)(unsigned)(f * 2) + (int)(long long)(g / 3) + (f < 0) + (f == 2.5f) * 10;
}

int main(void) {
    volatile int seed = 3;
    float a[8], b[8];
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < 8; i++) {
        a[i] = (float)(i * seed) * 0.5f;
        b[i] = (float)(8 - i) * 1.25f;
    }
    float t = dot(a, b, 8) + largest(a, 8) * 100 + formula((float)seed, 4);
    return (int)t + convert((float)seed - 0.5f, 7u * seed, -1000LL * seed) + convert(-0.25f, 1, 2);
}
