import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/preview',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: './test-results/preview',
  use: {
    baseURL: 'http://127.0.0.1:3412',
    viewport: { width: 1440, height: 900 },
    contextOptions: { reducedMotion: 'reduce' },
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/google-chrome' },
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'NEXT_PUBLIC_DEMO_MODE=true NEXT_PUBLIC_API_URL=http://127.0.0.1:3412 node ../../node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port 3412',
    url: 'http://127.0.0.1:3412/',
    reuseExistingServer: false,
    timeout: 120000,
  },
});
