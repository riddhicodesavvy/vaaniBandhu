import type {Workspace} from '../hooks/useWorkspace.ts';
import {copy} from '../i18n-v2.ts';
export function SiteSelector({w}:{w:Workspace}){
 const p=w.identity?.principal;if(!p||p.role==='hospital')return null;
 const c=copy(w.locale),sites=w.identity!.scopes.filter(s=>s.organizationId===p.organizationId&&s.role===p.role&&s.siteId);
 return <section className="site-context" aria-label={c.constructionSite+' · '+c.site}><label>{c.constructionSite}<select aria-label={c.constructionSite} value={w.scope?.siteId||'all'} onChange={e=>w.setScope(sites.find(s=>s.siteId===e.target.value)||{...p,siteId:null,name:c.allSites})}><option value="all">{c.allSites}</option>{sites.map(s=><option key={s.siteId} value={s.siteId!}>{s.name}</option>)}</select></label><p>{w.allSites?c.allSites:w.scope?.name} · <span role="status">{w.liveState==='connected'?c.connectedLive:c.reconnectingLive}</span></p></section>;
}
