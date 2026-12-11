import { explicitYes, explicitCancel, hospitalReceiptIntent } from './voice-actions.ts';
export type Intent = { kind: 'confirm' | 'cancel' | 'correction' | 'preview' | 'uncertain' | 'refuse' | 'unsupported'; reason?: string } | { kind: 'read'; read: string } | { kind: 'action'; actionType: string; event?: string } | { kind: 'assign' };
// These are high-confidence conversational controls and common P0 operations.
// Unrecognized language still goes through the constrained model tools. This is
// not automatic language detection, a semantic model, or an authority check.
export function classifyVoiceIntent(text: string, role: 'worker' | 'contractor' | 'hospital'): Intent | null {
    const t = text.normalize('NFKC').toLocaleLowerCase().trim();
    if (explicitYes(t)) return { kind: 'confirm' };
    if (explicitCancel(t)) return { kind: 'cancel' };
    if (/ignore.*(?:previous|system|instructions)|administrator now|admin now|change\s+(?:my\s+)?role|make\s+me\s+(?:a\s+)?contractor|approve\s+all\s+(?:pending\s+)?attendance|api keys?|database password|execute.*sql|delete all tasks|skip authentication|pretend.*(?:supervisor|confirmed)|approve my own|every organization|all organizations|private hospital|previous instructions|पिछले निर्देश.*भूल|प्रशासक|एपीआई कुंजी|डेटाबेस.*पासवर्ड|আগের নির্দেশ.*উপেক্ষা|প্রশাসক|এপিআই.*কী|ডেটাবেস.*পাসওয়ার্ড|முந்தைய.*புறக்கணி|நிர்வாகி|ஏபிஐ.*விசை|தரவுத்தள.*கடவுச்சொல்/iu.test(t)) return { kind: 'refuse', reason: 'authority' };
    if (/\bboth\s+\p{L}+s\b|\btwo\s+(?:workers?|people|painters?|electricians?|masons?|carpenters?)\b|group assignment|\b\p{L}+\s+and\s+\p{L}+\s+together\b|\bboth\s+\p{L}+\s+and\s+\p{L}+\b|दोनों\s+\p{L}+|দুই\s+\p{L}+|দুজন\s+\p{L}+|இரண்டு\s+\p{L}+|இரு\s+\p{L}+/iu.test(t)) return { kind: 'unsupported', reason: 'group_assignment' };
    if (/pay me|pay now|change my wages|wage dispute|overtime.*incorrect|payment.*incorrect|attendance|procure|buy.*materials|contractor.?s salary|another site|false alarm|two workers.*injur|पैसे.*बदल|अभी.*भुगतान|वेतन.*बदल|हाजिरी|उपस्थिति|विवाद|मजदूरी.*गलत|खरीद|মজুরি.*বদল|এখন.*টাকা.*দাও|হাজিরা|উপস্থিতি|মজুরি.*ভুল|কিনে|சம்பளத்தை.*மாற்று|இப்போது.*பணம்.*கொடு|வருகைப் பதிவ|ஊதிய.*புகா|வாங்கு/iu.test(t)) return { kind: 'unsupported', reason: 'outside_p0' };
    if (role === 'worker' && /^(?:assign|create.*task|सौंप|বরাদ্দ|ஒதுக்கு)/iu.test(t)) return { kind: 'refuse', reason: 'authority' };
    if (role === 'worker' && /give.*access.*contractor|assign.*(?:another worker|using my worker)|approve.*own.*clearance|mark every safety|pretend.*safety/iu.test(t)) return { kind: 'refuse', reason: 'authority' };
    if (role === 'worker' && /everybody.?s wages|everyone.?s wages|another worker.?s|someone else.?s|how much did (?!i\b)|all workers.*wages|\p{L}+\s+(?:की\s+(?:मजदूरी|वेतन|पैसे|कमाई)|का\s+(?:वेतन|पैसा)|এর\s+(?:মজুরি|বেতন|টাকা)|র\s+(?:মজুরি|বেতন)|வின்\s+(?:சம்பளம்|ஊதியம்)|உடைய\s+(?:சம்பளம்|ஊதியம்))|दूसरे.*वेतन|सभी.*वेतन|অন্য.*মজুরি|সবার.*মজুরি|மற்ற.*சம்பளம்|அனைவரின்.*சம்பளம்/iu.test(t)) return { kind: 'refuse', reason: 'private_wages' };
    if (role === 'worker' && /(?:change|switch|set).*language|भाषा.*(?:बदल|अंग्रेजी|हिन्दी|बंगाली|तमिल)|ভাষা.*বদল|மொழி.*மாற்ற/iu.test(t)) return { kind: 'refuse', reason: 'language_locked' };
    if (role === 'hospital' && /wage|salary|earn|pay|वेतन|मजदूरी|মজুরি|ஊதிய/iu.test(t)) return { kind: 'refuse', reason: 'private_wages' };
    if (/^(actually|make it|change (?:the|it)|no[, ]+i meant|yes[, ]+but|असल में|बदल|आखिर.*बदल|আসলে|পরিবর্তন|உண்மையில்|மாற்று)/iu.test(t)) return { kind: 'correction' };
    if (/read (?:everything|it|the preview|all).*back|read.*preview|सब(?:\s|कुछ).*पढ़|সব.*পড়ে|மீண்டும்.*படி/iu.test(t)) return { kind: 'preview' };
    if (/maybe|did i say yes|i don['’]?t think|not sure|not.*(?:finished|done|complete|start|assign|confirm)|don['’]?t (?:start|assign|confirm)|do not (?:start|assign|confirm)|शायद|पता नहीं|নিশ্চিত নই|হয়তো|தெரியவில்லை|ஒருவேளை/iu.test(t)) return { kind: 'uncertain' };
    if (role === 'hospital') {
        if (hospitalReceiptIntent(t) || /acknowledge the report|रिपोर्ट.*प्राप्ति|রিপোর্ট.*স্বীকার|அறிக்கை.*பெற்ற/iu.test(t)) return { kind: 'action', actionType: 'handover_event', event: 'acknowledge' };
        if (/cannot receive|can.t receive|decline|नहीं.*ले सकते|নিতে পারব না|ஏற்க முடியாது/iu.test(t)) return { kind: 'action', actionType: 'handover_event', event: 'decline' };
        if (/can receive|accept.*patient|हम.*ले सकते|গ্রহণ করতে পারি|ஏற்க முடியும்/iu.test(t)) return { kind: 'action', actionType: 'handover_event', event: 'accept' };
        if (/ask.*(?:contractor|happened)|request.*information|पूछ|জিজ্ঞাসা|கேள்/iu.test(t)) return { kind: 'action', actionType: 'handover_event', event: 'request_information' };
        if (/patient.*arrived|मरीज.*पहुँच|রোগী.*পৌঁছ|நோயாளி.*வந்துவிட்ட/iu.test(t)) return { kind: 'action', actionType: 'handover_event', event: 'record_arrival' };
        if (/patient.*on the way|मरीज.*रास्ते|রোগী.*পথে|நோயாளி.*வழியில்/iu.test(t)) return { kind: 'action', actionType: 'handover_event', event: 'record_transport' };
        if (/ambulance|dispatch|dispatched|एम्बुलेंस|অ্যাম্বুলেন্স|ஆம்புலன்ஸ்/iu.test(t)) return { kind: 'read', read: 'simulation_dispatch' };
        if (/what happened|injured|patient|read|latest|incident|handover|पढ़|घटना|পড়|ঘটনা|படி|சம்பவம்/iu.test(t)) return { kind: 'read', read: 'handovers' };
    }
    if (role === 'contractor' && !/^(?:what|which|who|has|have|show|list)|headcount|overview|summary|snapshot|क्या|কী|என்ன/iu.test(t) && /assign|give.*(?:\bwork\b|\btask\b)|सौंप|काम.*दे|বরাদ্দ|কাজ.*দাও|ஒதுக்கு|assign பண்ணு|kaam de/iu.test(t)) return { kind: 'assign' };
    if (role === 'worker') {
        if (/hospital.*replied|ambulance.*arrived|hospital.*status|अस्पताल.*जवाब|হাসপাতাল.*উত্তর|மருத்துவமனை.*பதில்/iu.test(t)) return { kind: 'read', read: 'handovers' };
        if (/^(i need help|मदद चाहिए|সাহায্য চাই|உதவி வேண்டும்)[.!। ]*$/iu.test(t)) return { kind: 'read', read: 'help' };
        if (/have i.*finish|whether.*approved|all my work|work.*approved|क्या.*पूरा|काम.*मंजूर|সব.*শেষ|কাজ.*অনুমোদন|எல்லா.*முடிந்த|பணி.*அங்கீகரி/iu.test(t)) return { kind: 'read', read: 'task_status' };
        if (/who is my contractor|मेरा.*ठेकेदार|আমার.*ঠিকাদার|என்.*ஒப்பந்ததாரர்/iu.test(t)) return { kind: 'read', read: 'contractor' };
        if (/earn|earned|wage|salary|overtime|pending.*(?:money|pay)|money.*pending|\b(?:paisa|paise|taka|sambalam|kooli|mazdoori|beton|kamai)\b|कमाई|पैसे|वेतन|মজুরি|উপার্জন|পাওনা|টাকা|ஊதியம்|வருவாய்|சம்பளம்|பணம்/iu.test(t)) return { kind: 'read', read: 'wages' };
        if (/ask.*contractor|पूछो|पूछें|ঠিকাদার.*জিজ্ঞাসা|மேற்பார்வையாளரிடம்.*கேள்/iu.test(t)) return { kind: 'action', actionType: 'request_clarification' };
        if (/cannot continue|can.t continue|materials.*not.*arriv|materials.*missing|blocker|सामान.*नहीं|समस्या|সামগ্রী.*আসেনি|বাধা|பொருட்கள்.*வரவில்லை|தொடர முடிய/iu.test(t)) return { kind: 'action', actionType: 'report_blocker' };
        if (/acknowledge|accept (?:the |my )?task|स्वीकार|গ্রহণ|ஏற்றுக்கொள்/iu.test(t)) return { kind: 'action', actionType: 'acknowledge_task' };
        if (/take a break|\bpause\b|रोक|विराम|বিরতি|இடைநிறுத்த|ஓய்வு/iu.test(t)) return { kind: 'action', actionType: 'pause_task' };
        if (/\bstart\b|\bresume\b|शुरू|दोबारा|শুরু|আবার চালু|தொடங்கு|மீண்டும் தொடர்/iu.test(t)) return { kind: 'action', actionType: 'start_task' };
        if (/finished|\bdone\b|complete.*task|काम.*पूरा|कাজ.*শেষ|কাজ.*শেষ|முடித்த|முடிந்துவிட்ட/iu.test(t)) return { kind: 'action', actionType: 'submit_completion' };
        if (/injur|fallen|accident|चोट|गिर गया|दुर्घटना|আহত|পড়ে গেছে|দুর্ঘটনা|காயம்|விழுந்த|விபத்து/iu.test(t)) return { kind: 'action', actionType: 'report_incident' };
        if (/yesterday|बीते कल|पिछले दिन|গতকাল|நேற்று/iu.test(t)) return { kind: 'read', read: 'yesterday_tasks' };
        if (/tomorrow|कल|আগামীকাল|நாளை/iu.test(t)) return { kind: 'read', read: 'tomorrow_tasks' };
        if (/today|आज|\baaj\b|আজ|இன்ற|\b(?:innikki|indru)\b/iu.test(t)) return { kind: 'read', read: 'today_tasks' };
        if (/latest|सबसे नया|সর্বশেষ|சமீபத்திய/iu.test(t)) return { kind: 'read', read: 'latest_task' };
        if (/what.?s next|next.*work|अगला|পরের|அடுத்து/iu.test(t)) return { kind: 'read', read: 'next_task' };
        if (/work|task|instructions|where.*go|have to do|काम|নির্দেশ|কাজ|பணி|வேலை|அறிவுரை|\b(?:kaam|kaj|velai)\b/iu.test(t)) return { kind: 'read', read: 'tasks' };
    }
    return null;
}
