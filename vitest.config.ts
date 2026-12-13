import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/core/src/**/*.test.ts'],
    coverage: {
      provider: 'v8', include: ['packages/core/src/index.ts'],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
      reporter: ['text', 'json-summary'],
    },
  },
});
