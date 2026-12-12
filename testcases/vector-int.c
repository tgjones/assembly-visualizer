// Loops over int arrays that the compiler vectorizes: multiply, minimum, maximum, absolute value, shifts, counting.
// expect: 21835
#include <stdint.h>
#define N 40

__attribute__((noinline)) int dot(const int *a, const int *b) {
    int t = 0;
    for (int i = 0; i < N; i++) t += a[i] * b[i];
    return t;
}
__attribute__((noinline)) int largest(const int *a) {
    int m = a[0];
    for (int i = 0; i < N; i++) m = a[i] > m ? a[i] : m;
    return m;
}
__attribute__((noinline)) int smallest(const int *a) {
    int m = a[0];
    for (int i = 0; i < N; i++) m = a[i] < m ? a[i] : m;
    return m;
}
__attribute__((noinline)) unsigned largest_unsigned(const unsigned *a) {
    unsigned m = 0;
    for (int i = 0; i < N; i++) m = a[i] > m ? a[i] : m;
    return m;
}
__attribute__((noinline)) int count_above(const int *a, int limit) {
    int n = 0;
    for (int i = 0; i < N; i++) n += a[i] > limit;
    return n;
}
__attribute__((noinline)) void transform(int *restrict d, const int *restrict s, int k) {
    for (int i = 0; i < N; i++) {
        int x = s[i];
        d[i] = ((x < 0 ? -x : x) << 2) + (x >> 1) - (int)((unsigned)x >> 29) + (x & 15) * k + (x | 3) - (x ^ k) + ~x;
    }
}
__attribute__((noinline)) int sum(const int *a) {
    int t = 0;
    for (int i = 0; i < N; i++) t += a[i];
    return t;
}

int main(void) {
    volatile int seed = 13;
    int a[N], b[N], c[N];
    for (int i = 0; i < N; i++) {
        a[i] = (i * seed) % 101 - 50;
        b[i] = 7 - i;
    }
    transform(c, a, seed);
    int total = dot(a, b) + largest(a) * 3 + smallest(a) * 5 + (int)largest_unsigned((const unsigned *)a) + count_above(a, 10) * 1000;
    return (total + sum(c)) % 100003;
}
