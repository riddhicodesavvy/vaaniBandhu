import {transaction,type Principal} from './db.ts';
export async function siteLocation(p:Principal){return transaction(p,async db=>(await db.query('SELECT id,name,city,state,country,address,postal_code,latitude,longitude FROM vb.sites WHERE id=$1',[p.siteId])).rows[0]||null);}
