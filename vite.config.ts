import { defineConfig } from 'vitest/config';

// VITE_BASE is "/<repo-name>/" on GitHub Pages and "/" locally.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  build: { chunkSizeWarningLimit: 4000 },
  test: { include: ['src/**/*.test.ts', 'tools/**/*.test.ts'] },
});
