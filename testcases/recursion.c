// Recursive and looping calls: Fibonacci, greatest common divisor, Collatz.
// expect: 144967
__attribute__((noinline)) int fib(int n) {
    return n < 2 ? n : fib(n - 1) + fib(n - 2);
}
__attribute__((noinline)) unsigned gcd(unsigned a, unsigned b) {
    return b == 0 ? a : gcd(b, a % b);
}
__attribute__((noinline)) int collatz(long long x) {
    int steps = 0;
    while (x != 1) {
        x = (x & 1) ? 3 * x + 1 : x / 2;
        steps++;
    }
    return steps;
}
__attribute__((noinline)) int apply(int (*f)(int), int x) {
    return f(x) + 1;
}

int main(void) {
    volatile int seed = 12;
    int s = seed;
    return fib(s) * 1000 + (int)gcd(s * 91u, s * 35u) * 10 + collatz(s * 9) + apply(fib, 7);
}
