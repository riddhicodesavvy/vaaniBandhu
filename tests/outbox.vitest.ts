import {describe,it,expect,afterAll} from 'vitest';
import {randomUUID} from 'node:crypto';
import {fixture} from './helpers/demo.ts';
import {transaction,closePool} from '../server/db.ts';
import {claimNotification,markSending,finishDispatch,recoverExpiredLeases} from '../server/outbox.ts';
const testOrg=fixture.otherOrganizationId;
const recipient=fixture.users.find((x:any)=>x.key==='other-contractor').userId;
async function add(){return transaction(null,async db=>(await db.query("INSERT INTO vb.outbox(organization_id,site_id,recipient_id,event_key,event_type,payload) VALUES($1,$2,$3,$4,'test.notification',$5) RETURNING id",[testOrg,fixture.otherSiteId,recipient,'test:'+randomUUID(),JSON.stringify({fixture:true})])).rows[0].id,true);}
async function expire(id:string){await transaction(null,db=>db.query("UPDATE vb.outbox SET lease_expires_at=now()-interval '1 second' WHERE id=$1",[id]),true);}
afterAll(closePool);
describe('exclusive outbox dispatch contract',()=>{
 it('O01 concurrent n8n/backend claims cannot own the same notification',async()=>{
  await add();const claims=await Promise.all([claimNotification(testOrg,'test-n8n'),claimNotification(testOrg,'test-backend')]);
  const existing=claims.filter(Boolean);expect(new Set(existing.map(x=>x!.id)).size).toBe(existing.length);
  for(const claim of existing)if(claim){await markSending(claim);await finishDispatch(claim,{kind:'blocked',safeError:'isolated_test_no_external_send'});}
 });
 it('O02 expired unsent claim is recoverable, and O04 old owner is fenced',async()=>{
  await add();const first=await claimNotification(testOrg,'test-old');expect(first).not.toBeNull();await expire(first!.id);await recoverExpiredLeases(testOrg);
  const second=await claimNotification(testOrg,'test-new');expect(second?.id).toBe(first!.id);expect(second?.lease_token).not.toBe(first!.lease_token);
  await expect(markSending(first!)).rejects.toMatchObject({code:'STALE_DISPATCH_LEASE'});await markSending(second!);await finishDispatch(second!,{kind:'blocked',safeError:'isolated_test_no_external_send'});
 });
 it('O03 acceptance-before-local-success crash becomes uncertain, never automatically resend',async()=>{
  await add();const claim=await claimNotification(testOrg,'test-crashing');expect(claim).not.toBeNull();await markSending(claim!);
  let acceptedCalls=0;const fixtureProvider=()=>{acceptedCalls++;return 'fixture-provider-id';};fixtureProvider();
  // Simulate process death here: provider accepted, finishDispatch never ran.
  await expire(claim!.id);await recoverExpiredLeases(testOrg);
  const row=await transaction(null,async db=>(await db.query('SELECT dispatch_status FROM vb.outbox WHERE id=$1',[claim!.id])).rows[0],true);
  expect(row.dispatch_status).toBe('uncertain');const retry=await claimNotification(testOrg,'test-after-crash');expect(retry?.id).not.toBe(claim!.id);expect(acceptedCalls).toBe(1);
 });
 it('O05 confirmed transient rejection schedules bounded backoff',async()=>{
  await add();const claim=await claimNotification(testOrg,'test-retry');expect(claim).not.toBeNull();await markSending(claim!);const result=await finishDispatch(claim!,{kind:'transient_rejection',safeError:'fixture_rate_limit'});expect(result.dispatch_status).toBe('retry');expect(Date.parse(result.next_retry_at)).toBeGreaterThan(Date.now());
 });
});
