import { defineConfig, devices } from '@playwright/test';

const port = process.env.STUDYFLOW_TEST_PORT || '8790';
const baseURL = `http://localhost:${port}`;
export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  timeout: 90_000,
  reporter: [['list'], ['json', { outputFile: 'test-results/playwright.json' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL,
    launchOptions: process.env.STUDYFLOW_CHROMIUM ? { executablePath: process.env.STUDYFLOW_CHROMIUM } : {},
  },
  webServer: {
    command: 'node tests/fixtures/serve.mjs',
    url: `${baseURL}/api/v1/health`,
    timeout: 90_000,
    reuseExistingServer: false,
    stderr: 'pipe',
  },
});
