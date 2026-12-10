import fs from 'node:fs';
import {chromium} from 'playwright';
const root='artifacts/recovery-20261210/visual';fs.mkdirSync(root,{recursive:true});
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
const viewports=[[1440,900],[1366,768],[390,844],[360,800],[320,800]];
const report={createdAt:new Date().toISOString(),checks:[],errors:[]};
const browser=await chromium.launch();
try{for(const account of accounts){
 const ctx=await browser.newContext();const page=await ctx.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 let loginError=null;
 try{await page.goto('http://127.0.0.1:5173',{waitUntil:'domcontentloaded'});await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.voice-workspace h1').waitFor({timeout:30000});}
 catch(e){loginError=String(e.message).split('\n')[0];}
 const routes=account.role==='contractor'?['home','wages','workforce','account','history']:account.role==='worker'?['home','wages','account','history']:['home','account','history'];
 for(const [width,height]of viewports)for(const route of routes){
  await page.setViewportSize({width,height});const started=Date.now();
  let error=loginError;
  if(!error){try{await page.evaluate(h=>location.hash=h,'#'+route);await page.waitForFunction(()=>!/(Loading your workspace|Loading…|Loading\.\.\.)/.test(document.body.innerText),{timeout:15000});await page.waitForTimeout(250);}catch(e){error=String(e.message).split('\n')[0];}}
  const metrics=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+2,scrollWidth:document.documentElement.scrollWidth,innerWidth,text:document.body.innerText.slice(0,700),loaded:!document.querySelector('input[type=password]')&&!/Loading your workspace/.test(document.body.innerText)}));
  const file=root+'/'+account.key+'-'+width+'x'+height+'-'+route+'.png';
  await page.screenshot({path:file,fullPage:false});
  report.checks.push({account:account.key,role:account.role,viewport:width+'x'+height,route,...metrics,error,errors:[...errors],screenshot:file,latencyMs:Date.now()-started,verdict:error||!metrics.loaded?'BLOCKED':metrics.overflow||errors.length?'FAIL':'PASS'});
  fs.writeFileSync(root+'/report.json',JSON.stringify(report,null,2));
 }
 console.log(account.key+' '+(loginError?'BLOCKED login':'captured'));await ctx.close();
}}finally{await browser.close();}
console.log(JSON.stringify({checks:report.checks.length,passed:report.checks.filter(c=>c.verdict==='PASS').length,failed:report.checks.filter(c=>c.verdict==='FAIL').length,blocked:report.checks.filter(c=>c.verdict==='BLOCKED').length}));
