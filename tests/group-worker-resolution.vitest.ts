import {expect,it} from 'vitest';
import {resolveWorkerCandidates} from '../server/worker-resolution.ts';
it.each([
 ['en',['Mira Vale','Kiran Sen'],'Assign Mira Vale and Kiran Sen together.'],
 ['hi',['मीरा देव','रवि पाल'],'मीरा देव और रवि पाल को साथ काम दें।'],
 ['bn',['মীরা দাস','রবি পাল'],'মীরা দাস ও রবি পালকে একসঙ্গে কাজ দিন।'],
 ['ta',['மீரா தேவி','கவி ராஜ்'],'மீரா தேவி மற்றும் கவி ராஜ் இருவருக்கும் வேலை கொடுங்கள்.'],
] as const)('group references in %s resolve individually from the spoken authorized roster',(_locale,names,text)=>{
 const workers=names.map((display_name,index)=>({user_id:'worker-'+index,display_name,worker_code:'CODE-'+index,trade:'Carpenter'}));
 for(const [index,name]of names.entries())expect(resolveWorkerCandidates(name,workers,text,text,undefined,{referenceOnly:true}).map(w=>w.user_id)).toEqual(['worker-'+index]);
});
it('an unspoken reference cannot select an otherwise authorized third worker',()=>{
 const workers=['Mira Vale','Kiran Sen','Deepa Noor'].map((display_name,index)=>({user_id:String(index),display_name,worker_code:'CODE-'+index,trade:'Carpenter'}));
 expect(resolveWorkerCandidates('Deepa Noor',workers,'Mira Vale and Kiran Sen','Mira Vale and Kiran Sen',undefined,{referenceOnly:true})).toEqual([]);
});
