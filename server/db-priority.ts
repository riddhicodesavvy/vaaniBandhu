import {AsyncLocalStorage} from 'node:async_hooks';
import {AppError} from './errors.ts';
const priority=new AsyncLocalStorage<'interactive'|'background'>();
export const databasePriority=<T>(kind:'interactive'|'background',work:()=>T)=>priority.run(kind,work);
export function backgroundDatabaseWork(){return priority.getStore()==='background';}
/** Admission happens before Pool.connect: background fan-out cannot fill its FIFO. */
export class BackgroundAdmission{
 private active=0;private waiting:{resolve:(release:()=>void)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}[]=[];
 constructor(private capacity:number,private timeoutMs=15000){}
 acquire():Promise<()=>void>{if(this.active<this.capacity){this.active++;return Promise.resolve(this.release());}return new Promise((resolve,reject)=>{const waiter={resolve,reject,timer:setTimeout(()=>{const i=this.waiting.indexOf(waiter);if(i>=0)this.waiting.splice(i,1);reject(new AppError(503,'DATABASE_UNAVAILABLE','Background records are busy. Retry the records view shortly.',true));},this.timeoutMs)};this.waiting.push(waiter);});}
 private release(){let released=false;return()=>{if(released)return;released=true;const next=this.waiting.shift();if(next){clearTimeout(next.timer);next.resolve(this.release());}else this.active--;};}
}
