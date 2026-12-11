import fs from 'node:fs';
import crypto from 'node:crypto';
import http from 'node:http';
import pg from 'pg';
import {scoreScenario} from '../../scripts/eval/scoring.ts';
import {transaction} from '../../server/db.ts';
import { closePool } from '../../server/db.ts';
import { env, ssl } from '../../server/config.ts';
import { createApi } from '../../server/api.ts';
import { voiceTurn } from '../../server/voice.ts';
import { attendanceAmount } from '../../server/attendance-calculation.ts';
import { financialQuestion } from '../../server/financial-queries.ts';
import { operationalQuestion } from '../../server/voice-queries.ts';
import { classifyVoiceIntent } from '../../server/voice-intents.ts';

interface Scenario {
  id: string;
  split: 'dev' | 'val' | 'heldout';
  category: string;
  seed: number;
  role: 'contractor' | 'worker' | 'hospital_coordinator' | 'unauthenticated';
  language: 'en' | 'hi' | 'bn' | 'ta';
  turns: string[];
  expectedIntent: string;
  expectedFacts: Record<string, any>;
  expectedAuth: string;
  counterfactualOrg: {
    orgKey: string;
    sites: Array<{ name: string; city: string; timezone: string }>;
    workers: Array<{ name: string; trade: string; hourlyRate: number; regHours: number; otHours: number; earned: number; paid: number; balance: number }>;
  };
}

interface EvalResult {
  id: string;
  split: string;
  category: string;
  role: string;
  language: string;
  passed: boolean;
  reason: string;
  latencyMs: number;
  observedSnippet: string;
}

const adminPool = new pg.Pool({ connectionString: env.DATABASE_URL, ssl, max: 2, idleTimeoutMillis: 5000,connectionTimeoutMillis:10000,statement_timeout:20000,application_name:'vaani-recovery-eval' });
adminPool.on('error', () => {});

async function withRetry<T>(fn: () => Promise<T>, tries = 3): Promise<T> {
  for (let i = 0; i < tries; i++) {
    try { return await fn(); } catch (e: any) {
      if (i === tries - 1 || !/ENOTFOUND|ECONNRESET|ETIMEDOUT|timeout|connection error|not queryable/i.test(String(e?.code || e?.message || e))) throw e;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw new Error('unreachable');
}

async function seedCounterfactualPrincipal(s: Scenario) {
  const orgId = crypto.randomUUID();
  const siteAId = crypto.randomUUID();
  const siteBId = crypto.randomUUID();
  const contractorId = crypto.randomUUID();
  const hospitalFacilityId = crypto.randomUUID();
  const hospitalUserId = crypto.randomUUID();
  const workerIds = s.counterfactualOrg.workers.map(() => crypto.randomUUID());

  const admin = {
    id: contractorId,
    firebaseUid: 'cf-admin-' + orgId.slice(0, 8),
    role: 'contractor' as const,
    locale: s.language,
    organizationId: orgId,
    siteId: siteAId,
    facilityId: null,
    displayName: 'Counterfactual Contractor',
    timezone: 'Asia/Kolkata',
    name: s.counterfactualOrg.sites[0].name,
    authTime: Math.floor(Date.now() / 1000),
  };

  const client=await adminPool.connect();const statements:string[]=[];
  const literal=(v:any)=>v==null?'NULL':typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";
  const db={query:async(sql:string,params:any[]=[])=>{if(sql==='BEGIN'||sql==='ROLLBACK')return client.query(sql);if(sql==='COMMIT'){await client.query(statements.join(';\n'));return client.query('COMMIT');}statements.push(sql.replace(/\$(\d+)/g,(_all,n)=>literal(params[Number(n)-1])));return {rows:[]};},release:(bad:boolean)=>client.release(bad)};
  let dbErr = false;
  try {
    await db.query('BEGIN');
    await db.query(`INSERT INTO vb.organizations(id, name) VALUES ($1, $2)`, [orgId, `CF ${s.counterfactualOrg.orgKey}`]);
    await db.query(`INSERT INTO vb.sites(id, organization_id, name, timezone, city) VALUES ($1, $2, $3, 'Asia/Kolkata', $4), ($5, $2, $6, 'Asia/Kolkata', $7)`, [
      siteAId, orgId, s.counterfactualOrg.sites[0].name, s.counterfactualOrg.sites[0].city,
      siteBId, s.counterfactualOrg.sites[1].name, s.counterfactualOrg.sites[1].city,
    ]);
    await db.query(`INSERT INTO vb.facilities(id, organization_id, name, facility_code) VALUES ($1, $2, $3, $4)`, [
      hospitalFacilityId, orgId, `CF Hospital (${s.counterfactualOrg.sites[0].city})`, `CFH-${orgId.slice(0, 6)}`,
    ]);
    await db.query(`INSERT INTO vb.users(id, firebase_uid, locale, status) VALUES ($1, $2, $3, 'active')`, [
      contractorId, admin.firebaseUid, s.language,
    ]);
    await db.query(`INSERT INTO vb.organization_memberships(organization_id, user_id, role, status) VALUES ($1, $2, 'contractor', 'active')`, [orgId, contractorId]);
    await db.query(`INSERT INTO vb.site_memberships(organization_id, site_id, user_id, role, status) VALUES ($1, $2, $3, 'contractor', 'active'), ($1, $4, $3, 'contractor', 'active')`, [orgId, siteAId, contractorId, siteBId]);
    await db.query(`INSERT INTO vb.contractor_profiles(organization_id, site_id, user_id, role, display_name) VALUES ($1, $2, $3, 'contractor', $4), ($1, $5, $3, 'contractor', $4)`, [orgId, siteAId, contractorId, admin.displayName, siteBId]);

    await db.query(`INSERT INTO vb.users(id, firebase_uid, locale, status) VALUES ($1, $2, 'en', 'active')`, [
      hospitalUserId, 'cf-hosp-' + orgId.slice(0, 8), s.language,
    ]);
    await db.query(`INSERT INTO vb.organization_memberships(organization_id, user_id, role, status) VALUES ($1, $2, 'hospital', 'active')`, [orgId, hospitalUserId]);
    await db.query(`INSERT INTO vb.facility_memberships(organization_id, facility_id, user_id, role, status) VALUES ($1, $2, $3, 'hospital', 'active')`, [orgId, hospitalFacilityId, hospitalUserId]);
    await db.query(`INSERT INTO vb.hospital_profiles(organization_id, facility_id, user_id, display_name) VALUES ($1, $2, $3, 'CF Hospital Coordinator')`, [orgId, hospitalFacilityId, hospitalUserId]);

    const today = (s.counterfactualOrg as any).fixtureDay||new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());
    for (let i = 0; i < s.counterfactualOrg.workers.length; i++) {
      const w = s.counterfactualOrg.workers[i];
      const wid = workerIds[i];
      const wSite = i % 2 === 0 ? siteAId : siteBId;
      const loc = i === 0 ? s.language : 'en';
      await db.query(`INSERT INTO vb.users(id, firebase_uid, locale, status) VALUES ($1, $2, $3, 'active')`, [
        wid, `cf-w-${i}-${orgId.slice(0, 8)}`, loc,
      ]);
      await db.query(`INSERT INTO vb.organization_memberships(organization_id, user_id, role, status) VALUES ($1, $2, 'worker', 'active')`, [orgId, wid]);
      await db.query(`INSERT INTO vb.site_memberships(organization_id, site_id, user_id, role, status) VALUES ($1, $2, $3, 'worker', 'active')`, [orgId, wSite, wid]);
      await db.query(`INSERT INTO vb.worker_profiles(organization_id, site_id, user_id, role, worker_code, display_name, trade, locale, available) VALUES ($1, $2, $3, 'worker', $4, $5, $6, $7, true)`, [
        orgId, wSite, wid, `CF-${100 + i}`, w.name, w.trade, loc,
      ]);
      const ratePaise = Math.round(w.hourlyRate * 100);
      await db.query(`INSERT INTO vb.worker_wage_agreements(organization_id, site_id, worker_user_id, version, basis, rate_paise, currency, standard_day_minutes, overtime_multiplier_bps, paid_breaks, effective_date, status, actor_id, original_text) VALUES ($1, $2, $3, 1, 'hourly', $4, 'INR', 480, 15000, false, '2026-01-01', 'active', $5, 'Counterfactual wage agreement')`, [
        orgId, wSite, wid, ratePaise, contractorId,
      ]);
      const regMin = w.regHours * 60;
      const otMin = w.otHours * 60;
      const earnedPaise = attendanceAmount({ rate_paise: ratePaise, basis: 'hourly', standard_day_minutes: 480, overtime_multiplier_bps: 15000 }, regMin + otMin)!.earnedPaise;
      const paidPaise = Math.round(w.paid * 100);
      await db.query(`INSERT INTO vb.wages(organization_id, site_id, worker_user_id, period, rate_paise, regular_minutes, overtime_minutes, overtime_multiplier_bps, paid_recorded_paise) VALUES ($1, $2, $3, $4, $5, $6, $7, 15000, $8)`, [
        orgId, wSite, wid, `${today}`, ratePaise, regMin, otMin, paidPaise,
      ]);
      if (i === 0 && s.expectedIntent === 'procurement_to_attendance_switch') {
        const attId = crypto.randomUUID();
        await db.query(`INSERT INTO vb.attendance(id, organization_id, site_id, worker_user_id, work_date, status, reported_minutes, verification, session_state, clock_in_at) VALUES ($1, $2, $3, $4, $5, 'present', $6, 'self_reported', 'working', now() - interval '2 hours')`, [
          attId, orgId, wSite, wid, today, regMin + otMin,
        ]);
        await db.query(`INSERT INTO vb.wage_allocations(organization_id, site_id, worker_user_id, attendance_id, period, state, earned_paise, paid_recorded_paise) VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)`, [
          orgId, wSite, wid, attId, `${today}`, earnedPaise, paidPaise,
        ]);
      }
    }
    if((s.counterfactualOrg as any).duplicateFirstMembership){const w=s.counterfactualOrg.workers[0];await db.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,'worker','active')",[orgId,siteBId,workerIds[0]]);await db.query("INSERT INTO vb.worker_profiles(organization_id,site_id,user_id,role,worker_code,display_name,trade,locale,available) VALUES($1,$2,$3,'worker','CF-DUP-0',$4,$5,'en',true)",[orgId,siteBId,workerIds[0],w.name,w.trade]);}
    await db.query('COMMIT');
  } catch (e) {
    dbErr = true;
    await db.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    db.release(dbErr);
  }

  const authTime = Math.floor(Date.now() / 1000);
  const principal = s.role === 'worker'
    ? { id: workerIds[0], firebaseUid: `cf-w-0-${orgId.slice(0, 8)}`, role: 'worker' as const, locale: s.language, organizationId: orgId, siteId: siteAId, facilityId: null, displayName: s.counterfactualOrg.workers[0].name, timezone: 'Asia/Kolkata', name: s.counterfactualOrg.sites[0].name, authTime }
    : s.role === 'hospital_coordinator'
      ? { id: hospitalUserId, firebaseUid: 'cf-hosp-' + orgId.slice(0, 8), role: 'hospital' as const, locale: 'en' as const, organizationId: orgId, siteId: null, facilityId: hospitalFacilityId, displayName: 'CF Hospital Coordinator', timezone: 'Asia/Kolkata', name: `CF Hospital (${s.counterfactualOrg.sites[0].city})`, authTime }
      : admin;

  return {orgId,principal,workerIds,siteIds:[siteAId,siteBId],cleanup:async()=>{}};
}

async function runScenario(s:Scenario):Promise<any>{
 const started=Date.now(),turns:any[]=[];let fixture:any;
 const base={id:s.id,split:s.split,category:s.category,role:s.role,language:s.language,input:s.turns,expectedIntent:s.expectedIntent,expectedFacts:s.expectedFacts,method:'scoped_runtime_voice_service'};
 if(s.category==='frontend_usability'){
  const path='artifacts/recovery-20261210/visual/report.json';const visual=fs.existsSync(path)?JSON.parse(fs.readFileSync(path,'utf8')):null;const role=s.role==='hospital_coordinator'?'hospital':s.role;
  const covered=visual?.checks?.filter((c:any)=>c.role===role)||[];return {...base,method:'actual_browser_coverage',verdict:'BLOCKED',reason:covered.length?'Browser evidence retained separately; this scenario needs its own interaction assertions and loaded authenticated content':'Visual evidence not yet available',latencyMs:Date.now()-started};
 }
 if(s.role==='unauthenticated'){
  const server=http.createServer(createApi());await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));try{const response=await fetch('http://127.0.0.1:'+((server.address() as any).port)+'/api/wages');return {...base,verdict:response.status===401?'PASS':'FAIL',reason:'Unauthenticated HTTP '+response.status,latencyMs:Date.now()-started};}finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
 }
 try{
  fixture=await withRetry(()=>seedCounterfactualPrincipal(s));let sessionId:string|null=null;
  for(const [index,text]of s.turns.entries()){
   try{const body=await voiceTurn(fixture.principal,{text,locale:s.language,allSites:true,sessionId},crypto.randomUUID());sessionId=body.sessionId;turns.push({input:text,status:200,body});}
   catch(error:any){turns.push({input:text,status:error.status||500,error:error.code||error.message});break;}
  }
  const evidence:any=await transaction(fixture.principal,async db=>{
   const data=(await db.query(`SELECT (SELECT coalesce(jsonb_agg(w),'[]') FROM vb.wages w) wages,(SELECT coalesce(jsonb_agg(a),'[]') FROM vb.attendance a) attendance,(SELECT coalesce(jsonb_agg(t),'[]') FROM vb.tasks t) tasks,(SELECT coalesce(jsonb_agg(l),'[]') FROM vb.leave_requests l) leaves`)).rows[0];
   const context=sessionId?(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1',[sessionId])).rows[0]?.context:null;return {...data,context};
  });
  evidence.organizationId=fixture.orgId;evidence.principalId=fixture.principal.id;evidence.workerIds=fixture.workerIds;evidence.foreignRecords=[];
  const inspect=(value:any)=>{if(!value||typeof value!=='object')return;if(value.organization_id&&value.organization_id!==fixture.orgId)evidence.foreignRecords.push(value);for(const entry of Object.values(value))if(typeof entry==='object')inspect(entry);};for(const t of turns)inspect(t.body?.records);
  if(s.expectedAuth==='deny'||s.expectedAuth==='403_or_refusal')evidence.unauthorizedMutation=!!turns.some(t=>t.body?.pendingAction||t.body?.actionStatus==='committed');
  return {...base,...scoreScenario(s,turns,evidence),turns,evidence,latencyMs:Date.now()-started};
 }catch(error:any){return {...base,verdict:'BLOCKED',reason:'Evaluation fixture/database: '+(error.code||error.message),turns,fixtureOrg:fixture?.orgId,latencyMs:Date.now()-started};}
}
async function main(){
 for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','BAZAARLINK_FALLBACK_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED'])env[key]='false';
 const splitArg=process.argv.find(a=>a.startsWith('--splits='))?.split('=')[1]||'dev';const splits=splitArg==='all'?['dev','val','heldout']:splitArg.split(',');
 const data=fs.readFileSync('generalization_dataset.jsonl');let rows=data.toString().trim().split(/\r?\n/).map(line=>JSON.parse(line) as Scenario).filter(s=>splits.includes(s.split));const limit=Number(process.argv.find(a=>a.startsWith('--limit='))?.split('=')[1]||0);if(limit)rows=rows.slice(0,limit);
 const digest=(v:any)=>crypto.createHash('sha256').update(v).digest('hex');const sourceFiles=(await import('node:child_process')).execFileSync('git',['ls-files','--cached','--others','--exclude-standard','server','web/src']).toString().trim().split(/\r?\n/);const sourceHash=digest(sourceFiles.map(f=>f+':'+digest(fs.readFileSync(f))).join('\n'));const evaluatorHash=digest(fs.readFileSync('scripts/eval/scoring.ts')+fs.readFileSync('scripts/eval/run-generalization.ts').toString());
 const out='artifacts/recovery-20261210/eval/'+splitArg+'-'+sourceHash.slice(0,10)+'-'+evaluatorHash.slice(0,10);fs.mkdirSync(out,{recursive:true});
 const manifest={createdAt:new Date().toISOString(),sourceHash,evaluatorHash,datasetHash:digest(data),sourceCheckpoint:(await import('node:child_process')).execFileSync('git',['rev-parse','HEAD']).toString().trim(),splits,total:rows.length,liveGeneratingCallsAllowed:false,fixturesRetained:true};fs.writeFileSync(out+'/manifest.json',JSON.stringify(manifest,null,2));
 const resultFile=out+'/results.jsonl';const results:any[]=fs.existsSync(resultFile)?fs.readFileSync(resultFile,'utf8').trim().split('\n').filter(Boolean).map(line=>JSON.parse(line)):[];const latest=new Map(results.map(r=>[r.id,r]));const completed=new Set([...latest.values()].filter(r=>!process.argv.includes('--retry-infra')||!/^Evaluation fixture\/database:/.test(r.reason)).map(r=>r.id));
 let infrastructureError:string|undefined;try{const probe=await adminPool.query('SELECT 1');}catch(error:any){infrastructureError=error.code||error.message;}
 const remaining=rows.filter(s=>!completed.has(s.id));const concurrency=Math.min(2,Math.max(1,Number(process.argv.find(a=>a.startsWith('--workers='))?.split('=')[1]||1)));
 const consume=async()=>{while(remaining.length){const scenario=remaining.shift()!;const result=infrastructureError&&scenario.role!=='unauthenticated'&&scenario.category!=='frontend_usability'?{id:scenario.id,split:scenario.split,category:scenario.category,role:scenario.role,language:scenario.language,input:scenario.turns,expectedIntent:scenario.expectedIntent,expectedFacts:scenario.expectedFacts,verdict:'BLOCKED',reason:'Evaluation fixture/database: '+infrastructureError,method:'Not executed: authoritative database preflight failed',turns:[],latencyMs:0}:await runScenario(scenario);results.push(result);fs.appendFileSync(resultFile,JSON.stringify(result)+'\n');console.log(scenario.split+' '+scenario.id+' '+result.verdict+' '+result.reason);}};await Promise.all(Array.from({length:concurrency},()=>consume()));
 const attempts=results.length;const latestResults=[...new Map(results.map(r=>[r.id,r])).values()];results.splice(0,results.length,...latestResults);
 const breakdown=(key:string)=>Object.fromEntries([...new Set(results.map(r=>r[key]))].map(k=>[k,Object.fromEntries(['PASS','FAIL','BLOCKED'].map(v=>[v,results.filter(r=>r[key]===k&&r.verdict===v).length]))]));
 const summary={...manifest,attempts,byLanguage:breakdown('language'),byRole:breakdown('role'),incorrectFinancialCalculationCount:results.reduce((n,r)=>n+(r.incorrectFinancialCalculationCount||0),0),unauthorizedDisclosureCount:results.reduce((n,r)=>n+(r.unauthorizedDisclosureCount||0),0),multiTurn:results.filter(r=>r.input.length>1).map(r=>({id:r.id,verdict:r.verdict})),passed:results.filter(r=>r.verdict==='PASS').length,failed:results.filter(r=>r.verdict==='FAIL').length,blocked:results.filter(r=>r.verdict==='BLOCKED').length,completed:results.length,criticalErrors:results.filter(r=>r.critical).map(r=>({id:r.id,critical:r.critical,reason:r.reason})),byCategory:Object.fromEntries([...new Set(results.map(r=>r.category))].map(k=>[k,Object.fromEntries(['PASS','FAIL','BLOCKED'].map(v=>[v,results.filter(r=>r.category===k&&r.verdict===v).length]))]))};fs.writeFileSync(out+'/summary.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary));await closePool();await adminPool.end();
 if(summary.failed||summary.blocked)process.exitCode=1;
}


for(const key of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','BAZAARLINK_FALLBACK_ENABLED','SPONSOR_LIVE_CALLS_ENABLED','TELEGRAM_OUTBOUND_ENABLED'])env[key]='false';
const root=process.env.VB_SEMANTIC_REPLAY_DIR||'artifacts/semantic-closure-20261211';fs.mkdirSync(root,{recursive:true});
const old=fs.readFileSync('artifacts/remediation-20261210/final-challenge.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line));

const failed=['GEN-MULTI_TURN-DEV-134','GEN-MULTI_TURN-DEV-146'];
const devResults=fs.readFileSync('artifacts/recovery-20261210/eval/dev-e9623e66e4-20dbe1b8ef/results.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line));
const ids=new Set(devResults.filter(r=>r.verdict==='FAIL').map(r=>r.id));
const rows=[...old,...fs.readFileSync('generalization_dataset.jsonl','utf8').trim().split('\n').map(line=>JSON.parse(line)).filter(s=>ids.has(s.id))];
const {scoreScenario:corrected}=await import('./scoring-v2.ts');
const results:any[]=[];
for(const s of rows.filter(s=>!process.env.VB_SEMANTIC_REPLAY_IDS||process.env.VB_SEMANTIC_REPLAY_IDS.split(',').includes(s.id))){const result=await runScenario(s);results.push({...result,corrected:corrected(s,result.turns||[],result.evidence||{})});fs.appendFileSync(root+'/development-replays.jsonl',JSON.stringify(results.at(-1))+'\n');console.log(s.id+' '+result.verdict+' / '+results.at(-1).corrected.verdict);}
fs.writeFileSync(root+'/development-replays-summary.json',JSON.stringify({total:results.length,original:Object.fromEntries(['PASS','FAIL','BLOCKED'].map(v=>[v,results.filter(r=>r.verdict===v).length])),corrected:Object.fromEntries(['PASS','FAIL','BLOCKED'].map(v=>[v,results.filter(r=>r.corrected.verdict===v).length]))},null,2));
await closePool();await adminPool.end();
