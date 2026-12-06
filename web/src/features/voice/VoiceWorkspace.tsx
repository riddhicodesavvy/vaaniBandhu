import {AttendanceControls} from '../workspace/AttendancePanel.tsx';
import {useState} from 'react';
import {Check,ChevronDown,Mic,RotateCcw,Send,Square,Volume2,X} from 'lucide-react';
import {VoiceOrb} from '../../components/VoiceOrb.tsx';
import {DraftSummary} from '../../components/ConfirmationSheet.tsx';
import {recordingCopy} from '../workspace/OriginalRecording.tsx';
import {ConversationResults} from './ConversationResults.tsx';
import {workspaceCopy} from './workspace-copy.ts';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import type {Voice} from './useVoice.ts';
import type {Copy} from '../../i18n-v2.ts';

export function VoiceWorkspace({voice,w,c,navigate,procurement=false}:{voice:Voice;w:Workspace;c:Copy;navigate:(screen:string,id?:string)=>void;procurement?:boolean}){
 const [manual,setManual]=useState(false),p=w.identity!.principal,t=workspaceCopy[w.locale];
 const hasTurns=!!(voice.transcript||voice.reply||voice.error||w.draft||voice.turns.length);const active=hasTurns||voice.state!=='ready';
 const states={ready:c.tap,listening:c.listening,transcribing:c.transcribing,understanding:c.understanding,clarifying:c.clarifying,confirming:c.confirming,executing:c.executing,speaking:c.speaking,completed:c.completedState,error:c.errorState};
 const shortcuts=p.role==='contractor'?[['tasks',c.tasks],['workers',c.team],['wages',c.wagesTitle],['workforce',c.pending],['procurement',({en:'Procurement',hi:'खरीद',bn:'সামগ্রী ক্রয়',ta:'பொருள் கொள்முதல்'} as const)[w.locale]]]:p.role==='worker'?[['tasks',c.myWork],['wages',c.wagesTitle],['workforce',({en:'Attendance and leave',hi:'उपस्थिति और छुट्टी',bn:'হাজিরা ও ছুটি',ta:'வருகை மற்றும் விடுப்பு'} as const)[w.locale]],['questions',c.questions]]:[['handovers',c.incoming],['safety',c.reports],['handovers',c.pending],['account',t.history]];
 const recover=voice.error==='MICROPHONE_PERMISSION'?c.micPermission:voice.error==='RECENT_AUTH_REQUIRED'?c.recentAuth:voice.error==='UNSUPPORTED_SPOKEN_LANGUAGE'?t.unsupported:voice.error==='SPOKEN_LANGUAGE_UNCERTAIN'?t.uncertain:voice.errorDetails||t.recovery;
 return <section className={'voice-workspace '+(active?'has-conversation':'is-ready')} aria-label={c.voice} data-state={voice.state} data-interaction-state={voice.state==='ready'&&voice.reply?'answer':voice.state==='confirming'?'review':voice.state}>
  <header className="voice-greeting"><p>{t.greeting}, <span translate="no">{p.displayName}</span></p><h1>{procurement?t.materials:p.role==='contractor'?t.heading:t.help}</h1><p>{p.role==='worker'?`${c.todayCount}: ${new Intl.NumberFormat(w.locale).format(w.data.summary.todayTasks)}`:p.role==='hospital'?c.noDispatch:t.hint}</p></header>
  {!hasTurns&&<div className="central-orb"><div className="voice-wave" aria-hidden="true">{Array.from({length:19},(_,i)=><i key={i} style={{height:12+(i*17%42)}}/>)}</div><VoiceOrb state={voice.state} level={voice.level} onClick={()=>void voice.record()} label={voice.state==='listening'?c.stop:c.tap}/><div className="voice-wave" aria-hidden="true">{Array.from({length:19},(_,i)=><i key={i} style={{height:12+((18-i)*17%42)}}/>)}</div></div>}
  {!hasTurns&&<p className="voice-state" role="status">{states[voice.state]}</p>}
  {!active&&<nav className="voice-shortcuts" aria-label={t.menu}>{shortcuts.map(([screen,title],i)=><button key={screen+i} onClick={()=>navigate(screen)}><span aria-hidden="true"/>{title}</button>)}</nav>}
  <div className="conversation-thread" aria-live="polite">
   {voice.turns.filter(turn=>turn.reply!==voice.reply).map(turn=><div className="past-turn" key={turn.id}>{turn.transcript&&<section className="conversation-turn user-turn"><p>{turn.transcript}</p></section>}<section className="conversation-turn assistant-turn"><p>{turn.reply.replyText}</p></section><ConversationResults voice={{...voice,reply:turn.reply}} w={w} c={c} navigate={navigate}/></div>)}
   {voice.transcript&&<section className="conversation-turn user-turn"><span className="sr-only">{c.heard}</span><p>{voice.transcript}</p></section>}
   {voice.error?<div className="error voice-recovery" role="alert"><p>{recover}</p><button className="secondary" onClick={()=>{setManual(true);voice.setText(voice.transcript);}}>{t.manual}</button></div>:voice.reply?.replyText&&<section className="conversation-turn assistant-turn"><p>{voice.reply.replyText}</p></section>}
   {voice.reply?.sourceText&&<details className="source-panel"><summary>{c.source}</summary><p>{voice.reply.sourceText}</p></details>}
   <ConversationResults {...{voice,w,c,navigate}}/>
   {w.draft&&(!procurement||['create_material','adjust_material','approve_procurement','reject_procurement','cancel_procurement'].includes(w.draft.action_type))&&<section className="conversation-review"><DraftSummary draft={w.draft} tasks={w.data.tasks} workers={w.data.workers} c={c} locale={w.locale} timezone={p.timezone||'Asia/Kolkata'}/><div className="two-actions"><button className="primary" disabled={['transcribing','understanding','executing','listening'].includes(voice.state)} onClick={()=>void voice.send(({en:'yes',hi:'हाँ',bn:'হ্যাঁ',ta:'ஆம்'} as const)[w.locale])}><Check aria-hidden="true"/>{c.confirm}</button><button className="secondary" onClick={()=>void voice.cancel()}><X aria-hidden="true"/>{c.cancel}</button></div></section>}
   {w.draft&&procurement&&!['create_material','adjust_material','approve_procurement','reject_procurement','cancel_procurement'].includes(w.draft.action_type)&&<section className="conversation-review" role="status"><p>{c.pending}: {w.draft.action_type.replaceAll('_',' ')}</p><div className="two-actions"><button className="secondary" onClick={()=>navigate('home')}>{c.details}</button><button className="secondary" onClick={()=>void voice.cancel()}><X aria-hidden="true"/>{c.cancel}</button></div></section>}
   {voice.blocked&&!voice.error&&voice.reply?.actionStatus!=='failed'&&<p className="audio-warning" role="status">{t.audio}</p>}
  </div>
  {hasTurns&&<div className="conversation-microphone"><VoiceOrb small state={voice.state} level={voice.level} onClick={()=>void voice.record()} label={voice.state==='listening'?c.stop:c.tap}/><p className="voice-state" role="status">{states[voice.state]}</p></div>}
  {voice.reply&&<div className="voice-tools"><button className="secondary" disabled={!voice.reply.audioRef&&!voice.reply.speechTicket} onClick={voice.repeat}><Volume2 aria-hidden="true"/>{c.listenAgain}</button>{voice.speechState==='speaking'&&<button className="secondary" onClick={voice.stopAudio}><Square aria-hidden="true"/>{c.stopAudio}</button>}<button className="text-button" onClick={()=>{void voice.correct();setManual(true);}}><RotateCcw aria-hidden="true"/>{c.correct}</button></div>}
   <div className="conversation-links"><button className="text-button" onClick={()=>navigate('account')}>{t.history}</button><button className="text-button" onClick={()=>setManual(v=>!v)}>{t.manual}<ChevronDown size={14}/></button><button className="text-button" onClick={()=>navigate('account')}>{t.settings}</button>{active&&<button className="text-button" onClick={()=>void voice.launch({},null)}>{t.new}</button>}</div>
  {manual&&<form className="voice-input" onSubmit={e=>{e.preventDefault();if(voice.text.trim())void voice.send(voice.text);}}><label htmlFor="voice-text">{t.manual}</label><div><input autoFocus id="voice-text" value={voice.text} onChange={e=>voice.setText(e.target.value)} maxLength={2000} autoComplete="off"/><button className="icon-button" type="submit" aria-label={c.send} disabled={!voice.text.trim()||['transcribing','understanding','executing','listening'].includes(voice.state)}><Send aria-hidden="true"/></button></div></form>}
  {p.role==='worker'&&<AttendanceControls w={w} voice={voice}/>}
  <details className="voice-options"><summary>{c.voicePreferences}</summary><button className="secondary" onClick={voice.toggleContinuous}><Mic aria-hidden="true"/>{voice.continuous?c.stopConversation:c.startConversation}</button><label className="recording-consent"><input type="checkbox" checked={voice.retainOriginal} onChange={e=>voice.setRetainOriginal(e.target.checked)}/>{recordingCopy[w.locale].consent}</label><p className="muted">{c.privacy}</p></details>
  {p.role==='worker'&&<button className="emergency-control" onClick={()=>navigate('safety')}>{c.sos}</button>}
 </section>;
}
