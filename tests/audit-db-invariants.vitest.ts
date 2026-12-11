import { it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { securityPrincipal, securityFixture } from './helpers/audit-security.ts';
import { demoPrincipal } from './helpers/demo.ts';
import { resolvePrincipal } from '../server/auth.ts';
import { draftAction, confirmAction, getTask, getTaskAcrossSites, reportIncident } from '../server/domain.ts';
import { principalAtSite, authorizedSites } from '../server/sites.ts';
import { transaction, closePool, type Principal } from '../server/db.ts';

const audit = it.skipIf(process.env.VB_AUDIT_ISOLATED !== 'true');
afterAll(() => closePool());

async function act(p: Principal, type: any, payload: any, key = randomUUID()) {
    const d = await draftAction(p, type, payload, randomUUID());
    return confirmAction(p, d.id, d.version, d.payload_hash, key, randomUUID());
}

audit('DB invariant 1: shift-backed clearance gate (23514), revision revocation, rework and verification', async () => {
    const [contractor, worker, outsider] = await Promise.all([
        securityPrincipal('contractor'),
        securityPrincipal('rahul-painter'),
        demoPrincipal('contractor').then(x => x.principal)
    ]);
    const last = await transaction(contractor, async db => (await db.query(
        'SELECT max(end_at) last FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',
        [worker.id]
    )).rows[0].last);
    const start = new Date(Math.max(Date.now() + 600 * 86400000, +new Date(last || '2028-01-01') + 86400000));
    const s0 = start.toISOString(), s1 = new Date(+start + 4 * 3600000).toISOString();
    const shift = (await act(contractor, 'create_shift', { workerUserId: worker.id, startsAt: s0, endsAt: s1, label: 'Isolated Audit Shift' })).body.record;
    let task: any;
    try {
        const created = await act(contractor, 'create_task', {
            workerUserId: worker.id,
            title: 'Audit clearance lifecycle',
            instructions: 'Isolated clearance gate verification.',
            location: 'Zone A',
            scheduledStart: s0,
            scheduledEnd: new Date(+start + 2 * 3600000).toISOString(),
            requiredTrade: 'Painter',
            clearanceRequired: true,
            checklistVersionId: securityFixture.checklistVersionId
        });
        task = created.body.record;
        const aId = task.assignments[0].id;

        // Cross-tenant isolation via real vb_runtime RLS
        await expect(getTask(outsider, task.id)).rejects.toMatchObject({ status: 404 });

        // Acknowledge + teachback does NOT unlock start_task without supervisor clearance
        await act(worker, 'acknowledge_task', { taskId: task.id, assignmentId: aId, expectedVersion: 1 });
        const assess1 = await act(worker, 'assess_safety', {
            taskId: task.id, assignmentId: aId, expectedVersion: 1,
            concepts: ['protective equipment', 'restricted area', 'supervisor clearance'],
            statement: 'I will wear protective equipment, respect the restricted area, and wait for supervisor clearance.'
        });
        expect(assess1.body.physicalClearanceGranted).toBe(false);
        await expect(act(worker, 'start_task', { taskId: task.id, assignmentId: aId, expectedVersion: 1 })).rejects.toMatchObject({ code: '23514' });

        // Supervisor cannot approve if worker role attempts
        await expect(draftAction(worker, 'approve_clearance', { taskId: task.id, expectedVersion: 1, assignmentId: aId, taskRevisionId: task.current_revision_id, checklistVersionId: securityFixture.checklistVersionId }, randomUUID())).rejects.toMatchObject({ status: 403 });

        // Approve clearance -> worker can start
        await act(contractor, 'approve_clearance', { taskId: task.id, expectedVersion: 1, assignmentId: aId, taskRevisionId: task.current_revision_id, checklistVersionId: securityFixture.checklistVersionId });
        await act(worker, 'start_task', { taskId: task.id, assignmentId: aId, expectedVersion: 1 });

        // Revise task -> version 2, pauses assignment, revokes clearance, blocks start_task with 23514
        await act(contractor, 'revise_task', { taskId: task.id, expectedVersion: 1, instructions: 'Updated isolated instructions requiring fresh clearance.' });
        const rev2 = await getTask(worker, task.id);
        expect(rev2.version).toBe(2);
        expect(rev2.assignments[0].state).toBe('paused');
        expect(rev2.clearances[0].status).toBe('revoked');
        await expect(act(worker, 'start_task', { taskId: task.id, assignmentId: aId, expectedVersion: 2 })).rejects.toMatchObject({ code: '23514' });

        // Fresh acknowledgement + teachback + clearance -> submit -> rework -> submit -> complete
        await act(worker, 'acknowledge_task', { taskId: task.id, assignmentId: aId, expectedVersion: 2 });
        await act(worker, 'assess_safety', { taskId: task.id, assignmentId: aId, expectedVersion: 2, concepts: ['protective equipment', 'restricted area', 'supervisor clearance'], statement: 'Wearing protective equipment, staying outside restricted area until supervisor clearance is approved.' });
        await act(contractor, 'approve_clearance', { taskId: task.id, expectedVersion: 2, assignmentId: aId, taskRevisionId: rev2.current_revision_id, checklistVersionId: rev2.checklist_version_id });
        await act(worker, 'start_task', { taskId: task.id, assignmentId: aId, expectedVersion: 2 });
        await act(worker, 'submit_completion', { taskId: task.id, assignmentId: aId, expectedVersion: 2 });
        await act(contractor, 'request_rework', { taskId: task.id, assignmentId: aId, expectedVersion: 2, reason: 'Audit rework check' });
        await act(worker, 'submit_completion', { taskId: task.id, assignmentId: aId, expectedVersion: 2 });
        await act(contractor, 'verify_completion', { taskId: task.id, assignmentId: aId, expectedVersion: 2 });
        const done = await getTask(contractor, task.id);
        expect(done.assignments[0].state).toBe('completed');
    } finally {
        await act(contractor, 'cancel_shift', { shiftId: shift.id, expectedVersion: shift.version, reason: 'Cleanup audit shift' }).catch(() => { });
    }
}, 120000);

audit('DB invariant 2: concurrent distinct allocations against overlapping shift allow at most one task (EXISTING_TASK_CONFLICT)', async () => {
    const [contractor, worker] = await Promise.all([securityPrincipal('contractor'), securityPrincipal('rahul-mason')]);
    const last = await transaction(contractor, async db => (await db.query(
        'SELECT max(end_at) last FROM (SELECT t.scheduled_end end_at FROM vb.tasks t JOIN vb.task_assignments a ON a.task_id=t.id WHERE a.worker_user_id=$1 UNION ALL SELECT ends_at FROM vb.work_shifts WHERE worker_user_id=$1 AND NOT cancelled UNION ALL SELECT ends_at FROM vb.availability_periods WHERE worker_user_id=$1 AND NOT cancelled) occupied',
        [worker.id]
    )).rows[0].last);
    const start = new Date(Math.max(Date.now() + 650 * 86400000, +new Date(last || '2028-01-01') + 86400000));
    const s0 = start.toISOString(), s1 = new Date(+start + 3 * 3600000).toISOString();
    const shift = (await act(contractor, 'create_shift', { workerUserId: worker.id, startsAt: s0, endsAt: s1, label: 'Race Audit Shift' })).body.record;
    const createdIds: string[] = [];
    try {
        const d1 = await draftAction(contractor, 'create_task', { workerUserId: worker.id, title: 'Race A', instructions: 'Race A', location: 'L1', scheduledStart: s0, scheduledEnd: s1, clearanceRequired: false }, randomUUID());
        const d2 = await draftAction(contractor, 'create_task', { workerUserId: worker.id, title: 'Race B', instructions: 'Race B', location: 'L2', scheduledStart: s0, scheduledEnd: s1, clearanceRequired: false }, randomUUID());
        const results = await Promise.allSettled([
            confirmAction(contractor, d1.id, d1.version, d1.payload_hash, randomUUID(), randomUUID()),
            confirmAction(contractor, d2.id, d2.version, d2.payload_hash, randomUUID(), randomUUID())
        ]);
        const fulfilled = results.filter((r): r is PromiseFulfilledResult<any> => r.status === 'fulfilled');
        const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
        for (const ok of fulfilled) createdIds.push(ok.value.body.record.id);
        expect(fulfilled).toHaveLength(1);
        expect(rejected).toHaveLength(1);
        expect((rejected[0].reason as any)?.code).toBe('EXISTING_TASK_CONFLICT');
    } finally {
        for (const id of createdIds) await act(contractor, 'cancel_task', { taskId: id, expectedVersion: 1, reason: 'Cleanup race test' }).catch(() => { });
        await act(contractor, 'cancel_shift', { shiftId: shift.id, expectedVersion: shift.version, reason: 'Cleanup race shift' }).catch(() => { });
    }
}, 120000);

audit('DB invariant 3: getTaskAcrossSites & handover_event invalid transition guard', async () => {
    // Cross-site lookup on Sunrise demo contractor (read-only) without changing active principal siteId
    const acct = JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json', 'utf8')).accounts.find((a: any) => a.key === 'contractor');
    const cCourtyard = (await resolvePrincipal(acct.firebaseUid, Date.now() / 1000)).principal;
    const sites = await authorizedSites(cCourtyard);
    expect(sites.length).toBeGreaterThanOrEqual(2);
    const bp = sites.find(s => s.name.includes('Business Park'));
    expect(bp).toBeTruthy();
    const bpPrincipal = await principalAtSite(cCourtyard, bp!.id);
    // Read an existing Courtyard task while principal is switched to Business Park
    const courtyardTasks = await transaction(cCourtyard, async db => (await db.query('SELECT id FROM vb.tasks WHERE site_id=$1 LIMIT 1', [cCourtyard.siteId])).rows);
    expect(courtyardTasks.length).toBeGreaterThanOrEqual(1);
    const resolved = await getTaskAcrossSites(bpPrincipal, courtyardTasks[0].id);
    expect(resolved.task.id).toBe(courtyardTasks[0].id);
    expect(resolved.principal.siteId).toBe(cCourtyard.siteId);

    // Isolated handover invalid state transition guard
    const [sContractor, sHospital] = await Promise.all([securityPrincipal('contractor'), securityPrincipal('hospital')]);
    const inc = await reportIncident(sContractor, { kind: 'injury', reportedFacts: 'Isolated audit handover transition check.', patientLabel: 'Audit Test Case', simulated: true }, randomUUID(), randomUUID());
    await expect(act(sHospital, 'handover_event', { handoverId: inc.body.handover.id, expectedVersion: 1, event: 'record_arrival', note: 'Verified gate log' })).rejects.toMatchObject({ code: 'ARRIVAL_EVIDENCE_REQUIRED' });
    await act(sHospital, 'handover_event', { handoverId: inc.body.handover.id, expectedVersion: 1, event: 'accept' });
    await expect(act(sHospital, 'handover_event', { handoverId: inc.body.handover.id, expectedVersion: 2, event: 'decline' })).rejects.toMatchObject({ code: 'INVALID_HANDOVER_TRANSITION' });
}, 120000);

