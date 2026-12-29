import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    exclude: ['**/.swarm/**', '**/node_modules/**', '**/dist/**', '**/site/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      reporter: ['text', 'json', 'lcov'],
      thresholds: {
        statements: 85,
        branches: 75,
        functions: 88,
        lines: 85,
      },
    },
  },
});
