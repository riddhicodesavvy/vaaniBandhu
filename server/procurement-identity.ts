import {hash} from './idempotency.ts';
const canonical=(value:unknown)=>String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();
export function procurementIdentity(requirements:any,supplier:any){
 let website='';try{website=new URL(supplier.website).hostname.replace(/^www\./,'').toLowerCase();}catch{}
 const vendor=String(supplier.id).startsWith('crust:')?supplier.id:[website,canonical(supplier.name),canonical(supplier.location)].join('|');
 return hash({vendor,material:canonical(requirements.material),quantity:Number(requirements.quantity),unit:canonical(requirements.unit),destination:canonical(requirements.location),country:canonical(requirements.country),requiredDate:requirements.requiredDate||null,requiredAt:requirements.requiredAt||null,window:canonical(requirements.deliveryWindow),specification:canonical(requirements.specification)});
}
