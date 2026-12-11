import {it,expect,vi} from 'vitest';
import {synthesize} from '../server/media.ts';
it('disabled synthesis never calls a provider even when a key is configured',async()=>{
 vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','false');vi.stubEnv('SARVAM_API_KEY','fictional-configured-key');
 const provider=vi.fn(async()=>{throw Error('Disabled provider must not be called');});vi.stubGlobal('fetch',provider);
 try{expect(await synthesize({} as any,'A fictional readback.','en')).toBeNull();expect(provider).not.toHaveBeenCalled();}finally{vi.unstubAllGlobals();vi.unstubAllEnvs();}
});
