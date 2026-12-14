import {afterEach,beforeEach,expect,it,vi} from 'vitest';
const fixture=vi.hoisted(()=>({query:vi.fn(),release:vi.fn(),sites:[] as any[]}));
vi.mock('../server/db.ts',()=>({acquireConnection:async()=>({query:fixture.query,release:fixture.release})}));
import {resolvePrincipal} from '../server/auth.ts';
const organization='00000000-0000-4000-8000-000000000001',site='00000000-0000-4000-8000-000000000002',facility='00000000-0000-4000-8000-000000000003';
beforeEach(()=>{
 vi.stubEnv('NODE_ENV','production');vi.stubEnv('LOCAL_FICTIONAL_DEMO_ENABLED','true');
 fixture.sites=[{organization_id:organization,site_id:site,role:'contractor'}];fixture.release.mockClear();
 fixture.query.mockReset().mockImplementation(async(sql:string)=>{
  if(sql.includes('SELECT id,locale,status FROM vb.users'))return {rows:[{id:'user',locale:'en',status:'active'}]};
  if(sql.includes('json_agg'))return {rows:[{sites:fixture.sites,facilities:[{organization_id:organization,facility_id:facility,role:'hospital'}],directory:[]}]};
  if(sql.includes('customer_provider_policy'))return {rows:[{policy:null}]};
  return {rows:[]};
 });
});
afterEach(()=>vi.unstubAllEnvs());
it('keeps real site scopes while omitting simulation facility scopes in production',async()=>{
 const result=await resolvePrincipal('ordinary-account',Date.now()/1000);
 expect(result.principal.role).toBe('contractor');expect(result.scopes).toHaveLength(1);
 expect(result.scopes[0].siteId).toBe(site);expect(fixture.release).toHaveBeenCalledOnce();
});
it('denies an explicitly requested simulation facility rather than selecting a different scope',async()=>{
 await expect(resolvePrincipal('ordinary-account',Date.now()/1000,{facilityId:facility})).rejects.toMatchObject({code:'SCOPE_FORBIDDEN'});
 expect(fixture.query).toHaveBeenCalledWith('ROLLBACK');expect(fixture.release).toHaveBeenCalledOnce();
});
it('denies facility-only accounts in a hosted runtime despite demo opt-in',async()=>{
 fixture.sites=[];vi.stubEnv('NODE_ENV','development');vi.stubEnv('VERCEL','1');
 await expect(resolvePrincipal('ordinary-account',Date.now()/1000)).rejects.toMatchObject({code:'SCOPE_FORBIDDEN'});
});
it('preserves explicitly enabled local training facility access',async()=>{
 vi.stubEnv('NODE_ENV','test');
 const result=await resolvePrincipal('ordinary-account',Date.now()/1000,{facilityId:facility});
 expect(result.principal.role).toBe('hospital');expect(result.scopes).toHaveLength(2);
});
