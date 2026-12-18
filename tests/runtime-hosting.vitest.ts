import {afterEach,expect,it,vi} from 'vitest';
import {once} from 'node:events';
import type {Server} from 'node:http';
const fixture=vi.hoisted(()=>({ready:vi.fn()}));
vi.mock('../server/db.ts',async original=>({...await original<any>(),databaseReadiness:fixture.ready}));
import {apiListener,apiOrigins} from '../server/runtime-config.ts';
import {createApi} from '../server/api.ts';
const servers:Server[]=[];
afterEach(async()=>{vi.unstubAllEnvs();vi.clearAllMocks();await Promise.all(servers.splice(0).map(server=>new Promise<void>(resolve=>server.close(()=>resolve()))));});
it('uses platform PORT and explicit production binding without exposing local development by default',()=>{
 expect(apiListener({NODE_ENV:'production',PORT:'8080'})).toEqual({host:'0.0.0.0',port:8080});
 expect(apiListener({})).toEqual({host:'127.0.0.1',port:3100});
 expect(apiListener({PORT:'8080',API_PORT:'9090',API_HOST:'::1'})).toEqual({host:'::1',port:9090});
 for(const PORT of ['0','-1','65536','80garbage','NaN'])expect(()=>apiListener({PORT})).toThrow();
 expect(()=>apiListener({API_HOST:'unexpected.example'})).toThrow();
});
it('production origins exclude development and reject absent, insecure and credential-bearing settings',()=>{
 expect([...apiOrigins({NODE_ENV:'production',APP_ORIGIN:'https://app.example.test'})]).toEqual(['https://app.example.test']);
 for(const APP_ORIGIN of [undefined,'http://app.example.test','https://user:secret@app.example.test','https://app.example.test/path','https://127.0.0.2','https://localhost','https://dev.localhost'])expect(()=>apiOrigins({NODE_ENV:'production',APP_ORIGIN})).toThrow();
});
it('readiness distinguishes database failure from liveness and never reveals diagnostics or calls authentication',async()=>{
 vi.stubEnv('NODE_ENV','production');vi.stubEnv('APP_ORIGIN','https://app.example.test');
 const authenticate=vi.fn(),server=createApi({authenticate}).listen(0,'127.0.0.1');servers.push(server);await once(server,'listening');
 const base='http://127.0.0.1:'+(server.address() as any).port;
 fixture.ready.mockRejectedValueOnce(Error('postgresql://private-user:private-password@private-host/customer-record'));
 let response=await fetch(base+'/api/ready');expect(response.status).toBe(503);expect(await response.json()).toEqual({service:'vaanibandhu-api',status:'not_ready',database:'unavailable'});
 fixture.ready.mockResolvedValueOnce(false);response=await fetch(base+'/api/ready');expect(response.status).toBe(503);
 fixture.ready.mockResolvedValueOnce(true);response=await fetch(base+'/api/ready',{headers:{Origin:'https://app.example.test'}});expect(response.status).toBe(200);expect(response.headers.get('access-control-allow-origin')).toBe('https://app.example.test');
 response=await fetch(base+'/api/health',{headers:{Origin:'http://localhost:5173'}});expect(response.status).toBe(200);expect(response.headers.get('access-control-allow-origin')).toBeNull();expect(await response.json()).toEqual({service:'vaanibandhu-api',status:'ok'});expect(authenticate).not.toHaveBeenCalled();
});
