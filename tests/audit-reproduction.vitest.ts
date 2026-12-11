import { describe, it, expect } from 'vitest';
import { explicitYes, explicitCancel } from '../server/voice-actions.ts';
import { delegatedSelection, contextualSchedule, relativeSchedulePatch } from '../server/assignment-context.ts';
import { resolveSchedule } from '../server/voice-schedule.ts';
import { classifyVoiceIntent } from '../server/voice-intents.ts';
import { supplierTurn } from '../server/procurement-voice.ts';
import { applyInstructionEdits } from '../server/instruction-edit.ts';
import { resolveWorkerCandidates } from '../server/worker-resolution.ts';

describe('Adversarial reproduction & held-out paraphrase checks for P0/P1 defects', () => {
    it('DEF-004: confirmation & cancellation accept natural paraphrases across languages while rejecting qualified replies', () => {
        for (const yes of ['Yes, assign it.', 'Yes, confirm this.', 'Yes, send it.', 'Yes please', 'Sure, go ahead', 'Okay, confirm', 'हाँ, सौंप दें।', 'हाँ ठीक है', 'হ্যাঁ, বরাদ্দ করুন।', 'ஆம், ஒதுக்குங்கள்.']) {
            expect(explicitYes(yes), yes).toBe(true);
        }
        for (const nonYes of ['Yes, if Rahul is free', 'Yes tomorrow morning', 'Maybe later', 'Wait no', 'No, cancel']) {
            expect(explicitYes(nonYes), nonYes).toBe(false);
        }
        expect(classifyVoiceIntent('Yes, assign it.', 'contractor')?.kind).toBe('confirm');
        for (const cancel of ['Never mind, cancel it.', 'Forget it', 'Discard that', 'मत करो', 'বাদ দিন', 'வேண்டாம்']) {
            expect(explicitCancel(cancel), cancel).toBe(true);
        }
    });

    it('DEF-005/DEF-006: delegated worker selection & relative schedule expressions generalize cleanly', () => {
        for (const d of ['Find another painter.', 'Give it to someone at Sunrise Courtyard.', 'Assign whoever is free tomorrow.', 'Anyone available and qualified for plumbing', 'Pick an available electrician', 'किसी और पेंटर को दे दो', 'কোনও খালি মিস্ত্রিকে দাও', 'காலியாக உள்ள பணியாளருக்குக் கொடுங்கள்']) {
            expect(delegatedSelection(d), d).toBe(true);
        }
        expect(delegatedSelection('Assign Rahul the painter tomorrow')).toBe(false);
        expect(contextualSchedule('Finish by the following afternoon.')).toBe(true);
        const start = '2026-12-06T03:30:00.000Z';
        expect(relativeSchedulePatch('Finish by the following afternoon.', { scheduledStart: start }, 'Asia/Kolkata')?.scheduledEnd).toBe('2026-12-07T07:30:00.000Z');
        expect(relativeSchedulePatch('Start the following morning.', { scheduledStart: start }, 'Asia/Kolkata')?.scheduledStart).toBe('2026-12-07T03:30:00.000Z');
        expect(relativeSchedulePatch('Finish the following evening.', { scheduledStart: start }, 'Asia/Kolkata')?.scheduledEnd).toBe('2026-12-07T11:30:00.000Z');
        expect(relativeSchedulePatch('Extend by 2 days.', { scheduledStart: start, scheduledEnd: '2026-12-06T12:30:00.000Z' }, 'Asia/Kolkata')?.scheduledEnd).toBe('2026-12-08T12:30:00.000Z');
        const now = new Date('2026-12-05T04:30:00Z');
        expect(resolveSchedule('next Saturday', false, 'Asia/Kolkata', now)).toBe('2026-12-12T03:30:00.000Z');
        expect(resolveSchedule('in 2 days', false, 'Asia/Kolkata', now)).toBe('2026-12-07T03:30:00.000Z');
        expect(resolveSchedule('in 30 minutes', false, 'Asia/Kolkata', now)).toBe('2026-12-05T05:00:00.000Z');
        expect(resolveSchedule('tomorrow noon', false, 'Asia/Kolkata', now)).toBe('2026-12-06T06:30:00.000Z');
        expect(resolveSchedule('2026-12-08T14:30', false, 'Asia/Kolkata', now)).toBe('2026-12-08T09:00:00.000Z');
    });

    it('DEF-007: supplierTurn detects natural procurement phrasing without catching normal site tasks', () => {
        expect(supplierTurn('Procure 100 bags of cement near Chennai')).toBe(true);
        expect(supplierTurn('Source steel bars near Coimbatore')).toBe(true);
        expect(supplierTurn('Assign Rahul to cure the fresh cement slab')).toBe(false);
    });

    it('multi-turn instruction edits preserve surrounding instructions while avoiding duplicate-worker guesses', () => {
        const step1 = applyInstructionEdits('Paint the fourth floor green and prime the lobby.', [{ oldText: 'green', newText: 'white' }]);
        expect(step1).toBe('Paint the fourth floor white and prime the lobby.');
        const step2 = applyInstructionEdits(step1, [{ oldText: 'white', newText: 'cream' }]);
        expect(step2).toBe('Paint the fourth floor cream and prime the lobby.');

        const roster = [
            { user_id: 'u1', worker_code: 'RAHUL-01', display_name: 'Rahul Sharma', trade: 'Painter', available: true },
            { user_id: 'u2', worker_code: 'RAHUL-02', display_name: 'Rahul Verma', trade: 'Electrician', available: true },
            { user_id: 'u3', worker_code: 'BIJOY-01', display_name: 'Bijoy Das', trade: 'Mason', available: true }
        ];
        expect(resolveWorkerCandidates('Rahul', roster, '', '')).toHaveLength(0);
        expect(resolveWorkerCandidates('Rahul', roster, 'Assign Rahul tomorrow', 'Assign Rahul tomorrow')).toHaveLength(2);
        expect(resolveWorkerCandidates('Rahul Sharma', roster, 'Assign Rahul Sharma', 'Assign Rahul Sharma').map(w => w.user_id)).toEqual(['u1']);
        expect(resolveWorkerCandidates('', roster, 'Assign Bijoy tomorrow', 'Assign Bijoy tomorrow').map(w => w.user_id)).toEqual(['u3']);
    });
});
