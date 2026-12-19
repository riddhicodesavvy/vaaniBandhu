import fs from 'node:fs';
import pg from 'pg';
import {env,ssl} from '../../server/config.ts';
const mode=process.argv[2]||'before';
const legacy=JSON.parse(fs.readFileSync('artifacts/demo-fixtures.json','utf8')),v2=JSON.parse(fs.readFileSync('artifacts/v2-demo-fixtures.json','utf8'));
const ids=[legacy.organizationId,legacy.otherOrganizationId,v2.organizationId];
const tables=['tasks','task_assignments','task_versions','task_events','safety_assessments','safety_clearances','incidents','hospital_handovers','handover_events','clarification_requests','wages','worker_profiles','contractor_profiles','hospital_profiles','organization_memberships','site_memberships','facility_memberships'];
const db=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});
await db.connect();try{const snapshot:Record<string,unknown>={};for(const table of tables)snapshot[table]=(await db.query(`SELECT count(*)::int count,md5(coalesce(string_agg(row_to_json(r)::text,',' ORDER BY row_to_json(r)::text),'')) digest FROM vb.${table} r WHERE organization_id=ANY($1::uuid[])`,[ids])).rows[0];fs.writeFileSync('artifacts/p0-audit/protected-demo-'+mode+'.json',JSON.stringify(snapshot,null,2));if(mode==='after'){const before=JSON.parse(fs.readFileSync('artifacts/p0-audit/protected-demo-before.json','utf8'));const changed=tables.filter(table=>JSON.stringify(snapshot[table])!==JSON.stringify(before[table]));fs.writeFileSync('artifacts/p0-audit/demo-isolation-check.json',JSON.stringify({unchanged:!changed.length,changedTables:changed},null,2));if(changed.length)throw Error('Protected demonstration records changed');}console.log('Protected demo snapshot '+mode+' recorded without row contents.');}finally{await db.end();}
