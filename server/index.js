// GIFT DISCO LIVE — سيرفر اللعبة: HTTP + WebSocket + API + Demo
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Engine } from './engine.js';
import { TikTokBridge } from './tiktok.js';
import { HostService } from './host.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PUBLIC = path.join(ROOT, 'public');
const DATA = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
fs.mkdirSync(DATA, { recursive: true });

const PORT = +process.env.PORT || 8080;
const HOST = process.env.HOST || '0.0.0.0';

// ---------- إعدادات وحالة محفوظة ----------
const configPath = path.join(DATA, 'config.json');
let savedConfig = {};
try { savedConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch { /* أول تشغيل */ }
if (process.env.TIKTOK_USERNAME) savedConfig.tiktokUsername = process.env.TIKTOK_USERNAME;

const engine = new Engine(savedConfig);
try { engine.restore(JSON.parse(fs.readFileSync(path.join(DATA, 'state.json'), 'utf8'))); } catch { /* لا حالة */ }

function saveConfig() {
  fs.writeFile(configPath, JSON.stringify(engine.config, null, 2), () => {});
}
function saveSnapshot() {
  fs.writeFile(path.join(DATA, 'state.json'), JSON.stringify(engine.snapshot(), null, 2), () => {});
}

// ---------- سجل أحداث JSONL محدود الحجم (1MB ثم تدوير) ----------
const logPath = path.join(DATA, 'events.jsonl');
function appendLog(entry) {
  try {
    const st = fs.existsSync(logPath) ? fs.statSync(logPath) : null;
    if (st && st.size > 1024 * 1024) fs.renameSync(logPath, logPath + '.old');
    fs.appendFileSync(logPath, JSON.stringify(entry) + '\n');
  } catch { /* السجل لا يجب أن يوقف اللعبة */ }
}
engine.on('event', appendLog);

// ---------- المذيع الترويجي الصوتي ----------
const host = new HostService({ dataDir: DATA, enabled: process.env.HOST_PROMO === '1' });
const tiktok = new TikTokBridge(engine, {
  onSnapshot: saveSnapshot,
  onEvent: (kind, ev) => {
    if (kind === 'comment') host.handleComment(ev);
    else if (kind === 'join') host.handleJoin(ev);
    else if (kind === 'gift') host.handleGift(ev);
    else if (kind === 'follow') host.handleFollow(ev);
    else if (kind === 'share') host.handleShare(ev);
  },
});

// ---------- Demo (كل أحداثه موسومة demo:true) ----------
const SEED5 = [
  ['sara_disco', 'سارة', 90, 'Galaxy'], ['ahmed_beats', 'أحمد', 45, 'Gift'],
  ['noura_star', 'نورة', 18, 'Gift'], ['khaled_k', 'خالد', 8, 'Rose'],
  ['layan_l', 'ليان', 2, 'Rose'],
];

let demoSeq = 0;
function runDemo(body) {
  const now = Date.now();
  const uid = () => `demo-${++demoSeq}-${now}`;
  const gift = (user, displayName, giftName, coins, extra = {}, at = now) =>
    engine.ingestGift({ id: uid(), user, displayName, giftName, coins, repeatCount: 1, demo: true, ...extra }, at);

  switch (body.scenario) {
    case 'seed5':
    case 'seed20': // اسم متوافق قديم — يزرع 5 فقط
      return SEED5.map(([user, name, coins, giftName], i) => gift(user, name, giftName, coins, {}, now + i));
    case 'rose':
      return gift('sara_disco', 'سارة', 'Rose', 1, { giftId: '5655' });
    case 'big_gift':
      return gift('omar_o', 'عمر', 'Galaxy', 1000);
    case 'rose20': {
      let r;
      for (let i = 0; i < 20; i++) {
        r = gift('ahmed_beats', 'أحمد', 'Rose', 1, { giftId: '5655' }, now + i * 30);
      }
      return r;
    }
    case 'simultaneous': {
      const gifts = [
        ['noura_star', 'نورة', 'Heart', 5], ['khaled_k', 'خالد', 'TikTok', 1],
        ['layan_l', 'ليان', 'Gift', 10], ['omar_o', 'عمر', 'Crown', 100],
        ['reem_r', 'ريم', 'Galaxy', 1000], ['fahad_f', 'فهد', 'Rose', 1],
        ['mona_m', 'منى', 'Gift', 50], ['youssef_y', 'يوسف', 'Heart', 5],
      ];
      return gifts.map(([u, n, g, c]) => gift(u, n, g, c)); // نفس اللحظة تمامًا
    }
    case 'comment_ar':
      return [
        ['sara_disco', 'سارة', 'ارقص'], ['ahmed_beats', 'أحمد', 'يمين'],
        ['noura_star', 'نورة', 'اقفز'], ['khaled_k', 'خالد', 'شمال'],
        ['layan_l', 'ليان', 'أهلًا بالديسكو 🪩'],
      ].map(([user, displayName, text], i) =>
        engine.ingestComment({ id: uid(), user, displayName, text, demo: true }, now + i * 10));
    case 'vote': {
      const v = engine.startVote(body.kind || 'music', now);
      if (!v) return { ok: false, error: 'تعذر بدء التصويت' };
      const voters = [['sara_disco', 'سارة'], ['ahmed_beats', 'أحمد'], ['noura_star', 'نورة'], ['khaled_k', 'خالد']];
      voters.forEach(([user, displayName], i) => {
        const opt = v.options[i % Math.min(2, v.options.length)];
        engine.ingestVote(user, opt.id, now + i + 1, { displayName, demo: true });
      });
      return { ok: true, kind: v.kind, options: v.options };
    }
    case 'new_viewer': {
      const n = ++demoSeq;
      return gift(`viewer_${n}`, `مشاهد جديد ${n}`, 'Gift', 30);
    }
    case 'rank_change': {
      const players = engine.state(now).players;
      const target = players[players.length - 1];
      if (!target) return gift('reem_r', 'ريم', 'Galaxy', 150);
      return gift(target.username, target.displayName, 'Galaxy', 150);
    }
    case 'stage': {
      // صعود Superstar كامل: هدية ضخمة ترفع الأعلى لمستوى 6 ثم المسرح والمايك
      const top = engine.state(now).topSupporter;
      const user = top?.username || 'noura_star';
      const name = top?.displayName || 'نورة';
      const r = gift(user, name, 'Crown', 500);
      engine.sendToStage(user, now + 1, { mic: true });
      return r;
    }
    case 'battle': {
      if (engine.battle.active) return { ok: true, already: true, battle: engine.state(now).battle };
      if (engine.players.size < 2) {
        gift('sara_disco', 'سارة', 'Crown', 120);
        gift('ahmed_beats', 'أحمد', 'Galaxy', 100);
      }
      const b = engine.startBattle(body.a || null, body.b || null, now);
      return b ? { ok: true, a: b.a, b: b.b } : { ok: false, error: 'تعذر بدء المعركة' };
    }
    case 'likes':
      return SEED5.map(([user, displayName], i) =>
        engine.ingestLike({ id: uid(), user, displayName, count: 20, demo: true }, now + i));
    case 'mixed': {
      const out = [];
      out.push(gift('noura_star', 'نورة', 'Heart', 5));
      out.push(gift('omar_o', 'عمر', 'Crown', 100));
      out.push(engine.ingestComment({ id: uid(), user: 'sara_disco', displayName: 'سارة', text: 'ارقص', demo: true }, now + 1));
      out.push(engine.ingestLike({ id: uid(), user: 'ahmed_beats', displayName: 'أحمد', count: 30, demo: true }, now + 2));
      out.push(engine.ingestFollow({ id: uid(), user: 'layan_l', displayName: 'ليان', demo: true }, now + 3));
      out.push(engine.ingestShare({ id: uid(), user: 'reem_r', displayName: 'ريم', demo: true }, now + 4));
      return out;
    }
    // أحداث عامة مفردة (للاختبار اليدوي من الأدمن)
    case 'custom_gift':
    case 'gift':
      return gift(body.user || 'مشاهد', body.displayName, body.giftName || 'Gift', +body.coins || 0,
        { giftId: body.giftId || '', repeatCount: +body.repeatCount || +body.count || 1 });
    case 'comment':
      return engine.ingestComment({ id: uid(), user: body.user || 'مشاهد', displayName: body.displayName, text: body.text || '', demo: true }, now);
    case 'like':
      return engine.ingestLike({ id: uid(), user: body.user || 'مشاهد', displayName: body.displayName, count: +body.count || 1, demo: true }, now);
    case 'follow':
      return engine.ingestFollow({ id: uid(), user: body.user || 'مشاهد', displayName: body.displayName, demo: true }, now);
    case 'share':
      return engine.ingestShare({ id: uid(), user: body.user || 'مشاهد', displayName: body.displayName, demo: true }, now);
    default:
      return { ok: false, error: 'سيناريو غير معروف' };
  }
}

// ---------- HTTP ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.webp': 'image/webp',
};

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(data ? JSON.parse(data) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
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
        case 'stop': engine.stop(now); saveSnapshot(); break;
        case 'pause': engine.pause(now); break;
        case 'resume': engine.resume(now); break;
        case 'reset': engine.reset(now); saveSnapshot(); break;
        case 'restart': engine.restart(now); break;
        case 'battle': case 'battle_start': {
          const b = engine.startBattle(body.a || null, body.b || null, now);
          if (!b) return sendJson(res, 409, { ok: false, error: 'تعذر بدء المعركة (شغالة أو لا منافسين)', state: engine.state() });
          break;
        }
        case 'vote': case 'vote_start': {
          const v = engine.startVote(body.kind || 'music', now, body.seconds);
          if (!v) return sendJson(res, 409, { ok: false, error: 'تعذر بدء التصويت', state: engine.state() });
          break;
        }
        case 'vote_resolve': engine.resolveVote(now); break;
        case 'camera': engine.setCamera(body.mode, now, { auto: body.auto }); break;
        case 'lighting': engine.setLighting(body.color, body.mode, now); break;
        case 'stage': {
          if (!body.username) return sendJson(res, 400, { ok: false, error: 'username مطلوب' });
          engine.sendToStage(body.username, now, { mic: !!body.mic, displayName: body.displayName });
          break;
        }
        case 'effect': engine.manualEffect(body.effect || body.kind, now, body); break;
        case 'add_player': {
          if (!body.username) return sendJson(res, 400, { ok: false, error: 'username مطلوب' });
          engine.addPlayer(body.username, +body.points || 0, now, body.displayName);
          break;
        }
        case 'remove_player': engine.removePlayer(body.username, now); break;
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
      saveSnapshot();
      return sendJson(res, 200, { ok: true, result: JSON.parse(JSON.stringify(result ?? null)), state: engine.state() });
    }

    if (p === '/api/tiktok' && req.method === 'POST') {
      const body = await readBody(req);
      if (body.action === 'connect') {
        const username = body.username || engine.config.tiktokUsername;
        engine.updateConfig({ tiktokUsername: username });
        saveConfig();
        // لا ننتظر اكتمال الاتصال هنا؛ الحالة تُبث عبر WebSocket بصدق
        tiktok.connect(username).catch(err => engine.setTikTokStatus('error', { error: err.message }));
        return sendJson(res, 200, { ok: true, status: 'connecting' });
      }
      if (body.action === 'disconnect') {
        await tiktok.disconnect();
        broadcastState();
        return sendJson(res, 200, { ok: true, status: 'disconnected' });
      }
      return sendJson(res, 400, { ok: false, error: 'إجراء غير معروف' });
    }

    // ---------- API المذيع ----------
    if (p === '/api/host/state' && req.method === 'GET') return sendJson(res, 200, { ok: true, host: host.state() });
    if (p === '/api/host/comments' && req.method === 'GET') {
      const limit = Math.min(100, +url.searchParams.get('limit') || 50);
      return sendJson(res, 200, { ok: true, comments: host.recentComments.slice(0, limit) });
    }
    if (p === '/api/host/next-audio' && req.method === 'GET') {
      const item = host.pullReady();
      if (!item) return sendJson(res, 200, { ok: true, item: null });
      return sendJson(res, 200, { ok: true, item: { id: item.id, text: item.text, kind: item.kind, audioUrl: `/api/host/audio-file/${path.basename(item.file)}` } });
    }
    if (p.startsWith('/api/host/audio-file/') && req.method === 'GET') {
      const name = path.basename(p.slice('/api/host/audio-file/'.length));
      const file = path.join(DATA, 'host-cache', name);
      if (!name.endsWith('.mp3') || !fs.existsSync(file)) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' });
      return fs.createReadStream(file).pipe(res);
    }
    if (p === '/api/host' && req.method === 'POST') {
      const body = await readBody(req);
      switch (body.action) {
        case 'enable': host.setEnabled(true); break;
        case 'disable': host.setEnabled(false); break;
        case 'say': { // رد مخصص محقون من المراقب — أولوية قصوى
          const item = host.sayCustom(body.text || '');
          if (!item) return sendJson(res, 400, { ok: false, error: 'نص فارغ أو مكرر في الطابور' });
          return sendJson(res, 200, { ok: true, item: { id: item.id, text: item.text }, host: host.state() });
        }
        case 'comment': { // حقن تعليق تجريبي: يمر على محرك الردود ويُسجَّل للمراقبة
          const ev = { user: body.user || 'مشاهد_تجريبي', displayName: body.displayName || body.user || 'مشاهد تجريبي', text: body.text || '', demo: true };
          engine.ingestComment({ user: ev.user, displayName: ev.displayName, text: ev.text, demo: true });
          const reply = host.handleComment(ev);
          broadcastState();
          return sendJson(res, 200, { ok: true, reply, host: host.state() });
        }
        case 'join': return sendJson(res, 200, { ok: true, line: host.handleJoin({ user: body.user, displayName: body.displayName }), host: host.state() });
        case 'gift': host.handleGift({ user: body.user, displayName: body.displayName, giftName: body.giftName }); break;
        case 'playing': host.markPlaying(body.id, body.text || '', body.kind || ''); break;
        default: return sendJson(res, 400, { ok: false, error: 'إجراء غير معروف' });
      }
      return sendJson(res, 200, { ok: true, host: host.state() });
    }

    if (p.startsWith('/api/')) return sendJson(res, 404, { ok: false, error: 'not found' });

    // ملفات ثابتة
    let file;
    if (p === '/' || p === '/live') file = path.join(PUBLIC, 'live.html');
    else if (p === '/promo') file = path.join(PUBLIC, 'promo.html');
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
      if (err) {
        // الواجهة تُبنى بالتوازي: صفحة مؤقتة بدل 404 حتى تصل live.html/admin.html
        if (p === '/' || p === '/live' || p === '/admin') {
          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
          return res.end(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>GIFT DISCO LIVE</title></head><body><h1>🪩 GIFT DISCO LIVE</h1><p>السيرفر يعمل — الواجهة قيد البناء. الحالة: <a href="/api/state">/api/state</a></p></body></html>`);
        }
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('غير موجود');
      }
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
  ws.send(JSON.stringify({ type: 'host-state', enabled: host.enabled, current: host.current }));
  ws.on('message', () => { /* الواجهة للعرض فقط؛ التحكم عبر HTTP */ });
});

engine.on('action', action => broadcast({ type: 'action', action }));
host.on('subtitle', cur => broadcast({ type: 'host', current: cur, enabled: host.enabled }));
host.on('state', () => broadcast({ type: 'host-state', enabled: host.enabled }));
engine.on('tiktok', () => broadcastState());
engine.on('config', () => broadcastState());

// نبض المحرك كل 250ms + بث الحالة + حفظ دوري
setInterval(() => { engine.tick(Date.now()); }, 250);
setInterval(broadcastState, 500);
setInterval(saveSnapshot, 30000);

server.listen(PORT, HOST, () => {
  console.log(`🪩 GIFT DISCO LIVE يعمل الآن`);
  console.log(`   شاشة البث (OBS):  http://localhost:${PORT}/live?obs=1`);
  console.log(`   لوحة التحكم:      http://localhost:${PORT}/admin`);
  console.log(`   TikTok: غير متصل (Demo جاهز) — الاتصال من لوحة التحكم عند بدء بث حقيقي @${engine.config.tiktokUsername}`);
});
