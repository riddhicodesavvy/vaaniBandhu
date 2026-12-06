import fs from 'node:fs';
import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {procurementCopy} from '../../web/src/features/procurement/copy.ts';
import {copy} from '../../web/src/i18n-v2.ts';
const accounts=JSON.parse(fs.readFileSync('.secrets/p0-audit/demo-v2-accounts.json','utf8')).accounts;
test('P1 supplier cards remain contextual and fit four languages on mobile',async({browser})=>{
 test.setTimeout(180000);const evidence:any[]=[];
 for(const key of ['contractor','rahul-painter']){const context=await browser.newContext({viewport:{width:320,height:700}}),page=await context.newPage();try{
 const account=accounts.find((a:any)=>a.key===key);
 // Browser-only display fixtures prevent sponsor traffic. Real auth and role UI remain active.
 const research={id:'fictional-browser-research',requirements:{material:'cement',quantity:100,unit:'bags',location:'Chennai'},suppliers:[{id:'fictional-browser-supplier',name:'Fictional Cement Supplier',website:'https://example.com',location:'Chennai',material:'cement',productInformation:'Fictional cement fixture',publishedPrice:null,contact:null,warnings:['Fictional data only.'],cached:false,completeness:'website_researched',evidence:[{sourceUrl:'https://example.com',retrievedAt:'2026-11-30T00:00:00Z',kind:'website_claim',excerpt:'Fictional source claim.'}]}],providerErrors:[],createdAt:'2026-11-30T00:00:00Z'};
 await page.route('**/api/supplier-research',route=>route.fulfill({json:route.request().method()==='POST'?research:[]}));
 await page.route('**/api/procurements',route=>route.fulfill({json:[]}));
 await page.goto('/');await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.worker-home,.role-home')).toBeVisible();
 if(key==='rahul-painter'){await expect(page.getByRole('button',{name:procurementCopy(account.locale as any).title,exact:true})).toHaveCount(0);continue;}
 for(const locale of ['en','hi','bn','ta'] as const){await page.locator('.topbar select').selectOption(locale);const c=procurementCopy(locale);await page.getByRole('button',{name:c.title,exact:true}).click();await expect(page.getByRole('heading',{name:c.title,exact:true})).toBeVisible();await page.getByLabel(c.city,{exact:true}).fill('Chennai');await page.getByRole('button',{name:c.research,exact:true}).click();await expect(page.getByRole('heading',{name:'1. Fictional Cement Supplier'})).toBeVisible();await expect(page.getByText(c.claims,{exact:true})).toBeVisible();await expect(page.getByText(c.none,{exact:true})).toHaveCount(2);
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);expect(overflow).toBe(false);const scan=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();expect(scan.violations).toEqual([]);evidence.push({locale,width:320,overflow,axeViolations:scan.violations.length,providerCalls:0});await page.getByRole('button',{name:c.back,exact:true}).click();await expect(page.getByRole('button',{name:c.title,exact:true})).toBeVisible();}
 }finally{await context.close();}}
 fs.writeFileSync('artifacts/p1/browser-evidence.json',JSON.stringify({displayFixtures:true,evidence,realSponsorRequests:0},null,2));
});
