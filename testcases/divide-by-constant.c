// Division by a constant, which compilers turn into multiplications and shifts.
// expect: 59269
#include <stdint.h>

__attribute__((noinline)) int32_t signed_by_constants(int32_t x) {
    return x / 3 + x / 7 + x % 10 + x / 16 + x % 8 + x / -5;
}
__attribute__((noinline)) uint32_t unsigned_by_constants(uint32_t x) {
    return x / 3 + x / 7 + x % 10 + x / 1000000;
}
__attribute__((noinline)) int64_t signed64(int64_t x) {
    return x / 1000 + x % 3600;
}
__attribute__((noinline)) uint64_t unsigned64(uint64_t x) {
    return x / 1000000007ull + x % 10;
}

int main(void) {
    volatile int seed = 1234567;
    int s = seed;
    int64_t total = 0;
    total += signed_by_constants(s);
    total += signed_by_constants(-s);
    total += unsigned_by_constants((uint32_t)s * 3000u);
    total += signed64((int64_t)s * -987654);
    total += (int64_t)unsigned64((uint64_t)s * 0x123456789ull);
    return (int)(total % 100003);
}
