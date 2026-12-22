import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const isCi = process.env['CI'] !== undefined;

/** Browser tests run against the production build, served under the GitHub Pages path. */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  ...(isCi && { workers: 2 }),
  reporter: isCi
    ? [['github'], ['list'], ['html', { open: 'never' }]]
    : [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${PORT}/eye-on-cards/`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'mobile-chrome', use: { ...devices['Pixel 7'] } },
    { name: 'mobile-safari', use: { ...devices['iPhone 15'] } },
  ],
  webServer: {
    command: 'bun run build && bun scripts/preview.ts',
    url: `http://localhost:${PORT}/eye-on-cards/`,
    reuseExistingServer: !isCi,
    timeout: 120_000,
    env: { PORT: String(PORT) },
  },
});
