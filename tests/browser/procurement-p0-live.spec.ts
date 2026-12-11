import fs from 'node:fs';import {test,expect} from '@playwright/test';
import {workspaceCopy} from '../../web/src/features/voice/workspace-copy.ts';import {copy} from '../../web/src/i18n-v2.ts';
test.skip(process.env.VB_SUPPLIER_LIVE_ACCEPTANCE!=='true','Requires separately authorized live supplier allowance.');
test('actual browser: exact operator transcript reaches live supplier discovery, evidence cards and deduplicated confirmations',async({page})=>{
 const account=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts.find((a:any)=>a.key==='contractor'),c=copy('en'),t=workspaceCopy.en;
 await page.goto('/#home');await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:60000});await page.getByRole('button',{name:t.manual,exact:true}).click();
 const send=async(text:string)=>{await page.locator('#voice-text').fill(text);const response=page.waitForResponse(r=>r.url().endsWith('/api/voice/turn'));await page.getByRole('button',{name:c.send,exact:true}).click();return(await response).json();};
 let r=await send('I need 10 bags of cement in my Kanyakumari site.');expect(r.procurementPhase).toBe('AWAITING_CLARIFICATION');
 r=await send("Tomorrow 12 o'clock in the afternoon.");expect(r.procurementPhase).toBe('READY_TO_SEARCH');expect(r.records.requirements.location).toBe('Kanyakumari');expect(r.records.requirements.requiredTime).toBe('12:00');expect(r.replyText).toContain('Sunrise Green Villas');const requirements=r.records.requirements;
 const started=performance.now(),search=send('Yes, go for it.');await expect(page.getByText('Searching for suppliers…',{exact:true})).toBeVisible({timeout:45000});r=await search;
 const evidence={createdAt:new Date().toISOString(),mode:'Actual browser/Firebase/database; real supplier providers; exact operator transcripts typed after transcription; no provider mocks, no orders or contacts',latencyMs:Math.round(performance.now()-started),requirements,result:r};fs.writeFileSync('artifacts/procurement-p0/live-browser-journey.json',JSON.stringify(evidence,null,2));
 const relevant=r.records.suppliers.filter((s:any)=>s.relevance==='confirmed');expect(relevant.length).toBeGreaterThan(0);expect(r.procurementPhase).toBe('RESULTS');expect(r.replyText).not.toContain('Should I search');
 for(const supplier of relevant){expect(supplier.evidence.some((e:any)=>e.kind==='website_claim')).toBe(true);await expect(page.locator('.supplier-grid article').filter({hasText:supplier.name}).first()).toBeVisible();}
 await page.screenshot({path:'artifacts/procurement-p0/live-browser-suppliers.png',fullPage:true});
 const traceBefore=fs.readFileSync('artifacts/procurement-p0/browser-provider-requests.jsonl','utf8');const repeated=await send('Yeah, search for the suppliers and let me know which suppliers have these materials.');expect(repeated.records.id).toBe(r.records.id);expect(fs.readFileSync('artifacts/procurement-p0/browser-provider-requests.jsonl','utf8')).toBe(traceBefore);
 const attendance=await send('Which workers are present today?');expect(attendance.replyText).toMatch(/attendance|working|present/i);expect(attendance.replyText).not.toContain('cement');
});
