import {AsyncLocalStorage} from 'node:async_hooks';
const deferred=new AsyncLocalStorage<boolean>();
export const speechIsDeferred=()=>deferred.getStore()===true;
export const deferSpeech=<T>(work:()=>Promise<T>)=>deferred.run(true,work);
