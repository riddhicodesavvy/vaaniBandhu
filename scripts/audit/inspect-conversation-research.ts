import fs from 'node:fs';
import pg from 'pg';
import {ssl,env} from '../../server/config.ts';
const db=new pg.Client({connectionString:env.DATABASE_URL,ssl});
try{
 await db.connect();
 const sites=(await db.query("SELECT name,city,state,country,address FROM vb.sites WHERE name ILIKE 'Sunrise%' ORDER BY name")).rows;
 const research=(await db.query("SELECT site_id,requirements,result->'providerErrors' errors,jsonb_array_length(result->'suppliers') supplier_count,created_at FROM vb.supplier_research ORDER BY created_at DESC LIMIT 12")).rows;
 const requests=(await db.query('SELECT provider,endpoint,state,http_status,safe_error,credits_used,created_at FROM vb.sponsor_requests ORDER BY created_at DESC LIMIT 12')).rows;
 const savedKanyakumari=(await db.query("SELECT requirements,result->'suppliers' suppliers,result->'providerErrors' errors,created_at FROM vb.supplier_research WHERE lower(requirements->>'location')='kanyakumari' ORDER BY created_at DESC LIMIT 1")).rows;
 const report={savedKanyakumari,capturedAt:new Date().toISOString(),sites,research,requests,settings:Object.fromEntries(['SPONSOR_LIVE_CALLS_ENABLED','CRUSTDATA_DAILY_REQUEST_LIMIT','OLOSTEP_DAILY_REQUEST_LIMIT','SPONSOR_MAX_REQUESTS_PER_RESEARCH','SPONSOR_MAX_WEBSITES_PER_RESEARCH'].map(k=>[k,env[k]??'default']))};
 fs.mkdirSync('artifacts/conversation-isolation',{recursive:true});fs.writeFileSync('artifacts/conversation-isolation/research-inspection.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
}finally{await db.end();}
