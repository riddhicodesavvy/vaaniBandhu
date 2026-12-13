import {beforeEach,expect,it,vi} from 'vitest';
const fx=vi.hoisted(()=>({task:vi.fn(),query:vi.fn(),translate:vi.fn()}));
vi.mock('../server/domain.ts',()=>({getTask:fx.task}));
vi.mock('../server/db.ts',()=>({transaction:async(_p:any,work:any)=>work({query:fx.query})}));
vi.mock('../server/voice.ts',()=>({translate:fx.translate}));
import {businessTranslation} from '../server/business-translation.ts';
const p={id:'actor',organizationId:'org',siteId:'site',locale:'bn',customerService:{serviceStatus:'pilot',providerAccessEnabled:false}} as any;
beforeEach(()=>{vi.clearAllMocks();fx.query.mockResolvedValue({rows:[]});fx.task.mockResolvedValue({title:'নমুনা কাজ',instructions:'রেলিং পরীক্ষা করুন',location:'সিঁড়ি',site_name:'নিজের নির্মাণস্থল',source_locale:'bn',version:1});});
it('returns already-native authorized business text while AI is inactive, without provider or cache requests',async()=>{
 const result=await businessTranslation(p,'task','task','bn');expect(result.translationStatus).toBe('source');expect(result.fields.title).toBe('নমুনা কাজ');expect(fx.task).toHaveBeenCalledWith(p,'task');expect(fx.query).not.toHaveBeenCalled();expect(fx.translate).not.toHaveBeenCalled();
});
it('returns honest source fallback rather than spending on missing translation while AI is inactive',async()=>{
 const result=await businessTranslation(p,'task','task','ta');expect(result.translationStatus).toBe('unavailable_source_fallback');expect(result.fields.title).toBe('নমুনা কাজ');expect(fx.query).toHaveBeenCalledTimes(1);expect(fx.translate).not.toHaveBeenCalled();
});
it('permits an authorized saved translation without starting new provider work',async()=>{
 fx.query.mockResolvedValue({rows:[{fields:{title:'பதிவான மொழிபெயர்ப்பு'},provenance:'machine_unreviewed'}]});
 const result=await businessTranslation(p,'task','task','ta');expect(result.translationStatus).toBe('machine_unreviewed');expect(result.fields.title).toBe('பதிவான மொழிபெயர்ப்பு');expect(fx.translate).not.toHaveBeenCalled();
});
it('never uses fallback or cache to bypass source-record authorization',async()=>{
 fx.task.mockRejectedValue(Object.assign(new Error('unavailable'),{code:'TASK_NOT_FOUND'}));await expect(businessTranslation(p,'task','other-tenant-task','bn')).rejects.toMatchObject({code:'TASK_NOT_FOUND'});expect(fx.query).not.toHaveBeenCalled();expect(fx.translate).not.toHaveBeenCalled();
});
it('uses the recorded sourceLocale from a historical revision instead of assuming English',async()=>{
 fx.task.mockResolvedValue({title:'Current title',instructions:'Current instructions',location:'Landing',site_name:'Juniper',source_locale:'ta',version:2});
 fx.query.mockResolvedValue({rows:[{version:1,snapshot:{title:'আগের কাজ',instructions:'আগের নির্দেশ',location:'সিঁড়ি',sourceLocale:'bn'}}]});
 const result=await businessTranslation(p,'task','task','bn',1);expect(result.translationStatus).toBe('source');expect(result.fields.title).toBe('আগের কাজ');expect(result.revision).toBe(1);expect(fx.query).toHaveBeenCalledTimes(1);expect(fx.translate).not.toHaveBeenCalled();
});
