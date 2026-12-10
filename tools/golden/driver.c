// Native driver for the golden tests. Usage: driver <case> <in.bin> <out.bin>
// The file holds a register state (800 bytes) followed by two 16 KiB memory areas ("buf" and "stack"),
// mapped at fixed addresses so that pointers have the same values in the emulator and here.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <mach/mach.h>

typedef struct {
  uint64_t x[32];
  uint64_t sp;
  uint64_t nzcv;
  uint64_t pad[2];
  uint8_t v[32][16];
} state_t;

#define AREA 0x4000

uint64_t g_ctx[2];
extern void (*cases[])(state_t *);
extern int ncases;

// Allocates AREA bytes at exactly `want`; fails (and overwrites nothing) when something is already mapped there.
static void *map_at(uint64_t want) {
  vm_address_t a = (vm_address_t)want;
  if (vm_allocate(mach_task_self(), &a, AREA, VM_FLAGS_FIXED) != KERN_SUCCESS) return NULL;
  return (void *)a;
}

int main(int argc, char **argv) {
  if (argc == 2) { // probe: print two addresses that can be mapped
    uint64_t found[2]; int n = 0;
    for (uint64_t a = 0x110000000ull; n < 2 && a < 0x7f0000000ull; a += 0x1000000ull) {
      void *p = map_at(a);
      if (p) { found[n++] = a; }
    }
    if (n < 2) return 1;
    printf("%llu %llu\n", (unsigned long long)found[0], (unsigned long long)found[1]);
    return 0;
  }
  if (argc != 6) return 2;
  int idx = atoi(argv[1]);
  if (idx < 0 || idx >= ncases) return 2;
  void *buf = map_at(strtoull(argv[4], 0, 10));
  void *stk = map_at(strtoull(argv[5], 0, 10));
  if (!buf || !stk) { fprintf(stderr, "cannot map the memory areas\n"); return 3; }
  static state_t st;
  FILE *f = fopen(argv[2], "rb");
  if (!f) return 4;
  if (fread(&st, sizeof st, 1, f) != 1 || fread(buf, AREA, 1, f) != 1 || fread(stk, AREA, 1, f) != 1) return 5;
  fclose(f);
  cases[idx](&st);
  f = fopen(argv[3], "wb");
  if (!f) return 6;
  fwrite(&st, sizeof st, 1, f);
  fwrite(buf, AREA, 1, f);
  fwrite(stk, AREA, 1, f);
  fclose(f);
  return 0;
}
