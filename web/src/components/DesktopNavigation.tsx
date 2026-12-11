import {House,ClipboardList,UsersRound,MessageCircle,Wallet,CalendarDays,Settings2,ShoppingBag,ShieldCheck,Bell,UserRound,AudioLines} from 'lucide-react';
import type {Role} from '../types/index.ts';
import type {Copy} from '../i18n-v2.ts';
import {workforceCopy} from '../features/workspace/p1-copy.ts';
import {operationsCopy} from '../features/workspace/operations-copy.ts';
import {procurementCopy} from '../features/procurement/copy.ts';
export function DesktopNavigation({role,locale,screen,navigate,openVoice,c}:{role:Role;locale:'en'|'hi'|'bn'|'ta';screen:string;navigate:(s:string)=>void;openVoice:()=>void;c:Copy}){
 const items=[{id:'home',label:c.home,icon:House},{id:role==='hospital'?'handovers':'tasks',label:role==='hospital'?c.hospital:c.tasks,icon:ClipboardList},...(role==='contractor'?[{id:'workers',label:c.workers,icon:UsersRound}]:[]),{id:'questions',label:c.questions,icon:MessageCircle},...(role!=='hospital'?[{id:'wages',label:role==='contractor'?c.wageManagement:c.wages,icon:Wallet},{id:'workforce',label:workforceCopy(locale).title,icon:CalendarDays}]:[]),...(role==='contractor'?[{id:'operations',label:operationsCopy(locale).title,icon:Settings2},{id:'procurement',label:procurementCopy(locale).title,icon:ShoppingBag},{id:'attention',label:c.attention,icon:Bell}]:[]),...(role!=='hospital'?[{id:'safety',label:c.incidents,icon:ShieldCheck}]:[]),{id:'account',label:c.account,icon:UserRound}];
 const links=<><button className="primary sidebar-voice" onClick={openVoice}><AudioLines aria-hidden="true"/>{c.voice}</button>{items.map(item=><button key={item.id} aria-current={screen===item.id?'page':undefined} onClick={()=>navigate(item.id)}><item.icon aria-hidden="true"/><span>{item.label}</span></button>)}</>;
 return <><nav className="desktop-sidebar" aria-label={c.overview}><div className="sidebar-role">{role==='worker'?c.worker:role==='contractor'?c.contractor:c.hospital}</div>{links}</nav><details className="tablet-navigation"><summary>{c.overview}</summary><nav aria-label={c.overview}>{links}</nav></details></>;
}
