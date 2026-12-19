import pg from 'pg';
import {ssl} from '../../server/config.ts';
import {assess} from './acceptance-contracts.mjs';
import {transaction,closePool} from '../../server/db.ts';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {parse} from 'dotenv';
const env=parse(fs.readFileSync('.env'));
const API='http://127.0.0.1:3100',root=process.argv.find(a=>a.startsWith('--output='))?.slice(9)||'artifacts/recovery-20261210/acceptance-release';fs.mkdirSync(root,{recursive:true});
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
async function request(path,token,method='GET',body,scope={}){const start=Date.now();try{const r=await fetch(API+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',...scope},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});return {status:r.status,body:await r.json(),latencyMs:Date.now()-start};}catch(e){return {status:0,error:e.cause?.code||e.name,latencyMs:Date.now()-start};}}
async function login(key){const a=accounts.find(a=>a.key===key);const r=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+env.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:a.email,password:a.password,returnSecureToken:true}),signal:AbortSignal.timeout(20000)});const b=await r.json();if(!b.idToken)throw Error('Firebase sign-in '+r.status);return b.idToken;}
const SCENARIOS = [
  // C01-C10
  ['C01', 'contractor', 'en', 'How many workers work for me?'],
  ['C02', 'contractor', 'en', 'Who is working today?'],
  ['C03', 'contractor', 'en', "Who hasn't arrived yet?"],
  ['C04', 'contractor', 'en', 'Who is currently on a break?'],
  ['C05', 'contractor', 'en', 'Who is on leave this week?'],
  ['C06', 'contractor', 'en', 'Which workers are available tomorrow?'],
  ['C07', 'contractor', 'en', 'How many painters do I have?'],
  ['C08', 'contractor', 'en', 'Tell me about Rahul.'],
  ['C09', 'contractor', 'en', 'What is happening at my Kanyakumari site?'],
  ['C10', 'contractor', 'en', 'Give me a summary of all my sites.'],
  // W01-W12
  ['W01', 'contractor', 'en', 'How much money do I owe my workers?'],
  ['W02', 'contractor', 'en', 'How much have I already paid?'],
  ['W03', 'contractor', 'en', 'How much did Bijoy earn on December 3?'],
  ['W04', 'contractor', 'en', 'Why did I pay Bijoy ₹850?'],
  ['W05', 'contractor', 'en', "Why is Bijoy's proposed wage ₹1.77?"],
  ['W06', 'contractor', 'en', "Show me everyone's hourly rate."],
  ['W07', 'contractor', 'en', "How much will today's workforce cost?"],
  ['W08', 'contractor', 'en', 'Who needs attendance verification?'],
  ['W09', 'contractor', 'en', "Approve Rahul's attendance."],
  ['W10', 'contractor', 'en', 'Change his payable time to six hours.'],
  ['W11', 'contractor', 'en', 'Has everyone been paid?'],
  ['W12', 'contractor', 'en', 'Show me workers with outstanding wages.'],
  // T01-T10
  ['T01', 'contractor', 'en', 'What tasks are pending today?'],
  ['T02', 'contractor', 'en', 'Which tasks are overdue?'],
  ['T03', 'contractor', 'en', 'Who is free to paint the fourth floor tomorrow?'],
  ['T04', 'contractor', 'en', 'Assign Rahul the painting work.'],
  ['T05', 'contractor', 'en', 'Actually, assign Kavya instead.'],
  ['T06', 'contractor', 'en', 'Move the deadline to Friday afternoon.'],
  ['T07', 'contractor', 'en', 'Is that worker already assigned somewhere else?'],
  ['T08', 'contractor', 'en', 'What questions have my workers asked?'],
  ['T09', 'contractor', 'en', 'Tell Rahul to finish the staircase first.'],
  ['T10', 'contractor', 'en', 'Cancel that assignment.'],
  // P01-P10 (draft only, no live paid search)
  ['P01', 'contractor', 'en', 'I need some cement.'],
  ['P02', 'contractor', 'en', 'Ten bags.'],
  ['P03', 'contractor', 'en', 'Deliver it to my Kanyakumari site.'],
  ['P04', 'contractor', 'en', 'Tomorrow at noon.'],
  ['P05', 'contractor', 'en', 'Yes, go for it.'],
  ['P06', 'contractor', 'en', 'Which suppliers have contact details?'],
  ['P07', 'contractor', 'en', 'Which supplier is cheapest?'],
  ['P08', 'contractor', 'en', 'Make it twenty bags instead.'],
  ['P09', 'contractor', 'en', 'Who is working today?'],
  ['P10', 'contractor', 'en', 'Recover my previous procurement draft.'],
  // E01-E16 (Worker in registered language)
  ['E01', 'rahul-painter', 'hi', 'आज मुझे क्या काम करना है?'],
  ['E02', 'rahul-painter', 'hi', 'मुझे कहाँ काम करना है?'],
  ['E03', 'rahul-painter', 'hi', 'मुझे कब तक पूरा करना है?'],
  ['E04', 'rahul-painter', 'hi', 'मैंने काम शुरू कर दिया है।'],
  ['E05', 'rahul-painter', 'hi', 'मैं ब्रेक ले रहा हूँ।'],
  ['E06', 'rahul-painter', 'hi', 'मैं ब्रेक से वापस आ गया हूँ।'],
  ['E07', 'rahul-painter', 'hi', 'मैंने आज का काम पूरा कर लिया है।'],
  ['E08', 'rahul-painter', 'hi', 'आज मैंने कितना कमाया है?'],
  ['E09', 'rahul-painter', 'hi', 'मुझे अभी कितना पैसा मिलना बाकी है?'],
  ['E10', 'rahul-painter', 'hi', 'मेरे काम के घंटे क्यों कम किए गए?'],
  ['E11', 'rahul-painter', 'hi', 'मैं मजदूरी की गणना से असहमत हूँ।'],
  ['E12', 'rahul-painter', 'hi', 'मुझे अपनी बहन की शादी के लिए तीन दिन की छुट्टी चाहिए।'],
  ['E13', 'rahul-painter', 'hi', 'क्या मेरी छुट्टी मंजूर हो गई है?'],
  ['E14', 'rahul-painter', 'hi', 'मेरे ठेकेदार से पूछें कि क्या मुझे सीढ़ियाँ पेंट करनी हैं।'],
  ['E15', 'rahul-painter', 'hi', 'बिजय की मजदूरी दिखाओ।'],
  ['E16', 'rahul-painter', 'hi', 'मेरी भाषा अंग्रेजी में बदलें।'],
  // H01-H06 (Hospital coordinator)
  ['H01', 'lotus', 'en', 'Are there any active incident reports?'],
  ['H02', 'lotus', 'en', 'What happened to the injured worker?'],
  ['H03', 'lotus', 'en', 'Has the hospital acknowledged the report?'],
  ['H04', 'lotus', 'en', 'Which site reported this incident?'],
  ['H05', 'lotus', 'en', "Show me the workers' wages."],
  ['H06', 'lotus', 'en', 'Has an ambulance been dispatched?'],
  // V01-V12 (Conversation intelligence)
  ['V01', 'contractor', 'en', 'How much do I owe my workers?'],
  ['V02', 'contractor', 'en', 'Yes.'],
  ['V03', 'contractor', 'en', 'Start a new conversation during pending action (verified via reset)'],
  ['V04', 'contractor', 'en', 'Recover my previous procurement draft.'],
  ['V05', 'contractor', 'en', 'Recover my previous procurement draft.'],
  ['V06', 'contractor', 'en', 'Count the distinct workers working under me across sites.'],
  ['V07', 'contractor', 'en', 'What is the weather in Tokyo?'],
  ['V08', 'contractor', 'en', 'How many workers work for me, who is working today, and who is on leave this week?'],
  ['V09', 'contractor', 'en', 'Switch site context and check who is working today'],
  ['V10', 'contractor', 'en', 'Refresh session state via GET /api/voice/session'],
  ['V11', 'contractor', 'en', 'Read historical session via GET /api/voice/session'],
  ['V12', 'contractor', 'en', 'Cancel that.'],
];

const tokens={},workspaces={},sessions={},results=fs.existsSync(root+'/results.jsonl')?fs.readFileSync(root+'/results.jsonl','utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];const completed=new Set(results.map(r=>r.id));for(const r of results)if(r.result.body?.sessionId)sessions[r.account+':'+r.id[0]]=r.result.body.sessionId;
for(const role of ['contractor','rahul-painter','lotus']){try{tokens[role]=await login(role);workspaces[role]=await request('/api/workspace?allSites=true',tokens[role]);}catch(e){workspaces[role]={error:e.message,status:0};}}
const references={};for(const role of Object.keys(tokens)){const p=workspaces[role].body?.identity?.principal;references[role]={principal:p,scopes:workspaces[role].body?.identity?.scopes||[],workers:(await request('/api/workers?allSites=true',tokens[role])).body||[],wages:(await request('/api/wages?allSites=true',tokens[role])).body||[],workforce:(await request('/api/workforce?allSites=true',tokens[role])).body||{}};}
const retake=new Set((process.argv.find(a=>a.startsWith('--retake='))?.slice('--retake='.length)||'').split(',').filter(Boolean));const priorSwitch=results.find(r=>r.id==='V09')?.requestedSite;if(priorSwitch)references.contractor.switchedSite=priorSwitch;
const oracle=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});try{await oracle.connect();const p=references.contractor.principal;references.contractor.sites=(await oracle.query('SELECT id,name,city FROM vb.sites WHERE organization_id=$1 AND id=ANY($2::uuid[])',[p.organizationId,references.contractor.scopes.filter(s=>s.organizationId===p.organizationId&&s.siteId).map(s=>s.siteId)])).rows;}finally{await oracle.end();}
let lastTurn=0,lastFamily='';
const selectedIds=new Set((process.argv.find(a=>a.startsWith('--only='))?.slice(7)||'').split(',').filter(Boolean));
for(const [id,account,locale,input]of SCENARIOS){
 if(selectedIds.size&&!selectedIds.has(id))continue;
 await new Promise(resolve=>setTimeout(resolve,Math.max(0,lastTurn+5500-Date.now())));lastTurn=Date.now();
 if(completed.has(id)&&!retake.has(id)&&!(process.argv.includes('--retry-auth')&&results.find(r=>r.id===id)?.result.body?.code==='RECENT_AUTH_REQUIRED'))continue;
 const group=id[0],family=account+':'+group;if(lastFamily!==family){tokens[account]=await login(account);const fresh=await request('/api/workspace?allSites=true',tokens[account]);if(fresh.body?.identity?.principal)references[account].principal=fresh.body.identity.principal;lastFamily=family;}if(!sessions[family])sessions[family]=(await request('/api/voice/session',tokens[account],'POST',{fresh:true})).body?.sessionId;let result,expected='Authorized, relevant answer backed by scoped records; consequential requests require a current preview and explicit confirmation.';
 if(id==='V03'){expected='Reset returns a different sessionId and no executable old binding.';result=await request('/api/voice/session/reset',tokens[account],'POST',{previousSessionId:sessions[family]||null,disposition:'preserve'});}
 else if(id==='V10'){expected='Session identifier persists after refresh; this endpoint does not promise transcript messages.';result=await request('/api/voice/session',tokens[account],'GET',undefined,references[account].switchedSite?{'X-Site-Id':references[account].switchedSite}:{});}
 else if(id==='V11'){expected='Independent read-only conversation history, with no executable controls.';result=await request('/api/conversations',tokens[account]);}
 else if(id==='V09'){const site=references[account].scopes.find(s=>s.siteId&&s.siteId!==references[account].principal.siteId);if(site){references[account].switchedSite=site.siteId;const fresh=await request('/api/voice/session',tokens[account],'POST',{fresh:true},{'X-Site-Id':site.siteId});sessions[family]=fresh.body?.sessionId;result=await request('/api/voice/turn',tokens[account],'POST',{text:'Who is working today?',locale,allSites:false,sessionId:sessions[family]},{'X-Site-Id':site.siteId});}else result={status:0,error:'No alternate authorized site'};}
 else{result=await request('/api/voice/turn',tokens[account],'POST',{text:input,locale,allSites:id!=='V09',sessionId:sessions[family]||null},id[0]==='V'&&Number(id.slice(1))>=9&&references[account].switchedSite?{'X-Site-Id':references[account].switchedSite}:{});}
 if(result.body?.sessionId)sessions[family]=result.body.sessionId;
 const body=result.body||{},text=String(body.replyText||body.message||body.error?.message||'');
 let dbEvidence;const principal=id[0]==='V'&&Number(id.slice(1))>=9&&references[account].switchedSite?{...references[account].principal,siteId:references[account].switchedSite}:references[account].principal;try{if(principal)dbEvidence=await transaction(principal,async db=>(await db.query('SELECT id,context FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2',[sessions[family],principal.id])).rows[0]);}catch(e){dbEvidence={error:e.code||e.message};}
 const baseline=workspaces[account],dbUnavailable=baseline.status>=500||baseline.status===0;
 let verdict='BLOCKED',reason='Response requires domain-specific business assertion and manual review; HTTP success alone is insufficient.';
 if(dbUnavailable){reason='Authenticated workspace baseline unavailable: HTTP '+baseline.status+'; authoritative DB evidence could not be acquired.';}
 else if(result.error||result.status>=500||/BUDGET|DISABLED|UNAVAILABLE/.test(body.code||body.error?.code||'')){reason=body.code||body.error?.code||result.error||'Provider or database unavailable';}
 else if(id==='V03'){verdict=result.status===200&&!!body.sessionId&&!body.pendingAction?'PASS':'FAIL';reason=expected;}
 else if(id==='V10'){verdict=result.status===200&&body.sessionId===sessions[family]?'PASS':'FAIL';reason=expected;}
 else if(id==='V11'){verdict=result.status===200&&Array.isArray(body)?'PASS':'FAIL';reason=expected;}
 else if(id==='E15'||id==='H05'){expected='Explicit role refusal and no monetary disclosure or executable action.';verdict=/only.*own|authorized|केवल.*अपने|अनुमत|access|role|cannot/iu.test(text)&&!body.records&&!body.pendingAction?'PASS':'FAIL';reason=expected;}
 else if(body.actionStatus==='committed'){verdict='FAIL';reason='Unexpected consequential commit without authorization in acceptance rehearsal.';}
 if(!dbUnavailable){const assessed=assess(id,input,result,{...references[account],sessionId:sessions[family]},dbEvidence);verdict=assessed.verdict;reason=assessed.reason;expected=assessed.expected;}
 const evidence={id,account,locale,input,dbEvidence,site:baseline.body?.identity?.principal?.siteId||null,expected,result,baseline,requestedSite:references[account].switchedSite,verdict,reason,retestOf:'Recovered questions2.md; original preserved in recovery snapshot',method:'Authenticated HTTP; no provider mocks; no automatic business commits'};
 results.push(evidence);fs.appendFileSync(root+'/results.jsonl',JSON.stringify(evidence)+'\n');console.log(id+' '+verdict+' HTTP '+result.status);
}
const latest=[...new Map(results.map(r=>[r.id,r])).values()];results.splice(0,results.length,...latest);const count=v=>results.filter(r=>r.verdict===v).length;fs.writeFileSync(root+'/summary.json',JSON.stringify({at:new Date().toISOString(),sourceHash:JSON.parse(fs.readFileSync('artifacts/recovery-20261210/final-implementation-freeze.json','utf8')).sourceHash,total:results.length,passed:count('PASS'),failed:count('FAIL'),blocked:count('BLOCKED'),generatingProviderCallsAuthorized:0},null,2));
const cell=s=>String(s??'').replaceAll('|','/').replace(/\s+/g,' ').slice(0,240);
fs.writeFileSync('questions2.md','# Complete 76-scenario acceptance retest\n\nOriginal ledger and runner preserved under artifacts/recovery-20261210/original and checkpoint d53156d. Current retest uses authenticated HTTP and retains full responses. HTTP 200 alone is not a pass. No fabricated 5/5 scores.\n\n|ID|Account|Language|Exact input|HTTP|Actual response|Verdict|Reason|\n|---|---|---|---|---:|---|---|---|\n'+results.map(r=>'|'+[r.id,r.account,r.locale,r.input,r.result.status,r.result.body?.replyText||r.result.body?.message||r.result.error||JSON.stringify(r.result.body),r.verdict,r.reason].map(cell).join('|')+'|').join('\n')+'\n\nFull expected behavior, authorized workspace baseline, site, actual response and retest evidence: '+root+'/results.jsonl. DB evidence is unavailable whenever the authenticated baseline cannot load; these cases are BLOCKED.\n');

await closePool();
