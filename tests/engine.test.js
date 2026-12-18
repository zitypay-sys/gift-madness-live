// اختبارات وحدة لمحرك GIFT DISCO LIVE — node --test (زمن وهمي عبر tick)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Engine, avatarIdFor, normalizeText } from '../server/engine.js';

function collect(engine) {
  const actions = [];
  engine.on('action', a => actions.push(a));
  return actions;
}
function advance(engine, from, ms, step = 100) {
  for (let t = from; t <= from + ms; t += step) engine.tick(t);
  return from + ms;
}
const gift = (e, user, coins, now, extra = {}) =>
  e.ingestGift({ user, giftName: extra.giftName || 'Gift', coins, repeatCount: 1, ...extra }, now);

test('seed 20 لاعبًا: أسماء وavatarId ثابت متنوع وslots 0-19 ومواقع متنوعة', () => {
  const e = new Engine();
  const names = ['سارة', 'أحمد', 'نورة', 'خالد', 'ليان', 'عمر', 'ريم', 'فهد', 'منى', 'يوسف',
    'هند', 'طارق', 'دينا', 'سامي', 'رنا', 'كريم', 'مريم', 'زياد', 'لمى', 'حسن'];
  const coins = [220, 160, 120, 90, 70, 55, 40, 32, 25, 20, 15, 12, 10, 8, 6, 5, 4, 3, 2, 1];
  names.forEach((displayName, i) =>
    e.ingestGift({ id: `seed${i}`, user: `user_${i}`, displayName, giftName: 'Gift', coins: coins[i] }, 1000 + i));
  const s = e.state(2000);
  assert.equal(s.players.length, 20);
  assert.equal(new Set(s.players.map(p => p.displayName)).size, 20, 'أسماء متنوعة');
  assert.ok(new Set(s.players.map(p => p.avatarId)).size >= 8, 'avatarId متنوع');
  for (const p of s.players) {
    assert.equal(p.avatarId, avatarIdFor(p.username), 'avatarId ثابت بالـ hash');
    assert.ok(p.avatarId >= 0 && p.avatarId < 20);
    assert.ok(p.slot >= 0 && p.slot <= 19);
  }
  assert.deepEqual(s.players.map(p => p.slot), [...Array(20).keys()], 'slots مرتبة بالترتيب');
  assert.deepEqual(s.players.map(p => p.rank), [...Array(20).keys()].map(i => i + 1));
  const locs = new Set(s.players.map(p => p.location));
  assert.ok(locs.has('stage') && locs.has('front') && locs.has('dancefloor'), `مواقع: ${[...locs]}`);
  assert.equal(s.topSupporter.username, 'user_0');
  assert.equal(s.players[0].levelName, 'STAR');
});

test('Top20: دخول = welcome، وخروج بعد grace لا فورًا، وعودة تلغي الخروج', () => {
  const e = new Engine({ graceSeconds: 10 });
  const actions = collect(e);
  for (let i = 0; i < 20; i++) gift(e, `u${i}`, 100 - i, 1000 + i); // نقاط متناقصة
  advance(e, 2000, 3000);
  assert.equal(actions.filter(a => a.kind === 'welcome').length, 20);

  // لاعب جديد يتجاوز الأخير (u19) فيدخل، وu19 يبقى معروضًا فترة grace
  gift(e, 'newcomer', 85, 6000); // 870 نقطة > u19 (830)
  let s = e.state(6000);
  assert.ok(s.players.some(p => p.username === 'newcomer'), 'الداخل ظاهر');
  assert.ok(s.players.some(p => p.username === 'u19' && p.stageStatus === 'exiting'), 'الخارج في grace');
  advance(e, 6000, 3000);
  assert.ok(actions.some(a => a.kind === 'welcome' && a.user === 'newcomer'));
  assert.ok(!actions.some(a => a.kind === 'exit'), 'لا exit قبل انتهاء grace');

  // u19 يعود بهدية كبيرة قبل انتهاء المهلة: لا exit ولا welcome مكرر
  gift(e, 'u19', 200, 9500);
  advance(e, 9500, 12000); // تتجاوز مهلة grace الأصلية
  assert.ok(!actions.some(a => a.kind === 'exit' && a.user === 'u19'), 'العودة ألغت الخروج');
  s = e.state(21500);
  assert.ok(s.players.some(p => p.username === 'u19'));
});

test('خروج فعلي بعد grace + exit action، واللاعب محفوظ في الكل', () => {
  const e = new Engine({ graceSeconds: 5 });
  const actions = collect(e);
  for (let i = 0; i < 20; i++) gift(e, `u${i}`, 100 - i, 1000 + i);
  gift(e, 'newcomer', 85, 2000); // u19 يخرج من Top20
  advance(e, 2000, 4000);
  assert.ok(e.state(6000).players.some(p => p.username === 'u19'), 'لسه في grace');
  advance(e, 6000, 4000); // بعد 5 ثوانٍ من الخروج
  assert.ok(actions.some(a => a.kind === 'exit' && a.user === 'u19'));
  const s = e.state(10000);
  assert.equal(s.players.length, 20);
  assert.ok(!s.players.some(p => p.username === 'u19'));
  assert.equal(s.totalPlayers, 21, 'كل المتفاعلين محفوظون');
});

test('النجم على المسرح لا يُقطع حتى لو سقط من Top20', () => {
  const e = new Engine({ graceSeconds: 1, starSeconds: 30 });
  const actions = collect(e);
  gift(e, 'star_user', 160, 1000); // 1620 نقطة = STAR ويصعد المسرح
  assert.equal(e.star.username, 'star_user');
  for (let i = 0; i < 20; i++) gift(e, `big${i}`, 300, 2000 + i); // يدفعونه خارج Top20
  advance(e, 3000, 10000); // grace انتهت من زمان لكن عرضه لم ينتهِ
  const s = e.state(13000);
  assert.ok(s.players.some(p => p.username === 'star_user' && p.location === 'stage'), 'باقي على المسرح');
  assert.ok(!actions.some(a => a.kind === 'exit' && a.user === 'star_user'));
  advance(e, 13000, 25000); // ينتهي العرض (30ث من 1000) + grace
  assert.ok(actions.some(a => a.kind === 'exit' && a.user === 'star_user'), 'يخرج بعد انتهاء عرضه');
});

test('مستويات 1-6 حتى SUPERSTAR وحجم يكبر وطابور نجم واحد فقط نشط', () => {
  const e = new Engine({ starSeconds: 10 });
  const actions = collect(e);
  gift(e, 'a', 1, 1000);                       // 30 نقطة GUEST
  assert.equal(e.players.get('a').level, 1);
  gift(e, 'a', 5, 1100);                       // +70 = 100 ACTIVE
  assert.equal(e.players.get('a').level, 2);
  gift(e, 'a', 20, 1200);                      // +220 = 320 DANCER
  assert.equal(e.players.get('a').level, 3);
  gift(e, 'a', 50, 1300);                      // +520 = 840 VIP
  assert.equal(e.players.get('a').level, 4);
  gift(e, 'a', 100, 1400);                     // +1020 = 1860 STAR
  assert.equal(e.players.get('a').level, 5);
  assert.equal(e.star.username, 'a');
  gift(e, 'b', 200, 1500);                     // STAR ثانٍ يُطابَر
  gift(e, 'c', 500, 1600);                     // SUPERSTAR يُطابَر أيضًا
  assert.equal(e.players.get('c').level, 6);
  assert.equal(e.star.username, 'a', 'نجم واحد فقط نشط');
  assert.deepEqual(e.state(1600).starQueue, ['b', 'c']);
  const sizes = e.state(1600).players.map(p => [p.level, p.size]);
  assert.ok(sizes.find(([l]) => l === 6)[1] > sizes.find(([l]) => l === 5)[1], 'الحجم يكبر مع المستوى');
  advance(e, 1600, 11000);                     // ينتهي عرض a فيصعد b
  assert.equal(e.star.username, 'b');
  advance(e, 12600, 11000);                    // ثم c مع mic لأنه SUPERSTAR
  assert.equal(e.star.username, 'c');
  assert.ok(actions.some(x => x.kind === 'stage' && x.user === 'c'));
  assert.ok(actions.some(x => x.kind === 'mic' && x.user === 'c'), 'SUPERSTAR يمسك المايك');
  assert.ok(actions.filter(x => x.kind === 'levelup' && x.user === 'a').length >= 4);
});

test('نقاط هدية بالعملات وقاعدة مخصصة (giftId > name > minCoins)', () => {
  const e = new Engine();
  const r1 = gift(e, 'u', 10, 1000); // 20 + 10*10 = 120
  assert.equal(r1.points, 120);
  e.updateConfig({ giftRules: [
    { id: 'x', giftId: '9999', name: '', minCoins: 0, points: 777, effect: 'spotlight' },
    { id: 'y', giftId: '', name: 'Rose', minCoins: 0, points: 33, effect: 'dance' },
    { id: 'z', giftId: '', name: '', minCoins: 100, points: null, effect: 'celebrate' },
  ]});
  assert.equal(e.matchGiftRule({ giftId: '9999', giftName: 'Rose', coins: 1 }).id, 'x', 'id يسبق الاسم');
  assert.equal(e.matchGiftRule({ giftId: '', giftName: 'rose', coins: 1 }).id, 'y', 'الاسم دون حساسية حالة');
  assert.equal(e.matchGiftRule({ giftId: '', giftName: 'مجهولة', coins: 150 }).id, 'z', 'قاعدة العملات');
  const r2 = e.ingestGift({ user: 'u', giftName: 'Rose', giftId: '9999', coins: 1, repeatCount: 2 }, 2000);
  assert.equal(r2.points, 777 * 2, 'نقاط القاعدة × التكرار');
  assert.equal(r2.action, 'spotlight');
  const r3 = e.ingestGift({ user: 'v', giftName: 'Rose', coins: 1 }, 2100);
  assert.equal(r3.points, 33);
  const s = e.state(2200);
  assert.equal(s.recentGifts[0].user, 'v');
  assert.equal(s.stats.coins, 10 + 2 + 1);
});

test('dedup وstreak: لا تنفيذ حتى repeatEnd', () => {
  const e = new Engine();
  const actions = collect(e);
  gift(e, 'u', 1, 1000, { id: 'dup-1', giftName: 'Rose' });
  const second = gift(e, 'u', 1, 1100, { id: 'dup-1', giftName: 'Rose' });
  assert.equal(second.ok, false);
  assert.equal(e.stats.deduped, 1);
  assert.equal(e.stats.gifts, 1);

  e.ingestGift({ user: 'w', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 3, repeatEnd: false }, 2000);
  e.ingestGift({ user: 'w', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 7, repeatEnd: false }, 2500);
  advance(e, 2600, 500);
  assert.equal(e.stats.gifts, 1, 'لا نقاط أثناء السلسلة');
  e.ingestGift({ user: 'w', giftName: 'Rose', giftId: '5655', coins: 1, repeatCount: 10, repeatEnd: true }, 3200);
  assert.equal(e.stats.gifts, 11);
  assert.equal(e.players.get('w').score, 30 * 10);
  advance(e, 3300, 2000);
  assert.ok(actions.some(a => a.kind === 'dance' && a.user === 'w' && a.repeatCount === 10));
});

test('20 هدية متتابعة ومتزامنة دون تجميد: queue محدود ودمج وcombo', () => {
  const e = new Engine();
  const actions = collect(e);
  for (let i = 0; i < 20; i++) {
    e.ingestGift({ id: `r${i}`, user: 'ahmed', giftName: 'Rose', coins: 1 }, 1000 + i * 30);
  }
  assert.equal(e.queue.filter(a => a.kind === 'dance' && a.user === 'ahmed').length, 1, '20 وردة = رقص واحد مدمج');
  assert.ok(e.queue.length <= 8, `queue صغيرة: ${e.queue.length}`);
  assert.equal(e.players.get('ahmed').comboCount, 20);
  // متزامنة من 30 مستخدمًا في نفس اللحظة
  for (let i = 0; i < 30; i++) {
    e.ingestGift({ id: `sim${i}`, user: `sim${i}`, giftName: i % 3 ? 'Gift' : 'Crown', coins: 10 + i }, 2000);
  }
  assert.ok(e.queue.length <= e.maxQueue, `queue ${e.queue.length} ≤ 80`);
  advance(e, 2000, 20000, 50);
  assert.equal(e.queue.length, 0, 'القائمة تُفرَّغ');
  assert.ok(actions.some(a => a.kind === 'combo' && a.user === 'ahmed'));
  const dances = actions.filter(a => a.kind === 'dance' && a.user === 'ahmed');
  assert.ok(dances.length >= 1 && dances.length <= 3, `رقصات أحمد ${dances.length} لا 20`);
  assert.equal(e.stats.gifts, 50);
});

test('حمل: 500 حدث مختلط وقائمة محدودة وتفريغ كامل', () => {
  const e = new Engine();
  const t0 = Date.now();
  for (let i = 0; i < 500; i++) {
    const k = i % 5;
    if (k === 0) e.ingestGift({ id: `L${i}`, user: `u${i % 60}`, giftName: 'Rose', coins: 1 }, 1000 + i);
    else if (k === 1) e.ingestGift({ id: `L${i}`, user: `u${i % 60}`, giftName: 'Crown', coins: 100 }, 1000 + i);
    else if (k === 2) e.ingestComment({ id: `L${i}`, user: `c${i}`, text: 'ارقص' }, 1000 + i);
    else if (k === 3) e.ingestLike({ id: `L${i}`, user: `u${i % 60}`, count: 5 }, 1000 + i);
    else e.ingestFollow({ id: `L${i}`, user: `f${i}` }, 1000 + i);
  }
  assert.ok(e.queue.length <= 80, `queue=${e.queue.length}`);
  advance(e, 5000, 60000, 50);
  assert.equal(e.queue.length, 0);
  console.log(`    [حمل] 500 حدث في ${Date.now() - t0}ms، لاعبون=${e.players.size}، dropped=${e.stats.dropped}`);
});

test('أوامر عربية/إنجليزية مع normalize وrate limit وسقف نقاط مجانية', () => {
  const e = new Engine();
  const actions = collect(e);
  assert.equal(normalizeText('إِرْقَصْ'), 'ارقص');
  assert.equal(e.ingestComment({ user: 'a', text: 'إرقص يا نجم' }, 1000).action, 'dance');
  assert.equal(e.ingestComment({ user: 'b', text: 'يمين' }, 1000).action, 'right');
  assert.equal(e.ingestComment({ user: 'c', text: 'شمال' }, 1000).action, 'left');
  assert.equal(e.ingestComment({ user: 'd', text: 'اقفز' }, 1000).action, 'jump');
  assert.equal(e.ingestComment({ user: 'e', text: 'dance' }, 1000).action, 'dance');
  // rate limit لنفس المستخدم
  const blocked = e.ingestComment({ user: 'a', text: 'ارقص' }, 1100);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'rate_limited');
  assert.equal(e.stats.rateLimited, 1);
  // مايك دون مستوى كافٍ = إشعار لا مسرح
  assert.equal(e.ingestComment({ user: 'f', text: 'امسك المايك' }, 1000).action, 'mic');
  assert.equal(e.star, null);
  advance(e, 2000, 3000);
  assert.ok(actions.some(a => a.kind === 'toast' && a.user === 'f'));
  assert.ok(actions.some(a => a.kind === 'move' && a.direction === 'right'));
  assert.ok(actions.some(a => a.kind === 'jump'));
  // تعليق عادي = نقاط صغيرة
  const before = e.players.get('g')?.score || 0;
  const r = e.ingestComment({ user: 'g', text: 'أهلًا بالجميع' }, 6000);
  assert.equal(r.known, false);
  assert.equal(e.players.get('g').score, before + 5);
  // سقف مجاني/دقيقة: 1000 لايك لا تتجاوز 120 نقطة
  e.ingestLike({ user: 'h', count: 1000 }, 7000);
  assert.equal(e.players.get('h').likeScore, 120);
  assert.equal(e.stats.likes, 1000);
});

test('تصويت: بدء وأصوات برقم/اسم وحسم يطبق الإضاءة', () => {
  const e = new Engine();
  const actions = collect(e);
  e.startVote('lighting', 1000, 15);
  assert.equal(e.state(1000).vote.active, true);
  assert.equal(e.state(1000).vote.options.length, 4);
  e.ingestComment({ user: 'a', text: '2' }, 2000);        // ذهبي برقم
  e.ingestComment({ user: 'b', text: 'ذهبي' }, 2100);     // ذهبي باسم
  e.ingestComment({ user: 'c', text: 'بنفسجي' }, 2200);
  e.ingestVote('a', 'blue', 2300);                          // صوت ثانٍ يُرفض
  assert.equal(e.stats.votes, 3);
  const winner = e.resolveVote(3000);
  assert.equal(winner.id, 'gold');
  assert.equal(e.lighting.color, 'gold', 'طُبّق لون الإضاءة الفائز');
  advance(e, 3100, 3000);
  assert.ok(actions.some(a => a.kind === 'vote_start'));
  assert.ok(actions.some(a => a.kind === 'vote_end' && a.winner.id === 'gold'));
  assert.ok(actions.some(a => a.kind === 'lighting' && a.color === 'gold'));
  // حسم تلقائي بالـ tick
  e.startVote('music', 10000, 5);
  e.ingestVote('x', 'arabic', 10100);
  advance(e, 10100, 6000);
  assert.equal(e.vote.active, false);
  assert.equal(e.musicTrack, 'arabic');
});

test('Dance Battle كاملة: countdown→perform→vote→result وفائز وبونص وسجل', () => {
  const e = new Engine({ battleDuration: 5, battleBonus: 300 });
  const actions = collect(e);
  gift(e, 'sara', 100, 1000, { displayName: 'سارة' });
  gift(e, 'ahmed', 90, 1100, { displayName: 'أحمد' });
  gift(e, 'noura', 10, 1200, { displayName: 'نورة' });
  const b = e.startBattle(null, null, 2000);
  assert.equal(b.a, 'sara');
  assert.equal(b.b, 'ahmed');
  assert.equal(e.battle.phase, 'countdown');
  advance(e, 2000, 3100);
  assert.equal(e.battle.phase, 'perform');
  advance(e, 5100, 5100);
  assert.equal(e.battle.phase, 'vote');
  // تصويت الجمهور بأسماء المتنافسين في التعليقات + ingestVote
  e.ingestComment({ user: 'noura', text: 'سارة' }, 10300);
  e.ingestComment({ user: 'v1', text: 'أحمد' }, 10400);
  e.ingestVote('v2', 'sara', 10500);
  e.ingestVote('v2', 'ahmed', 10600); // مكرر يُرفض
  assert.deepEqual(e.battle.votes, { a: 2, b: 1 });
  const saraBefore = e.players.get('sara').score;
  advance(e, 10700, 6000); // نهاية تصويت (5ث) → نتيجة
  assert.equal(e.battle.phase, 'result');
  assert.equal(e.battle.winner, 'sara');
  assert.equal(e.players.get('sara').score, saraBefore + 300, 'بونص الفائز');
  assert.equal(e.winners[0].username, 'sara');
  advance(e, 16700, 6000);
  assert.equal(e.battle.active, false);
  assert.ok(actions.some(a => a.kind === 'battle_start'));
  assert.ok(actions.some(a => a.kind === 'battle_end' && a.winner === 'sara'));
});

test('كاميرا: يدوية توقف auto، وauto تتنقل كل ~18ث وأولوية النجم', () => {
  const e = new Engine({ cameraAuto: true, starSeconds: 10 });
  e.tick(1000); // خط أساس
  assert.equal(e.camera.mode, 'club');
  e.tick(1000 + 18000);
  assert.equal(e.camera.mode, 'dancefloor', 'تنقّل تلقائي بعد 18ث');
  e.tick(1000 + 36000);
  assert.equal(e.camera.mode, 'dj');
  // نجم يأخذ الأولوية فورًا
  gift(e, 'star1', 200, 40000);
  assert.equal(e.camera.mode, 'star');
  advance(e, 40000, 11000); // ينتهي العرض فتعود الكاميرا
  assert.notEqual(e.camera.mode, 'star');
  // يدوي
  e.setCamera('crowd', 60000);
  assert.equal(e.camera.mode, 'crowd');
  assert.equal(e.camera.auto, false, 'التحكم اليدوي يوقف auto');
  e.tick(60000 + 60000);
  assert.equal(e.camera.mode, 'crowd', 'لا تنقّل بعد إيقاف auto');
});

test('جولات: start/pause/resume ونهاية تلقائية لجولة جديدة والنقاط تبقى وreset يصفر', () => {
  const e = new Engine({ roundDuration: 30 });
  e.start(0);
  assert.equal(e.round, 1);
  assert.equal(e.phase, 'playing');
  gift(e, 'u', 10, 1000);
  const score = e.players.get('u').score;
  e.pause(5000);
  const left = e.state(5000).timeLeft;
  advance(e, 5000, 20000);
  assert.equal(e.state(25000).timeLeft, left, 'المؤقّت مجمّد أثناء الإيقاف');
  e.resume(25000);
  advance(e, 25000, 26000); // تنتهي الجولة (30ث لعب) → result
  assert.equal(e.phase, 'result');
  advance(e, 51000, 9000);  // نتيجة 8ث → جولة 2
  assert.equal(e.round, 2);
  assert.equal(e.phase, 'playing');
  assert.equal(e.players.get('u').score, score, 'النقاط تبقى بين الجولات');
  e.reset(70000);
  assert.equal(e.players.size, 0);
  assert.equal(e.round, 0);
  assert.equal(e.stats.gifts, 0);
});

test('disconnect/reconnect حالة صادقة + snapshot/restore', () => {
  const e = new Engine();
  e.start(0);
  gift(e, 'u', 100, 1000, { displayName: 'سارة' });
  e.setTikTokStatus('disconnected', { error: 'انقطع' });
  assert.equal(e.state(2000).tiktok.status, 'disconnected');
  assert.equal(e.state(2000).tiktok.firstRealEventAt, null, 'لا ادعاء حدث حقيقي');
  const snap = e.snapshot();
  const e2 = new Engine();
  e2.restore(snap);
  assert.equal(e2.players.get('u').score, e.players.get('u').score);
  assert.equal(e2.state(3000).players.length, 1);
  assert.equal(e2.stats.coins, 100);
  e.markRealEvent(5000);
  assert.equal(e.tiktok.firstRealEventAt, 5000);
  e.setTikTokStatus('disconnected', { error: null });
  assert.notEqual(e.tiktok.status, 'connected');
});

test('عقد state كامل الحقول', () => {
  const e = new Engine();
  e.start(1000);
  gift(e, 'u', 10, 1100);
  const s = e.state(1200);
  for (const k of ['running', 'paused', 'round', 'phase', 'timeLeft', 'roundDuration', 'config',
    'camera', 'lighting', 'players', 'topSupporter', 'recentGifts', 'vote', 'battle',
    'star', 'starQueue', 'stats', 'queueLength', 'eventsPerSec', 'tiktok', 'log']) {
    assert.ok(k in s, `حقل ${k}`);
  }
  for (const k of ['thresholds', 'points', 'giftRules', 'roundDuration', 'battleDuration',
    'graceSeconds', 'lang', 'volume', 'music', 'muted', 'tiktokUsername', 'cameraAuto', 'battleBonus']) {
    assert.ok(k in s.config, `config.${k}`);
  }
  assert.deepEqual(s.config.thresholds, [0, 50, 200, 600, 1500, 4000]);
  assert.equal(s.config.roundDuration, 300);
  assert.equal(s.config.tiktokUsername, 'fareselkersh');
  for (const k of ['username', 'displayName', 'avatarId', 'score', 'giftScore', 'commentScore',
    'likeScore', 'rank', 'level', 'levelName', 'size', 'animation', 'location', 'slot',
    'stageStatus', 'combo']) {
    assert.ok(k in s.players[0], `player.${k}`);
  }
  for (const k of ['gifts', 'coins', 'comments', 'likes', 'follows', 'shares', 'votes',
    'events', 'deduped', 'rateLimited', 'dropped']) {
    assert.ok(k in s.stats, `stats.${k}`);
  }
  assert.equal(s.recentGifts[0].demo, false);
});
