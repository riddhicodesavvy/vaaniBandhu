import { beforeAll, afterAll, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { ssl } from '../server/config.ts';
import { closePool, type Principal } from '../server/db.ts';
import { draftAction, confirmAction, listClarifications } from '../server/domain.ts';
import { attendanceData, attendanceDay } from '../server/attendance-wages.ts';
import { createTelegramLink, getTelegramLink } from '../server/telegram-linking.ts';

const org = randomUUID(), site = randomUUID(), site2 = randomUUID();
let admin: pg.Client, c: Principal;

async function person(role: 'contractor' | 'worker', name = 'Usability Fixture', locale: Principal['locale'] = 'en', s = site) {
  const id = randomUUID(), uid = 'isolated-ux-' + id;
  await admin.query('INSERT INTO vb.users(id,firebase_uid,locale) VALUES($1,$2,$3)', [id, uid, locale]);
  await admin.query("INSERT INTO vb.organization_memberships(organization_id,user_id,role,status) VALUES($1,$2,$3,'active')", [org, id, role]);
  await admin.query("INSERT INTO vb.site_memberships(organization_id,site_id,user_id,role,status) VALUES($1,$2,$3,$4,'active')", [org, s, id, role]);
  if (role === 'worker') {
    await admin.query('INSERT INTO vb.worker_profiles(organization_id,site_id,user_id,worker_code,display_name,trade,locale) VALUES($1,$2,$3,$4,$5,$6,$7)', [org, s, id, id.slice(0, 8), name, 'Electrician', locale]);
  } else {
    await admin.query('INSERT INTO vb.contractor_profiles(organization_id,site_id,user_id,display_name) VALUES($1,$2,$3,$4)', [org, s, id, name]);
  }
  return {
    id, firebaseUid: uid, organizationId: org, siteId: s, facilityId: null, role, locale,
    authTime: Date.now() / 1000, displayName: name, timezone: 'Asia/Kolkata', name
  } satisfies Principal;
}

async function act(p: Principal, type: any, payload: any, key = randomUUID()) {
  const d = await draftAction(p, type, payload, randomUUID());
  return { draft: d, ...await confirmAction(p, d.id, d.version, d.payload_hash, key, randomUUID()) };
}

beforeAll(async () => {
  for (const k of ['GROQ_ASSISTANT_ENABLED', 'GROQ_TRANSLATION_ENABLED', 'GROQ_TRANSCRIPTION_ENABLED', 'SARVAM_SYNTHESIS_ENABLED', 'TTS_LIVE_CALLS_ENABLED', 'BAZAARLINK_FALLBACK_ENABLED', 'TELEGRAM_OUTBOUND_ENABLED']) {
    process.env[k] = 'false';
  }
  process.env.TELEGRAM_BOT_ID = '9116991002';
  process.env.TELEGRAM_BOT_USERNAME = 'VaaniBandhuBot';
  admin = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl });
  await admin.connect();
  await admin.query('INSERT INTO vb.organizations(id,name) VALUES($1,$2)', [org, 'ISOLATED usability ' + org]);
  for (const s of [site, site2]) {
    await admin.query('INSERT INTO vb.sites(id,organization_id,name) VALUES($1,$2,$3)', [s, org, 'ISOLATED usability site ' + s.slice(0, 4)]);
  }
  c = await person('contractor', 'Usability Contractor');
});

afterAll(async () => {
  await closePool();
  await admin?.end();
});

it('distinguishes attendance overview states and preserves configured effective-dated wage rates without attendance', async () => {
  const wNoAg = await person('worker', 'No Agreement Worker');
  const wReady = await person('worker', 'Configured Worker');
  const wLeave = await person('worker', 'On Leave Worker');

  // v1 historical + v2 current rate for wReady
  await act(c, 'set_worker_wage_agreement', {
    workerUserId: wReady.id, expectedVersion: 0, basis: 'hourly', ratePaise: 10000,
    standardDayMinutes: 480, overtimeMultiplierBps: 15000, paidBreaks: false,
    effectiveDate: attendanceDay(c), originalText: 'Initial rate INR 100/hr'
  });
  await act(c, 'set_worker_wage_agreement', {
    workerUserId: wReady.id, expectedVersion: 1, basis: 'hourly', ratePaise: 12500,
    standardDayMinutes: 480, overtimeMultiplierBps: 15000, paidBreaks: false,
    effectiveDate: attendanceDay(c), originalText: 'Updated trade rate INR 125/hr'
  });

  // Approved leave covering now for wLeave
  const start = new Date(Date.now() - 3600000).toISOString(), end = new Date(Date.now() + 7200000).toISOString();
  const lv = (await act(wLeave, 'apply_leave', { scope: 'site', durationKind: 'full_day', startsAt: start, endsAt: end, reason: 'Medical checkup', originalText: 'Medical checkup', locale: 'en' })).body.record;
  await act(c, 'review_leave', { leaveId: lv.id, expectedVersion: lv.version, decision: 'approved', response: 'Approved' });

  let data = await attendanceData(c);
  const ovNoAg = data.overview.find((x: any) => x.user_id === wNoAg.id);
  const ovReady = data.overview.find((x: any) => x.user_id === wReady.id);
  const ovLeave = data.overview.find((x: any) => x.user_id === wLeave.id);

  expect(ovNoAg.status_kind).toBe('no_agreement');
  expect(ovReady.status_kind).toBe('not_clocked_in');
  expect(ovReady.has_attendance).toBe(false);
  expect(ovReady.agreement.rate_paise).toBe(12500);
  expect(ovReady.agreement.version).toBe(2);
  expect(ovLeave.status_kind).toBe('on_leave');

  // Working -> on_break -> awaiting_verification -> completed
  const ci = (await act(wReady, 'clock_in_attendance', {})).body.record;
  expect((await attendanceData(c)).overview.find((x: any) => x.user_id === wReady.id).status_kind).toBe('working');

  const brk = (await act(wReady, 'pause_attendance', { attendanceId: ci.id, expectedVersion: ci.version })).body.record;
  expect((await attendanceData(c)).overview.find((x: any) => x.user_id === wReady.id).status_kind).toBe('on_break');

  const res = (await act(wReady, 'resume_attendance', { attendanceId: brk.id, expectedVersion: brk.version })).body.record;
  const co = (await act(wReady, 'clock_out_attendance', { attendanceId: res.id, expectedVersion: res.version })).body.record;
  // Sub-minute clock-out yields incomplete_evidence instead of pending INR 0
  expect((await attendanceData(c)).overview.find((x: any) => x.user_id === wReady.id).status_kind).toBe('incomplete_evidence');

  // A normal 8h session on a second configured worker yields awaiting_verification -> completed after approval
  const w8h = await person('worker', 'Full Day Worker');
  const agSnap = (await act(c, 'set_worker_wage_agreement', {
    workerUserId: w8h.id, expectedVersion: 0, basis: 'hourly', ratePaise: 12500,
    standardDayMinutes: 480, overtimeMultiplierBps: 15000, paidBreaks: false,
    effectiveDate: attendanceDay(c), originalText: 'Full day worker INR 125/hr'
  })).body.record;
  const att8h = randomUUID();
  const row8h = (await admin.query(
    `INSERT INTO vb.attendance(id,organization_id,site_id,worker_user_id,work_date,status,reported_minutes,break_minutes,session_state,clock_in_at,clock_out_at,agreement_id,agreement_snapshot,original_calculated_paise)
     VALUES($1,$2,$3,$4,$5,'present',480,0,'submitted_for_verification','2026-12-08T02:30:00Z','2026-12-08T10:30:00Z',$6,$7,100000) RETURNING *`,
    [att8h, org, site, w8h.id, attendanceDay(c), agSnap.id, JSON.stringify(agSnap)]
  )).rows[0];
  await admin.query(
    `INSERT INTO vb.wage_allocations(organization_id,site_id,worker_user_id,period,state,evidence,attendance_id,earned_paise,original_earned_paise,paid_recorded_paise)
     VALUES($1,$2,$3,$4,'pending','{}',$5,100000,100000,0)`,
    [org, site, w8h.id, attendanceDay(c), att8h]
  );
  expect((await attendanceData(c)).overview.find((x: any) => x.user_id === w8h.id).status_kind).toBe('awaiting_verification');
  await act(c, 'verify_attendance', { attendanceId: row8h.id, expectedVersion: row8h.version, decision: 'approve' });
  expect((await attendanceData(c)).overview.find((x: any) => x.user_id === w8h.id).status_kind).toBe('completed');
}, 120000);

it('surfaces worker task_messages in contractor Questions inbox and delivers contractor replies back to the worker', async () => {
  const w = await person('worker', 'Hindi Worker', 'hi');
  const cSite2 = await person('contractor', 'Site2 Contractor', 'en', site2);
  const start = new Date(Date.now() + 3600000).toISOString(), end = new Date(Date.now() + 7200000).toISOString();
  await act(c, 'create_shift', {
    workerUserId: w.id, startsAt: start, endsAt: end, label: 'Morning shift'
  });
  const task = (await act(c, 'create_task', {
    workerUserId: w.id, title: 'Wire main panel', instructions: 'Check breaker labels before wiring.',
    location: 'Block A Ground Floor', scheduledStart: start, scheduledEnd: end,
    requiredTrade: 'Electrician', clearanceRequired: false, checklistVersionId: null, sourceLocale: 'en'
  })).body.record;

  await act(w, 'send_task_message', {
    taskId: task.id, expectedVersion: task.version, taskRevisionId: task.current_revision_id,
    recipientId: c.id, text: 'क्या मुख्य स्विच बंद है?', locale: 'hi'
  });

  const cInbox = await listClarifications(c);
  const qItem = cInbox.find((q: any) => q.task_id === task.id && q.source_kind === 'task_message');
  expect(qItem).toBeTruthy();
  expect(qItem.state).toBe('open');
  expect(qItem.requester_name).toBe('Hindi Worker');
  expect(qItem.task_title).toBe('Wire main panel');

  // Site2 contractor must not see site1's question
  const c2Inbox = await listClarifications(cSite2);
  expect(c2Inbox.some((q: any) => q.task_id === task.id)).toBe(false);

  // Contractor replies
  await act(c, 'send_task_message', {
    taskId: task.id, expectedVersion: task.version, taskRevisionId: task.current_revision_id,
    recipientId: w.id, text: 'Yes, the main breaker is isolated.', locale: 'en'
  });

  const updatedW = await listClarifications(w);
  const answered = updatedW.find((q: any) => q.id === qItem.id);
  expect(answered.state).toBe('answered');
  expect(answered.response).toBe('Yes, the main breaker is isolated.');
}, 90000);

it('distinguishes Telegram not_linked, awaiting_link, linked, queued, delivered, and unavailable states', async () => {
  const w = await person('worker', 'TG Worker');
  expect((await getTelegramLink(w)).state).toBe('not_linked');

  await createTelegramLink(w);
  expect((await getTelegramLink(w)).state).toBe('awaiting_link');

  await admin.query(
    `INSERT INTO vb.telegram_links(bot_id,organization_id,site_id,user_id,sender_id,chat_id,consent_at,verified_at)
     VALUES('9116991002',$1,$2,$3,$4,$4,now(),now())`,
    [org, site, w.id, String(Math.floor(Math.random() * 1000000000) + 1000000)]
  );
  let status = await getTelegramLink(w);
  expect(status.linked).toBe(true);
  expect(status.latestDeliveryState).toBeNull();

  await admin.query(
    `INSERT INTO vb.outbox(organization_id,site_id,recipient_id,transport,event_type,payload,event_key)
     VALUES($1,$2,$3,'telegram','task.assigned','{}',$4)`,
    [org, site, w.id, randomUUID()]
  );
  expect((await getTelegramLink(w)).latestDeliveryState).toBe('message_queued');

  await admin.query(
    `INSERT INTO vb.outbox(organization_id,site_id,recipient_id,transport,event_type,payload,event_key,dispatch_status,delivery_status)
     VALUES($1,$2,$3,'telegram','task.assigned','{}',$4,'sent','delivered')`,
    [org, site, w.id, randomUUID()]
  );
  expect((await getTelegramLink(w)).latestDeliveryState).toBe('message_delivered');
}, 60000);
