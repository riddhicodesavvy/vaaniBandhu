export function formatPaise(value:number|bigint,locale:string){
 const paise=BigInt(value),absolute=paise<0n?-paise:paise;
 const whole=new Intl.NumberFormat(locale,{maximumFractionDigits:0}).format(absolute/100n);
 const cents=new Intl.NumberFormat(locale,{minimumIntegerDigits:2,useGrouping:false}).format(Number(absolute%100n));
 return new Intl.NumberFormat(locale,{style:'currency',currency:'INR'}).formatToParts(paise<0n?-0:0).map(part=>part.type==='integer'?whole:part.type==='fraction'?cents:part.value).join('');
}
