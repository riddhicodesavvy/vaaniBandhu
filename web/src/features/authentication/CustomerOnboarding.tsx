import {useState,type FormEvent} from 'react';
import {sendEmailVerification} from '@firebase/auth';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {useCustomerOnboarding} from '../../hooks/useCustomerOnboarding.ts';
import {ApiError} from '../../hooks/useWorkspace.ts';
import {copy} from '../../i18n-v2.ts';
import {LanguageSelector} from '../../components/LanguageSelector.tsx';
import {onboardingCopy,onboardingGuidance} from './onboarding-copy.ts';
export function CustomerOnboarding({w,state}:{w:Workspace;state:ReturnType<typeof useCustomerOnboarding>}){
 const c=copy(w.locale),t=onboardingCopy[w.locale],[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[error,setError]=useState(''),[existing,setExisting]=useState(false);
 const [requestKey]=useState(()=>{const name='vb.workspace-setup:'+w.user!.uid;try{const prior=sessionStorage.getItem(name);if(prior&&/^[a-f0-9-]{36}$/.test(prior))return prior;const key=crypto.randomUUID();sessionStorage.setItem(name,key);return key;}catch{return crypto.randomUUID();}});
 const verify=async()=>{if(!w.user)return;setBusy(true);setError('');try{if(w.auth)w.auth.languageCode=w.locale;await sendEmailVerification(w.user);setSent(true);}catch{setError(t.failed);}finally{setBusy(false);}};
 const refresh=async()=>{if(!w.user)return;setBusy(true);setError('');try{await w.user.reload();await w.user.getIdToken(true);state.refresh();}catch{setError(t.failed);}finally{setBusy(false);}};
 const submit=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();const form=new FormData(event.currentTarget);setBusy(true);setError('');
  const get=(key:string)=>String(form.get(key)||'').trim();
  try{
   const created=await w.api<{organizationId:string;siteId:string}>('/onboarding/workspace',{method:'POST',headers:{'Idempotency-Key':requestKey},body:JSON.stringify({displayName:get('displayName'),organizationName:get('organizationName'),locale:w.locale,site:{name:get('siteName'),address:get('address'),city:get('city'),state:get('state'),country:get('country'),timezone:get('timezone')},noticeVersion:state.status!.noticeVersion,acknowledged:form.get('acknowledged')==='on'})});
   w.setScope({organizationId:created.organizationId,organizationName:get('organizationName'),siteId:created.siteId,facilityId:null,role:'contractor',name:get('siteName'),timezone:get('timezone')});
   await w.load(true);
  }catch(value){const conflict=value instanceof ApiError&&value.code==='WORKSPACE_ALREADY_EXISTS';setExisting(conflict);setError(conflict?t.existing:t.failed);}finally{setBusy(false);}
 };
 const status=state.status;
 return <main className="enrollment-shell"><section className="enrollment-card"><LanguageSelector locale={w.locale} onChange={w.setLocale} label={c.language}/>{state.loading?<><h1>{t.workspace}</h1><p role="status">{c.loading}</p></>:state.failed?<><h1>{t.workspace}</h1><p role="alert">{t.failed}</p><button className="primary" onClick={state.refresh}>{c.retry}</button></>:status?.state==='email_verification_required'&&status.canCreateWorkspace?<><h1>{t.verify}</h1><p>{w.user?.email}</p><p>{t.verifyHint}</p>{sent&&<p role="status">{t.sent}</p>}<button className="primary" disabled={busy} onClick={()=>void verify()}>{busy?c.processing:t.send}</button><button className="secondary" disabled={busy} onClick={()=>void refresh()}>{t.verified}</button></>:status?.state==='workspace_required'&&status.canCreateWorkspace?<><h1>{t.workspace}</h1><p>{t.pilot}</p><form onSubmit={event=>void submit(event)}><fieldset disabled={busy}><p className="muted">{onboardingGuidance[w.locale].site}</p>{(['displayName','organizationName','siteName','address','city','state','country','timezone'] as const).map((key,index)=><label key={key}>{t.labels[index]}<input name={key} required={key!=='address'} maxLength={key==='address'?500:key==='displayName'?120:key==='timezone'?80:['city','state','country'].includes(key)?100:160} autoComplete={key==='displayName'?'name':'off'} defaultValue={key==='timezone'?Intl.DateTimeFormat().resolvedOptions().timeZone:key==='country'?'India':''}/></label>)}<p>{t.notice}</p><label className="setup-consent"><input name="acknowledged" type="checkbox" required/>{t.ack}</label><button className="primary">{busy?c.processing:t.create}</button></fieldset></form></>:<><h1>{t.workspace}</h1><p role="status">{status?.state==='membership_pending'?t.pending:status?.state==='enrolled'?t.existing:t.unavailable}</p>{status?.state==='enrolled'&&<button className="primary" onClick={()=>void w.load(true)}>{t.open}</button>}</>}{error&&<p role="alert">{error}</p>}{existing&&<button className="primary" onClick={()=>void w.load(true)}>{t.open}</button>}<button className="secondary" onClick={w.logout}>{c.signOut}</button></section></main>;
}
