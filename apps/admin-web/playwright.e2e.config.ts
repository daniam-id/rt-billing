import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: './test-results/e2e',
  timeout: 120000,
  expect: { timeout: 10000 },
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: 'http://127.0.0.1:3412',
    viewport: { width: 1440, height: 1000 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'NEXT_PUBLIC_DEMO_MODE=false NEXT_PUBLIC_API_URL=http://127.0.0.1:3413 node ../../node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3412',
    url: 'http://127.0.0.1:3412/login/',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
