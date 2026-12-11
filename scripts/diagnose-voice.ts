import {demoPrincipal} from '../tests/helpers/demo.ts';
import {env} from '../server/config.ts';
import {voiceTurn} from '../server/voice.ts';
import {closePool} from '../server/db.ts';
env.VOICE_DIAGNOSTICS='synthetic-only';
try{const {principal}=await demoPrincipal('contractor');const r=await voiceTurn(principal,{text:'List the workers available at this site.',locale:'en'},crypto.randomUUID());console.log(JSON.stringify({actionStatus:r.actionStatus,recordCount:Array.isArray(r.records)?r.records.length:null}));}catch(e:any){console.log(JSON.stringify({code:e.code}));process.exitCode=1;}finally{await closePool();}
