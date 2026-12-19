import {vi} from 'vitest';
import {reminderTick} from '../server/automation.ts';
import {EventEmitter} from 'node:events';
import {streamWorkspace} from '../server/live-workspace.ts';
import {beforeAll,afterAll,it,expect} from 'vitest';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {ssl} from '../server/config.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';
import {draftAction,confirmAction,roleGate} from '../server/domain.ts';
import {attendanceData,attendanceDay} from '../server/attendance-wages.ts';
import {recordedDuration,attendanceAmount} from '../server/attendance-calculation.ts';
import {attendanceVoice,durationFromSpeech} from '../server/attendance-voice.ts';
import {voiceTurn} from '../server/voice.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import {addCalendarDays} from '../server/temporal-contract.ts';
import {formatDuration} from '../web/src/services/duration.ts';
import {attendanceReviewSections} from '../server/attendance-review-copy.ts';
import {formatPaise} from '../web/src/services/money.ts';
import fs from 'node:fs';
const org=randomUUID(),site=randomUUID(),site2=randomUUID();let admin:pg.Client,c:Principal;
async function person(role:'contractor'|'worker',name='Attendance fixture',locale:Principal['locale']='en'){
 const id=randomUUID(),uid='isolated-attendance-'+id;
 await admin.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3)',[id,uid,locale]);
 await admin.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,$3,'active')",[org,id,role]);
 for(const s of [site,site2]){await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,$4,'active')",[org,s,id,role]);if(role==='worker')await admin.query('INSERT INTO vb.worker_profiles(organization_id,site_id,user_id,worker_code,display_name,trade,locale) VALUES($1,$2,$3,$4,$5,$6,$7)',[org,s,id,id.slice(0,8)+'-'+s.slice(0,4),name,'Test mason',locale]);else await admin.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4)',[org,s,id,name]);}
 return {id,firebaseUid:uid,organizationId:org,siteId:site,facilityId:null,role,locale,authTime:Date.now()/1000,displayName:name,timezone:'Asia/Kolkata',name:'ISOLATED attendance fixture'} satisfies Principal;
}
async function act(p:Principal,type:any,payload:any,key=randomUUID()){const d=await draftAction(p,type,payload,randomUUID());return {draft:d,...await confirmAction(p,d.id,d.version,d.payload_hash,key,randomUUID())};}
const policy=(worker:string,version=0)=>({workerUserId:worker,expectedVersion:version,basis:'hourly',ratePaise:10000,standardDayMinutes:480,overtimeMultiplierBps:15000,paidBreaks:false,effectiveDate:attendanceDay(c),originalText:'Isolated explicit agreement: INR 100/hour; overtime 1.5x after 8h; unpaid breaks.'});
async function fixture(w:Principal,minutes=480,paid=false,breakMinutes=0){
 const a=(await act(c,'set_worker_wage_agreement',{...policy(w.id),paidBreaks:paid})).body.record;
 const id=randomUUID();const row=(await admin.query("INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,break_minutes,session_state,clock_in_at,clock_out_at,agreement_id,agreement_snapshot,original_calculated_paise) VALUES($1,$2,$3,$4,$5,'present',$6,$12,'submitted_for_verification',$7,$8,$9,$10,$11) RETURNING *",[id,org,site,w.id,attendanceDay(w),minutes,'2026-12-06T02:30:00Z',new Date(Date.parse('2026-12-06T02:30:00Z')+(minutes+breakMinutes)*60000),a.id,JSON.stringify(a),attendanceAmount(a,minutes)!.earnedPaise,breakMinutes])).rows[0];
 await admin.query("INSERT INTO vb.wage_allocations(organization_id,site_id,worker_user_id,period,state,evidence,attendance_id,earned_paise,original_earned_paise,paid_recorded_paise) VALUES($1,$2,$3,$4,'pending',$5,$6,$7,$7,0)",[org,site,w.id,attendanceDay(w),JSON.stringify({isolatedTimeControlledFixture:true}),id,attendanceAmount(a,minutes)!.earnedPaise]);return row;
}
beforeAll(async()=>{
 for(const k of ['GROQ_ASSISTANT_ENABLED','GROQ_TRANSLATION_ENABLED','GROQ_TRANSCRIPTION_ENABLED','SARVAM_SYNTHESIS_ENABLED','TTS_LIVE_CALLS_ENABLED','BAZAARLINK_FALLBACK_ENABLED','TELEGRAM_OUTBOUND_ENABLED'])process.env[k]='false';
 admin=new pg.Client({connectionString:process.env.DATABASE_URL,ssl});await admin.connect();await admin.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2)',[org,'ISOLATED attendance acceptance '+org]);for(const s of [site,site2])await admin.query('INSERT INTO vb.sites(id,organization_id,name) VALUES($1,$2,$3)',[s,org,'ISOLATED time-controlled test site']);c=await person('contractor','Fixture supervisor');
 fs.mkdirSync('artifacts/attendance-wages',{recursive:true});fs.writeFileSync('artifacts/attendance-wages/fixture-provenance.json',JSON.stringify({organizationId:org,purpose:'ISOLATED database acceptance; constructed runtime principals; no Firebase account, no system clock mutation, no production attendance altered'},null,2));
});
afterAll(async()=>{await closePool();await admin?.end();});
it.each(['en','hi','bn','ta'] as const)('separates recorded and proposed attendance decisions in %s; rejection creates no payable wage',async locale=>{
 const reviewer={...c,locale},headings=attendanceReviewSections(locale);
 for(const decision of ['approve','reject'] as const){
  const w=await person('worker','Review fixture '+locale+' '+decision,locale),row=await fixture(w,60),reason=decision==='reject'?'Recorded attendance evidence is disputed.':undefined;
  const draft=await draftAction(reviewer,'verify_attendance',{attendanceId:row.id,expectedVersion:row.version,decision,...(reason?{reason}:{})},randomUUID());
  const summary=String(draft.payload.summary),sections=summary.split('\n\n'+headings.proposed+'\n');
  expect(sections).toHaveLength(2);expect(sections[0]).toContain(headings.recorded+'\n');expect(sections[0].split('\n').length).toBeGreaterThan(8);
  const before=await transaction(w,db=>db.query('SELECT id FROM vb.wages WHERE worker_user_id=$1',[w.id]));expect(before.rowCount).toBe(0);
  if(decision==='approve'){expect(sections[1]).toContain(formatDuration(60,locale));expect(sections[1]).toContain(formatPaise(10000,locale));}
  else{expect(sections[1]).toContain(headings.rejected);expect(sections[1]).not.toContain('₹');expect(sections[1]).toContain(reason);}
  await confirmAction(reviewer,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID());
  const statement=(await attendanceData(w)).statements[0];
  expect(statement.session_state).toBe(decision==='approve'?'verified':'rejected');expect(statement.allocation.state).toBe(decision==='approve'?'approved':'rejected');expect(Number(statement.allocation.paid_recorded_paise)).toBe(0);
  const after=await transaction(w,db=>db.query('SELECT id FROM vb.wages WHERE worker_user_id=$1',[w.id]));expect(after.rowCount).toBe(decision==='approve'?1:0);
 }
});
it('uses exact integer time/paise, multiple breaks, paid breaks and localized duration',()=>{
 const start='2026-12-06T02:30:00Z',end='2026-12-06T10:30:00Z',es=[{kind:'pause',occurred_at:'2026-12-06T04:30:00Z'},{kind:'resume',occurred_at:'2026-12-06T04:45:00Z'},{kind:'pause',occurred_at:'2026-12-06T06:30:00Z'},{kind:'resume',occurred_at:'2026-12-06T06:45:00Z'}];
 expect(recordedDuration(start,end,es,false)).toEqual({elapsedMinutes:480,breakMinutes:30,workingMinutes:450});expect(recordedDuration(start,end,es,true).workingMinutes).toBe(480);
 const a={rate_paise:10000,basis:'hourly',standard_day_minutes:480,overtime_multiplier_bps:15000};expect(attendanceAmount(a,360)?.earnedPaise).toBe(60000);expect(attendanceAmount(a,600)?.earnedPaise).toBe(110000);expect(attendanceAmount({...a,basis:'daily',rate_paise:80000},450)?.earnedPaise).toBe(75000);expect(attendanceAmount({...a,basis:'task'},450)).toBeNull();
 expect(formatDuration(390)).toBe('6 hours 30 minutes');expect(formatDuration(480,'bn')).toBe('8 ঘণ্টা');expect(formatDuration(510,'hi')).toBe('8 घंटे 30 मिनट');expect(formatDuration(510,'ta')).toBe('8 மணி 30 நிமிடங்கள்');expect(durationFromSpeech('seven hours and thirty minutes')).toBe(450);
});
it('persists start/pause/resume/finish events, recovers after reload, rejects stale and cross-site overlap, no missing-rate invention',async()=>{
 const w=await person('worker');let r=(await act(w,'clock_in_attendance',{})).body.record;expect(r.clock_in_at).toBeTruthy();expect((await attendanceData(w)).statements[0].id).toBe(r.id);
 await expect(act({...w,siteId:site2},'clock_in_attendance',{})).rejects.toThrow();await expect(act(w,'resume_attendance',{attendanceId:r.id,expectedVersion:r.version})).rejects.toMatchObject({code:'NOT_ON_BREAK'});
 r=(await act(w,'pause_attendance',{attendanceId:r.id,expectedVersion:r.version})).body.record;expect(r.session_state).toBe('on_break');await expect(act(w,'pause_attendance',{attendanceId:r.id,expectedVersion:r.version})).rejects.toMatchObject({code:'ALREADY_ON_BREAK'});
 r=(await act(w,'resume_attendance',{attendanceId:r.id,expectedVersion:r.version})).body.record;
 const d=await draftAction(w,'clock_out_attendance',{attendanceId:r.id,expectedVersion:r.version},randomUUID()),key=randomUUID(),first=await confirmAction(w,d.id,d.version,d.payload_hash,key,randomUUID()),second=await confirmAction(w,d.id,d.version,d.payload_hash,key,randomUUID());expect(second.body.record.id).toBe(first.body.record.id);
 const data=await attendanceData(w);expect(data.statements[0].session_state).toBe('submitted_for_verification');expect(data.statements[0].proposed_paise).toBeNull();expect(data.statements[0].allocation.state).toBe('needs_review');expect(data.statements[0].reported_minutes).toBe(0);expect(data.statements[0].break_intervals).toHaveLength(2);
 await expect(act(w,'clock_out_attendance',{attendanceId:r.id,expectedVersion:r.version})).rejects.toMatchObject({code:'VERSION_CONFLICT'});
 const count=(await admin.query('SELECT count(*) FROM vb.wage_allocations WHERE attendance_id=$1',[r.id])).rows[0];expect(Number(count.count)).toBe(1);
},60000);
it('preserves 8h original, confirms a reasoned 2h correction to INR600, records attribution, shows worker statement and accepts dispute',async()=>{
 const w=await person('worker','Bijoy fixture','bn'),r=await fixture(w),original=JSON.stringify(r);
 await expect(act(c,'verify_attendance',{attendanceId:r.id,expectedVersion:r.version,decision:'adjust',verifiedMinutes:360,adjustmentCategory:'unrecorded_non_working_time'})).rejects.toMatchObject({code:'REASON_REQUIRED'});
 await expect(act(c,'verify_attendance',{attendanceId:r.id,expectedVersion:r.version,decision:'adjust',verifiedMinutes:500,adjustmentCategory:'unrecorded_non_working_time',reason:'Unrecorded break'})).rejects.toMatchObject({code:'UNSUPPORTED_ADJUSTMENT'});
 await expect(act(c,'verify_attendance',{attendanceId:r.id,expectedVersion:r.version,decision:'adjust',verifiedMinutes:360,adjustmentCategory:'unrecorded_non_working_time',reason:'Punishment fine for late work'})).rejects.toMatchObject({code:'UNSUPPORTED_ADJUSTMENT'});
 expect(()=>roleGate(w,'verify_attendance')).toThrow();
 const reason='Worker was away for two hours and forgot to pause attendance.';const d=await draftAction(c,'verify_attendance',{attendanceId:r.id,expectedVersion:r.version,decision:'adjust',verifiedMinutes:360,adjustmentCategory:'unrecorded_non_working_time',reason,originalText:reason},randomUUID());expect(d.payload.summary).toContain('₹600');
 await confirmAction(c,d.id,d.version,d.payload_hash,randomUUID(),randomUUID());const s=(await attendanceData(w)).statements[0];expect(s.reported_minutes).toBe(480);expect(s.verified_minutes).toBe(360);expect(Number(s.original_calculated_paise)).toBe(80000);expect(Number(s.allocation.earned_paise)).toBe(60000);expect(Number(s.allocation.paid_recorded_paise)).toBe(0);expect(s.adjustments[0].reason).toBe(reason);expect(s.adjustments[0].reviewer_id).toBe(c.id);expect(s.review_reason).toBe(reason);expect(s.clock_in_at.toISOString()).toBe(r.clock_in_at.toISOString());expect(JSON.stringify(r)).toBe(original);
 const dispute=(await act(w,'open_attendance_dispute',{attendanceId:r.id,statement:'Please review the unrecorded break adjustment.'})).body.record;expect(dispute.attendance_id).toBe(r.id);
 expect((await transaction(w,db=>db.query('UPDATE vb.attendance SET reported_minutes=1 WHERE id=$1',[r.id]))).rowCount).toBe(0);expect((await attendanceData(w)).statements[0].reported_minutes).toBe(480);
 const other=await person('worker');expect((await attendanceData(other)).statements).toHaveLength(0);
},60000);
it('approves unchanged without reason, keeps payment zero and freezes effective-dated historical rates',async()=>{
 const w=await person('worker'),r=await fixture(w);const a=r.agreement_snapshot;
 await act(c,'set_worker_wage_agreement',{...policy(w.id,1),ratePaise:12000,effectiveDate:new Date(Date.parse(attendanceDay(c)+'T12:00:00Z')+86400000).toISOString().slice(0,10)});
 await act(c,'verify_attendance',{attendanceId:r.id,expectedVersion:r.version,decision:'approve'});const s=(await attendanceData(w)).statements[0];expect(s.agreement_snapshot.rate_paise).toBe(10000);expect(Number(s.allocation.earned_paise)).toBe(80000);expect(s.allocation.state).toBe('approved');expect(Number(s.allocation.paid_recorded_paise)).toBe(0);
 const saved=await transaction(w,async db=>(await db.query('SELECT * FROM vb.wages WHERE attendance_id=$1',[r.id])).rows);expect(saved).toHaveLength(1);expect(saved[0].rate_paise).toBe(a.rate_paise);expect((await attendanceData(w)).agreements).toHaveLength(2);
 await expect(act(c,'set_worker_wage_agreement',{...policy(w.id,2),effectiveDate:'2020-01-01'})).rejects.toMatchObject({code:'RETROACTIVE_RATE_FORBIDDEN'});
 await expect(act(c,'set_worker_wage_agreement',policy(w.id,1))).rejects.toMatchObject({code:'AGREEMENT_CHANGED'});
},60000);
it('handles native four-language attendance commands and natural adjustment without live inference',async()=>{
 for(const [locale,start,pause,resume,finish] of [['en','Start work','Take a break','Resume work','Finish work'],['hi','काम शुरू करें','विराम लें','फिर काम शुरू करें','आज का काम समाप्त करें'],['bn','কাজ শুরু করুন','বিরতি নিন','আবার কাজ শুরু করুন','আজকের কাজ শেষ করুন'],['ta','வேலையைத் தொடங்குங்கள்','இடைவேளை எடுங்கள்','மீண்டும் வேலையைத் தொடங்குங்கள்','இன்றைய வேலையை முடிக்கவும்']] as const){const w=await person('worker','Native fixture '+locale,locale),memory={};expect((await attendanceVoice(w,start,memory))?.actionType).toBe('clock_in_attendance');if(locale==='en')await act(c,'set_worker_wage_agreement',policy(w.id));let r=(await act(w,'clock_in_attendance',{})).body.record;if(locale==='en')expect(r.agreement_snapshot.rate_paise).toBe(10000);expect((await attendanceVoice(w,pause,memory))?.actionType).toBe('pause_attendance');r=(await act(w,'pause_attendance',{attendanceId:r.id,expectedVersion:r.version})).body.record;expect((await attendanceVoice(w,resume,memory))?.actionType).toBe('resume_attendance');r=(await act(w,'resume_attendance',{attendanceId:r.id,expectedVersion:r.version})).body.record;expect((await attendanceVoice(w,finish,memory))?.actionType).toBe('clock_out_attendance');r=(await act(w,'clock_out_attendance',{attendanceId:r.id,expectedVersion:r.version})).body.record;expect(r.session_state).toBe('submitted_for_verification');}
 const w=await person('worker','Bijoy Voice Fixture'),r=await fixture(w),memory={};const result=await attendanceVoice(c,"Bijoy Voice Fixture was away for two hours and forgot to pause his attendance. Deduct the corresponding amount.",memory);expect(result?.actionType).toBe('verify_attendance');expect(result?.slots.verifiedMinutes).toBe(360);expect(result?.slots.reason).toContain('forgot');
 const noReason=await attendanceVoice(c,'Deduct thirty minutes from Bijoy Voice Fixture',{});expect(noReason?.text).toContain('reason');
},180000);
it('canonical voice orchestration binds attendance, leave and review previews to actual database confirmations (injected plans; not linguistic acceptance)',async()=>{
 const prepare=(p:Principal,text:string,plan:unknown,extra:Record<string,any>={})=>voiceTurn(p,{text,locale:p.locale,...extra},randomUUID(),'pwa',{interpreter:async()=>validateCanonicalPlan(plan)});
 const action=(type:string,payload:Record<string,unknown>={})=>({primaryIntent:'domain_action',mode:'write',action:{type,payload}});
 const w=await person('worker','Voice turn fixture'),reply=await prepare(w,'Start work',action('clock_in_attendance'));expect(reply.pendingAction?.action_type).toBe('clock_in_attendance');expect(reply.actionStatus).not.toBe('committed');
 const yes=await voiceTurn(w,{text:'yes',locale:'en',sessionId:reply.sessionId,reviewedAction:{id:reply.pendingAction.id,version:reply.pendingAction.version,payloadHash:reply.pendingAction.payload_hash}},randomUUID());expect(yes.actionStatus).toBe('committed');expect((await attendanceData(w)).statements[0].session_state).toBe('working');
 let sessionId=reply.sessionId;
 for(const [text,type] of [['Take a break','pause_attendance'],['Resume work','resume_attendance'],['Finish work','clock_out_attendance']]){
  const preview=await prepare(w,text,action(type),{sessionId});expect(preview.pendingAction).toBeTruthy();const draft=preview.pendingAction;
  const result=await voiceTurn(w,{text:'yes',locale:'en',sessionId,reviewedAction:{id:draft.id,version:draft.version,payloadHash:draft.payload_hash}},randomUUID());expect(result.actionStatus).toBe('committed');
  if(type==='resume_attendance'){
   const tomorrow=addCalendarDays(attendanceDay(w),1);
   const leave=await prepare(w,'Apply for one day of leave tomorrow at this site because of a family appointment.',{primaryIntent:'leave_apply',mode:'write',temporal:{kind:'range',from:tomorrow,to:tomorrow},entities:{leaveReason:'family appointment',leaveDays:1}},{sessionId});
   expect(leave.pendingAction.action_type).toBe('apply_leave');const d=leave.pendingAction;
   const saved=await voiceTurn(w,{text:'yes',locale:'en',sessionId,reviewedAction:{id:d.id,version:d.version,payloadHash:d.payload_hash}},randomUUID());expect(saved.actionStatus).toBe('committed');
   const question=await prepare(w,'What are my tasks today?',{primaryIntent:'task_query',mode:'read',temporal:{kind:'today'}},{sessionId});expect(question.records).toEqual([]);expect(question.pendingAction).toBeNull();
  }
 }
 const submitted=(await attendanceData(w)).statements[0];expect(submitted.session_state).toBe('submitted_for_verification');
 const review=await prepare(c,'Approve the recorded attendance without changes.',action('verify_attendance',{decision:'approve'}),{focus:{attendanceId:submitted.id}});expect(review.pendingAction.action_type).toBe('verify_attendance');const d=review.pendingAction;
 await voiceTurn(c,{text:'yes',locale:'en',sessionId:review.sessionId,reviewedAction:{id:d.id,version:d.version,payloadHash:d.payload_hash}},randomUUID());expect((await attendanceData(w)).statements[0].session_state).toBe('verified');
},180000);

it('keeps recorded break subtraction single and rejects stale approval after a record changes',async()=>{
 const w=await person('worker','Recorded break fixture'),r=await fixture(w,450,false,30);
 await admin.query("INSERT INTO vb.attendance_events(organization_id,site_id,worker_user_id,attendance_id,actor_id,kind,occurred_at,snapshot) VALUES($1,$2,$3,$4,$3,'pause','2026-12-06T04:30:00Z',$5),($1,$2,$3,$4,$3,'resume','2026-12-06T05:00:00Z',$5)",[org,site,w.id,r.id,JSON.stringify({isolatedTimeControlledFixture:true})]);
 const before=(await attendanceData(w)).statements[0];expect(before.recorded_minutes).toBe(450);expect(before.break_minutes).toBe(30);expect(Number(before.proposed_paise)).toBe(75000);
 const old=await draftAction(c,'verify_attendance',{attendanceId:r.id,expectedVersion:r.version,decision:'approve'},randomUUID());
 await act(c,'verify_attendance',{attendanceId:r.id,expectedVersion:r.version,decision:'needs_correction',reason:'Please clarify the unrecorded break.'});
 await expect(confirmAction(c,old.id,old.version,old.payload_hash,randomUUID(),randomUUID())).rejects.toMatchObject({code:'VERSION_CONFLICT'});
 const current=(await attendanceData(w)).statements[0];await act(c,'verify_attendance',{attendanceId:r.id,expectedVersion:current.version,decision:'approve'});const after=(await attendanceData(w)).statements[0];expect(after.verified_minutes).toBe(450);expect(Number(after.allocation.earned_paise)).toBe(75000);
},60000);
it('asks only for missing agreement policy then explicitly saves the requested effective-dated rate',async()=>{
 const w=await person('worker','Rate Fixture'),memory={};
 const other=await person('worker','Unpaid Other');
 expect((await attendanceVoice(c,"Set Rate Fixture's hourly wage to 100 rupees.",memory))?.text).toContain('hours');
 expect((await attendanceVoice(c,'8 hours',memory))?.text).toContain('multiplier');
 expect((await attendanceVoice(c,'1.5x',memory))?.text).toContain('paid');
 const result=await attendanceVoice(c,'unpaid breaks',memory);expect(result?.actionType).toBe('set_worker_wage_agreement');expect(result?.slots.workerUserId).toBe(w.id);expect(result?.slots.ratePaise).toBe(10000);await act(c,'set_worker_wage_agreement',result!.slots);expect((await attendanceData(w)).agreements[0].rate_paise).toBe(10000);expect((await attendanceData(other)).agreements).toEqual([]);
 const redacted=await attendanceData({...w,authTime:0});expect(redacted.wageRecentAuthRequired).toBe(true);expect(redacted.agreements).toHaveLength(0);
},60000);

it('final closure: exact adjustment utterance previews INR200 and cross-account SSE invalidates agreement and wage statements',async()=>{
 const w=await person('worker','Bijoy closure','bn'),row=await fixture(w),workerEvents:string[]=[],contractorEvents:string[]=[];
 const response=(events:string[])=>{const r:any=new EventEmitter();r.destroyed=false;r.status=()=>r;r.set=()=>r;r.flushHeaders=()=>{};r.write=(text:string)=>events.push(text);r.end=()=>r.emit('close');return r;};
 const wr=response(workerEvents),cr=response(contractorEvents);
 try{await streamWorkspace({principal:w,query:{}} as any,wr);await streamWorkspace({principal:c,query:{}} as any,cr);
 const beforeW=workerEvents.length,beforeC=contractorEvents.length;
 await act(c,'set_worker_wage_agreement',{...policy(w.id,1),ratePaise:12000,effectiveDate:new Date(Date.parse(attendanceDay(c)+'T12:00:00Z')+86400000).toISOString().slice(0,10)});
 await expect.poll(()=>workerEvents.slice(beforeW).some(e=>e.startsWith('event: invalidate')),{timeout:15000}).toBe(true);await expect.poll(()=>contractorEvents.slice(beforeC).some(e=>e.startsWith('event: invalidate')),{timeout:15000}).toBe(true);
 const spoken="Bijoy closure was away for two hours and forgot to pause his attendance. Adjust his payable working time accordingly.";const proposed=await attendanceVoice(c,spoken,{});expect(proposed?.actionType).toBe('verify_attendance');expect(proposed?.slots.verifiedMinutes).toBe(360);expect(proposed?.records?.[0]).toMatchObject({kind:'attendance_adjustment_preview',proposed_adjustment_paise:20000,proposed_final_paise:60000});
 const beforeReview=workerEvents.length;await act(c,'verify_attendance',proposed!.slots);await expect.poll(()=>workerEvents.slice(beforeReview).some(e=>e.startsWith('event: invalidate')),{timeout:15000}).toBe(true);
 const saved=(await attendanceData(w)).statements.find((r:any)=>r.id===row.id);expect(saved.verified_minutes).toBe(360);expect(Number(saved.allocation.earned_paise)).toBe(60000);expect(Number(saved.allocation.paid_recorded_paise)).toBe(0);expect(saved.adjustments[0].original_text).toContain(spoken);expect(saved.agreement_snapshot.rate_paise).toBe(10000);
 }finally{wr.emit('close');cr.emit('close');}
},90000);

it('final closure: fresh reminder inserts private notification and second enqueue is idempotent under existing RLS',async()=>{
 const w=await person('worker','Fresh reminder fixture'),start=new Date(Date.now()+8*86400000),end=new Date(+start+3600000);
 await act(c,'create_shift',{workerUserId:w.id,startsAt:start.toISOString(),endsAt:end.toISOString(),label:'Isolated reminder shift'});
 const task=(await act(c,'create_task',{workerUserId:w.id,title:'Isolated fresh reminder',instructions:'Test only',location:'Isolated room',scheduledStart:start.toISOString(),scheduledEnd:end.toISOString(),clearanceRequired:false})).body.record;
 await transaction(c,db=>db.query("UPDATE vb.task_assignments SET created_at=now()-interval '3 hours' WHERE task_id=$1",[task.id]));
 vi.stubEnv('P1_AUTOMATION_ORGANIZATION_ID',org);try{const first=await reminderTick('assignments'),second=await reminderTick('assignments');expect(first.queued).toBeGreaterThan(0);expect(second.queued).toBe(0);const rows=await transaction(w,db=>db.query("SELECT id FROM vb.notifications WHERE record_ref=$1 AND user_id=$2 AND event_type='assignment.pending_reminder'",[task.id,w.id]));expect(rows.rowCount).toBe(1);}finally{vi.unstubAllEnvs();}
},60000);
