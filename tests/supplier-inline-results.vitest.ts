import {it,expect,vi} from 'vitest';
import {OlostepAdapter} from '../server/sponsors/providers.ts';
it('uses usable inline search links and markdown without fetching the redundant hosted JSON',async()=>{
 const hosted=vi.fn(async()=>{throw Error('Redundant hosted download must not happen');});
 const request=vi.fn(async(_provider:string,endpoint:string)=>({data:{result:endpoint==='/searches'?{links:[{url:'https://example.com/dealer',title:'Dealer',description:'Cement dealer'}],json_hosted_url:'https://example.com/unavailable.json'}:{markdown_content:'We supply cement in Kanyakumari.',json_hosted_url:'https://example.com/unavailable.json',page_metadata:{url:'https://example.com/dealer'}}},cached:false,retrievedAt:new Date().toISOString()}));
 const adapter=new OlostepAdapter({request} as any,async()=>({} as any),hosted);
 expect((await adapter.search('cement dealers Kanyakumari')).links).toHaveLength(1);expect((await adapter.scrape('https://example.com/dealer')).markdown).toContain('cement');expect(hosted).not.toHaveBeenCalled();
});
