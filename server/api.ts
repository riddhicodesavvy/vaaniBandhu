import {hospitalSimulationEnabled} from './hospital-simulation.ts';
import {withTurnCatalog} from './turn-catalog.ts';
import {createConstructionSite} from './site-management.ts';
import {deferSpeech} from './deferred-speech.ts';
import {databasePriority} from './db-priority.ts';
import {synthesize} from './media.ts';
import {recognitionProof,recognizedLocale} from './recognition-proof.ts';
import {businessTranslation} from './business-translation.ts';
import {retainRecording,originalRecording} from './source-recordings.ts';
import {listLeave,listAllocations} from './leave-wages.ts';
import {siteLocation} from './site-location.ts';
import {conversationHistory} from './conversation-history.ts';
import {workspaceSnapshot,streamWorkspace} from './live-workspace.ts';
import {scopedRows,scopedData} from './scoped-read.ts';
import {principalAtSite,authorizedSites} from './sites.ts';
import {voiceFailure} from './voice-feedback.ts';
import * as telegramEnrollment from './telegram-linking.ts';
import express,{type ErrorRequestHandler} from 'express';
import cors from 'cors';
import helmet from 'helmet';
import {rateLimit} from 'express-rate-limit';
import multer from 'multer';
import {randomUUID} from 'node:crypto';
import {z} from 'zod';
import {env,publicFirebaseConfig,publicAuthEmulatorUrl} from './config.ts';
import {authenticate,type AuthenticatedRequest} from './auth.ts';
import {verifyFirebaseIdToken} from '../infra/firebase-admin.ts';
import {assertLocalDemoRequest} from './local-demo-guard.ts';
import {AppError} from './errors.ts';
import {browserFallbackEnabled} from './tts/engine.ts';
import {withBrowserSpeech,authorizeBrowserSpeech,speechAuthorizationInput} from './tts/browser-policy.ts';
import {draftInput,confirmationInput,incidentInput} from './contracts.ts';
import * as domain from './domain.ts';
import * as enrollment from './enrollment.ts';
import {bootstrapContractorWorkspace,customerOnboardingStatus} from './customer-onboarding.ts';
import {readInput,turnInput,readAloud,voiceTurn,verifiedRead,translate,previewDraft} from './voice.ts';
import {bindDraft,getConversation,startConversation,replaceConversation,recoverableConversations,recoverConversation,scheduledToday} from './voice-actions.ts';
import {transaction,databaseReadiness,type Principal} from './db.ts';
import {apiOrigins} from './runtime-config.ts';
import {transcribe,transcribeDetected,readAudio} from './media.ts';
import {automationAuth,automationTick,reminderTick,internalNotificationTick} from './automation.ts';
import * as procurement from './procurement.ts';
import {workforceData} from './workforce-p1.ts';
import {p1Data,recommendWorkers} from './p1-operations.ts';
import {uploadCompletionPhoto,readCompletionPhoto} from './completion-photos.ts';

export function createApi(dependencies:{authenticate?:express.RequestHandler;sponsorAdapters?:(p:Principal)=>ReturnType<typeof procurement.sponsors>}={}){
 const app=express();app.disable('x-powered-by');
 app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'none'"],frameAncestors:["'none'"],baseUri:["'none'"],formAction:["'none'"]}}}));
 const origins=apiOrigins();
 app.use(cors({origin:(origin,cb)=>cb(null,!origin||origins.has(origin)),allowedHeaders:['Content-Type','Authorization','Idempotency-Key','X-Organization-Id','X-Site-Id','X-Facility-Id'],exposedHeaders:['X-Request-Id','Idempotency-Replayed']}));
 app.use((req,res,next)=>{const requestId=randomUUID(),start=performance.now();Object.assign(req,{requestId});res.set('X-Request-Id',requestId);res.set('Cache-Control','no-store');const origEnd=res.end.bind(res);res.end=((...args:any[])=>{if(!res.headersSent)res.set('Server-Timing',`total;dur=${(performance.now()-start).toFixed(1)}`);return origEnd(...args);}) as any;next();});
 app.use(rateLimit({windowMs:60000,limit:300,standardHeaders:'draft-8',legacyHeaders:false,message:{code:'RATE_LIMITED',message:'Please wait and retry.',retryable:true}}));
 app.use(express.json({limit:'1mb'}));
 app.get('/api/health',(_req,res)=>res.json({service:'vaanibandhu-api',status:'ok'}));
 app.get('/api/ready',async(_req,res)=>{let ready=false;try{ready=await databaseReadiness();}catch{}res.status(ready?200:503).json({service:'vaanibandhu-api',status:ready?'ready':'not_ready',database:ready?'ready':'unavailable'});});
 app.get('/api/config',(_req,res)=>res.json({firebase:publicFirebaseConfig(),authEmulatorUrl:publicAuthEmulatorUrl(),hospitalSimulationEnabled:hospitalSimulationEnabled(),customerOnboardingEnabled:env.CUSTOMER_ONBOARDING_ENABLED==='true',ttsBrowserFallbackEnabled:browserFallbackEnabled(),languages:['en','hi','bn','ta'],simulationOnly:env.LOCAL_FICTIONAL_DEMO_ENABLED==='true'&&env.NODE_ENV!=='production',telegramBotUsername:env.TELEGRAM_BOT_USERNAME}));
 const onboardingRateMessage={code:'RATE_LIMITED',message:'Please wait before retrying workspace setup.',retryable:true};
 const onboardingLimit=rateLimit({windowMs:60000,limit:60,standardHeaders:'draft-8',legacyHeaders:false,message:onboardingRateMessage});
 const onboardingStatusLimit=rateLimit({windowMs:60000,limit:30,keyGenerator:req=>req.onboardingIdentity!.uid,standardHeaders:'draft-8',legacyHeaders:false,message:onboardingRateMessage});
 const onboardingCreateLimit=rateLimit({windowMs:3600000,limit:10,keyGenerator:req=>req.onboardingIdentity!.uid,standardHeaders:'draft-8',legacyHeaders:false,message:onboardingRateMessage});
 app.use('/api/onboarding',onboardingLimit,async(req,_res,next)=>{
  if(env.CUSTOMER_ONBOARDING_ENABLED!=='true')throw new AppError(404,'ONBOARDING_UNAVAILABLE','Workspace setup is not enabled.');
  const bearer=req.header('authorization');if(!bearer?.startsWith('Bearer ')||bearer.length>10000)throw new AppError(401,'AUTH_REQUIRED','Sign in before setting up a workspace.');
  let decoded;try{decoded=await verifyFirebaseIdToken(bearer.slice(7));}catch{throw new AppError(401,'INVALID_TOKEN','Sign in again.');}
  assertLocalDemoRequest(decoded.uid,req);Object.assign(req,{onboardingIdentity:decoded});next();
 });
 app.get('/api/onboarding/status',onboardingStatusLimit,async(req,res)=>res.json(await customerOnboardingStatus(req.onboardingIdentity!)));
 app.post('/api/onboarding/workspace',onboardingCreateLimit,async(req,res)=>{const result=await bootstrapContractorWorkspace(req.onboardingIdentity!,req.body,req.header('Idempotency-Key'),req.requestId);res.status(result.replayed?200:201).json(result);});
 const enrollmentRedeemLimit=rateLimit({windowMs:60000,limit:10,standardHeaders:'draft-8',legacyHeaders:false,message:{code:'RATE_LIMITED',message:'Please wait before retrying invitation redemption.',retryable:true}});
 app.post('/api/enrollment/redeem',enrollmentRedeemLimit,async(req,res)=>{
  const input=z.object({code:z.string().regex(/^[a-f0-9]{32}$/),displayName:z.string().trim().min(1).max(120),trade:z.string().trim().min(1).max(80),locale:z.enum(['en','hi','bn','ta'])}).strict().parse(req.body);
  const bearer=req.header('authorization');if(!bearer?.startsWith('Bearer ')||bearer.length>10000)throw new AppError(401,'AUTH_REQUIRED','Authenticate before redeeming an invitation.');
  let decoded;try{decoded=await verifyFirebaseIdToken(bearer.slice(7));}catch{throw new AppError(401,'INVALID_TOKEN','Sign in again.');}
  assertLocalDemoRequest(decoded.uid,req);
  res.status(202).json(await enrollment.redeemEnrollment(decoded.uid,input));
 });
 app.post('/api/internal/dispatch',automationAuth,async(req,res)=>{const input=z.object({mode:z.enum(['dispatch','probe']).default('dispatch')}).strict().parse(req.body);res.json(await automationTick(input.mode,'n8n'));});
 app.post('/api/internal/reminders',automationAuth,async(req,res)=>{const input=z.object({kind:z.enum(['procurement','materials','assignments','wages','hospital'])}).strict().parse(req.body);res.json(await reminderTick(input.kind));});
 app.post('/api/internal/notifications',automationAuth,async(_req,res)=>res.json(await internalNotificationTick()));
 app.use('/api',(req,_res,next)=>withTurnCatalog(()=>databasePriority(req.path==='/live/workspace'?'background':'interactive',next)));
 app.use('/api',dependencies.authenticate||authenticate);
 app.use('/api',(req,_res,next)=>{
  const disabled=req.principal.customerService?.providerAccessEnabled===false;
  const needsProvider=req.method==='POST'&&(['/voice/turn','/voice/transcribe','/voice/content','/voice/read','/voice/speech/render','/supplier-research'].includes(req.path)||/^\/p1\/messages\/[^/]+\/translate$/.test(req.path)||(req.path==='/voice/bind'&&req.body.skipAudio!==true));
  if(disabled&&needsProvider){next(new AppError(403,'WORKSPACE_AI_INACTIVE','Voice and AI assistance have not been activated for this workspace. Use the manual tools.'));return;}
  next();
 });
 app.use('/api',(req,_res,next)=>{if(req.method!=='GET'&&['/incidents','/enrollment','/supplier-research','/procurements'].includes(req.path)&&!req.header('x-site-id')&&req.principal.role!=='hospital'&&req.scopes.filter(s=>s.organizationId===req.principal.organizationId&&s.role===req.principal.role&&s.siteId).length>1){if(['/enrollment','/supplier-research','/procurements'].includes(req.path)&&req.principal.role!=='contractor'){next();return;}next(new AppError(400,'SITE_REQUIRED','Choose a construction site using the site selector before creating this record.'));return;}next();});
 const voiceLimit=rateLimit({windowMs:60000,limit:12,standardHeaders:'draft-8',legacyHeaders:false,message:{code:'VOICE_RATE_LIMITED',message:'Please wait before another voice request.',retryable:true}});
 const transcriptionLimit=rateLimit({windowMs:60000,limit:12,keyGenerator:req=>req.principal.id,standardHeaders:'draft-8',legacyHeaders:false,message:{code:'VOICE_RATE_LIMITED',message:'Please wait before another recording.',retryable:true}});
 const contentLimit=rateLimit({windowMs:60000,limit:24,keyGenerator:req=>req.principal.id,standardHeaders:'draft-8',legacyHeaders:false,message:{code:'VOICE_RATE_LIMITED',message:'Please wait before another translation.',retryable:true}});
 const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1,fields:4}});
 app.post('/api/voice/transcribe',transcriptionLimit,upload.single('audio'),async(req,res)=>{const locale=req.principal.locale;if(!req.file)throw new AppError(400,'AUDIO_REQUIRED','Record a message or use the text field.');const recognition=await transcribeDetected(req.file.buffer,locale);const text=recognition.text;const sourceRecordingId=req.body.retainOriginal==='true'?await retainRecording(req.principal,req.file.buffer,recognition.detectedLanguage,true):undefined;res.json({...recognition,registeredLanguage:locale,recognitionTicket:recognitionProof(req.principal,text,recognition.detectedLanguage),sourceRecordingId});});
 app.post('/api/voice/turn',voiceLimit,upload.single('audio'),async(req,res)=>{const locale=req.principal.locale;const recognition=req.file?await transcribeDetected(req.file.buffer,locale):null;const text=recognition?.text||req.body.text;const spokenLocale=recognition?.detectedLanguage||(req.body.recognitionTicket?recognizedLocale(req.principal,text,String(req.body.recognitionTicket)):undefined);let focus=req.body.focus;if(typeof focus==='string'){try{focus=JSON.parse(focus);}catch{throw new AppError(400,'INVALID_INPUT','Choose the record again.');}}let reviewedAction=req.body.reviewedAction??null;if(typeof reviewedAction==='string'){try{reviewedAction=JSON.parse(reviewedAction);}catch{throw new AppError(400,'INVALID_INPUT','Review the current preview again.');}}const input=turnInput.parse({allSites:req.body.allSites===true||req.body.allSites==='true',text,locale,...(spokenLocale?{spokenLocale}:{}),...(req.body.sourceRecordingId?{sourceRecordingId:req.body.sourceRecordingId}:{}),reviewedAction,sessionId:req.body.sessionId||null,...(req.body.contextSiteId?{contextSiteId:req.body.contextSiteId}:{}),...(focus?{focus}:{})});const reply=await deferSpeech(()=>voiceTurn(req.principal,input,req.requestId));const speechPrincipal=reply.assignmentSiteId?await principalAtSite(req.principal,reply.assignmentSiteId):req.principal;res.json(await withBrowserSpeech(speechPrincipal,reply,input.locale));});
 app.get('/api/workspace',async(req,res)=>res.json({identity:{principal:req.principal,scopes:req.scopes},...await workspaceSnapshot(req.principal,req.query.allSites==='true')}));
 app.get('/api/live/workspace',streamWorkspace);
 app.get('/api/voice/session',async(req,res)=>res.json(await getConversation(req.principal)));
 app.get('/api/voice/procurement/status',async(req,res)=>{const id=z.uuid().parse(req.query.sessionId);const phase=await transaction(req.principal,async db=>{const row=(await db.query('SELECT context FROM vb.conversation_sessions WHERE id=$1 AND actor_id=$2 AND organization_id=$3 AND site_id IS NOT DISTINCT FROM $4 AND facility_id IS NOT DISTINCT FROM $5 AND expires_at>now()',[id,req.principal.id,req.principal.organizationId,req.principal.siteId,req.principal.facilityId])).rows[0];return row?.context?.supplier?.phase||null;});res.json({phase});});
 app.post('/api/voice/session/reset',async(req,res)=>{const v=z.object({previousSessionId:z.uuid().nullable(),disposition:z.enum(['preserve','discard']).optional()}).strict().parse(req.body);res.json(await replaceConversation(req.principal,v.previousSessionId,v.disposition));});
 app.get('/api/voice/drafts',async(req,res)=>res.json(await recoverableConversations(req.principal)));
 app.post('/api/voice/drafts/recover',async(req,res)=>{const v=z.object({sourceSessionId:z.uuid(),operation:z.string().max(40).optional()}).strict().parse(req.body);res.json(await recoverConversation(req.principal,v.sourceSessionId,v.operation));});
 app.post('/api/voice/session',async(req,res)=>{const input=z.object({fresh:z.boolean().default(false),taskId:z.uuid().optional()}).strict().parse(req.body||{});res.json(await startConversation(req.principal,input.fresh));});
 app.post('/api/voice/bind',async(req,res)=>{const v=z.object({sessionId:z.uuid(),draftId:z.uuid(),skipAudio:z.boolean().optional()}).strict().parse(req.body);const draft=await bindDraft(req.principal,v.sessionId,v.draftId);const preview=v.skipAudio?{replyText:draft.payload?.summary?String(draft.payload.summary):'',audioBindings:[],audioRef:null}:await deferSpeech(()=>previewDraft(req.principal,draft,req.principal.locale));res.json(await withBrowserSpeech(req.principal,{sessionId:v.sessionId,pendingAction:draft,transcript:'',actionStatus:'awaiting_confirmation',...preview},req.principal.locale));});
 app.post('/api/voice/content',contentLimit,async(req,res)=>{const v=readInput.parse({...req.body,locale:req.principal.locale});const result=await verifiedRead(req.principal,v.kind,v.id,v.allSites);const text=await translate(result.text,v.locale,Array.isArray(result.records)?result.records.flatMap((r:any)=>[r.location,r.display_name,r.summary?.patient,r.summary?.site,...(r.assignments||[]).map((a:any)=>a.display_name)].filter((v:unknown):v is string=>typeof v==='string')):[]);res.json({text,sourceText:result.text,translationStatus:v.locale==='en'?'source':text!==result.text?'machine_unreviewed':'unavailable_source_fallback'});});
 app.post('/api/voice/read',voiceLimit,async(req,res)=>res.json(await withBrowserSpeech(req.principal,await deferSpeech(()=>readAloud(req.principal,readInput.parse({...req.body,locale:req.principal.locale}))),readInput.parse({...req.body,locale:req.principal.locale}).locale)));
 app.post('/api/voice/speech/render',contentLimit,async(req,res)=>{const input=speechAuthorizationInput.parse(req.body);const permission=await authorizeBrowserSpeech(req.principal,input,true);res.json({audioRef:await synthesize(req.principal,input.text,input.locale,'wav',permission.bindings||[])});});
 app.post('/api/voice/speech/authorize',contentLimit,async(req,res)=>res.json(await authorizeBrowserSpeech(req.principal,speechAuthorizationInput.parse(req.body))));
 app.get('/api/recordings/:id',async(req,res)=>{const audio=await originalRecording(req.principal,z.uuid().parse(req.params.id));res.set('Cache-Control','private, no-store').type(audio.mimeType).send(audio.bytes);});
 app.get('/api/audio/:id',async(req,res)=>{const audio=await readAudio(req.principal,z.uuid().parse(req.params.id));res.type(audio.mimeType).send(audio.bytes);});
 app.post('/api/localized/:kind/:id',contentLimit,async(req,res)=>{const kind=z.enum(['task','message','leave','question','shift','attendance']).parse(req.params.kind),locale=req.principal.locale;res.json(await businessTranslation(req.principal,kind,z.uuid().parse(req.params.id),locale,req.body.revision?z.number().int().positive().parse(req.body.revision):undefined));});
 app.get('/api/site-location',async(req,res)=>res.json(await siteLocation(req.principal)));
 const siteCreateLimit=rateLimit({windowMs:3600000,limit:20,keyGenerator:req=>req.principal.organizationId+':'+req.principal.id,standardHeaders:'draft-8',legacyHeaders:false,message:{code:'SITE_CREATION_RATE_LIMITED',message:'Please wait before adding another site.',retryable:true}});
 app.post('/api/sites',siteCreateLimit,async(req,res)=>{const result=await createConstructionSite(req.principal,req.body,req.header('Idempotency-Key'),req.requestId);res.set('Idempotency-Replayed',String(result.replayed)).status(result.status).json(result.body);});
 app.get('/api/leave-requests',async(req,res)=>res.json(await scopedRows(req.principal,req.query.allSites==='true',listLeave)));
 app.get('/api/wage-allocations',async(req,res)=>res.json(await scopedRows(req.principal,req.query.allSites==='true',listAllocations)));
 app.get('/api/conversations',async(req,res)=>res.json(await scopedRows(req.principal,req.query.allSites==='true',at=>conversationHistory(at))));
 app.get('/api/conversations/:id',async(req,res)=>res.json(await conversationHistory(req.principal,z.uuid().parse(req.params.id))));
 app.get('/api/me',(req,res)=>{const r=req as AuthenticatedRequest;res.json({principal:r.principal,scopes:r.scopes,simulationOnly:true});});
 app.get('/api/summary',async(req,res)=>res.json((await workspaceSnapshot(req.principal,req.query.allSites==='true')).data.summary));
 app.get('/api/workforce',async(req,res)=>res.json(await scopedData(req.principal,req.query.allSites==='true',workforceData)));
 app.get('/api/p1',async(req,res)=>res.json(await scopedData(req.principal,req.query.allSites==='true',p1Data)));
 app.post('/api/workers/recommendations',async(req,res)=>res.json(await recommendWorkers(req.principal,req.body)));
 const photoUpload=multer({storage:multer.memoryStorage(),limits:{fileSize:2097152,files:1,fields:2}});
 app.post('/api/tasks/:id/photos',photoUpload.single('photo'),async(req,res)=>{if(!req.file)throw new AppError(400,'PHOTO_REQUIRED','Choose a photograph.');const result=await uploadCompletionPhoto(req.principal,z.uuid().parse(req.params.id),req.body,req.file.buffer,req.header('Idempotency-Key'),req.requestId);res.status(result.status).json(result.body);});
 app.get('/api/p1/photos/:id',async(req,res)=>{const photo=await readCompletionPhoto(req.principal,z.uuid().parse(req.params.id));res.type(photo.mime_type).send(photo.content);});
 app.post('/api/p1/messages/:id/translate',contentLimit,async(req,res)=>{const locale=req.principal.locale;const record=await transaction(req.principal,async db=>(await db.query('SELECT text,locale FROM vb.task_messages WHERE id=$1',[z.uuid().parse(req.params.id)])).rows[0]);if(!record)throw new AppError(404,'MESSAGE_NOT_FOUND','Message unavailable.');const text=locale===record.locale?record.text:await translate(record.text,locale,[],record.locale);res.json({text,sourceText:record.text,sourceLocale:record.locale,translationStatus:locale===record.locale?'source':text===record.text?'unavailable_source_fallback':'machine_unreviewed'});});
 const supplierLimit=rateLimit({windowMs:60000,limit:4,keyGenerator:req=>req.principal.id,standardHeaders:'draft-8',legacyHeaders:false,message:{code:'SUPPLIER_RESEARCH_RATE_LIMITED',message:'Please wait before another supplier research request.',retryable:true}});
 app.post('/api/supplier-research',supplierLimit,async(req,res)=>res.status(201).json(await procurement.researchSuppliers(req.principal,req.body,req.requestId,dependencies.sponsorAdapters?.(req.principal))));
 app.get('/api/supplier-research',async(req,res)=>res.json(await scopedRows(req.principal,req.query.allSites==='true',procurement.listResearch)));
 app.get('/api/supplier-research/:id',async(req,res)=>res.json(await procurement.getResearch(req.principal,z.uuid().parse(req.params.id))));
 app.get('/api/procurements',async(req,res)=>res.json(await scopedRows(req.principal,req.query.allSites==='true',procurement.listProcurements)));
 app.get('/api/procurements/:id',async(req,res)=>res.json(await procurement.getProcurement(req.principal,z.uuid().parse(req.params.id))));
 app.post('/api/procurements',async(req,res)=>{const result=await procurement.createProcurementDraft(req.principal,req.body,req.header('Idempotency-Key'),req.requestId);res.status(result.status).json(result.body);});
 app.post('/api/procurements/:id/review',async(req,res)=>{const input=z.object({version:z.number().int().positive()}).strict().parse(req.body);const result=await procurement.reviewProcurement(req.principal,z.uuid().parse(req.params.id),input.version,req.header('Idempotency-Key'),req.requestId);res.status(result.status).json(result.body);});
 app.patch('/api/me/preferences',async()=>{throw new AppError(403,'PROFILE_LANGUAGE_MANAGED','The registered account language is locked. An audited administrative recovery is required.');});
 app.get('/api/workers',async(req,res)=>{const q=typeof req.query.q==='string'?req.query.q.slice(0,120).toLowerCase():'';const rows=req.query.allSites==='true'?(await workspaceSnapshot(req.principal,true)).data.workers:await domain.listWorkers(req.principal,q);res.json(rows.filter(w=>(w.display_name+' '+w.trade+' '+w.worker_code).toLowerCase().includes(q)));});
 app.get('/api/workers/:id/schedule',async(req,res)=>{const person=z.uuid().parse(req.params.id);if(req.principal.role!=='contractor')throw new AppError(403,'DIRECTORY_FORBIDDEN','Only site supervisors can inspect workforce schedules.');res.json(await scopedRows(req.principal,req.query.allSites==='true',p=>transaction(p,async db=>(await db.query('SELECT s.* FROM vb.work_shifts s WHERE s.organization_id=$1 AND s.site_id=$2 AND s.worker_user_id=$3 AND NOT s.cancelled ORDER BY s.starts_at',[p.organizationId,p.siteId,person])).rows)));});
 app.get('/api/tasks',async(req,res)=>{const p=req.principal,tasks=await scopedRows(p,req.query.allSites==='true',domain.listTasks);res.json(req.query.today==='true'?scheduledToday(tasks,p.timezone||'Asia/Kolkata').filter(t=>!t.cancelled):tasks);});
 app.get('/api/tasks/:id/activity',async(req,res)=>{const id=z.uuid().parse(req.params.id),resolved=req.header('x-site-id')?{principal:req.principal}:await domain.getTaskAcrossSites(req.principal,id);res.json(await domain.getTaskActivity(resolved.principal,id));});
 app.get('/api/tasks/:id',async(req,res)=>{const id=z.uuid().parse(req.params.id);res.json(req.header('x-site-id')?await domain.getTask(req.principal,id):(await domain.getTaskAcrossSites(req.principal,id)).task);});
 app.get('/api/checklists',async(req,res)=>res.json(await domain.listChecklists((req as AuthenticatedRequest).principal)));
 app.get('/api/wages',async(req,res)=>res.json(await scopedRows(req.principal,req.query.allSites==='true',domain.listWages)));
 app.get('/api/clarifications',async(req,res)=>res.json(await scopedRows(req.principal,req.query.allSites==='true',domain.listClarifications)));
 app.get('/api/incidents',async(req,res)=>res.json(await scopedData(req.principal,req.query.allSites==='true',domain.listIncidents)));
 app.get('/api/notifications',async(req,res)=>res.json(await scopedData(req.principal,req.query.allSites==='true',domain.listNotifications)));
 const requireAssignmentSite=(req:express.Request)=>{if(!req.header('x-site-id')&&req.scopes.filter(s=>s.organizationId===req.principal.organizationId&&s.role==='contractor'&&s.siteId).length>1)throw new AppError(400,'SITE_REQUIRED','Choose which construction site this assignment is for.');};
 app.post('/api/actions',async(req,res)=>{const r=req as AuthenticatedRequest;const input=draftInput.parse(req.body);let p=r.principal;domain.roleGate(p,input.actionType);
  if(!req.header('x-site-id')&&p.role!=='hospital'&&req.scopes.filter(s=>s.organizationId===p.organizationId&&s.role===p.role&&s.siteId).length>1){
   const references:Record<string,string>={leaveId:'leave_requests',allocationId:'wage_allocations',taskId:'tasks',wageId:'wages',disputeId:'wage_disputes',materialId:'materials',shiftId:'work_shifts',availabilityId:'availability_periods',attendanceId:'attendance',requestId:'task_requests',procurementId:'procurements',clarificationId:'clarification_requests',incidentId:'incidents'};
   const payload=z.record(z.string(),z.unknown()).parse(input.payload);
   const reference=Object.entries(references).find(([key])=>typeof payload[key]==='string');
   if(!reference)throw new AppError(400,'SITE_REQUIRED','Choose a construction site using the site selector, then review this action.');
   const [key,table]=reference,id=z.uuid().parse(payload[key]);let found=false;
   for(const site of await authorizedSites(p)){const candidate=await principalAtSite(p,site.id);const row=await transaction(candidate,async db=>(await db.query(`SELECT id,site_id FROM vb.${table} WHERE id=$1 AND organization_id=$2`,[id,p.organizationId])).rows[0]);if(row){p=candidate;found=true;break;}}
   if(!found)throw new AppError(404,'RECORD_NOT_FOUND','The record is unavailable in your authorized sites.');
  }
  if(input.actionType==='create_task'||input.actionType==='create_group_task')await domain.validateAssignment(p,input.actionType,input.payload);
  res.status(201).json(await domain.draftAction(p,input.actionType,input.payload,r.requestId));});
 app.post('/api/actions/:id/confirm',async(req,res)=>{const r=req as AuthenticatedRequest;const input=confirmationInput.parse(req.body);const result=await domain.confirmAction(r.principal,z.uuid().parse(req.params.id),input.version,input.payloadHash,req.header('Idempotency-Key'),r.requestId);res.set('X-Commit-Observed-At',String(result.commitObservedAt)).set('Idempotency-Replayed',String(result.replayed)).status(result.status).json(result.body);});
 app.post('/api/actions/:id/cancel',async(req,res)=>res.json(await domain.cancelDraft((req as AuthenticatedRequest).principal,z.uuid().parse(req.params.id))));
 app.post('/api/tasks',async(req,res)=>{requireAssignmentSite(req);const r=req as AuthenticatedRequest;res.status(202).json(await domain.draftAction(r.principal,'create_task',req.body,r.requestId));});
 app.patch('/api/tasks/:id',async(req,res)=>{const r=req as AuthenticatedRequest;res.status(202).json(await domain.draftAction(r.principal,'revise_task',{...req.body,taskId:z.uuid().parse(req.params.id)},r.requestId));});
 app.post('/api/incidents',async(req,res)=>{const r=req as AuthenticatedRequest;const result=await domain.reportIncident(r.principal,incidentInput.parse(req.body),req.header('Idempotency-Key'),r.requestId);res.status(result.status).json(result.body);});
 app.post('/api/enrollment',async(req,res)=>{const r=req as AuthenticatedRequest;const result=await enrollment.createEnrollment(r.principal,req.header('Idempotency-Key'),r.requestId);res.status(result.status).json(result.body);});
 app.post('/api/enrollment/:userId/approve',async(req,res)=>{const r=req as AuthenticatedRequest;const result=await enrollment.approveWorker(r.principal,z.uuid().parse(req.params.userId),req.header('Idempotency-Key'),r.requestId);res.status(result.status).json(result.body);});
 app.post('/api/telegram/link',async(req,res)=>res.json(await telegramEnrollment.createTelegramLink((req as AuthenticatedRequest).principal)));
 app.get('/api/telegram/link',async(req,res)=>res.json(await telegramEnrollment.getTelegramLink((req as AuthenticatedRequest).principal)));
 app.delete('/api/telegram/link',async(req,res)=>res.json(await telegramEnrollment.revokeTelegramLink((req as AuthenticatedRequest).principal)));
 app.use((_req,res)=>{res.status(404).json({code:'NOT_FOUND',message:'Endpoint not found.',retryable:false});});
 const errors:ErrorRequestHandler=async(error,req,res,_next)=>{
  const requestId=(req as AuthenticatedRequest).requestId;console.error(JSON.stringify({component:'request_error',requestId,route:req.route?.path||'request',code:/^[A-Z_0-9]{2,80}$/.test(error?.code||'')?error.code:'INTERNAL_ERROR'}));
  if(error instanceof AppError){const p=(req as AuthenticatedRequest).principal;const locale=p?.locale;const feedback=p&&req.path.startsWith('/api/voice/')&&error.status!==401?await voiceFailure(p,error.code,locale,error.message):undefined;res.status(error.status).json({code:error.code,message:error.message,requestId,retryable:error.retryable,...(feedback?{voiceReply:feedback}:{})});return;}
  if(error instanceof z.ZodError){res.status(400).json({code:'INVALID_INPUT',message:'Check the required fields and allowed values.',requestId,retryable:false});return;}
  if(error instanceof multer.MulterError){res.status(error.code==='LIMIT_FILE_SIZE'?413:400).json({code:'INVALID_AUDIO_UPLOAD',message:'Use one audio recording smaller than 10 MB.',requestId,retryable:false});return;}
  const pgCode=typeof error?.code==='string'?error.code:'';if(['ECONNREFUSED','ENOTFOUND','ETIMEDOUT','08000','08003','08006','57P01','53300','57014'].includes(pgCode)){res.status(503).json({code:'DATABASE_UNAVAILABLE',message:'The database is temporarily unavailable. Your conversation is retained; retry this step when the connection returns.',requestId,retryable:true});return;}
  const status=pgCode==='42501'?403:['23505','23514','40001','55P03'].includes(pgCode)?409:500;
  // Never return SQL, tokens, query parameters, provider bodies or raw error stacks.
  res.status(status).json({code:status===403?'POLICY_DENIED':status===409?'STATE_CONFLICT':'INTERNAL_ERROR',message:status===403?'Your membership does not allow this operation.':status===409?'The current state, revision, schedule or clearance prevents this action. Reload and review.':'The operation could not be completed.',requestId,retryable:status===500||pgCode==='55P03'});
 };
 app.use(errors);return app;
}
