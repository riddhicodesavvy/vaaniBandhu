import {Check,X} from 'lucide-react';
import {DraftSummary} from '../../components/ConfirmationSheet.tsx';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {Voice} from './useVoice.ts';
import type {Copy} from '../../i18n-v2.ts';
import {AttendanceControls} from '../workspace/AttendancePanel.tsx';
import {onboardingGuidance} from '../authentication/onboarding-copy.ts';
import {workspaceCopy} from './workspace-copy.ts';
export function InactiveWorkspace({w,voice,c,navigate,shortcuts}:{w:Workspace;voice:Voice;c:Copy;navigate:(screen:string)=>void;shortcuts:string[][]}){
 const p=w.identity!.principal,guidance=onboardingGuidance[w.locale],t=workspaceCopy[w.locale];
 return <section className="voice-workspace is-ready" aria-label={c.voice}>
  <header className="voice-greeting"><p>{t.greeting}, <span translate="no">{p.displayName}</span></p><h1>{w.draft?c.review:guidance.manual}</h1>{!w.draft&&<p role="status">{guidance.inactive}</p>}</header>
  {w.draft?<section className="conversation-review" aria-label={c.review} data-testid="manual-action-review">
   <DraftSummary manual draft={w.draft} tasks={w.data.tasks} workers={w.data.workers} c={c} locale={w.locale} timezone={p.timezone||'Asia/Kolkata'}/>
   <div className="two-actions"><button className="primary" disabled={w.busy} onClick={()=>{voice.close();void w.confirm();}}><Check aria-hidden="true"/>{c.confirm}</button><button className="secondary" disabled={w.busy} onClick={()=>{voice.close();void w.cancel();}}><X aria-hidden="true"/>{c.cancel}</button></div>
  </section>:<>
   {p.role==='contractor'&&<div className="pilot-next-step"><p>{guidance.next}</p><button className="primary" onClick={()=>navigate('workers')}>{guidance.team}</button></div>}
   <nav className="voice-shortcuts" aria-label={t.menu}>{shortcuts.map(([screen,title],index)=><button key={screen+index} onClick={()=>navigate(screen)}><span aria-hidden="true"/>{title}</button>)}</nav>
   {p.role==='worker'&&<AttendanceControls w={w} voice={voice}/>}
   <button className="text-button" onClick={()=>navigate('account')}>{t.settings}</button>
  </>}
 </section>;
}
