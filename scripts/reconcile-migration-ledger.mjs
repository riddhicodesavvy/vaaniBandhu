import 'dotenv/config';
import fs from 'node:fs';
import pg from 'pg';
const db=new pg.Client({connectionString:process.env.DATABASE_URL,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(process.env.SUPABASE_SSL_ROOT_CERT,'utf8')}});
try{
 await db.connect();await db.query('BEGIN');
 const r=await db.query("SELECT to_regclass('vb.audio_assets') AS audio,(SELECT count(*)::int FROM information_schema.columns WHERE table_schema='vb' AND ((table_name='whatsapp_links' AND column_name IN ('facility_id','last_inbound_at')) OR (table_name IN ('whatsapp_link_challenges','conversation_sessions') AND column_name='facility_id'))) AS columns,position('app.site_id' in pg_get_functiondef('vb.site_role(uuid,uuid,text)'::regprocedure)) AS site_guard");
 if(!r.rows[0].audio||r.rows[0].columns!==4||!r.rows[0].site_guard)throw Error('Expected completed migration footprint missing; refusing ledger repair.');
 await db.query("INSERT INTO vb.schema_migrations(version) VALUES('20261128160358_p0_active_scope_media') ON CONFLICT DO NOTHING");await db.query('COMMIT');console.log('Verified the previously committed scope/audio migration and reconciled its missing ledger entry.');
}catch(e){await db.query('ROLLBACK');console.error('Ledger reconciliation failed: '+(e.code||e.name));process.exitCode=1;}finally{await db.end();}
