import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import {spawnSync} from 'node:child_process';
import '../../tests/helpers/release-network-guard.mjs';
const require=createRequire(import.meta.url),root=path.resolve('artifacts/production-release-20261213/firebase-tar-'+Date.now());
fs.mkdirSync(root);const report={scope:'Actual FirebaseCLI archive helper and separate official Auth emulator;synthetic local account only;not production token certification',passed:false,providerCalls:0,existingEmulatorTouched:false};
let emulator,app,auth,uid;
try{
 const cli=require.resolve('firebase-tools/lib/bin/firebase.js'),firebaseRequire=createRequire(cli),tar=firebaseRequire('tar');
 const version=spawnSync(process.execPath,[cli,'--version'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:30000,env:{...process.env,CI:'true',NODE_OPTIONS:'--import='+new URL('../../tests/helpers/release-network-guard.mjs',import.meta.url).href}});fs.writeFileSync(path.join(root,'cli-version.log'),String(version.stdout||'')+String(version.stderr||''));
 if(version.status!==0||version.stdout.trim()!=='15.37.0')throw Error('Unexpected FirebaseCLI startup result');report.cliVersion=version.stdout.trim();
 const payload=path.join(root,'payload'),restored=path.join(root,'restored');fs.mkdirSync(path.join(payload,'nested'),{recursive:true});fs.mkdirSync(restored);
 const contents={'sample.txt':'Synthetic archive fixture only.','nested/native.txt':'தமிழ் বাংলা हिन्दी'};for(const [file,text]of Object.entries(contents))fs.writeFileSync(path.join(payload,file),text);
 const {createLocalBuildTarArchive}=firebaseRequire('../deploy/apphosting/util.js');
 const archive=await createLocalBuildTarArchive({backendId:'vb-tar8-'+randomBytes(8).toString('hex'),localBuild:true},payload,Object.keys(contents));
 if(!path.resolve(archive).startsWith(path.resolve(os.tmpdir())+path.sep))throw Error('Unexpected helper temporary file location');
 fs.copyFileSync(archive,path.join(root,'actual-firebase-helper.tar.gz'));await tar.extract({file:archive,cwd:restored});
 for(const [file,text]of Object.entries(contents))if(fs.readFileSync(path.join(restored,file),'utf8')!==text)throw Error('Firebase archive content differs');fs.unlinkSync(archive);report.archiveRoundTrip=true;
 const projectId='demo-vaanibandhu-tar8-verification';process.env.FIREBASE_AUTH_EMULATOR_HOST='127.0.0.1:9299';
 const {AuthEmulator,SingleProjectMode}=firebaseRequire('../emulator/auth/index.js');emulator=new AuthEmulator({projectId,host:'127.0.0.1',port:9299,singleProjectMode:SingleProjectMode.ERROR});await emulator.start();
 const ports=globalThis[Symbol.for('vaanibandhu.releaseNetworkGuard')].ownedPorts;
 for(let count=0;!ports.has(9299)&&count<100;count++)await new Promise(resolve=>setTimeout(resolve,20));
 if(!ports.has(9299))throw Error('Fresh owned Auth server did not start listening');
 const {initializeApp,deleteApp}=await import('firebase-admin/app'),{getAuth}=await import('firebase-admin/auth');
 app=initializeApp({projectId},'tar8-verification');auth=getAuth(app);
 const email=randomBytes(12).toString('hex')+'@example.invalid',password=randomBytes(24).toString('base64url');
 const user=await auth.createUser({email,password,emailVerified:true});uid=user.uid;
 const signIn=()=>fetch('http://127.0.0.1:9299/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,password,returnSecureToken:true})});
 const response=await signIn();if(!response.ok)throw Error('Fresh emulator sign-in failed');const body=await response.json();if(body.localId!==uid)throw Error('Fresh emulator identity mismatch');
 const decoded=await auth.verifyIdToken(body.idToken,true);if(decoded.uid!==uid||decoded.aud!==projectId)throw Error('Fresh emulator token scope mismatch');report.freshAuth={projectId,port:9299,create:true,signIn:true,checkedEmulatorToken:true};
 await auth.updateUser(uid,{disabled:true});const disabled=await signIn(),disabledBody=await disabled.json();if(disabled.ok||disabledBody.error?.message!=='USER_DISABLED')throw Error('Disabled emulator account can sign in');
 let denied=false;try{await auth.verifyIdToken(body.idToken,true);}catch(error){denied=error.code==='auth/user-disabled';}if(!denied)throw Error('Disabled emulator account token was accepted');report.freshAuth.disabledSignInDenied=true;report.freshAuth.existingTokenDenied=true;
 await auth.deleteUser(uid);uid=undefined;await deleteApp(app);app=undefined;report.passed=true;
}catch(error){report.error={name:error.name,code:error.code||null,message:error.message?.replace(/https?:\/\/\S+/g,'[endpoint]').slice(0,300)};process.exitCode=1;}
finally{
 if(uid&&auth)await auth.deleteUser(uid).catch(()=>{});
 if(app){const {deleteApp}=await import('firebase-admin/app');await deleteApp(app).catch(()=>{});}
 if(emulator)try{await emulator.stop();}catch(error){report.cleanupError={code:error.code||null,name:error.name};report.passed=false;process.exitCode=1;}
 fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({passed:report.passed,archiveRoundTrip:report.archiveRoundTrip||false,freshAuth:report.freshAuth||null,root}));
}
