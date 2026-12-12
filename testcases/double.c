// Double precision: Newton's method, a polynomial and mixing with integers and floats.
// expect: 7103
#include <stdint.h>

__attribute__((noinline)) double root(double x) {
    double r = x;
    for (int i = 0; i < 20; i++) {
        double next = 0.5 * (r + x / r);
        if (__builtin_fabs(next - r) < 1e-12) break;
        r = next;
    }
    return r;
}
__attribute__((noinline)) double poly(const double *c, int n, double x) {
    double y = 0;
    for (int i = 0; i < n; i++) y = y * x + c[i];
    return y;
}
__attribute__((noinline)) double extremes(double a, double b) {
    double lo = a < b ? a : b;
    double hi = a > b ? a : b;
    return hi - lo + __builtin_sqrt(hi * hi + 1) + -lo;
}
__attribute__((noinline)) long long mixed(float f, double d, int i, uint64_t u) {
    double s = (double)f * d + (double)i - (double)u;
    float back = (float)s;
    return (long long)s + (int)back + (s <= d) + (s != s);
}

int main(void) {
    volatile int seed = 5;
    double c[5] = {1.0, -2.0, 3.5, -4.25, (double)seed};
    double t = root(seed * 1000.0) * 100 + poly(c, 5, 1.5) * 10 + extremes(seed, -seed * 0.5);
    return (int)(t + mixed(1.5f, 2.25, -seed, 3u * seed));
}
