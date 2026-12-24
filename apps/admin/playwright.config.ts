import { defineConfig, devices } from '@playwright/test';

const port = 3001;
const mockPort = 4011;
// Set E2E_API_BASE_URL to run against a real backend instead of the mock.
const apiBaseUrl =
  process.env.E2E_API_BASE_URL ?? `http://localhost:${mockPort}`;
const useMock = !process.env.E2E_API_BASE_URL;
// A TOTP step is taken once, so admin sign-ins run in one worker and may wait for the next step.
const hasAdminTotp = !!process.env.E2E_ADMIN_TOTP_SECRET;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  ...(hasAdminTotp ? { workers: 1, timeout: 120_000 } : {}),
  ...(useMock ? {} : { expect: { timeout: 15_000 } }),
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    locale: 'ko-KR',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    ...(useMock
      ? [
          {
            command: 'node ../../packages/mock-backend/server.js',
            url: `http://localhost:${mockPort}/health`,
            env: { MOCK_BACKEND_PORT: String(mockPort) },
            reuseExistingServer: !process.env.CI,
          },
        ]
      : []),
    {
      command: `pnpm exec next start --port ${port}`,
      url: `http://localhost:${port}`,
      env: {
        API_BASE_URL: apiBaseUrl,
        AUTH_ISSUER: 'blueprint-auth',
        AUTH_AUDIENCE: 'blueprint',
        STORAGE_ORIGINS:
          process.env.E2E_STORAGE_ORIGINS ?? `http://localhost:${mockPort}`,
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
