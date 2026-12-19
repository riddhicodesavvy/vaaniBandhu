import {useEffect,useState} from 'react';
import type {Workspace} from './useWorkspace.ts';
export type OnboardingStatus={state:'email_verification_required'|'workspace_required'|'membership_pending'|'account_unavailable'|'enrolled';canCreateWorkspace:boolean;noticeVersion:string};
export function useCustomerOnboarding(w:Workspace){
 const [result,setResult]=useState<{uid:string;status:OnboardingStatus}|null>(null),[loading,setLoading]=useState(false),[failed,setFailed]=useState(false),[revision,setRevision]=useState(0);
 const needsEnrollmentCheck=!!w.config?.customerOnboardingEnabled&&!!w.user&&!w.ready&&['ENROLLMENT_REQUIRED','SCOPE_FORBIDDEN'].includes(w.error);
 useEffect(()=>{
  setResult(null);setFailed(false);if(!needsEnrollmentCheck){setLoading(false);return;}
  let alive=true;const controller=new AbortController();setLoading(true);
  const uid=w.user!.uid;
  void w.api<OnboardingStatus>('/onboarding/status',{signal:controller.signal}).then(status=>{if(alive)setResult({uid,status});}).catch(()=>{if(alive&&!controller.signal.aborted)setFailed(true);}).finally(()=>{if(alive)setLoading(false);});
  return()=>{alive=false;controller.abort();};
 },[needsEnrollmentCheck,w.user?.uid,w.api,revision]);
 const status=result?.uid===w.user?.uid?result?.status||null:null;
 const active=needsEnrollmentCheck&&status?.state!=='enrolled';
 return {active,status,loading:loading||(active&&!status&&!failed),failed,refresh:()=>setRevision(value=>value+1)};
}
