import fs from 'node:fs';import crypto from 'node:crypto';import {chromium} from 'playwright';
import {transaction,closePool} from '../../server/db.ts';import {scopedRows} from '../../server/scoped-read.ts';import {authorizedSites} from '../../server/sites.ts';
const root='artifacts/semantic-closure-20261211';
const freeze=JSON.parse(fs.readFileSync(root+'/operator-freeze.json','utf8'));
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
for(const {path,sha256} of freeze.files)if(digest(fs.readFileSync(path))!==sha256)throw Error('Frozen file changed: '+path);
if(fs.existsSync(root+'/operator-results.jsonl'))throw Error('Operator challenge already has observations; do not overwrite');
const scenarios=JSON.parse(fs.readFileSync(root+'/operator-challenge.json','utf8')).scenarios,accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
const browser=await chromium.launch();let last,results=[];
const ledger=()=>{const id=JSON.parse(fs.readFileSync(root+'/authorization.json','utf8')).id;return JSON.parse(fs.readFileSync('artifacts/private-provider-budgets/'+id+'.json','utf8')).calls.length;};
async function authenticate(key){
 const a=accounts.find(a=>a.key===key),context=await browser.newContext({viewport:{width:1366,height:900}}),page=await context.newPage();let token;
 page.on('request',req=>{const h=req.headers();if(req.url().includes('/api/workspace')&&h.authorization)token=h.authorization;});
 await page.goto('http://127.0.0.1:5173/#home');await page.getByLabel('Email',{exact:true}).fill(a.email);await page.getByLabel('Password',{exact:true}).fill(a.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.voice-workspace h1').waitFor({timeout:60000});
 const select=page.locator('.site-context select');if(await select.isVisible()){await select.selectOption('all');}
 for(let i=0;i<40&&!token;i++)await page.waitForTimeout(100);
 const response=await fetch('http://127.0.0.1:3100/api/workspace?allSites=true',{headers:{Authorization:token}});if(!response.ok)throw Error('Authenticated workspace HTTP '+response.status);const workspace=await response.json();
 return {context,page,p:workspace.identity.principal,workspace};
}
async function evidence(p){
 const sites=await authorizedSites(p);
 const rows=await scopedRows(p,true,at=>transaction(at,async db=>{
  const raw=(await db.query("SELECT (SELECT coalesce(jsonb_agg(w),'[]') FROM vb.wages w) wages,(SELECT coalesce(jsonb_agg(a),'[]') FROM vb.attendance a) attendance,(SELECT coalesce(jsonb_agg(t),'[]') FROM vb.tasks t) tasks,(SELECT coalesce(jsonb_agg(l),'[]') FROM vb.leave_requests l) leaves,(SELECT coalesce(jsonb_agg(x),'[]') FROM vb.attendance_adjustments x) adjustments,(SELECT coalesce(jsonb_agg(a),'[]') FROM vb.task_assignments a) assignments")).rows[0];
  return [{...raw,site_id:at.siteId}];
 }));
 const dedup=key=>[...new Map(rows.flatMap(r=>r[key]).map(r=>[r.id,r])).values()];
 const data=Object.fromEntries(['wages','attendance','tasks','leaves','adjustments','assignments'].map(k=>[k,dedup(k)]));
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const workers=p.role==='contractor'?await scopedRows(p,true,at=>transaction(at,async db=>(await db.query('SELECT user_id,display_name,trade,site_id FROM vb.worker_profiles WHERE available')).rows)):[];
 const wageFacts=data.wages.map(w=>{
  const rate=BigInt(w.rate_paise),regular=BigInt(w.regular_minutes),ot=BigInt(w.overtime_minutes),mult=BigInt(w.overtime_multiplier_bps);
  const earned=w.basis==='hourly'?((rate*regular*10000n+rate*ot*mult+300000n)/600000n).toString():null;
  return {id:w.id,worker_user_id:w.worker_user_id,period:w.period,earnedPaise:earned,recordedPaidPaise:String(w.paid_recorded_paise),balancePaise:earned==null?null:(BigInt(earned)-BigInt(w.paid_recorded_paise)).toString()};
 });
 const d=new Date(day+'T12:00:00Z');let delta=(8-d.getUTCDay())%7;if(delta===0)delta=7;const nextMonday=new Date(+d+delta*86400000).toISOString().slice(0,10);
 return {at:new Date().toISOString(),day,nextMonday,followingDay:new Date(Date.parse(nextMonday+'T12:00:00Z')+86400000).toISOString().slice(0,10),sites,workers,uniqueWorkerIds:[...new Set(workers.map(w=>w.user_id))],wageFacts,...data};
}
const fingerprint=e=>digest(JSON.stringify(['tasks','attendance','leaves','wages','adjustments','assignments'].map(k=>[k,e[k].sort((a,b)=>a.id.localeCompare(b.id))])));
try{
 for(const s of scenarios){
  let current;
  const start=Date.now(),beforeCalls=ledger();let result={...s,startedAt:new Date().toISOString()};
  try{
   current=s.id==='IND-10'?last:await authenticate(s.account);
   const {page,p}=current;if(p.locale!==s.language)throw Error('Registered locale differs from specified account');
   const before=await evidence(p);result.principal={id:p.id,role:p.role,locale:p.locale};result.expectedEvidence=before;
   if(!await page.locator('#voice-text').isVisible())await page.getByRole('button',{name:/Type instead|लिखकर|লিখে|எழுதித்/}).first().click();
   await page.locator('#voice-text').fill(s.input);
   const pending=page.waitForResponse(r=>r.url().endsWith('/api/voice/turn'),{timeout:60000});
   const sent=Date.now();await page.locator('form.voice-input button[type=submit]').first().click();const response=await pending;
   result.http=response.status();result.actual=await response.json();result.responseMs=Date.now()-sent;
   await page.waitForTimeout(300);
   result.renderedConversation=await page.locator('.voice-workspace').innerText();
   result.renderedCards=await page.locator('.conversation-results').allInnerTexts();
   result.screenshot=root+'/'+s.id+'.png';await page.screenshot({path:result.screenshot,fullPage:true});
   const after=await evidence(p);result.afterEvidence=after;if(result.actual?.sessionId)result.savedContext=await transaction(p,async db=>(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2',[result.actual.sessionId,p.id])).rows[0]?.context);result.businessStateUnchanged=fingerprint(before)===fingerprint(after);
   result.noConfirmationClicked=true;result.providerCalls=ledger()-beforeCalls;result.elapsedMs=Date.now()-start;
  }catch(error){result.error=error.message;result.providerCalls=ledger()-beforeCalls;result.elapsedMs=Date.now()-start;}
  results.push(result);fs.appendFileSync(root+'/operator-results.jsonl',JSON.stringify(result)+'\n');console.log(JSON.stringify({id:s.id,http:result.http,error:result.error,ms:result.responseMs,providerCalls:result.providerCalls}));
  if(s.id==='IND-09')last=current;else if(current)await current.context.close();
 }
}finally{if(last)await last.context.close();await browser.close();await closePool();}
fs.writeFileSync(root+'/operator-execution.json',JSON.stringify({at:new Date().toISOString(),total:results.length,freezeVerified:true,noConfirmationClicks:true,providerCalls:results.reduce((n,r)=>n+(r.providerCalls||0),0)},null,2));
