import { defineConfig, devices } from '@playwright/test';

const port = 3000;
const mockPort = 4010;
// Not the backend's own origin, so a page without AVATAR_ORIGINS shows no photo.
const photoPort = 4110;
// Set E2E_API_BASE_URL to run against a real backend instead of the mock.
const apiBaseUrl =
  process.env.E2E_API_BASE_URL ?? `http://localhost:${mockPort}`;
const useMock = !process.env.E2E_API_BASE_URL;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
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
            env: {
              MOCK_BACKEND_PORT: String(mockPort),
              MOCK_PHOTO_PORT: String(photoPort),
            },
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
        ...(useMock ? { FLAGS_FILE: 'e2e/flags.json' } : {}),
        PASSWORD_RESET_ENABLED: 'true',
        AVATAR_ORIGINS:
          process.env.E2E_AVATAR_ORIGINS ?? `http://localhost:${photoPort}`,
        STORAGE_ORIGINS:
          process.env.E2E_STORAGE_ORIGINS ?? `http://localhost:${mockPort}`,
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
