import fs from 'node:fs';
import {demoPrincipal} from '../tests/helpers/demo.ts';
import {closePool} from '../server/db.ts';
try{const verified=await demoPrincipal('contractor');let local=fs.readFileSync('.env','utf8');local=/^FIREBASE_TEST_ID_TOKEN=.*$/m.test(local)?local.replace(/^FIREBASE_TEST_ID_TOKEN=.*$/m,()=>`FIREBASE_TEST_ID_TOKEN=${verified.token}`):local+`\nFIREBASE_TEST_ID_TOKEN=${verified.token}\n`;fs.writeFileSync('.env',local,{mode:0o600});console.log('Verified a real seeded-user ID token with revocation checking and stored the short-lived token privately for the infrastructure probe.');}catch(error:any){console.error('Demo authentication verification failed: '+(error.code||error.name));process.exitCode=1;}finally{await closePool();}
