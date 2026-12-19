import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import pg from 'pg';
import {prepareArtifactOutput} from '../security/artifact-output.ts';
const root=path.resolve('artifacts/production-release-20261213'),profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json'))),url=new URL(profile.DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.port!=='65434'||url.pathname!=='/vb_release_20261213'||url.username!=='postgres')throw Error('Owned local release database required');
const tag=process.argv[2];if(!tag||!/^bulk-\d{3}$/.test(tag))throw Error('Completed full batch required');
const batch=path.join(root,'batches',tag),state=JSON.parse(fs.readFileSync(path.join(batch,'process.json')));
if(state.status!=='exited')throw Error('Preserve the running full fixture');
const fixture=JSON.parse(fs.readFileSync(path.join(batch,'workspace/artifacts/demo-fixtures.json'))),output=prepareArtifactOutput(path.join(root,'directory-policy-comparison-'+Date.now()));
const scopeSite="nullif(current_setting('app.site_id',true),'')::uuid",scoped=`organization_id=vb.scope_org() AND site_id=${scopeSite}`;
const contractor=`(SELECT vb.site_role(vb.scope_org(),${scopeSite},'contractor'))`,worker=`(SELECT vb.site_role(vb.scope_org(),${scopeSite},'worker'))`;
const policies=[{table:'worker_profiles',name:'workers_scoped',candidate:`(${scoped}) AND (${contractor} OR (user_id=vb.actor() AND ${worker}))`},{table:'site_memberships',name:'site_membership_self',candidate:`user_id=vb.actor() OR ((${scoped}) AND ${contractor})`}];
const report={at:new Date().toISOString(),scope:'Rollback-only synthetic actor/status fixtures;evaluate original and candidate policy truth values without changing any policy;no persistent data,auth cache or provider use',cases:[],verified:false};
const admin=new pg.Client({connectionString:url.href,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')}});
try{
 await admin.connect();await admin.query('BEGIN');
 const fn=(await admin.query("SELECT prosrc FROM pg_proc WHERE oid='vb.site_role(uuid,uuid,text)'::regprocedure")).rows[0].prosrc;
 const migration=fs.readFileSync('supabase/migrations/20261205132522_active_identity_authorization.sql','utf8'),expected=/create or replace function vb\.site_role[\s\S]*?as \$\$([\s\S]*?)\$\$;/i.exec(migration)?.[1];
 if(!expected||fn.trim().replaceAll('\r\n','\n')!==expected.trim().replaceAll('\r\n','\n'))throw Error('Scope-role definition changed;reprove the equivalence');
 report.policies=policies;
 for(const policy of policies){
  policy.metadata=(await admin.query("SELECT pg_get_expr(p.polqual,p.polrelid) original,p.polpermissive,p.polcmd,ARRAY(SELECT rolname::text FROM pg_roles WHERE oid=ANY(p.polroles)) roles,c.relrowsecurity,c.relforcerowsecurity FROM pg_policy p JOIN pg_class c ON c.oid=p.polrelid WHERE p.polrelid=$1::regclass AND p.polname=$2",['vb.'+policy.table,policy.name])).rows[0];
  if(!policy.metadata?.relrowsecurity||!policy.metadata.relforcerowsecurity||policy.metadata.polcmd!=='r'||JSON.stringify(policy.metadata.roles)!=='["vb_runtime"]')throw Error('Unexpected existing policy boundary');
 }
 const check=async(label,key,org,site)=>{
  const actor=key?fixture.users.find(user=>user.key===key):null;if(key&&!actor)throw Error('Fixture actor unavailable');
  await admin.query("SELECT set_config('app.actor_id',$1,true),set_config('app.firebase_uid',$2,true),set_config('app.organization_id',$3,true),set_config('app.site_id',$4,true),set_config('app.facility_id','',true),set_config('app.service','false',true)",[actor?.userId||'',actor?.firebaseUid||'',org||'',site||'']);
  const row={label,actor:key||'none',tables:[]};
  for(const policy of policies){const result=(await admin.query(`SELECT count(*)::int compared,count(*) FILTER(WHERE (${policy.metadata.original}) IS TRUE)::int old_allowed,count(*) FILTER(WHERE (${policy.candidate}) IS TRUE)::int new_allowed,count(*) FILTER(WHERE ((${policy.metadata.original}) IS TRUE) IS DISTINCT FROM ((${policy.candidate}) IS TRUE))::int mismatches FROM vb.${policy.table} WHERE organization_id=ANY($1::uuid[])`,[[fixture.organizationId,fixture.otherOrganizationId]])).rows[0];row.tables.push({table:policy.table,...result});}
  report.cases.push(row);
 };
 for(const key of ['contractor','asha','hospital','other-contractor']){
  await check(key+'-main',key,fixture.organizationId,fixture.siteId);await check(key+'-other',key,fixture.otherOrganizationId,fixture.otherSiteId);await check(key+'-cross-site',key,fixture.organizationId,fixture.otherSiteId);await check(key+'-no-site',key,fixture.organizationId,null);
 }
 await check('unknown-site','contractor',fixture.organizationId,randomUUID());await check('no-actor',null,fixture.organizationId,fixture.siteId);await check('no-organization','contractor',null,fixture.siteId);
 const owner=fixture.users.find(user=>user.key==='contractor'),target=fixture.users.find(user=>user.key==='asha');
 for(const status of ['disabled']){
  await admin.query('SAVEPOINT identity_state');await admin.query('UPDATE vb.users SET status=$1 WHERE id=$2',[status,owner.userId]);await check('viewer-'+status,'contractor',fixture.organizationId,fixture.siteId);await admin.query('ROLLBACK TO SAVEPOINT identity_state');
 }
 for(const status of ['pending','revoked']){
  await admin.query('SAVEPOINT membership_state');await admin.query("UPDATE vb.site_memberships SET status=$1 WHERE organization_id=$2 AND site_id=$3 AND user_id=$4 AND role='contractor'",[status,fixture.organizationId,fixture.siteId,owner.userId]);await check('viewer-site-'+status,'contractor',fixture.organizationId,fixture.siteId);await admin.query('ROLLBACK TO SAVEPOINT membership_state');
  await admin.query('SAVEPOINT target_state');await admin.query("UPDATE vb.site_memberships SET status=$1 WHERE organization_id=$2 AND site_id=$3 AND user_id=$4 AND role='worker'",[status,fixture.organizationId,fixture.siteId,target.userId]);await check('target-site-'+status,'contractor',fixture.organizationId,fixture.siteId);await check('worker-site-'+status,'asha',fixture.organizationId,fixture.siteId);await admin.query('ROLLBACK TO SAVEPOINT target_state');
 }
 await admin.query('SAVEPOINT organization_state');await admin.query("UPDATE vb.organization_memberships SET status='revoked' WHERE organization_id=$1 AND user_id=$2 AND role='contractor'",[fixture.organizationId,owner.userId]);await check('viewer-organization-revoked','contractor',fixture.organizationId,fixture.siteId);await admin.query('ROLLBACK TO SAVEPOINT organization_state');
 const comparisons=report.cases.flatMap(row=>row.tables);report.mismatches=comparisons.reduce((sum,row)=>sum+row.mismatches,0);report.verified=report.mismatches===0&&comparisons.every(row=>row.compared>0)&&report.cases[0].tables[0].old_allowed>0&&report.cases[1].tables[1].old_allowed>0;
 report.policies=policies;if(!report.verified)throw Error('Policy equivalence/positive visibility not established');
 fs.writeFileSync(path.join(output,'candidate.sql'),'DO $directory_policy_initplans$ BEGIN\n'+policies.map(policy=>`ALTER POLICY ${policy.name} ON vb.${policy.table} USING (${policy.candidate});`).join('\n')+'\nEND $directory_policy_initplans$;\n',{flag:'wx'});
}catch(error){report.error={code:error.code||error.name,message:String(error.message).slice(0,200)};process.exitCode=1;}
finally{try{await admin.query('ROLLBACK');}finally{await admin.end();}fs.writeFileSync(path.join(output,'results.json'),JSON.stringify(report,null,2),{flag:'wx'});}
console.log(JSON.stringify({verified:report.verified,cases:report.cases.length,mismatches:report.mismatches,error:report.error,output}));
