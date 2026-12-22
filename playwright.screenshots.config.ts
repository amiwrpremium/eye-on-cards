import { defineConfig, devices } from '@playwright/test';

import browserTests from './playwright.config.ts';

/**
 * Captures the screenshots in docs/screenshots. Same server as the browser
 * tests, one browser, and only `*.capture.ts` files: `make screenshots`.
 */
export default defineConfig({
  ...browserTests,
  testMatch: '**/*.capture.ts',
  outputDir: 'test-results/screenshots',
  retries: 0,
  reporter: [['list']],
  projects: [{ name: 'screenshots', use: { ...devices['Desktop Chrome'] } }],
});
