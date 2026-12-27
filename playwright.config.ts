import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Uses the installed Brave on my laptop to save disk space, and Playwright's Chromium in CI.
const brave = '/usr/bin/brave-browser';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: 'http://localhost:4180/gym-log/',
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    // Not India on purpose: dates must still follow Asia/Kolkata.
    timezoneId: 'America/New_York',
    screenshot: 'only-on-failure',
    launchOptions: !process.env.CI && existsSync(brave) ? { executablePath: brave } : {},
  },
  webServer: { command: 'npm run build && npm run preview', url: 'http://localhost:4180/gym-log/', reuseExistingServer: false, timeout: 120_000 },
});
