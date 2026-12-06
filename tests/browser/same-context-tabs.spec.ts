import fs from 'node:fs';
import {test,expect,type Page} from '@playwright/test';

const accounts=JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json','utf8')).accounts as {key:string;email:string;password:string}[];
const ananya=accounts.find(a=>a.key==='contractor')!;
const rahul=accounts.find(a=>a.key==='rahul-painter')!;

async function signIn(page:Page,account:{email:string;password:string}){
 await page.goto('/');
 await page.getByLabel('Email',{exact:true}).fill(account.email);
 await page.getByLabel('Password',{exact:true}).fill(account.password);
 await page.getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.locator('.bottom-nav')).toBeVisible({timeout:25000});
 await page.locator('.topbar select').selectOption('en');
}

test('Same browser context two-tab isolation: Page A (Ananya) and Page B (Rahul) maintain independent sessions across reload & logout',async({browser})=>{
 const sharedContext=await browser.newContext();
 const pageA=await sharedContext.newPage();
 const pageB=await sharedContext.newPage();

 const tokensA:string[]=[],tokensB:string[]=[];
 pageA.on('request',req=>{const h=req.headers()['authorization'];if(new URL(req.url()).pathname.startsWith('/api/')&&h?.startsWith('Bearer ')&&!tokensA.includes(h))tokensA.push(h);});
 pageB.on('request',req=>{const h=req.headers()['authorization'];if(new URL(req.url()).pathname.startsWith('/api/')&&h?.startsWith('Bearer ')&&!tokensB.includes(h))tokensB.push(h);});

 try{
  // Step 1: Log Ananya into Page A and verify contractor identity & roles
  await signIn(pageA,ananya);
  await expect(pageA.locator('.role-greeting h1')).toHaveText('Ananya');
  await expect(pageA.getByRole('button',{name:/Workers/i})).toBeVisible();

  // Step 2: Log Rahul Sharma into Page B inside the SAME BrowserContext
  await signIn(pageB,rahul);
  await expect(pageB.getByRole('heading',{level:1,name:/Rahul Sharma/i})).toBeVisible();
  await expect(pageB.getByRole('button',{name:/New task|Workers/i})).toHaveCount(0);

  // Step 3: Verify Page A (Ananya) was NOT overwritten or logged out when Rahul logged in
  await expect(pageA.locator('.role-greeting h1')).toHaveText('Ananya');
  await pageA.evaluate(()=>location.hash='workers');
  await expect(pageA.locator('article.record-card').first()).toBeVisible({timeout:15000});

  // Step 4: Verify distinct Firebase JWTs sent by Page A and Page B
  expect(tokensA.length).toBeGreaterThan(0);
  expect(tokensB.length).toBeGreaterThan(0);
  expect(tokensA.at(-1)).not.toBe(tokensB.at(-1));

  // Step 5: Verify refreshing BOTH pages preserves their respective intended sessions via browserSessionPersistence
  await pageA.reload();
  await expect(pageA.locator('.bottom-nav')).toBeVisible({timeout:25000});
  await pageA.evaluate(()=>location.hash='home');
  await expect(pageA.locator('.role-greeting h1')).toHaveText('Ananya',{timeout:15000});
  await pageB.reload();
  await expect(pageB.locator('.bottom-nav')).toBeVisible({timeout:25000});
  await pageB.evaluate(()=>location.hash='home');
  await expect(pageB.getByRole('heading',{level:1,name:/Rahul Sharma/i})).toBeVisible({timeout:15000});

  // Step 6: Verify SSE subscriptions remain scoped independently (Page B shows worker home, no contractor data)
  await expect(pageA.getByRole('region',{name:/Construction site context/i}).getByRole('status')).toContainText(/Live updates/i);
  await pageB.evaluate(()=>location.hash='tasks');
  await expect(pageB.locator('.page-toolbar button.primary')).toHaveCount(0);

  // Step 7: Logging out Page B (Rahul) MUST NOT log out Page A (Ananya), and clears Page B cached data
  await pageB.evaluate(()=>location.hash='account');
  await pageB.getByRole('button',{name:/Sign out|Log out/i}).click();
  await expect(pageB.getByLabel('Email',{exact:true})).toBeVisible({timeout:15000});
  await expect(pageB.getByRole('heading',{level:1,name:/Rahul Sharma/i})).toHaveCount(0);
  const workerKeysAfterSignout=await pageB.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('firebase:authUser')));
  expect(workerKeysAfterSignout).toHaveLength(0);

  // Page A remains authenticated as Ananya after Page B signs out and reloads
  await pageA.reload();
  await expect(pageA.locator('.bottom-nav')).toBeVisible({timeout:25000});
  await pageA.evaluate(()=>location.hash='home');
  await expect(pageA.locator('.role-greeting h1')).toHaveText('Ananya',{timeout:15000});
  await pageA.evaluate(()=>location.hash='workers');
  await expect(pageA.locator('article.record-card').first()).toBeVisible({timeout:15000});
 }finally{
  await sharedContext.close();
 }
});

