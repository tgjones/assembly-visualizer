// A dense switch (usually a jump table or selects), a sparse one (usually comparisons), and one whose cases
// each call a function, which compiles to a jump table on both architectures.
// expect: 17887
__attribute__((noinline)) int op(int code, int a, int b) {
    switch (code) {
        case 0: return a + b;
        case 1: return a - b;
        case 2: return a * b;
        case 3: return a << (b & 7);
        case 4: return a ^ b;
        case 5: return a | b;
        case 6: return a > b ? a : b;
        case 7: return a & ~b;
        default: return -1;
    }
}
__attribute__((noinline)) int weight(char c) {
    switch (c) {
        case 'a': case 'e': case 'i': case 'o': case 'u': return 1;
        case 'k': return 5;
        case 'q': case 'z': return 10;
        case ' ': return 0;
        default: return 2;
    }
}

__attribute__((noinline)) int add3(int x) { return x + 3; }
__attribute__((noinline)) int twice(int x) { return x * 2; }
__attribute__((noinline)) int flip(int x) { return x ^ 0x55; }
__attribute__((noinline)) int down(int x) { return x - 7; }
__attribute__((noinline)) int apply(int code, int x) {
    switch (code) {
        case 0: return add3(x) + 1;
        case 1: return twice(x) - 2;
        case 2: return flip(x) * 3;
        case 3: return down(x) << 1;
        case 4: return add3(x) ^ 9;
        case 5: return twice(x) + x;
        case 6: return flip(x) + 11;
        case 7: return down(x) * 5;
        case 8: return add3(twice(x));
        case 9: return down(flip(x));
        default: return -1;
    }
}

int main(void) {
    volatile int seed = 41;
    int acc = seed;
    for (int i = 0; i < 12; i++) acc = (acc + op(i % 10, acc, i + 3)) & 0xffff;
    for (int i = 0; i < 12; i++) acc = (acc + apply(i, acc & 0xff)) & 0xffff;
    const char *s = "quick zebras like a sunny oak";
    for (; *s; s++) acc += weight(*s);
    return acc;
}
