import type {User} from '@firebase/auth';
import type {Scope} from '../types/index.ts';
export async function consumeWorkspaceEvents(user:User,scope:Scope|null,signal:AbortSignal,onEvent:(event:string,cursor?:string)=>void){
 const response=await fetch('/api/live/workspace?allSites='+(!scope?.siteId&&!scope?.facilityId),{headers:{Authorization:'Bearer '+await user.getIdToken(),...(scope?{'X-Organization-Id':scope.organizationId,...(scope.siteId?{'X-Site-Id':scope.siteId}:{}),...(scope.facilityId?{'X-Facility-Id':scope.facilityId}:{})}:{})},signal,cache:'no-store'});
 if(!response.ok||!response.body)throw Error('LIVE_UNAVAILABLE');const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
 try{while(!signal.aborted){const {done,value}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let boundary;while((boundary=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);const event=frame.split('\n').find(l=>l.startsWith('event: '))?.slice(7),data=frame.split('\n').find(l=>l.startsWith('data: '))?.slice(6);if(event&&data){const payload=JSON.parse(data);onEvent(event,payload.cursor);}}}}finally{reader.releaseLock();}
}
