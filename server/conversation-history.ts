import {transaction,type Principal} from './db.ts';
export async function appendConversation(p:Principal,sessionId:string,requestId:string,role:'user'|'assistant'|'error',locale:Principal['locale'],text:string){
 return transaction(p,async db=>{await db.query('INSERT INTO vb.conversation_messages(session_id,organization_id,actor_id,request_id,role,locale,text) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(session_id,request_id,role) DO NOTHING',[sessionId,p.organizationId,p.id,requestId,role,locale,text]);});
}
export async function conversationHistory(p:Principal,sessionId?:string){
 return transaction(p,async db=>sessionId?(await db.query('SELECT id,session_id,role,locale,text,provenance,created_at FROM vb.conversation_messages WHERE session_id=$1 ORDER BY created_at,legacy_order NULLS LAST,id',[sessionId])).rows:(await db.query('SELECT id,site_id,facility_id,channel,locale,updated_at FROM vb.conversation_sessions WHERE actor_id=$1 ORDER BY updated_at DESC LIMIT 100',[p.id])).rows);
}
