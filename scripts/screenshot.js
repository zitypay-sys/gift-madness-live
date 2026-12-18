// لقطتا شاشة عموديتان 1080x1920: الصالة + Superstar على المسرح
// الاستخدام: npm start في نافذة، ثم node scripts/screenshot.js [رابط] [مجلد-الإخراج]
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
const base = process.argv[2] || 'http://127.0.0.1:8090';
const outDir = process.argv[3] || '.';
let executablePath = process.env.CHROME_PATH;
if (!executablePath) {
  const candidates = [
    process.env.HOME + '/workspace/gift-madness-live/data/browsers/chrome-headless-shell/linux-159.0.8154.107/chrome-headless-shell-linux64/chrome-headless-shell',
  ];
  executablePath = candidates.find(c => fs.existsSync(c));
  if (!executablePath) {
    try {
      executablePath = execSync("find /tmp/browsers ~/.cache/ms-playwright -type f \\( -name 'chrome-headless-shell' -o -name 'headless_shell' -o -name 'chrome' \\) 2>/dev/null | head -1").toString().trim() || undefined;
    } catch { /* تجاهل */ }
  }
}
const { chromium } = await import('playwright');
const browser = await chromium.launch({ executablePath, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
page.on('console', m => { if (m.type() === 'error') console.log('[console]', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
const post = (p, body) => fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

await post('/api/control', { action: 'reset' });
await post('/api/control', { action: 'start' });

await page.goto(`${base}/live?obs=1&lite=1`, { waitUntil: 'networkidle' });
await page.waitForTimeout(5000);
await post('/api/control', { action: 'camera', mode: 'club' });
await page.waitForTimeout(1500);
const emptyOut = path.join(outDir, 'screenshot-live-empty.png');
await page.screenshot({ path: emptyOut, timeout: 90000 });
console.log('حُفظت لقطة الصالة الفارغة:', emptyOut, fs.statSync(emptyOut).size, 'bytes');
await post('/api/demo', { scenario: 'seed5' });
await page.waitForTimeout(6000);
await post('/api/control', { action: 'camera', mode: 'club' });
await post('/api/demo', { scenario: 'rose' });
await page.waitForTimeout(2200);
const liveOut = path.join(outDir, 'screenshot-live.png');
await page.screenshot({ path: liveOut, timeout: 90000 });
console.log('حُفظت لقطة الصالة:', liveOut, fs.statSync(liveOut).size, 'bytes');

// Superstar: هدية ضخمة لأحد المشاهدين + إرساله للمسرح
await post('/api/demo', { scenario: 'stage' });
await post('/api/control', { action: 'camera', mode: 'star' });
await page.waitForTimeout(6000);
const starOut = path.join(outDir, 'screenshot-live-star.png');
await page.screenshot({ path: starOut, timeout: 90000 });
console.log('حُفظت لقطة النجم:', starOut, fs.statSync(starOut).size, 'bytes');
await browser.close();
