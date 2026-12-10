import fs from 'node:fs';
import { chromium } from 'playwright';

const BASE_URL = 'http://127.0.0.1:5173';
const VIEWPORTS = [
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x768', width: 1024, height: 768 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

const ACCOUNTS = JSON.parse(fs.readFileSync('.secrets/manual-demo-accounts.json', 'utf8')).accounts;
fs.mkdirSync('artifacts/visual', { recursive: true });

async function signIn(page, account) {
  await page.goto(BASE_URL, { waitUntil: 'domcontentloaded' });
  await page.getByLabel(/email/i).fill(account.email);
  await page.getByLabel(/password/i).fill(account.password);
  await page.getByRole('button', { name: /sign in|log in/i }).click();
  await page.waitForFunction(() => !document.querySelector('input[type="password"]'), { timeout: 15000 });
  await page.waitForFunction(() => !document.body.innerText.includes('Loading your workspace'), { timeout: 15000 });
  await page.waitForTimeout(300);
}

async function main() {
  const browser = await chromium.launch();
  const report = [];
  try {
    const ananya = ACCOUNTS.find((a) => a.key === 'ananya' || a.role === 'contractor');
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await signIn(page, ananya);

    const routes = ['#voice', '#home', '#operations', '#wages', '#workforce', '#procurement', '#account'];
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const route of routes) {
        await page.evaluate((h) => { window.location.hash = h; }, route);
        await page.waitForTimeout(300);
        await page.waitForFunction(() => !document.body.innerText.includes('Loading your workspace'), { timeout: 10000 }).catch(() => {});
        const metrics = await page.evaluate(() => ({
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          overflow: document.documentElement.scrollWidth > window.innerWidth + 2,
          textLen: document.body.innerText.trim().length,
        }));
        report.push({ account: ananya.key, viewport: vp.name, route, ...metrics });
        if ((vp.name === '360x800' || vp.name === '1440x900') && ['#voice', '#wages', '#operations'].includes(route)) {
          await page.screenshot({ path: `artifacts/visual/${ananya.key}-${vp.name}-${route.slice(1)}.png`, fullPage: false });
        }
      }
    }
    await context.close();

    // Check multilingual worker & hospital accounts at 390x844 and 1440x900
    for (const key of ['rahul_sharma', 'bijoy', 'kavya', 'lotus']) {
      const acc = ACCOUNTS.find((a) => a.key === key);
      if (!acc) continue;
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
      const p = await ctx.newPage();
      await signIn(p, acc);
      await p.waitForTimeout(400);
      const m = await p.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 2,
        textLen: document.body.innerText.trim().length,
      }));
      report.push({ account: acc.key, viewport: '390x844', route: '#voice', ...m });
      await p.screenshot({ path: `artifacts/visual/${acc.key}-390x844.png`, fullPage: false });
      await ctx.close();
    }

    const overflows = report.filter((r) => r.overflow);
    console.log(`VISUAL_CHECKS=${report.length} OVERFLOWS=${overflows.length} PAGE_ERRORS=${errors.length}`);
    if (overflows.length) console.log('OVERFLOW_DETAILS:', JSON.stringify(overflows));
    if (errors.length) console.log('PAGE_ERRORS_DETAIL:', JSON.stringify(errors));
    fs.writeFileSync('artifacts/visual/report.json', JSON.stringify({ report, errors }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
