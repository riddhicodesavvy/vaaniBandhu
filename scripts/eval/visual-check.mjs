import fs from 'node:fs';
import {chromium} from 'playwright';
const root='artifacts/recovery-20261210/visual-final-2';fs.mkdirSync(root,{recursive:true});
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
const viewports=[[1440,900],[1366,768],[390,844],[360,800],[320,800]];
const report={createdAt:new Date().toISOString(),checks:[],errors:[]};
const browser=await chromium.launch();
try{for(const account of accounts){
 const ctx=await browser.newContext();const page=await ctx.newPage();const errors=[],pending=new Set();page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().includes('/api/')&&!r.url().includes('/api/live/workspace'))pending.add(r);});for(const event of ['requestfinished','requestfailed'])page.on(event,r=>pending.delete(r));const settle=async()=>{const deadline=Date.now()+45000;let emptyAt=0;while(Date.now()<deadline){if(!pending.size){emptyAt ||= Date.now();if(Date.now()-emptyAt>600)return;}else emptyAt=0;await new Promise(r=>setTimeout(r,150));}throw Error('Business API requests did not settle within 45s');};
 let loginError=null;
 try{await page.goto('http://127.0.0.1:5173',{waitUntil:'domcontentloaded'});await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.voice-workspace h1').waitFor({timeout:30000});}
 catch(e){loginError=String(e.message).split('\n')[0];}
 const routes=account.role==='contractor'?['home','tasks','workers','wages','workforce','procurement','questions','account','history']:account.role==='worker'?['home','tasks','wages','workforce','questions','account','history']:['home','handovers','safety','account','history'];
 for(const [width,height]of viewports)for(const route of routes){
  await page.setViewportSize({width,height});const started=Date.now();
  let error=loginError;
  if(!error){try{await page.evaluate(h=>location.hash=h,'#'+route);await settle();if(route==='wages')await page.locator('[data-wage-summary]').waitFor({timeout:15000});if(route==='history'){const select=page.locator('section.account-card select');if(await select.count()){const value=await select.locator('option').evaluateAll(options=>options.find(o=>o.value)?.value);if(value){await select.selectOption(value);await settle();}}}await page.waitForFunction(()=>!/(Loading your workspace|Loading…|Loading\.\.\.)/.test(document.body.innerText),{timeout:15000});await page.waitForTimeout(1200);}catch(e){error=String(e.message).split('\n')[0];}}
  const metrics=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+2,scrollWidth:document.documentElement.scrollWidth,innerWidth,text:document.body.innerText.slice(0,700),uiAlerts:[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent),loaded:!document.querySelector('input[type=password]')&&!/Loading your workspace/.test(document.body.innerText)}));
  const file=root+'/'+account.key+'-'+width+'x'+height+'-'+route+'.png';
  const sensitive=await page.evaluate(()=>/gsk_[A-Za-z0-9]{20,}|sk-bl-|\/link\s+[a-f0-9]{32}/i.test(document.body.innerText));if(sensitive)error='Sensitive linking material excluded from captures';else await page.screenshot({path:file,fullPage:false});
  report.checks.push({account:account.key,role:account.role,viewport:width+'x'+height,route,...metrics,error,errors:[...errors],screenshot:file,latencyMs:Date.now()-started,verdict:error||!metrics.loaded?'BLOCKED':metrics.overflow||errors.length||metrics.uiAlerts.length?'FAIL':'PASS'});
  fs.writeFileSync(root+'/report.json',JSON.stringify(report,null,2));
 }
 console.log(account.key+' '+(loginError?'BLOCKED login':'captured'));await ctx.close();
}}finally{await browser.close();}
console.log(JSON.stringify({checks:report.checks.length,passed:report.checks.filter(c=>c.verdict==='PASS').length,failed:report.checks.filter(c=>c.verdict==='FAIL').length,blocked:report.checks.filter(c=>c.verdict==='BLOCKED').length}));
