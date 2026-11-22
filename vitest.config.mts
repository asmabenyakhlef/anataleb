import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Tests cover plain TypeScript only (data layer, schemas, AI contract). Nothing here imports react-native.
export default defineConfig({
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts', 'examples/**/*.test.ts'],
    environment: 'node',
  },
});
