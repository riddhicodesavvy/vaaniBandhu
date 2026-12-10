import { telegramRuntimeStatus } from './telegram-status.ts';
import { randomBytes, randomUUID } from 'node:crypto';
import { env } from './config.ts';
import { transaction, type Principal } from './db.ts';
import { hash } from './idempotency.ts';
import { requireCondition, AppError } from './errors.ts';
import { audit } from './domain.ts';
import { resolvePrincipal } from './auth.ts';
import { firebaseAdminAuth } from '../infra/firebase-admin.ts';
export const botId = () => { requireCondition(/^\d+$/.test(env.TELEGRAM_BOT_ID || ''), 503, 'TELEGRAM_CONFIGURATION', 'Bot ID unavailable.'); return env.TELEGRAM_BOT_ID!; };
export function privateSender(message: any) { requireCondition(message?.chat?.type === 'private' && !message?.from?.is_bot && Number.isSafeInteger(message?.from?.id) && message.from.id > 0 && message.chat.id === message.from.id, 403, 'TELEGRAM_PRIVATE_CHAT_REQUIRED', 'Use your private bot chat.'); return { sender: String(message.from.id), chat: String(message.chat.id) }; }
export async function createTelegramLink(p: Principal) {
    requireCondition(p.role !== 'hospital' && p.siteId, 403, 'SITE_REQUIRED', 'Use a contractor or worker workspace.');
    requireCondition(Date.now() / 1000 - p.authTime < 600, 403, 'RECENT_AUTH_REQUIRED', 'Sign in again before linking Telegram.');
    const code = randomBytes(16).toString('hex'), expiresAt = new Date((p.authTime + 600) * 1000).toISOString();
    return transaction(p, async db => {
        requireCondition(!(await db.query('SELECT id FROM vb.telegram_links WHERE bot_id=$1 AND user_id=$2 AND revoked_at IS NULL', [botId(), p.id])).rowCount, 409, 'ALREADY_LINKED', 'Unlink your current Telegram account first.');
        await db.query('INSERT INTO vb.telegram_link_challenges(bot_id,organization_id,site_id,actor_id,code_hash,expires_at) VALUES($1,$2,$3,$4,$5,$6)', [botId(), p.organizationId, p.siteId, p.id, hash(code), expiresAt]);
        return { command: '/link ' + code, deepLink: 'https://t.me/' + env.TELEGRAM_BOT_USERNAME + '?start=' + code, expiresAt, instruction: 'Send this command privately to the bot from your own Telegram account. This establishes scoped consent.' };
    });
}
export async function getTelegramLink(p: Principal) { return transaction(p, async db => { const link = (await db.query('SELECT verified_at,consent_at,last_inbound_at FROM vb.telegram_links WHERE bot_id=$1 AND user_id=$2 AND organization_id=$3 AND site_id=$4 AND revoked_at IS NULL', [botId(), p.id, p.organizationId, p.siteId])).rows[0]; const otherLink = !link ? (await db.query('SELECT l.site_id,s.name AS site_name,l.verified_at,l.consent_at,l.last_inbound_at FROM vb.telegram_links l LEFT JOIN vb.sites s ON s.id=l.site_id WHERE l.bot_id=$1 AND l.user_id=$2 AND l.organization_id=$3 AND l.revoked_at IS NULL LIMIT 1', [botId(), p.id, p.organizationId])).rows[0] : null; const awaiting = !!(await db.query('SELECT id FROM vb.telegram_link_challenges WHERE actor_id=$1 AND organization_id=$2 AND site_id=$3 AND consumed_at IS NULL AND expires_at>now() LIMIT 1', [p.id, p.organizationId, p.siteId])).rowCount; const latestOutbox = (await db.query("SELECT dispatch_status,delivery_status FROM vb.outbox WHERE transport='telegram' AND recipient_id=$1 AND organization_id=$2 ORDER BY created_at DESC LIMIT 1", [p.id, p.organizationId])).rows[0]; const latestDeliveryState = latestOutbox ? (['delivered', 'read'].includes(latestOutbox.delivery_status) || latestOutbox.dispatch_status === 'sent' ? 'message_delivered' : latestOutbox.delivery_status === 'failed' || ['dead_letter', 'uncertain', 'blocked'].includes(latestOutbox.dispatch_status) ? 'delivery_unavailable' : ['pending', 'queued', 'retry'].includes(latestOutbox.dispatch_status) ? 'message_queued' : null) : null; const runtime = await telegramRuntimeStatus(); return { linked: !!link, linkedOtherSite: !!otherLink, linkedSiteId: otherLink?.site_id || null, linkedSiteName: otherLink?.site_name || null, link: link || null, awaiting, latestDeliveryState, ...runtime, state: otherLink ? 'linked_other_site' : !link ? (awaiting ? 'awaiting_link' : 'not_linked') : !runtime.pollingActive ? 'polling_unavailable' : !runtime.outboundEnabled ? 'outbound_disabled' : runtime.approvalFilter === 'empty' ? 'approval_required' : !runtime.aiEnabled ? 'ai_disabled' : 'ready' }; }); }
export async function revokeTelegramLink(p: Principal) { return transaction(p, async db => { const rows = await db.query('UPDATE vb.telegram_links SET revoked_at=now() WHERE bot_id=$1 AND user_id=$2 AND organization_id=$3 AND revoked_at IS NULL RETURNING id', [botId(), p.id, p.organizationId]); for (const row of rows.rows) await audit(db, p, 'telegram.unlinked', row.id, randomUUID(), { revoked: true }); return { revoked: true }; }); }
export async function linkedPrincipal(sender: string) {
    const link = await transaction(null, async db => (await db.query('SELECT l.*,vb.channel_identity(l.user_id) AS firebase_uid FROM vb.telegram_links l WHERE bot_id=$1 AND sender_id=$2 AND revoked_at IS NULL', [botId(), sender])).rows[0], true);
    if (!link) return null;
    let account; try { account = await firebaseAdminAuth().getUser(link.firebase_uid); } catch { throw new AppError(503, 'CHANNEL_AUTH_UNAVAILABLE', 'Account verification unavailable.', true); }
    requireCondition(!account.disabled && (!account.tokensValidAfterTime || Date.parse(account.tokensValidAfterTime) <= Date.parse(link.verified_at)), 403, 'CHANNEL_AUTH_REVOKED', 'Sign in and link Telegram again.');
    const authTime = link.sensitive_auth_until ? Date.parse(link.sensitive_auth_until) / 1000 - 600 : 0;
    const { principal } = await resolvePrincipal(link.firebase_uid, authTime, { organizationId: link.organization_id, siteId: link.site_id });
    requireCondition(principal.id === link.user_id && principal.role !== 'hospital', 403, 'CHANNEL_SCOPE_CHANGED', 'Linked workspace unavailable.'); return principal;
}
export async function consumeTelegramLink(message: any, code: string) {
    const { sender, chat } = privateSender(message); requireCondition(/^[a-f0-9]{32}$/i.test(code), 400, 'LINK_INVALID', 'Use a fresh PWA link command.');
    return transaction(null, async db => {
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['telegram:' + botId() + ':sender:' + sender]);
        const challenge = (await db.query('SELECT * FROM vb.telegram_link_challenges WHERE bot_id=$1 AND code_hash=$2 AND expires_at>now() AND consumed_at IS NULL FOR UPDATE', [botId(), hash(code)])).rows[0]; requireCondition(challenge, 409, 'LINK_EXPIRED', 'Generate a fresh command after signing in.');
        await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', ['telegram:' + botId() + ':user:' + challenge.actor_id]);
        requireCondition(!(await db.query('SELECT id FROM vb.telegram_links WHERE bot_id=$1 AND revoked_at IS NULL AND (sender_id=$2 OR user_id=$3)', [botId(), sender, challenge.actor_id])).rowCount, 409, 'ALREADY_LINKED', 'Unlink the existing account first.');
        const uid = (await db.query('SELECT vb.channel_identity($1) AS uid', [challenge.actor_id])).rows[0]?.uid; requireCondition(uid, 403, 'LINK_FORBIDDEN', 'Account unavailable.');
        const account = await firebaseAdminAuth().getUser(uid), authTime = Date.parse(challenge.expires_at) / 1000 - 600;
        requireCondition(!account.disabled && (!account.tokensValidAfterTime || Date.parse(account.tokensValidAfterTime) <= authTime * 1000), 403, 'LINK_FORBIDDEN', 'Account access changed; sign in again.');
        const { principal: p } = await resolvePrincipal(uid, authTime, { organizationId: challenge.organization_id, siteId: challenge.site_id }); requireCondition(p.id === challenge.actor_id && p.role !== 'hospital', 403, 'LINK_FORBIDDEN', 'Current site membership required.');
        const row = (await db.query('INSERT INTO vb.telegram_links(bot_id,organization_id,site_id,user_id,sender_id,chat_id,consent_at,sensitive_auth_until,last_inbound_at) VALUES($1,$2,$3,$4,$5,$6,now(),$7,now()) RETURNING id', [botId(), p.organizationId, p.siteId, p.id, sender, chat, challenge.expires_at])).rows[0];
        await db.query('UPDATE vb.telegram_link_challenges SET consumed_at=now() WHERE id=$1', [challenge.id]);
        await db.query("UPDATE vb.outbox SET dispatch_status='retry',next_retry_at=now() WHERE transport='telegram' AND organization_id=$1 AND recipient_id=$2 AND dispatch_status='blocked' AND last_error IN ('TELEGRAM_LINK_REQUIRED','TELEGRAM_AI_DISABLED')", [p.organizationId, p.id]);
        await db.query("SELECT set_config('app.actor_id',$1,true),set_config('app.firebase_uid',$2,true),set_config('app.organization_id',$3,true),set_config('app.site_id',$4,true)", [p.id, uid, p.organizationId, p.siteId]);
        await audit(db, p, 'telegram.linked', row.id, randomUUID(), { consent: true, botId: botId() }); return { linked: true, userId: p.id };
    }, true);
}
