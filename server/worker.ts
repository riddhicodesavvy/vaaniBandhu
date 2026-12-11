import {randomUUID} from 'node:crypto';
import {pollTelegram,claimTelegramUpdate,processTelegramUpdate} from './telegram.ts';
import {automationTick} from './automation.ts';
import {closePool} from './db.ts';
import {expireLocalAudio} from './media.ts';
const owner='backend-'+randomUUID();let stopping=false,lastAudioExpiry=0;
process.on('SIGTERM',()=>{stopping=true;});process.on('SIGINT',()=>{stopping=true;});
console.log('Durable Telegram polling worker ready; AI and outbound require separate activation.');
while(!stopping){
 try{if(Date.now()-lastAudioExpiry>3600000){await expireLocalAudio();lastAudioExpiry=Date.now();}await pollTelegram(owner);for(let i=0;i<30&&!stopping;i++){const receipt=await claimTelegramUpdate(owner);if(!receipt)break;await processTelegramUpdate(receipt);}await automationTick('dispatch','backend');}
 catch(error:any){console.error('Worker cycle deferred: '+(/^[A-Z_0-9]{2,60}$/.test(error.code||'')?error.code:'temporary_failure'));}
 await new Promise(r=>setTimeout(r,3000));
}
await closePool();
