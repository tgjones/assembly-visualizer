// Native driver for the golden tests. Usage: driver <case> <in.bin> <out.bin> <buf address> <stack address>
// The input holds one or more records: a register state followed by two 16 KiB memory areas ("buf" and "stack").
// The case runs once per record. The areas are mapped at the same addresses every time, so that pointers have the
// same values in the emulator and here.
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifdef __APPLE__
#include <mach/mach.h>
#else
#include <sys/mman.h>
#endif

// What a case reads its registers from and writes them back to; each ISA's wrapper knows the layout.
#ifdef __x86_64__
typedef struct {
  uint64_t x[16];
  uint64_t flags;
  uint64_t pad;
  uint8_t v[16][16];
} state_t;
#else
typedef struct {
  uint64_t x[32];
  uint64_t sp;
  uint64_t nzcv;
  uint64_t pad[2];
  uint8_t v[32][16];
} state_t;
#endif

#define AREA 0x4000

uint64_t g_ctx[2];
extern void (*cases[])(state_t *);
extern int ncases;

// Allocates AREA bytes at exactly `want`; fails (and overwrites nothing) when something is already mapped there.
static void *map_at(uint64_t want) {
#ifdef __APPLE__
  vm_address_t a = (vm_address_t)want;
  if (vm_allocate(mach_task_self(), &a, AREA, VM_FLAGS_FIXED) != KERN_SUCCESS) return NULL;
  return (void *)a;
#else
  // Without MAP_FIXED the address is a hint: take the mapping only when the kernel honoured it.
  void *p = mmap((void *)want, AREA, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
  if (p == MAP_FAILED) return NULL;
  if (p != (void *)want) { munmap(p, AREA); return NULL; }
  return p;
#endif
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
  FILE *in = fopen(argv[2], "rb");
  if (!in) return 4;
  FILE *out = fopen(argv[3], "wb");
  if (!out) return 6;
  int records = 0;
  while (fread(&st, sizeof st, 1, in) == 1) {
    if (fread(buf, AREA, 1, in) != 1 || fread(stk, AREA, 1, in) != 1) return 5;
    cases[idx](&st);
    fwrite(&st, sizeof st, 1, out);
    fwrite(buf, AREA, 1, out);
    fwrite(stk, AREA, 1, out);
    records++;
  }
  if (!records) return 5;
  fclose(in);
  fclose(out);
  return 0;
}
