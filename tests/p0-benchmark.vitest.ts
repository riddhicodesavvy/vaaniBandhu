import fs from 'node:fs';
import {it,expect} from 'vitest';
import {classifyVoiceIntent} from '../server/voice-intents.ts';
const cases=JSON.parse(fs.readFileSync('tests/fixtures/p0-voice-benchmark.json','utf8'));
for(const item of cases)it(item.id+' '+item.input,()=>{const intent=classifyVoiceIntent(item.input,item.role);const actual=!intent?'model_fallback_not_run':intent.kind==='read'?'read:'+intent.read:intent.kind==='action'?'action:'+intent.actionType+(intent.event?':'+intent.event:''):intent.kind;expect(actual).toBe(item.expectedIntent);});
