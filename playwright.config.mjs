import { defineConfig, devices } from '@playwright/test';

const local = 'http://localhost:3184';
const baseURL = process.env.SCTA_TEST_ORIGIN ?? local;

export default defineConfig({
  testDir: './tests/public-web',
  timeout: 45_000,
  workers: process.env.CI ? 2 : 1,
  reporter: 'list',
  use: { baseURL, timezoneId: 'Asia/Shanghai', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--enable-unsafe-swiftshader'] } } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: process.env.SCTA_TEST_ORIGIN ? undefined : {
    command: 'npm run start -- --hostname localhost --port 3184',
    url: local,
    reuseExistingServer: !process.env.CI,
  },
});
