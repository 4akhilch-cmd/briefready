/**
 * @file Vitest config for the live Gemini evaluation (`npm run eval`).
 * Separate from unit tests: it needs GEMINI_API_KEY and makes real API calls.
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/eval/**/*.eval.ts'],
    environment: 'node',
    testTimeout: 600_000,
  },
});
