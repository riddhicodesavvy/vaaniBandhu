import fs from 'node:fs';
import {test,expect,type Page} from '@playwright/test';
import {workspaceCopy} from '../../web/src/features/voice/workspace-copy.ts';
import {copy} from '../../web/src/i18n-v2.ts';
const t=workspaceCopy.en,c=copy('en');
const account=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts.find((a:any)=>a.key==='contractor');
const metrics:Record<string,number>={};
async function login(page:Page){await page.goto('/#home');await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:60000});await page.getByRole('button',{name:t.manual,exact:true}).click();}
async function send(page:Page,text:string){await page.locator('#voice-text').fill(text);const response=page.waitForResponse(r=>r.url().endsWith('/api/voice/turn'));await page.getByRole('button',{name:c.send,exact:true}).click();return (await response).json();}
test('real browser: procurement → attendance → wages; preserve/reset/recover and obsolete confirmations',async({page})=>{
 await login(page);let r=await send(page,'I need ten bags of cement at my Kanyakumari site tomorrow morning');const old=r.sessionId;
 expect(r.assignmentSiteId).toBeTruthy();await expect(page.locator('.assistant-turn').last()).toContainText('Kanyakumari');
 r=await send(page,'Which workers are present today?');expect(r.sessionId).toBe(old);expect(r.replyText).toMatch(/attendance|working|present/i);expect(r.replyText).not.toContain('cement');
 r=await send(page,'What are the wages today?');expect(r.replyText).toMatch(/wage|verified|rate/i);
 await page.getByRole('button',{name:t.new,exact:true}).click();await expect(page.locator('.assistant-turn')).toHaveCount(0);await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state','ready',{timeout:15000});
 r=await send(page,'I need ten bags of cement at my Kanyakumari site tomorrow morning');const draftSession=r.sessionId;expect(draftSession).not.toBe(old);
 await page.getByRole('button',{name:t.new,exact:true}).click();await expect(page.getByRole('button',{name:'Keep draft',exact:true})).toBeVisible();
 const resetResponse=page.waitForResponse(r=>r.url().endsWith('/api/voice/session/reset'));const start=performance.now();await page.getByRole('button',{name:'Keep draft',exact:true}).click();await expect(page.locator('.assistant-turn')).toHaveCount(0);metrics.resetVisibleMs=Math.round(performance.now()-start);const reset=await(await resetResponse).json();expect(reset.sessionId).not.toBe(draftSession);await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state','ready');
 expect(await page.locator('.voice-orb').count()).toBe(1);await page.screenshot({path:'artifacts/conversation-isolation/browser-reset.png',fullPage:true});
 await page.getByRole('button',{name:'Recover a draft',exact:true}).click();const saved=page.getByRole('button',{name:/^procurement ·/}).first();await expect(saved).toBeVisible();await saved.click();await expect(page.locator('.assistant-turn').last()).toContainText('Draft restored');
 // An explicit edit resumes only the recovered procurement context; it makes no provider request.
 r=await send(page,'tomorrow evening');expect(r.replyText).toContain('cement');expect(r.replyText).toContain('Kanyakumari');expect(r.pendingAction).toBeNull();
});
test('late old-session response cannot replace the reset workspace or a newer answer',async({page})=>{
 await login(page);await send(page,'Which workers are present today?');
 await page.getByRole('button',{name:t.new,exact:true}).click();await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state','ready');
 let release!:()=>void,received!:()=>void;const gate=new Promise<void>(r=>release=r),ready=new Promise<void>(r=>received=r);
 await page.route('**/api/voice/turn',async route=>{if(route.request().postDataJSON().text!=='Show my tasks'){await route.continue();return;}const response=await route.fetch();const body=await response.json();received();await gate;try{await route.fulfill({response,json:{...body,replyText:'STALE RESPONSE MUST NOT DISPLAY'}});}catch{/* Reset may abort the obsolete transport. */}});
 await page.locator('#voice-text').fill('Show my tasks');await page.getByRole('button',{name:c.send,exact:true}).click();await ready;
 const resetResponse=page.waitForResponse(r=>r.url().endsWith('/api/voice/session/reset'));await page.getByRole('button',{name:t.new,exact:true}).click();await resetResponse;await expect(page.locator('.assistant-turn')).toHaveCount(0);await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state','ready');
 const next=await send(page,'Which workers are present today?');release();await page.waitForTimeout(200);await expect(page.locator('.assistant-turn').last()).toHaveText(next.replyText);await expect(page.getByText('STALE RESPONSE MUST NOT DISPLAY')).toHaveCount(0);
 await page.screenshot({path:'artifacts/conversation-isolation/browser-late-response.png',fullPage:true});
 fs.writeFileSync('artifacts/conversation-isolation/browser-latency.json',JSON.stringify({metrics,provenance:'Real browser, Firebase/DB; paid providers disabled; delayed obsolete transport fixture in second journey'},null,2));
});
test('listening to a task detaches the previous binding; an obsolete read failure cannot overwrite reset',async({page})=>{
 await login(page);const tasks=await send(page,'Show my tasks');expect((tasks.records as any[]).length).toBeGreaterThan(0);
 let release!:()=>void,received!:()=>void;const gate=new Promise<void>(r=>release=r),ready=new Promise<void>(r=>received=r);
 await page.route('**/api/voice/read',async route=>{received();await gate;try{await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{code:'OLD_READ_FAILURE',message:'Obsolete read failure fixture'}})});}catch{/* Obsolete request may have been aborted. */}});
 const detached=page.waitForResponse(r=>r.url().endsWith('/api/voice/session/reset'));await page.getByRole('button',{name:c.listen,exact:true}).first().click();await ready;
 expect((await detached).request().postDataJSON()).toMatchObject({previousSessionId:tasks.sessionId,disposition:'preserve'});
 await page.getByRole('button',{name:t.new,exact:true}).click();await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state','ready');release();await page.waitForTimeout(200);
 await expect(page.locator('.voice-recovery')).toHaveCount(0);await expect(page.locator('.assistant-turn')).toHaveCount(0);
 const answer=await send(page,'Which workers are present today?');await expect(page.locator('.assistant-turn').last()).toHaveText(answer.replyText);
});
