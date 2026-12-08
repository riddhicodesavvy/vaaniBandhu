import fs from 'node:fs';
import {test,expect} from '@playwright/test';

const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;

test('Direct URL navigation enforces login and role boundaries',async({page})=>{
 // 1. Unauthenticated direct URLs always show Sign in and never leak workspace content
 for(const path of ['/admin','/admin/wages','/admin/attendance','/admin/workers','/admin/leave','/admin/procurement','/admin/settings','/#wages','/#workers','/#procurement']){
  await page.goto('http://127.0.0.1:5173'+path);
  await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible({timeout:15000});
  await expect(page.locator('.voice-workspace')).toHaveCount(0);
 }

 // 2. Worker cannot access #procurement or #workers by typing the URL
 const worker=accounts.find((x:any)=>x.key==='rahul-painter');
 await page.getByLabel('Email',{exact:true}).fill(worker.email);
 await page.getByLabel('Password',{exact:true}).fill(worker.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:60000});

 await page.goto('http://127.0.0.1:5173/#procurement');
 await expect(page.getByRole('alert')).toBeVisible({timeout:10000});
 await expect(page.locator('.supplier-grid')).toHaveCount(0);

 await page.goto('http://127.0.0.1:5173/#workers');
 await expect(page.getByRole('alert')).toBeVisible({timeout:10000});
});
