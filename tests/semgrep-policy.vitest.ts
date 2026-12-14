import {expect,it} from 'vitest';
import {refineSemgrepPack,transportRuleId,scopedTransportRegex,upstreamTransportRegex} from '../scripts/security/semgrep-policy.ts';
const cases:[string,boolean][]=[
 ['http://localhost:3100/api/me',false],['http://127.0.0.1:9099/emulator',false],['http://[::1]:3100/api/me',false],['HTTP://LOCALHOST:3100/api/me',false],['http://127.0.0.1',false],
 ['http://public.example/api/me',true],['http://localhost.attacker.example/api/me',true],['http://localhost@attacker.example/api/me',true],['http://127.0.0.1.attacker.example/',true],['http://127.0.0.1:3100@attacker.example/',true],['http://localhost:3100@attacker.example/',true],['http://localhost.:3100/',true],['http://127.0.0.1:PORT/api/me',true],
 ['https://public.example/api/me',false],
];
it.each(cases)('transport detector correctly classifies %s', (url,reported)=>expect(new RegExp(scopedTransportRegex).test(url)).toBe(reported));
it('fixes the observed public localhost-prefix/user-info blind spot rather than exempting that prefix',()=>{
 for(const url of ['http://localhost.attacker.example/api/me','http://localhost@attacker.example/api/me']){expect(new RegExp(upstreamTransportRegex).test(url)).toBe(false);expect(new RegExp(scopedTransportRegex).test(url)).toBe(true);}
});
const rule=()=>({id:transportRuleId,severity:'ERROR',languages:['typescript','javascript'],patterns:[{pattern:'fetch("$URL", ...)'},{'metavariable-regex':{metavariable:'$URL',regex:upstreamTransportRegex}}]});
it('changes only the exact reviewed regex and leaves all other rules/paths/severities intact',()=>{
 const input={rules:[rule(),{id:'unrelated-detector',severity:'ERROR',pattern:'danger($X)',paths:{include:['**/*.ts']}}]},original=structuredClone(input);
 const {config,changed}=refineSemgrepPack(input);expect(changed).toBe(1);expect(input).toEqual(original);
 const expectedRule=rule();expectedRule.patterns[1]['metavariable-regex']!.regex=scopedTransportRegex;
 expect(config).toEqual({rules:[expectedRule,original.rules[1]]});
});
it('fails closed on an unexpected upstream detector shape or regex',()=>{
 const changed=rule();changed.patterns[1]['metavariable-regex']!.regex='unexpected';expect(()=>refineSemgrepPack({rules:[changed]})).toThrow('review required');
 expect(()=>refineSemgrepPack({rules:[rule(),rule()]})).toThrow('review required');expect(()=>refineSemgrepPack({})).toThrow();
});
