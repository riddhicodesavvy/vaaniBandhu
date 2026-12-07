import fs from 'node:fs';
import {test,expect} from '@playwright/test';

const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
fs.mkdirSync('artifacts/audit',{recursive:true});

test('Live bounded supplier procurement journey: cement for Kanyakumari, Tamil Nadu',async({page})=>{
 const a=accounts.find((x:any)=>x.key==='contractor');
 await page.setViewportSize({width:1366,height:900});
 await page.goto('http://127.0.0.1:5173/#home');
 await page.getByLabel('Email',{exact:true}).fill(a.email);
 await page.getByLabel('Password',{exact:true}).fill(a.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:60000});

 // Select single site (Sunrise Courtyard Residential Project) so procurement research is site-scoped
 await page.locator('details.scope-picker summary').click();
 await page.locator('details.scope-picker select').selectOption({index:1});

 // Open Procurement
 await page.locator('header.topbar button[aria-expanded]').click();
 await page.getByRole('button',{name:'Procurement'}).click();
 await expect(page.locator('.voice-workspace h1')).toContainText(/material|procurement/i,{timeout:15000});

 // Trigger voice-first supplier research for cement in Kanyakumari
 await page.getByRole('button',{name:'Type instead',exact:true}).click();
 await page.locator('#voice-text').fill('Need 50 bags of cement delivered to Kanyakumari tomorrow morning');
 await page.getByRole('button',{name:'Send',exact:true}).click();

 // Wait for supplier search confirmation question, then confirm "Yes" to run live bounded research
 await expect(page.locator('.assistant-turn').last()).toContainText(/Should I search for suppliers/i,{timeout:30000});
 await page.locator('#voice-text').fill('Yes');
 await page.getByRole('button',{name:'Send',exact:true}).click();

 // Wait for live supplier comparison cards to render (not paused)
 await expect(page.locator('.assistant-turn')).toHaveCount(2,{timeout:90000});
 await expect(page.locator('.assistant-turn').last()).not.toContainText(/Live supplier research is paused/i);
 await page.screenshot({path:'artifacts/audit/closure-live-procurement.png',fullPage:true});
});
