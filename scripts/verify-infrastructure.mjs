import {SARVAM_VOICES} from '../infra/voice-config.ts';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createHmac, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { config } from 'dotenv';
import pg from 'pg';
config({ quiet: true });

const env = process.env;
const results = { checkedAt: new Date().toISOString(), services: [] };
fs.mkdirSync('artifacts/audio', { recursive: true });
const errorCode = e => e?.cause?.code ?? e?.code ?? e?.name ?? 'UNKNOWN_ERROR';
async function request(url, options = {}) {
  const start = performance.now();
  try {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(25000), redirect: 'error' });
    const text = await response.text();
    let data; try { data = JSON.parse(text); } catch { data = null; }
    return { status: response.status, ok: response.ok, ms: Math.round(performance.now() - start), data };
  } catch (e) { return { ok: false, error: errorCode(e), ms: Math.round(performance.now() - start) }; }
}
function service(name, required) {
  const item = { name, checkedAt:new Date().toISOString(), status: 'YELLOW', configuration: 'prepared locally', authentication: 'unverified', tests: [], missing: required.filter(k => !env[k]) };
  results.services.push(item); return item;
}
function test(s, name, r, extra = {}) {
  s.tests.push({ name, ok: r.ok, ...(r.status ? { http: r.status } : {}), ...(r.error ? { error: r.error } : {}), ...(r.ms !== undefined ? { latencyMs: r.ms } : {}), ...extra });
}
function waveInfo(bytes) {
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WAVE') throw new Error('INVALID_WAV');
  let format, dataBytes = 0;
  for (let offset = 12; offset + 8 <= bytes.length;) {
    const id = bytes.toString('ascii', offset, offset + 4), size = bytes.readUInt32LE(offset + 4);
    if (offset + 8 + size > bytes.length) throw new Error('TRUNCATED_WAV');
    if (id === 'fmt ' && size >= 16) format = { encoding: bytes.readUInt16LE(offset + 8), channels: bytes.readUInt16LE(offset + 10), sampleRate: bytes.readUInt32LE(offset + 12), byteRate: bytes.readUInt32LE(offset + 16), bits: bytes.readUInt16LE(offset + 22) };
    if (id === 'data') dataBytes += size;
    offset += 8 + size + size % 2;
  }
  if (!format || ![1, 3].includes(format.encoding) || !format.byteRate || !dataBytes) throw new Error('INVALID_PCM_WAV');
  return { ...format, dataBytes, seconds: Number((dataBytes / format.byteRate).toFixed(2)) };
}

async function supabase() {
  const s = service('Supabase', ['SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY', 'DATABASE_URL']);
  const linkFile='supabase/.temp/project-ref';
  test(s,'local CLI project link',{ok:fs.existsSync(linkFile)&&fs.readFileSync(linkFile,'utf8').trim()==='kqbfsbnuvmjahnrrkexf'});
  if (env.SUPABASE_URL !== 'https://kqbfsbnuvmjahnrrkexf.supabase.co') { s.status = 'RED'; s.tests.push({name:'project URL guard',ok:false}); return; }
  const reachable = await request(`${env.SUPABASE_URL}/rest/v1/`);
  test(s, 'project endpoint reaches authentication boundary (not a database test)', { ...reachable, ok: reachable.status === 401 });
  for (const name of ['SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY']) {
    if (!env[name]) continue;
    // The REST schema endpoint requires a secret key. A publishable key must
    // instead be checked at the gateway's read-only health endpoint.
    const path=name==='SUPABASE_PUBLISHABLE_KEY'?'/auth/v1/health':'/rest/v1/';
    const r = await request(`${env.SUPABASE_URL}${path}`, { headers: { apikey: env[name] } });
    test(s, `${name} ${name==='SUPABASE_PUBLISHABLE_KEY'?'gateway health':'REST schema'} request`, r);
    if (r.ok) s.authentication = 'provided API key accepted';
    else s.status = 'RED';
  }
  if (env.DATABASE_URL) {
    const target = new URL(env.DATABASE_URL);
    if (!['postgres:', 'postgresql:'].includes(target.protocol)) {
      test(s, 'DATABASE_URL PostgreSQL connection-string validation', {ok:false,error:'EXPECTED_POSTGRESQL_URL'}); s.status='RED'; return;
    }
    if (!target.hostname.includes('kqbfsbnuvmjahnrrkexf') && !target.username.includes('kqbfsbnuvmjahnrrkexf')) {
      test(s, 'database project guard', {ok:false,error:'PROJECT_MISMATCH'}); s.status='RED'; return;
    }
    // Certificate verification remains enabled; never use rejectUnauthorized:false.
    const db = new pg.Client({ connectionString: env.DATABASE_URL, ssl: { rejectUnauthorized: true, ...(env.SUPABASE_SSL_ROOT_CERT ? {ca:fs.readFileSync(env.SUPABASE_SSL_ROOT_CERT,'utf8')} : {}) }, connectionTimeoutMillis: 10000, query_timeout: 10000 });
    try {
      await db.connect(); await db.query('BEGIN READ ONLY');
      const query = await db.query('SELECT 1 AS connectivity');
      await db.query('ROLLBACK'); test(s, 'PostgreSQL SELECT 1 in read-only transaction', { ok: query.rows[0]?.connectivity === 1 });
    } catch (e) { test(s, 'PostgreSQL SELECT 1', {ok:false,error:errorCode(e)}); s.status='RED'; }
    finally { await db.end().catch(() => {}); }
  }
  if (!s.missing.length && s.status !== 'RED') s.status = 'GREEN';
}

async function firebase() {
  const s = service('Firebase Authentication', ['FIREBASE_API_KEY', 'FIREBASE_APP_ID']);
  if (!env.GOOGLE_APPLICATION_CREDENTIALS && !(env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)) s.missing.push('GOOGLE_APPLICATION_CREDENTIALS OR FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY');
  const certs = await request('https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com');
  test(s, 'public ID-token certificate endpoint (not project authentication)', certs, { keysAvailable: certs.ok ? Object.keys(certs.data ?? {}).length : 0 });
  if (env.FIREBASE_API_KEY && env.FIREBASE_APP_ID) {
    try {
      const { initializeApp, deleteApp } = await import('@firebase/app');
      const app = initializeApp({ projectId: env.FIREBASE_PROJECT_ID, apiKey: env.FIREBASE_API_KEY, appId: env.FIREBASE_APP_ID, authDomain: env.FIREBASE_AUTH_DOMAIN }, 'phase0-client-check');
      test(s, 'Firebase client SDK initialization (local only)', {ok:true}); await deleteApp(app);
    } catch (e) { test(s, 'client SDK initialization', {ok:false,error:errorCode(e)}); }
    const probe=await request(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'phase0-connectivity-check@vaanibandhu.invalid',password:randomBytes(24).toString('hex'),returnSecureToken:true})});
    const providerError=probe.data?.error?.message;
    const enabled=['INVALID_LOGIN_CREDENTIALS','EMAIL_NOT_FOUND','INVALID_PASSWORD'].includes(providerError);
    test(s,'email/password provider responds to nonexistent .invalid account (no user created)',{...probe,ok:probe.status===400&&enabled},{providerResponse:enabled?providerError:'NOT_CONFIRMED'});
    if(enabled)s.authentication='public API key and email/password availability verified; server credential pending';
  }
  if (env.GOOGLE_OAUTH_ACCESS_TOKEN) {
    const r = await request(`https://identitytoolkit.googleapis.com/admin/v2/projects/${env.FIREBASE_PROJECT_ID}/config`, { headers: { Authorization: `Bearer ${env.GOOGLE_OAUTH_ACCESS_TOKEN}` } });
    test(s, 'read project Authentication configuration', r, r.ok ? { emailPasswordEnabled: r.data?.signIn?.email?.enabled === true, phoneEnabled: r.data?.signIn?.phoneNumber?.enabled === true } : {});
    if (r.ok) s.authentication = 'Google OAuth accepted';
  } // OAuth admin inspection is optional; CLI/MCP setup and the provider probe also verify availability.
  if (env.GOOGLE_APPLICATION_CREDENTIALS || (env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)) {
    try {
      const { firebaseAdminAuth } = await import('../infra/firebase-admin.ts');
      const { getApps } = await import('firebase-admin/app');
      const auth=firebaseAdminAuth();
      const app=getApps().find(app=>app.name==='vaanibandhu-infra');
      const credential=app?.options.credential;
      if(!credential)throw new Error('MISSING_SERVER_CREDENTIAL');
      const start=performance.now();
      const grant=await credential.getAccessToken();
      test(s,'service-account OAuth credential exchange',{ok:!!grant.access_token,ms:Math.round(performance.now()-start)});
      // A random nonexistent UID verifies Auth read permission without listing users.
      let accepted=false;
      try { await auth.getUser(`phase0-verification-${randomBytes(16).toString('hex')}`); accepted=true; }
      catch(e){if(e.code==='auth/user-not-found')accepted=true;else throw e;}
      test(s,'Firebase Admin Auth read permission (nonexistent UID; no writes)',{ok:accepted});
      s.authentication='public API and server service-account authentication verified';
    } catch(e){test(s,'Firebase server credential verification',{ok:false,error:errorCode(e)});s.status='RED';}
  }
  if (env.FIREBASE_TEST_ID_TOKEN) {
    try {
      // Native TS stripping is available with project-local Node 24.
      const { verifyFirebaseIdToken } = await import('../infra/firebase-admin.ts');
      await verifyFirebaseIdToken(env.FIREBASE_TEST_ID_TOKEN);
      test(s, 'verify supplied Firebase ID token with revocation check', {ok:true}); s.authentication = 'ID token verified';
    } catch (e) { test(s, 'verify supplied ID token', {ok:false,error:errorCode(e)}); s.status='RED'; }
  } else s.missing.push('FIREBASE_TEST_ID_TOKEN (end-to-end token verification)');
  if(!s.missing.length&&s.status!=='RED'&&s.tests.every(t=>t.ok))s.status='GREEN';
}

const documentedToolModels = ['openai/gpt-oss-20b','openai/gpt-oss-120b','openai/gpt-oss-safeguard-20b','qwen/qwen3.8-27b','minimaxai/minimax-m2.7','meta-models/muse-spark-open','llama-3.3-70b-versatile','llama-3.1-8b-instant'];
async function groq() {
  const s = service('Groq', ['GROQ_API_KEY']);
  if (s.missing.length) return;
  const headers = { Authorization: `Bearer ${env.GROQ_API_KEY}` };
  const models = await request('https://api.groq.com/openai/v1/models', { headers });
  test(s, 'authenticated model discovery', models);
  if (!models.ok) { s.status='RED'; return; }
  s.authentication='API key accepted';
  const ids = (models.data?.data ?? []).filter(m => m.active !== false).map(m => m.id);
  s.availableToolCallingModels = documentedToolModels.filter(id => ids.includes(id));
  s.availableWhisperModels = ids.filter(id => id.includes('whisper'));
  const llm = env.GROQ_LLM_MODEL;
  const chat = await request('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST', headers: { ...headers, 'Content-Type':'application/json' },
    body: JSON.stringify({ model: llm, temperature: 0, max_completion_tokens: 512, ...(llm.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' } : {}), messages:[{role:'user',content:'Call infrastructure_check with status ok.'}], tools:[{type:'function',function:{name:'infrastructure_check',description:'A harmless connectivity probe; no external side effects.',parameters:{type:'object',properties:{status:{type:'string',enum:['ok']}},required:['status']}}}], tool_choice:{type:'function',function:{name:'infrastructure_check'}} }),
  });
  const toolCall = chat.data?.choices?.[0]?.message?.tool_calls?.[0];
  test(s, 'LLM function-call generation (tool is never executed)', {...chat,ok:chat.ok && toolCall?.function?.name === 'infrastructure_check'}, { model: llm });
  const sample='artifacts/audio/groq-test.wav';
  if (fs.existsSync(sample)) {
    const bytes=fs.readFileSync(sample); const audio=waveInfo(bytes);
    const form=new FormData(); form.set('file',new Blob([bytes],{type:'audio/wav'}),'groq-test.wav'); form.set('model',env.GROQ_WHISPER_MODEL); form.set('language','en'); form.set('response_format','json'); form.set('temperature','0');
    const transcription=await request('https://api.groq.com/openai/v1/audio/transcriptions',{method:'POST',headers,body:form});
    test(s,'Whisper transcription of local synthetic speech',{...transcription,ok:transcription.ok && /infrastructure|verification|sample/i.test(transcription.data?.text ?? '')},{model:env.GROQ_WHISPER_MODEL,audio,transcriptMatchesSample:/infrastructure|verification|sample/i.test(transcription.data?.text ?? '')});
  } else test(s,'Whisper transcription',{ok:false,error:'MISSING_LOCAL_AUDIO_SAMPLE'});
  s.status=s.tests.every(t=>t.ok)?'GREEN':'RED';
}

async function sarvam() {
  const s=service('Sarvam AI',['SARVAM_API_KEY']); s.model=env.SARVAM_TTS_MODEL;
  if(s.missing.length) return;
  // Four short authorized samples only; no account, billing, subscription or top-up mutations.
  const samples=[['en-IN','Hello. Welcome to VaaniBandhu.'],['hi-IN','नमस्ते। वाणीबंधु में आपका स्वागत है।'],['bn-IN','নমস্কার। বাণীবন্ধুতে আপনাকে স্বাগতম।'],['ta-IN','வணக்கம். வாணிபந்துவிற்கு வரவேற்கிறோம்.']];
  await Promise.all(samples.map(async([language,text])=>{
    const r=await request('https://api.sarvam.ai/text-to-speech',{method:'POST',headers:{'api-subscription-key':env.SARVAM_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({text,language_code:language,model:env.SARVAM_TTS_MODEL,speaker:env.SARVAM_TTS_MODEL==='bulbul:v3'?'shubh':SARVAM_VOICES[language.slice(0,2)],output_audio_codec:'wav',speech_sample_rate:24000})});
    if(!r.ok){ test(s,`${language} TTS`,r); return; }
    try { const bytes=Buffer.from(r.data?.audios?.[0] ?? '','base64'); const info=waveInfo(bytes); const file=`artifacts/audio/sarvam-${language}.wav`; fs.writeFileSync(file,bytes); test(s,`${language} synthesis and PCM WAV validation`,r,{file,audio:info}); }
    catch(e){ test(s,`${language} audio validation`,{ok:false,error:errorCode(e),ms:r.ms}); }
  }));
  s.authentication=s.tests.some(t=>t.ok)?'API key accepted':'unverified'; s.status=s.tests.every(t=>t.ok)?'GREEN':'RED';
}

async function n8n(){
  const s=service('n8n Community Edition',[]);
  try { const raw=execFileSync('docker',['version','--format','{{json .}}'],{stdio:['ignore','pipe','pipe'],timeout:15000}).toString(); const data=JSON.parse(raw); test(s,'Docker engine',{ok:!!data.Server},{clientVersion:data.Client?.Version}); }
  catch { test(s,'Docker engine',{ok:false,error:'DOCKER_ENGINE_UNAVAILABLE'}); }
  try { execFileSync('docker',['compose','--env-file','.env','-f','infra/n8n/compose.yaml','config','--quiet'],{stdio:'pipe',timeout:15000});test(s,'Compose validation',{ok:true}); }
  catch { test(s,'Compose validation',{ok:false,error:'COMPOSE_CONFIG_FAILED'}); }
  const health=await request(`http://127.0.0.1:${env.N8N_PORT || '5678'}/healthz`); test(s,'local n8n health',health);
  const settings=await request(`http://127.0.0.1:${env.N8N_PORT || '5678'}/rest/settings`);
  const needsOwner=settings.data?.data?.userManagement?.showSetupOnFirstLoad??settings.data?.userManagement?.showSetupOnFirstLoad;
  test(s,'n8n owner account setup completed',{...settings,ok:settings.ok&&needsOwner===false});
  s.authentication=needsOwner===false?'owner setup completed; login not exercised':'owner setup pending or unverified';
  if(s.tests.every(t=>t.ok))s.status='GREEN';
}

const tasks={supabase,firebase,groq,sarvam,n8n};
const only=process.argv.find(a=>a.startsWith('--only='))?.slice(7).split(',');
const prior=only&&fs.existsSync('artifacts/infrastructure-results.json')?JSON.parse(fs.readFileSync('artifacts/infrastructure-results.json','utf8')):null;
await Promise.allSettled(Object.entries(tasks).filter(([name])=>!only||only.includes(name)).map(([,task])=>task())).then(items=>items.forEach((item,i)=>{
  if(item.status==='rejected')results.services.push({name:`Verifier task ${i}`,status:'RED',tests:[{ok:false,error:errorCode(item.reason)}]});
}));
if(prior)results.services.push(...prior.services.filter(old=>!results.services.some(s=>s.name===old.name)));
fs.writeFileSync('artifacts/infrastructure-results.json',JSON.stringify(results,null,2)+'\n');
for(const s of results.services)console.log(`${s.status} ${s.name}: ${s.tests.filter(t=>t.ok).length}/${s.tests.length} checks passed; missing ${s.missing?.join(', ') || 'none'}`);
console.log('Redacted evidence saved to artifacts/infrastructure-results.json');
process.exitCode=results.services.some(s=>s.status==='RED')?1:0;
