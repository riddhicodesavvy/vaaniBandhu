import fs from 'node:fs';
import pg from 'pg';
import {parse} from 'dotenv';
const e=parse(fs.readFileSync('.env')),state=JSON.parse(fs.readFileSync('.secrets/permanent-demo/state.json'));
const db=new pg.Client({connectionString:e.DATABASE_URL,ssl:{rejectUnauthorized:true,...(e.SUPABASE_SSL_ROOT_CERT?{ca:fs.readFileSync(e.SUPABASE_SSL_ROOT_CERT,'utf8')}:{})},connectionTimeoutMillis:10000});
try{await db.connect();await db.query('BEGIN READ ONLY');
 const tables=(await db.query("SELECT tablename,rowsecurity FROM pg_tables WHERE schemaname='vb' AND tablename LIKE 'telegram_%' ORDER BY tablename")).rows;
 const cursor=(await db.query('SELECT bot_id,next_offset,lease_until FROM vb.telegram_polling_cursors WHERE bot_id=$1',[e.TELEGRAM_BOT_ID])).rows;
 const links=(await db.query('SELECT l.user_id,l.sender_id,l.chat_id,l.consent_at,l.revoked_at,u.locale,u.firebase_uid FROM vb.telegram_links l JOIN vb.users u ON u.id=l.user_id WHERE l.bot_id=$1 AND l.organization_id=$2 AND l.site_id=$3 ORDER BY l.user_id',[e.TELEGRAM_BOT_ID,state.organizationId,state.siteId])).rows;
 const updates=(await db.query('SELECT state,count(*)::int AS count FROM vb.telegram_updates WHERE bot_id=$1 GROUP BY state',[e.TELEGRAM_BOT_ID])).rows;
 const result={checkedAt:new Date().toISOString(),tables,cursor,links,updates,gates:{polling:e.TELEGRAM_POLLING_ENABLED,ai:e.TELEGRAM_AI_ENABLED,outbound:e.TELEGRAM_OUTBOUND_ENABLED,approvedJobsEmpty:e.TELEGRAM_APPROVED_OUTBOX_IDS===''},legacyEnvironmentRemoved:!Object.keys(e).some(k=>k.startsWith('WHATSAPP_')),readOnly:true};
 await db.query('COMMIT');fs.writeFileSync('artifacts/telegram/local-readiness.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await db.end();}
