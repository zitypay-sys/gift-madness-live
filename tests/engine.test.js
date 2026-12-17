// اختبارات وحدة لمحرك الأحداث — node --test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Engine } from '../server/engine.js';

function collect(engine) {
  const actions = [];
  engine.on('action', a => actions.push(a));
  return actions;
}
// تقدّم بالوقت مع تنفيذ الأفعال المستحقة
function advance(engine, from, ms, step = 100) {
  for (let t = from; t <= from + ms; t += step) engine.tick(t);
  return from + ms;
}

test('وردة واحدة → رقص 5 ثوانٍ', () => {
  const e = new Engine();
  const actions = collect(e);
  const r = e.ingestGift({ id: 'g1', user: 'سارة', giftName: 'Rose', coins: 1, repeatCount: 1 }, 1000);
  assert.equal(r.action, 'dance');
  advance(e, 1000, 600);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].kind, 'dance');
  assert.equal(actions[0].duration, 5);
  assert.equal(e.stats.gifts, 1);
});

test('20 وردة متتالية تُدمج في رقص ممتد + كومبو دون تجميد القائمة', () => {
  const e = new Engine();
  const actions = collect(e);
  for (let i = 0; i < 20; i++) {
    e.ingestGift({ id: `r${i}`, user: 'أحمد', giftName: 'Rose', coins: 1, repeatCount: 1 }, 1000 + i * 30);
  }
  assert.ok(e.queue.length <= 2, `القائمة محدودة: ${e.queue.length}`);
  advance(e, 2000, 1500);
  const dances = actions.filter(a => a.kind === 'dance');
  assert.ok(dances.length >= 1 && dances.length <= 3, `رقصات منفذة: ${dances.length} لا 20`);
  const totalRepeat = dances.reduce((s, a) => s + (a.repeatCount || 1), 0);
  assert.equal(totalRepeat, 20);
  assert.ok(dances[0].duration > 5, 'الرقص ممتد');
  assert.equal(e.combo.count, 20);
});

test('هدايا مختلفة معًا من عدة مشاهدين', () => {
  const e = new Engine();
  const actions = collect(e);
  const gifts = [
    { user: 'نورة', giftName: 'Heart', coins: 5 },
    { user: 'خالد', giftName: 'TikTok', coins: 1 },
    { user: 'ليان', giftName: 'Gift', coins: 10 },
    { user: 'عمر', giftName: 'Crown', coins: 100 },
    { user: 'ريم', giftName: 'Galaxy', coins: 1000 },
  ];
  gifts.forEach((g, i) => e.ingestGift({ id: `m${i}`, ...g, repeatCount: 1 }, 1000 + i));
  advance(e, 2000, 4000);
  const kinds = actions.map(a => a.kind);
  for (const k of ['heart', 'celebrate', 'surprise', 'king', 'cinematic']) {
    assert.ok(kinds.includes(k), `الفعل ${k} نُفّذ`);
  }
  assert.equal(e.supporters.size, 5);
  assert.equal(e.stats.coins, 1116);
});

test('تعليق صحيح يحرّك، وتعليق غير معروف يُسجَّل ويُتجاهل بأمان', () => {
  const e = new Engine();
  const actions = collect(e);
  assert.equal(e.ingestComment({ id: 'c1', user: 'أ', text: 'يمين' }, 1000).action, 'move_right');
  assert.equal(e.ingestComment({ id: 'c2', user: 'ب', text: 'اقفز يا فلفل' }, 1000).action, 'jump');
  assert.equal(e.ingestComment({ id: 'c3', user: 'ج', text: 'أنقذ فلفل' }, 1000).action, 'rescue');
  const unknown = e.ingestComment({ id: 'c4', user: 'د', text: 'مرحبا بالجميع' }, 1000);
  assert.equal(unknown.known, false);
  assert.equal(e.stats.unknownComments, 1);
  advance(e, 2000, 3000);
  assert.equal(actions.length, 3);
});

test('dedup: الحدث نفسه لا يُنفَّذ مرتين', () => {
  const e = new Engine();
  e.ingestGift({ id: 'dup-1', user: 'أ', giftName: 'Rose', coins: 1 }, 1000);
  const second = e.ingestGift({ id: 'dup-1', user: 'أ', giftName: 'Rose', coins: 1 }, 1100);
  assert.equal(second.ok, false);
  assert.equal(e.stats.deduped, 1);
  assert.equal(e.stats.gifts, 1);
});

test('حد معدل أوامر التعليقات يمنع سبام المستخدم الواحد', () => {
  const e = new Engine();
  assert.equal(e.ingestComment({ user: 'سبامر', text: 'اقفز' }, 1000).ok, true);
  const blocked = e.ingestComment({ user: 'سبامر', text: 'اقفز' }, 1100);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'rate_limited');
  assert.equal(e.ingestComment({ user: 'آخر', text: 'اقفز' }, 1100).ok, true);
  assert.equal(e.ingestComment({ user: 'سبامر', text: 'اقفز' }, 3000).ok, true);
});

test('ربط الهدايا بالاسم والـ giftId والعملات', () => {
  const e = new Engine();
  e.updateConfig({ giftRules: [
    { id: 'x', giftId: '9999', name: '', minCoins: 0, action: 'rocket' },
    ...e.config.giftRules,
  ]});
  assert.equal(e.matchGiftRule({ giftId: '9999', giftName: 'Rose', coins: 1 }).action, 'rocket', 'الـ id يسبق الاسم');
  assert.equal(e.matchGiftRule({ giftId: '', giftName: 'rose', coins: 1 }).action, 'dance', 'الاسم دون حساسية حالة');
  assert.equal(e.matchGiftRule({ giftId: '', giftName: 'مجهولة', coins: 700 }).action, 'cinematic', 'قاعدة العملات');
  assert.equal(e.matchGiftRule({ giftId: '', giftName: 'مجهولة', coins: 3 }).action, 'heart', 'سقوط آمن');
});

test('هدية streak لا تُنفَّذ حتى تنتهي السلسلة', () => {
  const e = new Engine();
  const actions = collect(e);
  e.ingestGift({ user: 'أ', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 3, repeatEnd: false }, 1000);
  e.ingestGift({ user: 'أ', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 7, repeatEnd: false }, 1500);
  advance(e, 1600, 500);
  assert.equal(actions.length, 0, 'لا تنفيذ أثناء السلسلة');
  e.ingestGift({ user: 'أ', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 10, repeatEnd: true }, 2000);
  advance(e, 2100, 800);
  assert.equal(actions.length, 1);
  assert.equal(actions[0].repeatCount, 10);
  assert.equal(e.stats.gifts, 10);
});

test('التصويت: أصوات الجمهور تختار التحدي ويُنفَّذ الفائز', () => {
  const e = new Engine();
  const actions = collect(e);
  e.startVote(1000, 15);
  e.ingestComment({ user: 'أ', text: '2' }, 2000);
  e.ingestComment({ user: 'ب', text: 'ماء' }, 2100);
  e.ingestComment({ user: 'ج', text: 'مطرقة' }, 2200);
  e.ingestComment({ user: 'أ', text: '4' }, 2300); // صوت ثانٍ لنفس المستخدم يُرفض
  const winner = e.resolveVote(3000);
  assert.equal(winner.id, 'water');
  assert.equal(winner.votes, 2);
  advance(e, 3100, 2000);
  assert.ok(actions.some(a => a.kind === 'water'));
});

test('اللايكات تملأ الطاقة وتطلق ضربة عند الاكتمال', () => {
  const e = new Engine({ energyMax: 50 });
  const actions = collect(e);
  e.ingestLike({ user: 'أ', count: 30 }, 1000);
  assert.equal(e.energy, 30);
  const r = e.ingestLike({ user: 'ب', count: 40 }, 1100);
  assert.equal(r.blasts, 1);
  assert.equal(e.energy, 20);
  advance(e, 1200, 1000);
  assert.ok(actions.some(a => a.kind === 'energy_blast'));
});

test('مراحل الجولة: بداية → لعب → تصويت → زعيم → نتيجة → جولة جديدة', () => {
  const e = new Engine({ roundDuration: 60, bossSeconds: 15 });
  const t0 = 100000;
  e.start(t0);
  assert.equal(e.phase, 'intro');
  assert.equal(e.round, 1);
  advance(e, t0, 6000);                       // بعد المقدمة
  assert.equal(e.phase, 'play');
  advance(e, t0 + 6000, 19000);               // 40% = تصويت/مفاجأة
  assert.ok(['surprise', 'boss'].includes(e.phase) || e.voteStartedThisRound);
  assert.equal(e.voteStartedThisRound, true);
  advance(e, t0 + 25000, 21000);              // آخر 15 ثانية = زعيم
  assert.equal(e.phase, 'boss');
  assert.equal(e.boss.active, true);
  advance(e, t0 + 46000, 15000);              // انتهاء الوقت
  assert.equal(e.phase, 'result');
  advance(e, t0 + 61000, 9000);               // نتيجة ثم جولة جديدة تلقائيًا
  assert.equal(e.round, 2);
  assert.equal(e.phase, 'intro');
});

test('الهدايا تهزم أبو كرش قبل انتهاء الوقت', () => {
  const e = new Engine({ roundDuration: 180, bossSeconds: 45 });
  const actions = collect(e);
  e.start(0);
  e.spawnBoss(1000);
  assert.equal(e.boss.hp, 1500);
  for (let i = 0; i < 3; i++) e.ingestGift({ id: `big${i}`, user: 'حوت', giftName: 'Galaxy', coins: 1000, repeatCount: 1 }, 2000 + i);
  assert.equal(e.boss.hp, 0);
  assert.equal(e.boss.active, false);
  assert.equal(e.phase, 'result');
  advance(e, 2100, 3000);
  assert.ok(actions.some(a => a.kind === 'boss_defeat'));
});

test('محاكاة انقطاع/عودة اتصال مع حفظ حالة الجولة', () => {
  const e = new Engine();
  e.start(0);
  e.ingestGift({ id: 's1', user: 'أ', giftName: 'Crown', coins: 100 }, 1000);
  e.ingestLike({ count: 25 }, 1100);
  e.setTikTokStatus('disconnected', { error: 'انقطع' });
  const snap = e.snapshot();
  assert.equal(snap.energy, 25);
  const e2 = new Engine();
  e2.restore(snap);
  assert.equal(e2.energy, 25);
  assert.equal(e2.stats.coins, 100);
  assert.equal(e2.supporters.get('أ').coins, 100);
  e.setTikTokStatus('disconnected', { error: null });
  assert.equal(e.tiktok.status, 'disconnected');
  assert.notEqual(e.tiktok.status, 'connected', 'لا ادعاء اتصال دون نجاح فعلي');
});

test('إيقاف مؤقت يجمّد المؤقّت واستئناف يكمل', () => {
  const e = new Engine({ roundDuration: 180 });
  e.start(0);
  advance(e, 0, 10000);
  const before = e.state(10000).timeLeft;
  e.pause(10000);
  advance(e, 10000, 30000);
  assert.equal(e.state(40000).timeLeft, before);
  e.resume(40000);
  advance(e, 40000, 5000);
  assert.ok(e.state(45000).timeLeft < before);
});

test('حمل: 300 حدث مختلط دفعة واحدة دون انهيار وقائمة محدودة', () => {
  const e = new Engine();
  const actions = collect(e);
  const t0 = Date.now();
  for (let i = 0; i < 300; i++) {
    const kind = i % 4;
    if (kind === 0) e.ingestGift({ id: `L${i}`, user: `u${i % 40}`, giftName: 'Rose', coins: 1 }, 1000 + i);
    else if (kind === 1) e.ingestGift({ id: `L${i}`, user: `u${i % 40}`, giftName: 'Heart', coins: 5 }, 1000 + i);
    else if (kind === 2) e.ingestComment({ id: `L${i}`, user: `u${i}`, text: 'اقفز' }, 1000 + i);
    else e.ingestLike({ id: `L${i}`, user: `u${i % 40}`, count: 3 }, 1000 + i);
  }
  const ingestMs = Date.now() - t0;
  assert.ok(e.queue.length <= e.maxQueue, `القائمة ${e.queue.length} ≤ ${e.maxQueue}`);
  advance(e, 5000, 30000, 50);
  assert.equal(e.queue.length, 0, 'القائمة تُفرَّغ بالكامل مع الوقت');
  assert.ok(actions.length > 0);
  console.log(`    [حمل] استيعاب 300 حدث في ${ingestMs}ms، أفعال منفذة بعد الدمج: ${actions.length}`);
});
