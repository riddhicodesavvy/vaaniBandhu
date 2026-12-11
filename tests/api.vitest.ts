import {beforeAll,afterAll,it,expect} from 'vitest';
import {once} from 'node:events';
import type {AddressInfo} from 'node:net';
import type {Server} from 'node:http';
import {createApi} from '../server/api.ts';
import {closePool} from '../server/db.ts';
import {demoPrincipal,fixture} from './helpers/demo.ts';
let server:Server,base:string,workerToken:string,contractorToken:string,hospitalToken:string;
beforeAll(async()=>{
 server=createApi().listen(0,'127.0.0.1');await once(server,'listening');base=`http://127.0.0.1:${(server.address() as AddressInfo).port}`;
 workerToken=(await demoPrincipal('rahul-painter')).token;contractorToken=(await demoPrincipal('contractor')).token;hospitalToken=(await demoPrincipal('hospital')).token;
});
afterAll(async()=>{await new Promise<void>(resolve=>server.close(()=>resolve()));await closePool();});
const auth=(token:string,extra:Record<string,string>={})=>({Authorization:'Bearer '+token,'X-Organization-Id':fixture.organizationId,...extra});
it('unauthenticated API reads are rejected without sensitive error detail',async()=>{const r=await fetch(base+'/api/tasks');expect(r.status).toBe(401);const d=await r.json();expect(d.code).toBe('AUTH_REQUIRED');expect(d.requestId).toBeTruthy();});
it('public config exposes Firebase public settings only',async()=>{const r=await fetch(base+'/api/config');const text=await r.text();expect(r.status).toBe(200);expect(text).not.toMatch(/DATABASE_URL|PRIVATE_KEY|TELEGRAM_APP_SECRET|GROQ_API_KEY|sb_secret_/);});
it('Firebase ID token resolves authoritative contractor membership',async()=>{const r=await fetch(base+'/api/me',{headers:auth(contractorToken)});expect(r.status).toBe(200);const d=await r.json();expect(d.principal.role).toBe('contractor');expect(d.scopes).toHaveLength(2);});
it('client scope selector cannot grant another tenant membership',async()=>{const r=await fetch(base+'/api/tasks',{headers:auth(workerToken,{'X-Organization-Id':fixture.otherOrganizationId})});expect(r.status).toBe(403);});
it('worker cannot invoke contractor tools via raw JSON',async()=>{const r=await fetch(base+'/api/actions',{method:'POST',headers:{...auth(workerToken),'Content-Type':'application/json'},body:JSON.stringify({actionType:'send_site_alert',payload:{message:'Denied fixture'}})});expect(r.status).toBe(403);});
it('hospital cannot read wages through HTTP',async()=>{const r=await fetch(base+'/api/wages',{headers:auth(hospitalToken)});expect(r.status).toBe(403);});
it('worker wage response is deterministic and restricted to own records',async()=>{const r=await fetch(base+'/api/wages',{headers:auth(workerToken)});expect(r.status).toBe(200);const d=await r.json();expect(d).toHaveLength(1);expect(d[0].earned_paise).toBe(85500);});
it('summary counts preserve hospital isolation and expose no wage amounts',async()=>{const r=await fetch(base+'/api/summary',{headers:auth(hospitalToken)});expect(r.status).toBe(200);const d=await r.json();expect(d.workers).toBe(0);expect(d.activeTasks).toBe(0);expect(d.todayTasks).toBe(0);expect(JSON.stringify(d)).not.toMatch(/wage|earned|balance|paid/i);});

it('transcription is authenticated and refuses missing or invalid audio before provider calls',async()=>{expect((await fetch(base+'/api/voice/transcribe',{method:'POST'})).status).toBe(401);const form=new FormData();form.set('locale','en');expect((await fetch(base+'/api/voice/transcribe',{method:'POST',headers:auth(workerToken),body:form})).status).toBe(400);form.set('audio',new Blob(['invalid audio bytes']), 'invalid.webm');expect((await fetch(base+'/api/voice/transcribe',{method:'POST',headers:auth(workerToken),body:form})).status).toBe(413);});
