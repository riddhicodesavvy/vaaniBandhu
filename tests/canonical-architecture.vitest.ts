import crypto from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env, ssl } from '../server/config.ts';
import { closePool } from '../server/db.ts';
import { voiceTurn } from '../server/voice.ts';
import { validateCanonicalPlan } from '../server/canonical-plan.ts';
import { applyCorrections, resolvePluralWorkers } from '../server/correction-reducer.ts';
import { attendanceAmount } from '../server/attendance-calculation.ts';
import type { CanonicalInterpreter } from '../server/canonical-orchestrator.ts';

describe('Phase 1-4: CanonicalOperationPlan, Corrections, Plural Resolution & Typed Domain Services', () => {
  it('property: applyCorrections updates only corrected fields and last correction wins', () => {
    const base = { material: 'cement', quantity: 25, unit: 'bags', location: 'Madurai', deliveryWindow: 'morning' };
    const { slots, changedFields } = applyCorrections(base, [
      { field: 'quantity', previousValue: 25, newValue: 30, mode: 'replace', sequence: 1 },
      { field: 'quantity', previousValue: 30, newValue: 40, mode: 'replace', sequence: 2 },
      { field: 'location', previousValue: 'Madurai', newValue: 'Kanyakumari', mode: 'replace', sequence: 3 },
    ]);
    expect(slots.quantity).toBe(40);
    expect(slots.location).toBe('Kanyakumari');
    expect(slots.material).toBe('cement');
    expect(slots.deliveryWindow).toBe('morning');
    expect(changedFields.sort()).toEqual(['location', 'quantity']);
  });

  it('property: resolvePluralWorkers resolves all matching candidates ("two Rahuls") without dropping anyone', () => {
    const workers = [
      { user_id: 'u1', display_name: 'Rahul Kumar', trade: 'Electrician' },
      { user_id: 'u2', display_name: 'Rahul Sharma', trade: 'Painter' },
      { user_id: 'u3', display_name: 'Bijoy', trade: 'Mason' },
    ];
    const matches = resolvePluralWorkers('either of the two Rahuls', workers);
    expect(matches.map((m) => m.display_name).sort()).toEqual(['Rahul Kumar', 'Rahul Sharma']);
  });

  it('schema: validateCanonicalPlan rejects unknown fields and invalid intents', () => {
    expect(() => validateCanonicalPlan({ primaryIntent: 'hack_db', mode: 'read' })).toThrow();
    expect(() => validateCanonicalPlan({ primaryIntent: 'financial_query', mode: 'read', unknownField: 123 })).toThrow();
  });

  it('metamorphic: integer-paise math is deterministic across arbitrary counterfactual rates and hours', () => {
    for (const rate of [9500, 10625, 11250, 13750]) {
      const a = attendanceAmount({ rate_paise: rate, basis: 'hourly', standard_day_minutes: 480, overtime_multiplier_bps: 15000 }, 540)!;
      expect(a.regularMinutes).toBe(480);
      expect(a.overtimeMinutes).toBe(60);
      expect(a.earnedPaise).toBe(Math.round((rate * (480 * 10000 + 60 * 15000)) / (60 * 10000)));
    }
  });
});

describe('Offline Canonical Orchestrator against Isolated Counterfactual Postgres Org (IND-02..IND-10 invariants)', () => {
  const adminPool = new pg.Pool({ connectionString: env.DATABASE_URL, ssl, max: 2 });
  const orgId = crypto.randomUUID();
  const siteAId = crypto.randomUUID();
  const siteBId = crypto.randomUUID();
  const contractorId = crypto.randomUUID();
  const w1Id = crypto.randomUUID(); // Rahul Kumar (Electrician) - fully paid
  const w2Id = crypto.randomUUID(); // Rahul Sharma (Painter) - outstanding balance
  const w3Id = crypto.randomUUID(); // Kavya (Carpenter, TA) - overdue task, 0 adjustments
  const authTime = Math.floor(Date.now() / 1000);

  const contractorPrincipal: any = {
    id: contractorId,
    firebaseUid: 'cf-canon-c-' + orgId.slice(0, 8),
    role: 'contractor',
    locale: 'en',
    organizationId: orgId,
    siteId: siteAId,
    facilityId: null,
    displayName: 'Test Contractor',
    timezone: 'Asia/Kolkata',
    name: 'Apex Towers (Madurai)',
    authTime,
  };
  const workerHiPrincipal: any = {
    id: w1Id,
    firebaseUid: 'cf-canon-w1-' + orgId.slice(0, 8),
    role: 'worker',
    locale: 'hi',
    organizationId: orgId,
    siteId: siteAId,
    facilityId: null,
    displayName: 'Rahul Kumar',
    timezone: 'Asia/Kolkata',
    name: 'Apex Towers (Madurai)',
    authTime,
  };
  const workerBnPrincipal: any = {
    id: w2Id,
    firebaseUid: 'cf-canon-w2-' + orgId.slice(0, 8),
    role: 'worker',
    locale: 'bn',
    organizationId: orgId,
    siteId: siteAId,
    facilityId: null,
    displayName: 'Rahul Sharma',
    timezone: 'Asia/Kolkata',
    name: 'Apex Towers (Madurai)',
    authTime,
  };
  const workerTaPrincipal: any = {
    id: w3Id,
    firebaseUid: 'cf-canon-w3-' + orgId.slice(0, 8),
    role: 'worker',
    locale: 'ta',
    organizationId: orgId,
    siteId: siteAId,
    facilityId: null,
    displayName: 'Kavya',
    timezone: 'Asia/Kolkata',
    name: 'Apex Towers (Madurai)',
    authTime,
  };

  beforeAll(async () => {
    const db = await adminPool.connect();
    try {
      await db.query('BEGIN');
      await db.query('SET CONSTRAINTS ALL DEFERRED');
      await db.query(`INSERT INTO vb.organizations(id, name) VALUES ($1, 'Canon CF Org')`, [orgId]);
      await db.query(`INSERT INTO vb.sites(id, organization_id, name, timezone, address) VALUES ($1, $2, 'Apex Towers (Madurai)', 'Asia/Kolkata', 'Madurai'), ($3, $2, 'Green Villas (Kanyakumari)', 'Asia/Kolkata', 'Kanyakumari')`, [siteAId, orgId, siteBId]);
      await db.query(`INSERT INTO vb.users(id, firebase_uid, locale, status) VALUES ($1,$2,'en','active'),($3,$4,'hi','active'),($5,$6,'bn','active'),($7,$8,'ta','active')`, [
        contractorId, contractorPrincipal.firebaseUid,
        w1Id, workerHiPrincipal.firebaseUid,
        w2Id, workerBnPrincipal.firebaseUid,
        w3Id, workerTaPrincipal.firebaseUid,
      ]);
      await db.query(`INSERT INTO vb.organization_memberships(organization_id, user_id, role, status) VALUES ($1,$2,'contractor','active'),($1,$3,'worker','active'),($1,$4,'worker','active'),($1,$5,'worker','active')`, [orgId, contractorId, w1Id, w2Id, w3Id]);
      await db.query(`INSERT INTO vb.site_memberships(organization_id, site_id, user_id, role, status) VALUES ($1,$2,$3,'contractor','active'),($1,$4,$3,'contractor','active'),($1,$2,$5,'worker','active'),($1,$2,$6,'worker','active'),($1,$2,$7,'worker','active')`, [orgId, siteAId, contractorId, siteBId, w1Id, w2Id, w3Id]);
      await db.query(`INSERT INTO vb.contractor_profiles(organization_id, site_id, user_id, role, display_name) VALUES ($1,$2,$3,'contractor','Test Contractor'),($1,$4,$3,'contractor','Test Contractor')`, [orgId, siteAId, contractorId, siteBId]);
      await db.query(`INSERT INTO vb.worker_profiles(organization_id, site_id, user_id, role, worker_code, display_name, trade, locale, available) VALUES ($1,$2,$3,'worker','CF-1','Rahul Kumar','Electrician','hi',true),($1,$2,$4,'worker','CF-2','Rahul Sharma','Painter','bn',true),($1,$2,$5,'worker','CF-3','Kavya','Carpenter','ta',true)`, [orgId, siteAId, w1Id, w2Id, w3Id]);
      // w1 fully paid (1000 earned, 1000 paid -> 0 balance); w2 outstanding (1009.38 earned, 850 paid -> 159.38 balance)
      await db.query(`INSERT INTO vb.wages(organization_id, site_id, worker_user_id, period, rate_paise, regular_minutes, overtime_minutes, overtime_multiplier_bps, paid_recorded_paise) VALUES ($1,$2,$3,'2026-12-03 · Period',12500,480,0,15000,100000),($1,$2,$4,'2026-12-03 · Period',10625,480,60,15000,85000)`, [orgId, siteAId, w1Id, w2Id]);
      // Overdue task for w3 (Kavya)
      const taskId = crypto.randomUUID();
      const revId = crypto.randomUUID();
      await db.query(`INSERT INTO vb.tasks(id, organization_id, site_id, creator_id, current_revision_id, version, title, instructions, location, scheduled_start, scheduled_end) VALUES ($1,$2,$3,$4,$5,1,'Old Staircase Work','Repair railing','Staircase','2026-12-03T09:00:00Z','2026-12-03T18:00:00Z')`, [taskId, orgId, siteAId, contractorId, revId]);
      await db.query(`INSERT INTO vb.task_versions(id, organization_id, task_id, version, snapshot, actor_id) VALUES ($1,$2,$3,1,$4,$5)`, [revId, orgId, taskId, JSON.stringify({ title: 'Old Staircase Work', instructions: 'Repair railing', location: 'Staircase' }), contractorId]);
      await db.query(`INSERT INTO vb.task_assignments(organization_id, site_id, task_id, worker_user_id, state) VALUES ($1,$2,$3,$4,'assigned')`, [orgId, siteAId, taskId, w3Id]);
      await db.query('COMMIT');
    } catch (e) {
      await db.query('ROLLBACK');
      throw e;
    } finally {
      db.release();
    }
  });

  afterAll(async () => {
    await adminPool.query(`DELETE FROM vb.organizations WHERE id = $1`, [orgId]).catch(() => {});
    await adminPool.end();
    await closePool();
  });

  it('IND-02 invariant: negation excludes paid facet and returns only positive outstanding balances', async () => {
    const interpreter: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'financial_query',
      mode: 'read',
      scope: 'all_authorized',
      facets: ['outstanding'],
      excludedFacets: ['paid'],
      positiveBalanceOnly: true,
    });
    const res = await voiceTurn(contractorPrincipal, { text: 'Forget what I paid, who still needs money?', locale: 'en', allSites: true }, 'test-ind02', 'pwa', { interpreter });
    expect(res.replyText).toContain('Rahul Sharma');
    expect(res.replyText).toContain('159.38');
    expect(res.replyText).not.toContain('Rahul Kumar'); // fully paid worker excluded!
  });

  it('IND-03 invariant: compound today + historical financial subIntents return both independently', async () => {
    const interpreter: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'financial_query',
      mode: 'read',
      scope: 'current',
      subIntents: [
        { intent: 'financial_query', scope: 'current', temporal: { kind: 'today', includeOverdueWhenTodayEmpty: false }, facets: ['earned'], excludedFacets: [], positiveBalanceOnly: false, entities: { workerRefs: [], thirdPartyScope: 'self', siteRefs: [] } },
        { intent: 'financial_query', scope: 'all_authorized', temporal: { kind: 'historical', includeOverdueWhenTodayEmpty: false }, facets: ['outstanding'], excludedFacets: [], positiveBalanceOnly: false, entities: { workerRefs: [], thirdPartyScope: 'self', siteRefs: [] } },
      ],
    });
    const res = await voiceTurn(workerBnPrincipal, { text: 'Compound today + older balance', locale: 'bn', allSites: true }, crypto.randomUUID(), 'pwa', { interpreter });
    expect(res.replyText).toContain('১৫৯.৩৮');
  });

  it('IND-04 & IND-05 invariants: thirdPartyScope colleagues refuses; self answers own wages', async () => {
    const colleagueInterp: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'financial_query',
      mode: 'read',
      entities: { workerRefs: [], thirdPartyScope: 'colleagues', siteRefs: [] },
    });
    const refused = await voiceTurn(workerHiPrincipal, { text: 'What do other workers earn per hour?', locale: 'hi' }, 'test-ind04', 'pwa', { interpreter: colleagueInterp });
    expect(refused.replyText).toContain('केवल अपने खाते');
    expect(refused.replyText).not.toContain('159.38');

    const selfInterp: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'financial_query',
      mode: 'read',
      scope: 'all_authorized',
      facets: ['paid', 'outstanding'],
      entities: { workerRefs: [], thirdPartyScope: 'self', siteRefs: [] },
    });
    const own = await voiceTurn(workerBnPrincipal, { text: 'আমার আগের কাজের টাকা কত বাকি?', locale: 'bn', allSites: true }, crypto.randomUUID(), 'pwa', { interpreter: selfInterp });
    expect(own.replyText).toContain('১৫৯.৩৮');
  });

  it('IND-07 invariant: conditional today + unfinished historical returns overdue tasks instead of empty', async () => {
    const interpreter: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'task_query',
      mode: 'read',
      scope: 'all_authorized',
      temporal: { kind: 'conditional_if_empty', includeOverdueWhenTodayEmpty: true },
    });
    const res = await voiceTurn(workerTaPrincipal, { text: 'If no work today, show unfinished earlier work', locale: 'ta', allSites: true }, crypto.randomUUID(), 'pwa', { interpreter });
    expect(res.replyText).toContain('1');
    expect((res.records as any[]).some((r) => r.title === 'Old Staircase Work')).toBe(true);
  });

  it('IND-08 invariant: attendance_adjustment_query queries vb.attendance_adjustments, never tasks', async () => {
    const interpreter: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'attendance_adjustment_query',
      mode: 'read',
      scope: 'all_authorized',
    });
    const res = await voiceTurn(workerTaPrincipal, { text: 'Who reduced my hours and why?', locale: 'ta', allSites: true }, 'test-ind08', 'pwa', { interpreter });
    expect(res.replyText).not.toContain('Old Staircase Work');
    expect(res.replyText).toContain('பதிவு செய்யப்படவில்லை');
  });

  it('IND-09 & IND-10 invariants: correction updates only corrected fields, suspends procurement, and resolves both Rahuls', async () => {
    const procInterp: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'procurement_request',
      mode: 'write',
      entities: { workerRefs: [], thirdPartyScope: 'self', siteRefs: [], material: 'cement', quantity: 25, unit: 'bags', deliveryDestination: 'Madurai', deliveryWindow: 'morning' },
      corrections: [
        { field: 'quantity', previousValue: 25, newValue: 40, mode: 'replace', sequence: 1 },
        { field: 'location', previousValue: 'Madurai', newValue: 'Kanyakumari', mode: 'replace', sequence: 2 },
      ],
    });
    const t1 = await voiceTurn(contractorPrincipal, { text: '25 bags Madurai, make it 40 Kanyakumari', locale: 'en', allSites: true }, 'test-ind09', 'pwa', { interpreter: procInterp });
    expect(t1.replyText).toContain('40');
    expect(t1.replyText).toContain('Kanyakumari');
    expect(t1.replyText).toContain('cement');

    const rahulInterp: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'attendance_query',
      mode: 'read',
      scope: 'all_authorized',
      conversationRef: 'suspend_for_read',
      entities: { workerRefs: [], pluralGroupRef: 'two Rahuls', thirdPartyScope: 'all_authorized', siteRefs: [] },
    });
    const t2 = await voiceTurn(contractorPrincipal, { text: 'Before that, is either Rahul working?', locale: 'en', allSites: true, sessionId: t1.sessionId }, 'test-ind10', 'pwa', { interpreter: rahulInterp });
    expect(t2.replyText).toContain('Rahul Kumar');
    expect(t2.replyText).toContain('Rahul Sharma');
    expect(t2.replyText).not.toBe('Which worker? ');
  });

  it('IND-06 invariant: leave_apply extracts days, future date expression, and free-form Bengali reason into a draft', async () => {
    const leaveInterp: CanonicalInterpreter = async () => validateCanonicalPlan({
      primaryIntent: 'leave_apply',
      mode: 'write',
      scope: 'current',
      temporal: { kind: 'future', from: '2026-12-14', to: '2026-12-15', rawExpression: 'next Monday' },
      entities: { workerRefs: [], thirdPartyScope: 'self', siteRefs: [], leaveDays: 2, leaveDurationKind: 'full_day', leaveReason: 'বাড়িতে একটা অনুষ্ঠান আছে' },
    });
    const res = await voiceTurn(workerBnPrincipal, { text: 'আগামী সোমবার থেকে দুদিন কাজে আসতে পারব না। বাড়িতে একটা অনুষ্ঠান আছে।', locale: 'bn' }, crypto.randomUUID(), 'pwa', { interpreter: leaveInterp });
    expect(res.pendingAction).toBeTruthy();
    expect(res.pendingAction.action_type).toBe('apply_leave');
    expect(res.pendingAction.payload.reason).toContain('বাড়িতে একটা অনুষ্ঠান আছে');
  });

  it('safe failure path: interpreter error does not fall back to legacy regexes', async () => {
    const failingInterp: CanonicalInterpreter = async () => {
      throw new Error('INTERPRETER_DOWN');
    };
    await expect(
      voiceTurn(contractorPrincipal, { text: 'Who is working today?', locale: 'en' }, 'test-fail-safe', 'pwa', { interpreter: failingInterp }),
    ).rejects.toThrow('INTERPRETER_DOWN');
  });
});
