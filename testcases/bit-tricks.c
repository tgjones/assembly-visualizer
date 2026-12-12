// Shifts, rotates, bit counting and byte swapping.
// expect: 92324
#include <stdint.h>

__attribute__((noinline)) int popcount_loop(uint32_t x) {
    int n = 0;
    while (x) {
        x &= x - 1;
        n++;
    }
    return n;
}
__attribute__((noinline)) uint32_t rotate(uint32_t x, int n) {
    return (x << (n & 31)) | (x >> (-n & 31));
}
__attribute__((noinline)) uint64_t rotate64(uint64_t x, int n) {
    return (x >> (n & 63)) | (x << (-n & 63));
}
__attribute__((noinline)) int count_zeros(uint32_t x, uint64_t y) {
    return __builtin_clz(x) + __builtin_ctz(x) + __builtin_clzll(y) + __builtin_ctzll(y);
}
__attribute__((noinline)) uint64_t swap_bytes(uint32_t x, uint64_t y) {
    return __builtin_bswap32(x) + __builtin_bswap64(y);
}
__attribute__((noinline)) int32_t shifts(int32_t x, uint32_t u, int n) {
    return (x >> n) + (x << n) + (int32_t)(u >> n) + (x >> 4) + (~x & 0xff0) + (x ^ ~(int32_t)u);
}
__attribute__((noinline)) int test_bit(uint64_t set, int i) {
    return (set >> i) & 1 ? 10 : 20;
}
__attribute__((noinline)) int fields(uint32_t x) {
    return ((x >> 5) & 0x3f) + ((x >> 17) & 0x7ff) + (int)((int32_t)(x << 9) >> 25);
}

int main(void) {
    volatile uint32_t seed = 0xdeadbeef;
    uint32_t s = seed;
    uint64_t wide = (uint64_t)s * 0x10001u << 3;
    uint64_t total = 0;
    total += popcount_loop(s);
    total += rotate(s, 7);
    total += rotate64(wide, 13);
    total += count_zeros(s >> 3, wide);
    total += swap_bytes(s, wide);
    total += shifts(-(int32_t)(s & 0xffff), s, 5);
    total += test_bit(wide, 3) + test_bit(wide, 40);
    total += fields(s);
    return (int)(total % 100003);
}
