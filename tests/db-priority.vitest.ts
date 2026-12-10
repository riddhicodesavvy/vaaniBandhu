import {it,expect} from 'vitest';
import {BackgroundAdmission,backgroundDatabaseWork,databasePriority} from '../server/db-priority.ts';
it('admits bounded background work in FIFO order and ignores duplicate release',async()=>{
 const admission=new BackgroundAdmission(1);const release=await admission.acquire();const order:number[]=[];
 const second=admission.acquire().then(r=>{order.push(2);return r;});
 const third=admission.acquire().then(r=>{order.push(3);return r;});
 await Promise.resolve();expect(order).toEqual([]);release();release();const releaseSecond=await second;
 expect(order).toEqual([2]);releaseSecond();(await third)();expect(order).toEqual([2,3]);
 (await admission.acquire())();
});
it('expired waiters do not consume later admission capacity',async()=>{
 const admission=new BackgroundAdmission(1,5),release=await admission.acquire();
 await expect(admission.acquire()).rejects.toMatchObject({code:'DATABASE_UNAVAILABLE'});
 release();(await admission.acquire())();
});
it('request priority survives awaits without leaking across requests or exceptions',async()=>{
 expect(await Promise.all([databasePriority('background',async()=>{await Promise.resolve();return backgroundDatabaseWork();}),databasePriority('interactive',async()=>{await Promise.resolve();return backgroundDatabaseWork();})])).toEqual([true,false]);
 expect(()=>databasePriority('background',()=>{throw Error('stop');})).toThrow('stop');expect(backgroundDatabaseWork()).toBe(false);
});
