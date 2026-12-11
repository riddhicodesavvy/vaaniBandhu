import {resolveWorkerCandidates} from './worker-resolution.ts';
/** Prefer an explicitly written authorized full identity over lossy phonetics. */
export function resolveFinancialWorkers<T extends {user_id:string;display_name:string;worker_code:string;trade:string}>(text:string,workers:T[]){
 const source=text.normalize('NFKC').toLocaleLowerCase();
 const literal=workers.filter(w=>{const name=w.display_name.normalize('NFKC').toLocaleLowerCase().replace(/[.*+?^$()|[\]\\]/g,'\\$&');return new RegExp('(?<![\\p{L}\\p{M}])'+name+'(?![\\p{L}\\p{M}])','u').test(source);});
 return literal.length?literal:resolveWorkerCandidates(text,workers,text,text);
}
