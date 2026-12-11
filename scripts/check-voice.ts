import fs from 'node:fs';
import {demoPrincipal} from '../tests/helpers/demo.ts';
import {voiceTurn} from '../server/voice.ts';
import {closePool} from '../server/db.ts';
try{
 const {principal}=await demoPrincipal('contractor');
 const result=await voiceTurn(principal,{text:'Assign Rahul a task.',locale:'en'},crypto.randomUUID());
 fs.writeFileSync('artifacts/voice-check.json',JSON.stringify({sessionId:result.sessionId,replyText:result.replyText,pendingAction:result.pendingAction,actionStatus:result.actionStatus,audioReady:Boolean(result.audioRef)},null,2));
 console.log(JSON.stringify({replyText:result.replyText,actionStatus:result.actionStatus,audioReady:Boolean(result.audioRef)}));
}catch(e:any){console.error(JSON.stringify({name:e.name,code:e.code,message:e.message?.slice(0,300)}));process.exitCode=1;}finally{await closePool();}
