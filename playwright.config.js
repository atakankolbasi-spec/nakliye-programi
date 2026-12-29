import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'],['html',{open:'never'}]],
  use: { baseURL: 'http://127.0.0.1:4174', trace:'retain-on-failure', screenshot:'only-on-failure' },
  projects: [{ name:'chromium',use:{...devices['Desktop Chrome'],viewport:{width:1600,height:1060}} }],
  webServer: { command:'node scripts/serve.mjs --dist',env:{PORT:'4174'},url:'http://127.0.0.1:4174',reuseExistingServer:false },
});
