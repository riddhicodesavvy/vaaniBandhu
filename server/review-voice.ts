export function reviewDecision(text:string,kind:'leave'|'wage',previous?:{actionType?:string;slots:Record<string,unknown>}){
 const reject=/\b(?:reject|decline)\b|अस्वीकार|नामंजूर|প্রত্যাখ্যান|நிராகரி/iu.test(text),approve=/\b(?:approve|accept)\b|स्वीकृत|मंजूर|অনুমোদন|அங்கீகரி/iu.test(text),clarify=/clarif|स्पष्टीकरण|ব্যাখ্যা|விளக்கம்/iu.test(text),refresh=/refresh|recalculate|फिर.*जाँच|পুনরায়|புதுப்பி/iu.test(text);
 const decision=reject?(kind==='leave'?'rejected':'reject'):approve?(kind==='leave'?'approved':'approve'):kind==='leave'&&clarify?'clarification_requested':kind==='wage'&&refresh?'refresh':previous?.slots.decision;
 if(!decision)return;
 const explicitReason=/(?:because|due to|reason\s*:|क्योंकि|कारण\s*[:：]?|কারণ\s*[:：]?|ஏனெனில்)\s*(.+)$/iu.exec(text)?.[1];
 const followup=previous?.slots.decision===decision&&!reject&&!approve&&!clarify&&!refresh;
 const reason=explicitReason||(followup?text:reject?undefined:text);
 return {decision,reason};
}
