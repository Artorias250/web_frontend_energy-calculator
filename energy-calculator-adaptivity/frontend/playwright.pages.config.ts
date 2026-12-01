import { defineConfig } from '@playwright/test';
export default defineConfig({
 testDir:'./tests-pages',workers:1,
 use:{baseURL:'http://localhost:4174/web_frontend_energy-calculator/',viewport:{width:390,height:844},browserName:'chromium'},
 webServer:{command:'npm run preview:pages',url:'http://localhost:4174/web_frontend_energy-calculator/',reuseExistingServer:false},
});
