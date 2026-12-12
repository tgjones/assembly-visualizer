// Element-wise floating-point loops that the compiler vectorizes.
// expect: 4662
#define N 24

__attribute__((noinline)) void saxpy(float *restrict y, const float *restrict x, float k) {
    for (int i = 0; i < N; i++) y[i] += k * x[i];
}
__attribute__((noinline)) void shape(float *restrict d, const float *restrict a, const float *restrict b) {
    for (int i = 0; i < N; i++) {
        float hi = a[i] > b[i] ? a[i] : b[i];
        d[i] = (hi - a[i] * 0.5f) / (b[i] + 100.0f) + __builtin_sqrtf(__builtin_fabsf(a[i]));
    }
}
__attribute__((noinline)) void scale(double *restrict d, const double *restrict s) {
    for (int i = 0; i < N; i++) d[i] = s[i] * 1.5 - 2.0;
}
__attribute__((noinline)) void to_float(float *restrict d, const int *restrict s) {
    for (int i = 0; i < N; i++) d[i] = (float)s[i];
}
__attribute__((noinline)) void to_int(int *restrict d, const float *restrict s) {
    for (int i = 0; i < N; i++) d[i] = (int)(s[i] * 16.0f);
}

int main(void) {
    volatile int seed = 6;
    int n[N], out[N];
    float x[N], y[N], d[N];
    double p[N], q[N];
    for (int i = 0; i < N; i++) n[i] = (i - 10) * seed;
    to_float(x, n);
    for (int i = 0; i < N; i++) {
        y[i] = (float)(i * 2);
        p[i] = (double)i * seed;
    }
    saxpy(y, x, 0.25f);
    shape(d, x, y);
    scale(q, p);
    to_int(out, d);
    int total = 0;
    for (int i = 0; i < N; i++) total += out[i] + (int)q[i];
    return total;
}
