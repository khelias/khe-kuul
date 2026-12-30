import { defineConfig, devices } from '@playwright/test';

// not 8787, which `wrangler dev` uses, so the commit check can run beside it
const PORT = 8799;
// a Mac draws WebGL on its own graphics: drawn in software, a dozen globes at once starve each other past the page's own time limits
const launchOptions = process.platform === 'darwin' ? { args: ['--use-angle=metal', '--enable-gpu'] } : {};
const desktop = devices['Desktop Chrome'];

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // GitHub's machine draws the globes in software
  ...(process.env.CI ? { workers: 2 } : {}),
  reporter: 'list',
  use: { baseURL: `http://localhost:${String(PORT)}`, trace: 'off', launchOptions },
  projects: [
    { name: 'phone', use: { ...desktop, viewport: { width: 390, height: 844 } } },
    { name: 'desktop', grepInvert: /@phone/, use: { ...desktop, viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    // the local D1 gets its tables and the local R2 a made-up tile first
    command: `npx wrangler d1 migrations apply COUNTS --local && node e2e/geo3d-seed.mjs && npx wrangler dev --port ${String(PORT)} --ip 127.0.0.1`,
    url: `http://localhost:${String(PORT)}/`,
    env: { WRANGLER_SEND_METRICS: 'false', WRANGLER_HIDE_BANNER: 'true', WRANGLER_LOG_PATH: '.wrangler/logs' },
    reuseExistingServer: false,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
