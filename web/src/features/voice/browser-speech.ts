import type {Locale} from '../../types/index.ts';
// Preserve every grapheme and the entire response. No substring/truncation fallback.
export function browserSpeechChunks(text:string,limit=300){
 const graphemes=[...new Intl.Segmenter(undefined,{granularity:'grapheme'}).segment(text)].map(s=>s.segment),chunks:string[]=[];let start=0;
 while(start<graphemes.length){let end=start,size=0;while(end<graphemes.length&&size+graphemes[end].length<=limit){size+=graphemes[end].length;end++;}if(end===start)throw Error('SPEECH_TEXT_LIMIT');if(end<graphemes.length)for(let i=end-1;i>start+(end-start)/2;i--)if(/[\s.!?।]/u.test(graphemes[i])){end=i+1;break;}chunks.push(graphemes.slice(start,end).join(''));start=end;}return chunks;
}
export async function localBrowserVoice(locale:Locale):Promise<SpeechSynthesisVoice|null>{
 if(!('speechSynthesis'in window))return null;
 const choose=()=>speechSynthesis.getVoices().find(v=>v.localService&&v.lang.replaceAll('_','-').toLowerCase().split('-')[0]===locale)||null;
 const found=choose();if(found)return found;
 await new Promise<void>(resolve=>{const finish=()=>{clearTimeout(timer);speechSynthesis.removeEventListener('voiceschanged',finish);resolve();};const timer=setTimeout(finish,800);speechSynthesis.addEventListener('voiceschanged',finish,{once:true});});return choose();
}
