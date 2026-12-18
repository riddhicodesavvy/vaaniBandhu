import type {Principal} from './db.ts';
import type {CanonicalOperationPlan} from './canonical-plan.ts';
import {applyCorrections} from './correction-reducer.ts';
import {authorizedSites,principalAtSite} from './sites.ts';
import {requirementsSchema} from './sponsors/providers.ts';
import {missingProcurement} from './procurement-state.ts';
import {executeSupplierResearch,getResearch,createProcurementDraft,reviewProcurement} from './procurement.ts';
import {prepareCanonicalAction} from './canonical-actions.ts';
import {validateCanonicalPlan} from './canonical-plan.ts';
import {hash} from './idempotency.ts';
import {requireCondition} from './errors.ts';
import {enterOperation} from './conversation-context.ts';

function researchReply(result:Pick<import('./procurement.ts').ResearchResult,'suppliers'|'providerErrors'>,locale:Principal['locale']){
  let text=result.providerErrors.length?({en:'Supplier research did not fully complete. This does not establish that no suppliers exist.',hi:'आपूर्तिकर्ता खोज पूरी नहीं हुई। इससे आपूर्तिकर्ता न होने का निष्कर्ष नहीं निकलता।',bn:'সরবরাহকারী অনুসন্ধান সম্পূর্ণ হয়নি। এর অর্থ সরবরাহকারী নেই এমন নয়।',ta:'வழங்குநர் தேடல் முழுமையாக முடியவில்லை. வழங்குநர்கள் இல்லை என இதனால் கூற முடியாது.'}[locale]):({en:'Review the supplier evidence and limitations. No order or payment has been made.',hi:'आपूर्तिकर्ता के साक्ष्य और सीमाएं देखें। कोई ऑर्डर या भुगतान नहीं हुआ है।',bn:'সরবরাহকারীর প্রমাণ ও সীমাবদ্ধতা দেখুন। কোনও অর্ডার বা অর্থপ্রদান হয়নি।',ta:'வழங்குநர் ஆதாரங்களையும் வரம்புகளையும் மதிப்பாய்வு செய்யுங்கள். ஆர்டர் அல்லது பணம் செலுத்தப்படவில்லை.'}[locale]);
  const disabled=result.providerErrors.some(error=>error.code==='SPONSOR_LIVE_DISABLED');
  if(disabled)text=({en:'Live supplier research is paused. A separate research allowance is needed. This does not establish that no suppliers exist.',hi:'लाइव आपूर्तिकर्ता खोज रुकी है। अलग शोध अनुमति चाहिए। इससे आपूर्तिकर्ता न होने का निष्कर्ष नहीं निकलता।',bn:'লাইভ সরবরাহকারী অনুসন্ধান বন্ধ আছে। আলাদা অনুসন্ধান অনুমতি প্রয়োজন। এর অর্থ সরবরাহকারী নেই এমন নয়।',ta:'நேரடி வழங்குநர் தேடல் நிறுத்தப்பட்டுள்ளது. தனி தேடல் அனுமதி தேவை. வழங்குநர்கள் இல்லை என இதனால் கூற முடியாது.'}[locale]);
  const confirmed=result.suppliers.filter(supplier=>supplier.relevance==='confirmed');
  if(confirmed.length)text=confirmed.map(supplier=>supplier.name+(supplier.location?' — '+supplier.location:'')).join('\n')+'\n'+text;
 return text;
}

/** No natural-language parsing. Destination, timing and corrections are typed. */
export async function canonicalProcurement(p:Principal,plan:CanonicalOperationPlan,memory:Record<string,any>,requestId:string){
 requireCondition(p.role==='contractor',403,'CONTRACTOR_REQUIRED','Only contractors can prepare supplier research.');
 enterOperation(memory,{mode:plan.conversationRef==='resume'?'resume':'operation',operation:'procurement'});
 const continued=plan.conversationRef!=='new';
 const previous=continued?memory.supplier:undefined;
 if(plan.primaryIntent==='procurement_select'){
  const binding=previous?.researchBinding;
  requireCondition(previous?.researchId&&binding?.siteId===previous.siteId&&binding?.requirementsHash===hash(previous.requirements)&&!plan.corrections.length,409,'RESEARCH_CHANGED','Review the current supplier requirements and comparison before selecting.');
  p=await principalAtSite(p,binding.siteId);
  const comparison=await getResearch(p,previous.researchId);
  requireCondition(hash(comparison.requirements)===binding.requirementsHash,409,'RESEARCH_CHANGED','The comparison no longer matches the reviewed requirements.');
  const choice=plan.entities.supplierChoice;
  const selected=!choice?[]:'index' in choice?[comparison.suppliers[choice.index-1]].filter(Boolean):'id' in choice?comparison.suppliers.filter(s=>s.id===choice.id):comparison.suppliers.filter(s=>s.name.toLocaleLowerCase()===choice.name.toLocaleLowerCase());
  requireCondition(selected.length===1,409,'SUPPLIER_CHOICE_REQUIRED','Choose exactly one supplier from the current comparison.');
  const supplier=selected[0],r=comparison.requirements;
  requireCondition(r.quantity&&r.unit,409,'QUANTITY_REQUIRED','Review quantity and unit before preparing procurement.');
  const created=await createProcurementDraft(p,{researchId:comparison.id,supplierId:supplier.id,quantity:r.quantity,unit:r.unit},'canonical-selection:'+comparison.id+':'+supplier.id,requestId);
  let record=created.body.record;
  if(record.state==='draft')record=(await reviewProcurement(p,record.id,record.version,'canonical-review:'+record.id,requestId)).body.record;
  requireCondition(record.state==='under_review',409,'PROCUREMENT_CHANGED','This procurement decision has already changed. Review its current record.');
  const result=await prepareCanonicalAction(p,validateCanonicalPlan({primaryIntent:'domain_action',mode:'write',conversationRef:'continue',action:{type:'approve_procurement',payload:{procurementId:record.id,expectedVersion:record.version,uncertaintiesAcknowledged:true}}}),memory,requestId);
  return {...result,records:[record,...result.records]};
 }
 if(plan.primaryIntent==='procurement_research'){
  const parsed=requirementsSchema.safeParse(previous?.requirements);
  const ready=parsed.success&&!missingProcurement(parsed.data).length;
  const binding=previous?.researchBinding;
  requireCondition(ready&&binding?.requirementsHash===hash(parsed.data)&&binding.siteId===previous.siteId&&!plan.corrections.length,409,'RESEARCH_CHANGED','Review the complete current supplier requirements before authorizing research.');
  p=await principalAtSite(p,binding.siteId);
  if(previous.lastResult&&['RESULTS','FAILED','NO_RESULTS'].includes(previous.phase))return {replyText:researchReply(previous.lastResult,p.locale),outputLocale:p.locale,records:previous.lastResult,authOutcome:previous.phase==='FAILED'?'provider_incomplete':'allow',domainOperation:'procurement_research'};
  previous.operationKey='canonical-research:'+hash({actor:p.id,site:p.siteId,requirements:parsed.data,version:previous.operationVersion||0});
  const outcome=await executeSupplierResearch(p,parsed.data,'canonical-research:'+hash({actor:p.id,site:p.siteId,requirements:parsed.data,version:previous.operationVersion||0}),requestId);
  if(!outcome.result){previous.phase='SEARCHING';return {replyText:({en:'Supplier research is already in progress.',hi:'आपूर्तिकर्ता खोज चल रही है।',bn:'সরবরাহকারী অনুসন্ধান চলছে।',ta:'வழங்குநர் தேடல் நடைபெறுகிறது.'}[p.locale]),outputLocale:p.locale,records:[],authOutcome:'allow',domainOperation:'procurement_research'};}
  const result=outcome.result;previous.researchId=result.id;previous.lastResult=result;previous.awaitingResearch=false;
  previous.phase=result.providerErrors.length?'FAILED':result.suppliers.length?'RESULTS':'NO_RESULTS';
  const text=researchReply(result,p.locale);
  previous.lastReplyText=text;
  return {replyText:text,outputLocale:p.locale,records:result,authOutcome:result.providerErrors.length?'provider_incomplete':'allow',domainOperation:'procurement_research'};
 }
 const base={...(previous?.requirements||{}),country:'India',...(plan.entities.material?{material:plan.entities.material}:{}),...(plan.entities.quantity?{quantity:plan.entities.quantity}:{}),...(plan.entities.unit?{unit:plan.entities.unit}:{}),...(plan.entities.deliveryDestination?{location:plan.entities.deliveryDestination}:{}),...(plan.entities.deliveryWindow?{deliveryWindow:plan.entities.deliveryWindow}:{}),...(plan.temporal.from?{requiredDate:plan.temporal.from}:{})};
 if(plan.temporal.startsAt){const instant=new Date(plan.temporal.startsAt),zone=p.timezone||'Asia/Kolkata';Object.assign(base,{requiredAt:instant.toISOString(),requiredDate:new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(instant),requiredTime:new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(instant)});}
 const reduced=applyCorrections(base,plan.corrections).slots;
 if(reduced.requiredAt){const instantDay=new Intl.DateTimeFormat('en-CA',{timeZone:p.timezone||'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(reduced.requiredAt));if(reduced.requiredDate!==instantDay){delete reduced.requiredAt;delete reduced.requiredTime;}}
 const sites=await authorizedSites(p);
 const site=sites.find(site=>site.id===p.siteId);
 if(!reduced.location&&site?.city)reduced.location=site.city;
 const parsed=requirementsSchema.safeParse(reduced);
 const missing=missingProcurement(reduced);
 const ready=parsed.success&&!missing.length&&!!site;
 const requirements=parsed.success?parsed.data:reduced;
 const changed=!previous||hash(previous.requirements)!==hash(requirements)||previous.siteId!==p.siteId;
 memory.supplier={...(changed?{}:previous),siteId:p.siteId,requirements,phase:ready?'READY_TO_SEARCH':'AWAITING_CLARIFICATION',awaitingResearch:ready,operationVersion:(previous?.operationVersion||0)+(changed?1:0),...(ready?{researchBinding:{siteId:p.siteId,requirementsHash:hash(requirements)}}:{})};
 memory.assignmentSiteId=p.siteId;
 memory.activeOperation='procurement';
 const text=ready?({en:'Review these delivery requirements. Should I search for suppliers?',hi:'डिलीवरी की इन शर्तों की समीक्षा करें। क्या मैं आपूर्तिकर्ता खोजूँ?',bn:'এই ডেলিভারির শর্তগুলি দেখুন। সরবরাহকারী খুঁজব কি?',ta:'இந்த விநியோகத் தேவைகளை மதிப்பாய்வு செய்யுங்கள். வழங்குநர்களைத் தேடவா?'}[p.locale]):({en:'Please provide the missing or invalid material, quantity, unit, destination and delivery date.',hi:'सामग्री, मात्रा, इकाई, गंतव्य और डिलीवरी की तारीख की अधूरी या गलत जानकारी स्पष्ट करें।',bn:'সামগ্রী, পরিমাণ, একক, গন্তব্য ও ডেলিভারির তারিখের অসম্পূর্ণ বা ভুল তথ্য স্পষ্ট করুন।',ta:'பொருள், அளவு, அலகு, இலக்கு மற்றும் விநியோகத் தேதியில் விடுபட்ட அல்லது தவறான தகவலைத் தெளிவாக்குங்கள்.'}[p.locale]);
 const summary=[site?.name,[requirements.quantity,requirements.unit,requirements.material].filter(value=>value!==undefined&&value!==null&&value!=='').join(' '),requirements.location,requirements.requiredDate||requirements.requiredAt,requirements.deliveryWindow].filter(Boolean).join(' · ');
 return {replyText:text+(summary?' '+summary:''),outputLocale:p.locale,records:[{requirements,missing}],authOutcome:ready?'allow':'needs_clarification',domainOperation:'procurement_request'};
}
