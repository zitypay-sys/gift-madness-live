// GIFT MADNESS LIVE — محرك الأحداث والجولات (مستقل عن TikTok وعن الواجهة)
// السيرفر هو مصدر الحقيقة: المؤقّت، المرحلة، صحة الزعيم، الطاقة، التصويت.
import { EventEmitter } from 'node:events';

export const ACTIONS = [
  'dance', 'heart', 'celebrate', 'surprise', 'king', 'cinematic',
  'move_left', 'move_right', 'jump', 'rescue',
  'hammer', 'water', 'banana', 'rocket', 'portal', 'energy_blast',
];

export const DEFAULT_CONFIG = {
  roundDuration: 180,        // ثوانٍ (3 دقائق)
  bossSeconds: 45,           // الزعيم في آخر 45 ثانية
  energyMax: 100,            // لايكات لملء عداد الطاقة
  energyPerLike: 1,
  arena: 'candy',            // candy | night | desert
  character: { name: 'فلفل', color: '#e53935' },
  volume: 0.7,
  music: true,
  muted: false,
  lang: 'ar',
  tiktokUsername: 'fareselkersh',
  giftRules: [
    { id: 'r-rose',    giftId: '', name: 'Rose',    minCoins: 0,   action: 'dance' },
    { id: 'r-heart',   giftId: '', name: 'Heart',   minCoins: 0,   action: 'heart' },
    { id: 'r-heartme', giftId: '', name: 'Heart Me',minCoins: 0,   action: 'heart' },
    { id: 'r-tiktok',  giftId: '', name: 'TikTok',  minCoins: 0,   action: 'celebrate' },
    { id: 'r-gift',    giftId: '', name: 'Gift',    minCoins: 0,   action: 'surprise' },
    { id: 'r-crown',   giftId: '', name: 'Crown',   minCoins: 0,   action: 'king' },
    { id: 'r-whale',   giftId: '', name: '',        minCoins: 500, action: 'cinematic' },
    { id: 'r-big',     giftId: '', name: '',        minCoins: 100, action: 'king' },
    { id: 'r-mid',     giftId: '', name: '',        minCoins: 50,  action: 'celebrate' },
    { id: 'r-small',   giftId: '', name: '',        minCoins: 10,  action: 'surprise' },
    { id: 'r-any',     giftId: '', name: '',        minCoins: 1,   action: 'heart' },
  ],
};

const PRIORITY = {
  cinematic: 95, king: 90, boss_spawn: 88, boss_defeat: 88, boss_win: 88,
  energy_blast: 75, celebrate: 60, surprise: 58, dance: 55, heart: 52,
  hammer: 50, water: 50, banana: 50, rocket: 50, rescue: 48, portal: 45,
  jump: 30, move_left: 28, move_right: 28,
};

const COMMANDS = [
  { action: 'rescue',     words: ['انقذ فلفل', 'انقذ', 'rescue', 'save'] },
  { action: 'move_right', words: ['يمين', 'right'] },
  { action: 'move_left',  words: ['شمال', 'يسار', 'left'] },
  { action: 'jump',       words: ['اقفز', 'قفز', 'نط', 'jump'] },
  { action: 'dance',      words: ['ارقص', 'رقص', 'dance'] },
];

export const VOTE_OPTIONS = [
  { id: 'hammer', label: 'المطرقة 🔨', words: ['مطرقه', 'مطرقة', 'hammer', '1'] },
  { id: 'water',  label: 'دلو الماء 🪣', words: ['ماء', 'مياه', 'water', '2'] },
  { id: 'banana', label: 'قشر الموز 🍌', words: ['موز', 'banana', '3'] },
  { id: 'rocket', label: 'الصاروخ 🚀', words: ['صاروخ', 'rocket', '4'] },
];

export function normalizeText(s = '') {
  return String(s)
    .replace(/[\u064B-\u0652\u0640]/g, '')          // تشكيل وتطويل
    .replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .trim().toLowerCase();
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Engine extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = structuredClone(DEFAULT_CONFIG);
    this.updateConfig(config, true);
    this.running = false;
    this.paused = false;
    this.phase = 'idle';           // idle|intro|play|surprise|boss|result
    this.round = 0;
    this.startAt = 0;
    this.pauseAt = 0;
    this.pausedAccum = 0;
    this.resultUntil = 0;
    this.resultText = '';
    this.energy = 0;
    this.boss = { active: false, hp: 0, maxHp: 1500, mood: 'idle' };
    this.vote = { active: false, options: [], endsAt: 0, voters: new Set() };
    this.voteStartedThisRound = false;
    this.queue = [];               // أفعال بانتظار التنفيذ (محدودة + مدمجة)
    this.maxQueue = 60;
    this.lastDispatchAt = 0;
    this.dispatchIntervalMs = 300;
    this.combo = { count: 0, label: '', lastAt: 0 };
    this.supporters = new Map();
    this.recentEvents = [];
    this.stats = { gifts: 0, coins: 0, comments: 0, likes: 0, unknownComments: 0, deduped: 0, rateLimited: 0, dropped: 0, votes: 0 };
    this.seenIds = new Map();      // dedup LRU
    this.lastCommandAt = new Map();// rate limit لكل مستخدم
    this.pendingStreaks = new Map();
    this.tiktok = { status: 'disconnected', username: this.config.tiktokUsername, lastEventAt: null, error: null, firstRealEventAt: null };
    this.fps = 0;
  }

  // ---------- إعدادات ----------
  updateConfig(patch = {}, silent = false) {
    const c = this.config;
    if (patch.roundDuration != null) c.roundDuration = clamp(+patch.roundDuration || 180, 15, 3600);
    if (patch.bossSeconds != null) c.bossSeconds = clamp(+patch.bossSeconds || 45, 5, 600);
    if (patch.energyMax != null) c.energyMax = clamp(+patch.energyMax || 100, 5, 100000);
    if (patch.energyPerLike != null) c.energyPerLike = clamp(+patch.energyPerLike || 1, 0.01, 100);
    if (['candy', 'night', 'desert'].includes(patch.arena)) c.arena = patch.arena;
    if (patch.character) {
      if (patch.character.name) c.character.name = String(patch.character.name).slice(0, 30);
      if (/^#[0-9a-fA-F]{6}$/.test(patch.character.color || '')) c.character.color = patch.character.color;
    }
    if (patch.volume != null) c.volume = clamp(+patch.volume, 0, 1);
    if (patch.music != null) c.music = !!patch.music;
    if (patch.muted != null) c.muted = !!patch.muted;
    if (['ar', 'en'].includes(patch.lang)) c.lang = patch.lang;
    if (patch.tiktokUsername != null) { c.tiktokUsername = String(patch.tiktokUsername).replace(/^@/, '').slice(0, 60); if (this.tiktok) this.tiktok.username = c.tiktokUsername; }
    if (Array.isArray(patch.giftRules)) {
      c.giftRules = patch.giftRules.slice(0, 100).map((r, i) => ({
        id: String(r.id || `rule-${i}`),
        giftId: String(r.giftId ?? ''),
        name: String(r.name ?? ''),
        minCoins: Math.max(0, +r.minCoins || 0),
        action: ACTIONS.includes(r.action) ? r.action : 'heart',
      }));
    }
    if (!silent) this.emit('config', c);
    return c;
  }

  // ---------- سجل ----------
  log(type, user, text, extra = {}) {
    const entry = { ts: Date.now(), type, user: user || '', text, ...extra };
    this.recentEvents.unshift(entry);
    if (this.recentEvents.length > 80) this.recentEvents.length = 80;
    this.emit('event', entry);
    return entry;
  }

  // ---------- dedup ----------
  isDuplicate(id) {
    if (!id) return false;
    const key = String(id);
    if (this.seenIds.has(key)) { this.stats.deduped++; return true; }
    this.seenIds.set(key, Date.now());
    if (this.seenIds.size > 2000) { // LRU بسيط: احذف الأقدم
      const it = this.seenIds.keys();
      for (let i = 0; i < 500; i++) this.seenIds.delete(it.next().value);
    }
    return false;
  }

  // ---------- قائمة الأفعال ----------
  enqueue(action, now = Date.now()) {
    action.priority = PRIORITY[action.kind] ?? 40;
    action.ts = now;
    // دمج المتكرر من نفس النوع: 20 وردة = رقص ممتد + كومبو، لا 20 أنيميشن
    const existing = this.queue.find(a => a.kind === action.kind && now - a.ts < 4000);
    if (existing && !['boss_spawn', 'boss_defeat', 'boss_win'].includes(action.kind)) {
      existing.repeatCount = (existing.repeatCount || 1) + (action.repeatCount || 1);
      existing.coins = (existing.coins || 0) + (action.coins || 0);
      existing.duration = Math.min(20, (existing.duration || 3) + Math.min(2, (action.repeatCount || 1) * 0.4));
      if (action.user && !existing.users.includes(action.user)) existing.users.push(action.user);
      existing.ts = now;
      return existing;
    }
    action.users = action.user ? [action.user] : [];
    if (this.queue.length >= this.maxQueue) {
      // أسقط الأقل أولوية إن كان الجديد أهم، وإلا تجاهل الجديد
      let minIdx = 0;
      this.queue.forEach((a, i) => { if (a.priority < this.queue[minIdx].priority) minIdx = i; });
      if (action.priority > this.queue[minIdx].priority) this.queue.splice(minIdx, 1);
      else { this.stats.dropped++; return null; }
    }
    this.queue.push(action);
    this.queue.sort((a, b) => b.priority - a.priority || a.ts - b.ts);
    return action;
  }

  dispatchDue(now) {
    if (!this.queue.length) return [];
    if (now - this.lastDispatchAt < this.dispatchIntervalMs) return [];
    const action = this.queue.shift();
    this.lastDispatchAt = now;
    this.emit('action', action);
    return [action];
  }

  manualEffect(kind, now = Date.now()) {
    if (!ACTIONS.includes(kind)) return null;
    const a = this.enqueue({ kind, user: 'المشرف', label: 'مؤثر يدوي', duration: kind === 'dance' ? 5 : 3 }, now);
    this.log('manual', 'المشرف', `تشغيل مؤثر: ${kind}`);
    return a;
  }

  // ---------- ربط الهدايا ----------
  matchGiftRule({ giftId, giftName, coins }) {
    const rules = this.config.giftRules;
    if (giftId) {
      const byId = rules.find(r => r.giftId && String(r.giftId) === String(giftId));
      if (byId) return byId;
    }
    if (giftName) {
      const n = String(giftName).trim().toLowerCase();
      const byName = rules.find(r => r.name && r.name.trim().toLowerCase() === n);
      if (byName) return byName;
    }
    const coinRules = rules.filter(r => !r.giftId && !r.name && coins >= r.minCoins)
      .sort((a, b) => b.minCoins - a.minCoins);
    return coinRules[0] || { action: 'heart' };
  }

  // ---------- استقبال الهدايا ----------
  ingestGift(ev = {}, now = Date.now()) {
    const user = String(ev.user || 'مشاهد');
    const giftName = String(ev.giftName || 'Gift');
    const giftId = ev.giftId != null ? String(ev.giftId) : '';
    const coins = Math.max(0, +ev.coins || 0);
    const repeatCount = Math.max(1, +ev.repeatCount || 1);

    if (this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };

    // هدايا streak: لا ننفّذ حتى تنتهي السلسلة (repeatEnd) أو تنتهي مهلتها
    if (ev.repeatEnd === false) {
      const key = `${user}|${giftId || giftName}`;
      const prev = this.pendingStreaks.get(key);
      this.pendingStreaks.set(key, {
        user, giftName, giftId, coins,
        repeatCount: Math.max(repeatCount, prev?.repeatCount || 0),
        lastAt: now,
      });
      this.bumpCombo(repeatCount, giftName, now);
      return { ok: true, streaking: true };
    }
    return this.finalizeGift({ user, giftName, giftId, coins, repeatCount }, now);
  }

  finalizeGift({ user, giftName, giftId, coins, repeatCount }, now = Date.now()) {
    const totalCoins = coins * repeatCount;
    this.stats.gifts += repeatCount;
    this.stats.coins += totalCoins;
    const sup = this.supporters.get(user) || { user, coins: 0, gifts: 0 };
    sup.coins += totalCoins; sup.gifts += repeatCount;
    this.supporters.set(user, sup);
    this.bumpCombo(repeatCount, giftName, now);

    const rule = this.matchGiftRule({ giftId, giftName, coins });
    const duration = rule.action === 'dance'
      ? Math.min(20, 5 + Math.max(0, repeatCount - 1) * 0.5)
      : 3;
    const action = this.enqueue({
      kind: rule.action, user, giftName, giftId, coins: totalCoins,
      repeatCount, duration,
      label: `${user} أرسل ${giftName}${repeatCount > 1 ? ` ×${repeatCount}` : ''}`,
    }, now);
    this.log('gift', user, `${giftName} ×${repeatCount} (${totalCoins} عملة) → ${rule.action}`,
      { giftId, giftName, coins: totalCoins, repeatCount });
    if (this.boss.active) this.damageBoss(Math.min(600, Math.max(2, totalCoins * 2)), user, now); // سقف لضربة الهدية الواحدة
    return { ok: true, action: rule.action, queued: !!action };
  }

  bumpCombo(n, label, now) {
    if (now - this.combo.lastAt > 6000) this.combo.count = 0;
    this.combo.count += n;
    this.combo.label = label;
    this.combo.lastAt = now;
  }

  flushStreaks(now) {
    for (const [key, s] of this.pendingStreaks) {
      if (now - s.lastAt > 4000) {
        this.pendingStreaks.delete(key);
        this.finalizeGift(s, now);
      }
    }
  }

  // ---------- التعليقات ----------
  ingestComment(ev = {}, now = Date.now()) {
    const user = String(ev.user || 'مشاهد');
    const text = String(ev.text || '').slice(0, 200);
    if (this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };
    this.stats.comments++;
    const norm = normalizeText(text);

    // تصويت أولًا أثناء التصويت
    if (this.vote.active) {
      const opt = VOTE_OPTIONS.find(o => o.words.some(w => norm === normalizeText(w) || norm.split(/\s+/).includes(normalizeText(w))));
      if (opt) {
        if (this.vote.voters.has(user)) return { ok: true, vote: 'already' };
        this.vote.voters.add(user);
        this.vote.options.find(o => o.id === opt.id).votes++;
        this.stats.votes++;
        this.log('vote', user, `صوّت لـ ${opt.label}`);
        return { ok: true, vote: opt.id };
      }
    }

    const cmd = COMMANDS.find(c => c.words.some(w => norm.includes(normalizeText(w))));
    if (!cmd) {
      this.stats.unknownComments++;
      this.log('comment', user, text);
      return { ok: true, known: false };
    }
    // حد معدل لكل مستخدم
    const last = this.lastCommandAt.get(user);
    if (last !== undefined && now - last < 1200) {
      this.stats.rateLimited++;
      return { ok: false, reason: 'rate_limited' };
    }
    this.lastCommandAt.set(user, now);
    if (this.lastCommandAt.size > 5000) this.lastCommandAt.clear();
    if (cmd.action === 'rescue') this.energy = Math.min(this.config.energyMax, this.energy + 20);
    this.enqueue({ kind: cmd.action, user, label: `${user}: ${text}`, duration: cmd.action === 'dance' ? 5 : 2 }, now);
    this.log('command', user, `${text} → ${cmd.action}`);
    return { ok: true, known: true, action: cmd.action };
  }

  // ---------- اللايكات ----------
  ingestLike(ev = {}, now = Date.now()) {
    if (this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };
    const count = clamp(+ev.count || 1, 1, 100000);
    this.stats.likes += count;
    this.energy += count * this.config.energyPerLike;
    let blasts = 0;
    while (this.energy >= this.config.energyMax) {
      this.energy -= this.config.energyMax;
      blasts++;
      this.enqueue({ kind: 'energy_blast', user: ev.user || 'الجمهور', label: 'طاقة اللايكات اكتملت! ⚡', duration: 3 }, now);
      if (this.boss.active) this.damageBoss(60, 'طاقة الجمهور', now);
      if (blasts > 5) { this.energy = Math.min(this.energy, this.config.energyMax - 1); break; }
    }
    if (blasts) this.log('like', ev.user || '', `اكتمل عداد الطاقة ×${blasts}`);
    return { ok: true, energy: this.energy, blasts };
  }

  // ---------- التصويت ----------
  startVote(now = Date.now(), seconds = 15) {
    this.vote = {
      active: true,
      options: VOTE_OPTIONS.map(o => ({ id: o.id, label: o.label, votes: 0 })),
      endsAt: now + seconds * 1000,
      voters: new Set(),
    };
    this.log('vote', '', 'بدأ التصويت على التحدي القادم (اكتب 1-4 أو اسم التحدي)');
    this.enqueue({ kind: 'celebrate', user: '', label: 'صوّتوا على التحدي القادم! 🗳️', duration: 2 }, now);
    return this.vote;
  }

  resolveVote(now = Date.now()) {
    if (!this.vote.active) return null;
    this.vote.active = false;
    const sorted = [...this.vote.options].sort((a, b) => b.votes - a.votes);
    const winner = sorted[0].votes > 0 ? sorted[0] : this.vote.options[Math.floor(Math.random() * this.vote.options.length)];
    this.log('vote', '', `فاز في التصويت: ${winner.label} (${winner.votes} صوت)`);
    this.enqueue({ kind: winner.id, user: 'الجمهور', label: `اختيار الجمهور: ${winner.label}`, duration: 3 }, now);
    return winner;
  }

  // ---------- الزعيم ----------
  spawnBoss(now = Date.now()) {
    this.boss = { active: true, hp: this.boss.maxHp, maxHp: this.boss.maxHp, mood: 'angry' };
    if (this.running && this.phase !== 'result') this.phase = 'boss';
    this.enqueue({ kind: 'boss_spawn', user: '', label: 'ظهر أبو كرش! تعاونوا لهزيمته 👹', duration: 3 }, now);
    this.log('boss', '', 'ظهر الزعيم أبو كرش');
  }

  damageBoss(amount, by, now = Date.now()) {
    if (!this.boss.active) return;
    this.boss.hp = Math.max(0, this.boss.hp - amount);
    this.boss.mood = this.boss.hp < this.boss.maxHp * 0.3 ? 'angry' : 'hurt';
    this.enqueue({ kind: 'boss_hit', user: by, label: `ضربة على أبو كرش -${amount}`, power: amount, duration: 1 }, now);
    if (this.boss.hp <= 0) {
      this.boss.active = false;
      this.boss.mood = 'defeated';
      this.resultText = '🎉 هزم الجمهور أبو كرش!';
      this.enqueue({ kind: 'boss_defeat', user: '', label: this.resultText, duration: 5 }, now);
      this.log('boss', '', 'سقط أبو كرش! فاز الجمهور');
      if (this.running) { this.phase = 'result'; this.resultUntil = now + 8000; }
    }
  }

  // ---------- الجولات ----------
  start(now = Date.now()) {
    this.running = true;
    this.paused = false;
    this.round++;
    this.startAt = now;
    this.pausedAccum = 0;
    this.phase = 'intro';
    this.energy = 0;
    this.boss = { active: false, hp: 0, maxHp: 1500, mood: 'idle' };
    this.voteStartedThisRound = false;
    this.combo = { count: 0, label: '', lastAt: 0 };
    this.log('round', '', `بدأت الجولة ${this.round}`);
    this.enqueue({ kind: 'celebrate', user: '', label: `الجولة ${this.round} بدأت! 🎮`, duration: 3 }, now);
  }

  stop() {
    this.running = false;
    this.paused = false;
    this.phase = 'idle';
    this.boss.active = false;
    this.vote.active = false;
    this.log('round', '', 'توقفت اللعبة');
  }

  pause(now = Date.now()) {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.pauseAt = now;
  }

  resume(now = Date.now()) {
    if (!this.paused) return;
    this.pausedAccum += now - this.pauseAt;
    this.paused = false;
  }

  restart(now = Date.now()) { this.round = Math.max(0, this.round - 1); this.start(now); }

  elapsedSec(now) {
    if (!this.running) return 0;
    const end = this.paused ? this.pauseAt : now;
    return Math.max(0, (end - this.startAt - this.pausedAccum) / 1000);
  }

  tick(now = Date.now()) {
    this.flushStreaks(now);
    if (this.vote.active && now >= this.vote.endsAt) this.resolveVote(now);
    if (this.running && !this.paused) {
      const dur = this.config.roundDuration;
      const elapsed = this.elapsedSec(now);
      const introEnd = Math.min(5, dur * 0.1);
      const surpriseAt = dur * 0.4;
      const bossAt = Math.max(surpriseAt + 5, dur - this.config.bossSeconds);

      if (this.phase === 'result') {
        if (now >= this.resultUntil) this.start(now); // جولة جديدة تلقائيًا
      } else if (elapsed >= dur) {
        if (this.boss.active) {
          this.boss.active = false;
          this.boss.mood = 'celebrate';
          this.resultText = '😈 أبو كرش صمد وفاز بالجولة!';
          this.enqueue({ kind: 'boss_win', user: '', label: this.resultText, duration: 5 }, now);
          this.log('boss', '', 'انتهى الوقت وأبو كرش صامد');
        } else {
          this.resultText = 'انتهت الجولة! 🏁';
          this.enqueue({ kind: 'celebrate', user: '', label: this.resultText, duration: 4 }, now);
        }
        this.phase = 'result';
        this.resultUntil = now + 8000;
      } else if (elapsed >= bossAt && this.phase !== 'boss') {
        if (this.vote.active) this.resolveVote(now);
        this.spawnBoss(now);
      } else if (elapsed >= surpriseAt && this.phase !== 'surprise' && this.phase !== 'boss') {
        this.phase = 'surprise';
        if (!this.voteStartedThisRound) {
          this.voteStartedThisRound = true;
          this.startVote(now, Math.min(20, Math.max(8, bossAt - elapsed - 2)));
        }
      } else if (elapsed >= introEnd && this.phase === 'intro') {
        this.phase = 'play';
      }
    }
    return this.dispatchDue(now);
  }

  // ---------- اتصال TikTok (حالة صادقة) ----------
  setTikTokStatus(status, extra = {}) {
    this.tiktok.status = status;
    if (extra.username) this.tiktok.username = extra.username;
    if (extra.error !== undefined) this.tiktok.error = extra.error;
    this.log('tiktok', '', `حالة اتصال TikTok: ${status}${extra.error ? ' — ' + extra.error : ''}`);
    this.emit('tiktok', this.tiktok);
  }

  markRealEvent(now = Date.now()) {
    this.tiktok.lastEventAt = now;
    if (!this.tiktok.firstRealEventAt) {
      this.tiktok.firstRealEventAt = now;
      this.log('tiktok', '', '✅ وصل أول حدث حقيقي من TikTok LIVE');
    }
  }

  snapshot() {
    return {
      round: this.round, phase: this.phase, running: this.running,
      elapsed: this.elapsedSec(Date.now()), energy: this.energy,
      boss: { ...this.boss }, stats: { ...this.stats },
      supporters: [...this.supporters.values()],
      savedAt: Date.now(),
    };
  }

  restore(snap) {
    if (!snap) return;
    this.round = snap.round || 0;
    this.energy = snap.energy || 0;
    if (snap.boss) this.boss = { ...this.boss, ...snap.boss };
    if (snap.stats) this.stats = { ...this.stats, ...snap.stats };
    (snap.supporters || []).forEach(s => this.supporters.set(s.user, s));
  }

  state(now = Date.now()) {
    const dur = this.config.roundDuration;
    const elapsed = this.elapsedSec(now);
    return {
      running: this.running,
      paused: this.paused,
      phase: this.phase,
      round: this.round,
      timeLeft: this.running ? Math.max(0, Math.ceil(dur - elapsed)) : dur,
      roundDuration: dur,
      resultText: this.phase === 'result' ? this.resultText : '',
      energy: Math.floor(this.energy),
      energyMax: this.config.energyMax,
      combo: { count: now - this.combo.lastAt > 6000 ? 0 : this.combo.count, label: this.combo.label },
      boss: { active: this.boss.active, hp: Math.ceil(this.boss.hp), maxHp: this.boss.maxHp, mood: this.boss.mood },
      vote: {
        active: this.vote.active,
        options: this.vote.options,
        secondsLeft: this.vote.active ? Math.max(0, Math.ceil((this.vote.endsAt - now) / 1000)) : 0,
      },
      supporters: [...this.supporters.values()].sort((a, b) => b.coins - a.coins).slice(0, 10),
      stats: { ...this.stats },
      recentEvents: this.recentEvents.slice(0, 40),
      queueLength: this.queue.length,
      fps: this.fps,
      tiktok: { ...this.tiktok },
      config: this.config,
    };
  }
}
