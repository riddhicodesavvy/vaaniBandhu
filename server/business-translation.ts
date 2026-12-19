import {transaction,type Principal} from './db.ts';
import {getTask} from './domain.ts';
import {translate} from './voice.ts';
import {hash} from './idempotency.ts';
import {requireCondition} from './errors.ts';
type Kind='task'|'message'|'leave'|'question'|'shift'|'attendance';
const pending=new Map<string,Promise<any>>();
export async function businessTranslation(p:Principal,kind:Kind,id:string,locale:Principal['locale'],requestedRevision?:number){
 let mixedSource=false;let fields:Record<string,string>,revision:number,sourceLocale:Principal['locale']='en';
 if(kind==='task'){let task=await getTask(p,id);if(requestedRevision&&requestedRevision!==task.version){const old=await transaction(p,async db=>(await db.query('SELECT snapshot,version FROM vb.task_versions WHERE task_id=$1 AND version=$2',[id,requestedRevision])).rows[0]);requireCondition(old,404,'REVISION_UNAVAILABLE','This task revision is unavailable.');task={...old.snapshot,version:old.version,site_name:task.site_name};}fields={title:task.title,instructions:task.instructions,location:task.location,site:task.site_name||p.name||''};revision=task.version;sourceLocale=task.source_locale||task.sourceLocale||'en';}
 else if(kind==='message'){const row=await transaction(p,async db=>(await db.query('SELECT * FROM vb.task_messages WHERE id=$1',[id])).rows[0]);requireCondition(row,404,'MESSAGE_UNAVAILABLE','This task message is unavailable.');fields={text:row.text};revision=1;sourceLocale=row.locale;}
 else if(kind==='question'){const row=await transaction(p,async db=>(await db.query('SELECT * FROM vb.clarification_requests WHERE id=$1',[id])).rows[0]);requireCondition(row,404,'QUESTION_UNAVAILABLE','This question is unavailable.');fields={question:row.question,response:row.response||''};revision=row.response?2:1;sourceLocale=row.source_locale||'en';mixedSource=!!row.response&&row.response_locale!==sourceLocale;}
 else if(kind==='attendance'){const row=await transaction(p,async db=>(await db.query('SELECT * FROM vb.attendance WHERE id=$1',[id])).rows[0]);requireCondition(row,404,'ATTENDANCE_NOT_FOUND','Attendance unavailable.');fields={reason:row.review_reason||''};revision=row.version;sourceLocale='en';mixedSource=true;}
 else if(kind==='shift'){const row=await transaction(p,async db=>(await db.query('SELECT * FROM vb.work_shifts WHERE id=$1',[id])).rows[0]);requireCondition(row,404,'SHIFT_UNAVAILABLE','This shift is unavailable.');fields={label:row.label};revision=row.version;sourceLocale=row.source_locale||'en';}
 else{const row=await transaction(p,async db=>(await db.query('SELECT * FROM vb.leave_requests WHERE id=$1',[id])).rows[0]);requireCondition(row,404,'LEAVE_UNAVAILABLE','This leave application is unavailable.');fields={reason:row.reason,response:row.response||''};revision=row.version;sourceLocale=row.locale;}
 if(!mixedSource&&(locale==='en'&&sourceLocale==='en'||locale===sourceLocale))return {fields,sourceFields:fields,translationStatus:'source',revision};
 // English is supported as a target too, but the existing non-English cache
 // stores only worker-language targets. English responses remain uncached.
 const digest=hash({fields,sourceLocale}),key=[p.id,p.organizationId,p.siteId,kind,id,revision,locale,digest].join(':');
 if(true){const cached=await transaction(p,async db=>(await db.query('SELECT fields,provenance FROM vb.business_translations WHERE kind=$1 AND record_id=$2 AND revision=$3 AND locale=$4 AND source_hash=$5',[kind,id,revision,locale,digest])).rows[0]);if(cached)return {fields:cached.fields,sourceFields:fields,translationStatus:cached.provenance,revision};}
 if(p.customerService?.providerAccessEnabled===false)return {fields,sourceFields:fields,translationStatus:'unavailable_source_fallback',revision};
 const existing=pending.get(key);if(existing)return existing;
 const work=(async()=>{
  const keys=Object.keys(fields),separator='\n⟦FIELD_SEPARATOR⟧\n',source=keys.map(k=>fields[k]).join(separator),text=await translate(source,locale,[separator],sourceLocale,mixedSource);
  const script={en:/[a-z]/i,hi:/[\u0900-\u097f]/,bn:/[\u0980-\u09ff]/,ta:/[\u0b80-\u0bff]/}[locale];const parts=text.split(separator),valid=parts.length===keys.length&&text!==source&&script.test(text);
  if(!valid)return {fields,sourceFields:fields,translationStatus:'unavailable_source_fallback',revision};
  const translated=Object.fromEntries(keys.map((k,i)=>[k,parts[i]]));
  await transaction(p,db=>db.query('INSERT INTO vb.business_translations(organization_id,site_id,kind,record_id,revision,locale,source_hash,fields) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',[p.organizationId,p.siteId,kind,id,revision,locale,digest,JSON.stringify(translated)]));
  return {fields:translated,sourceFields:fields,translationStatus:'machine_unreviewed',revision};
 })();pending.set(key,work);try{return await work;}finally{pending.delete(key);}
}
