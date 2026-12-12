import fs from 'node:fs';
import {it,expect,vi,beforeEach,afterEach} from 'vitest';
vi.mock('../server/provider-budget.ts',()=>({reserveProvider:async()=>({remainingCalls:99}),reserveSupplierProvider:async()=>({remainingCalls:99})}));
import {SponsorTransport,type SponsorStore} from '../server/sponsors/transport.ts';
import {OlostepAdapter} from '../server/sponsors/providers.ts';
beforeEach(()=>{vi.stubEnv('SPONSOR_LIVE_CALLS_ENABLED','true');});
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
const keys={crustdata:'fictional-key',olostep:'fictional-key'};
const store=():SponsorStore=>({reserve:async()=>({id:'fictional-reservation'}),finish:async()=>{}});
it('P1 the sanitized actual Olostep HTTP 200 response is accepted without another live request',async()=>{
 const evidence=JSON.parse(fs.readFileSync('artifacts/p1/olostep-resolution-live.json','utf8'));expect(evidence.httpStatus).toBe(200);expect(evidence.authentication).toBe('accepted');const send=vi.fn(async()=>new Response(JSON.stringify(evidence.response))),hosted=vi.fn(async()=>{throw Error('Inline markdown must avoid an extra download');});const adapter=new OlostepAdapter(new SponsorTransport(store(),send,keys),async()=>({}) as any,hosted);const result=await adapter.scrape('https://example.com');expect(result.markdown).toContain('documentation examples');expect(result.url).toBe('https://example.com');expect(send).toHaveBeenCalledOnce();expect(hosted).not.toHaveBeenCalled();
});
it('P1 network failures remain distinguishable from timeouts and are never automatically retried',async()=>{
 const send=vi.fn(async()=>{throw new TypeError('fetch failed');});await expect(new SponsorTransport(store(),send,keys).request('olostep','/scrapes',{url_to_scrape:'https://example.com',formats:['markdown']})).rejects.toMatchObject({code:'SPONSOR_NETWORK_UNAVAILABLE'});expect(send).toHaveBeenCalledOnce();
});
it('P1 provider-returned target URLs are validated before evidence is accepted',async()=>{
 const validate=vi.fn(async(url:string)=>{if(url.includes('127.0.0.1'))throw Error('Unsafe target');return {} as any;}),send=vi.fn(async()=>new Response(JSON.stringify({url:'https://127.0.0.1',result:{markdown_content:'Do not accept private target evidence'}})));await expect(new OlostepAdapter(new SponsorTransport(store(),send,keys),validate).scrape('https://example.com')).rejects.toThrow('Unsafe target');expect(validate).toHaveBeenCalledTimes(2);
});
