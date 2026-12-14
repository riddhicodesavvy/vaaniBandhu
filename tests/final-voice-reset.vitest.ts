import {it,expect,vi,afterEach,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {validateRecognizedSpeech,validateIncomingText,operationalText} from '../server/speech-language.ts';
import {responseRequest,responseMessage} from '../server/assistant-backup.ts';
import {voiceFailureText} from '../server/voice-feedback.ts';
import {validatePlan,voiceTurn} from '../server/voice.ts';
import {createApi} from '../server/api.ts';
import {validateCanonicalPlan} from '../server/canonical-plan.ts';
import type {CanonicalInterpreter} from '../server/canonical-orchestrator.ts';
import {draftAction,confirmAction,listTasks} from '../server/domain.ts';
import {todayTask} from '../web/src/services/workspace-metrics.ts';
import {transaction,closePool,type Principal} from '../server/db.ts';

afterEach(()=>vi.unstubAllEnvs());afterAll(closePool);
it.each([['english','en'],['hindi','hi'],['bengali','bn'],['tamil','ta']])('keeps actual detected %s separate from registered response preference', (language,expected)=>{
 expect(validateRecognizedSpeech({text:'A valid utterance',language})).toMatchObject({text:'A valid utterance',detectedLanguage:expected,languageEvidence:'provider_metadata'});
});
it.each(['malayalam','kannada'])('refuses confidently detected %s without forcing it into another transcript',language=>{
 expect(()=>validateRecognizedSpeech({text:'Recognized speech',language})).toThrow(expect.objectContaining({code:'UNSUPPORTED_SPOKEN_LANGUAGE'}));
});
it('treats absent language metadata and no-speech metadata as uncertainty, never invented confidence',()=>{
 expect(()=>validateRecognizedSpeech({text:'hello'})).toThrow(expect.objectContaining({code:'SPOKEN_LANGUAGE_UNCERTAIN'}));
 expect(()=>validateRecognizedSpeech({text:'hello',language:'en',segments:[{no_speech_prob:.95}]})).toThrow(expect.objectContaining({code:'SPOKEN_LANGUAGE_UNCERTAIN'}));
 expect(()=>validateIncomingText('എനിക്ക് ഇന്ന് എന്താണ് ജോലി')).toThrow(expect.objectContaining({code:'UNSUPPORTED_SPOKEN_LANGUAGE'}));
 expect(()=>validateIncomingText('ಇಂದು ನನಗೆ ಯಾವ ಕೆಲಸ ಇದೆ')).toThrow(expect.objectContaining({code:'UNSUPPORTED_SPOKEN_LANGUAGE'}));
});
it('routes high-confidence romanized reads without fabricating transcript text or assuming Latin is English',()=>{
 expect(operationalText('Aajke amar ki ki kaaj ache?')).toBe('What work do I have today?');
 expect(operationalText('আজকে আমার কী কী কাজ আছে?')).toBe('আজকে আমার কী কী কাজ আছে?');
 expect(operationalText('Aaj mujhe kaam karne hain')).toBe('What work do I have today?');
 expect(operationalText('Assign Rahul painting work')).toBe('Assign Rahul painting work');
});
it('maps only completed Responses function proposals through the existing typed validator',()=>{
 const request=responseRequest([{role:'system',content:'Safe scope'},{role:'user',content:'List workers'}],[{type:'function',function:{name:'read_records',parameters:{type:'object'}}}]);
 expect(request).toMatchObject({store:false,max_output_tokens:1200,input:[{role:'user',content:'List workers'}],tools:[{type:'function',name:'read_records'}]});
 const message=responseMessage({status:'completed',output:[{type:'function_call',call_id:'1',name:'read_records',arguments:'{"read":"workers"}'}]});
 expect(validatePlan(message)).toMatchObject({kind:'read',read:'workers'});
 expect(()=>validatePlan(responseMessage({status:'completed',output:[{type:'function_call',name:'execute_sql',arguments:'{}'}]}))).toThrow(expect.objectContaining({code:'INVALID_TOOL_PROPOSAL'}));
 expect(()=>responseMessage({status:'incomplete',output:[]})).toThrow();
});
it('returns a single clear native unsupported-language response',()=>{
 expect(voiceFailureText('UNSUPPORTED_SPOKEN_LANGUAGE','bn')).toBe('দুঃখিত, এই ভাষাটি এখন সমর্থিত নয়। বাংলা, হিন্দি, ইংরেজি অথবা তামিল ভাষায় বলুন।');
});
it.each(['contractor','worker','hospital'] as const)('locks ordinary %s profile-language mutations before any database write',async role=>{
 const app=createApi({authenticate:(req,_res,next)=>{req.principal={id:randomUUID(),role,locale:'bn'} as Principal;next();}}),server=app.listen(0,'127.0.0.1');await new Promise<void>(resolve=>server.once('listening',resolve));
 try{const address=server.address() as {port:number};const r=await fetch('http://127.0.0.1:'+address.port+'/api/me/preferences',{method:'PATCH',headers:{'Content-Type':'application/json'},body:'{"locale":"en"}'});expect(r.status).toBe(403);expect(await r.json()).toMatchObject({code:'PROFILE_LANGUAGE_MANAGED'});}finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
it.skipIf(process.env.VB_AUDIT_ISOLATED!=='true')('Bijoy native and romanized today reads use current scoped records, keep Bengali output and never mutate business data',async()=>{
 vi.stubEnv('GROQ_ASSISTANT_ENABLED','false');vi.stubEnv('GROQ_TRANSLATION_ENABLED','false');vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','false');vi.stubEnv('TTS_LIVE_CALLS_ENABLED','false');
 const {demoPrincipal}=await import('./helpers/demo.ts');
 const p=(await demoPrincipal('bijoy')).principal,owner=(await demoPrincipal('contractor')).principal;expect(p.locale).toBe('bn');expect(p.timezone).toBe('Asia/Kolkata');
 const act=async(type:any,payload:any)=>{const draft=await draftAction(owner,type,payload,randomUUID());return (await confirmAction(owner,draft.id,draft.version,draft.payload_hash,randomUUID(),randomUUID())).body.record;};
 const day=new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),startsAt=day+'T09:00:00+05:30',endsAt=day+'T10:00:00+05:30';
 const shift=await act('create_shift',{workerUserId:p.id,startsAt,endsAt,label:'Isolated today-read fixture shift'});let task:any;
 try{
 task=await act('create_task',{workerUserId:p.id,title:'Isolated current-day record',instructions:'Synthetic source instructions;no physical work.',location:'Isolated review area',scheduledStart:startsAt,scheduledEnd:endsAt});
 const expected=(await listTasks(p)).filter(record=>todayTask(record,p.timezone!)).map(record=>record.id).sort();expect(expected).toEqual([task.id]);
 const snapshot=()=>transaction(p,async db=>(await db.query('SELECT count(*)::int n,md5(string_agg(id::text||version::text,\',\' ORDER BY id)) digest FROM vb.tasks')).rows[0]);
 const before=await snapshot();let first:any;
 // Exact original utterances are retained. Injected plans verify scoped data,
 // registered response language and no mutation, not language comprehension.
 const interpret=vi.fn<CanonicalInterpreter>(async()=>validateCanonicalPlan({primaryIntent:'task_query',mode:'read',temporal:{kind:'today'}}));
 for(const text of ['আজকে আমার কী কী কাজ আছে?','Aajke amar ki ki kaaj ache?']){const reply=await voiceTurn(p,{text,locale:'en',allSites:true},randomUUID(),'pwa',{interpreter:interpret});expect(reply.actionStatus).toBe('read_only');expect(reply.replyText).toMatch(/[\u0980-\u09ff]/);expect(reply.transcript).toBe(text);expect(reply.pendingAction).toBeNull();const ids=(reply.records as any[]).map(t=>t.id).sort();expect(ids).toEqual(expected);if(first)expect(ids).toEqual(first);first=ids;}
 expect(interpret).toHaveBeenCalledTimes(2);for(const call of interpret.mock.calls)expect(call[1]).toMatchObject({locale:'bn',role:'worker'});
 expect(await snapshot()).toEqual(before);
 await expect(voiceTurn(p,{text:'എനിക്ക് ഇന്ന് എന്താണ് ജോലി',locale:'en'},randomUUID())).rejects.toMatchObject({code:'UNSUPPORTED_SPOKEN_LANGUAGE'});expect(await snapshot()).toEqual(before);
 }finally{if(task)await act('cancel_task',{taskId:task.id,expectedVersion:task.version,reason:'Today-read fixture complete;retain historical records.'});await act('cancel_shift',{shiftId:shift.id,expectedVersion:shift.version,reason:'Today-read fixture complete;retain historical records.'});}
},90000);

it('does not confuse the Bengali deadline follow-up with completed-task filtering',async()=>{const {taskQueryFilter,operationalQuestion}=await import('../server/voice-queries.ts');const task={id:'unfinished',cancelled:false,assignments:[{state:'assigned'}],scheduled_start:'2026-12-06T03:30:00Z',scheduled_end:'2026-12-06T12:30:00Z'};expect(operationalQuestion('কাজটা কখন শেষ করতে হবে?')).toBe(true);expect(taskQueryFilter([task],'কাজটা কখন শেষ করতে হবে?','Asia/Kolkata')).toEqual([task]);});

it('binds automatic recognition metadata to the exact authenticated actor, scope and transcript',async()=>{vi.stubEnv('INTERNAL_SIGNING_KEY','synthetic-recognition-test-signing-key');const {recognitionProof,recognizedLocale}=await import('../server/recognition-proof.ts');const p={id:randomUUID(),organizationId:randomUUID(),siteId:randomUUID(),locale:'bn'} as Principal;const ticket=recognitionProof(p,'What work is due?','en');expect(recognizedLocale(p,'What work is due?',ticket)).toBe('en');expect(p.locale).toBe('bn');expect(()=>recognizedLocale(p,'Approve all work',ticket)).toThrow(expect.objectContaining({code:'RECOGNITION_CHANGED'}));expect(()=>recognizedLocale({...p,id:randomUUID()},'What work is due?',ticket)).toThrow(expect.objectContaining({code:'RECOGNITION_CHANGED'}));});

it('distinguishes outstanding work from wages while recognizing an owe query',async()=>{const {financialQuestion}=await import('../server/financial-queries.ts');expect(financialQuestion('What are my outstanding tasks?')).toBe(false);expect(financialQuestion('How much do I owe my workers?')).toBe(true);expect(financialQuestion('আমার কত টাকা পাওনা আছে?')).toBe(true);});
