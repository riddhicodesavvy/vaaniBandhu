import {expect,it} from 'vitest';
import {TLSSocket} from 'node:tls';
import {verifiedDatabaseTransport} from '../server/database-transport.ts';
import {isProjectSessionPooler} from '../server/config.ts';

// Controlled handshake observations only; real direct/pooler connections are
// verified separately. A configured ssl option alone must never pass readiness.
function observedClient(changes:Record<string,unknown>={}){
 const socket=Object.create(TLSSocket.prototype);
 Object.assign(socket,{encrypted:true,authorized:true,authorizationError:null,
  getProtocol:()=> 'TLSv1.3',getPeerCertificate:()=>({subjectaltname:'DNS:pooler.example.test',raw:Buffer.from('synthetic certificate observation')}),...changes});
 return {host:'pooler.example.test',ssl:{rejectUnauthorized:true},connection:{stream:socket}} as any;
}
it('requires actual encrypted and authorized TLS, certificate identity, and verification enabled',()=>{
 expect(verifiedDatabaseTransport(observedClient())).toBe(true);
 expect(verifiedDatabaseTransport({...observedClient(),connection:{stream:{encrypted:true,authorized:true}}})).toBe(false);
 for(const changes of [{encrypted:false},{authorized:false},{authorizationError:'SELF_SIGNED_CERT_IN_CHAIN'},{getProtocol:()=> 'TLSv1.1'},{getPeerCertificate:()=>({})},{getPeerCertificate:()=>({subjectaltname:'DNS:other.example.test',raw:Buffer.from('synthetic')})}])expect(verifiedDatabaseTransport(observedClient(changes))).toBe(false);
 for(const ssl of [false,true,{rejectUnauthorized:false},{}])expect(verifiedDatabaseTransport({...observedClient(),ssl})).toBe(false);
});
it('only recognizes the configured project on the exact Supabase session route',()=>{
 const project='https://projectref.supabase.co';
 expect(isProjectSessionPooler('postgresql://vb_runtime.projectref@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',project)).toBe(true);
 for(const url of [
  'postgresql://vb_runtime.other@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
  'postgresql://vb_runtime.projectref@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres',
  'postgresql://vb_runtime.projectref@aws-1-ap-northeast-1.pooler.supabase.com.attacker.test:5432/postgres',
  'postgresql://vb_runtime@127.0.0.1:5432/postgres',
  'https://vb_runtime.projectref@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',
 ])expect(isProjectSessionPooler(url,project)).toBe(false);
 expect(isProjectSessionPooler('postgresql://vb_runtime.projectref@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres',undefined)).toBe(false);
});
