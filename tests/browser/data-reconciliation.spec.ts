import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {test,expect,type Page} from '@playwright/test';
import {copy} from '../../web/src/i18n-v2.ts';
import {localInput} from '../../web/src/services/time.ts';
import {closePool} from '../../server/db.ts';
const accounts=[...JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts,...JSON.parse(fs.readFileSync('.secrets/multi-site/accounts.json','utf8')).accounts];
const evidence=JSON.parse(fs.readFileSync('artifacts/data-audit/reconciliation.json','utf8'));
test.afterAll(closePool);
async function login(page:Page,account:any){
 await page.goto('/');await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);
 const signed=page.waitForResponse(r=>r.url().includes('accounts:signInWithPassword'));await page.getByRole('button',{name:'Sign in',exact:true}).click();const token=(await(await signed).json()).idToken;
 await expect(page.locator('.bottom-nav')).toBeVisible();await expect(page.locator('.boot')).toHaveCount(0);return token as string;
}
async function request(page:Page,token:string,path:string,siteId?:string,method='GET',body?:any){const r=await page.request.fetch('/api'+path,{method,headers:{Authorization:'Bearer '+token,'X-Organization-Id':evidence.results[0].sites[0].siteId?JSON.parse(fs.readFileSync('.secrets/permanent-demo/state.json','utf8')).organizationId:'',...(siteId?{'X-Site-Id':siteId}:{}),...(method==='POST'?{'Idempotency-Key':randomUUID()}: {})},...(body?{data:body}:{})});return {r,body:await r.json()};}
async function act(page:Page,token:string,type:string,payload:any,siteId:string){const draft=await request(page,token,'/actions',siteId,'POST',{actionType:type,payload});expect(draft.r.ok(),JSON.stringify(draft.body)).toBe(true);const result=await request(page,token,'/actions/'+draft.body.id+'/confirm',siteId,'POST',{version:draft.body.version,payloadHash:draft.body.payload_hash});expect(result.r.ok(),JSON.stringify(result.body)).toBe(true);return result.body.record;}

test('database-to-browser reconciliation for every permanent account and authorized site',async({browser})=>{
 test.setTimeout(600000);fs.mkdirSync('artifacts/data-audit/screenshots',{recursive:true});
 for(const account of accounts){const context=await browser.newContext({viewport:{width:1366,height:900}}),page=await context.newPage();try{
  const token=await login(page,account),result=evidence.results.find((r:any)=>r.account===account.key),c=copy(result.locale);
  if(result.role==='contractor'){
   await page.getByLabel(c.constructionSite,{exact:true}).selectOption('all');
   await expect(page.getByRole('button',{name:c.totalWorkers,exact:true})).toContainText(String(result.allSites.workers));
   await expect(page.locator('[data-stat="siteMemberships"]')).toHaveText(String(result.allSites.siteMemberships));
   await expect(page.locator('[data-stat="authorizedSites"]')).toHaveText(String(result.allSites.authorizedSites));
   await expect(page.getByRole('button',{name:c.assignments,exact:true})).toContainText(String(result.allSites.activeTasks));
   await page.getByRole('button',{name:c.assignments,exact:true}).click();await expect(page.locator('article[data-task-id]')).toHaveCount(result.allSites.activeTasks);
   await page.evaluate(()=>location.hash='attention');await expect(page.locator('article.record-card')).toHaveCount(result.allSites.attention);
   await page.evaluate(()=>location.hash='workers');await expect(page.locator('[data-worker-id]')).toHaveCount(result.allSites.workers);
   expect(new Set(await page.locator('[data-worker-id]').evaluateAll(es=>es.map(e=>e.getAttribute('data-worker-id')))).size).toBe(result.allSites.workers);
   await expect(page.locator('[data-worker-id]').filter({has:page.getByRole('heading',{name:'Rahul Sharma',exact:true})})).toHaveCount(1);await expect(page.locator('[data-worker-id]').filter({has:page.getByRole('heading',{name:'Rahul Kumar',exact:true})})).toHaveCount(1);
   for(const width of [320,390,1366]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);await page.screenshot({path:`artifacts/data-audit/screenshots/workers-${width}.png`,fullPage:true});}
  }
  if(result.role!=='hospital'){
   for(const scope of [{siteId:'all',wages:result.wageRecords},...result.sites]){
    await page.getByLabel(c.constructionSite,{exact:true}).selectOption(scope.siteId);await page.evaluate(()=>location.hash='wages');
    await expect(page.locator('.page-header h1')).toHaveText(result.role==='contractor'?c.wageManagement:c.myEarnings);
    await expect(page.locator('[data-wage-summary]')).toBeVisible();await expect(page.locator('[data-wage-id]')).toHaveCount(scope.wages);
    if(scope.siteId!=='all')await expect(page.locator('.page-header')).toContainText(scope.name);
    if(result.role==='worker'){const wages=await request(page,token,'/wages?allSites=true');expect(wages.r.ok()).toBe(true);expect(wages.body.every((r:any)=>r.worker_user_id===account.userId)).toBe(true);}
   }
   if(result.role==='contractor')await page.screenshot({path:'artifacts/data-audit/screenshots/wages-site.png',fullPage:true});
  }else{const denied=await request(page,token,'/wages?allSites=true');expect(denied.r.status()).toBe(403);await page.evaluate(()=>location.hash='wages');await expect(page.locator('[data-wage-id]')).toHaveCount(0);}
 }finally{await context.close();}}
});

test('D/E/F/G/H/N: all-site assignment preserves worker and site, commits after confirmation, rejects conflicts and updates recipients',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),recipient=await context.newPage(),account=accounts.find(a=>a.key==='contractor'),worker=accounts.find(a=>a.key==='rahul-painter');let task:any,shift:any,token='';
 const multi=JSON.parse(fs.readFileSync('.secrets/multi-site/state.json','utf8')),site=multi.sites.find((s:any)=>s.key==='business'),title='Assignment reconciliation '+randomUUID().slice(0,8),start=new Date(Math.ceil((Date.now()+400*86400000)/3600000)*3600000).toISOString(),end=new Date(Date.parse(start)+3600000).toISOString();
 try{
  token=await login(page,account);await login(recipient,worker);await recipient.getByLabel('Construction site',{exact:true}).selectOption('all');await recipient.evaluate(()=>location.hash='tasks');
  shift=await act(page,token,'create_shift',{workerUserId:worker.userId,startsAt:start,endsAt:end,label:'Assignment reconciliation shift'},site.id);
  await page.getByLabel('Construction site',{exact:true}).selectOption('all');await page.evaluate(()=>location.hash='workers');const card=page.locator(`[data-worker-id="${worker.userId}"]`);await expect(card).toBeVisible();await card.getByRole('button',{name:'Assign a task',exact:true}).click();const form=page.getByRole('dialog');await expect(form.getByLabel('Worker',{exact:true})).toHaveValue(worker.userId);await form.getByLabel('Construction site',{exact:true}).selectOption(site.id);
  await form.getByLabel('Task title',{exact:true}).fill(title);await form.getByLabel('Instructions',{exact:true}).fill('Inspect the scheduled sample and report the result.');await form.getByLabel('Location',{exact:true}).fill('Review area');await form.locator('[name="scheduledStart"]').fill(localInput(start,'Asia/Kolkata'));await form.locator('[name="scheduledEnd"]').fill(localInput(end,'Asia/Kolkata'));await form.getByRole('button',{name:'Review before confirming',exact:true}).click();await expect(page.getByRole('dialog')).toContainText(site.name);
  const committed=page.waitForResponse(r=>/\/actions\/[^/]+\/confirm$/.test(new URL(r.url()).pathname));await page.getByRole('button',{name:'Confirm action',exact:true}).click();const response=await committed;expect(response.ok()).toBe(true);task=(await response.json()).record;expect(task.site_id).toBe(site.id);expect(task.assignments[0].worker_user_id).toBe(worker.userId);await expect(recipient.locator(`[data-task-id="${task.id}"]`)).toBeVisible();
  const conflict=await request(page,token,'/actions',site.id,'POST',{actionType:'create_task',payload:{workerUserId:worker.userId,title:'Rejected conflict',instructions:'Conflict must not commit',location:'Review area',scheduledStart:start,scheduledEnd:end}});expect(conflict.r.status()).toBe(409);expect(conflict.body.code).toBe('EXISTING_TASK_CONFLICT');
  await page.getByLabel('Construction site',{exact:true}).selectOption(site.id);await page.evaluate(()=>location.hash='workers');await page.locator(`[data-worker-id="${worker.userId}"]`).getByRole('button',{name:'Assign a task',exact:true}).click();await expect(page.getByRole('dialog').getByLabel('Construction site',{exact:true})).toHaveValue(site.id);await page.screenshot({path:'artifacts/data-audit/screenshots/assignment-site-selection.png',fullPage:true});
 }finally{if(task)await act(page,token,'cancel_task',{taskId:task.id,expectedVersion:task.version,reason:'Reconciliation completed; preserve history.'},site.id);if(shift)await act(page,token,'cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Reconciliation completed; preserve history.'},site.id);await context.close();}
});

test('T: failed wage requests show error and retry instead of zero or indefinite loading',async({page})=>{
 await page.route('**/api/wages*',route=>route.fulfill({status:503,json:{code:'DATABASE_UNAVAILABLE',message:'Wage records temporarily unavailable.'}}));await login(page,accounts.find(a=>a.key==='contractor'));await page.evaluate(()=>location.hash='wages');await expect(page.getByRole('alert').filter({hasText:'Wage records could not be loaded.'})).toBeVisible();await expect(page.locator('[data-wage-summary]')).toHaveCount(0);await expect(page.locator('.wage-total')).toHaveCount(0);await page.screenshot({path:'artifacts/data-audit/screenshots/wages-error.png',fullPage:true});
 await page.unroute('**/api/wages*');await page.getByRole('button',{name:'Try again',exact:true}).click();await expect(page.locator('[data-wage-summary]')).toBeVisible();
});

test('X/Y/Z: language changes preserve records and same-browser account switching clears financial state',async({browser})=>{
 test.setTimeout(420000);const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage(),other=await context.newPage(),contractor=accounts.find(a=>a.key==='contractor'),worker=accounts.find(a=>a.key==='rahul-painter');
 try{
  await login(page,contractor);await login(other,worker);await page.getByLabel('Construction site',{exact:true}).selectOption('all');await page.evaluate(()=>location.hash='wages');await expect(page.locator('[data-wage-id]')).toHaveCount(4);const ids=await page.locator('[data-wage-id]').evaluateAll(es=>es.map(e=>e.getAttribute('data-wage-id')).sort());
  for(const locale of ['en','hi','bn','ta'] as const){const c=copy(locale);if(await page.locator('.topbar select').inputValue()!==locale){const changed=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/me/preferences'&&r.request().method()==='PATCH');await page.locator('.topbar select').selectOption(locale);expect((await changed).ok()).toBe(true);}
   await expect(page.locator('.page-header h1')).toHaveText(c.wageManagement);expect(await page.locator('[data-wage-id]').evaluateAll(es=>es.map(e=>e.getAttribute('data-wage-id')).sort())).toEqual(ids);await expect(page.locator('[data-wage-summary]')).toBeVisible();
   for(const width of [320,390,1366]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
   await page.screenshot({path:`artifacts/data-audit/screenshots/wages-${locale}.png`,fullPage:true});
  }
  const changed=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/me/preferences'&&r.request().method()==='PATCH');await page.locator('.topbar select').selectOption('en');await changed;
  await page.locator('.bottom-nav').getByRole('button',{name:'Account',exact:true}).click();await page.getByRole('button',{name:'Sign out',exact:true}).click();await expect(page.getByLabel('Email',{exact:true})).toBeVisible();await expect(page.locator('[data-wage-id]')).toHaveCount(0);
  await login(page,worker);await page.evaluate(()=>location.hash='wages');await expect(page.locator('[data-wage-id]')).toHaveCount(1);await expect(page.locator('.page-header h1')).toHaveText('My Earnings');await expect(page.locator('[data-wage-id]')).not.toContainText('Kavya');
  await other.evaluate(()=>location.hash='wages');await expect(other.locator('[data-wage-id]')).toHaveCount(1);
 }finally{await context.close();}
});

test('financial amounts rendered for each account match the independent SQL oracle',async({browser})=>{
 test.setTimeout(420000);
 for(const account of accounts){const context=await browser.newContext(),page=await context.newPage();try{
  await login(page,account);const result=evidence.results.find((r:any)=>r.account===account.key);await page.evaluate(()=>location.hash='wages');
  if(result.role==='hospital'){await expect(page.locator('[data-wage-summary]')).toHaveCount(0);continue;}
  const expected=[result.earnedPaise,result.sites.reduce((n:number,s:any)=>n+s.paidPaise,0),result.sites.reduce((n:number,s:any)=>n+s.balancePaise,0)];
  await expect(page.locator('[data-wage-summary]')).toBeVisible();for(let index=0;index<expected.length;index++)await expect(page.locator('[data-wage-summary] dd').nth(index)).toHaveText(new Intl.NumberFormat(result.locale,{style:'currency',currency:'INR'}).format(expected[index]/100));
 }finally{await context.close();}}
});

test('manual all-site assignment preview can transfer to voice without losing its reviewed site',async({page})=>{
 const token=await login(page,accounts.find(a=>a.key==='contractor')),worker=accounts.find(a=>a.key==='rahul-painter'),multi=JSON.parse(fs.readFileSync('.secrets/multi-site/state.json','utf8')),site=multi.sites.find((s:any)=>s.key==='business'),start=new Date(Date.parse(multi.anchorDay+'T00:00:00+05:30')+12*86400000+14*3600000).toISOString(),end=new Date(Date.parse(start)+3600000).toISOString();let draft:any;
 try{
  await page.evaluate(()=>location.hash='workers');await page.locator(`[data-worker-id="${worker.userId}"]`).getByRole('button',{name:'Assign a task',exact:true}).click();const form=page.getByRole('dialog');await form.getByLabel('Construction site',{exact:true}).selectOption(site.id);await form.getByLabel('Task title',{exact:true}).fill('Manual voice handoff review');await form.getByLabel('Instructions',{exact:true}).fill('Inspect the recorded sample; do not commit this test draft.');await form.getByLabel('Location',{exact:true}).fill('Review room');await form.locator('[name="scheduledStart"]').fill(localInput(start,'Asia/Kolkata'));await form.locator('[name="scheduledEnd"]').fill(localInput(end,'Asia/Kolkata'));
  const staged=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/actions');await form.getByRole('button',{name:'Review before confirming',exact:true}).click();const response=await staged;expect(response.ok()).toBe(true);draft=await response.json();expect(draft.site_id).toBe(site.id);
  const bound=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/voice/bind');await page.getByRole('dialog').getByRole('button',{name:'Tap to speak',exact:true}).click();const binding=await bound;const bindingBody=await binding.json();expect(binding.status(),JSON.stringify({code:bindingBody.code,message:bindingBody.message})).toBe(200);await expect(page.getByRole('dialog')).toContainText(site.name);
 }finally{if(draft)await request(page,token,'/actions/'+draft.id+'/cancel',site.id,'POST',{});}
});
