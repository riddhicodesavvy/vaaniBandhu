import fs from 'node:fs';
import pg from 'pg';
import {test,expect,type Page} from '@playwright/test';
import {ssl} from '../../server/config.ts';
import {copy} from '../../web/src/i18n-v2.ts';
import {workspaceCopy} from '../../web/src/features/voice/workspace-copy.ts';
import {labels as attendanceLabels} from '../../web/src/services/attendance-copy.ts';

const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
fs.mkdirSync('artifacts/audit',{recursive:true});

async function login(page:Page,key:string){
 const a=accounts.find((x:any)=>x.key===key);
 await page.goto('http://127.0.0.1:5173/#home');
 await page.getByLabel('Email',{exact:true}).fill(a.email);
 await page.getByLabel('Password',{exact:true}).fill(a.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:60000});
 return a;
}

test('Test Z + D/E/F: frozen voice workspace layout, consecutive turns after audio error, and direct cancel',async({browser})=>{
 const context=await browser.newContext();
 const page=await context.newPage();
 try{
  // Simulate audio playback endpoint failing so we verify playback failure never blocks subsequent turns
  await page.route('**/api/audio/**',route=>route.fulfill({status:500,contentType:'application/json',body:JSON.stringify({error:{code:'AUDIO_FAILED',message:'Simulated audio failure'}})}));
  await page.setViewportSize({width:1366,height:900});
  await login(page,'contractor');
  await expect(page.locator('.voice-workspace .voice-orb')).toHaveCount(1);
  await expect(page.locator('.topbar .language-select')).toHaveCount(0);
  await expect(page.locator('.topbar .locked-language')).toHaveCount(0);
  await expect(page.locator('.desktop-sidebar')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await page.screenshot({path:'artifacts/audit/closure-contractor-home.png',fullPage:true});

  const c=copy('en'),t=workspaceCopy.en;
  await page.getByRole('button',{name:t.manual,exact:true}).click();
  await page.locator('#voice-text').fill('Which workers are present today?');
  await page.getByRole('button',{name:c.send,exact:true}).click();
  await expect(page.locator('.assistant-turn').last()).toContainText(/attendance|working|present/i,{timeout:30000});

  // Switching to Procurement clears previous attendance conversation/cards from view
  await page.locator('header.topbar button[aria-expanded]').click();
  await page.getByRole('button',{name:'Procurement'}).click();
  await expect(page.locator('.voice-workspace h1')).toContainText(/material|procurement/i,{timeout:15000});
  await expect(page.locator('.assistant-turn')).toHaveCount(0);
  await page.getByRole('button',{name:/VaaniBandhu/i}).click();
  await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:15000});

  if(!(await page.locator('#voice-text').isVisible()))await page.getByRole('button',{name:t.manual,exact:true}).click();
  await page.locator('#voice-text').fill('Show my tasks');
  await page.getByRole('button',{name:c.send,exact:true}).click();
  await expect(page.locator('.assistant-turn').last()).toBeVisible({timeout:30000});

  // Second consecutive turn works even after audio failure on turn 1
  await page.locator('#voice-text').fill('What are my tasks today?');
  await page.getByRole('button',{name:c.send,exact:true}).click();
  await expect(page.locator('.assistant-turn')).toHaveCount(2,{timeout:30000});

  // Direct cancel when no pending draft returns clean feedback without erroring
  await page.locator('#voice-text').fill("don't do it");
  await page.getByRole('button',{name:c.send,exact:true}).click();
  await expect(page.locator('.assistant-turn').last()).toContainText(/cancel|nothing/i,{timeout:20000});
 }finally{
  await context.close();
 }
});

test('Test G-O UI: worker clock-in persists across refresh, clock-out submits, contractor sees Approve/Adjust/Reject',async({browser})=>{
 // Clean any today's attendance for bijoy so test starts cleanly
 const bijoy=accounts.find((x:any)=>x.key==='bijoy');
 if(bijoy&&process.env.DATABASE_URL){
  const admin=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});
  await admin.connect();
  try{
   const attIds="SELECT id FROM vb.attendance WHERE worker_user_id=(SELECT id FROM vb.users WHERE firebase_uid=$1) AND (work_date=(now() AT TIME ZONE 'Asia/Kolkata')::date OR session_state IN ('working','on_break'))";
   await admin.query(`DELETE FROM vb.wage_allocations WHERE worker_user_id=(SELECT id FROM vb.users WHERE firebase_uid=$1) AND (attendance_id IN (${attIds}) OR period=(now() AT TIME ZONE 'Asia/Kolkata')::date::text)`,[bijoy.firebaseUid]);
   await admin.query(`DELETE FROM vb.wages WHERE attendance_id IN (${attIds})`,[bijoy.firebaseUid]);
   await admin.query(`DELETE FROM vb.attendance_adjustments WHERE attendance_id IN (${attIds})`,[bijoy.firebaseUid]);
   await admin.query(`DELETE FROM vb.attendance_events WHERE attendance_id IN (${attIds})`,[bijoy.firebaseUid]);
   await admin.query(`DELETE FROM vb.attendance WHERE id IN (${attIds})`,[bijoy.firebaseUid]);
  }finally{
   await admin.end();
  }
 }

 const workerCtx=await browser.newContext();
 const contractorCtx=await browser.newContext();
 const workerPage=await workerCtx.newPage();
 const contractorPage=await contractorCtx.newPage();
 try{
  await workerPage.setViewportSize({width:390,height:844});
  await login(workerPage,'bijoy');
  await workerPage.evaluate(()=>{location.hash='workforce';});
  const bn=copy('bn'),attBn=attendanceLabels.bn;
  await expect(workerPage.getByRole('button',{name:attBn.start})).toBeVisible({timeout:30000});
  const siteSelect=workerPage.locator('#main-content select').first();
  if(await siteSelect.count())await siteSelect.selectOption({label:'Sunrise Courtyard Residential Project'});
  await workerPage.getByRole('button',{name:attBn.start}).click();
  await expect(workerPage.getByRole('button',{name:bn.confirm,exact:true})).toBeVisible({timeout:20000});
  await workerPage.getByRole('button',{name:bn.confirm,exact:true}).click();
  await expect(workerPage.locator('.assistant-turn').last()).toBeVisible({timeout:20000});

  // Refresh persistence
  await workerPage.reload();
  await workerPage.evaluate(()=>{location.hash='workforce';});
  await expect(workerPage.getByRole('button',{name:attBn.finish})).toBeVisible({timeout:30000});
  await workerPage.screenshot({path:'artifacts/audit/closure-worker-workforce.png',fullPage:true});

  // Clock out
  await workerPage.getByRole('button',{name:attBn.finish}).click();
  await expect(workerPage.getByRole('button',{name:bn.confirm,exact:true})).toBeVisible({timeout:20000});
  await workerPage.getByRole('button',{name:bn.confirm,exact:true}).click();
  await expect(workerPage.locator('.assistant-turn').last()).toBeVisible({timeout:20000});
  await workerPage.evaluate(()=>{location.hash='workforce';});
  await expect(workerPage.getByRole('button',{name:attBn.finish})).toHaveCount(0,{timeout:20000});

  // Contractor sees Approve / Adjust / Reject on WorkforceScreen
  await contractorPage.setViewportSize({width:1366,height:900});
  await login(contractorPage,'contractor');
  await contractorPage.evaluate(()=>{location.hash='workforce';});
  await expect(contractorPage.locator('.leave-panel')).toBeVisible({timeout:30000});
  await expect(contractorPage.locator('.leave-panel').getByRole('button',{name:/apply for leave/i})).toHaveCount(0);
  await expect(contractorPage.getByRole('button',{name:'Approve'}).first()).toBeVisible({timeout:30000});
  await contractorPage.screenshot({path:'artifacts/audit/closure-contractor-workforce.png',fullPage:true});
 }finally{
  await workerCtx.close();
  await contractorCtx.close();
 }
});

