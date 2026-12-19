import fs from 'node:fs';
import path from 'node:path';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {chromium} from '@playwright/test';
import pg from 'pg';
import {copy} from '../../web/src/i18n-v2.ts';
import {onboardingCopy,onboardingGuidance} from '../../web/src/features/authentication/onboarding-copy.ts';
import {siteSetupCopy} from '../../web/src/features/workspace/CreateSite.tsx';
import {customerFirstTask} from './customer-first-task-journey.mjs';
import {customerIncidentJourney} from './customer-incident-journey.mjs';
const tag=process.argv[2];if(!tag||!/^[a-z0-9-]+$/.test(tag))throw Error('Owned browser batch required');
const root=path.resolve('artifacts/production-release-20261213'),batch=path.join(root,'batches',tag);
const target=JSON.parse(fs.readFileSync(path.join(batch,'browser-process.json'))).url;
if(target!=='http://127.0.0.1:5185')throw Error('Loopback fixture required');
const config=await fetch(target+'/api/config').then(response=>response.json());
if(config.firebase?.projectId!=='demo-vaanibandhu-release'||config.authEmulatorUrl!=='http://127.0.0.1:9099'||!config.customerOnboardingEnabled)throw Error('Enabled isolated onboarding fixture required');
const profile=JSON.parse(fs.readFileSync(path.join(root,'database-profile.json'))),url=new URL(profile.DATABASE_URL);
if(url.hostname!=='127.0.0.1'||url.port!=='65434'||url.pathname!=='/vb_release_20261213')throw Error('Owned database required');
const db=new pg.Client({connectionString:profile.DATABASE_URL,ssl:{rejectUnauthorized:true,ca:fs.readFileSync(profile.SUPABASE_SSL_ROOT_CERT,'utf8')}});await db.connect();
const output=path.join(root,'customer-onboarding-'+tag+'-'+Date.now());fs.mkdirSync(output);
const sizes=[[320,800],[360,800],[390,844],[768,1024],[1366,768],[1440,900],[1920,1080]],results=[];
const sourceHashes=Object.fromEntries(['scripts/release/check-customer-onboarding.mjs','scripts/release/customer-incident-journey.mjs','web/src/services/incident-copy.ts'].map(file=>[file,createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
const browser=await chromium.launch({headless:true});
try{
 const requestedLocale=process.argv.find(value=>value.startsWith('--locale='))?.slice('--locale='.length);
 if(requestedLocale&&!['en','hi','bn','ta'].includes(requestedLocale))throw Error('Unsupported verification locale');
 for(const locale of requestedLocale?[requestedLocale]:['en','hi','bn','ta']){
  const context=await browser.newContext({viewport:{width:320,height:800},reducedMotion:'reduce'}),page=await context.newPage();
  const row={locale,scope:'Actual UI, official auth emulator and restricted PostgreSQL; synthetic new customer; verification email action emulated, not managed delivery',passed:false,captures:[],pageErrors:[]};
  const t=onboardingCopy[locale],c=copy(locale),email='new-customer-'+randomUUID()+'@example.test',password=randomBytes(24).toString('base64url');
  page.on('pageerror',error=>row.pageErrors.push(error.message));
  const capture=async stage=>{
   for(const [width,height]of sizes){await page.setViewportSize({width,height});await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));const file=locale+'-'+stage+'-'+width+'x'+height+'.png';const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);await page.screenshot({path:path.join(output,file),fullPage:true});row.captures.push({stage,width,height,file,overflow});}
   await page.setViewportSize({width:320,height:800});
  };
  try{
   await context.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
   await page.goto(target);await page.getByLabel('Language',{exact:true}).selectOption(locale);await page.getByRole('button',{name:t.signup,exact:true}).click();
   await page.getByRole('heading',{name:t.signup,exact:true}).waitFor();await capture('signup');
   await page.getByLabel(c.email,{exact:true}).fill(email);await page.getByLabel(c.password,{exact:true}).fill(password);await page.getByLabel(t.confirm,{exact:true}).fill(password);await page.getByRole('button',{name:t.signup,exact:true}).click();
   await page.getByRole('heading',{name:t.verify,exact:true}).waitFor({timeout:15000});await capture('verify');
   await page.getByRole('button',{name:t.send,exact:true}).click();await page.getByText(t.sent,{exact:true}).waitFor();
   const codes=await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-vaanibandhu-release/oobCodes').then(response=>response.json());
   const code=codes.oobCodes.find(value=>value.email===email&&value.requestType==='VERIFY_EMAIL')?.oobCode;if(!code)throw Error('No verification request reached the emulator');
   const verification=await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:update?key=OFFLINE-SYNTHETIC-NOT-A-CREDENTIAL',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({oobCode:code})});if(!verification.ok)throw Error('Emulator email verification failed');
   await page.getByRole('button',{name:t.verified,exact:true}).click();await page.getByRole('heading',{name:t.workspace,exact:true}).waitFor();await page.locator('input[name="organizationName"]').waitFor();await capture('workspace-form');
   const checkbox=await page.getByRole('checkbox').boundingBox();if(!checkbox||checkbox.width>26||checkbox.height>26||checkbox.width<18||checkbox.height<18)throw Error('Consent checkbox is not presented as a recognizable control');
   const values=['New contractor '+locale,'New company '+locale+' '+randomUUID().slice(0,6),'Customer first site '+locale,'Site address supplied by customer','Madurai','Tamil Nadu','India','Asia/Kolkata'];
   for(let index=0;index<values.length;index++)await page.getByLabel(t.labels[index],{exact:true}).fill(values[index]);await page.getByLabel(t.ack,{exact:true}).check();
   const createdResponse=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/onboarding/workspace'&&response.request().method()==='POST');
   await page.getByRole('button',{name:t.create,exact:true}).click();const response=await createdResponse;row.bootstrapStatus=response.status();const created=await response.json();if(response.status()!==201)throw Error('Workspace creation did not succeed: '+(created.code||response.status()));
   await page.locator('.voice-workspace h1').waitFor({timeout:15000});await capture('empty-workspace');
   row.renderedHome=await page.locator('main').innerText();row.organizationId=created.organizationId;
   if(!row.renderedHome.includes(onboardingGuidance[locale].inactive)||await page.locator('.central-orb').count()!==0)throw Error('Inactive customer AI is presented as available');
   const facts=(await db.query("SELECT u.locale,u.status,(SELECT count(*) FROM vb.worker_profiles WHERE organization_id=$1)::int workers,(SELECT count(*) FROM vb.tasks WHERE organization_id=$1)::int tasks,(SELECT count(*) FROM vb.wages WHERE organization_id=$1)::int wages,(SELECT count(*) FROM vb.facilities WHERE organization_id=$1)::int facilities,cw.provider_access_enabled,cw.notice_version,s.name site_name,s.city,s.timezone FROM vb.customer_workspaces cw JOIN vb.users u ON u.id=cw.owner_user_id JOIN vb.sites s ON s.id=cw.first_site_id WHERE cw.organization_id=$1",[created.organizationId])).rows[0];
   row.database=facts;
   if(facts?.locale!==locale||facts.status!=='active'||facts.workers!==0||facts.tasks!==0||facts.wages!==0||facts.facilities!==0||facts.provider_access_enabled||facts.site_name!==values[2]||facts.city!=='Madurai'||facts.timezone!=='Asia/Kolkata')throw Error('Authoritative first workspace facts differ');
   if(!row.renderedHome.includes(values[0]))throw Error('Home does not identify the newly registered contractor');
   await page.reload();await page.locator('.voice-workspace h1').waitFor({timeout:15000});row.survivesRefresh=(await page.locator('main').innerText()).includes(values[0]);
   if(process.argv.includes('--with-sites')){
    const siteCopy=siteSetupCopy[locale];
    await page.locator('.scope-picker > summary').click();await page.getByRole('button',{name:siteCopy.add,exact:true}).click();await page.locator('.create-site-form').waitFor();await capture('add-site-form');
    const siteInput={name:'Second customer site '+locale+' '+randomUUID().slice(0,6),address:'Second address supplied by customer',city:'Kanyakumari',state:'Tamil Nadu',country:'India',timezone:'Asia/Kolkata'};
    for(const [field,value] of Object.entries(siteInput))await page.locator('.create-site-form').getByLabel(siteCopy[field],{exact:true}).fill(value);
    const responsePromise=page.waitForResponse(response=>new URL(response.url()).pathname==='/api/sites'&&response.request().method()==='POST');
    await page.getByRole('button',{name:siteCopy.save,exact:true}).click();const response=await responsePromise;row.siteCreationStatus=response.status();const site=await response.json();if(response.status()!==201)throw Error('Additional site creation failed: '+(site.code||response.status()));
    await page.waitForFunction(name=>document.querySelector('.scope-picker .scope-name')?.textContent===name,siteInput.name);await page.locator('.voice-workspace h1').waitFor();await capture('second-site-home');
    row.secondSite=(await db.query("SELECT s.name,s.city,s.timezone,(SELECT count(*)::int FROM vb.worker_profiles WHERE site_id=s.id) workers,(SELECT count(*)::int FROM vb.tasks WHERE site_id=s.id) tasks,(SELECT count(*)::int FROM vb.worker_wage_agreements WHERE site_id=s.id) agreements,(SELECT count(*)::int FROM vb.site_memberships WHERE site_id=s.id) memberships,(SELECT count(*)::int FROM vb.audit_logs WHERE record_id=s.id AND action='site.created') audits FROM vb.sites s WHERE s.organization_id=$1 AND s.id=$2",[created.organizationId,site.id])).rows[0];
    if(row.secondSite?.name!==siteInput.name||row.secondSite.city!==siteInput.city||row.secondSite.timezone!==siteInput.timezone||row.secondSite.workers!==0||row.secondSite.tasks!==0||row.secondSite.agreements!==0||row.secondSite.memberships!==1||row.secondSite.audits!==1)throw Error('Additional site facts or initial isolation differ');
    await page.reload();await page.locator('.voice-workspace h1').waitFor();row.secondSiteSurvivesRefresh=(await page.locator('.scope-picker .scope-name').innerText())===siteInput.name;if(!row.secondSiteSurvivesRefresh)throw Error('New site selection did not survive refresh');
   }
   if(process.argv.includes('--with-first-task')){
    if(process.argv.includes('--with-sites'))throw Error('Use a distinct first-task fixture so its site scope remains explicit');
    row.lifecycle=await customerFirstTask({page,browser,db,target,locale,organizationId:created.organizationId,siteId:created.siteId,output,sizes});row.captures.push(...row.lifecycle.captures);
    if(!row.lifecycle.passed)throw Error(row.lifecycle.error||'Manual customer lifecycle failed');
   }
   if(process.argv.includes('--with-incidents')){
    row.incidents=await customerIncidentJourney({page,browser,db,target,locale,organizationId:created.organizationId,siteId:created.siteId,output,sizes});row.captures.push(...row.incidents.captures);
    if(!row.incidents.passed)throw Error(row.incidents.error||'Customer incident journey failed');
   }
   if(!row.survivesRefresh||row.pageErrors.length||row.captures.some(value=>value.overflow))throw Error('Onboarding refresh, runtime or layout requirement failed');
   row.passed=true;
  }catch(error){row.error=error.message;await page.screenshot({path:path.join(output,locale+'-failure.png'),fullPage:true}).catch(()=>{});}
  finally{results.push(row);await context.close();fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({at:new Date().toISOString(),sourceHashes,results},null,2));}
 }
}finally{await browser.close();await db.end();}
const failed=results.filter(row=>!row.passed).length;console.log(JSON.stringify({locales:results.length,failed,captures:results.reduce((sum,row)=>sum+row.captures.length,0),output}));if(failed)process.exitCode=1;
