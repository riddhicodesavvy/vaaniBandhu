import fs from 'node:fs';
import {createApi} from '../../server/api.ts';
import {authenticate} from '../../server/auth.ts';
import {env} from '../../server/config.ts';
import {AppError} from '../../server/errors.ts';
import {SponsorTransport,PostgresSponsorStore} from '../../server/sponsors/transport.ts';
import {CrustdataAdapter,OlostepAdapter} from '../../server/sponsors/providers.ts';
if(env.VB_DOCKER_FIXTURE!=='true'||!fs.existsSync('/.dockerenv')||fs.existsSync('/app/.env'))throw Error('Isolated Docker fixture required');
env.SARVAM_API_KEY='';env.TELEGRAM_OUTBOUND_ENABLED='false';env.TELEGRAM_AI_ENABLED='false';env.TELEGRAM_APPROVED_OUTBOX_IDS='';env.GROQ_API_KEY='public-fictional-fixture';
const {tokens}=JSON.parse(fs.readFileSync('/fixtures/private/auth.json','utf8'));const nativeFetch=globalThis.fetch;
// Fixture transports contain no real provider key. Production URLs are rewritten
// only in this test entrypoint; application policy and typed adapters are intact.
globalThis.fetch=async(input,init)=>{const url=new URL(String(input));if(url.hostname==='api.groq.com'){const body=JSON.parse(String(init?.body||'{}'));for(const message of body.messages||[])if(message.role==='system')message.content=message.content.replace(/Current time [^,]+, site timezone/,'Current time DOCKER-FIXTURE-CLOCK, site timezone');return nativeFetch('http://mock:8080/groq'+url.pathname,{...init,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});}if(url.hostname==='mock')return nativeFetch(input,init);throw new Error('External network is disabled in the Docker fixture app');};
const app=createApi({authenticate:(req,res,next)=>{const actor=req.header('x-fixture-actor');if(actor){if(req.header('authorization'))return next(new AppError(400,'FIXTURE_AUTH_ONLY','Do not transmit credentials to the fixture runner.'));req.headers.authorization='Bearer '+(actor==='invalid'?'invalid-fixture-token':tokens[actor]||'invalid-fixture-token');}void authenticate(req,res,next);},sponsorAdapters:p=>{const transport=new SponsorTransport(new PostgresSponsorStore(p),async(input,init)=>{const url=new URL(String(input));return nativeFetch('http://mock:8080'+url.pathname,{...init,headers:{'Content-Type':'application/json'}});},{crustdata:'public-fictional-fixture',olostep:'public-fictional-fixture'});return {crust:new CrustdataAdapter(transport),olo:new OlostepAdapter(transport,async()=>({}) as any)};}});
app.listen(3131,'0.0.0.0',()=>console.log('Docker fixture app ready. All external providers mocked; Firebase SDK emulator mode, TLS-verified restricted PostgreSQL, no live synthesis or messaging.'));
