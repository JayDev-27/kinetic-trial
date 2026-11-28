import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.js',
  workers: 1,
  use: {
    baseURL: 'http://127.0.0.1:4899',
    browserName: 'chromium',
    launchOptions: { args: ['--enable-unsafe-swiftshader'] }
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 980 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } }
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4899 --strictPort',
    url: 'http://127.0.0.1:4899',
    reuseExistingServer: false
  }
});
