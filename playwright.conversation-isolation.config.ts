import {defineConfig} from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',testMatch:'conversation-isolation.spec.ts',workers:1,timeout:180000,reporter:[['list'],['json',{outputFile:'artifacts/conversation-isolation/browser-results.json'}]],use:{baseURL:'http://127.0.0.1:5180',headless:true}});
