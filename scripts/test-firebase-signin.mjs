import fs from 'node:fs';
import { emitKeypressEvents } from 'node:readline';
import { config } from 'dotenv';
import { initializeApp, deleteApp } from '@firebase/app';
import { initializeAuth, inMemoryPersistence, signInWithEmailAndPassword, signOut } from '@firebase/auth';
import { verifyFirebaseIdToken } from '../infra/firebase-admin.ts';
config({quiet:true});

if(process.argv.includes('--help')){
  console.log('Run npm run firebase:test-signin in an interactive project terminal.');
  console.log('Enter an existing Firebase test user email and password; both inputs are hidden.');
  console.log('The command verifies the returned ID token and saves only that short-lived token in ignored .env.');
  console.log('It never creates users, saves passwords/refresh tokens, sends SMS, or prints credentials.');
  process.exit(0);
}

function hiddenInput(label){
  const input=process.stdin;
  if(!input.isTTY||!process.stdout.isTTY)throw Object.assign(new Error(),{code:'INTERACTIVE_TERMINAL_REQUIRED'});
  return new Promise((resolve,reject)=>{
    process.stdout.write(label);
    emitKeypressEvents(input);
    const priorRaw=input.isRaw;
    let value='';
    function cleanup(){input.off('keypress',onKey);input.setRawMode(Boolean(priorRaw));input.pause();process.stdout.write('\n');}
    function onKey(text,key={}){
      if(key.ctrl&&key.name==='c'){cleanup();reject(Object.assign(new Error(),{code:'CANCELLED'}));return;}
      if(key.name==='return'||key.name==='enter'){cleanup();resolve(value);return;}
      if(key.name==='backspace'){value=Array.from(value).slice(0,-1).join('');return;}
      if(typeof text==='string'&&!key.ctrl&&!key.meta&&!/[\x00-\x1f\x7f]/.test(text))value+=text;
    }
    input.on('keypress',onKey);input.setRawMode(true);input.resume();
  });
}

let app,auth;
try{
  if(process.env.FIREBASE_PROJECT_ID!=='vaanibandhu-b9bb1'||!process.env.FIREBASE_API_KEY||!process.env.FIREBASE_APP_ID)throw Object.assign(new Error(),{code:'MISSING_FIREBASE_CONFIGURATION'});
  const email=(await hiddenInput('Firebase test user email (hidden): ')).trim();
  let password=await hiddenInput('Firebase test user password (hidden): ');
  if(!email||!password)throw Object.assign(new Error(),{code:'EMPTY_TEST_CREDENTIALS'});
  app=initializeApp({projectId:process.env.FIREBASE_PROJECT_ID,apiKey:process.env.FIREBASE_API_KEY,appId:process.env.FIREBASE_APP_ID,authDomain:process.env.FIREBASE_AUTH_DOMAIN},'phase0-signin-test');
  auth=initializeAuth(app,{persistence:inMemoryPersistence});
  const signedIn=await signInWithEmailAndPassword(auth,email,password);
  password='';
  const token=await signedIn.user.getIdToken();
  const decoded=await verifyFirebaseIdToken(token);
  if(decoded.uid!==signedIn.user.uid||decoded.aud!==process.env.FIREBASE_PROJECT_ID)throw Object.assign(new Error(),{code:'TOKEN_IDENTITY_MISMATCH'});
  let local=fs.readFileSync('.env','utf8');
  const line='FIREBASE_TEST_ID_TOKEN='+token;
  local=/^FIREBASE_TEST_ID_TOKEN=.*$/m.test(local)?local.replace(/^FIREBASE_TEST_ID_TOKEN=.*$/m,()=>line):local+'\n'+line+'\n';
  fs.writeFileSync('.env',local,{mode:0o600});
  process.env.FIREBASE_TEST_ID_TOKEN=token;
  fs.mkdirSync('artifacts',{recursive:true});
  fs.writeFileSync('artifacts/firebase-signin-verification.json',JSON.stringify({checkedAt:new Date().toISOString(),projectId:process.env.FIREBASE_PROJECT_ID,emailPasswordSignIn:true,idTokenVerified:true,revocationChecked:true,tokenExpiresAt:new Date(decoded.exp*1000).toISOString(),passwordSaved:false,refreshTokenSaved:false},null,2)+'\n');
  console.log('PASS: test-user sign-in and Firebase Admin ID-token verification, including revocation check.');
  console.log('Short-lived ID token saved privately in .env; credentials were not printed.');
  console.log('Run npm run infra:verify -- --only=firebase, then tell Codex to check the results.');
}catch(error){
  const code=/^(auth\/[a-z0-9-]+|INTERACTIVE_TERMINAL_REQUIRED|CANCELLED|MISSING_FIREBASE_CONFIGURATION|EMPTY_TEST_CREDENTIALS|TOKEN_IDENTITY_MISMATCH)$/.test(error.code||'')?error.code:'SIGNIN_VERIFICATION_FAILED';
  console.log(`Test did not complete: ${code}. No credentials were printed.`);
  if(code==='INTERACTIVE_TERMINAL_REQUIRED')console.log('Run this command directly in your interactive terminal.');
  process.exitCode=1;
}finally{
  if(auth)await signOut(auth).catch(()=>{});
  if(app)await deleteApp(app).catch(()=>{});
}
