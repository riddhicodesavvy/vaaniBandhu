import {recoverableConversations} from './voice-actions.ts';
import {transaction,type Principal} from './db.ts';
export async function appendConversation(p:Principal,sessionId:string,requestId:string,role:'user'|'assistant'|'error',locale:Principal['locale'],text:string){
 return transaction(p,async db=>{await db.query('INSERT INTO vb.conversation_messages(session_id,organization_id,actor_id,request_id,role,locale,text) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(session_id,request_id,role) DO NOTHING',[sessionId,p.organizationId,p.id,requestId,role,locale,text]);});
}
export async function persistConversation(p:Principal,sessionId:string,requestId:string,role:'user'|'assistant',locale:Principal['locale'],text:string,context:any){
 return transaction(p,async db=>{
  const result=await db.query(`WITH saved AS (
   UPDATE vb.conversation_sessions SET context=$1,locale=$12,updated_at=now(),expires_at=now()+interval '1 day'
   WHERE id=$3 AND actor_id=$4 AND organization_id=$5 AND site_id IS NOT DISTINCT FROM $6 AND facility_id IS NOT DISTINCT FROM $7
   AND expires_at>now() AND COALESCE((context->>'turnGeneration')::bigint,0)=$8 RETURNING id
  ), message AS (
   INSERT INTO vb.conversation_messages(session_id,organization_id,actor_id,request_id,role,locale,text)
   SELECT id,$5,$4,$9,$10,$2,$11 FROM saved ON CONFLICT(session_id,request_id,role) DO NOTHING RETURNING id
  ) SELECT count(*)::int AS updated FROM saved`,[JSON.stringify(context),locale,sessionId,p.id,p.organizationId,p.siteId,p.facilityId,context.turnGeneration||0,requestId,role,text,p.locale]);
  return result.rows[0].updated===1;
 });
}
export async function conversationHistory(p:Principal,sessionId?:string){
 const eligible=sessionId?[]:await recoverableConversations(p);
 return transaction(p,async db=>sessionId?(await db.query('SELECT id,session_id,role,locale,text,provenance,created_at FROM vb.conversation_messages WHERE session_id=$1 ORDER BY created_at,legacy_order NULLS LAST,id',[sessionId])).rows:(await db.query("SELECT cs.id,cs.site_id,s.name AS site_name,cs.facility_id,cs.channel,cs.locale,cs.updated_at,(SELECT left(m.text,72) FROM vb.conversation_messages m WHERE m.session_id=cs.id AND m.role='user' ORDER BY m.created_at,m.legacy_order NULLS LAST,m.id LIMIT 1) AS title,(cs.context->>'draftDisposition' IS DISTINCT FROM 'discard' AND (cs.context->>'draftDisposition'='preserve' OR cs.context ? 'operationContexts') AND cs.context->'supplier'->>'researchId' IS NULL) AS recoverable,COALESCE(cs.context->>'activeOperation','request') AS operation FROM vb.conversation_sessions cs LEFT JOIN vb.sites s ON s.id=cs.site_id WHERE cs.actor_id=$1 ORDER BY cs.updated_at DESC LIMIT 100",[p.id])).rows.map(row=>({...row,recoverable:eligible.some(c=>c.id===row.id),operation:eligible.find(c=>c.id===row.id)?.operation||row.operation})));
}
