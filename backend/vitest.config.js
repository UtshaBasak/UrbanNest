import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    globalSetup: './tests/helpers/globalSetup.js',
    setupFiles: './tests/helpers/setup.js',
    // Every file has a database of its own on one shared server
    env: { NODE_ENV: 'test', JWT_SECRET: 'only-used-by-the-tests' },
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
