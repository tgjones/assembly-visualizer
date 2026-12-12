// Bytes: walking a string, classifying and changing characters.
// expect: 23483
#include <stdint.h>

__attribute__((noinline)) int length(const char *s) {
    int n = 0;
    while (s[n]) n++;
    return n;
}
__attribute__((noinline)) void to_upper(char *s) {
    for (; *s; s++)
        if (*s >= 'a' && *s <= 'z') *s -= 32;
}
__attribute__((noinline)) int vowels(const char *s) {
    int n = 0;
    for (; *s; s++) {
        char c = *s | 32;
        if (c == 'a' || c == 'e' || c == 'i' || c == 'o' || c == 'u') n++;
    }
    return n;
}
__attribute__((noinline)) uint32_t hash(const unsigned char *s) {
    uint32_t h = 2166136261u;
    while (*s) h = (h ^ *s++) * 16777619u;
    return h;
}
__attribute__((noinline)) int signed_bytes(const signed char *p, int n) {
    int t = 0;
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < n; i++) t += p[i] < 0 ? -2 * p[i] : p[i];
    return t;
}
__attribute__((noinline)) void reverse(char *s, int n) {
    for (int i = 0, j = n - 1; i < j; i++, j--) {
        char t = s[i];
        s[i] = s[j];
        s[j] = t;
    }
}

int main(void) {
    volatile char first = 'h';
    char text[24];
    const char *source = "xello, assembly world!";
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < 23; i++) text[i] = source[i];
    text[0] = first;
    int total = length(text) * 1000 + vowels(text) * 100;
    total += (int)(hash((const unsigned char *)text) % 997);
    to_upper(text);
    reverse(text, length(text));
    total += (int)(hash((const unsigned char *)text) % 991);
    total += signed_bytes((const signed char *)"\x01\xff\x80\x7f\x10\xf0", 6);
    return total;
}
