import { defineConfig, devices } from '@playwright/test';
const live = process.env.BROWSER_LIVE === '1';
export default defineConfig({
  testDir: './tests/browser',
  timeout: 90000,
  expect: { timeout: 15000 },
  retries: 0,
  workers: 2,
  reporter: [['list'],['html',{open:'never'}],['json',{outputFile:'browser-results.json'}]],
  use: {
    baseURL: live ? 'https://digital-card-binder.github.io/' : 'http://127.0.0.1:8765/',
    trace:'retain-on-failure',
    screenshot:'only-on-failure',
    serviceWorkers:'block',
  },
  projects:[
    {name:'desktop',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:900}}},
    {name:'mobile',use:{...devices['Pixel 7'],defaultBrowserType:'chromium'}},
  ],
  webServer:live?undefined:{command:'python3 -m http.server 8765 --bind 127.0.0.1',url:'http://127.0.0.1:8765/',timeout:30000,reuseExistingServer:false},
});
