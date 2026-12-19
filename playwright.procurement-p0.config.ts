import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',testMatch:'procurement-p0-live.spec.ts',workers:1,timeout:240000,reporter:[['list'],['json',{outputFile:'artifacts/procurement-p0/browser-results.json'}]],use:{baseURL:'http://127.0.0.1:5180',headless:true}});
