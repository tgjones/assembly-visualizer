// Multiplication, division and remainder, 32-bit and 64-bit.
// expect: 20606
#include <stdint.h>

__attribute__((noinline)) int32_t mix32(int32_t a, int32_t b) {
    return a * b + a / b - a % b + -b + a * 10 - b * 7;
}
__attribute__((noinline)) uint32_t mixu32(uint32_t a, uint32_t b) {
    return a / b + a % b + (a - a * b);
}
__attribute__((noinline)) int64_t mix64(int64_t a, int64_t b, int64_t c) {
    return a * b + c - a / b + c % b;
}
__attribute__((noinline)) uint64_t mixu64(uint64_t a, uint64_t b) {
    return a / b * 3 + a % b;
}

int main(void) {
    volatile int seed = 17;
    int s = seed;
    int total = 0;
    total += mix32(s * 9, 7);
    total += mix32(-s, 3);
    total += (int)mixu32(1000u + s, 13);
    total += (int)mix64((int64_t)s << 33, -5, 100);
    total += (int)mixu64((uint64_t)s * 1000000007ull, 97);
    return total & 0xffff;
}
