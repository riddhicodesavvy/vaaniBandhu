import type {Locale} from '../types/index.ts';
import '../styles/local-auth-notice.css';
/** A truthful, non-obstructive replacement for the SDK's fixed test overlay. */
export function LocalAuthNotice({locale}:{locale:Locale}){
 const copy={en:['Local test environment','Synthetic workspace and local test authentication. Use test credentials only.'],hi:['स्थानीय परीक्षण परिवेश','काल्पनिक कार्यस्थल और स्थानीय परीक्षण लॉगिन। केवल परीक्षण खाते इस्तेमाल करें।'],bn:['স্থানীয় পরীক্ষার পরিবেশ','কাল্পনিক কর্মস্থল ও স্থানীয় পরীক্ষার লগইন। শুধু পরীক্ষার অ্যাকাউন্ট ব্যবহার করুন।'],ta:['உள்ளூர் சோதனை சூழல்','செயற்கைப் பணித்தளம் மற்றும் உள்ளூர் சோதனை உள்நுழைவு. சோதனைக் கணக்குகளை மட்டும் பயன்படுத்தவும்.']}[locale];
 return <aside className="local-auth-notice" aria-label={copy[0]}><p role="status"><strong>{copy[0]}</strong><span>{copy[1]}</span></p></aside>;
}
