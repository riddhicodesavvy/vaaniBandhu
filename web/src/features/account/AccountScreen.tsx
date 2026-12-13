import {telegramCopy} from '../../services/telegram-copy.ts';
import {useEffect,useState,useRef} from 'react';
import {Link,LogOut,MessageCircle,Copy as CopyIcon} from 'lucide-react';
import type {Workspace} from '../../hooks/useWorkspace.ts';
import {ApiError} from '../../hooks/useWorkspace.ts';
import type {Copy} from '../../i18n-v2.ts';

export function AccountScreen({w,c}:{w:Workspace;c:Copy}){
 const [lookupState,setLookupState]=useState<'loading'|'ready'|'unavailable'>('loading'),lookupGeneration=useRef(0);
 const [connection,setConnection]=useState<{state:string;linkedOtherSite?:boolean;linkedSiteId?:string|null;linkedSiteName?:string|null;latestDeliveryState?:string|null;outboundEnabled:boolean;aiEnabled:boolean;approvalFilter:string}|null>(null);const [linked,setLinked]=useState<boolean|null>(null),[command,setCommand]=useState<{command:string;expiresAt:string;deepLink?:string}|null>(null);const p=w.identity!.principal;
 const review=()=>{
  const ticket=++lookupGeneration.current;setLookupState('loading');setConnection(null);setLinked(null);setCommand(null);
  return w.run(async()=>{
   try{
    const result=await w.api<{linked:boolean;state:string;linkedOtherSite?:boolean;linkedSiteId?:string|null;linkedSiteName?:string|null;latestDeliveryState?:string|null;outboundEnabled:boolean;aiEnabled:boolean;approvalFilter:string}>('/telegram/link');
    if(ticket!==lookupGeneration.current)return;
    setLinked(result.linked);setConnection(result);setLookupState('ready');
   }catch(error){
    if(ticket!==lookupGeneration.current)return;
    setLookupState('unavailable');
    if(error instanceof ApiError&&['AUTH_REQUIRED','INVALID_TOKEN','RECENT_AUTH_REQUIRED'].includes(error.code))throw error;
   }
  });
 };
 useEffect(()=>{void review();return()=>{lookupGeneration.current++;};},[p.organizationId,p.siteId,p.id]);
 const tc=telegramCopy(w.locale);
 const linkStatus=lookupState==='unavailable'?tc.unavailable:!connection?c.loading:connection.state==='awaiting_link'?tc.waiting:connection.state==='linked_other_site'?tc.other+(connection.linkedSiteName?' ('+connection.linkedSiteName+')':''):connection.state==='polling_unavailable'&&(linked)?c.linked+' · '+tc.unavailable:!linked?c.notLinked:c.linked;
 const deliveryStatus=!connection?null:(!linked&&!connection.linkedOtherSite)?c.notLinked:connection.state==='polling_unavailable'?tc.unavailable:connection.latestDeliveryState==='message_delivered'?tc.delivered:connection.latestDeliveryState==='message_queued'?tc.queued:connection.latestDeliveryState==='delivery_unavailable'?tc.failed:connection.state==='outbound_disabled'?tc.paused:connection.state==='approval_required'?tc.approval:connection.state==='ai_disabled'?tc.ai:tc.ready;
 return <><header className="page-header"><div><h1>{c.account}</h1><p>{p.displayName}</p></div></header><div className="account-grid"><section className="account-card"><span className="profile-avatar" aria-hidden="true">{p.displayName.split(' ').map(n=>n[0]).slice(0,2).join('')}</span><h2>{c.profile}</h2><p><strong>{p.displayName}</strong> · {p.role==='worker'?c.worker:p.role==='contractor'?c.contractor:c.facility}</p><p>{p.organizationName}</p><label>{c.site}<select aria-label={c.site} value={[p.organizationId,p.siteId||p.facilityId].join(':')} onChange={e=>{const chosen=w.identity!.scopes.find(s=>[s.organizationId,s.siteId||s.facilityId].join(':')===e.target.value);if(chosen)w.setScope(chosen);}}>{w.identity!.scopes.map(s=><option key={[s.organizationId,s.siteId||s.facilityId].join(':')} value={[s.organizationId,s.siteId||s.facilityId].join(':')}>{s.name}</option>)}</select></label><p>{w.identity!.scopes.find(s=>s.organizationId===p.organizationId&&(s.siteId||s.facilityId)===(p.siteId||p.facilityId))?.name||p.name}</p><label>{c.preferredLanguage}</label><p className="locked-language" title={c.preferredLanguage}>🔒 {({en:'English',hi:'हिन्दी',bn:'বাংলা',ta:'தமிழ்'} as const)[p.locale]}</p><button className="secondary" onClick={w.logout}><LogOut aria-hidden="true"/>{c.signOut}</button></section><section className="account-card" aria-busy={lookupState==='loading'}><MessageCircle size={32} aria-hidden="true"/><h2>Telegram</h2><p role="status"><strong>{tc.link}:</strong> {linkStatus}</p>{deliveryStatus&&<p role="status"><strong>{tc.delivery}:</strong> {deliveryStatus}</p>}{lookupState==='ready'&&!linked&&!connection?.linkedOtherSite&&<p>{c.linkHint}</p>}{lookupState==='ready'&&!linked&&!connection?.linkedOtherSite&&<button className="primary" onClick={()=>void w.run(async()=>setCommand(await w.api('/telegram/link',{method:'POST'})))}><Link aria-hidden="true"/>{c.link}</button>}<button className="secondary" disabled={lookupState==='loading'} onClick={()=>void review()}>{lookupState==='unavailable'?c.retry:c.linkStatus}</button>{(linked||connection?.linkedOtherSite)&&<button className="secondary" onClick={()=>void w.run(async()=>{await w.api('/telegram/link',{method:'DELETE'});setLinked(false);setCommand(null);await review();})}>{c.unlink}</button>}{command&&<><p>{c.linkCommand}</p><code className="link-command">{command.command}</code><button className="secondary" onClick={()=>void navigator.clipboard.writeText(command.command)}><CopyIcon aria-hidden="true"/>{c.copy}</button><a className="primary" href={command.deepLink||('https://t.me/'+w.config?.telegramBotUsername)} target="_blank" rel="noreferrer">{c.openTelegram}</a><p>{c.expires}: {new Intl.DateTimeFormat(w.locale,{dateStyle:'short',timeStyle:'short'}).format(new Date(command.expiresAt))}</p></>}{w.config?.telegramBotUsername&&<a className="secondary" href={'https://t.me/'+w.config.telegramBotUsername} target="_blank" rel="noreferrer">{c.openTelegram}</a>}</section></div></>;
}
