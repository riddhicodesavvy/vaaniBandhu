import type {Request,Response,NextFunction} from 'express';
import {z} from 'zod';
import {verifyFirebaseIdToken} from '../infra/firebase-admin.ts';
import {acquireConnection,type Principal} from './db.ts';
import {AppError} from './errors.ts';
import {assertLocalDemoEnvironment,assertLocalDemoRequest} from './local-demo-guard.ts';
export type Scope={organizationId:string;siteId:string|null;facilityId:string|null;role:Principal['role'];organizationName?:string;name?:string;timezone?:string};
declare module 'express-serve-static-core' {interface Request {principal:Principal;scopes:Scope[];requestId:string;}}
export type AuthenticatedRequest=Request;
const uuid=z.uuid();
const principalCache=new Map<string,{expiresAt:number;value:{principal:Principal;scopes:Scope[]}}>();
export function invalidatePrincipalCache(firebaseUid?:string){
 if(!firebaseUid){principalCache.clear();return;}
 for(const key of principalCache.keys())if(key.startsWith(firebaseUid+':'))principalCache.delete(key);
}
export async function resolvePrincipal(firebaseUid:string,authTime:number,requested:{organizationId?:string;siteId?:string;facilityId?:string}={}){
 assertLocalDemoEnvironment(firebaseUid);
 for(const value of Object.values(requested))if(value&&!uuid.safeParse(value).success)throw new AppError(400,'INVALID_SCOPE','Invalid scope selector.');
 const cacheKey=!process.env.VITEST?[firebaseUid,requested.organizationId||'',requested.siteId||'',requested.facilityId||''].join(':'):'';
 if(cacheKey){
  const cached=principalCache.get(cacheKey);
  if(cached&&cached.expiresAt>Date.now()){
   return {principal:{...cached.value.principal,authTime},scopes:cached.value.scopes};
  }
 }
 const db=await acquireConnection();
 try{
  await db.query('BEGIN');
  await db.query("SELECT set_config('app.firebase_uid',$1,true),set_config('app.actor_id','',true),set_config('app.organization_id','',true),set_config('app.service','false',true)",[firebaseUid]);
  const user=(await db.query("SELECT id,locale,status FROM vb.users WHERE firebase_uid=$1",[firebaseUid])).rows[0];
  if(!user||user.status!=='active')throw new AppError(403,'ENROLLMENT_REQUIRED','This account needs an approved site or facility membership.');
  await db.query("SELECT set_config('app.actor_id',$1,true)",[user.id]);
  const [sitesRes,facilitiesRes]=await Promise.all([
   db.query("SELECT s.organization_id,s.site_id,s.role FROM vb.site_memberships s JOIN vb.organization_memberships o USING(organization_id,user_id,role) WHERE s.user_id=$1 AND s.status='active' AND o.status='active'",[user.id]),
   db.query("SELECT f.organization_id,f.facility_id,f.role FROM vb.facility_memberships f JOIN vb.organization_memberships o USING(organization_id,user_id,role) WHERE f.user_id=$1 AND f.status='active' AND o.status='active'",[user.id])
  ]);
  const sites=sitesRes.rows,facilities=facilitiesRes.rows;
  const scopes:Scope[]=[];
  const rawScopes:Scope[]=[...sites.map(row=>({organizationId:row.organization_id,siteId:row.site_id,facilityId:null,role:row.role})),...facilities.map(row=>({organizationId:row.organization_id,siteId:null,facilityId:row.facility_id,role:row.role}))];
  const directory=(await db.query('SELECT * FROM vb.authorized_workspace_directory()')).rows;
  for(const row of directory){const scope=rawScopes.find(s=>s.organizationId===row.organization_id&&s.siteId===row.site_id&&s.facilityId===row.facility_id&&s.role===row.role);if(scope){scope.name=row.name;scope.organizationName=row.organization_name;scope.timezone=row.timezone;scopes.push(scope);}}
  for(const scope of rawScopes)if(!scopes.includes(scope))scopes.push(scope);
  const chosen=scopes.find(scope=>(!requested.organizationId||scope.organizationId===requested.organizationId)&&(!requested.siteId||scope.siteId===requested.siteId)&&(!requested.facilityId||scope.facilityId===requested.facilityId));
  if(!chosen)throw new AppError(403,'SCOPE_FORBIDDEN','No active membership grants access to this scope.');
  await db.query("SELECT set_config('app.organization_id',$1,true),set_config('app.site_id',$2,true),set_config('app.facility_id',$3,true)",[chosen.organizationId,chosen.siteId||'',chosen.facilityId||'']);
  const row=directory.find(r=>r.organization_id===chosen.organizationId&&r.site_id===chosen.siteId&&r.facility_id===chosen.facilityId&&r.role===chosen.role),profile={displayName:row?.display_name},timezone=row?.timezone;
  await db.query('COMMIT');
  const resolved={principal:{id:user.id,firebaseUid,...chosen,displayName:profile?.displayName||'Team member',timezone:timezone||'Asia/Kolkata',locale:user.locale,authTime} as Principal,scopes};
  if(cacheKey){
   if(principalCache.size>=200)principalCache.clear();
   principalCache.set(cacheKey,{expiresAt:Date.now()+10000,value:resolved});
  }
  return resolved;
 }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
export async function authenticate(req:Request,res:Response,next:NextFunction){
 try{
  const authorization=req.header('authorization');
  if(!authorization?.startsWith('Bearer ')||authorization.length>10000)throw new AppError(401,'AUTH_REQUIRED','Sign in to continue.');
  let token;
  try{token=await verifyFirebaseIdToken(authorization.slice(7));}catch{throw new AppError(401,'INVALID_TOKEN','Your session is invalid or expired. Sign in again.');}
  assertLocalDemoRequest(token.uid,req);
  const result=await resolvePrincipal(token.uid,Number(token.auth_time),{organizationId:req.header('x-organization-id'),siteId:req.header('x-site-id'),facilityId:req.header('x-facility-id')});
  Object.assign(req,result);next();
 }catch(error){next(error);}
}
