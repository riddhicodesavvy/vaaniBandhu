// Official-page business contact lines only. Do not promote staff biographies or
// private personal/mobile details into supplier contact information.
export function publicBusinessContact(lines:string[]){
 const candidates=lines.filter(line=>/contact|sales|office|telephone|\bphone\b|customer|helpline|enquir/i.test(line)&&!/personal|private|founder|director|\bceo\b|staff|employee/i.test(line));
 for(const line of candidates){const raw=/(?:\+91[\s-]?)?(?:\(?0?\d{2,5}\)?[\s-]?)?\d[\d\s-]{7,14}\d/.exec(line)?.[0];if(!raw)continue;const normalized=raw.replace(/[^+\d]/g,'');const digits=normalized.replace(/^\+/,'');if((normalized.startsWith('+91')&&digits.length===12)||(!normalized.startsWith('+')&&[10,11].includes(digits.length)))return normalized;}
 return null;
}
