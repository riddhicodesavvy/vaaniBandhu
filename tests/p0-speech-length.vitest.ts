import fs from 'node:fs';
import {it,expect,vi,afterEach} from 'vitest';
import {synthesize} from '../server/media.ts';
afterEach(()=>{vi.unstubAllGlobals();vi.unstubAllEnvs();});
it('audit: an over-limit readback never silently speaks a truncated prefix',async()=>{
 vi.stubEnv('SARVAM_SYNTHESIS_ENABLED','true');vi.stubEnv('TTS_LIVE_CALLS_ENABLED','true');vi.stubEnv('SARVAM_API_KEY','fictional-test-key');
 const provider=vi.fn(async()=>new Response('{}',{status:503}));vi.stubGlobal('fetch',provider);
 const audio=await synthesize({} as any,'Fictional long record. '.repeat(1000),'en');
 fs.writeFileSync('artifacts/p0-audit/'+(process.env.AUDIT_PHASE||'baseline')+'-speech-length.json',JSON.stringify({audioAvailable:!!audio,providerCalls:provider.mock.calls.length,expectedProviderCalls:0},null,2));
 expect(audio).toBeNull();expect(provider).not.toHaveBeenCalled();
});
