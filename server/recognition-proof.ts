import {createHmac,timingSafeEqual} from 'node:crypto';
import {hash} from './idempotency.ts';
import {env} from './config.ts';
import {requireCondition} from './errors.ts';
import type {Principal} from './db.ts';
import type {SpokenLanguage} from './speech-language.ts';
const signature=(value:string)=>createHmac('sha256',env.INTERNAL_SIGNING_KEY||'').update('recognition-v1:'+value).digest();
export function recognitionProof(p:Principal,text:string,detectedLanguage:SpokenLanguage){
 requireCondition(env.INTERNAL_SIGNING_KEY,503,'RECOGNITION_PROOF_UNAVAILABLE','Recognition could not be verified.');
 const data=Buffer.from(JSON.stringify({actor:p.id,org:p.organizationId,site:p.siteId,textHash:hash(text),detectedLanguage,expiresAt:Date.now()+300000})).toString('base64url');return data+'.'+signature(data).toString('base64url');
}
export function recognizedLocale(p:Principal,text:string,proof:string):SpokenLanguage{
 try{requireCondition(proof.length<2000,422,'RECOGNITION_CHANGED','Record this request again.');const [data,sig]=proof.split('.'),expected=signature(data),actual=Buffer.from(sig||'','base64url');requireCondition(!!env.INTERNAL_SIGNING_KEY&&actual.length===expected.length&&timingSafeEqual(actual,expected),422,'RECOGNITION_CHANGED','Record this request again.');const value=JSON.parse(Buffer.from(data,'base64url').toString());requireCondition(value.actor===p.id&&value.org===p.organizationId&&value.site===p.siteId&&value.textHash===hash(text)&&value.expiresAt>Date.now()&&['en','hi','bn','ta'].includes(value.detectedLanguage),422,'RECOGNITION_CHANGED','The recognized request or scope changed. Record again.');return value.detectedLanguage;}catch(error){requireCondition(false,422,'RECOGNITION_CHANGED','The recognized request could not be verified. Record again.');throw error;}
}
