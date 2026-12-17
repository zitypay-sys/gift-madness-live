// لقطة شاشة عمودية لصفحة /live بعد تشغيل أحداث Demo
// الاستخدام: node scripts/screenshot.js [رابط] [مسار-الإخراج]
// يحتاج Chromium: عيّن CHROME_PATH أو ثبّت playwright chromium
import fs from 'node:fs';
import { execSync } from 'node:child_process';
const base = process.argv[2] || 'http://127.0.0.1:8080';
const out = process.argv[3] || 'screenshot-live.png';
let executablePath = process.env.CHROME_PATH;
if (!executablePath) {
  try {
    executablePath = execSync("find /tmp/browsers ~/.cache/ms-playwright -type f \\( -name 'chrome-headless-shell' -o -name 'headless_shell' -o -name 'chrome' \\) 2>/dev/null | head -1").toString().trim() || undefined;
  } catch { /* تجاهل */ }
}
const { chromium } = await import('playwright');
const browser = await chromium.launch({ executablePath, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
page.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`${base}/live?obs=1`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
await post('/api/control', { action: 'restart' });
await page.waitForTimeout(700);
await post('/api/demo', { scenario: 'rose20' });
await page.waitForTimeout(650);
await post('/api/demo', { scenario: 'gift', giftName: 'Heart', coins: 5, user: 'نورة' });
await page.waitForTimeout(800);
await page.screenshot({ path: out });
console.log('حُفظت اللقطة:', out, fs.statSync(out).size, 'bytes');
// لقطة ثانية: معركة الزعيم
await post('/api/control', { action: 'boss' });
await page.waitForTimeout(2800);
await post('/api/demo', { scenario: 'mixed' });
await page.waitForTimeout(1200);
const bossOut = out.replace(/\.png$/, '-boss.png');
await page.screenshot({ path: bossOut });
console.log('حُفظت لقطة الزعيم:', bossOut, fs.statSync(bossOut).size, 'bytes');
await browser.close();
