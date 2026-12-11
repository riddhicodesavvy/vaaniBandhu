import {useEffect,useState} from 'react';
import {RotateCcw} from 'lucide-react';
import type {Workspace} from '../../hooks/useWorkspace.ts';

const labels={
 en:{title:'Conversation history',private:'Only your account can view these conversations. Opening a past session is read-only.',open:'Open conversation',empty:'No past conversations recorded yet.',recover:'Recover draft',back:'Return to conversation',imported:'Imported session context; exact turn times are unknown.',details:'Show full message'},
 hi:{title:'बातचीत का इतिहास',private:'ये बातचीत केवल आपके खाते में दिखाई देती हैं। पुरानी बातचीत केवल पढ़ने के लिए है।',open:'बातचीत खोलें',empty:'अभी कोई पिछली बातचीत दर्ज नहीं है।',recover:'ड्राफ्ट बहाल करें',back:'बातचीत पर लौटें',imported:'पुरानी बातचीत से लिया गया; संदेश का सही समय अज्ञात है।',details:'पूरा संदेश देखें'},
 bn:{title:'কথোপকথনের ইতিহাস',private:'এই কথোপকথন শুধু আপনার অ্যাকাউন্টে দেখা যায়। পুরনো কথোপকথন কেবল পড়ার জন্য।',open:'কথোপকথন খুলুন',empty:'এখনও কোনো পুরনো কথোপকথন নেই।',recover:'খসড়া ফেরান',back:'কথোপকথনে ফিরুন',imported:'পুরনো কথোপকথন থেকে নেওয়া; সঠিক সময় অজানা।',details:'সম্পূর্ণ বার্তা দেখুন'},
 ta:{title:'உரையாடல் வரலாறு',private:'இந்த உரையாடல்களை உங்கள் கணக்கு மட்டுமே பார்க்க முடியும். பழைய உரையாடலைப் படிக்க மட்டுமே முடியும்.',open:'உரையாடலைத் திற',empty:'இதுவரை பழைய உரையாடல்கள் இல்லை.',recover:'வரைவை மீட்டெடு',back:'உரையாடலுக்குத் திரும்பு',imported:'முந்தைய உரையாடலிலிருந்து மீட்டது; துல்லியமான நேரம் தெரியவில்லை.',details:'முழுச் செய்தியையும் பார்'}
};

type Session={id:string;site_id?:string;site_name?:string|null;channel:string;updated_at:string;title?:string|null;recoverable?:boolean;operation?:string};
type Message={id:string;role:string;text:string;locale:string;created_at:string;provenance?:string};

export function ConversationHistory({w,navigate,onRecoverDraft}:{w:Workspace;navigate:(screen:string)=>void;onRecoverDraft:(sessionId:string,operation:string)=>void}){
 const c=labels[w.locale],[sessions,setSessions]=useState<Session[]|null>(null),[messages,setMessages]=useState<Message[]|null>(null),[error,setError]=useState(false),[selected,setSelected]=useState('');
 useEffect(()=>{let active=true;setSessions(null);setMessages(null);setSelected('');void w.api<Session[]>('/conversations').then(s=>{if(active)setSessions(s);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[w.api]);
 useEffect(()=>{let active=true;if(!selected){setMessages(null);return;}setMessages(null);setError(false);void w.api<Message[]>('/conversations/'+selected,{headers:{...(sessions?.find(s=>s.id===selected)?.site_id?{'X-Site-Id':sessions!.find(s=>s.id===selected)!.site_id!}:{})}}).then(s=>{if(active)setMessages(s);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[w.api,selected]);
 const date=(v:string)=>new Intl.DateTimeFormat(w.locale,{timeZone:w.identity!.principal.timezone,dateStyle:'medium',timeStyle:'short'}).format(new Date(v));
 const currentSession=sessions?.find(s=>s.id===selected);
 const hasImportedProvenance=!!messages?.some(m=>m.provenance==='legacy_context_exact_turn_time_unknown');
 return <><header className="page-header"><div><h1>{c.title}</h1><p>{c.private}</p></div></header><section className="account-card">{error&&<p role="alert">{w.locale==='en'?'History could not be loaded.':c.title+' — ⚠'}</p>}{sessions&&!sessions.length?<p>{c.empty}</p>:<label>{c.open}<select aria-label={c.open} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">—</option>{sessions?.map(s=><option value={s.id} key={s.id}>{date(s.updated_at)}{s.site_name?` · ${s.site_name}`:''}{s.title?` · ${s.title}`:` · ${s.channel}`}</option>)}</select></label>}{currentSession?.recoverable&&<div className="record-actions"><button className="primary" onClick={()=>onRecoverDraft(currentSession.id,currentSession.operation||'request')}><RotateCcw aria-hidden="true"/>{c.recover}</button></div>}{hasImportedProvenance&&<p className="notice">{c.imported}</p>}{messages?.map(m=><article className="conversation-history-message" key={m.id}><small>{m.role} · {date(m.created_at)} · {m.locale}</small>{m.text.length>220?<><p>{m.text.slice(0,220)}…</p><details><summary>{c.details}</summary><p>{m.text}</p></details></>:<p>{m.text}</p>}</article>)}<div className="record-actions"><button className="secondary" onClick={()=>navigate('home')}>{c.back}</button></div></section></>;
}
