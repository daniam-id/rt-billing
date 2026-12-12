import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: './test-results',
  use: {
    baseURL: process.env.RT_BILLING_STATIC_DIR ? 'http://rt-billing.task.local' : 'http://127.0.0.1:3411',
    viewport: { width: 1440, height: 1000 },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
    screenshot: 'only-on-failure',
  },
  webServer: process.env.RT_BILLING_STATIC_DIR ? undefined : {
    command: 'NEXT_PUBLIC_DEMO_MODE=false NEXT_PUBLIC_API_URL=http://127.0.0.1:3411 node ../../node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3411',
    url: 'http://127.0.0.1:3411/login/',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
