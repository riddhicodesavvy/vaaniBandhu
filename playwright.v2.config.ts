import {defineConfig} from '@playwright/test';
import base from './playwright.config.ts';
export default defineConfig({...base,reporter:[['list'],['json',{outputFile:process.env.PW_RESULT_FILE||'artifacts/v2/browser-results.json'}]]});
