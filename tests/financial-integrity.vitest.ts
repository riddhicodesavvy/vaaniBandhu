import { beforeAll, beforeEach, afterAll, it, expect } from 'vitest';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { ssl } from '../server/config.ts';
import { closePool, type Principal } from '../server/db.ts';
import { draftAction, confirmAction } from '../server/domain.ts';
import { attendanceData, attendanceDay } from '../server/attendance-wages.ts';
import { attendanceAmount, recordedDuration } from '../server/attendance-calculation.ts';
import { listAllocations } from '../server/leave-wages.ts';
import {executeCanonicalPlan} from '../server/canonical-orchestrator.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';

const org = randomUUID(), site = randomUUID(), site2 = randomUUID();
let admin: pg.Client, c: Principal;
let subminuteWorker:Principal;

async function person(role: 'contractor' | 'worker', name = 'Financial Fixture', locale: Principal['locale'] = 'en') {
  const id = randomUUID(), uid = 'isolated-fin-' + id;
  await admin.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3)', [id, uid, locale]);
  await admin.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,$3,'active')", [org, id, role]);
  for (const s of [site, site2]) {
    await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,$4,'active')", [org, s, id, role]);
    if (role === 'worker') {
      await admin.query('INSERT INTO vb.worker_profiles(organization_id,site_id,user_id,worker_code,display_name,trade,locale) VALUES($1,$2,$3,$4,$5,$6,$7)', [org, s, id, id.slice(0, 8) + '-' + s.slice(0, 4), name, 'Mason', locale]);
    } else {
      await admin.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4)', [org, s, id, name]);
    }
  }
  return {
    id, firebaseUid: uid, organizationId: org, siteId: site, facilityId: null, role, locale,
    authTime: Date.now() / 1000, displayName: name, timezone: 'Asia/Kolkata', name
  } satisfies Principal;
}

async function act(p: Principal, type: any, payload: any, key = randomUUID()) {
  const d = await draftAction(p, type, payload, randomUUID());
  return { draft: d, ...await confirmAction(p, d.id, d.version, d.payload_hash, key, randomUUID()) };
}

// Hold the same advisory lock used by the attendance domain until both actual
// runtime connections are waiting. This proves overlapping transactions rather
// than merely scheduling two promises that happen to execute serially.
async function attendanceRace(workerId:string,commands:(()=>Promise<unknown>)[]){
  await admin.query('BEGIN');
  await admin.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['attendance:'+workerId]);
  const pending=Promise.allSettled(commands.map(run=>run()));
  try{
    await expect.poll(async()=>Number((await admin.query(`SELECT count(*) n FROM pg_locks waiting WHERE NOT waiting.granted AND waiting.locktype='advisory' AND (waiting.database,waiting.classid,waiting.objid,waiting.objsubid) IN (SELECT database,classid,objid,objsubid FROM pg_locks WHERE pid=pg_backend_pid() AND locktype='advisory' AND granted)`)).rows[0].n),{timeout:3000}).toBe(commands.length);
  }finally{
    await admin.query('COMMIT');
    // Always collect both outcomes even if the overlap assertion failed.
    await pending;
  }
  return pending;
}

beforeAll(async () => {
  for (const k of ['GROQ_ASSISTANT_ENABLED', 'GROQ_TRANSLATION_ENABLED', 'GROQ_TRANSCRIPTION_ENABLED', 'SARVAM_SYNTHESIS_ENABLED', 'TTS_LIVE_CALLS_ENABLED', 'BAZAARLINK_FALLBACK_ENABLED', 'TELEGRAM_OUTBOUND_ENABLED']) {
    process.env[k] = 'false';
  }
  admin = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl });
  await admin.connect();
  await admin.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2)', [org, 'ISOLATED financial integrity ' + org]);
  for (const s of [site, site2]) {
    await admin.query('INSERT INTO vb.sites(id,organization_id,name) VALUES($1,$2,$3)', [s, org, 'ISOLATED financial site']);
  }
  c = await person('contractor', 'Financial Supervisor');
});

afterAll(async () => {
  await closePool();
  await admin?.end();
});

it('computes exact integer paise for 8h, 5h40m, 1m, overtime, and break deductions', () => {
  const hourly = { rate_paise: 10000, basis: 'hourly', standard_day_minutes: 480, overtime_multiplier_bps: 15000 };
  expect(attendanceAmount(hourly, 480)?.earnedPaise).toBe(80000);
  expect(attendanceAmount(hourly, 340)?.earnedPaise).toBe(56667);
  expect(attendanceAmount(hourly, 1)?.earnedPaise).toBe(167);
  expect(attendanceAmount(hourly, 0)?.earnedPaise).toBe(0);

  const bijoyPolicy = { rate_paise: 10625, basis: 'hourly', standard_day_minutes: 480, overtime_multiplier_bps: 15000 };
  expect(attendanceAmount(bijoyPolicy, 540)?.earnedPaise).toBe(100938);

  const dur = recordedDuration('2026-12-06T03:00:00Z', '2026-12-06T09:00:00Z', [
    { kind: 'pause', occurred_at: '2026-12-06T05:00:00Z' },
    { kind: 'resume', occurred_at: '2026-12-06T05:20:00Z' }
  ], false);
  expect(dur).toEqual({ elapsedMinutes: 360, breakMinutes: 20, workingMinutes: 340 });
  expect(recordedDuration('2026-12-06T03:00:00Z', '2026-12-06T09:00:00Z', [
    { kind: 'pause', occurred_at: '2026-12-06T05:00:00Z' },
    { kind: 'resume', occurred_at: '2026-12-06T05:20:00Z' }
  ], true).workingMinutes).toBe(360);
});

beforeEach(async context=>{
 if(!context.task.name.startsWith('marks sub-minute'))return;
 const started=performance.now();subminuteWorker=await person('worker','Sub-minute Worker');
  await act(c, 'set_worker_wage_agreement', {
    workerUserId: subminuteWorker.id, expectedVersion: 0, basis: 'hourly', ratePaise: 10625,
    standardDayMinutes: 480, overtimeMultiplierBps: 15000, paidBreaks: false,
    effectiveDate: attendanceDay(c), originalText: 'INR 106.25/hr'
  });
 fs.mkdirSync('artifacts/remediation-20261210',{recursive:true});fs.appendFileSync('artifacts/remediation-20261210/financial-fixture-timing.jsonl',JSON.stringify({at:new Date().toISOString(),stage:'sub-minute worker and agreement setup',ms:performance.now()-started})+'\n');
});
it('marks sub-minute clock-out with an active agreement as needs_review instead of a pending INR 0 allocation', async () => {
  const w=subminuteWorker;
  const clockedIn = (await act(w, 'clock_in_attendance', {})).body.record;
  await act(w, 'clock_out_attendance', { attendanceId: clockedIn.id, expectedVersion: clockedIn.version });

  const data = await attendanceData(w);
  expect(data.statements[0].reported_minutes).toBe(0);
  expect(data.statements[0].proposed_paise).toBeNull();
  expect(data.statements[0].allocation.state).toBe('needs_review');
  expect(data.statements[0].allocation.earned_paise).toBeNull();
  expect(data.statements[0].allocation.evidence.reason).toContain('Sub-minute');

  // Approving a 0-minute session must not insert a ₹0.00 row into vb.wages
  const sub = data.statements[0];
  await act(c, 'verify_attendance', { attendanceId: sub.id, expectedVersion: sub.version, decision: 'approve' });
  const wageRows = (await admin.query('SELECT * FROM vb.wages WHERE attendance_id=$1', [sub.id])).rows;
  expect(wageRows).toHaveLength(0);
});

it('verifies time without an agreement while retaining unknown wages for financial review',async()=>{
 const w=await person('worker','No agreement worker');
 const started=(await act(w,'clock_in_attendance',{})).body.record;
 expect(started.agreement_snapshot).toBeNull();
 await act(w,'clock_out_attendance',{attendanceId:started.id,expectedVersion:started.version});
 const submitted=(await attendanceData(w)).statements.find((row:any)=>row.id===started.id);
 const approved=(await act(c,'verify_attendance',{attendanceId:started.id,expectedVersion:submitted.version,decision:'approve'})).body;
 expect(approved.record.verification).toBe('supervisor_verified');
 expect(approved.wageAllocation.state).toBe('needs_review');
 expect(approved.wageAllocation.earned_paise).toBeNull();
 expect(approved.wageAllocation.wage_id).toBeNull();
 expect((await admin.query('SELECT id FROM vb.wages WHERE attendance_id=$1',[started.id])).rows).toHaveLength(0);
 const statement=(await attendanceData(w)).statements.find((row:any)=>row.id===started.id);
 expect(statement.proposed_paise).toBeNull();
 expect(statement.allocation.state).toBe('needs_review');
 expect(statement.allocation.earned_paise).toBeNull();
});

it('never bleeds historical vb.wages payments onto pending or unrelated wage allocations', async () => {
  const w = await person('worker', 'Payment Isolation Worker');
  const histWageId = randomUUID();
  await admin.query(
    `INSERT INTO vb.wages(id,organization_id,site_id,worker_user_id,period,rate_paise,regular_minutes,overtime_minutes,overtime_multiplier_bps,paid_recorded_paise,policy_label,basis,standard_day_minutes)
     VALUES($1,$2,$3,$4,'2026-12-03',10625,480,60,15000,85000,'Historical Dec 3','hourly',480)`,
    [histWageId, org, site, w.id]
  );

  const pendingAllocId = randomUUID();
  await admin.query(
    `INSERT INTO vb.wage_allocations(id,organization_id,site_id,worker_user_id,period,wage_id,state,evidence,earned_paise,paid_recorded_paise)
     VALUES($1,$2,$3,$4,'2026-12-06',$5,'pending','{"reason":"Legacy fixture"}',177,0)`,
    [pendingAllocId, org, site, w.id, histWageId]
  );

  const rows = await listAllocations(c);
  const pendingRow = rows.find((r: any) => r.id === pendingAllocId);
  expect(pendingRow).toBeTruthy();
  expect(Number(pendingRow.paid_recorded_paise)).toBe(0);
});

it('a complete all-sites task request creates no pending draft before choosing its site',async()=>{
 const w=await person('worker','Site-selection worker'),start=new Date(Date.now()+80*86400000),end=new Date(+start+3600000);
 await act(c,'create_shift',{workerUserId:w.id,startsAt:start.toISOString(),endsAt:end.toISOString(),label:'Explicit site-selection fixture shift'});
 const count=async()=>Number((await admin.query("SELECT count(*)::int n FROM vb.pending_actions WHERE actor_id=$1 AND action_type='create_task'",[c.id])).rows[0].n);
 const before=await count(),memory:any={};
 const plan=validateCanonicalPlan({primaryIntent:'task_create',mode:'write',action:{type:'create_task',payload:{workerUserId:w.id,title:'Inspect railing',instructions:'Inspect the landing railing',location:'Landing',scheduledStart:start.toISOString(),scheduledEnd:end.toISOString(),clearanceRequired:false}}});
 const result=await executeCanonicalPlan(c,plan,memory,true,randomUUID());
 expect(result.authOutcome).toBe('needs_clarification');expect(result.replyText).toContain('site');expect(result.pendingAction).toBeUndefined();expect(await count()).toBe(before);expect(memory.proposal.slots.instructions).toBe('Inspect the landing railing');expect(memory.proposal.siteId).toBeUndefined();
});

it('prevents duplicate verification/wage insertion, blocks cross-site overlap, and handles rejection cleanly', async () => {
  const w = await person('worker', 'Concurrency Worker');
  const a = (await act(c, 'set_worker_wage_agreement', {
    workerUserId: w.id, expectedVersion: 0, basis: 'hourly', ratePaise: 10000,
    standardDayMinutes: 480, overtimeMultiplierBps: 15000, paidBreaks: false,
    effectiveDate: attendanceDay(c), originalText: 'INR 100/hr'
  })).body.record;

  const active = (await act(w, 'clock_in_attendance', {})).body.record;
  await expect(act({ ...w, siteId: site2 }, 'clock_in_attendance', {})).rejects.toThrow();
  await act(w, 'clock_out_attendance', { attendanceId: active.id, expectedVersion: active.version });

  const attId = randomUUID();
  const row = (await admin.query(
    `INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,break_minutes,session_state,clock_in_at,clock_out_at,agreement_id,agreement_snapshot,original_calculated_paise)
     VALUES($1,$2,$3,$4,$5,'present',480,0,'submitted_for_verification','2026-12-05T02:30:00Z','2026-12-05T10:30:00Z',$6,$7,80000) RETURNING *`,
    [attId, org, site, w.id, '2026-12-05', a.id, JSON.stringify(a)]
  )).rows[0];
  await admin.query(
    `INSERT INTO vb.wage_allocations(organization_id,site_id,worker_user_id,period,state,evidence,attendance_id,earned_paise,original_earned_paise,paid_recorded_paise)
     VALUES($1,$2,$3,'2026-12-05','pending','{}',$4,80000,80000,0)`,
    [org, site, w.id, attId]
  );

  const d1 = await draftAction(c, 'verify_attendance', { attendanceId: row.id, expectedVersion: row.version, decision: 'approve' }, randomUUID());
  const d2 = await draftAction(c, 'verify_attendance', { attendanceId: row.id, expectedVersion: row.version, decision: 'approve' }, randomUUID());
  const outcomes=await attendanceRace(w.id,[d1,d2].map(d=>()=>confirmAction(c,d.id,d.version,d.payload_hash,randomUUID(),randomUUID())));
  expect(outcomes.filter(result=>result.status==='fulfilled')).toHaveLength(1);
  const rejected=outcomes.filter(result=>result.status==='rejected');expect(rejected).toHaveLength(1);
  expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({code:'VERSION_CONFLICT'});

  const wages = (await admin.query('SELECT * FROM vb.wages WHERE attendance_id=$1', [attId])).rows;
  expect(wages).toHaveLength(1);

  // Rejection test
  const rejId = randomUUID();
  const rejRow = (await admin.query(
    `INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,break_minutes,session_state,clock_in_at,clock_out_at,agreement_id,agreement_snapshot,original_calculated_paise)
     VALUES($1,$2,$3,$4,$5,'present',120,0,'submitted_for_verification','2026-12-04T02:30:00Z','2026-12-04T04:30:00Z',$6,$7,20000) RETURNING *`,
    [rejId, org, site, w.id, '2026-12-04', a.id, JSON.stringify(a)]
  )).rows[0];
  await admin.query(
    `INSERT INTO vb.wage_allocations(organization_id,site_id,worker_user_id,period,state,evidence,attendance_id,earned_paise,original_earned_paise,paid_recorded_paise)
     VALUES($1,$2,$3,'2026-12-04','pending','{}',$4,20000,20000,0)`,
    [org, site, w.id, rejId]
  );
  await act(c, 'verify_attendance', { attendanceId: rejRow.id, expectedVersion: rejRow.version, decision: 'reject', reason: 'Duplicate manual test entry.' });
  await expect(act(c, 'verify_attendance', { attendanceId: rejRow.id, expectedVersion: rejRow.version + 1, decision: 'approve' })).rejects.toMatchObject({ code: 'ATTENDANCE_NOT_REVIEWABLE' });
  const rejAlloc = (await admin.query('SELECT state FROM vb.wage_allocations WHERE attendance_id=$1', [rejId])).rows[0];
  expect(rejAlloc.state).toBe('rejected');
}, 60000);

it('concurrent clock-ins at different authorized sites leave exactly one active attendance and one start event',async()=>{
  const w=await person('worker','Cross-site clock-in race');
  const scopes=[w,{...w,siteId:site2}];
  const drafts=await Promise.all(scopes.map(p=>draftAction(p,'clock_in_attendance',{},randomUUID())));
  const outcomes=await attendanceRace(w.id,scopes.map((p,i)=>()=>confirmAction(p,drafts[i].id,drafts[i].version,drafts[i].payload_hash,randomUUID(),randomUUID())));
  expect(outcomes.filter(result=>result.status==='fulfilled')).toHaveLength(1);
  const rejected=outcomes.filter(result=>result.status==='rejected');expect(rejected).toHaveLength(1);
  expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({code:'ATTENDANCE_ALREADY_ACTIVE'});
  const records=(await admin.query('SELECT id,site_id FROM vb.attendance WHERE worker_user_id=$1',[w.id])).rows;expect(records).toHaveLength(1);
  expect(scopes.map(p=>p.siteId)).toContain(records[0].site_id);
  expect((await admin.query("SELECT count(*)::int n FROM vb.attendance_events WHERE worker_user_id=$1 AND kind='start'",[w.id])).rows[0].n).toBe(1);
});
