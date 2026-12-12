// Structures with fields of different sizes, copied and passed by value.
// expect: -80246
#include <stdint.h>

struct item {
    uint8_t kind;
    int8_t delta;
    uint16_t count;
    int32_t price;
    int64_t total;
};
struct point { int x, y, z, w; };

__attribute__((noinline)) void init(struct item *it, int i) {
    it->kind = (uint8_t)(i % 3);
    it->delta = (int8_t)(i * 37);
    it->count = (uint16_t)(i * 1000);
    it->price = 100 - i * 30;
    it->total = 0;
}
__attribute__((noinline)) void update(struct item *it) {
    it->total = (int64_t)it->count * it->price + it->delta;
    it->count++;
    it->kind ^= 1;
}
__attribute__((noinline)) struct point add(struct point a, struct point b) {
    struct point r = {a.x + b.x, a.y + b.y, a.z - b.z, a.w * b.w};
    return r;
}

int main(void) {
    volatile int seed = 2;
    struct item items[5];
    struct point p = {seed, 2, 3, 4};
    struct point q = {10, 20, 30, seed};
    int64_t total = 0;
    for (int i = 0; i < 5; i++) {
        init(&items[i], i + seed);
        update(&items[i]);
        struct item copy = items[i];
        total += copy.total + copy.count + copy.kind;
        p = add(p, q);
    }
    total += p.x + p.y * 3 + p.z * 5 + p.w;
    return (int)(total % 100003);
}
