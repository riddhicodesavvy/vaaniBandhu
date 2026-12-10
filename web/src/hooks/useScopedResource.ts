import {useCallback,useEffect,useRef,useState} from 'react';
import type {Api} from '../types/index.ts';
import {ApiError} from './useWorkspace.ts';
export function useScopedResource<T>(api:Api,path:string,revision:number){
 const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 const ticket=useRef(0),request=useRef<AbortController|null>(null);
 const refresh=useCallback(async()=>{if(request.current)return;const id=++ticket.current;const controller=new AbortController();request.current=controller;setLoading(true);setError('');
  try{const value=await api<T>(path,{signal:controller.signal});if(id===ticket.current)setData(value);}
  catch(e){if(id===ticket.current&&!controller.signal.aborted)setError(e instanceof ApiError?e.code:'REQUEST_FAILED');}
  finally{if(request.current===controller)request.current=null;if(id===ticket.current)setLoading(false);}
 },[api,path]);
 useEffect(()=>{setData(null);return()=>{ticket.current++;request.current?.abort();request.current=null;};},[api,path]);
 const enabled=revision>=0;
 // Revision notifications request a refresh without cancelling the load already
 // in flight. Only a scope/path change, disable or unmount invalidates its result.
 useEffect(()=>{if(!enabled){setLoading(false);return;}void refresh();const timer=setInterval(()=>{if(document.visibilityState==='visible')void refresh();},20000);return()=>{clearInterval(timer);ticket.current++;request.current?.abort();request.current=null;};},[refresh,enabled]);
 useEffect(()=>{if(revision>=0)void refresh();},[refresh,revision]);
 return {data,error,loading,refresh};
}
