import fs from 'node:fs';
import path from 'node:path';
import {randomUUID,randomBytes} from 'node:crypto';
import {chromium} from '@playwright/test';
import {passwordRecoveryCopy} from '../../web/src/features/authentication/password-recovery-copy.ts';
import {copy} from '../../web/src/i18n-v2.ts';
const tag=process.argv[2];if(!tag||!/^[a-z0-9-]+$/.test(tag))throw Error('Owned browser batch required');
const root=path.resolve('artifacts/production-release-20261213'),batch=path.join(root,'batches',tag);
const target=JSON.parse(fs.readFileSync(path.join(batch,'browser-process.json'))).url;
if(target!=='http://127.0.0.1:5185')throw Error('Local fixture only');
const config=await fetch(target+'/api/config').then(response=>response.json());
if(config.firebase?.projectId!=='demo-vaanibandhu-release'||config.authEmulatorUrl!=='http://127.0.0.1:9099')throw Error('Official isolated authentication emulator required');
const emulator='http://127.0.0.1:9099',project='demo-vaanibandhu-release';
const request=(method,body)=>fetch(emulator+'/identitytoolkit.googleapis.com/v1/accounts:'+method+'?key=OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
const output=path.join(root,'password-recovery-'+tag+'-'+Date.now());fs.mkdirSync(output);
const results=[],browser=await chromium.launch({headless:true});
const sizes=[[320,800],[360,800],[390,844],[768,1024],[1366,768],[1440,900],[1920,1080]];
try{
 for(const locale of ['en','hi','bn','ta']){
  const email='recovery-'+randomUUID()+'@example.test',original=randomBytes(24).toString('base64url'),replacement=randomBytes(24).toString('base64url');
  const row={locale,scope:'Actual browser SDK plus official local emulator; disposable identity; no real email delivery',passed:false};
  const context=await browser.newContext({viewport:{width:320,height:800}}),page=await context.newPage();
  try{
   await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   if(!(await request('signUp',{email,password:original,returnSecureToken:true})).ok)throw Error('Disposable local account setup failed');
   const open=async()=>{await page.goto(target);await page.getByLabel('Language',{exact:true}).selectOption(locale);await page.getByRole('button',{name:passwordRecoveryCopy[locale].open,exact:true}).click();await page.getByRole('heading',{name:passwordRecoveryCopy[locale].title,exact:true}).waitFor();};
   const capture=async stage=>{
    row.captures??=[];
    for(const [width,height]of sizes){
     await page.setViewportSize({width,height});await page.evaluate(()=>document.fonts.ready);
     const screenshot=locale+'-'+stage+'-'+width+'x'+height+'.png';
     const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
     await page.screenshot({path:path.join(output,screenshot),fullPage:true});row.captures.push({stage,width,height,screenshot,overflow});
    }
    await page.setViewportSize({width:320,height:800});
   };
   await open();await page.keyboard.press('Tab');row.keyboardReachesEmail=await page.getByLabel(copy(locale).email,{exact:true}).evaluate(element=>element===document.activeElement);
   await capture('form');await page.getByLabel(copy(locale).email,{exact:true}).fill(email);await page.getByRole('button',{name:passwordRecoveryCopy[locale].send,exact:true}).click();
   await page.getByRole('status').filter({hasText:passwordRecoveryCopy[locale].sent}).waitFor({timeout:10000});
   row.knownMessage=await page.locator('main').getByRole('status').innerText();row.screenshot=locale+'-requested.png';await page.screenshot({path:path.join(output,row.screenshot),fullPage:true});
   await capture('requested');
   const codes=await fetch(emulator+'/emulator/v1/projects/'+project+'/oobCodes').then(response=>response.json());
   const code=codes.oobCodes.find(item=>item.email===email&&item.requestType==='PASSWORD_RESET')?.oobCode;
   if(!code)throw Error('No password-reset request reached the emulator');
   if(!(await request('resetPassword',{oobCode:code,newPassword:replacement})).ok)throw Error('Emulated reset could not be completed');
   row.oldPasswordRejected=!(await request('signInWithPassword',{email,password:original,returnSecureToken:true})).ok;
   row.newPasswordAccepted=(await request('signInWithPassword',{email,password:replacement,returnSecureToken:true})).ok;
   row.resetCodeReplayRejected=!(await request('resetPassword',{oobCode:code,newPassword:original})).ok;
   await open();await page.getByLabel(copy(locale).email,{exact:true}).fill('missing-'+randomUUID()+'@example.test');await page.getByRole('button',{name:passwordRecoveryCopy[locale].send,exact:true}).click();
   await page.getByRole('status').filter({hasText:passwordRecoveryCopy[locale].sent}).waitFor({timeout:10000});
   row.sameUnknownAccountMessage=(await page.locator('main').getByRole('status').innerText())===row.knownMessage;
   row.horizontalOverflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
   if(!row.oldPasswordRejected||!row.newPasswordAccepted||!row.resetCodeReplayRejected||!row.sameUnknownAccountMessage||row.horizontalOverflow||!row.keyboardReachesEmail||row.captures.some(capture=>capture.overflow))throw Error('Password recovery security, keyboard or layout requirement failed');
   row.passed=true;
  }catch(error){row.error=error.message;await page.screenshot({path:path.join(output,locale+'-failure.png'),fullPage:true}).catch(()=>{});}
  finally{results.push(row);await context.close();}
 }
}finally{await browser.close();fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({at:new Date().toISOString(),results},null,2));}
const failed=results.filter(row=>!row.passed).length;console.log(JSON.stringify({locales:results.length,failed,output}));if(failed)process.exitCode=1;
