import {z} from 'zod';
export const siteDetailsSchema=z.object({
 name:z.string().trim().min(1).max(160),address:z.string().trim().max(500),
 city:z.string().trim().min(1).max(100),state:z.string().trim().min(1).max(100),country:z.string().trim().min(1).max(100),
 timezone:z.string().max(80).refine(value=>{try{new Intl.DateTimeFormat('en',{timeZone:value});return true;}catch{return false;}},'Choose a valid timezone'),
}).strict();
