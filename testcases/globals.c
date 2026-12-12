// expect: 142
// Global variables that are written: initialised, zeroed, static and one reached through a constant pointer.
static int calls;
static int histogram[8];
int total;
int step = 3;
int *const target = &step;

__attribute__((noinline)) static void record(int value) {
    calls += 1;
    histogram[value & 7] += 1;
    total += value;
    step += *target & 1;
}

int main(void) {
    for (int i = 0; i < 16; i++) record(i);
    return total + calls + histogram[3] + step;
}
