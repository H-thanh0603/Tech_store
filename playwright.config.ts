import { defineConfig, devices } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:3000'
const ADMIN_SPEC_RE = /(?:^|\/)admin-[^/]+\.spec\.ts$/
const ADMIN_SETUP_RE = /(?:^|\/)admin\.setup\.ts$/

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  timeout: 30_000,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'admin-setup',
      testMatch: ADMIN_SETUP_RE,
    },
    {
      // No credentials: guest flows + redirect guards. Must NOT inherit the
      // admin storageState, or guest-redirect assertions see a session.
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
      testIgnore: [ADMIN_SPEC_RE, ADMIN_SETUP_RE],
    },
    {
      // Single shared admin session from admin-setup (MFA verify is
      // fail-closed 10/15min — per-test logins burn the bucket and flake).
      name: 'chromium-admin',
      use: { ...devices['Desktop Chrome'], storageState: 'test-results/.admin-auth.json' },
      testMatch: ADMIN_SPEC_RE,
      dependencies: ['admin-setup'],
    },
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testIgnore: [ADMIN_SPEC_RE, ADMIN_SETUP_RE],
    },
  ],
  webServer: {
    // Admin login needs a seeded Supabase account: `npm run admin:seed`
    // (idempotent) against the local stack before running this suite.
    // CI runs against the built production bundle (`next start`) so prod
    // CSP, headers, and hydration are exercised rather than dev mode.
    command: process.env.CI ? 'npm run start' : 'npm run dev',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
