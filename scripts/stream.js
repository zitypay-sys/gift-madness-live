// بث اللعبة عبر RTMP: يلتقط صفحة /live بإطارات CDP screencast ويضخّها إلى ffmpeg
// الاستخدام:
//   node scripts/stream.js --test 15            تسجيل اختباري MP4 لمدة 15 ثانية
//   RTMP_URL=rtmp://... node scripts/stream.js  بث فعلي (الرابط الكامل مع مفتاح البث من البيئة فقط، لا يُطبع أبدًا)
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BASE = process.env.GAME_URL || 'http://127.0.0.1:8080';
const W = +(process.env.STREAM_W||540), H = +(process.env.STREAM_H||960), FPS = 30;
const testIdx = process.argv.indexOf('--test');
const testSeconds = testIdx >= 0 ? +(process.argv[testIdx + 1] || 15) : 0;
const rtmpUrl = process.env.RTMP_URL || '';
const whipUrl = process.env.WHIP_URL || '';

if (!testSeconds && !rtmpUrl && !whipUrl) {
  console.error('يلزم --test <ثوانٍ> أو RTMP_URL أو WHIP_URL في البيئة');
  process.exit(1);
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    path.join(root, 'data/browsers/chrome-headless-shell/linux-159.0.8154.107/chrome-headless-shell-linux64/chrome-headless-shell'),
    path.join(process.env.HOME || '', 'workspace/gift-madness-live/data/browsers/chrome-headless-shell/linux-159.0.8154.107/chrome-headless-shell-linux64/chrome-headless-shell'),
  ].filter(Boolean);
  for (const c of candidates) if (fs.existsSync(c)) return c;
  return undefined;
}

const { chromium } = await import('playwright');
const browser = await chromium.launch({
  executablePath: findChrome(),
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required', '--mute-audio'],
});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const STREAM_PAGE = process.env.STREAM_PAGE || 'promo';
await page.goto(`${BASE}/${STREAM_PAGE}?obs=1&lite=1`, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

const outArgs = testSeconds
  ? ['-t', String(testSeconds), '-movflags', '+faststart', process.env.STREAM_OUT || path.join(root, 'data/stream/screencast-test.mp4')]
  : whipUrl
    ? ['-f', 'whip', '-handshake_timeout', '20000', whipUrl]
    : ['-f', 'flv', rtmpUrl];
const audioArgs = whipUrl && !testSeconds
  ? ['-c:a', 'libopus', '-b:a', '96k', '-ar', '48000']
  : ['-c:a', 'aac', '-b:a', '128k', '-ar', '44100'];

const musicFile = process.env.STREAM_MUSIC || path.join(root, 'public/disco-music.mp3');
const audioInput = fs.existsSync(musicFile)
  ? ['-stream_loop', '-1', '-i', musicFile]
  : ['-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100'];
// صوت المذيع: مغذّي PCM مستمر عبر pipe:3 يُخلط فوق الأغنية مع ducking (خفض الأغنية أثناء الكلام)
const ff = spawn('ffmpeg', [
  '-y',
  '-f', 'image2pipe', '-framerate', String(FPS), '-i', 'pipe:0',
  ...audioInput,
  '-f', 's16le', '-ar', '44100', '-ac', '2', '-i', 'pipe:3',
  '-filter_complex',
  '[1:a]volume=0.45[music];[2:a]volume=2.3,asplit=2[host][sc];' +
  '[music][sc]sidechaincompress=threshold=0.015:ratio=10:attack=15:release=450[ducked];' +
  '[ducked][host]amix=inputs=2:duration=first:dropout_transition=0,alimiter=limit=0.95[aout]',
  '-map', '0:v', '-map', '[aout]',
  '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
  '-b:v', '2800k', '-maxrate', '2800k', '-bufsize', '5600k',
  '-g', String(FPS * 2), '-r', String(FPS),
  ...audioArgs,
  ...(whipUrl && !testSeconds ? [] : ['-shortest']),
  ...outArgs,
], { stdio: ['pipe', 'inherit', 'inherit', 'pipe'] });

// ---------- مغذّي صوت المذيع (PCM لحظي) ----------
const HOST_BYTES_PER_SEC = 44100 * 2 * 2;
const hostSegments = []; // {buf, offset, item|null}
let hostPolling = false;
async function pollHostAudio() {
  if (hostPolling || hostSegments.length >= 2) return;
  hostPolling = true;
  try {
    const r = await fetch(`${BASE}/api/host/next-audio`);
    const j = await r.json();
    if (j?.item?.audioUrl) {
      const pcm = await new Promise(resolve => {
        const dec = spawn('ffmpeg', ['-v', 'error', '-i', BASE + j.item.audioUrl, '-f', 's16le', '-ar', '44100', '-ac', '2', '-']);
        const chunks = [];
        dec.stdout.on('data', c => chunks.push(c));
        dec.on('error', () => resolve(null));
        dec.on('close', () => resolve(Buffer.concat(chunks)));
      });
      if (pcm && pcm.length > 1000) {
        hostSegments.push({ buf: pcm, offset: 0, item: j.item });
        hostSegments.push({ buf: Buffer.alloc(Math.floor(HOST_BYTES_PER_SEC * 1.2)), offset: 0, item: null }); // فاصل قصير
        console.log(`[host] جملة جاهزة (${j.item.kind}): ${j.item.text.slice(0, 60)}`);
      }
    }
  } catch { /* السيرفر غير جاهز بعد */ }
  hostPolling = false;
}
const hostPollTimer = setInterval(pollHostAudio, 400);
const SILENCE_100MS = Buffer.alloc(HOST_BYTES_PER_SEC / 10);
const hostFeedTimer = setInterval(() => {
  const out = ff.stdio[3];
  if (!out?.writable) return;
  let need = HOST_BYTES_PER_SEC / 10;
  const parts = [];
  while (need > 0 && hostSegments.length) {
    const seg = hostSegments[0];
    if (seg.item && seg.offset === 0) {
      fetch(`${BASE}/api/host`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'playing', id: seg.item.id, text: seg.item.text, kind: seg.item.kind }) }).catch(() => {});
      seg.item = null;
    }
    const take = Math.min(need, seg.buf.length - seg.offset);
    parts.push(seg.buf.subarray(seg.offset, seg.offset + take));
    seg.offset += take; need -= take;
    if (seg.offset >= seg.buf.length) hostSegments.shift();
  }
  if (need > 0) parts.push(SILENCE_100MS.subarray(0, need));
  try { out.write(Buffer.concat(parts)); } catch { /* ffmpeg أغلق */ }
}, 100);
ff.stdio[3].on('error', () => {});

let latestFrame = null;
let framesReceived = 0;
let framesWritten = 0;
const cdp = await page.context().newCDPSession(page);
cdp.on('Page.screencastFrame', async (e) => {
  latestFrame = Buffer.from(e.data, 'base64');
  framesReceived++;
  try { await cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }); } catch { /* تجاهل */ }
});
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: +(process.env.STREAM_Q||65), maxWidth: W, maxHeight: H, everyNthFrame: 1 });

// ضخ إطار بمعدل ثابت حتى لو تأخرت إطارات المتصفح
ff.stdin.on('error', () => { /* ffmpeg أغلق الإدخال */ });
const pump = setInterval(() => {
  if (latestFrame && ff.stdin.writable) {
    ff.stdin.write(latestFrame);
    framesWritten++;
  }
}, 1000 / FPS);

const startedAt = Date.now();
const statsTimer = setInterval(() => {
  const secs = ((Date.now() - startedAt) / 1000).toFixed(0);
  console.log(`[stream] ${secs}s frames-in=${framesReceived} frames-out=${framesWritten}`);
}, 10000);

let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  clearInterval(pump);
  clearInterval(statsTimer);
  clearInterval(hostPollTimer);
  clearInterval(hostFeedTimer);
  try { await cdp.send('Page.stopScreencast'); } catch { /* تجاهل */ }
  try { ff.stdin.end(); } catch { /* تجاهل */ }
  try { ff.stdio[3].end(); } catch { /* تجاهل */ }
  setTimeout(async () => {
    try { ff.kill('SIGTERM'); } catch { /* تجاهل */ }
    try { await browser.close(); } catch { /* تجاهل */ }
    console.log(`[stream] انتهى: frames-in=${framesReceived} frames-out=${framesWritten}`);
    process.exit(code);
  }, 1500);
}
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
ff.on('exit', (code) => {
  console.log(`[stream] ffmpeg خرج برمز ${code}`);
  if (!testSeconds && !stopping) stop(code || 1);
  else if (testSeconds) stop(0);
});

if (testSeconds && process.env.STREAM_TEST_EVENTS !== '0') {
  // حدث تجريبي أثناء التسجيل لنتأكد أن الصورة حية ومتحركة
  setTimeout(async () => {
    await fetch(`${BASE}/api/control`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'restart' }) }).catch(() => {});
    setTimeout(() => {
      fetch(`${BASE}/api/demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scenario: 'rose20' }) }).catch(() => {});
    }, 1200);
  }, 1500);
}
if (testSeconds) {
  setTimeout(() => stop(0), (testSeconds + 2) * 1000);
} else {
  console.log('[stream] البث الفعلي بدأ (الرابط والمفتاح لا يُطبعان)');
}
