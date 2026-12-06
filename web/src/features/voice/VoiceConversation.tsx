import {recordingCopy} from '../workspace/OriginalRecording.tsx';
import {speechCopy} from './speech-copy.ts';
import {SupplierCards,type ResearchView} from '../procurement/ProcurementScreen.tsx';
import {Volume2,Square,RotateCcw,X,Send,Check,Mic} from 'lucide-react';
import {Sheet} from '../../components/Sheet.tsx';
import {VoiceOrb} from '../../components/VoiceOrb.tsx';
import {DraftSummary} from '../../components/ConfirmationSheet.tsx';
import type {Voice} from './useVoice.ts';
import type {Copy} from '../../i18n-v2.ts';
import type {Draft,Task,Worker,Locale} from '../../types/index.ts';
export function VoiceConversation({voice,c,draft,tasks,workers,onConfirm,locale,timezone}:{locale:Locale;timezone:string;voice:Voice;c:Copy;draft:Draft|null;tasks:Task[];workers:Worker[];onConfirm:()=>void}){
 const labels={ready:c.ready,listening:c.listening,transcribing:c.transcribing,understanding:c.understanding,clarifying:c.clarifying,confirming:c.confirming,executing:c.executing,speaking:c.speaking,completed:c.completedState,error:c.errorState};
 const candidates=Array.isArray(voice.reply?.records)?voice.reply.records.filter((r:unknown):r is Worker=>!!r&&typeof r==='object'&&'display_name'in r&&'trade'in r):[];
 return <Sheet title={c.voice} close={voice.close} closeLabel={c.closeVoice} wide><div className="conversation-orb"><VoiceOrb state={voice.state} level={voice.level} onClick={()=>void voice.record()} label={voice.state==='listening'?c.stop:c.tap}/><div className={'voice-state '+voice.state} role="status" aria-live="polite"><span className="state-dot"/>{labels[voice.state]}</div></div>
 <p role="status" aria-live="polite">{speechCopy[locale][voice.speechState]}</p>
 {voice.teaching&&<p className="notice">{c.safetyPrompt}</p>}
 {voice.transcript&&<section className="transcript"><span>{c.heard}</span><p>{voice.transcript}</p></section>}
 {voice.error&&<div className="error" role="alert">{voice.error==='MICROPHONE_PERMISSION'?c.micPermission:voice.error==='RECENT_AUTH_REQUIRED'?c.recentAuth:voice.error==='AMBIGUOUS_CONFIRMATION'?c.chooseAction:voice.errorDetails||c.genericError}</div>}
 {voice.reply?.replyText&&<section className="voice-response" aria-live="polite"><span className="response-symbol"><Mic aria-hidden="true" size={20}/></span><p>{voice.reply.replyText}</p></section>}
 {voice.reply?.translationStatus==='unavailable_source_fallback'&&<p className="notice">{c.translationUnavailable}</p>}{voice.reply?.sourceText&&<details className="source-panel"><summary>{c.source}</summary><p>{voice.reply.sourceText}</p></details>}
 {voice.blocked&&voice.reply?.speechAvailability?.primaryEnabled===false&&<p className="notice">{speechCopy[locale].disabled}</p>}{voice.blocked&&<p className="notice" role="status">{voice.reply?.audioRef?c.playbackBlocked:c.audioUnavailable}</p>}
 {!!voice.reply?.records&&typeof voice.reply.records==='object'&&'suppliers' in voice.reply.records&&<SupplierCards research={voice.reply.records as ResearchView} locale={locale} choose={(_supplier,index)=>void voice.send('Choose supplier '+(index+1))}/>}
 {Array.isArray(voice.reply?.records)&&voice.reply.records.filter((r:any)=>r?.id&&r.current_revision_id&&Array.isArray(r.assignments)).map((t:Task)=><article className="record-card" key={t.id}><h3>{t.title}</h3><p>{t.location} · {t.assignments.map(a=>a.state.replaceAll('_',' ')).join(', ')}</p><button className="secondary" onClick={()=>{voice.close();location.hash='tasks/'+t.id;}}>{c.details}</button></article>)}
 {Array.isArray(voice.reply?.records)&&voice.reply.records.filter((r:any)=>r?.kind==='site').map((s:any)=><button className="secondary" key={s.id} onClick={()=>void voice.send(s.name)}>{s.name}</button>)}
 {candidates.length>0&&<div className="candidate-list">{candidates.map(w=><button className="secondary" key={w.user_id} onClick={()=>void voice.send(w.display_name+' '+w.trade)}>{w.display_name} · {w.trade}</button>)}</div>}
 {((voice.error==='AVAILABILITY_UNKNOWN'||voice.error==='OUTSIDE_WORK_SHIFT')||(Array.isArray(voice.reply?.records)&&voice.reply.records.some((r:any)=>Array.isArray(r?.reasons)&&(r.reasons.includes('AVAILABILITY_UNKNOWN')||r.reasons.includes('OUTSIDE_WORK_SHIFT'))))||/Work shifts/i.test(voice.reply?.replyText||''))&&<button className="secondary" onClick={()=>{voice.close();location.hash='operations';}}>Open Work shifts</button>}
 {draft&&<><DraftSummary {...{draft,tasks,workers,c,locale,timezone}}/><div className="two-actions"><button className="primary" onClick={onConfirm}><Check aria-hidden="true"/>{c.confirm}</button><button className="secondary" onClick={()=>void voice.cancel()}><X aria-hidden="true"/>{c.cancel}</button></div></>}
 <div className="voice-tools"><button className="secondary" disabled={!voice.reply?.audioRef&&!voice.reply?.speechTicket} onClick={voice.repeat}><Volume2 aria-hidden="true"/>{c.listenAgain}</button><button className="secondary" disabled={!voice.transcript} onClick={()=>void voice.correct()}><RotateCcw aria-hidden="true"/>{c.correct}</button>{['preparing','speaking'].includes(voice.speechState)&&<button className="secondary" onClick={voice.stopAudio}><Square aria-hidden="true"/>{c.stopAudio}</button>}</div>
 <form className="voice-input" onSubmit={e=>{e.preventDefault();if(voice.text.trim())void voice.send(voice.text);}}><label htmlFor="voice-text">{c.type}</label><div><input id="voice-text" value={voice.text} onChange={e=>voice.setText(e.target.value)} maxLength={2000} autoComplete="off"/><button className="icon-button" type="submit" aria-label={c.send} disabled={!voice.text.trim()||['transcribing','understanding','executing','listening'].includes(voice.state)}><Send aria-hidden="true"/></button></div></form>
 <button className={'secondary hands-free '+(voice.continuous?'active':'')} onClick={voice.toggleContinuous}><Mic aria-hidden="true"/>{voice.continuous?c.stopConversation:c.startConversation}</button><label className="recording-consent"><input type="checkbox" checked={voice.retainOriginal} onChange={e=>voice.setRetainOriginal(e.target.checked)}/>{recordingCopy[locale].consent}</label><p className="muted voice-privacy">{c.privacy}</p>
 </Sheet>;
}
