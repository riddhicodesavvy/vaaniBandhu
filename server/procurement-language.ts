export function procurementLanguage(text:string){
 const numbers:Record<string,string>={one:'1',two:'2',three:'3',four:'4',five:'5',ten:'10','एक':'1','दो':'2','तीन':'3','चार':'4','पाँच':'5','पांच':'5','दस':'10','এক':'1','দুই':'2','তিন':'3','চার':'4','পাঁচ':'5','দশ':'10','ஒரு':'1','இரண்டு':'2','மூன்று':'3','நான்கு':'4','ஐந்து':'5','பத்து':'10'};
 let result=text.replace(/[०-९০-৯௦-௯]/g,n=>{const c=n.charCodeAt(0);return String(c-(c>=3046?3046:c>=2534?2534:2406));});
 for(const [word,value]of Object.entries(numbers))result=result.replace(new RegExp('(?<![\\p{L}])'+word+'(?![\\p{L}])','giu'),value);
 return result.replace(/बोर(?:ी|ियाँ)|बैग|বস্তা|ব্যাগ|மூட்டை(?:கள்)?/gu,'bags').replace(/किलो(?:ग्राम)?|কেজি|কিলোগ্রাম|கிலோ(?:கிராம்)?/gu,'kg').replace(/कल|আগামীকাল|நாளை/gu,'tomorrow').replace(/सुबह|সকাল|காலை/gu,'morning').replace(/दोपहर|দুপুর|மதியம்/gu,'afternoon');
}
