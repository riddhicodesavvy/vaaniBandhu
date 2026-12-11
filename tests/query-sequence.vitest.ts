import {it,expect} from 'vitest';
import {querySequence} from '../server/query-sequence.ts';
it('never overlaps operations on one client and preserves ordered results',async()=>{
 let active=0,peak=0;
 const query=(value:number)=>async()=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,2));active--;return value;};
 expect(await querySequence([query(7),query(13),query(29)])).toEqual([7,13,29]);
 expect(peak).toBe(1);
});
it('stops on an error before issuing a later query',async()=>{
 let issued=false;
 await expect(querySequence([async()=>{throw Error('connection closed');},async()=>{issued=true;}])).rejects.toThrow('connection closed');
 expect(issued).toBe(false);
});
