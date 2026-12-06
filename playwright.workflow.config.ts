import {defineConfig} from '@playwright/test';
import base from './playwright.config.ts';
export default defineConfig({...base,testMatch:'workflow-acceptance.spec.ts',timeout:240000,reporter:[['list'],['json',{outputFile:'artifacts/workflow-acceptance/browser.json'}]],use:{...base.use,baseURL:process.env.VB_WORKFLOW_BASE_URL||'http://127.0.0.1:5180'}});
