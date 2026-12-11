import {AsyncLocalStorage} from 'node:async_hooks';
const catalogs=new AsyncLocalStorage<Map<string,Promise<unknown>>>();
/** A single turn may request the same directory repeatedly. Never reuse its
 * result across turns, authenticate from it, or use it instead of record RLS. */
export function withTurnCatalog<T>(work:()=>T){return catalogs.run(new Map(),work);}
export function turnCatalog<T>(key:string,read:()=>Promise<T>):Promise<T>{
 const entries=catalogs.getStore();if(!entries)return read();
 const existing=entries.get(key);if(existing)return existing as Promise<T>;
 const value=Promise.resolve().then(read).catch(error=>{entries.delete(key);throw error;});
 entries.set(key,value);return value;
}
