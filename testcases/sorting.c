// Insertion sort and binary search.
// expect: 9016
__attribute__((noinline)) void sort(int *a, int n) {
    for (int i = 1; i < n; i++) {
        int x = a[i], j = i - 1;
        while (j >= 0 && a[j] > x) {
            a[j + 1] = a[j];
            j--;
        }
        a[j + 1] = x;
    }
}
__attribute__((noinline)) int find(const int *a, int n, int x) {
    int lo = 0, hi = n - 1;
    while (lo <= hi) {
        int mid = (lo + hi) / 2;
        if (a[mid] == x) return mid;
        if (a[mid] < x) lo = mid + 1;
        else hi = mid - 1;
    }
    return -1;
}

int main(void) {
    volatile int seed = 7;
    int a[16];
    unsigned r = (unsigned)seed;
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < 16; i++) {
        r = r * 1103515245u + 12345u;
        a[i] = (int)((r >> 16) % 100) - 50;
    }
    int key = a[5];
    sort(a, 16);
    int total = find(a, 16, key) * 1000 + find(a, 16, 1000);
#pragma clang loop vectorize(disable) unroll(disable)
    for (int i = 0; i < 16; i++) total += a[i] * i;
    return total;
}
