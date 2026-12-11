import {demoPrincipal} from '../tests/helpers/demo.ts';
import {transaction,closePool} from '../server/db.ts';
try{const {principal}=await demoPrincipal('contractor');const context=await transaction(principal,async db=>(await db.query("SELECT context FROM vb.conversation_sessions WHERE actor_id=$1 AND context::text LIKE '%Fictional voice confirmation%' ORDER BY updated_at DESC LIMIT 1",[principal.id])).rows[0]?.context);console.log(JSON.stringify({reply:context?.messages?.at(-1)?.content,proposal:context?.proposal},null,2));}finally{await closePool();}
