import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
const root='artifacts/private-provider-budgets',proposal=root+'/manual-proposal.json';fs.mkdirSync(root,{recursive:true});
let config=fs.existsSync(proposal)?JSON.parse(fs.readFileSync(proposal,'utf8')):{id:randomUUID(),state:'pending_authorization',limits:{groq_chat:{calls:20,units:24000,perCall:1200},groq_transcription:{calls:6,units:360,perCall:60},sarvam:{calls:20,units:8000,perCall:2500}}};
if(process.argv.includes('--prepare-only')){fs.writeFileSync(proposal,JSON.stringify(config,null,2),{mode:0o600});console.log('Prepared a capped manual demo budget; live flags are unchanged.');process.exit(0);}
if(process.argv.includes('--authorized-with-backup')){if(config.state!=='pending_authorization')throw Error('Budget already activated; no reset allowed.');config.limits.bazaarlink={calls:2,units:2400,perCall:1200};}
if(!process.argv.includes('--authorized-manual-demo'))throw Error('Separate explicit authorization of the exact manual demo budget is required.');
if(config.state!=='pending_authorization')throw Error('This authorization has already been activated. The budget is never reset automatically.');
const budget={id:config.id,expiresAt:new Date(Date.now()+24*3600000).toISOString(),limits:config.limits,calls:[]};fs.writeFileSync(root+'/'+config.id+'.json',JSON.stringify(budget,null,2),{flag:'wx',mode:0o600});
let dotenv=fs.readFileSync('.env','utf8');for(const [key,value]of Object.entries({VB_PROVIDER_BUDGET_ID:config.id,BAZAARLINK_FALLBACK_ENABLED:process.argv.includes('--authorized-with-backup')?'true':'false',SARVAM_SYNTHESIS_ENABLED:'true',TTS_LIVE_CALLS_ENABLED:'true',TTS_PRIMARY_PROVIDER:'sarvam',TTS_FALLBACK_PROVIDER:'browser',TTS_BROWSER_FALLBACK_ENABLED:'true',GROQ_ASSISTANT_ENABLED:'true',GROQ_TRANSCRIPTION_ENABLED:'true',GROQ_TRANSLATION_ENABLED:'true',TELEGRAM_OUTBOUND_ENABLED:'false',SPONSOR_LIVE_CALLS_ENABLED:'false'})){
 const expression=new RegExp('^'+key+'=.*$','m');dotenv=expression.test(dotenv)?dotenv.replace(expression,()=>key+'='+value):dotenv+'\n'+key+'='+value;
}
fs.writeFileSync('.env',dotenv,{mode:0o600});config={...config,state:'active',activatedAt:new Date().toISOString(),expiresAt:budget.expiresAt};fs.writeFileSync(proposal,JSON.stringify(config,null,2),{mode:0o600});console.log('Activated the explicitly authorized 24-hour capped manual demo budget. Restart the local API to load it.');
