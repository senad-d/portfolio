import { defineConfig, devices } from '@playwright/test';

const isCi = Boolean(process.env.CI);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 1 : 0,
  workers: isCi ? 1 : undefined,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'mobile-chrome',
      use: { ...devices['Pixel 5'] },
    },
  ],
  webServer: {
    // Keep preview in the foreground so Playwright can manage it in agent sessions.
    command:
      'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --ignore-lock',
    url: 'http://127.0.0.1:4173/portfolio/',
    reuseExistingServer: !isCi,
    timeout: 120_000,
  },
});
