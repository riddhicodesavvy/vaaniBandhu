import fs from 'node:fs';import {chromium} from 'playwright';
const root=process.argv.find(a=>a.startsWith('--output='))?.slice(9)||'artifacts/recovery-20261210/visual-handover';fs.mkdirSync(root,{recursive:true});
const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts,viewports=[[1440,900],[1366,768],[390,844],[360,800],[320,800]],report={at:new Date().toISOString(),method:'Load each real route once, await business data, then resize the same loaded content; no data or provider mocks',checks:[]};
const browser=await chromium.launch();
try{for(const account of accounts){
 const ctx=await browser.newContext({viewport:{width:1440,height:900}}),page=await ctx.newPage(),pending=new Set(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('request',r=>{if(r.url().includes('/api/')&&!r.url().includes('/api/live/workspace'))pending.add(r);});for(const e of ['requestfinished','requestfailed'])page.on(e,r=>pending.delete(r));
 const settle=async()=>{const end=Date.now()+45000;let emptyAt=0;while(Date.now()<end){if(!pending.size){emptyAt ||= Date.now();if(Date.now()-emptyAt>600)return;}else emptyAt=0;await new Promise(r=>setTimeout(r,150));}throw Error('Required business requests did not settle');};
 let loginError=null;try{await page.goto('http://127.0.0.1:5173',{waitUntil:'domcontentloaded'});await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.locator('.voice-workspace h1').waitFor({timeout:60000});await settle();}catch(e){loginError=e.message.split('\n')[0];}
 const routes=account.role==='contractor'?['home','tasks','workers','wages','workforce','procurement','questions','account','history']:account.role==='worker'?['home','tasks','wages','workforce','questions','account','history']:['home','handovers','safety','account','history'];
 for(const route of routes){
 let error=loginError;const started=Date.now();let transcriptOpened=false;
 if(!error)try{await page.evaluate(h=>location.hash=h,'#'+route);await settle();if(route==='wages')await page.locator('[data-wage-summary]').waitFor({timeout:15000});
 if(route==='history'){const sel=page.locator('section.account-card select');if(await sel.count()){const val=await sel.locator('option').evaluateAll(opts=>opts.find(o=>o.value)?.value);if(val){await sel.selectOption(val);await settle();transcriptOpened=true;}}}
 }catch(e){error=e.message.split('\n')[0];}
 const loadMs=Date.now()-started;
 for(const [width,height]of viewports){await page.setViewportSize({width,height});await page.waitForTimeout(250);
 const metrics=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth>innerWidth+2,scrollWidth:document.documentElement.scrollWidth,innerWidth,text:document.body.innerText.slice(0,1200),uiAlerts:[...document.querySelectorAll('[role=alert]')].map(e=>e.textContent),loaded:!document.querySelector('input[type=password]')&&!/Loading your workspace/.test(document.body.innerText),orbCount:document.querySelectorAll('.voice-orb').length}));
 const sensitive=await page.evaluate(()=>/gsk_[A-Za-z0-9]{20,}|sk-bl-|\/link\s+[a-f0-9]{32}/i.test(document.body.innerText));const path=root+'/'+account.key+'-'+width+'x'+height+'-'+route+'.png';if(!sensitive)await page.screenshot({path,fullPage:false});else error='Sensitive material excluded';
 let fullPageScreenshot;if(!sensitive&&[1440,390].includes(width)&&['account','wages','history','workforce','procurement'].includes(route)){fullPageScreenshot=path.replace('.png','-full.png');await page.screenshot({path:fullPageScreenshot,fullPage:true});}
 const verdict=error||!metrics.loaded?'BLOCKED':metrics.overflow||metrics.uiAlerts.length||errors.length||route==='home'&&metrics.orbCount!==1?'FAIL':'PASS';
 report.checks.push({account:account.key,role:account.role,viewport:width+'x'+height,route,...metrics,error,pageErrors:[...errors],screenshot:sensitive?null:path,fullPageScreenshot,transcriptOpened,loadMs,verdict});fs.writeFileSync(root+'/report.json',JSON.stringify(report,null,2));
 }
 }
 console.log(account.key+' complete');await ctx.close();
}}finally{await browser.close();}
console.log(JSON.stringify({checks:report.checks.length,passed:report.checks.filter(c=>c.verdict==='PASS').length,failed:report.checks.filter(c=>c.verdict==='FAIL').length,blocked:report.checks.filter(c=>c.verdict==='BLOCKED').length}));
