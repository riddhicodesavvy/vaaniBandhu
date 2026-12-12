import {it,expect} from 'vitest';
import {createServer} from 'node:http';
import net from 'node:net';
import {once} from 'node:events';
import fs from 'node:fs';
import './helpers/release-network-guard.mjs';
import {createSyntheticTestLedger} from './helpers/canonical-test-harness.ts';
import {ProviderBudgetLedger} from '../server/provider-budget.ts';

it('bulk verification permits its own HTTP listener and blocks real provider traffic',async()=>{
 const server=createServer((_req,res)=>res.end('owned-fixture'));
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{const address=server.address() as net.AddressInfo;expect(await(await fetch('http://127.0.0.1:'+address.port)).text()).toBe('owned-fixture');await expect((async()=>fetch('https://api.groq.com/openai/v1/models'))()).rejects.toMatchObject({code:'RELEASE_TEST_EXTERNAL_NETWORK_BLOCKED'});}
 finally{await new Promise<void>(resolve=>server.close(()=>resolve()));}
});
it('an unrelated local application cannot receive accidental test traffic',()=>{
 expect(()=>net.createConnection({host:'127.0.0.1',port:3100})).toThrowError('RELEASE_TEST_EXTERNAL_NETWORK_BLOCKED');
});
it('synthetic mock accounting records real reservations rather than spying away the ledger',async()=>{
 const fixture=createSyntheticTestLedger();
 try{await new ProviderBudgetLedger(fixture.file).reserve('groq_chat',600);const stored=JSON.parse(fs.readFileSync(fixture.file,'utf8'));expect(stored.calls).toHaveLength(1);expect(stored.calls[0]).toMatchObject({provider:'groq_chat',units:600});}
 finally{fixture.cleanup();}
});
