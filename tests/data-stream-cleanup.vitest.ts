import {EventEmitter} from 'node:events';
import {it,expect,vi} from 'vitest';
const fx=vi.hoisted(()=>({gate:Promise.resolve(),started:()=>{},ended:0}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,work:any)=>{fx.started();await fx.gate;return work({query:async()=>({rows:[{token:'one'}]})});}}));
vi.mock('pg',()=>({default:{Client:class{on(){return this;}async connect(){}async query(){}async end(){fx.ended++;}}}}));
vi.mock('../server/config.ts',()=>({runtimeConnection:()=>'',ssl:{},env:{}}));
vi.mock('../server/domain.ts',()=>({}));
import {streamWorkspace} from '../server/live-workspace.ts';
it('closing a live stream during its first database check removes subscribers before installing any polling timers',async()=>{
 let release!:()=>void,started!:()=>void;fx.gate=new Promise<void>(r=>release=r);const first=new Promise<void>(r=>started=r);fx.started=started;fx.ended=0;
 const response=Object.assign(new EventEmitter(),{destroyed:false,status:vi.fn().mockReturnThis(),set:vi.fn().mockReturnThis(),flushHeaders:vi.fn(),write:vi.fn(),end:vi.fn()});
 const interval=vi.spyOn(globalThis,'setInterval');
 try{const work=streamWorkspace({principal:{role:'hospital',organizationId:'org',siteId:null},query:{}} as any,response as any);await first;response.emit('close');release();await work;await Promise.resolve();expect(response.write).not.toHaveBeenCalled();expect(interval).not.toHaveBeenCalled();expect(fx.ended).toBeGreaterThan(0);}
 finally{interval.mockRestore();release();}
});
