import { SiteSelector } from './components/SiteSelector.tsx';
import {FeatureBoundary} from './components/FeatureBoundary.tsx';
import {WorkspaceFailure} from './components/WorkspaceFailure.tsx';
import {useCustomerOnboarding} from './hooks/useCustomerOnboarding.ts';
import {LocalAuthNotice} from './components/LocalAuthNotice.tsx';
import { lazy, Suspense, useEffect, useState } from 'react';
import { AudioLines, Menu, RefreshCw, X } from 'lucide-react';
import { useWorkspace } from './hooks/useWorkspace.ts';
import { useNavigation } from './hooks/useNavigation.ts';
import { useVoice } from './features/voice/useVoice.ts';
import { workspaceCopy } from './features/voice/workspace-copy.ts';
import { copy } from './i18n-v2.ts';
const Authentication=lazy(()=>import('./features/authentication/Authentication.tsx').then(module=>({default:module.Authentication})));
const CustomerOnboarding=lazy(()=>import('./features/authentication/CustomerOnboarding.tsx').then(module=>({default:module.CustomerOnboarding})));
const VoiceWorkspace=lazy(()=>import('./features/voice/VoiceWorkspace.tsx').then(module=>({default:module.VoiceWorkspace})));
const WorkforceScreen = lazy(() => import('./features/workspace/WorkforceScreen.tsx'));
const OperationsScreen = lazy(() => import('./features/workspace/OperationsScreen.tsx'));
const ProcurementScreen = lazy(() => import('./features/procurement/ProcurementScreen.tsx'));
const WorkspaceScreens = lazy(() => import('./features/workspace/WorkspaceScreens.tsx'));
const AccountScreen = lazy(() => import('./features/account/AccountScreen.tsx').then(module => ({ default: module.AccountScreen })));
const ConversationHistory = lazy(() => import('./features/account/ConversationHistory.tsx').then(module => ({ default: module.ConversationHistory })));
export function App() {
    const w = useWorkspace(), { screen, recordId, navigate } = useNavigation(), c = copy(w.locale), t = workspaceCopy[w.locale];
    const onboarding=useCustomerOnboarding(w);
    const [join, setJoin] = useState(false), [menu, setMenu] = useState(false), [autoSpeak, setAutoSpeak] = useState(() => { try { return localStorage.getItem('vb.voice.v2') !== 'off'; } catch { return true; } });
    const p = w.identity?.principal, scopePrefix = (w.scope?.siteId || 'all') + ':' + (w.user?.uid || '');
    const controller = useVoice({ browserFallbackEnabled: w.config?.ttsBrowserFallbackEnabled === true, api: w.api, locale: w.locale, contextSiteId: w.scope?.siteId || undefined, scopeKey: p ? scopePrefix + ':' + [p.organizationId, p.siteId || '', p.facilityId || ''].join(':') : 'pending:' + scopePrefix, onCommit: () => w.load(true), onDraft: w.setDraft, autoSpeak });
    const [lastScreen, setLastScreen] = useState(screen);
    useEffect(() => { if (lastScreen !== screen) { const hasProc = !!(controller.record as { suppliers?: unknown } | null)?.suppliers; if (lastScreen === 'procurement' || screen === 'procurement' || (hasProc && ['workforce', 'wages', 'tasks', 'workers', 'operations'].includes(screen))) controller.clearContext(); setLastScreen(screen); } }, [screen, lastScreen]);
    const go = (target: string, id?: string) => { setMenu(false); navigate(target, id); };
    // One controller survives supporting-page navigation and viewport changes.
    const voice = { ...controller, launch: async (...args: Parameters<typeof controller.launch>) => { go('home'); if(p?.customerService?.providerAccessEnabled===false){controller.close();return;} await controller.launch(...args); }, read: async (...args: Parameters<typeof controller.read>) => { go('home'); if(p?.customerService?.providerAccessEnabled===false){controller.close();return;} await controller.read(...args); } };
    const speak = () => { if(p?.customerService?.providerAccessEnabled===false){go('home');controller.close();return;} const focus = screen === 'tasks' && recordId ? { taskId: recordId } : screen === 'handovers' && recordId ? { handoverId: recordId } : {}; const matching = w.draft && (!recordId || w.draft.payload?.taskId === recordId || w.draft.payload?.handoverId === recordId) ? w.draft : null; go('home'); if (recordId || matching) void controller.launch(focus, matching); };
    useEffect(() => { if (w.draft && !['home', 'voice'].includes(screen)) { navigate('home'); void controller.launch({}, w.draft); } }, [w.draft?.id]);
    const changeAutoSpeak = (value: boolean) => { setAutoSpeak(value); try { localStorage.setItem('vb.voice.v2', value ? 'on' : 'off'); } catch { } };
    if (w.boot) return <main className="boot"><AudioLines size={48} aria-hidden="true" /><p>{c.loading}</p></main>;
    if (!w.config && w.error) return <main className="boot"><p role="alert">{c.genericError}</p><button className="primary" onClick={() => location.reload()}>{c.retry}</button></main>;
    if (!w.user || join) return <>{w.config?.authEmulatorUrl&&<LocalAuthNotice locale={w.locale}/>}<FeatureBoundary c={c} locale={w.locale} resetKey={!w.user||join?"authentication":"onboarding"}><Suspense fallback={<main className="boot" role="status"><p>{c.loading}</p></main>}><Authentication customerOnboardingEnabled={w.config?.customerOnboardingEnabled===true} simulationOnly={w.config?.simulationOnly===true} auth={w.auth} c={c} locale={w.locale} onLocale={w.setLocale} join={join} onCancel={() => setJoin(false)} onJoin={() => setJoin(true)} notice={w.notice} /></Suspense></FeatureBoundary></>;
    if(onboarding.active)return <>{w.config?.authEmulatorUrl&&<LocalAuthNotice locale={w.locale}/>}<FeatureBoundary c={c} locale={w.locale} resetKey={!w.user||join?"authentication":"onboarding"}><Suspense fallback={<main className="boot" role="status"><p>{c.loading}</p></main>}><CustomerOnboarding w={w} state={onboarding}/></Suspense></FeatureBoundary></>;
    const central = ['home', 'voice', 'procurement'].includes(screen);
    const links = p?.role === 'hospital' ? [['home', c.voice], ['handovers', c.incoming], ['safety', c.reports], ['history', t.history], ['account', c.account]] : [['home', c.voice], ['tasks', c.tasks], ...(p?.role === 'contractor' ? [['workers', c.team], ['procurement', ({ en: 'Procurement', hi: 'खरीद', bn: 'সামগ্রী ক্রয়', ta: 'பொருள் கொள்முதல்' } as const)[w.locale]]] : []), ['wages', c.wagesTitle], ['workforce', ({ en: 'Attendance and leave', hi: 'उपस्थिति और छुट्टी', bn: 'হাজিরা ও ছুটি', ta: 'வருகை மற்றும் விடுப்பு' } as const)[w.locale]], ['questions', c.questions], ['operations', c.details], ['safety', c.reports], ['history', t.history], ['account', c.account]];
    return <>{w.config?.authEmulatorUrl&&<LocalAuthNotice locale={w.locale}/>}<div className="app-shell voice-first-shell"><a className="skip-link" href="#main-content">{c.skip}</a><header className="topbar"><button className="brand" onClick={() => go('home')} aria-label={'VaaniBandhu · ' + c.home}><span className="brand-mark"><AudioLines aria-hidden="true" size={24} /></span><span translate="no">VaaniBandhu</span></button><div className="header-controls"><button className="account-shortcut" onClick={() => go('account')} aria-label={c.account}>{p?.displayName.slice(0, 1) || 'V'}</button><button className="icon-button" aria-label={t.menu} aria-expanded={menu} onClick={() => setMenu(v => !v)}><Menu aria-hidden="true" /></button></div></header>
        {menu && <nav className="compact-navigation" aria-label={t.menu}>{links.map(([target, label]) => <button key={target} aria-current={screen === target ? 'page' : undefined} onClick={() => go(target)}>{label}</button>)}</nav>}
        {!w.online && <p className="offline-banner" role="status">{c.offlineNotice}</p>}
        {w.error && w.ready && p && <div className="error" role="alert"><p>{w.error === 'RECENT_AUTH_REQUIRED' ? c.recentAuth : c.genericError}</p><button className="secondary" onClick={() => { w.setError(''); void w.load(true); }}><RefreshCw aria-hidden="true" />{c.retry}</button><button className="icon-button" onClick={() => w.setError('')} aria-label={c.close}><X aria-hidden="true" /></button></div>}
        {p&&<details className="scope-picker"><summary><span className="scope-purpose">{p.role==='contractor'?({en:'Change or add site',hi:'साइट बदलें या जोड़ें',bn:'নির্মাণস্থল বদলান বা যোগ করুন',ta:'தளத்தை மாற்றுங்கள் அல்லது சேருங்கள்'} as const)[w.locale]:({en:'Change site',hi:'साइट बदलें',bn:'নির্মাণস্থল বদলান',ta:'தளத்தை மாற்றுங்கள்'} as const)[w.locale]}</span><span className="scope-name">{w.allSites ? c.allSites : p.name || c.site}</span></summary><SiteSelector w={w} /></details>}
        <main id="main-content" className="app-content" data-screen={screen} tabIndex={-1}>{!w.ready || !p ? (w.error ? <WorkspaceFailure code={w.error} locale={w.locale} retry={()=>void w.load(true)} logout={w.logout}/> : <div className="boot"><p>{c.loading}</p></div>) : <>
            <div className="conversation-surface" hidden={!central}><FeatureBoundary c={c} locale={w.locale} resetKey={scopePrefix}><Suspense fallback={<p role="status">{c.loading}</p>}><VoiceWorkspace voice={voice} w={w} c={c} navigate={go} procurement={screen === 'procurement' && p?.role === 'contractor'} autoSpeak={autoSpeak} setAutoSpeak={changeAutoSpeak} /></Suspense></FeatureBoundary></div>
            {!central && <button className="text-button return-conversation" onClick={() => go('home')}>← {t.back}</button>}
            <FeatureBoundary c={c} locale={w.locale} resetKey={scopePrefix+':'+screen}><Suspense fallback={<p role="status">{c.loading}</p>}>
                {screen === 'account' && <AccountScreen w={w} c={c} />}
                {screen === 'history' && <ConversationHistory w={w} navigate={go} onRecoverDraft={(id, op) => { go('home'); void controller.recoverDraft(id, op); }} />}
                {screen === 'operations' && <OperationsScreen w={w} navigate={go} speak={speak} />}
                {screen === 'workforce' && <WorkforceScreen voice={voice} w={w} navigate={go} speak={speak} />}
                {screen === 'procurement' && p?.role === 'contractor' && <details className="supporting-records"><summary>{c.details} · {t.manual}</summary><ProcurementScreen w={w} navigate={go} speak={speak} /></details>}
                {screen === 'procurement' && p?.role !== 'contractor' && <p role="alert">{c.roleDenied}</p>}
                {!['home', 'voice', 'history', 'account', 'procurement', 'workforce', 'operations'].includes(screen) && <WorkspaceScreens screen={screen} recordId={recordId} w={w} voice={voice} c={c} navigate={go} />}
            </Suspense></FeatureBoundary></>}</main></div></>;
}
