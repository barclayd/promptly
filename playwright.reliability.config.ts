import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

const port = process.env.PLAYWRIGHT_PORT ?? '5173';
if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) {
  throw new Error('PLAYWRIGHT_PORT must be an integer between 1 and 65535');
}
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  ...base,
  retries: 0,
  workers: 2,
  testMatch:
    /(?:^|[\\/])(?:[^\\/]+-reliability|smoke|navigation|theme|redirect-after-auth)\.spec\.ts$/,
  use: { ...base.use, baseURL },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  webServer: {
    command: `bun run dev --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
