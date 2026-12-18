// اختبار تكامل: إقلاع السيرفر + الصفحات + API + Demo + WebSocket
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = 18091;
const BASE = `http://127.0.0.1:${PORT}`;
let server;
let dataDir;

const post = async (p, body) => {
  const res = await fetch(`${BASE}${p}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
};
const getState = async () => (await fetch(`${BASE}/api/state`)).json();

before(async () => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gift-disco-test-'));
  server = spawn('node', ['server/index.js'], {
    cwd: ROOT,
    env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', DATA_DIR: dataDir },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  for (let i = 0; i < 50; i++) {
    try { const r = await fetch(`${BASE}/api/state`); if (r.ok) return; } catch { /* لم يجهز بعد */ }
    await new Promise(r => setTimeout(r, 200));
  }
  throw new Error('السيرفر لم يقلع');
});

after(() => {
  server?.kill('SIGTERM');
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

test('GET /live و /admin يعيدان صفحات (حقيقية أو مؤقتة أثناء بناء الواجهة)', async () => {
  for (const p of ['/live', '/admin']) {
    const res = await fetch(`${BASE}${p}`);
    assert.equal(res.status, 200, p);
    const html = await res.text();
    assert.match(html, /GIFT DISCO LIVE|disco/i, p);
  }
});

test('GET /api/state: عقد كامل وTikTok غير متصل بصدق', async () => {
  const s = await getState();
  assert.equal(s.tiktok.status, 'disconnected');
  assert.equal(s.tiktok.username, 'fareselkersh');
  assert.equal(s.tiktok.firstRealEventAt, null);
  assert.equal(s.config.roundDuration, 300);
  assert.deepEqual(s.config.thresholds, [0, 50, 200, 600, 1500, 4000]);
  assert.ok(Array.isArray(s.players) && Array.isArray(s.log) && Array.isArray(s.starQueue));
  assert.ok(s.camera && s.lighting && s.vote && s.battle && s.stats);
});

test('بدء نظيف بلا أسماء وهمية ثم Demo seed5: 5 لاعبين موسومين demo', async () => {
  await post('/api/control', { action: 'reset' });
  await post('/api/control', { action: 'start' });
  let s = await getState();
  assert.equal(s.players.length, 0, 'لا بذرة وهمية عند البدء');
  assert.equal(s.topSupporter, null);
  assert.equal(s.config.topN, 5);
  const { status, data } = await post('/api/demo', { scenario: 'seed5' });
  assert.equal(status, 200);
  assert.equal(data.ok, true);
  s = await getState();
  assert.equal(s.players.length, 5);
  assert.ok(new Set(s.players.map(p => p.displayName)).size === 5);
  assert.ok(s.recentGifts.length > 0 && s.recentGifts.every(g => g.demo === true), 'هدايا demo موسومة');
  assert.ok(s.log.some(e => e.demo === true), 'سجل demo موسوم');
  assert.ok(s.topSupporter && s.topSupporter.rank === 1);
});

test('Demo rose20 وsimultaneous وcomment_ar وlikes وmixed', async () => {
  const before = await getState();
  for (const scenario of ['rose20', 'simultaneous', 'comment_ar', 'likes', 'mixed', 'rose', 'big_gift', 'new_viewer', 'rank_change', 'stage']) {
    const { data } = await post('/api/demo', { scenario });
    assert.equal(data.ok, true, scenario);
  }
  const s = await getState();
  assert.ok(s.stats.gifts >= before.stats.gifts + 20 + 8, `هدايا: ${s.stats.gifts}`);
  assert.ok(s.stats.comments > before.stats.comments);
  assert.ok(s.stats.likes >= before.stats.likes + 100);
  assert.ok(s.queueLength <= 80);
});

test('Control: vote وحسمه وcamera وbattle وconfig', async () => {
  let { data } = await post('/api/demo', { scenario: 'vote', kind: 'lighting' });
  assert.equal(data.ok, true);
  let s = await getState();
  assert.equal(s.vote.active, true);
  assert.equal(s.vote.kind, 'lighting');
  ({ data } = await post('/api/control', { action: 'vote_resolve' }));
  assert.equal(data.ok, true);
  s = await getState();
  assert.equal(s.vote.active, false);
  assert.ok(['purple', 'gold', 'blue', 'pink'].includes(s.lighting.color));

  ({ data } = await post('/api/control', { action: 'camera', mode: 'dj' }));
  assert.equal(data.state.camera.mode, 'dj');

  ({ data } = await post('/api/demo', { scenario: 'battle' }));
  assert.equal(data.ok, true);
  s = await getState();
  assert.equal(s.battle.active, true);
  assert.ok(s.battle.a && s.battle.b && s.battle.a !== s.battle.b);

  ({ data } = await post('/api/config', { patch: { volume: 0.5 } }));
  assert.equal(data.config.volume, 0.5);
  assert.ok(fs.existsSync(path.join(dataDir, 'config.json')), 'config محفوظ');
  await post('/api/config', { patch: { volume: 0.8 } });
});

test('WebSocket يستقبل بث الحالة والأفعال', async () => {
  const messages = [];
  const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
  await new Promise((resolve, reject) => { ws.on('open', resolve); ws.on('error', reject); });
  ws.on('message', raw => messages.push(JSON.parse(raw)));
  await post('/api/demo', { scenario: 'mixed' });
  await post('/api/control', { action: 'effect', effect: 'celebrate' });
  await new Promise(r => setTimeout(r, 2500));
  ws.close();
  assert.ok(messages.some(m => m.type === 'state' && m.state.players), 'وصلت رسائل حالة');
  const actionMsgs = messages.filter(m => m.type === 'action');
  assert.ok(actionMsgs.length >= 2, `أفعال عبر WS: ${actionMsgs.map(m => m.action.kind).join(',')}`);
  for (const m of actionMsgs) assert.ok(m.action.kind && 'user' in m.action && 'label' in m.action);
});
