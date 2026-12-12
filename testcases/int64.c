// 64-bit arithmetic: a random number generator, wide multiplication and 128-bit addition.
// expect: 40057
#include <stdint.h>

__attribute__((noinline)) uint64_t xorshift(uint64_t *state) {
    uint64_t x = *state;
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
    *state = x;
    return x * 0x2545F4914F6CDD1Dull;
}
__attribute__((noinline)) uint64_t mul_high(uint64_t a, uint64_t b) {
    return (uint64_t)(((unsigned __int128)a * b) >> 64);
}
__attribute__((noinline)) int64_t mul_high_signed(int64_t a, int64_t b) {
    return (int64_t)(((__int128)a * b) >> 64);
}
__attribute__((noinline)) uint64_t add128(uint64_t alo, uint64_t ahi, uint64_t blo, uint64_t bhi) {
    unsigned __int128 a = ((unsigned __int128)ahi << 64) | alo;
    unsigned __int128 b = ((unsigned __int128)bhi << 64) | blo;
    unsigned __int128 c = a + b;
    unsigned __int128 d = a - (b >> 3);
    return (uint64_t)(c >> 32) ^ (uint64_t)(d >> 32);
}
__attribute__((noinline)) int64_t widen(int32_t a, int32_t b, uint32_t c, uint32_t d) {
    return (int64_t)a * b + (int64_t)((uint64_t)c * d) + (int64_t)a + (uint64_t)c;
}

int main(void) {
    volatile uint64_t seed = 88172645463325252ull;
    uint64_t state = seed;
    uint64_t total = 0;
    for (int i = 0; i < 6; i++) {
        uint64_t r = xorshift(&state);
        total += mul_high(r, state);
        total ^= (uint64_t)mul_high_signed((int64_t)r, -(int64_t)state);
        total += add128(r, state, total, r >> 1);
        total += (uint64_t)widen((int32_t)r, (int32_t)state, (uint32_t)(r >> 32), (uint32_t)(state >> 32));
    }
    return (int)(total % 100003);
}
