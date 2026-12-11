import fs from 'node:fs';
import assert from 'node:assert/strict';
import 'dotenv/config';
const file='artifacts/manual-demo/live-typed-voice.json';
if(fs.existsSync(file)){console.log('Existing bounded typed-model probe retained; no repeat provider calls.');process.exit(0);}
assert.equal(process.env.SARVAM_SYNTHESIS_ENABLED,'false');assert.notEqual(process.env.TELEGRAM_OUTBOUND_ENABLED,'true');
const account=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts.find(a=>a.key==='contractor');
const fixture=JSON.parse(fs.readFileSync('artifacts/manual-demo/fixtures.json','utf8'));
const result={mode:'Actual running API and live Groq typed-text interpretation; no microphone or Sarvam synthesis',steps:[],passed:false,sarvamCalls:0,telegramSends:0};
let token;
const api=async(path,body)=>{const r=await fetch('http://127.0.0.1:3100/api'+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)});const data=await r.json();if(!r.ok)throw Error('HTTP_'+r.status+'_'+(data.code||'UNAVAILABLE'));return data;};
try{
 const auth=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+process.env.FIREBASE_API_KEY,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:account.email,password:account.password,returnSecureToken:true})});assert.equal(auth.status,200);token=(await auth.json()).idToken;
 const fresh=await api('/voice/session',{fresh:true});let sessionId=fresh.sessionId||fresh.id;
 const day=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'long',year:'numeric'}).format(new Date(fixture.voiceWindow.start));
 let turn=await api('/voice/turn',{text:`Assign Rahul to review the courtyard signage at Block B on ${day} from 4 pm to 5 pm. Instructions: review the printed signage plan with the supervisor.`,locale:'en',sessionId});sessionId=turn.sessionId;
 result.steps.push({stage:'Ambiguous name',actionStatus:turn.actionStatus,replyText:turn.replyText,pendingAction:!!turn.pendingAction});assert.equal(turn.actionStatus,'needs_clarification');assert.equal(turn.pendingAction,null);assert.match(turn.replyText,/Rahul/i);
 turn=await api('/voice/turn',{text:'Rahul the Painter.',locale:'en',sessionId});result.steps.push({stage:'Selected Painter',actionStatus:turn.actionStatus,replyText:turn.replyText});if(turn.actionStatus==='needs_clarification'){turn=await api('/voice/turn',{text:`Work title: Review courtyard signage. Instructions: review the printed signage plan with the supervisor. Location: Block B. Start ${day} at 4 pm and finish at 5 pm. Assign Rahul the Painter.`,locale:'en',sessionId});result.steps.push({stage:'Required work details supplied',actionStatus:turn.actionStatus,replyText:turn.replyText});}assert.equal(turn.actionStatus,'awaiting_confirmation');
 const d=turn.pendingAction;assert.equal(d.payload.workerUserId,fixture.users.find(a=>a.key==='rahul-painter').userId);
 turn=await api('/voice/turn',{text:'Yes',locale:'en',sessionId,reviewedAction:{id:d.id,version:d.version,payloadHash:d.payload_hash}});assert.equal(turn.actionStatus,'committed');result.steps.push({stage:'Bound spoken-text confirmation',actionStatus:turn.actionStatus,recordType:turn.result?.recordType});result.passed=true;
}catch(e){result.error=e.message;console.log('Live typed voice probe did not fully pass: '+e.message);}
finally{if(token)await api('/voice/session',{fresh:true}).catch(()=>{});fs.writeFileSync(file,JSON.stringify(result,null,2));}
console.log('Bounded typed voice probe recorded. Human microphone acceptance remains pending.');
