import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run start -w @supportdesk/api',
      url: 'http://127.0.0.1:4000/api/health',
      timeout: 90000,
      reuseExistingServer: false,
    },
    {
      command: 'npm run start -w @supportdesk/web',
      url: 'http://localhost:3000/api/health',
      timeout: 90000,
      reuseExistingServer: false,
    },
  ],
});
