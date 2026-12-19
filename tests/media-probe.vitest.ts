import {expect,it} from 'vitest';
import path from 'node:path';
import {mediaProbePath,checkProbeVersion} from '../server/media-probe.ts';

it('production and hosted runtimes cannot fall back to the legacy local decoder',()=>{
 for(const settings of [{NODE_ENV:'production'},{VERCEL:'1'},{VERCEL_ENV:'preview'}])expect(()=>mediaProbePath(settings)).toThrow('maintained FFPROBE_PATH');
 expect(()=>mediaProbePath({FFPROBE_PATH:'relative/ffprobe'})).toThrow('absolute');
 const absolute=path.resolve('artifacts/tool/ffprobe');
 expect(mediaProbePath({NODE_ENV:'production',FFPROBE_PATH:absolute})).toBe(absolute);
});
it('rejects old, development and malformed decoder versions before production listens',()=>{
 for(const banner of ['ffprobe version 4.0.2-static','ffprobe version 9.0.2 Copyright','ffprobe version N-12345','not a decoder'])expect(()=>checkProbeVersion(banner)).toThrow();
 expect(checkProbeVersion('ffprobe version 9.1 Copyright')).toBe('9.1');
 expect(checkProbeVersion('ffprobe version 9.1.1-static Copyright')).toBe('9.1');
});
