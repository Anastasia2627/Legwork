import {defineConfig,devices} from '@playwright/test';
import base from './playwright.config.js';
export default defineConfig({
 ...base,
 testMatch:/\b(studio-mobile-architecture|route-skeletons|header-navigation|mobile-layout|studio-settings-reference|auth-network-recovery|action-icons|shop-completion|student-workspace-visual|study-save-recovery|account-performance|catalog-library-discovery|architecture-spaces|mentorship-request-layout|home-reference|home-program-focus)\.spec\.js$/,
 projects:[
  {name:'android-chromium',use:{...devices['Pixel 7'],browserName:'chromium'}},
  {name:'iphone-webkit',use:{...devices['iPhone 13'],browserName:'webkit'}}
 ],
 timeout:90000,
 retries:process.env.CI?1:0,
 use:{...base.use,screenshot:'only-on-failure',trace:'retain-on-failure'}
});
