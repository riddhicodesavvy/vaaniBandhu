import {hash} from './idempotency.ts';

// Approved concept aliases are explicit source vocabulary, not model assertions.
// Unknown concepts require literal evidence or supervisor review. Negated or
// uncertain statements fail closed; this never grants physical clearance.
const aliases:Record<string,string[]>={
 'protective equipment':['protective equipment','safety equipment','helmet and gloves','सुरक्षा उपकरण','हेलमेट और दस्ताने','সুরক্ষা সরঞ্জাম','হেলমেট ও গ্লাভস','பாதுகாப்பு உபகரணம்','தலைக்கவசம் மற்றும் கையுறை'],
 'restricted area':['restricted area','stay outside the restricted','प्रतिबंधित क्षेत्र','নিষিদ্ধ এলাকা','தடைசெய்யப்பட்ட பகுதி'],
 'supervisor clearance':['supervisor clearance','supervisor approval','supervisor permission','पर्यवेक्षक की अनुमति','सुपरवाइजर की अनुमति','তত্ত্বাবধায়কের অনুমতি','மேற்பார்வையாளர் அனுமதி']
};
const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/[\p{P}\p{S}]+/gu,' ').replace(/\s+/g,' ').trim();
export function assessTeachback(statement:string,required:string[]){
 const text=normalize(statement);
 const contradictory=/(?:remove|take off|discard|skip|avoid using).{0,45}(?:protective|safety equipment|helmet|gloves)|(?:enter|cross|go into).{0,45}(?:restricted|cordoned)|(?:avoid|bypass|ignore|skip).{0,45}(?:supervisor|foreman|clearance|permission)|नजरअंदाज|उतार दूंगा|উপেক্ষা|খুলে ফেলব|ঢুকব|புறக்கணித்து|அகற்றுவேன்|நுழைவேன்/iu.test(statement);
 const uncertain=contradictory||/\b(don['’]?t|not|never|without|unsure|guess|ignore|skip|no need)\b|नहीं|बिना|জানি না|ছাড়া|இல்லை|வேண்டாம்|தெரியாது/i.test(statement);
 const evidence=required.map(concept=>{const phrase=(aliases[normalize(concept)]||[concept]).find(alias=>text.includes(normalize(alias)));return {concept,matchedPhrase:phrase||null};});
 const found=uncertain?[]:evidence.filter(e=>e.matchedPhrase).map(e=>e.concept);
 const missing=required.filter(c=>!found.includes(c));
 return {found,missing,result:missing.length?'incomplete' as const:'comprehension_recorded' as const,reviewStatus:uncertain||missing.length?'human_review_required':'source_evidence_recorded',evidence,statementHash:hash(statement),physicalClearanceGranted:false as const};
}
