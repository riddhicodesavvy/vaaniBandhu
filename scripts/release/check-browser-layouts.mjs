import fs from 'node:fs';
import path from 'node:path';
import {chromium} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {copy} from '../../web/src/i18n-v2.ts';
const tag=process.argv[2];if(!tag||!/^[a-z0-9-]+$/.test(tag))throw Error('Provide the browser fixture batch');
const root=path.resolve('artifacts/production-release-20261213'),batch=path.join(root,'batches',tag);
const state=JSON.parse(fs.readFileSync(path.join(batch,'browser-process.json')));if(state.url!=='http://127.0.0.1:5185')throw Error('Unexpected browser target');
const accounts=JSON.parse(fs.readFileSync(path.join(batch,'workspace/.secrets/browser-accounts.json'))).accounts;
const output=path.join(root,'browser-layouts-'+tag+'-'+new Date().toISOString().replace(/[^0-9]/g,''));fs.mkdirSync(output,{recursive:false});
const cases=[],consoleErrors=[],requests=[];
const sizes=[[320,800],[360,800],[390,844],[768,1024],[1366,768],[1440,900],[1920,1080]];
const roles=[{key:'contractor',routes:['tasks','workers','wages','workforce','procurement','account']},{key:'rahul-painter',routes:['tasks','wages','workforce','questions','account']},{key:'hospital',routes:['handovers','safety','account']}];
const browser=await chromium.launch({headless:true});
const save=()=>fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({at:new Date().toISOString(),target:state.url,fixtureBatch:tag,scope:'Preliminary actual rendered UI; synthetic records and Firebase emulator, not deployed/customer/human linguistic acceptance',cases,consoleErrors,requests},null,2));
try{
 for(const role of roles){
  const account=accounts.find(account=>account.key===role.key);if(!account)throw Error('Missing synthetic role');
  const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'}),page=await context.newPage();
  page.on('pageerror',error=>consoleErrors.push({role:role.key,message:error.message}));
  page.on('response',response=>{const url=new URL(response.url());if(response.status()>=400)requests.push({role:role.key,path:url.pathname,status:response.status()});});
  try{
   await page.goto(state.url,{waitUntil:'domcontentloaded'});
   await page.getByLabel('Email',{exact:true}).fill(account.email);await page.getByLabel('Password',{exact:true}).fill(account.password);await page.getByRole('button',{name:'Sign in',exact:true}).click();
   await page.locator('.app-shell').waitFor({state:'visible',timeout:15000});await page.locator('.app-content .boot').waitFor({state:'hidden',timeout:10000});
   for(const [width,height]of sizes){
    const routes=['home',...([320,1440].includes(width)?role.routes:[])];
    for(const route of routes){
     const start=performance.now();await page.setViewportSize({width,height});await page.goto(state.url+'/#'+route,{waitUntil:'domcontentloaded'});
     await page.locator('#main-content[data-screen="'+route+'"]').waitFor({state:'visible',timeout:10000});
     await page.locator('.app-content h1:visible').first().waitFor({state:'visible',timeout:10000});
     await page.waitForFunction(loading=>![...document.querySelectorAll('.app-content p')].some(p=>p.textContent?.trim()===loading),copy(account.locale).loading,{timeout:10000});
     await page.waitForFunction(()=>!document.querySelector('main [aria-busy="true"]'),{},{timeout:10000});
     await page.evaluate(()=>document.fonts.ready);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
     const file=role.key+'-'+route+'-'+width+'x'+height+'.png';
     const measurements=await page.evaluate(()=>({horizontalOverflow:document.documentElement.scrollWidth>window.innerWidth+1,bodyWidth:document.documentElement.scrollWidth,heading:[...document.querySelectorAll('h1,h2')].map(node=>node.textContent),text:document.querySelector('main')?.innerText?.slice(0,12000)||'',unlabelledButtons:[...document.querySelectorAll('button')].filter(button=>!button.textContent?.trim()&&!button.getAttribute('aria-label')&&!button.getAttribute('aria-labelledby')).length}));
     await page.screenshot({path:path.join(output,file),fullPage:true});
     const afterText=await page.locator('main').innerText();if(afterText.slice(0,12000)!==measurements.text)throw Error('Route content changed during capture; this screenshot is not settled evidence');
     let accessibility=[];if(route==='home')accessibility=(await new AxeBuilder({page}).analyze()).violations.map(v=>({id:v.id,impact:v.impact,description:v.description,nodes:v.nodes.map(n=>({target:n.target,failureSummary:n.failureSummary}))}));
     cases.push({role:role.key,route,width,height,screenshot:file,latencyMs:Math.round(performance.now()-start),...measurements,accessibility});save();
    }
   }
  }catch(error){await page.screenshot({path:path.join(output,role.key+'-failure.png'),fullPage:true}).catch(()=>{});cases.push({role:role.key,status:'failed',message:error.message});save();}
  finally{await context.close();}
 }
}finally{save();await browser.close();}
console.log(JSON.stringify({screens:cases.filter(c=>c.screenshot).length,failures:cases.filter(c=>c.status==='failed').length,overflow:cases.filter(c=>c.horizontalOverflow).length,accessibilityViolations:cases.reduce((n,c)=>n+(c.accessibility?.length||0),0),consoleErrors:consoleErrors.length,report:path.join(output,'results.json')}));
