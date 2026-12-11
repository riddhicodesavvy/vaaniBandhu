import type {Workspace} from '../hooks/useWorkspace.ts';
import {copy} from '../i18n-v2.ts';
export function ScopeForChanges({w}:{w:Workspace}){
 if(!w.allSites||w.identity?.principal.role==='hospital')return null;
 const p=w.identity!.principal,c=copy(w.locale),sites=w.identity!.scopes.filter(s=>s.organizationId===p.organizationId&&s.role===p.role&&s.siteId);
 return <section className="record-card"><p>{c.scopeHint}</p><label>{c.chooseSite}<select aria-label={c.chooseSite} defaultValue="" onChange={e=>{const scope=sites.find(s=>s.siteId===e.target.value);if(scope)w.setScope(scope);}}><option value="">{c.chooseSite}</option>{sites.map(s=><option key={s.siteId} value={s.siteId!}>{s.name}</option>)}</select></label></section>;
}
