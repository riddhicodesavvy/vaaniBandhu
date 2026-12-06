import {useEffect,useRef,useState} from 'react';
import type {Api,Locale} from '../../types/index.ts';
import type {Copy} from '../../i18n-v2.ts';
type Content={text:string;sourceText:string;translationStatus:string};
// API function identity changes on account/workspace changes. Cached private
// records therefore cannot cross accounts or memberships, and stay in memory.
const caches=new WeakMap<Api,Map<string,Promise<Content>>>();
export function TranslatedContent({api,kind,id,locale,c,source,revision}:{api:Api;kind:'task'|'handover'|'incident';id:string;locale:Locale;c:Copy;source:string;revision:number}){
 const [content,setContent]=useState<Content|null>(null),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);const panel=useRef<HTMLDivElement>(null);
 useEffect(()=>{let active=true,started=false;setContent(null);setFailed(false);if(locale==='en')return;const start=()=>{if(started||!active)return;started=true;let cache=caches.get(api);if(!cache){cache=new Map();caches.set(api,cache);}const key=[kind,id,revision,locale].join(':');let request=cache.get(key);if(!request){if(cache.size>=100)cache.delete(cache.keys().next().value!);request=api<Content>('/voice/content',{method:'POST',body:JSON.stringify({kind,id,locale})});cache.set(key,request);request.catch(()=>cache!.delete(key));}void request.then(value=>{if(active)setContent(value);}).catch(()=>{if(active)setFailed(true);});};const observer=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting)){start();observer.disconnect();}},{rootMargin:'80px'});if(panel.current)observer.observe(panel.current);return()=>{active=false;observer.disconnect();};},[api,kind,id,locale,revision,retry]);
 return <div ref={panel}>{locale==='en'?<p>{source}</p>:content&&content.translationStatus!=='unavailable_source_fallback'?<><p>{content.text}</p><p className="muted">{c.translated}</p></>:<p className="notice">{failed||content?c.translationUnavailable:c.loading}</p>}{failed&&<button className="secondary" onClick={()=>setRetry(value=>value+1)}>{c.retry}</button>}{locale!=='en'&&<details className="source-panel"><summary>{c.source}</summary><p>{content?.sourceText||source}</p></details>}</div>;
}
