import fs from 'node:fs';
import path from 'node:path';
import {chromium} from '@playwright/test';
import {copy} from '../../web/src/i18n-v2.ts';
const tag=process.argv[2];if(!tag||!/^[a-z0-9-]+$/.test(tag))throw Error('Owned fixture batch required');
const root=path.resolve('artifacts/production-release-20261213'),batch=path.join(root,'batches',tag);
const target=JSON.parse(fs.readFileSync(path.join(batch,'browser-process.json'))).url;
if(target!=='http://127.0.0.1:5185')throw Error('Loopback fixture only');
const accounts=JSON.parse(fs.readFileSync(path.join(batch,'workspace/.secrets/browser-accounts.json'))).accounts;
const account=accounts.find(row=>row.key==='contractor'),c=copy('en');
const output=path.join(root,'browser-recovery-'+tag+'-'+Date.now());fs.mkdirSync(output);
const results=[],browser=await chromium.launch({headless:true});
try{
 for(const [code,status]of [['SCOPE_FORBIDDEN',403],['INVALID_TOKEN',401],['DATABASE_UNAVAILABLE',503]]){
  const context=await browser.newContext({viewport:{width:320,height:800}}),page=await context.newPage();let failing=true;
  const result={code,status,faultInjection:'Playwright transport response; actual local authentication and UI. Actual authorization is tested separately.',passed:false};
  try{
   await page.route('**/api/workspace?**',route=>failing?route.fulfill({status,contentType:'application/json',body:JSON.stringify({code,message:'Injected workspace failure'})}):route.continue());
   await page.goto(target);await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();
   await page.locator('.app-shell').waitFor({state:'visible',timeout:10000});
   await page.locator('main').getByRole('button',{name:c.signOut,exact:true}).waitFor({state:'visible',timeout:10000});
   if(await page.getByRole('alert').count()!==1)throw Error('Workspace failure should have one explanation');
   if(await page.locator('main .boot').count())throw Error('Workspace failure still displays a loading placeholder');
   if(!await page.locator('main').getByRole('button',{name:c.signOut,exact:true}).isVisible())throw Error('No sign-out recovery control');
   if(await page.locator('main').innerText().then(text=>text.includes(code)))throw Error('Raw internal error code rendered');
   result.failureText=await page.locator('main').innerText();result.failureScreenshot=code+'-failure.png';await page.screenshot({path:path.join(output,result.failureScreenshot),fullPage:true});
   failing=false;
   if(status===503)await page.locator('main').getByRole('button',{name:c.retry,exact:true}).click();
   else{
    if(await page.locator('main').getByRole('button',{name:c.retry,exact:true}).count())throw Error('Access/session failure should prioritize a fresh sign-in');
    await page.locator('main').getByRole('button',{name:c.signOut,exact:true}).click();
    await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();
   }
   await page.locator('.voice-workspace h1').waitFor({state:'visible',timeout:10000});
   result.recoveredScreenshot=code+'-recovered.png';await page.screenshot({path:path.join(output,result.recoveredScreenshot),fullPage:true});
   if(await page.getByRole('alert').count())throw Error('Successful workspace retry retains an obsolete error alert');
   result.passed=true;
  }catch(error){result.error=error.message;await page.screenshot({path:path.join(output,code+'-unexpected.png'),fullPage:true}).catch(()=>{});}
  finally{results.push(result);await context.close();}
 }
 for(const feature of ['Authentication','VoiceWorkspace','WorkforceScreen']){
  const context=await browser.newContext({viewport:{width:320,height:800},serviceWorkers:'block'}),page=await context.newPage();let failing=true,intercepted=0;const writes=[];
  const result={feature,faultInjection:'Local compiled feature chunk returns HTTP503; actual UI/auth emulator,not upstream provider outage',passed:false};
  page.on('request',request=>{const url=new URL(request.url());if(url.pathname.startsWith('/api/')&&!['GET','HEAD'].includes(request.method()))writes.push({path:url.pathname,method:request.method()});});
  try{
   await context.route('**/*',route=>{const url=new URL(route.request().url());if(url.hostname!=='127.0.0.1')return route.abort();if(failing&&url.pathname.startsWith('/assets/'+feature+'-')&&url.pathname.endsWith('.js')){intercepted++;return route.fulfill({status:503,contentType:'text/javascript',body:'/* injected unavailable chunk */'});}return route.continue();});
   await page.goto(target);
   if(feature!=='Authentication'){
    await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();
    if(feature==='WorkforceScreen'){await page.locator('.voice-workspace h1').waitFor();await page.goto(target+'/#workforce');}
   }
   const alert=page.getByRole('alert');await alert.getByRole('button',{name:c.retry,exact:true}).waitFor();if(!intercepted)throw Error('Expected compiled feature request was not intercepted');
   result.failureText=await alert.innerText();if(/assets\/|https?:|Error:|stack|TypeError/.test(result.failureText))throw Error('Internal loading error leaked into customer copy');
   result.failureScreenshot=feature+'-chunk-failure.png';await page.screenshot({path:path.join(output,result.failureScreenshot),fullPage:true});
   failing=false;await alert.getByRole('button',{name:c.retry,exact:true}).click();
   if(feature==='Authentication')await page.getByLabel('Email',{exact:true}).waitFor();
   else if(feature==='VoiceWorkspace')await page.locator('.voice-workspace h1').waitFor();
   else await page.locator('main[data-screen="workforce"] .record-card').first().waitFor();
   if(await page.getByRole('alert').count())throw Error('Recovered feature retains an obsolete failure');if(writes.length)throw Error('Chunk recovery attempted an API mutation');
   result.intercepted=intercepted;result.apiWrites=writes.length;result.recoveredScreenshot=feature+'-chunk-recovered.png';await page.screenshot({path:path.join(output,result.recoveredScreenshot),fullPage:true});result.passed=true;
  }catch(error){result.error=error.message;await page.screenshot({path:path.join(output,feature+'-chunk-unexpected.png'),fullPage:true}).catch(()=>{});}
  finally{results.push(result);await context.close();}
 }
}finally{await browser.close();fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({at:new Date().toISOString(),target,results},null,2));}
const failed=results.filter(row=>!row.passed).length;console.log(JSON.stringify({checks:results.length,failed,output}));if(failed)process.exitCode=1;
