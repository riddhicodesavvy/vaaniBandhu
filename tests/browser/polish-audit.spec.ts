import fs from 'node:fs';
import {test} from '@playwright/test';

const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;
fs.mkdirSync('artifacts/polish',{recursive:true});

const badText=/\b(fictional|hackathon|prototype|synthetic|dummy|placeholder|seeded|sandbox)\b|\bdemo\b|self_reported|on_break|clocked_in|submitted_for_verification|supervisor_verified|IDEMPOTENCY_|PROVIDER_/gi;

test('Audit all accounts, accessible screens, and responsive viewports',async({browser})=>{
 const findings:string[]=[];
 const reportPage=async(page:any,label:string)=>{
  await page.waitForTimeout(400);
  const info=await page.evaluate(()=>{
   const overflow=document.documentElement.scrollWidth>window.innerWidth+2;
   return {overflow,scrollW:document.documentElement.scrollWidth,innerW:window.innerWidth,text:document.body.innerText};
  });
  if(info.overflow)findings.push(`OVERFLOW ${label}: scrollW=${info.scrollW} innerW=${info.innerW}`);
  const matches=info.text.match(badText);
  if(matches)findings.push(`COPY ${label}: ${[...new Set(matches)].join(', ')}`);
 };

 // Login screen
 {
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await ctx.newPage();
  await page.goto('http://127.0.0.1:5173/#home');
  await page.getByRole('button',{name:'Sign in',exact:true}).waitFor({timeout:20000});
  await reportPage(page,'login-desktop');
  await page.screenshot({path:'artifacts/polish/00-login-1440.png',fullPage:true});
  await ctx.close();
 }

 const routeSets:Record<string,string[]>={
  contractor:['home','tasks','workers','procurement','wages','workforce','questions','operations','safety','account'],
  'rahul-painter':['home','tasks','wages','workforce','questions','operations','safety','account'],
  'rahul-electrician':['home','tasks','workforce'],
  bijoy:['home','tasks','wages','workforce','questions','safety','account'],
  kavya:['home','tasks','wages','workforce','questions','safety','account'],
  lotus:['home','handovers','safety','account'],
  riverside:['home','handovers'],
  eastgate:['home','handovers']
 };

 for(const a of accounts){
  const routes=routeSets[a.key]||['home'];
  const ctx=await browser.newContext({viewport:{width:1440,height:900}});
  const page=await ctx.newPage();
  await page.goto('http://127.0.0.1:5173/#home');
  await page.getByLabel('Email',{exact:true}).fill(a.email);
  await page.getByLabel('Password',{exact:true}).fill(a.password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.locator('.voice-workspace h1').waitFor({timeout:60000});

  for(const route of routes){
   await page.goto('http://127.0.0.1:5173/#'+route);
   await page.waitForTimeout(900);
   await reportPage(page,`${a.key}#${route}@1440`);
   if(['home','workforce','wages','tasks','handovers','procurement','account'].includes(route)&&['contractor','rahul-painter','bijoy','kavya','lotus'].includes(a.key)){
    await page.screenshot({path:`artifacts/polish/${a.key}-${route}-1440.png`,fullPage:true});
   }
  }

  // Laptop 1366x768 & Mobile 390x844 check for contractor, rahul-painter, rahul-electrician, bijoy, kavya, lotus
  if(['contractor','rahul-painter','rahul-electrician','bijoy','kavya','lotus'].includes(a.key)){
   for(const [vw,vh] of [[1366,768],[390,844]] as const){
    await page.setViewportSize({width:vw,height:vh});
    for(const route of routes){
     await page.goto('http://127.0.0.1:5173/#'+route);
     await page.waitForTimeout(450);
     await reportPage(page,`${a.key}#${route}@${vw}`);
     if(vw===390&&['home','workforce','wages','handovers'].includes(route)){
      await page.screenshot({path:`artifacts/polish/${a.key}-${route}-390.png`,fullPage:true});
     }
    }
   }
  }
  // All 3 construction sites + All authorized sites view for contractor
  if(a.key==='contractor'){
   await page.setViewportSize({width:1440,height:900});
   await page.goto('http://127.0.0.1:5173/#home');
   await page.locator('details.scope-picker summary').click();
   for(const siteLabel of ['All authorized sites','Sunrise Courtyard Residential Project','Sunrise Business Park','Sunrise Green Villas']){
    await page.locator('details.scope-picker select').selectOption({label:siteLabel});
    await page.waitForTimeout(600);
    await reportPage(page,`contractor-site:${siteLabel}@1440`);
   }
  }
  await ctx.close();
 }

 console.log('POLISH_AUDIT_FINDINGS_COUNT:',findings.length);
 for(const f of findings)console.log(f);
});
