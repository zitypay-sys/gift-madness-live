// GIFT MADNESS LIVE — سيرفر اللعبة: HTTP + WebSocket + API + Demo
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Engine } from './engine.js';
import { TikTokBridge } from './tiktok.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
fs.mkdirSync(DATA, { recursive: true });

const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0';

// ---------- إعدادات محفوظة ----------
const configPath = path.join(DATA, 'config.json');
let savedConfig = {};
try { savedConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch { /* أول تشغيل */ }
if (process.env.TIKTOK_USERNAME) savedConfig.tiktokUsername = process.env.TIKTOK_USERNAME;

const engine = new Engine(savedConfig);

// استعادة حالة الجولة إن وُجدت (إحصائيات/داعمون/طاقة)
try { engine.restore(JSON.parse(fs.readFileSync(path.join(DATA, 'state.json'), 'utf8'))); } catch { /* لا حالة */ }

function saveConfig() {
  fs.writeFile(configPath, JSON.stringify(engine.config, null, 2), () => {});
}
function saveSnapshot() {
  fs.writeFile(path.join(DATA, 'state.json'), JSON.stringify(engine.snapshot(), null, 2), () => {});
}

// ---------- سجل أحداث JSONL محدود الحجم ----------
const logPath = path.join(DATA, 'events.jsonl');
function appendLog(entry) {
  try {
    const st = fs.existsSync(logPath) ? fs.statSync(logPath) : null;
    if (st && st.size > 1024 * 1024) fs.renameSync(logPath, logPath + '.old'); // تدوير عند 1MB
    fs.appendFileSync(logPath, JSON.stringify(entry) + '\n');
  } catch { /* السجل لا يجب أن يوقف اللعبة */ }
}
engine.on('event', appendLog);

const tiktok = new TikTokBridge(engine, { onSnapshot: saveSnapshot });

// ---------- HTTP ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

function sendJson(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}

// ---------- Demo ----------
let demoSeq = 0;
function runDemo(body) {
  const now = Date.now();
  const uid = () => `demo-${++demoSeq}-${now}`;
  switch (body.scenario) {
    case 'rose':
      return engine.ingestGift({ id: uid(), user: 'سارة 🌹', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 1 }, now);
    case 'rose20': {
      // 20 وردة متتالية: تُدمج في رقص ممتد + كومبو بدل 20 أنيميشن
      let r;
      for (let i = 0; i < 20; i++) {
        r = engine.ingestGift({ id: uid(), user: 'أحمد', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 1 }, now + i);
      }
      return r;
    }
    case 'mixed': {
      const gifts = [
        { user: 'نورة', giftName: 'Heart', coins: 5 },
        { user: 'خالد', giftName: 'TikTok', coins: 1 },
        { user: 'ليان', giftName: 'Gift', coins: 10 },
        { user: 'عمر', giftName: 'Crown', coins: 100 },
        { user: 'ريم', giftName: 'Galaxy', coins: 1000 },
      ];
      return gifts.map((g, i) => engine.ingestGift({ id: uid(), ...g, repeatCount: 1 }, now + i));
    }
    case 'viewers': {
      const names = ['فهد', 'منى', 'يوسف', 'هند', 'طارق', 'دينا', 'سامي', 'رنا'];
      return names.map((user, i) => engine.ingestGift(
        { id: uid(), user, giftName: i % 2 ? 'Heart' : 'Rose', coins: i % 2 ? 5 : 1, repeatCount: 1 + (i % 3) }, now + i));
    }
    case 'comment_ok':
      return ['يمين', 'اقفز', 'ارقص'].map((text, i) =>
        engine.ingestComment({ id: uid(), user: `مشاهد${i + 1}`, text }, now + i * 10));
    case 'comment_unknown':
      return engine.ingestComment({ id: uid(), user: 'زائر', text: 'مرحبااا بالجميع كيف الحال' }, now);
    case 'likes':
      return engine.ingestLike({ id: uid(), user: 'الجمهور', count: +body.count || engine.config.energyMax }, now);
    case 'disconnect':
      engine.setTikTokStatus('disconnected', { error: 'محاكاة انقطاع (Demo)' });
      saveSnapshot();
      return { ok: true, simulated: 'disconnect' };
    case 'reconnect':
      engine.setTikTokStatus('disconnected', { error: null });
      engine.log('tiktok', '', 'محاكاة عودة اتصال (Demo) — ليست اتصالًا حقيقيًا');
      return { ok: true, simulated: 'reconnect' };
    case 'gift':
      return engine.ingestGift({
        id: uid(), user: body.user || 'مشاهد', giftName: body.giftName || 'Gift',
        giftId: body.giftId || '', coins: +body.coins || 0,
        repeatCount: +body.repeatCount || 1,
      }, now);
    case 'comment':
      return engine.ingestComment({ id: uid(), user: body.user || 'مشاهد', text: body.text || '' }, now);
    case 'like':
      return engine.ingestLike({ id: uid(), user: body.user || 'مشاهد', count: +body.count || 1 }, now);
    default:
      return { ok: false, error: 'سيناريو غير معروف' };
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  try {
    if (p === '/api/state' && req.method === 'GET') return sendJson(res, 200, engine.state());

    if (p === '/api/control' && req.method === 'POST') {
      const body = await readBody(req);
      const now = Date.now();
      switch (body.action) {
        case 'start': engine.start(now); break;
        case 'stop': engine.stop(); saveSnapshot(); break;
        case 'pause': engine.pause(now); break;
        case 'resume': engine.resume(now); break;
        case 'restart': engine.restart(now); break;
        case 'boss': engine.spawnBoss(now); break;
        case 'vote_start': engine.startVote(now); break;
        case 'vote_resolve': engine.resolveVote(now); break;
        case 'effect': engine.manualEffect(body.effect, now); break;
        default: return sendJson(res, 400, { ok: false, error: 'إجراء غير معروف' });
      }
      broadcastState();
      return sendJson(res, 200, { ok: true, state: engine.state() });
    }

    if (p === '/api/config' && req.method === 'POST') {
      const body = await readBody(req);
      engine.updateConfig(body.patch || body);
      saveConfig();
      broadcastState();
      return sendJson(res, 200, { ok: true, config: engine.config });
    }

    if (p === '/api/demo' && req.method === 'POST') {
      const body = await readBody(req);
      const result = runDemo(body);
      broadcastState();
      return sendJson(res, 200, { ok: true, result: JSON.parse(JSON.stringify(result ?? null)) });
    }

    if (p === '/api/tiktok' && req.method === 'POST') {
      const body = await readBody(req);
      if (body.action === 'connect') {
        const username = body.username || engine.config.tiktokUsername;
        engine.updateConfig({ tiktokUsername: username });
        saveConfig();
        // لا ننتظر اكتمال الاتصال هنا؛ الحالة تُبث عبر WebSocket بصدق
        tiktok.connect(username).catch(err =>
          engine.setTikTokStatus('error', { error: err.message }));
        return sendJson(res, 200, { ok: true, status: 'connecting' });
      }
      if (body.action === 'disconnect') {
        await tiktok.disconnect();
        broadcastState();
        return sendJson(res, 200, { ok: true, status: 'disconnected' });
      }
      return sendJson(res, 400, { ok: false, error: 'إجراء غير معروف' });
    }

    if (p.startsWith('/api/')) return sendJson(res, 404, { ok: false, error: 'not found' });

    // ملفات ثابتة
    let file;
    if (p === '/' || p === '/live') file = path.join(PUBLIC, 'live.html');
    else if (p === '/admin') file = path.join(PUBLIC, 'admin.html');
    else if (p.startsWith('/vendor/three/')) {
      // Three.js من node_modules حتى يعمل المشروع دون إنترنت بعد npm install
      file = path.join(ROOT, 'node_modules', 'three', p.slice('/vendor/three/'.length));
    } else file = path.join(PUBLIC, p);

    const resolved = path.resolve(file);
    if (!resolved.startsWith(PUBLIC) && !resolved.startsWith(path.join(ROOT, 'node_modules', 'three'))) {
      res.writeHead(403); return res.end('forbidden');
    }
    fs.readFile(resolved, (err, data) => {
      if (err) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('غير موجود'); }
      res.writeHead(200, {
        'Content-Type': MIME[path.extname(resolved)] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(data);
    });
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message });
  }
});

// ---------- WebSocket ----------
const wss = new WebSocketServer({ server, path: '/ws' });
function broadcast(obj) {
  const msg = JSON.stringify(obj);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(msg);
  }
}
function broadcastState() { broadcast({ type: 'state', state: engine.state() }); }

wss.on('connection', ws => {
  ws.send(JSON.stringify({ type: 'state', state: engine.state() }));
  ws.on('message', raw => {
    try {
      const msg = JSON.parse(raw);
      if (msg.type === 'fps') engine.fps = Math.round(+msg.fps || 0);
    } catch { /* تجاهل */ }
  });
});

engine.on('action', action => broadcast({ type: 'action', action }));
engine.on('tiktok', () => broadcastState());
engine.on('config', () => broadcastState());

// نبض المحرك: مراحل الجولة + تنفيذ الأفعال + بث الحالة
setInterval(() => { engine.tick(Date.now()); }, 200);
setInterval(broadcastState, 500);
setInterval(saveSnapshot, 30000);

server.listen(PORT, HOST, () => {
  console.log(`🎮 GIFT MADNESS LIVE يعمل الآن`);
  console.log(`   شاشة البث (OBS):  http://localhost:${PORT}/live?obs=1`);
  console.log(`   لوحة التحكم:      http://localhost:${PORT}/admin`);
  console.log(`   TikTok: غير متصل (Demo جاهز) — الاتصال من لوحة التحكم عند بدء بث حقيقي @${engine.config.tiktokUsername}`);
});
