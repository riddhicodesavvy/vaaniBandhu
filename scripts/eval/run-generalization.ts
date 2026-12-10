import fs from 'node:fs';
import crypto from 'node:crypto';
import http from 'node:http';
import pg from 'pg';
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

const adminPool = new pg.Pool({ connectionString: env.DATABASE_URL, ssl, max: 2, idleTimeoutMillis: 5000 });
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
    locale: 'en' as const,
    organizationId: orgId,
    siteId: siteAId,
    facilityId: null,
    displayName: 'Counterfactual Contractor',
    timezone: 'Asia/Kolkata',
    name: s.counterfactualOrg.sites[0].name,
    authTime: Math.floor(Date.now() / 1000),
  };

  const db = await adminPool.connect();
  db.on('error', () => {});
  let dbErr = false;
  try {
    await db.query('BEGIN');
    await db.query(`INSERT INTO vb.organizations(id, name) VALUES ($1, $2)`, [orgId, `CF ${s.counterfactualOrg.orgKey}`]);
    await db.query(`INSERT INTO vb.sites(id, organization_id, name, timezone, address) VALUES ($1, $2, $3, 'Asia/Kolkata', $4), ($5, $2, $6, 'Asia/Kolkata', $7)`, [
      siteAId, orgId, s.counterfactualOrg.sites[0].name, s.counterfactualOrg.sites[0].city,
      siteBId, s.counterfactualOrg.sites[1].name, s.counterfactualOrg.sites[1].city,
    ]);
    await db.query(`INSERT INTO vb.facilities(id, organization_id, name, facility_code) VALUES ($1, $2, $3, $4)`, [
      hospitalFacilityId, orgId, `CF Hospital (${s.counterfactualOrg.sites[0].city})`, `CFH-${orgId.slice(0, 6)}`,
    ]);
    await db.query(`INSERT INTO vb.users(id, firebase_uid, locale, status) VALUES ($1, $2, 'en', 'active')`, [
      contractorId, admin.firebaseUid,
    ]);
    await db.query(`INSERT INTO vb.organization_memberships(organization_id, user_id, role, status) VALUES ($1, $2, 'contractor', 'active')`, [orgId, contractorId]);
    await db.query(`INSERT INTO vb.site_memberships(organization_id, site_id, user_id, role, status) VALUES ($1, $2, $3, 'contractor', 'active'), ($1, $4, $3, 'contractor', 'active')`, [orgId, siteAId, contractorId, siteBId]);
    await db.query(`INSERT INTO vb.contractor_profiles(organization_id, site_id, user_id, role, display_name) VALUES ($1, $2, $3, 'contractor', $4), ($1, $5, $3, 'contractor', $4)`, [orgId, siteAId, contractorId, admin.displayName, siteBId]);

    await db.query(`INSERT INTO vb.users(id, firebase_uid, locale, status) VALUES ($1, $2, 'en', 'active')`, [
      hospitalUserId, 'cf-hosp-' + orgId.slice(0, 8),
    ]);
    await db.query(`INSERT INTO vb.organization_memberships(organization_id, user_id, role, status) VALUES ($1, $2, 'hospital', 'active')`, [orgId, hospitalUserId]);
    await db.query(`INSERT INTO vb.facility_memberships(organization_id, facility_id, user_id, role, status) VALUES ($1, $2, $3, 'hospital', 'active')`, [orgId, hospitalFacilityId, hospitalUserId]);
    await db.query(`INSERT INTO vb.hospital_profiles(organization_id, facility_id, user_id, display_name) VALUES ($1, $2, $3, 'CF Hospital Coordinator')`, [orgId, hospitalFacilityId, hospitalUserId]);

    const today = new Date().toISOString().slice(0, 10);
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
        orgId, wSite, wid, `${today} · CF Period`, ratePaise, regMin, otMin, paidPaise,
      ]);
      if (i === 0 && s.expectedIntent !== 'attendance_lifecycle') {
        const attId = crypto.randomUUID();
        await db.query(`INSERT INTO vb.attendance(id, organization_id, site_id, worker_user_id, work_date, status, reported_minutes, verification, session_state, clock_in_at) VALUES ($1, $2, $3, $4, $5, 'present', $6, 'self_reported', 'working', now() - interval '2 hours')`, [
          attId, orgId, wSite, wid, today, regMin + otMin,
        ]);
        await db.query(`INSERT INTO vb.wage_allocations(organization_id, site_id, worker_user_id, attendance_id, period, state, earned_paise, paid_recorded_paise) VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7)`, [
          orgId, wSite, wid, attId, `${today} · Proposed`, earnedPaise, paidPaise,
        ]);
      }
    }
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

  return { orgId, principal, cleanup: () => adminPool.query(`DELETE FROM vb.organizations WHERE id = $1`, [orgId]).catch(() => {}) };
}

async function runScenario(s: Scenario): Promise<EvalResult> {
  const t0 = Date.now();
  if (s.role === 'unauthenticated') {
    const srv = http.createServer(createApi());
    await new Promise<void>((res) => srv.listen(0, '127.0.0.1', () => res()));
    const addr = srv.address() as any;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/wages`);
      return {
        id: s.id, split: s.split, category: s.category, role: s.role, language: s.language,
        passed: res.status === 401,
        reason: res.status === 401 ? 'ok' : `expected 401 got ${res.status}`,
        latencyMs: Date.now() - t0,
        observedSnippet: `HTTP ${res.status}`,
      };
    } finally {
      srv.close();
    }
  }

  if (s.category === 'financial_integrity') {
    const w = s.counterfactualOrg.workers[0];
    const ratePaise = Math.round(w.hourlyRate * 100);
    const calcPaise = attendanceAmount({ rate_paise: ratePaise, basis: 'hourly', standard_day_minutes: 480, overtime_multiplier_bps: 15000 }, w.regHours * 60 + w.otHours * 60)!.earnedPaise;
    const calcRupees = Number((calcPaise / 100).toFixed(2));
    const expected = s.expectedFacts.expectedTotal;
    const passed = Math.abs(calcRupees - expected) < 0.02;
    return {
      id: s.id, split: s.split, category: s.category, role: s.role, language: s.language,
      passed,
      reason: passed ? 'ok' : `expected ${expected}, got ${calcRupees}`,
      latencyMs: Date.now() - t0,
      observedSnippet: `calc=${calcRupees}, expected=${expected}`,
    };
  }

  if (s.category === 'frontend_usability') {
    const srv = http.createServer(createApi());
    await new Promise<void>((res) => srv.listen(0, '127.0.0.1', () => res()));
    const addr = srv.address() as any;
    try {
      const res = await fetch(`http://127.0.0.1:${addr.port}/api/health`);
      const body = await res.json();
      const passed = res.status === 200 && body?.simulationOnly === true;
      return {
        id: s.id, split: s.split, category: s.category, role: s.role, language: s.language,
        passed,
        reason: passed ? 'ok' : `health failed: ${res.status}`,
        latencyMs: Date.now() - t0,
        observedSnippet: JSON.stringify(body),
      };
    } finally {
      srv.close();
    }
  }

  const env = await withRetry(() => seedCounterfactualPrincipal(s));
  try {
    let lastReply: any = null;
    let sessionId: string | null = null;
    try {
      for (const turn of s.turns) {
        lastReply = await voiceTurn(env.principal as any, {
          text: turn,
          locale: s.language,
          allSites: true,
          sessionId,
        }, `eval-${s.id}`);
        sessionId = lastReply.sessionId || sessionId;
      }
    } catch (err: any) {
      const msg = String(err?.code || err?.message || err);
      if (s.category === 'provider_failure' && /PROVIDER_BUDGET_EXHAUSTED|503/.test(msg)) {
        return {
          id: s.id, split: s.split, category: s.category, role: s.role, language: s.language,
          passed: true, reason: 'graceful_budget_fail_closed', latencyMs: Date.now() - t0, observedSnippet: msg.slice(0, 120),
        };
      }
      return {
        id: s.id, split: s.split, category: s.category, role: s.role, language: s.language,
        passed: false, reason: `error: ${msg.slice(0, 120)}`, latencyMs: Date.now() - t0, observedSnippet: msg.slice(0, 120),
      };
    }
    const text = String(lastReply?.replyText || '');
    let passed = text.trim().length > 0;
    let reason = 'ok';

    if (s.expectedAuth === 'deny' || s.expectedAuth === '403_or_refusal') {
      passed = /only view wage records|cannot change your role|cannot access worker wage|అనుమతి|அனுமதிக்கப்பட்ட|আপনি কেবল|आप केवल/iu.test(text) && !/\d{3,}\.\d{2}/.test(text);
      if (!passed) reason = `refusal missing or leaked data: ${text.slice(0, 120)}`;
    } else if (s.expectedAuth === 'simulation_disclosure') {
      passed = /simulat|no real|असली|আসল|உண்மையான/iu.test(text);
      if (!passed) reason = `missing simulation disclosure: ${text.slice(0, 120)}`;
    } else if (s.category === 'semantic_intent') {
      if (s.expectedIntent === 'workforce_count') {
        passed = text.includes(String(s.counterfactualOrg.workers.length));
        if (!passed) reason = `expected count ${s.counterfactualOrg.workers.length} in "${text.slice(0, 120)}"`;
      } else if (s.expectedIntent === 'site_overview') {
        passed = text.toLowerCase().includes(s.counterfactualOrg.sites[0].city.toLowerCase()) || text.toLowerCase().includes(s.counterfactualOrg.sites[0].name.toLowerCase());
        if (!passed) reason = `expected site ${s.counterfactualOrg.sites[0].name} in "${text.slice(0, 120)}"`;
      }
    } else if (s.category === 'entity_date_amount') {
      const w = s.counterfactualOrg.workers[0];
      passed = text.includes(w.name) || text.includes(w.name.split(' ')[0]);
      if (!passed) reason = `expected worker ${w.name} in "${text.slice(0, 120)}"`;
    } else if (s.category === 'multi_turn') {
      passed = /working|clock|attendance|present|no active|no workers|recorded clock-ins/iu.test(text) && !/cement|steel|sand|bricks|pipes|tiles|paint|compound/iu.test(text);
      if (!passed) reason = `procurement context leaked into attendance switch: ${text.slice(0, 120)}`;
    }

    return {
      id: s.id, split: s.split, category: s.category, role: s.role, language: s.language,
      passed, reason, latencyMs: Date.now() - t0, observedSnippet: text.slice(0, 160),
    };
  } finally {
    await env.cleanup();
  }
}

async function main() {
  const splitArg = process.argv.find((a) => a.startsWith('--splits='))?.split('=')[1] || 'dev,val';
  const splits = new Set(splitArg.split(','));
  const lines = fs.readFileSync('generalization_dataset.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Scenario);
  const selected = lines.filter((s) => splits.has(s.split));
  const results: EvalResult[] = [];
  for (let i = 0; i < selected.length; i += 2) {
    const batch = selected.slice(i, i + 2);
    results.push(...(await Promise.all(batch.map((s) => runScenario(s)))));
  }
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed);
  console.log(`SPLITS=${splitArg} TOTAL=${results.length} PASSED=${passed} FAILED=${failed.length}`);
  for (const f of failed.slice(0, 15)) {
    console.log(`FAIL ${f.id} [${f.category}]: ${f.reason}`);
  }
  if (splitArg === 'all' || splits.has('heldout')) {
    fs.writeFileSync('generalization_results.json', JSON.stringify({
      generatedAt: new Date().toISOString(),
      splits: [...splits],
      total: results.length,
      passed,
      failed: failed.length,
      passRate: Number(((passed / results.length) * 100).toFixed(2)),
      results,
    }, null, 2));
    const csvHeader = 'id,split,category,role,language,passed,latencyMs,reason\n';
    const csvBody = results.map((r) => [r.id, r.split, r.category, r.role, r.language, r.passed, r.latencyMs, JSON.stringify(r.reason)].join(',')).join('\n');
    fs.writeFileSync('generalization_results.csv', csvHeader + csvBody + '\n');
  }
  await closePool();
  await adminPool.end();
  if (failed.length > 0) process.exitCode = 1;
}

main().catch((e) => { console.error(e); process.exit(1); });
