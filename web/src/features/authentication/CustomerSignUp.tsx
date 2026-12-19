import {useState,type FormEvent} from 'react';
import {createUserWithEmailAndPassword,type Auth} from '@firebase/auth';
import type {Locale} from '../../types/index.ts';
import {copy} from '../../i18n-v2.ts';
import {onboardingCopy,onboardingGuidance} from './onboarding-copy.ts';
export function CustomerSignUp({auth,locale,onBack}:{auth:Auth|null;locale:Locale;onBack:()=>void}){
 const c=copy(locale),t=onboardingCopy[locale],[busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();if(!auth)return;const form=new FormData(event.currentTarget),password=String(form.get('password'));
  if(password!==form.get('confirm')){setError(t.mismatch);return;}setBusy(true);setError('');
  try{await createUserWithEmailAndPassword(auth,String(form.get('email')).trim(),password);}catch{setError(t.signupFailed);}finally{setBusy(false);}
 };
 return <main className="enrollment-shell"><section className="enrollment-card"><h1>{t.signup}</h1><p>{t.signupHint}</p><form onSubmit={event=>void submit(event)}><fieldset disabled={busy}><label>{c.email}<input name="email" type="email" required autoComplete="username" spellCheck={false}/></label><div className="stack"><label>{c.password}<input aria-describedby="signup-password-hint" name="password" type="password" required minLength={12} autoComplete="new-password"/></label><p id="signup-password-hint" className="muted">{onboardingGuidance[locale].password}</p></div><label>{t.confirm}<input name="confirm" type="password" required minLength={12} autoComplete="new-password"/></label>{error&&<p role="alert">{error}</p>}<button className="primary" disabled={!auth}>{busy?c.processing:t.signup}</button></fieldset></form><button className="secondary" onClick={onBack}>{c.signIn}</button></section></main>;
}
