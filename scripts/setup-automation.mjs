import fs from 'node:fs';
import {parse} from 'dotenv';
import {randomBytes} from 'node:crypto';
let text=fs.readFileSync('.env','utf8');const env=parse(text);const fixtures=JSON.parse(fs.readFileSync('artifacts/demo-fixtures.json','utf8'));
const key=env.INTERNAL_AUTOMATION_KEY||randomBytes(32).toString('hex');
for(const [name,value] of Object.entries({INTERNAL_AUTOMATION_KEY:key,AUTOMATION_ORGANIZATION_ID:fixtures.organizationId,TELEGRAM_OUTBOUND_ENABLED:env.TELEGRAM_OUTBOUND_ENABLED||'false',TELEGRAM_APPROVED_TEST_RECIPIENTS:env.TELEGRAM_APPROVED_TEST_RECIPIENTS||''})){
 text=new RegExp('^'+name+'=.*$','m').test(text)?text.replace(new RegExp('^'+name+'=.*$','m'),()=>name+'='+value):text+'\n'+name+'='+value+'\n';
}
fs.writeFileSync('.env',text,{mode:0o600});
fs.writeFileSync('.secrets/n8n-automation-credential.json',JSON.stringify([{id:'vbAutomationCredentialP0',name:'VaaniBandhu local scoped automation',type:'httpHeaderAuth',data:{name:'x-vaani-automation',value:key}}]),{mode:0o600});
console.log('Configured local scoped automation. Credential kept in ignored local file; outbound setting preserved.');
