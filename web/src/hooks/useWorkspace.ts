import {consumeWorkspaceEvents} from '../services/workspace-stream.ts';
import {useCallback,useEffect,useRef,useState} from 'react';
import {getApps,initializeApp,type FirebaseOptions} from '@firebase/app';
import {getAuth,initializeAuth,browserSessionPersistence,setPersistence,onAuthStateChanged,signOut,connectAuthEmulator,type Auth,type User} from '@firebase/auth';
import type {Api,Identity,Scope,WorkspaceData,Locale,Draft,Wage,VoiceReply} from '../types/index.ts';
export const emptyData:WorkspaceData={tasks:[],workers:[],questions:[],incidents:[],handovers:[],checklists:[],notifications:[],deliveries:[],summary:{todayTasks:0,activeTasks:0,workers:0,questions:0,attention:0,incomingHandovers:0}};
export interface PublicConfig{authEmulatorUrl?:string;ttsBrowserFallbackEnabled?:boolean;firebase:FirebaseOptions;telegramBotUsername:string}
export class ApiError extends Error{constructor(public code:string,message:string,public voiceReply?:VoiceReply){super(message);}}
export function useWorkspace(){
 const [auth,setAuth]=useState<Auth|null>(null),[user,setUser]=useState<User|null>(null),[boot,setBoot]=useState(true),[config,setConfig]=useState<PublicConfig|null>(null);
 const [identity,setIdentity]=useState<Identity|null>(null),[scope,setScopeState]=useState<Scope|null>(null),[data,setData]=useState<WorkspaceData>(emptyData),[ready,setReady]=useState(false),[error,setErrorValue]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[locale,setLocale]=useState<Locale>('en'),[wages,setWages]=useState<Wage[]>([]),[draft,setDraft]=useState<Draft|null>(null),[online,setOnline]=useState(navigator.onLine);
 const workspaceError=useRef(false);const [errorDetails,setErrorDetails]=useState('');const setError=(code:string,details='')=>{workspaceError.current=false;setErrorValue(code);setErrorDetails(details);};const [liveRevision,setLiveRevision]=useState(0),[liveState,setLiveState]=useState('connecting');const lastCursor=useRef(''),loadRef=useRef<(force?:boolean)=>Promise<void>>(async()=>{});const actorOrganization=useRef('');const recordSites=useRef(new Map<string,string>());const generation=useRef(0),loading=useRef(-1),localeLoaded=useRef(''),savingLocale=useRef(false),localeRevision=useRef(0);
 const scopeEpoch=useRef(0);
 const setScope=(value:Scope|null)=>{const currentOrganization=scope?.organizationId||identity?.principal.organizationId,newOrganization=value?.organizationId||identity?.principal.organizationId;if(currentOrganization&&currentOrganization===newOrganization&&(scope?.siteId||null)===(value?.siteId||null)&&(scope?.facilityId||null)===(value?.facilityId||null))return;scopeEpoch.current++;generation.current++;recordSites.current.clear();setBusy(false);setReady(false);setData(emptyData);setWages([]);setDraft(null);setScopeState(value);try{if(user){if(value)sessionStorage.setItem('vb.scope.v2:'+user.uid,JSON.stringify(value));else sessionStorage.removeItem('vb.scope.v2:'+user.uid);}}catch{/* Server membership remains authoritative. */}};
 useEffect(()=>{let alive=true,off=()=>{};fetch('/api/config',{signal:AbortSignal.timeout(15000)}).then(async r=>{if(!r.ok)throw Error();const c=await r.json() as PublicConfig;if(!alive)return;setConfig(c);const app=getApps().find(app=>app.options.projectId===c.firebase.projectId)||initializeApp(c.firebase,String(c.firebase.projectId));let a:Auth;try{a=initializeAuth(app,{persistence:browserSessionPersistence});}catch{a=getAuth(app);await setPersistence(a,browserSessionPersistence);}if(c.authEmulatorUrl){if(!['localhost','127.0.0.1'].includes(location.hostname)||c.firebase.projectId!=='demo-vaanibandhu-release'||c.authEmulatorUrl!=='http://127.0.0.1:9099')throw Error('Unexpected local authentication configuration');if(!a.emulatorConfig)connectAuthEmulator(a,c.authEmulatorUrl,{disableWarnings:true});}if(!alive)return;setAuth(a);off=onAuthStateChanged(a,u=>{scopeEpoch.current++;generation.current++;setUser(u);setBoot(false);let restored:Scope|null=null;try{const raw=u?sessionStorage.getItem('vb.scope.v2:'+u.uid):null;if(raw){const candidate=JSON.parse(raw);if(/^[a-f0-9-]{36}$/.test(candidate.organizationId)&&[candidate.siteId,candidate.facilityId].every((id:unknown)=>id===null||(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id))))restored=candidate;}}catch{}setScopeState(restored);setBusy(false);recordSites.current.clear();actorOrganization.current='';setIdentity(null);setReady(false);setData(emptyData);setWages([]);setDraft(null);localeLoaded.current='';});}).catch(()=>{setError('WORKSPACE_UNAVAILABLE');setBoot(false);});return()=>{alive=false;off();};},[]);
 useEffect(()=>{const change=()=>setOnline(navigator.onLine);window.addEventListener('online',change);window.addEventListener('offline',change);return()=>{window.removeEventListener('online',change);window.removeEventListener('offline',change);};},[]);
 const api=useCallback<Api>(async<T,>(path:string,options:RequestInit={})=>{
  if((!options.method||options.method==='GET')&&!scope?.siteId&&!scope?.facilityId&&['/conversations','/p1','/workforce','/leave-requests','/wage-allocations','/procurements','/supplier-research','/wages','/summary','/workspace'].includes(path.split('?')[0])&&!path.includes('allSites='))path+=(path.includes('?')?'&':'?')+'allSites=true';
  const epoch=scopeEpoch.current;
  if(!user)throw new ApiError('AUTH_REQUIRED','Sign in');if(!navigator.onLine)throw new ApiError('OFFLINE','Offline');
  const controller=new AbortController();const abort=()=>controller.abort();options.signal?.addEventListener('abort',abort,{once:true});if(options.signal?.aborted)controller.abort();let timeout:ReturnType<typeof setTimeout>;const deadline=new Promise<never>((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject(new ApiError('REQUEST_TIMEOUT','The request timed out. Review the current state before retrying.'));},path.startsWith('/voice/')?90000:30000);});
  try{return await Promise.race([(async()=>{
  let body:any;try{body=typeof options.body==='string'?JSON.parse(options.body):null;}catch{}const recordId=/^\/(?:tasks|actions)\/([a-f0-9-]{36})/.exec(path)?.[1]||body?.taskId||body?.payload?.taskId||body?.requestId||body?.focus?.taskId||(body?.kind==='task'?body?.id:undefined);const routeSite=recordId?recordSites.current.get(recordId):undefined;const token=await user.getIdToken();const headers:Record<string,string>={Authorization:'Bearer '+token,...(scope?{'X-Organization-Id':scope.organizationId,...(scope.siteId?{'X-Site-Id':scope.siteId}:{}),...(scope.facilityId?{'X-Facility-Id':scope.facilityId}:{})}:{}),...(options.body&&!(options.body instanceof FormData)?{'Content-Type':'application/json'}:{}),...(routeSite?{'X-Site-Id':routeSite,'X-Organization-Id':scope?.organizationId||actorOrganization.current}:{}),...options.headers as Record<string,string>};
  if(body&&['/voice/read','/voice/content','/voice/turn'].includes(path))options={...options,body:JSON.stringify({...body,allSites:!scope?.siteId&&!scope?.facilityId})};
  const response=await fetch('/api'+path,{...options,headers,signal:controller.signal});if(!response.ok){const error=await response.json().catch(()=>({}));throw new ApiError(error.code||'REQUEST_FAILED',error.message||'Request failed',error.voiceReply);}
  const value=(/^(audio|image)\//.test(response.headers.get('content-type')||'')?await response.blob():await response.json());if(epoch!==scopeEpoch.current)throw new ApiError('SCOPE_CHANGED','The workspace changed.');if(value?.id&&value.site_id)recordSites.current.set(value.id,value.site_id);if(routeSite)for(const row of [...(value?.messages||[]),...(value?.requests||[])])recordSites.current.set(row.id,routeSite);return value as T;
  })(),deadline]);}finally{clearTimeout(timeout!);options.signal?.removeEventListener('abort',abort);}

 },[user,scope]);
 const pendingRefresh=useRef(false),loadPromise=useRef<Promise<void>|null>(null);
 const load=useCallback(async(force=false)=>{
  if(!user)return;const id=generation.current;
  if(loading.current===id){if(force)pendingRefresh.current=true;return loadPromise.current||undefined;}
  loading.current=id;pendingRefresh.current=false;
  const work=(async()=>{try{for(let pass=0;pass<2;pass++){
   pendingRefresh.current=false;const localeTicket=localeRevision.current;
   const snapshot=await api<{identity:Identity;data:WorkspaceData;changeToken:string}>('/workspace?allSites='+(!scope?.siteId&&!scope?.facilityId));
   if(id!==generation.current)return;const me=snapshot.identity;actorOrganization.current=me.principal.organizationId;setIdentity(me);
   if(!savingLocale.current&&localeTicket===localeRevision.current){setLocale(me.principal.locale);localeLoaded.current=user.uid;}
   if(snapshot.changeToken)lastCursor.current=snapshot.changeToken;
   for(const task of snapshot.data.tasks)if(task.site_id)recordSites.current.set(task.id,task.site_id);
   setData(snapshot.data);setLiveRevision(v=>v+1);setReady(true);if(workspaceError.current)setError('');
   if(!pendingRefresh.current)break;
  }}catch(e){if(id===generation.current){setError(e instanceof ApiError?e.code:'REQUEST_FAILED');workspaceError.current=true;if(e instanceof ApiError)setErrorDetails(e.message);if(e instanceof ApiError&&['SCOPE_FORBIDDEN','ENROLLMENT_REQUIRED','INVALID_TOKEN','AUTH_REQUIRED'].includes(e.code)){setReady(false);setIdentity(null);setData(emptyData);setScopeState(null);try{sessionStorage.removeItem('vb.scope.v2:'+user.uid);}catch{}}}}
  finally{if(loading.current===id){loading.current=-1;loadPromise.current=null;if(pendingRefresh.current&&id===generation.current){pendingRefresh.current=false;queueMicrotask(()=>void loadRef.current(true));}}}})();
  loadPromise.current=work;return work;
 },[user,api,scope]);
 useEffect(()=>{generation.current++;setReady(false);setData(emptyData);setDraft(null);setWages([]);void load();const timer=setInterval(()=>{if(document.visibilityState==='visible')void load();},20000);return()=>clearInterval(timer);},[load]);
 loadRef.current=load;
 useEffect(()=>{if(!user||!identity?.principal.id)return;const controller=new AbortController();let stopped=false,timer:ReturnType<typeof setTimeout>|undefined;
  const connect=async()=>{if(stopped)return;setLiveState('connecting');try{await consumeWorkspaceEvents(user,scope,controller.signal,(event,cursor)=>{if(stopped)return;if(event==='ready'||event==='invalidate'){setLiveState('connected');if(event==='ready'&&!lastCursor.current&&cursor){lastCursor.current=cursor;return;}if(cursor&&cursor!==lastCursor.current){lastCursor.current=cursor;void loadRef.current(true);}}if(event==='reconnect')setLiveState('reconnecting');});}catch{if(!stopped)setLiveState('reconnecting');}if(!stopped)timer=setTimeout(()=>void connect(),400);};void connect();return()=>{stopped=true;controller.abort();if(timer)clearTimeout(timer);};
 },[user,scope,identity?.principal.id]);
 useEffect(()=>{document.documentElement.lang=locale;},[locale]);
 const run=useCallback(async(work:()=>Promise<void>)=>{const epoch=scopeEpoch.current;setBusy(true);setError('');try{await work();}catch(e){if(epoch===scopeEpoch.current)setError(e instanceof ApiError?e.code:'REQUEST_FAILED',e instanceof ApiError?e.message:'');}finally{if(epoch===scopeEpoch.current)setBusy(false);}},[]);
 const stage=async(type:string,payload:Record<string,unknown>,siteId?:string)=>{let created:Draft|null=null;await run(async()=>{const action=await api<Draft>('/actions',{method:'POST',...(siteId?{headers:{'X-Site-Id':siteId}}:{}),body:JSON.stringify({actionType:type,payload})});created=action;setDraft({...action,confirmationKey:crypto.randomUUID()});});return created;};
 const confirm=async()=>{if(!draft)return;await run(async()=>{const result=await api<{record?:any;recordType?:string}>('/actions/'+draft.id+'/confirm',{method:'POST',headers:{'Idempotency-Key':draft.confirmationKey||('manual:'+draft.id)},body:JSON.stringify({version:draft.version,payloadHash:draft.payload_hash})});setDraft(null);setNotice('saved');await load(true);});};
 const cancel=async()=>{if(!draft)return;await run(async()=>{try{await api('/actions/'+draft.id+'/cancel',{method:'POST'});}catch(error){if(!(error instanceof ApiError&&error.code==='DRAFT_NOT_FOUND'))throw error;}setDraft(null);await load(true);});};
 const [wageState,setWageState]=useState<'loading'|'refreshing'|'ready'|'error'>('loading'),[wageError,setWageError]=useState(''),[wageRetry,setWageRetry]=useState(0);
 const loadWages=()=>{setWageRetry(v=>v+1);return Promise.resolve();};
 useEffect(()=>{if(!ready||!identity||identity.principal.role==='hospital')return;let alive=true;const controller=new AbortController(),ticket=scopeEpoch.current;
  setWageState(current=>current==='ready'?'refreshing':'loading');setWageError('');
  void api<Wage[]>('/wages',{signal:controller.signal}).then(rows=>{if(alive&&ticket===scopeEpoch.current){setWages(rows);setWageState('ready');}}).catch(e=>{if(alive&&ticket===scopeEpoch.current){setWageError(e instanceof ApiError?e.code:'REQUEST_FAILED');setWageState('error');}});
  return()=>{alive=false;controller.abort();};
 },[ready,api,identity?.principal.id,liveRevision,wageRetry]);
 const logout=()=>{scopeEpoch.current++;generation.current++;setBusy(false);if(auth)void signOut(auth);};
 return {wageState,wageError,allSites:!scope?.siteId&&!scope?.facilityId,liveState,liveRevision,auth,user,boot,config,identity,scope,setScope,data,ready,error,errorDetails,setError,busy,notice,setNotice,locale,setLocale,api,load,run,stage,draft,setDraft,confirm,cancel,wages,loadWages,online,logout};
}
export type Workspace=ReturnType<typeof useWorkspace>;
