import {defineConfig} from '@playwright/test';
import base from './playwright.config.ts';
export default defineConfig({...base,testMatch:'data-reconciliation.spec.ts',timeout:240000,reporter:[['list'],['json',{outputFile:'artifacts/data-audit/browser-results.json'}]],use:{...base.use,baseURL:process.env.VB_AUDIT_WEB_URL||'http://127.0.0.1:5180'}});
