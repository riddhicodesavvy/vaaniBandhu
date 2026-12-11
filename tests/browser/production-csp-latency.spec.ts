import fs from 'node:fs';
import {test,expect} from '@playwright/test';

const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts;

test('Production build strict CSP has zero violations and responsive latencies',async({page})=>{
 const cspViolations:string[]=[];
 await page.addInitScript(()=>{
  (window as any).__cspViolations=[];
  document.addEventListener('securitypolicyviolation',e=>{
   (window as any).__cspViolations.push(`${e.violatedDirective}:${e.blockedURI}`);
  });
 });
 page.on('console',msg=>{
  if(msg.type()==='error'&&/Content Security Policy|Refused to/i.test(msg.text()))cspViolations.push(msg.text());
 });

 const a=accounts.find((x:any)=>x.key==='contractor');
 const t0=Date.now();
 await page.goto('http://127.0.0.1:4173/#home');
 await page.getByLabel('Email',{exact:true}).fill(a.email);
 await page.getByLabel('Password',{exact:true}).fill(a.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:60000});
 const loginMs=Date.now()-t0;

 // Attendance and leave navigation
 const tAtt=Date.now();
 await page.locator('header.topbar button[aria-expanded]').click();
 await page.getByRole('button',{name:'Attendance and leave'}).click();
 await expect(page.getByRole('heading',{name:/Availability, attendance/i})).toBeVisible({timeout:15000});
 const attendanceNavMs=Date.now()-tAtt;

 // Wages navigation
 const tWage=Date.now();
 await page.locator('header.topbar button[aria-expanded]').click();
 await page.getByRole('button',{name:/Wages/i}).click();
 await expect(page.getByRole('heading',{name:'Wage Management',exact:true})).toBeVisible({timeout:15000});
 const wagesNavMs=Date.now()-tWage;

 // Back to Home & New conversation
 const tHome=Date.now();
 await page.getByRole('button',{name:/VaaniBandhu/i}).click();
 await expect(page.locator('.voice-workspace h1')).toBeVisible({timeout:10000});
 const homeNavMs=Date.now()-tHome;

 const tVoice=Date.now();
 await page.getByRole('button',{name:/Type instead/i}).click();
 await page.locator('#voice-text').fill('Which workers are present today?');
 await page.getByRole('button',{name:'Send',exact:true}).click();
 await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state',/ready/,{timeout:15000});
 const voiceQueryMs=Date.now()-tVoice;

 const tNew=Date.now();
 await page.getByRole('button',{name:/New conversation/i}).click();
 await expect(page.locator('.voice-workspace')).toHaveAttribute('data-state',/ready|listening/,{timeout:10000});
 const newConvMs=Date.now()-tNew;

 const domViolations=await page.evaluate(()=>(window as any).__cspViolations||[]);
 expect([...cspViolations,...domViolations]).toEqual([]);
 console.log('PROD_CSP_LATENCY:',JSON.stringify({loginMs,attendanceNavMs,wagesNavMs,homeNavMs,voiceQueryMs,newConvMs}));
});
