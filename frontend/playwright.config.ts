import { defineConfig } from '@playwright/test';

const api = 'http://127.0.0.1:9001';
const site = 'http://127.0.0.1:5174';

if (process.env.DB_NAME !== 'cinepass_test' || process.env.DB_HOST !== '127.0.0.1') {
  throw new Error('Use o MySQL descartável cinepass_test em 127.0.0.1');
}

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  use: {
    baseURL: site,
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    },
  },
  webServer: [
    {
      command: 'python -m uvicorn main:app --host 127.0.0.1 --port 9001',
      cwd: '../backend',
      url: api + '/health',
      env: { CORS_ORIGINS: site },
    },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort --bypass-lock',
      url: site,
      env: { VITE_API_URL: api },
    },
  ],
});
