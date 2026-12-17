// اختبار تكامل: إقلاع السيرفر + الصفحات + API + WebSocket
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 18099;
const BASE = `http://127.0.0.1:${PORT}`;
let server;

before(async () => {
  server = spawn('node', ['server/index.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  // انتظار الجاهزية
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/api/state`); if (r.ok) return; } catch { /* لم يجهز بعد */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('السيرفر لم يقلع');
});

after(() => { server?.kill('SIGTERM'); });

test('GET /live و /admin يعيدان صفحات اللعبة والتحكم', async () => {
  const live = await (await fetch(`${BASE}/live`)).text();
  assert.match(live, /GIFT MADNESS LIVE/);
  assert.match(live, /game\.js/);
  const admin = await (await fetch(`${BASE}/admin`)).text();
  assert.match(admin, /لوحة|تحكم|Demo/i);
  assert.match(admin, /fareselkersh/, 'اسم المستخدم الافتراضي معبّأ');
});

test('GET /api/state يعيد حالة كاملة وTikTok غير متصل بصدق', async () => {
  const state = await (await fetch(`${BASE}/api/state`)).json();
  assert.equal(state.tiktok.status, 'disconnected');
  assert.equal(state.tiktok.username, 'fareselkersh');
  assert.ok(Array.isArray(state.config.giftRules) && state.config.giftRules.length >= 5);
  assert.equal(state.config.roundDuration, 180);
});

test('حدث Demo يظهر في الحالة والسجل', async () => {
  const before = await (await fetch(`${BASE}/api/state`)).json();
  const res = await fetch(`${BASE}/api/demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario: 'rose' }),
  });
  assert.equal((await res.json()).ok, true);
  const after = await (await fetch(`${BASE}/api/state`)).json();
  assert.equal(after.stats.gifts, before.stats.gifts + 1);
  assert.ok(after.recentEvents.some(e => e.type === 'gift' && e.giftName === 'Rose'));
  assert.ok(after.supporters.length >= 1);
});

test('WebSocket يستقبل بث الحالة والأفعال', async () => {
  const messages = [];
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
  await new Promise((resolve, reject) => { ws.on('open', resolve); ws.on('error', reject); });
  ws.on('message', raw => messages.push(JSON.parse(raw)));
  await fetch(`${BASE}/api/control`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'start' }),
  });
  await fetch(`${BASE}/api/demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario: 'mixed' }),
  });
  await new Promise(r => setTimeout(r, 2500));
  ws.close();
  assert.ok(messages.some(m => m.type === 'state'), 'وصلت رسائل حالة');
  const actionMsgs = messages.filter(m => m.type === 'action');
  assert.ok(actionMsgs.length >= 2, `وصلت أفعال عبر WS: ${actionMsgs.map(m => m.action.kind).join(',')}`);
});
