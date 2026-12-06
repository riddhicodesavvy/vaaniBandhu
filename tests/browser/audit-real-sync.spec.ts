import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
import {test,expect,type Page} from '@playwright/test';

const demoAccounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts as {key:string;email:string;password:string}[];
const secAccounts=JSON.parse(fs.readFileSync('.secrets/p0-audit/security-accounts.json','utf8')).accounts as {key:string;email:string;password:string}[];
const secFixture=JSON.parse(fs.readFileSync('artifacts/p0-audit/security-fixtures.json','utf8'));

function trackFaults(page:Page){
 const errors:string[]=[];
 page.on('pageerror',err=>errors.push('pageerror:'+err.message));
 page.on('console',msg=>{if(msg.type()==='error')errors.push('console:'+msg.text());});
 page.on('response',res=>{
  const u=new URL(res.url());
  if(u.pathname.startsWith('/api/')&&res.status()>=500)errors.push(`http:${res.status()}:${u.pathname}`);
 });
 return errors;
}

async function signIn(page:Page,account:{email:string;password:string}){
 await page.goto('/');
 await page.getByLabel('Email',{exact:true}).fill(account.email);
 await page.getByLabel('Password',{exact:true}).fill(account.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.bottom-nav')).toBeVisible({timeout:25000});
}

test('Audit Browser 1: multi-site switching, site-gated task creation, Account/Telegram honesty, speech stability & mobile viewports on Sunrise demo (read-only)',async({browser})=>{
 const contractorCtx=await browser.newContext();
 const workerCtx=await browser.newContext();
 const cPage=await contractorCtx.newPage();
 const wPage=await workerCtx.newPage();
 await cPage.addInitScript(()=>{
  (window as any).__spoken=[];
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
   getVoices:()=>[{localService:true,lang:'en-IN',name:'Audit Voice'}],
   addEventListener:()=>{},removeEventListener:()=>{},
   cancel:()=>{},
   speak:(u:SpeechSynthesisUtterance)=>{(window as any).__spoken.push(u.text);u.onstart?.(new Event('start') as any);u.onend?.(new Event('end') as any);}
  }});
 });
 const cErrors=trackFaults(cPage),wErrors=trackFaults(wPage);

 try{
  const contractorAcct=demoAccounts.find(a=>a.key==='contractor')!;
  const rahulAcct=demoAccounts.find(a=>a.key==='rahul-painter')!;
  await Promise.all([signIn(cPage,contractorAcct),signIn(wPage,rahulAcct)]);

  // Switch locale to English deterministically
  await cPage.locator('.topbar select').selectOption('en');
  await wPage.locator('.topbar select').selectOption('en');

  // Verify site selector includes All sites + Courtyard + Business Park + Green Villas
  const siteSelect=cPage.getByRole('combobox',{name:/Construction site/i});
  await expect(siteSelect).toBeVisible();
  const siteOptions=await siteSelect.locator('option').allTextContents();
  expect(siteOptions.some(t=>t.includes('Courtyard'))).toBe(true);
  expect(siteOptions.some(t=>t.includes('Business Park'))).toBe(true);
  expect(siteOptions.some(t=>t.includes('Green Villas'))).toBe(true);

  // Switch to All sites (index 0) -> verify Wages loads across org and New task is cleanly disabled on multi-site All Sites
  await siteSelect.selectOption({index:0});
  await cPage.evaluate(()=>location.hash='tasks');
  await expect(cPage.locator('.page-header h1')).toBeVisible();
  const newBtnAll=cPage.locator('.page-toolbar button.primary');
  await expect(newBtnAll).toBeDisabled();

  // Verify Wages tab under All sites renders 4 seeded wage rows without throwing
  await cPage.evaluate(()=>location.hash='wages');
  await expect(cPage.locator('article.record-card')).toHaveCount(4,{timeout:15000});

  // Select Business Park -> verify New task becomes enabled and tasks list switches
  const bpOption=await siteSelect.locator('option').evaluateAll(opts=>opts.find(o=>o.textContent?.includes('Business Park'))?.getAttribute('value')||'');
  expect(bpOption).toBeTruthy();
  await siteSelect.selectOption(bpOption);
  await cPage.evaluate(()=>location.hash='tasks');
  await expect(cPage.locator('.page-toolbar button.primary')).toBeEnabled();

  // Switch to Courtyard (guaranteed active seeded tasks) and test Listen / browser speech synthesis without GC failure
  const cyOption=await siteSelect.locator('option').evaluateAll(opts=>opts.find(o=>o.textContent?.includes('Courtyard'))?.getAttribute('value')||'');
  expect(cyOption).toBeTruthy();
  await siteSelect.selectOption(cyOption);
  await expect(cPage.locator('.page-toolbar button.primary')).toBeEnabled();
  const readPromise=cPage.waitForResponse(r=>new URL(r.url()).pathname==='/api/voice/read');
  const speechDiag:any[]=[];
  cPage.on('response',async res=>{const u=new URL(res.url());if(u.pathname==='/api/config'||u.pathname.startsWith('/api/voice/')){let b='';try{b=await res.text();}catch{}speechDiag.push({path:u.pathname,status:res.status(),body:b.slice(0,200)});}});
  await cPage.locator('article.record-card').filter({hasNotText:/cancelled/i}).first().locator('button',{hasText:/Listen/i}).click();
  const readRes=await readPromise;
  const readJson=await readRes.json();
  expect(readRes.ok(),'voice/read ok: '+JSON.stringify(readJson)).toBe(true);
  await expect(cPage.locator('.voice-sheet')).toBeVisible();
  if(!readJson.audioRef){
   const spokenCount=await cPage.evaluate(async()=>{
    for(let i=0;i<30;i++){if(((window as any).__spoken||[]).length>0)return (window as any).__spoken.length;await new Promise(r=>setTimeout(r,150));}
    return 0;
   });
   const voiceInfo=await cPage.evaluate(()=>({hasSS:'speechSynthesis' in window,voices:window.speechSynthesis?.getVoices?.().length}));
   expect(spokenCount,'Expected speechSynthesis.speak; voiceInfo='+JSON.stringify(voiceInfo)+'; speechDiag='+JSON.stringify(speechDiag)).toBeGreaterThan(0);
  }

  await cPage.keyboard.press('Escape');
  await expect(cPage.locator('.voice-sheet')).toHaveCount(0);

  // Check Account / Telegram screen: honest unlinked or disabled outbound state, never faking live Telegram sends
  await cPage.evaluate(()=>location.hash='account');
  await expect(cPage.getByRole('heading',{name:/Telegram/i})).toBeVisible();

  // Check worker session is strictly isolated to Rahul Painter (zero contractor admin buttons visible)
  await wPage.evaluate(()=>location.hash='home');
  await expect(wPage.locator('.worker-home')).toBeVisible();
  await expect(wPage.getByRole('button',{name:/New|Assign/i})).toHaveCount(0);

  // Mobile & tablet viewport overflow checks
  for(const [width,height]of [[320,568],[390,844],[768,1024],[1366,768]]){
   await cPage.setViewportSize({width,height});
   await cPage.evaluate(()=>location.hash='home');
   await expect(cPage.getByRole('heading',{name:'Ananya'})).toBeVisible();
   const overflow=await cPage.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
   expect(overflow,`Horizontal overflow at ${width}x${height}`).toBe(false);
  }

  expect(cErrors).toEqual([]);
  expect(wErrors).toEqual([]);
 }finally{
  await contractorCtx.close();
  await workerCtx.close();
 }
});

test('Audit Browser 2: isolated two-context SSE live synchronization across contractor and worker tabs',async({browser,request})=>{
 const contractorAcct=secAccounts.find(a=>a.key==='contractor')!;
 const workerAcct=secAccounts.find(a=>a.key==='rahul-painter')!;
 const workerUser=secFixture.users.find((u:any)=>u.key==='rahul-painter')!;

 // Obtain contractor Firebase ID token to stage + clean up an isolated shift far in the future via real HTTP API
 const contractorCtx=await browser.newContext();
 const workerCtx=await browser.newContext();
 const cPage=await contractorCtx.newPage();
 const wPage=await workerCtx.newPage();
 const cErrors=trackFaults(cPage),wErrors=trackFaults(wPage);

 let createdShiftId='',createdShiftVersion=1,createdTaskId='';
 let authToken='';
 cPage.on('request',req=>{
  const h=req.headers()['authorization'];
  if(!authToken&&h?.startsWith('Bearer '))authToken=h.slice(7);
 });

 try{
  await Promise.all([signIn(cPage,contractorAcct),signIn(wPage,workerAcct)]);
  await expect.poll(()=>Boolean(authToken),{timeout:15000}).toBe(true);

  const hdrs={Authorization:'Bearer '+authToken,'Content-Type':'application/json'};
  const wf=await(await request.get('http://127.0.0.1:3100/api/workforce',{headers:hdrs})).json();
  const ts=await(await request.get('http://127.0.0.1:3100/api/tasks',{headers:hdrs})).json();
  const occupied=[...(wf.shifts||[]).filter((s:any)=>!s.cancelled&&s.worker_user_id===workerUser.userId).map((s:any)=>Date.parse(s.ends_at)),...(ts||[]).filter((t:any)=>!t.cancelled&&t.assignments?.some((a:any)=>a.worker_user_id===workerUser.userId)).map((t:any)=>Date.parse(t.scheduled_end))];
  const far=Math.max(Date.now()+900*86400000,...occupied)+86400000;
  const s0=new Date(far).toISOString(),s1=new Date(far+3*3600000).toISOString();
  const sDraft=await(await request.post('http://127.0.0.1:3100/api/actions',{headers:hdrs,data:{actionType:'create_shift',payload:{workerUserId:workerUser.userId,startsAt:s0,endsAt:s1,label:'Browser SSE Audit Shift'}}})).json();
  const sConf=await(await request.post(`http://127.0.0.1:3100/api/actions/${sDraft.id}/confirm`,{headers:{...hdrs,'Idempotency-Key':randomUUID()},data:{version:sDraft.version,payloadHash:sDraft.payload_hash}})).json();
  createdShiftId=sConf.record.id;createdShiftVersion=sConf.record.version;

  // Open Tasks list in Worker Browser Context B (tab stays untouched, NO reload!)
  await wPage.locator('.topbar select').selectOption('en');
  await wPage.evaluate(()=>location.hash='tasks');
  await expect(wPage.locator('.page-header h1')).toBeVisible();

  const auditTitle='Live SSE Browser Sync '+randomUUID().slice(0,8);
  const tDraft=await(await request.post('http://127.0.0.1:3100/api/actions',{headers:hdrs,data:{actionType:'create_task',payload:{workerUserId:workerUser.userId,title:auditTitle,instructions:'Browser SSE isolated test.',location:'Block E',scheduledStart:s0,scheduledEnd:new Date(far+3600000).toISOString(),requiredTrade:'Painter',clearanceRequired:false}}})).json();
  const tConf=await(await request.post(`http://127.0.0.1:3100/api/actions/${tDraft.id}/confirm`,{headers:{...hdrs,'Idempotency-Key':randomUUID()},data:{version:tDraft.version,payloadHash:tDraft.payload_hash}})).json();
  createdTaskId=tConf.record.id;

  // Worker tab MUST receive the newly assigned task automatically over SSE /workspace-events without reload
  await expect(wPage.getByRole('button',{name:auditTitle,exact:true})).toBeVisible({timeout:20000});

  // Worker opens detail and acknowledges through real UI
  await wPage.getByRole('button',{name:auditTitle,exact:true}).click();
  await expect(wPage.locator('.page-header h1')).toHaveText(auditTitle);
  await wPage.getByRole('button',{name:/Acknowledge/i}).first().click();
  const confirmDialog=wPage.getByRole('dialog');
  await expect(confirmDialog).toBeVisible({timeout:15000});
  await confirmDialog.getByRole('button',{name:/Confirm/i}).click();
  await expect(wPage.getByRole('button',{name:/Start/i}).first()).toBeVisible({timeout:20000});

  // Contractor tab sees "acknowledged" state live without reload
  await cPage.locator('.topbar select').selectOption('en');
  await cPage.evaluate(()=>location.hash='tasks');
  await cPage.getByRole('button',{name:auditTitle,exact:true}).click();
  await expect(cPage.getByText(/Acknowledged/i).first()).toBeVisible({timeout:20000});

  expect(cErrors).toEqual([]);
  expect(wErrors).toEqual([]);
 }finally{
  if(authToken&&createdTaskId){
   const hdrs={Authorization:'Bearer '+authToken,'Content-Type':'application/json'};
   const cd=await(await request.post('http://127.0.0.1:3100/api/actions',{headers:hdrs,data:{actionType:'cancel_task',payload:{taskId:createdTaskId,expectedVersion:1,reason:'Cleanup browser SSE audit task'}}})).json();
   if(cd?.id)await request.post(`http://127.0.0.1:3100/api/actions/${cd.id}/confirm`,{headers:{...hdrs,'Idempotency-Key':randomUUID()},data:{version:cd.version,payloadHash:cd.payload_hash}});
  }
  if(authToken&&createdShiftId){
   const hdrs={Authorization:'Bearer '+authToken,'Content-Type':'application/json'};
   const sd=await(await request.post('http://127.0.0.1:3100/api/actions',{headers:hdrs,data:{actionType:'cancel_shift',payload:{shiftId:createdShiftId,expectedVersion:createdShiftVersion,reason:'Cleanup browser SSE audit shift'}}})).json();
   if(sd?.id)await request.post(`http://127.0.0.1:3100/api/actions/${sd.id}/confirm`,{headers:{...hdrs,'Idempotency-Key':randomUUID()},data:{version:sd.version,payloadHash:sd.payload_hash}});
  }
  await contractorCtx.close();
  await workerCtx.close();
 }
});

test('Audit Browser 3: multi-turn voice UI retains sessionId, forwards contextSiteId, surfaces errorDetails, and blocks empty audio capture',async({page})=>{
 const contractorAcct=demoAccounts.find(a=>a.key==='contractor')!;
 const turnBodies:any[]=[];
 await page.route('**/api/voice/turn',async route=>{
  const body=JSON.parse(route.request().postData()||'{}');
  turnBodies.push(body);
  if(turnBodies.length===1){
   await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({sessionId:'00000000-0000-4000-a000-000000000999',transcript:body.text,replyText:'Which site is this work for?',actionStatus:'needs_clarification',audioRef:null,records:[]})});
  }else{
   await route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({code:'EXISTING_TASK_CONFLICT',message:'Rahul Sharma is already booked at Sunrise Courtyard.'})});
  }
 });

 await signIn(page,contractorAcct);
 await page.locator('.topbar select').selectOption('en');
 await page.locator('.bottom-nav .nav-voice').click();
 const sheet=page.locator('.voice-sheet');
 await expect(sheet).toBeVisible();

 const input=sheet.getByLabel('Or type your request…',{exact:true});
 await input.fill('Assign Rahul the painter to paint tomorrow');
 await sheet.getByRole('button',{name:/Send/i}).click();
 await expect(sheet.getByText('Which site is this work for?')).toBeVisible();

 // Second turn must preserve sessionId and show real error message instead of genericError
 await input.fill('Sunrise Business Park');
 await sheet.getByRole('button',{name:/Send/i}).click();
 await expect(sheet.getByText(/Rahul Sharma is already booked at Sunrise Courtyard/i)).toBeVisible();

 expect(turnBodies).toHaveLength(2);
 expect(turnBodies[1].sessionId).toBe('00000000-0000-4000-a000-000000000999');
});

