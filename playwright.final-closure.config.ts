import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',testMatch:'final-functional-closure.spec.ts',workers:1,timeout:600000,reporter:[['list'],['json',{outputFile:'artifacts/final-closure/live-browser-results.json'}]],use:{baseURL:'http://127.0.0.1:5181',headless:true,viewport:{width:1366,height:900}}});
