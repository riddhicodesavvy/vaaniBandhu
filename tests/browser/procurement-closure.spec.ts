import fs from 'node:fs';
import {test,expect} from '@playwright/test';

const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
fs.mkdirSync('artifacts/audit',{recursive:true});

test('Procurement closure: multi-turn retention, natural confirmation, filtering, progress, latency, and context isolation',async({page})=>{
 const a=accounts.find((x:any)=>x.key==='contractor');
 await page.setViewportSize({width:1366,height:900});

 const tLoginStart=Date.now();
 await page.goto('http://127.0.0.1:5173/#home');
 await page.getByLabel('Email',{exact:true}).fill(a.email);
 await page.getByLabel('Password',{exact:true}).fill(a.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:60000});
 const loginMs=Date.now()-tLoginStart;

 // Select Sunrise Green Villas (Kanyakumari) or Sunrise Courtyard
 await page.locator('details.scope-picker summary').click();
 await page.locator('details.scope-picker select').selectOption({index:1});

 // Open Procurement
 await page.locator('header.topbar button[aria-expanded]').click();
 await page.getByRole('button',{name:'Procurement'}).click();
 await expect(page.locator('.voice-workspace h1')).toContainText(/material|procurement/i,{timeout:15000});

 // Multi-turn incomplete requirements retention:
 // Turn 1: material only
 await page.getByRole('button',{name:'Type instead',exact:true}).click();
 await page.locator('#voice-text').fill('I need cement');
 await page.getByRole('button',{name:'Send',exact:true}).click();
 await expect(page.locator('.assistant-turn').last()).toContainText(/quantity|unit/i,{timeout:30000});

 // Turn 2: quantity & unit (retains cement)
 await page.locator('#voice-text').fill('50 bags');
 await page.getByRole('button',{name:'Send',exact:true}).click();
 await expect(page.locator('.assistant-turn').last()).toContainText(/date|time|city/i,{timeout:30000});

 // Turn 3: delivery destination & date (retains 50 bags cement)
 await page.locator('#voice-text').fill('for Kanyakumari tomorrow morning');
 await page.getByRole('button',{name:'Send',exact:true}).click();
 await expect(page.locator('.assistant-turn').last()).toContainText(/Should I search for suppliers.*50 bags cement.*Kanyakumari/i,{timeout:30000});

 // Turn 4: natural confirmation "Yes, go for it" -> immediate progress -> supplier cards
 await page.locator('#voice-text').fill('Yes, go for it');
 const tSearchStart=Date.now();
 await page.getByRole('button',{name:'Send',exact:true}).click();
 await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state',/understanding|executing|ready/,{timeout:5000});
 await expect(page.locator('.supplier-grid')).toBeVisible({timeout:90000});
 const searchMs=Date.now()-tSearchStart;

 // Verify filtering: genuine supplier enabled, directories/inaccessible leads disabled & clearly labeled
 const cards=page.locator('.supplier-grid article.record-card');
 expect(await cards.count()).toBeGreaterThan(0);
 const confirmedBtns=cards.filter({hasText:/Relevant supplier/i}).getByRole('button',{name:/Prepare internal draft/i});
 if(await confirmedBtns.count())await expect(confirmedBtns.first()).toBeEnabled();
 const insufficientBtns=cards.filter({hasText:/Insufficient evidence/i}).getByRole('button',{name:/Prepare internal draft/i});
 if(await insufficientBtns.count())await expect(insufficientBtns.first()).toBeDisabled();

 // Verify live vs cached indicator is shown
 const hasSourceBadge=await page.locator('.supplier-grid').innerText();
 expect(hasSourceBadge).toMatch(/Cached evidence|Live provider research/i);
 await page.screenshot({path:'artifacts/audit/procurement-closure-results.png',fullPage:true});

 // Verify switching from Procurement to Attendance (Workforce) clears obsolete procurement context
 await page.locator('header.topbar button[aria-expanded]').click();
 await page.getByRole('button',{name:'Attendance and leave'}).click();
 await expect(page.getByRole('heading',{name:/Availability, attendance/i})).toBeVisible({timeout:15000});
 await expect(page.locator('#main-content')).not.toContainText('Suppliers & procurement');
 await expect(page.locator('.supplier-grid')).toHaveCount(0);

 // Switching back to Home also has clean context (no obsolete procurement cards)
 await page.getByRole('button',{name:/VaaniBandhu/i}).click();
 await expect(page.locator('.supplier-grid')).toHaveCount(0);

 console.log('PROCUREMENT_LATENCY:',JSON.stringify({loginMs,searchMs}));
});
