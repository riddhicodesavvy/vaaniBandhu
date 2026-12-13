import pg from 'pg';
import {z} from 'zod';
import {acquireConnection} from './db.ts';
import {AppError,requireCondition} from './errors.ts';
export const workspaceNoticeVersion='workspace-2026-12-13';
export const workspaceSetupSchema=z.object({
 displayName:z.string().trim().min(1).max(120),organizationName:z.string().trim().min(1).max(160),locale:z.enum(['en','hi','bn','ta']),
 site:z.object({name:z.string().trim().min(1).max(160),address:z.string().trim().max(500),city:z.string().trim().min(1).max(100),state:z.string().trim().min(1).max(100),country:z.string().trim().min(1).max(100),timezone:z.string().max(80).refine(value=>{try{new Intl.DateTimeFormat('en',{timeZone:value});return true;}catch{return false;}},'Choose a valid timezone')}).strict(),
 noticeVersion:z.literal(workspaceNoticeVersion),acknowledged:z.literal(true),
}).strict();
export type OnboardingIdentity={uid:string;auth_time:number;email_verified?:boolean;firebase?:{sign_in_provider?:string}};
declare module 'express-serve-static-core' {interface Request {onboardingIdentity?:OnboardingIdentity;}}
const messages={ACCOUNT_ALREADY_ENROLLED:'This account already has a workspace membership. Ask your organization administrator to review access.',ACCOUNT_UNAVAILABLE:'This account or workspace is unavailable. Contact your organization administrator.',WORKSPACE_ALREADY_EXISTS:'A workspace already exists for this account. Reload it before trying again.',EMAIL_VERIFICATION_REQUIRED:'Verify your email address before creating a workspace.',RECENT_AUTH_REQUIRED:'Sign in again before creating a workspace.',INVALID_WORKSPACE_DETAILS:'Review the organization and site details.',ONBOARDING_IDENTITY_REQUIRED:'Use a verified customer account to create a workspace.'} as const;
function mapped(error:unknown){const value=error as {code?:string;message?:string};if(value.code==='P0001'&&value.message&&value.message in messages){const code=value.message as keyof typeof messages;return new AppError(code==='EMAIL_VERIFICATION_REQUIRED'||code==='RECENT_AUTH_REQUIRED'?403:code==='INVALID_WORKSPACE_DETAILS'?422:409,code,messages[code]);}return error;}
const install=async(db:pg.PoolClient,identity:OnboardingIdentity)=>{
 await db.query('BEGIN');
 await db.query("SELECT set_config('app.firebase_uid',$1,true),set_config('app.actor_id','',true),set_config('app.organization_id','',true),set_config('app.site_id','',true),set_config('app.facility_id','',true),set_config('app.service','false',true)",[identity.uid]);
};
export async function customerOnboardingStatus(identity:OnboardingIdentity){
 const db=await acquireConnection();try{
  await install(db,identity);
  const user=(await db.query('SELECT id,status FROM vb.users WHERE firebase_uid=$1',[identity.uid])).rows[0];
  if(!user){await db.query('COMMIT');return {state:identity.email_verified===true?'workspace_required':'email_verification_required',canCreateWorkspace:identity.firebase?.sign_in_provider==='password',noticeVersion:workspaceNoticeVersion};}
  await db.query("SELECT set_config('app.actor_id',$1,true)",[user.id]);
  const memberships=(await db.query("SELECT status FROM vb.organization_memberships WHERE user_id=$1",[user.id])).rows;
  await db.query('COMMIT');
  return {state:user.status!=='active'?'account_unavailable':memberships.some(row=>row.status==='active')?'enrolled':memberships.some(row=>row.status==='pending')?'membership_pending':'account_unavailable',canCreateWorkspace:false,noticeVersion:workspaceNoticeVersion};
 }catch(error){await db.query('ROLLBACK');throw mapped(error);}finally{db.release();}
}
export async function bootstrapContractorWorkspace(identity:OnboardingIdentity,raw:unknown,key:string|undefined,requestId:string){
 requireCondition(identity.email_verified===true&&identity.firebase?.sign_in_provider==='password',403,'EMAIL_VERIFICATION_REQUIRED',messages.EMAIL_VERIFICATION_REQUIRED);
 requireCondition(Number.isFinite(identity.auth_time)&&identity.auth_time<=Date.now()/1000+60&&Date.now()/1000-identity.auth_time<600,403,'RECENT_AUTH_REQUIRED',messages.RECENT_AUTH_REQUIRED);
 const input=workspaceSetupSchema.parse(raw),requestKey=z.uuid().parse(key);
 const db=await acquireConnection();try{
  await install(db,identity);
  await db.query("SELECT set_config('app.onboarding_email_verified','true',true),set_config('app.onboarding_provider','password',true),set_config('app.onboarding_auth_time',$1,true)",[String(identity.auth_time)]);
  const result=(await db.query('SELECT vb.bootstrap_contractor_workspace($1,$2,$3) AS result',[JSON.stringify(input),requestKey,requestId])).rows[0].result;
  await db.query('COMMIT');return result;
 }catch(error){await db.query('ROLLBACK');throw mapped(error);}finally{db.release();}
}
