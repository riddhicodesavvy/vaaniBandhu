import fs from 'node:fs';
import {chromium} from '@playwright/test';
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
const a=accounts.find(a=>a.key==='contractor');
fs.mkdirSync('artifacts/data-audit/screenshots',{recursive:true});
const browser=await chromium.launch();
try{
 const page=await browser.newPage({viewport:{width:1366,height:900}});
 await page.goto('http://127.0.0.1:5173');
 await page.getByLabel('Email',{exact:true}).fill(a.email);
 await page.getByLabel('Password',{exact:true}).fill(a.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await page.locator('.role-greeting h1').waitFor();
 await page.getByLabel('Construction site',{exact:true}).selectOption('all');
 await page.screenshot({path:'artifacts/data-audit/screenshots/before-home.png',fullPage:true});
 await page.evaluate(()=>location.hash='workers');
 await page.locator('article.record-card').first().waitFor();
 const report={cards:await page.locator('article.record-card').count(),disabledAssignmentButtons:await page.getByRole('button',{name:'Assign a task',exact:true}).evaluateAll(bs=>bs.filter(b=>b.disabled).length)};
 await page.screenshot({path:'artifacts/data-audit/screenshots/before-workers.png',fullPage:true});
 await page.evaluate(()=>location.hash='wages');
 await page.locator('.wage-total').first().waitFor();
 report.wageHeading=await page.locator('.page-header').innerText();
 report.wageCards=await page.locator('.wage-total').count();
 await page.screenshot({path:'artifacts/data-audit/screenshots/before-wages.png',fullPage:true});
 fs.writeFileSync('artifacts/data-audit/browser-baseline.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}finally{await browser.close();}
