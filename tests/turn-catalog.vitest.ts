import {it,expect} from 'vitest';
import {withTurnCatalog,turnCatalog} from '../server/turn-catalog.ts';
it('coalesces identical concurrent reads only inside one turn',async()=>{
 let calls=0;const read=async()=>++calls;
 expect(await withTurnCatalog(()=>Promise.all([turnCatalog('actor-a',read),turnCatalog('actor-a',read),turnCatalog('actor-b',read)]))).toEqual([1,1,2]);
 expect(await withTurnCatalog(()=>turnCatalog('actor-a',read))).toBe(3);
 expect(await turnCatalog('actor-a',read)).toBe(4);
});
it('does not reuse rejected catalog reads or leak a simultaneous turn',async()=>{
 await withTurnCatalog(async()=>{await expect(turnCatalog('a',async()=>{throw Error('revoked');})).rejects.toThrow('revoked');expect(await turnCatalog('a',async()=>['fresh'])).toEqual(['fresh']);});
 expect(await Promise.all([withTurnCatalog(()=>turnCatalog('a',async()=>['one'])),withTurnCatalog(()=>turnCatalog('a',async()=>['two']))])).toEqual([['one'],['two']]);
});
