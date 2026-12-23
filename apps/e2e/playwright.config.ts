import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

/** Claude's cloud machines come with this one. Everywhere else: npx playwright install chromium */
const installed = '/opt/pw-browsers/chromium';

export default defineConfig({
  testDir: '.',
  // One test with real minutes in it: the held seat, and a clock that runs out.
  timeout: 8 * 60_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: 'list',
  use: {
    // Nothing on these screens should take longer to press or open.
    actionTimeout: 15_000,
    navigationTimeout: 15_000,
    launchOptions: existsSync(installed) ? { executablePath: installed } : {},
  },
});
