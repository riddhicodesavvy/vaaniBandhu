import {it,expect,afterAll} from 'vitest';
import {once} from 'node:events';
import pg from 'pg';
import {pool,transaction,closePool} from '../server/db.ts';
import {env,ssl} from '../server/config.ts';
afterAll(closePool);
it('a reset on an owned checked-out test connection does not terminate the API process',async()=>{
 const client=await pool().connect();const admin=new pg.Client({connectionString:env.DATABASE_URL,ssl,connectionTimeoutMillis:10000});let released=false;
 try{
  await client.query("SET application_name='vb-owned-connection-regression'");const pid=(await client.query('SELECT pg_backend_pid() AS pid')).rows[0].pid;const interrupted=once(client,'error');await admin.connect();
  const result=await admin.query("SELECT pg_terminate_backend(pid) AS terminated FROM pg_stat_activity WHERE pid=$1 AND usename='vb_runtime' AND application_name='vb-owned-connection-regression'",[pid]);expect(result.rows[0]?.terminated).toBe(true);await interrupted;client.release(true);released=true;
  const healthy=await transaction(null,async db=>(await db.query('SELECT 1 AS healthy')).rows[0].healthy,true);expect(healthy).toBe(1);
 }finally{if(!released)client.release(true);await admin.end().catch(()=>{});}
});
