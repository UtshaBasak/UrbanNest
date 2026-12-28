import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    globalSetup: './tests/helpers/globalSetup.js',
    setupFiles: './tests/helpers/setup.js',
    // Every file has a database of its own on one shared server
    env: {
      NODE_ENV: 'test',
      JWT_SECRET: 'only-used-by-the-tests',
      // Off, whatever the developer's machine has set. The tests of photos and emails turn them on.
      CLOUDINARY_CLOUD_NAME: '',
      SMTP_USER: '',
      ADMIN_EMAILS: '',
    },
    testTimeout: 20_000,
    hookTimeout: 60_000,
  },
});
