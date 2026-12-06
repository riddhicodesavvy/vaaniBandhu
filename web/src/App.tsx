import {DesktopNavigation} from './components/DesktopNavigation.tsx';
import {formatPaise} from './services/money.ts';
import {SiteSelector} from './components/SiteSelector.tsx';
import {lazy,Suspense,useEffect,useRef,useState} from 'react';
import {AudioLines,Mic,RefreshCw,X} from 'lucide-react';
import {useWorkspace} from './hooks/useWorkspace.ts';
import {useNavigation} from './hooks/useNavigation.ts';
import {useVoice} from './features/voice/useVoice.ts';
import {VoiceConversation} from './features/voice/VoiceConversation.tsx';
import {Authentication} from './features/authentication/Authentication.tsx';
import {WorkerHome} from './features/worker/WorkerHome.tsx';
import {ContractorHome} from './features/contractor/ContractorHome.tsx';
import {HospitalHome} from './features/hospital/HospitalHome.tsx';
import {BottomNavigation} from './components/BottomNavigation.tsx';
import {LanguageSelector} from './components/LanguageSelector.tsx';
import {ConfirmationSheet} from './components/ConfirmationSheet.tsx';
import {copy} from './i18n-v2.ts';

const WorkforceScreen=lazy(()=>import('./features/workspace/WorkforceScreen.tsx'));
const OperationsScreen=lazy(()=>import('./features/workspace/OperationsScreen.tsx'));
const ProcurementScreen=lazy(()=>import('./features/procurement/ProcurementScreen.tsx'));
const WorkspaceScreens=lazy(()=>import('./features/workspace/WorkspaceScreens.tsx'));
const AccountScreen=lazy(()=>import('./features/account/AccountScreen.tsx').then(module=>({default:module.AccountScreen})));
export function App(){
 const w=useWorkspace(),{screen,recordId,navigate}=useNavigation(),c=copy(w.locale);const [join,setJoin]=useState(false),[autoSpeak,setAutoSpeak]=useState(()=>{try{return localStorage.getItem('vb.voice.v2')!=='off';}catch{return true;}});
 const p=w.identity?.principal;const scopePrefix=(w.scope?.siteId||'all')+':'+(w.user?.uid||'');const voice=useVoice({browserFallbackEnabled:w.config?.ttsBrowserFallbackEnabled===true,api:w.api,locale:w.locale,contextSiteId:w.scope?.siteId||undefined,scopeKey:p?scopePrefix+':'+[p.organizationId,p.siteId||'',p.facilityId||''].join(':'):'pending:'+scopePrefix,onCommit:()=>w.load(true),onDraft:w.setDraft,autoSpeak});
 const prevScreen=useRef({screen,recordId,pid:p?.id});
 useEffect(()=>{const prev=prevScreen.current;prevScreen.current={screen,recordId,pid:p?.id};const initialHydration=prev.screen===screen&&prev.recordId===recordId&&!prev.pid&&!!p?.id;if(!initialHydration)voice.close();document.getElementById('main-content')?.focus();if(screen==='voice'&&p&&(!initialHydration||!voice.open))void voice.launch();},[screen,recordId,p?.id]);
 const speak=()=>{const focus=screen==='tasks'&&recordId?{taskId:recordId}:screen==='handovers'&&recordId?{handoverId:recordId}:{};const matchingDraft=w.draft&&(!recordId||w.draft.payload?.taskId===recordId||w.draft.payload?.handoverId===recordId)?w.draft:null;void voice.launch(focus,matchingDraft);};
 const changeAutoSpeak=(value:boolean)=>{setAutoSpeak(value);try{localStorage.setItem('vb.voice.v2',value?'on':'off');}catch{/* Per-session preference remains usable. */}};
 if(w.boot)return <main className="boot"><AudioLines size={48} aria-hidden="true"/><p>{c.loading}</p></main>;
 if(!w.config&&w.error)return <main className="boot"><p role="alert">{c.genericError}</p><button className="primary" onClick={()=>location.reload()}>{c.retry}</button></main>;
 if(!w.user||join)return <Authentication auth={w.auth} c={c} locale={w.locale} onLocale={w.setLocale} join={join} onCancel={()=>setJoin(false)} onJoin={()=>setJoin(true)} notice={w.notice}/>;
 return <div className="app-shell"><a className="skip-link" href="#main-content" onClick={e=>{e.preventDefault();document.getElementById('main-content')?.focus();}}>{c.skip}</a><header className="topbar"><button className="brand" onClick={()=>navigate('home')} aria-label={'VaaniBandhu · '+c.home}><span className="brand-mark"><AudioLines aria-hidden="true" size={24}/></span><span translate="no">VaaniBandhu</span></button><div className="header-controls">{p?.role!=='worker'&&<LanguageSelector locale={w.locale} onChange={w.changeLocale} label={c.language}/>}<button className="account-shortcut" onClick={()=>navigate('account')} aria-label={c.account}>{p?.displayName.slice(0,1)||'V'}</button></div></header>
 {!w.online&&<p className="offline-banner" role="status">{c.offlineNotice}</p>}
 {w.error&&<div className="error" role="alert"><p>{w.error==='RECENT_AUTH_REQUIRED'?c.recentAuth:w.errorDetails||c.genericError}</p><button className="secondary" onClick={()=>{w.setError('');void w.load(true);}}><RefreshCw aria-hidden="true"/>{c.retry}</button><button className="icon-button" onClick={()=>w.setError('')} aria-label={c.close}><X aria-hidden="true"/></button></div>}
 {w.notice&&<div className="notice" role="status"><p>{c.saved}</p><button className="icon-button" onClick={()=>w.setNotice('')} aria-label={c.close}><X aria-hidden="true"/></button></div>}
 <SiteSelector w={w}/>{p&&<DesktopNavigation role={p.role} locale={w.locale} screen={screen} navigate={navigate} openVoice={speak} c={c}/>}<main id="main-content" className="app-content" tabIndex={-1}>{!w.ready||!p?<div className="boot">{w.error?<><p role="alert">{w.errorDetails||c.genericError}</p><button className="primary" onClick={()=>void w.load(true)}>{c.retry}</button></>:<p>{c.loading}</p>}</div>:<Suspense fallback={<p role="status">{c.loading}</p>}>
 {['home','voice'].includes(screen)&&p.role==='worker'&&<WorkerHome p={{...p,locale:w.locale,name:w.allSites?c.allSites:p.name}} todayCount={w.data.summary.todayTasks} c={c} navigate={navigate} speak={speak}/>}
 {['home','voice'].includes(screen)&&p.role==='contractor'&&<ContractorHome p={{...p,locale:w.locale,name:w.allSites?c.allSites:p.name}} data={w.data} wageSummary={w.wageState==='loading'?c.loading:w.wageState==='error'?(w.wageError==='RECENT_AUTH_REQUIRED'?c.recentAuth:c.wageFailed):!w.wages.length?c.empty:formatPaise(w.wages.reduce((sum,row)=>sum+BigInt(row.earned_paise),0n),w.locale)} c={c} navigate={navigate} speak={speak}/>}
 {['home','voice'].includes(screen)&&p.role==='hospital'&&<HospitalHome p={p} handovers={w.data.handovers} incidents={w.data.incidents} c={c} hear={h=>void voice.read('handover',h.id)} respond={h=>void voice.launch({handoverId:h.id})} acknowledge={h=>void w.stage('handover_event',{handoverId:h.id,expectedVersion:h.version,event:'acknowledge'})} open={h=>navigate('handovers',h.id)}/>}
 {screen==='account'&&<AccountScreen navigate={navigate} w={w} c={c} autoSpeak={autoSpeak} setAutoSpeak={changeAutoSpeak} speak={speak}/>}
 {screen==='operations'&&<OperationsScreen key={p.id+':'+p.organizationId+':'+(w.allSites?'all':p.siteId)+':'+p.facilityId} w={w} navigate={navigate} speak={speak}/>}
 {screen==='workforce'&&<WorkforceScreen voice={voice} key={p.id+':'+p.organizationId+':'+(w.allSites?'all':p.siteId)} w={w} navigate={navigate} speak={speak}/>}
 {screen==='procurement'&&<ProcurementScreen key={p.id+':'+p.organizationId+':'+(w.allSites?'all':p.siteId)} w={w} navigate={navigate} speak={speak}/>}
 {!['home','voice','account','procurement','workforce','operations'].includes(screen)&&<WorkspaceScreens screen={screen} recordId={recordId} w={w} voice={voice} c={c} navigate={navigate}/>}
 </Suspense>}</main>
 <BottomNavigation screen={screen} navigate={navigate} openVoice={speak} c={c}/>{p&&screen!=='home'&&<button className="floating-context-mic icon-button primary" aria-label={c.tap} onClick={speak}><Mic aria-hidden="true"/></button>}
 {w.draft&&!voice.open&&<ConfirmationSheet locale={w.locale} timezone={p?.timezone||'Asia/Kolkata'} error={w.error} errorDetails={w.errorDetails} draft={w.draft} tasks={w.data.tasks} workers={w.data.workers} c={c} busy={w.busy} onConfirm={()=>void w.confirm()} onCancel={()=>void w.cancel()} onVoice={speak}/>}
 {voice.open&&<VoiceConversation locale={w.locale} timezone={p?.timezone||'Asia/Kolkata'} voice={voice} c={c} draft={w.draft} tasks={w.data.tasks} workers={w.data.workers} onConfirm={()=>void voice.send(({en:'yes',hi:'हाँ',bn:'হ্যাঁ',ta:'ஆம்'} as const)[w.locale])}/>}
 </div>;
}
