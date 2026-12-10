// Screenshots of the app at three viewport sizes, for visual review (not a pass/fail test).
// Usage: node tools/screens/shoot.mjs <url> <outdir> [stepsBeforeShot]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const [url = 'http://localhost:5199/', out = 'screens', steps = '0'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const errors = [];
for (const [w, h] of [[1280, 720], [1440, 800], [1920, 1080]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => errors.push(`${w}x${h}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && errors.push(`${w}x${h}: ${m.text()}`));
  await page.goto(url);
  await page.waitForSelector('#strip .mn', { timeout: 15000 });
  await page.selectOption('#speed', '4'); // instant
  for (let i = 0; i < Number(steps); i++) await page.click('#step');
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${w}x${h}.png` });
  await page.close();
}
await browser.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
