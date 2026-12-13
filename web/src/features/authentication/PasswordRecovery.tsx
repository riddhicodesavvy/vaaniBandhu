import {useEffect,useRef,useState,type FormEvent} from 'react';
import {sendPasswordResetEmail,type Auth} from '@firebase/auth';
import type {Locale} from '../../types/index.ts';
import {copy} from '../../i18n-v2.ts';
import {passwordRecoveryCopy} from './password-recovery-copy.ts';
export function PasswordRecovery({auth,locale,initialEmail,onBack}:{auth:Auth|null;locale:Locale;initialEmail:string;onBack:()=>void}){
 const c=copy(locale),t=passwordRecoveryCopy[locale],heading=useRef<HTMLHeadingElement>(null);
 const [email,setEmail]=useState(initialEmail),[busy,setBusy]=useState(false),[sent,setSent]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{heading.current?.focus();},[]);
 const submit=async(event:FormEvent)=>{
  event.preventDefault();if(!auth||busy)return;setBusy(true);setFailed(false);
  try{auth.languageCode=locale;await sendPasswordResetEmail(auth,email.trim());setSent(true);}
  catch(error){if((error as {code?:string}).code==='auth/user-not-found')setSent(true);else setFailed(true);}
  finally{setBusy(false);}
 };
 return <main className="login-shell"><section className="login-card"><h1 ref={heading} tabIndex={-1}>{t.title}</h1><p>{sent?t.sentHint:t.hint}</p>{sent?<p className="notice" role="status">{t.sent}</p>:<form onSubmit={event=>void submit(event)}><label>{c.email}<input name="email" type="email" autoComplete="email" required value={email} onChange={event=>setEmail(event.target.value)} spellCheck={false}/></label>{failed&&<p role="alert">{t.failed}</p>}<button className="primary" disabled={!auth||busy}>{busy?c.processing:t.send}</button></form>}<button className="secondary" onClick={onBack}>{c.signIn}</button></section></main>;
}
