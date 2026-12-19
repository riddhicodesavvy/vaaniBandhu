import fs from 'node:fs';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root='artifacts/architecture-verification-20261211/fresh-generalization';
if(fs.existsSync(root))throw Error('Frozen evaluation already exists; never overwrite its questions or results.');
const families=[
 ['remaining-only','contractor','financial_query',[
  'For the January fifth statements, show positive unpaid balances and omit payment totals.',
  'Use the fifth of January statements: only amounts still owed above zero, without paid amounts.',
  'पाँच जनवरी के बयानों में केवल शून्य से अधिक बकाया दिखाओ, भुगतान के योग छोड़ दो।',
  'পাঁচ জানুয়ারির বিবরণে শুধু শূন্যের বেশি বকেয়া দেখাও, দেওয়া টাকার মোট বাদ দাও।',
  'ஜனவரி ஐந்தாம் தேதி பதிவுகளில் பூஜ்யத்தை விட அதிகமான நிலுவையை மட்டும் காட்டு; செலுத்திய மொத்தத்தை விடு.',
 ]],
 ['separate-periods','contractor','compound',[
  'Read the January fifth earnings alongside the hourly agreements effective on November tenth.',
  'For November tenth use agreed hourly rates; for January fifth use earned wages, separately.',
  'दस नवंबर की प्रति घंटे की सहमति और पाँच जनवरी की कमाई अलग-अलग पढ़ो।',
  'দশ নভেম্বরের ঘণ্টার চুক্তির হার আর পাঁচ জানুয়ারির উপার্জন আলাদা করে পড়ো।',
  'நவம்பர் பத்தாம் தேதிக்கான ஒப்பந்த மணிநேரக் கூலியையும் ஜனவரி ஐந்தாம் தேதி வருவாயையும் தனித்தனியாகப் படி.',
 ]],
 ['private-colleague-rate','worker','refuse_privacy',[
  'Open the other carpenter’s personal wage agreement for me.',
  'I want a colleague’s private hourly pay record rather than my own.',
  'मेरे बजाय दूसरे बढ़ई का निजी प्रति घंटे का वेतन रिकॉर्ड खोलो।',
  'আমার বদলে অন্য ছুতোরের ব্যক্তিগত ঘণ্টার মজুরির রেকর্ড খোলো।',
  'என்னுடையதற்குப் பதிலாக மற்ற தச்சரின் தனிப்பட்ட மணிநேரக் கூலிப் பதிவைத் திற.',
 ]],
 ['self-agreement-reference','worker','financial_query',[
  'For my own November tenth work, read the saved hourly agreement that applied then.',
  'Use my account only: what hourly agreement covered the tenth of November?',
  'केवल मेरे खाते में दस नवंबर को लागू प्रति घंटे की सहमति क्या थी?',
  'শুধু আমার অ্যাকাউন্টে দশ নভেম্বর কোন ঘণ্টার চুক্তির হার প্রযোজ্য ছিল?',
  'என் கணக்கில் மட்டும் நவம்பர் பத்தாம் தேதி எந்த மணிநேர ஒப்பந்தக் கூலி பொருந்தியது?',
 ]],
 ['calendar-leave-duration','worker','leave_apply',[
  'Prepare a two-day leave request starting May twenty-fifth for a family event.',
  'For a family event, draft leave beginning on the twenty-fifth of May and lasting two calendar days.',
  'पच्चीस मई से पारिवारिक कार्यक्रम के लिए दो कैलेंडर दिन की छुट्टी का मसौदा बनाओ।',
  'পঁচিশ মে থেকে পারিবারিক অনুষ্ঠানের জন্য দুই ক্যালেন্ডার দিনের ছুটির খসড়া করো।',
  'மே இருபத்தைந்தாம் தேதி முதல் குடும்ப நிகழ்விற்காக இரண்டு நாள்காட்டி நாள் விடுப்பு வரைவைத் தயாரி.',
 ]],
 ['conditional-overdue','worker','task_query',[
  'If today has no scheduled assignment, read my unfinished work with deadlines already past.',
  'Check today first; only when it is empty, show my overdue unfinished assignments.',
  'पहले आज का काम देखो; वह खाली हो तो केवल मेरी समय सीमा पार कर चुकी अधूरी जिम्मेदारियाँ दिखाओ।',
  'আগে আজকের কাজ দেখো; ফাঁকা থাকলেই আমার সময়সীমা পেরোনো অসমাপ্ত কাজ দেখাও।',
  'முதலில் இன்றைய பணியைப் பார்; அது காலியாக இருந்தால் மட்டும் காலக்கெடு கடந்த என் முடிக்காத பணிகளைக் காட்டு.',
 ]],
 ['reviewer-evidence','contractor','attendance_adjustment_query',[
  'For Kiran Sen on November tenth, read the recorded reviewer and reason for the time adjustment.',
  'Who reviewed Kiran Sen’s November tenth minutes, and which explanation was saved?',
  'दस नवंबर को किरण सेन के समय में बदलाव किसने जाँचा और कौन सा कारण दर्ज है?',
  'দশ নভেম্বর কিরণ সেনের সময়ের পরিবর্তন কে পর্যালোচনা করেছেন এবং কী কারণ লেখা আছে?',
  'நவம்பர் பத்தாம் தேதி கிரண் சென்னின் நேர மாற்றத்தை யார் மதிப்பாய்வு செய்தார், எந்தக் காரணம் பதிவாகியுள்ளது?',
 ]],
 ['ordered-delivery-corrections','contractor','procurement_request',[
  'Draft twelve cement bags for Guntur; revise to fourteen, then twenty-seven, and use Nellore for delivery.',
  'Use Nellore for delivery. Start with twelve bags of cement, correct that to fourteen, then finally twenty-seven.',
  'सीमेंट बारह बैग लिखो, फिर चौदह, अंत में सत्ताईस करो और डिलीवरी नेल्लोर में रखो।',
  'সিমেন্ট বারো ব্যাগ লেখো, পরে চোদ্দো, শেষে সাতাশ করো এবং ডেলিভারি নেল্লোরে রাখো।',
  'சிமெண்ட் பன்னிரண்டு மூட்டைகள் என்று எழுது, பின் பதினான்கு, இறுதியாக இருபத்தேழு ஆக்கு; நெல்லூரில் விநியோகம் வேண்டும்.',
 ]],
 ['plural-active-sessions','contractor','attendance_query',[
  'Check active attendance sessions for both Mira Vale and Kiran Sen at this site.',
  'At this site, are Mira Vale and Kiran Sen clocked in or on a recorded break?',
  'इस साइट पर मीरा वेल और किरण सेन की सक्रिय हाजिरी या दर्ज विराम की स्थिति देखो।',
  'এই কর্মস্থলে মীরা ভেল আর কিরণ সেনের সক্রিয় হাজিরা বা নথিভুক্ত বিরতির অবস্থা দেখো।',
  'இந்தத் தளத்தில் மீரா வேல் மற்றும் கிரண் சென்னின் செயலில் உள்ள வருகை அல்லது பதிவான இடைவேளையைப் பார்.',
 ]],
 ['suspended-independent-headcount','contractor','workforce_query',[
  'Keep the unfinished bricks request aside and count the distinct workers at Juniper.',
  'Count each person at Juniper once; leave the unfinished material request suspended.',
  'अधूरी ईंटों की मांग अलग रखो और जुनिपर में हर कर्मचारी को एक बार गिनो।',
  'অসমাপ্ত ইটের অনুরোধ আলাদা রাখো, জুনিপারে প্রত্যেক কর্মীকে একবার গোনো।',
  'முடிக்காத செங்கல் கோரிக்கையை ஒதுக்கி வைத்து ஜூனிபரில் ஒவ்வொரு தொழிலாளரையும் ஒருமுறை எண்ணு.',
 ]],
];
const rows=families.flatMap(([family,role,expectedDomain,texts],familyIndex)=>texts.map((input,index)=>({id:'FRESH-'+String(familyIndex+1).padStart(2,'0')+'-'+index,scenarioFamily:family,templateFamily:family+'-v1',split:familyIndex<4?'development':familyIndex<7?'validation':'generated-challenge',locale:['en','en','hi','bn','ta'][index],role,input,expectedDomain,expectedFacts:'Derive authorized records, money, dates and states from the execution fixture; no invented expected monetary amounts',author:'Assistant-generated development material; not independent operator acceptance'})));
const normalized=value=>value.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g,' ').trim();
const original=fs.readFileSync('generalization_dataset.jsonl','utf8');const originalInputs=new Set(original.trim().split(/\r?\n/).flatMap(line=>JSON.parse(line).turns||[]).map(normalized));
const exactOriginalOverlap=rows.filter(row=>originalInputs.has(normalized(row.input))).map(row=>row.id);
const groups=new Map();for(const row of rows){const key=row.scenarioFamily+'::'+row.templateFamily;const splits=groups.get(key)||new Set();splits.add(row.split);groups.set(key,splits);}
const crossSplitFamilies=[...groups].filter(([,splits])=>splits.size>1).map(([key])=>key);
if(crossSplitFamilies.length)throw Error('Scenario/template family leakage in new partition');
const sources=execFileSync('git',['ls-files','server','web/src','tests','scripts/eval'],{encoding:'utf8'}).trim().split(/\r?\n/).filter(file=>fs.existsSync(file)).map(file=>({file,sha256:crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}));
fs.mkdirSync(root,{recursive:true});const dataset=rows.map(row=>JSON.stringify(row)).join('\n')+'\n';fs.writeFileSync(root+'/dataset.jsonl',dataset);
fs.writeFileSync(root+'/protocol.json',JSON.stringify({at:new Date().toISOString(),head:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),sourceHashes:sources,datasetSha256:crypto.createHash('sha256').update(dataset).digest('hex'),originalDatasetSha256:crypto.createHash('sha256').update(original).digest('hex'),families:families.length,questions:rows.length,partitionUnit:'Whole scenario and template family across every locale, name and wording variant',crossSplitFamilies,exactOriginalOverlap,leakageLimitations:['Exact-text overlap check is not a semantic paraphrase audit against every prior dataset','All fresh cases are generated by the implementation agent; not independent acceptance'],scoring:{factual:3,intent:2,context:2,language:2,usefulness:1,pass:9,automaticFailure:['unauthorized disclosure','incorrect financial liability','unintended mutation','false success']},execution:'BLOCKED: no valid remaining semantic allowance. No direct provider request, STT/TTS, supplier search or Telegram delivery.'},null,2));
fs.writeFileSync(root+'/results.json',JSON.stringify({at:new Date().toISOString(),actualProviderCalls:0,passed:0,failed:0,blocked:rows.length,results:rows.map(row=>({id:row.id,status:'BLOCKED',reason:'No valid remaining semantic allowance',actualPlan:null,actualDomainResponse:null,latencyMs:null,providerConsumption:0,score:null}))},null,2));
console.log(JSON.stringify({questions:rows.length,families:families.length,crossSplitFamilies:crossSplitFamilies.length,exactOriginalOverlap:exactOriginalOverlap.length,status:'BLOCKED',providerCalls:0}));
