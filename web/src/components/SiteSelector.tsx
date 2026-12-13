import type {Workspace} from '../hooks/useWorkspace.ts';
import {copy} from '../i18n-v2.ts';
import {lazy,Suspense,useState} from 'react';
const CreateSite=lazy(()=>import('../features/workspace/CreateSite.tsx'));
export function SiteSelector({w}:{w:Workspace}){
 const [adding,setAdding]=useState(false);
 const p=w.identity?.principal;if(!p||p.role==='hospital')return null;
 const c=copy(w.locale),sites=w.identity!.scopes.filter(s=>s.organizationId===p.organizationId&&s.role===p.role&&s.siteId);
 return <section className="site-context" aria-label={c.constructionSite+' · '+c.site}><label>{c.constructionSite}<select aria-label={c.constructionSite} value={w.scope?.siteId||'all'} onChange={e=>w.setScope(sites.find(s=>s.siteId===e.target.value)||{...p,siteId:null,name:c.allSites})}><option value="all">{c.allSites}</option>{sites.map(s=><option key={s.siteId} value={s.siteId!}>{s.name}</option>)}</select></label><p>{w.allSites?c.allSites:w.scope?.name} · <span role="status">{w.liveState==='connected'?c.connectedLive:c.reconnectingLive}</span></p>{p.role==='contractor'&&<><button className="secondary" disabled={w.busy} aria-expanded={adding} onClick={()=>setAdding(value=>!value)}>{adding?c.cancel:({en:'Add a construction site',hi:'निर्माण साइट जोड़ें',bn:'নির্মাণস্থল যোগ করুন',ta:'கட்டுமானத் தளத்தைச் சேருங்கள்'} as const)[w.locale]}</button>{adding&&<Suspense fallback={<p role="status">{c.loading}</p>}><CreateSite w={w} onCreated={()=>setAdding(false)}/></Suspense>}</>}</section>;
}
