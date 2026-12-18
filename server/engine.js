// GIFT DISCO LIVE — محرك الديسكو التفاعلي (مستقل عن TikTok وعن الواجهة)
// السيرفر مصدر الحقيقة: النقاط، المستويات، Top5 (topN)، التصويت، المعركة، نجم المسرح، الكاميرا.
// كل الدوال تقبل now (ms) حتى تُختبر بزمن وهمي عبر tick(now).
import { EventEmitter } from 'node:events';

export const ACTION_KINDS = [
  'welcome', 'exit', 'levelup', 'stage', 'mic', 'dance', 'celebrate', 'combo',
  'spotlight', 'battle_start', 'battle_end', 'vote_start', 'vote_end',
  'camera', 'lighting', 'command', 'toast', 'move', 'jump',
];

export const LEVEL_NAMES = ['GUEST', 'ACTIVE', 'DANCER', 'VIP', 'STAR', 'SUPERSTAR'];
const LEVEL_SIZES = [1.18, 1.28, 1.38, 1.5, 1.65, 1.82];
export const CAMERA_MODES = ['club', 'dancefloor', 'star', 'dj', 'crowd'];
const CAMERA_CYCLE = ['club', 'dancefloor', 'dj', 'crowd'];

export const DEFAULT_CONFIG = {
  thresholds: [0, 50, 200, 600, 1500, 4000],
  points: {
    comment: 5, like: 1, vote: 10, share: 15, follow: 20,
    coinMultiplier: 10, giftBase: 20, freeCapPerMinute: 120,
  },
  // points: null = احسب بالمعادلة (giftBase + coins*coinMultiplier)؛ قيمة موجبة = نقاط ثابتة لكل هدية
  giftRules: [
    { id: 'r-rose', giftId: '', name: 'Rose', minCoins: 0, points: null, effect: 'dance' },
    { id: 'r-gift', giftId: '', name: 'Gift', minCoins: 0, points: null, effect: 'celebrate' },
    { id: 'r-crown', giftId: '', name: 'Crown', minCoins: 0, points: null, effect: 'spotlight' },
    { id: 'r-whale', giftId: '', name: '', minCoins: 500, points: null, effect: 'spotlight' },
    { id: 'r-big', giftId: '', name: '', minCoins: 100, points: null, effect: 'celebrate' },
  ],
  topN: 5,
  roundDuration: 300,
  battleDuration: 45,
  graceSeconds: 120,
  starSeconds: 30,
  voteSeconds: 20,
  battleBonus: 300,
  autoBattleEveryRounds: 2,
  lang: 'ar',
  volume: 0.8,
  music: true,
  muted: false,
  tiktokUsername: 'fareselkersh',
  cameraAuto: true,
};

const PRIORITY = {
  battle_start: 95, battle_end: 95, stage: 92, mic: 90, spotlight: 88,
  vote_start: 85, vote_end: 85, levelup: 80, welcome: 70, exit: 65,
  celebrate: 60, combo: 78, dance: 55, lighting: 50, camera: 48,
  command: 45, toast: 42, move: 35, jump: 35,
};
const MERGEABLE = new Set(['dance', 'celebrate', 'combo', 'move', 'jump', 'toast', 'command']);
const FREE_CATEGORIES = new Set(['comment', 'like', 'vote', 'share', 'follow']);

const COMMANDS = [
  { cmd: 'mic', words: ['امسك المايك', 'المايك', 'مايك', 'mic', 'microphone'] },
  { cmd: 'duel', words: ['تحدي', 'duel', 'battle'] },
  { cmd: 'vote', words: ['تصويت', 'صوتوا', 'vote'] },
  { cmd: 'dance', words: ['ارقص', 'رقص', 'dance'] },
  { cmd: 'right', words: ['يمين', 'right'] },
  { cmd: 'left', words: ['شمال', 'يسار', 'left'] },
  { cmd: 'jump', words: ['اقفز', 'قفز', 'نط', 'jump'] },
];

export const VOTE_DEFS = {
  music: {
    question: 'إيه الموسيقى اللي تشتغل؟ 🎵',
    options: [
      { id: 'disco', label: 'ديسكو كلاسيك' }, { id: 'pop', label: 'بوب حديث' },
      { id: 'arabic', label: 'أغاني عربية' }, { id: 'electronic', label: 'إلكتروني' },
    ],
  },
  dance: {
    question: 'أي ستايل رقص؟ 💃',
    options: [
      { id: 'disco', label: 'ديسكو' }, { id: 'hiphop', label: 'هيب هوب' },
      { id: 'salsa', label: 'سالسا' }, { id: 'freestyle', label: 'حر' },
    ],
  },
  lighting: {
    question: 'لون إضاءة الديسكو؟ 💡',
    options: [
      { id: 'purple', label: 'بنفسجي' }, { id: 'gold', label: 'ذهبي' },
      { id: 'blue', label: 'أزرق' }, { id: 'pink', label: 'وردي' },
    ],
  },
  challenger: { question: 'مين يتحدى على المسرح؟ ⚔️', options: [] }, // تُبنى من Top اللاعبين
  event: {
    question: 'إيه الحدث الجاي؟ 🎉',
    options: [
      { id: 'spotlight', label: 'سبوت لايت' }, { id: 'celebrate', label: 'احتفال جماعي' },
      { id: 'dj_camera', label: 'كاميرا الدي جي' }, { id: 'party_lights', label: 'إضاءة حفلة' },
    ],
  },
};

export function normalizeText(s = '') {
  return String(s)
    .replace(/[\u064B-\u0652\u0640]/g, '')           // تشكيل وتطويل
    .replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))) // أرقام عربية
    .trim().toLowerCase();
}

export function avatarIdFor(username) {
  let h = 2166136261;
  for (const ch of String(username)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return Math.abs(h) % 20;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export class Engine extends EventEmitter {
  constructor(config = {}) {
    super();
    this.config = structuredClone(DEFAULT_CONFIG);
    this.camera = { mode: 'club', auto: true };
    this.lighting = { color: 'purple', mode: 'party' };
    this.musicTrack = 'disco';
    this.danceStyle = 'disco';
    this.updateConfig(config, true);

    this.running = false;
    this.paused = false;
    this.phase = 'idle'; // idle | playing | result
    this.round = 0;
    this.startAt = 0;
    this.pauseAt = 0;
    this.pausedAccum = 0;
    this.resultUntil = 0;

    this.players = new Map();      // كل المتفاعلين محفوظون
    this.displayed = new Set();    // المعروضون حاليًا (Top topN + من في فترة grace/نجم)
    this.pendingExit = new Map();  // username -> منذ متى خرج من Top topN
    this.lastSlot = new Map();
    this.recentGifts = [];
    this.recentEvents = [];
    this.winners = [];

    this.vote = { active: false, kind: 'music', question: '', options: [], endsAt: 0, voters: new Set() };
    this.battle = { active: false, phase: 'idle', a: null, b: null, endsAt: 0, votes: { a: 0, b: 0 }, voters: new Set(), winner: null };
    this.star = null;              // {username, level, until}
    this.starQueue = [];           // [{username, level, mic}]

    this.queue = [];
    this.maxQueue = 80;
    this.actionSeq = 0;
    this.lastDispatchAt = -Infinity;
    this.dispatchIntervalMs = 100;
    this.dispatchBatch = 10;
    this.lastCameraAt = null;

    this.stats = { gifts: 0, coins: 0, comments: 0, likes: 0, follows: 0, shares: 0, votes: 0, events: 0, deduped: 0, rateLimited: 0, dropped: 0 };
    this.seenIds = new Map();
    this.lastCommandAt = new Map();
    this.pendingStreaks = new Map();
    this.eventTimes = [];
    this.tiktok = { status: 'disconnected', username: this.config.tiktokUsername, error: null, firstRealEventAt: null, lastEventAt: null };
  }

  // ---------- إعدادات ----------
  updateConfig(patch = {}, silent = false) {
    const c = this.config;
    if (Array.isArray(patch.thresholds) && patch.thresholds.length === 6) {
      const t = patch.thresholds.map(v => Math.max(0, +v || 0));
      t[0] = 0;
      for (let i = 1; i < 6; i++) t[i] = Math.max(t[i], t[i - 1]);
      c.thresholds = t;
      for (const p of this.players.values()) p.level = this.levelForScore(p.score);
    }
    if (patch.points && typeof patch.points === 'object') {
      for (const k of Object.keys(c.points)) {
        if (patch.points[k] != null) c.points[k] = clamp(+patch.points[k] || 0, 0, 100000);
      }
    }
    if (Array.isArray(patch.giftRules)) {
      c.giftRules = patch.giftRules.slice(0, 100).map((r, i) => ({
        id: String(r.id || `rule-${i}`),
        giftId: String(r.giftId ?? ''),
        name: String(r.name ?? ''),
        minCoins: Math.max(0, +r.minCoins || 0),
        points: r.points == null ? null : Math.max(0, +r.points || 0),
        effect: ACTION_KINDS.includes(r.effect) ? r.effect : 'celebrate',
      }));
    }
    if (patch.topN != null) {
      const next = clamp(Math.round(+patch.topN) || 5, 1, 20);
      if (next !== c.topN) { c.topN = next; if (this.displayed) this.recomputeTop(Date.now()); }
    }
    if (patch.roundDuration != null) c.roundDuration = clamp(+patch.roundDuration || 300, 10, 3600);
    if (patch.battleDuration != null) c.battleDuration = clamp(+patch.battleDuration || 45, 1, 600);
    if (patch.graceSeconds != null) c.graceSeconds = clamp(+patch.graceSeconds ?? 120, 0, 3600);
    if (patch.starSeconds != null) c.starSeconds = clamp(+patch.starSeconds || 30, 1, 600);
    if (patch.voteSeconds != null) c.voteSeconds = clamp(+patch.voteSeconds || 20, 2, 300);
    if (patch.battleBonus != null) c.battleBonus = clamp(+patch.battleBonus || 0, 0, 100000);
    if (patch.autoBattleEveryRounds != null) c.autoBattleEveryRounds = clamp(Math.round(+patch.autoBattleEveryRounds || 0), 0, 20);
    if (['ar', 'en'].includes(patch.lang)) c.lang = patch.lang;
    if (patch.volume != null) c.volume = clamp(+patch.volume || 0, 0, 1);
    if (patch.music != null) c.music = !!patch.music;
    if (patch.muted != null) c.muted = !!patch.muted;
    if (patch.cameraAuto != null) { c.cameraAuto = !!patch.cameraAuto; this.camera.auto = c.cameraAuto; }
    if (patch.tiktokUsername != null) {
      c.tiktokUsername = String(patch.tiktokUsername).replace(/^@/, '').slice(0, 60);
      if (this.tiktok) this.tiktok.username = c.tiktokUsername;
    }
    if (!silent) this.emit('config', c);
    return c;
  }

  // ---------- أدوات داخلية ----------
  log(type, user, text, extra = {}, now = Date.now()) {
    const entry = { ts: now, at: now, type, user: user || '', text, demo: !!extra.demo, ...extra };
    this.recentEvents.unshift(entry);
    if (this.recentEvents.length > 80) this.recentEvents.length = 80;
    this.emit('event', entry);
    return entry;
  }

  isDuplicate(id) {
    if (!id) return false;
    const key = String(id);
    if (this.seenIds.has(key)) { this.stats.deduped++; return true; }
    this.seenIds.set(key, 1);
    if (this.seenIds.size > 2000) {
      const it = this.seenIds.keys();
      for (let i = 0; i < 500; i++) this.seenIds.delete(it.next().value);
    }
    return false;
  }

  markEvent(now) {
    this.stats.events++;
    this.eventTimes.push(now);
    if (this.eventTimes.length > 2000) this.eventTimes.splice(0, 1000);
  }

  enqueue(action, now = Date.now()) {
    if (!ACTION_KINDS.includes(action.kind)) action.kind = 'toast';
    action.priority = PRIORITY[action.kind] ?? 40;
    action.ts = now;
    action.repeatCount = action.repeatCount || 1;
    if (MERGEABLE.has(action.kind)) {
      const existing = this.queue.find(a => a.kind === action.kind && a.user === action.user && now - a.ts < 4000);
      if (existing) {
        existing.repeatCount += action.repeatCount;
        existing.points = (existing.points || 0) + (action.points || 0);
        existing.coins = (existing.coins || 0) + (action.coins || 0);
        existing.duration = Math.min(20, (existing.duration || 3) + Math.min(2, action.repeatCount * 0.4));
        existing.label = action.label;
        existing.ts = now;
        return existing;
      }
    }
    action.id = ++this.actionSeq;
    if (this.queue.length >= this.maxQueue) {
      // أسقط الأقل أولوية، وفضّل إسقاط غير المدمج حتى لا تضيع كومبو/رقص ممتد
      let minIdx = -1;
      this.queue.forEach((a, i) => {
        if (a.repeatCount > 1) return;
        if (minIdx < 0 || a.priority < this.queue[minIdx].priority) minIdx = i;
      });
      if (minIdx < 0) {
        minIdx = 0;
        this.queue.forEach((a, i) => { if (a.priority < this.queue[minIdx].priority) minIdx = i; });
      }
      if (action.priority > this.queue[minIdx].priority) this.queue.splice(minIdx, 1);
      else { this.stats.dropped++; return null; }
    }
    this.queue.push(action);
    this.queue.sort((a, b) => b.priority - a.priority || a.ts - b.ts);
    return action;
  }

  dispatchDue(now) {
    if (!this.queue.length || now - this.lastDispatchAt < this.dispatchIntervalMs) return [];
    this.lastDispatchAt = now;
    const out = this.queue.splice(0, this.dispatchBatch);
    for (const a of out) this.emit('action', a);
    return out;
  }

  toast(user, label, now, extra = {}) {
    return this.enqueue({ kind: 'toast', user: user || '', label, duration: 3, ...extra }, now);
  }

  // ---------- اللاعبون والمستويات ----------
  levelForScore(score) {
    let level = 1;
    for (let i = 1; i < 6; i++) if (score >= this.config.thresholds[i]) level = i + 1;
    return level;
  }

  ensurePlayer(username, displayName, now = Date.now(), demo = false) {
    const key = String(username || 'مشاهد').trim().slice(0, 60) || 'مشاهد';
    let p = this.players.get(key);
    if (!p) {
      if (this.players.size >= 5000) { // حماية ذاكرة: احذف الأقل نقاطًا غير المعروض
        const victim = this.ranked().reverse().find(x => !this.displayed.has(x.username));
        if (victim) this.players.delete(victim.username);
      }
      p = {
        username: key, displayName: String(displayName || key).slice(0, 60),
        avatarId: avatarIdFor(key), score: 0, giftScore: 0, commentScore: 0,
        likeScore: 0, otherScore: 0, level: 1, firstSeen: now, lastSeen: now,
        animation: 'idle', animationUntil: 0, comboCount: 0, lastGiftAt: 0,
        freeWindowStart: now, freeEarned: 0, lastStarLevel: 0, demo: !!demo,
      };
      this.players.set(key, p);
    } else if (displayName) p.displayName = String(displayName).slice(0, 60);
    if (!demo) p.demo = false; // حدث حقيقي يحوّل الشخصية لحقيقية
    p.lastSeen = now;
    return p;
  }

  ranked() {
    return [...this.players.values()].sort((a, b) =>
      b.score - a.score || b.giftScore - a.giftScore || a.firstSeen - b.firstSeen ||
      a.username.localeCompare(b.username));
  }

  locationFor(p, rank) {
    if (this.star?.username === p.username) return 'stage';
    if (p.level >= 4) return 'front';
    if (p.level === 3) return 'dancefloor';
    if (p.level === 2) return rank <= this.config.topN ? 'dancefloor' : 'crowd';
    return 'crowd';
  }

  playerState(p, rank, slot, now) {
    const isStar = this.star?.username === p.username;
    const queued = this.starQueue.some(q => q.username === p.username);
    return {
      username: p.username,
      displayName: p.displayName,
      avatarId: p.avatarId,
      score: Math.round(p.score),
      giftScore: Math.round(p.giftScore),
      commentScore: Math.round(p.commentScore),
      likeScore: Math.round(p.likeScore),
      otherScore: Math.round(p.otherScore),
      rank,
      level: p.level,
      levelName: LEVEL_NAMES[p.level - 1],
      size: LEVEL_SIZES[p.level - 1],
      animation: now < p.animationUntil ? p.animation
        : (['dancefloor', 'front', 'stage'].includes(this.locationFor(p, rank)) ? 'dance' : 'idle'),
      location: this.locationFor(p, rank),
      slot,
      stageStatus: isStar ? 'on_stage' : queued ? 'queued' : this.pendingExit.has(p.username) ? 'exiting' : 'none',
      combo: now - p.lastGiftAt <= 6000 ? p.comboCount : 0,
      demo: !!p.demo,
    };
  }

  // Top topN + grace: الداخل يُرحَّب به فورًا، والخارج يبقى معروضًا حتى تنتهي المهلة
  // (والنجم على المسرح لا يُقطع أبدًا حتى ينتهي عرضه).
  recomputeTop(now = Date.now(), silent = false) {
    const ranked = this.ranked();
    const rankOf = new Map(ranked.map((p, i) => [p.username, i + 1]));
    const topN = this.config.topN;
    const topSet = new Set(ranked.slice(0, topN).map(p => p.username));
    const graceMs = this.config.graceSeconds * 1000;

    for (const username of [...this.displayed]) {
      if (topSet.has(username)) { this.pendingExit.delete(username); continue; }
      if (this.star?.username === username) { this.pendingExit.delete(username); continue; }
      if (!this.pendingExit.has(username)) this.pendingExit.set(username, now);
      if (now - this.pendingExit.get(username) >= graceMs) {
        this.displayed.delete(username);
        this.pendingExit.delete(username);
        const p = this.players.get(username);
        if (!silent && p) {
          this.enqueue({ kind: 'exit', user: username, displayName: p.displayName, label: `👋 ${p.displayName} خرج من Top ${topN}`, duration: 2 }, now);
          this.log('exit', username, `خرج من Top ${topN} بعد انتهاء مهلة السماح`, {}, now);
        }
      }
    }
    for (const username of topSet) {
      this.pendingExit.delete(username);
      if (!this.displayed.has(username)) {
        this.displayed.add(username);
        const p = this.players.get(username);
        if (!silent && p) {
          this.enqueue({ kind: 'welcome', user: username, displayName: p.displayName, label: `🎉 أهلًا ${p.displayName} في الديسكو!`, duration: 3 }, now);
          this.log('welcome', username, `دخل Top ${topN} (ترتيب ${rankOf.get(username)})`, {}, now);
        }
      }
    }
    // slots: Top topN حسب الترتيب؛ من في grace يحتفظ بمكانه الأخير
    for (const username of this.displayed) {
      const rank = rankOf.get(username);
      if (rank && rank <= topN) this.lastSlot.set(username, rank - 1);
      else if (!this.lastSlot.has(username)) this.lastSlot.set(username, topN - 1);
    }
    return ranked;
  }

  addPoints(p, amount, category, now = Date.now()) {
    let applied = Math.max(0, amount);
    if (FREE_CATEGORIES.has(category)) {
      if (now - p.freeWindowStart >= 60000) { p.freeWindowStart = now; p.freeEarned = 0; }
      applied = Math.min(applied, Math.max(0, this.config.points.freeCapPerMinute - p.freeEarned));
      p.freeEarned += applied;
    }
    if (applied <= 0) { this.recomputeTop(now); return 0; }
    const before = p.level;
    p.score += applied;
    if (category === 'gift') p.giftScore += applied;
    else if (category === 'like') p.likeScore += applied;
    else if (category === 'comment' || category === 'vote') p.commentScore += applied;
    else p.otherScore += applied;
    p.level = this.levelForScore(p.score);
    if (p.level > before) {
      p.animation = 'celebrate'; p.animationUntil = now + 3000;
      this.enqueue({
        kind: 'levelup', user: p.username, displayName: p.displayName, level: p.level,
        levelName: LEVEL_NAMES[p.level - 1],
        label: `⬆️ ${p.displayName} وصل ${LEVEL_NAMES[p.level - 1]}!`, duration: 3,
      }, now);
      this.log('levelup', p.username, `مستوى ${before} → ${p.level} (${LEVEL_NAMES[p.level - 1]})`, {}, now);
      if (p.level >= 5 && p.lastStarLevel < p.level) this.queueStar(p, now);
    }
    this.recomputeTop(now);
    return applied;
  }

  // ---------- الهدايا ----------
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
    return coinRules[0] || null;
  }

  ingestGift(ev = {}, now = Date.now()) {
    const user = String(ev.user || ev.username || 'مشاهد');
    const giftName = String(ev.giftName || 'Gift');
    const giftId = ev.giftId != null ? String(ev.giftId) : '';
    const coins = Math.max(0, +ev.coins || 0);
    const repeatCount = Math.max(1, Math.floor(+ev.repeatCount || 1));
    const streakKey = `${user}|${giftId || giftName}`;

    // streak: اجمع حتى repeatEnd؛ النهاية بنفس id لا تُحجب بالـ dedup
    if (ev.repeatEnd === false) {
      if (ev.id && this.seenIds.has(String(ev.id))) { this.stats.deduped++; return { ok: false, reason: 'duplicate' }; }
      if (ev.id) this.seenIds.set(String(ev.id), 1);
      const prev = this.pendingStreaks.get(streakKey);
      this.pendingStreaks.set(streakKey, {
        user, displayName: ev.displayName, giftName, giftId, coins,
        repeatCount: Math.max(repeatCount, prev?.repeatCount || 0),
        demo: !!ev.demo, lastAt: now,
      });
      this.ensurePlayer(user, ev.displayName, now, !!ev.demo);
      return { ok: true, streaking: true };
    }
    const pending = this.pendingStreaks.get(streakKey);
    if (!pending && this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };
    if (pending) this.pendingStreaks.delete(streakKey);
    return this.finalizeGift({
      user, displayName: ev.displayName, giftName, giftId, coins,
      repeatCount: Math.max(repeatCount, pending?.repeatCount || 0), demo: !!ev.demo,
    }, now);
  }

  finalizeGift({ user, displayName, giftName, giftId, coins, repeatCount, demo }, now = Date.now()) {
    const p = this.ensurePlayer(user, displayName, now, !!demo);
    const totalCoins = coins * repeatCount;
    this.markEvent(now);
    this.stats.gifts += repeatCount;
    this.stats.coins += totalCoins;

    const rule = this.matchGiftRule({ giftId, giftName, coins });
    const effect = rule?.effect || (coins >= 500 ? 'spotlight' : 'celebrate');
    const pts = this.config.points;
    const points = rule?.points > 0
      ? rule.points * repeatCount
      : (pts.giftBase + coins * pts.coinMultiplier) * repeatCount;

    // combo عند تكرار سريع من نفس المستخدم
    p.comboCount = now - p.lastGiftAt <= 6000 ? p.comboCount + repeatCount : repeatCount;
    p.lastGiftAt = now;

    const duration = effect === 'dance' ? Math.min(20, 5 + Math.max(0, repeatCount - 1) * 0.5) : 3;
    p.animation = effect === 'spotlight' ? 'celebrate' : effect;
    p.animationUntil = now + duration * 1000;
    const action = this.enqueue({
      kind: effect, user, displayName: p.displayName, giftName, giftId,
      coins: totalCoins, points, repeatCount, duration, demo: !!demo,
      label: `${p.displayName} أرسل ${giftName}${repeatCount > 1 ? ` ×${repeatCount}` : ''} (+${points})`,
    }, now);
    if (p.comboCount >= 5) {
      this.enqueue({
        kind: 'combo', user, displayName: p.displayName, combo: p.comboCount,
        repeatCount: 1, duration: 3, label: `🔥 كومبو ×${p.comboCount} من ${p.displayName}!`,
      }, now);
    }
    this.recentGifts.unshift({ user, giftName, count: repeatCount, coins: totalCoins, points, at: now, demo: !!demo });
    if (this.recentGifts.length > 20) this.recentGifts.length = 20;
    this.log('gift', user, `${giftName} ×${repeatCount} (${totalCoins} عملة) +${points} نقطة → ${effect}`,
      { giftId, giftName, coins: totalCoins, repeatCount, points, demo: !!demo }, now);
    this.addPoints(p, points, 'gift', now);
    return { ok: true, action: effect, points, score: p.score, level: p.level, queued: !!action };
  }

  flushStreaks(now) {
    for (const [key, s] of this.pendingStreaks) {
      if (now - s.lastAt > 4000) { this.pendingStreaks.delete(key); this.finalizeGift(s, now); }
    }
  }

  // ---------- تعليقات وأوامر ----------
  ingestComment(ev = {}, now = Date.now()) {
    const user = String(ev.user || ev.username || 'مشاهد');
    const text = String(ev.text || '').slice(0, 200);
    if (this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };
    const p = this.ensurePlayer(user, ev.displayName, now, !!ev.demo);
    this.markEvent(now);
    this.stats.comments++;
    const norm = normalizeText(text);

    // تصويت معركة أولًا، ثم تصويت عام
    if (this.battle.active && this.battle.phase === 'vote') {
      const side = this.battleSideFor(norm);
      if (side) return this.ingestBattleVote(user, side, now, ev);
    }
    if (this.vote.active) {
      const opt = this.matchVoteOption(norm);
      if (opt) return this.ingestVote(user, opt.id, now, ev);
    }

    const cmd = COMMANDS.find(c => c.words.some(w => norm.includes(normalizeText(w))));
    if (!cmd) {
      const applied = this.addPoints(p, this.config.points.comment, 'comment', now);
      this.log('comment', user, text, { demo: !!ev.demo }, now);
      return { ok: true, known: false, points: applied };
    }
    const last = this.lastCommandAt.get(user);
    if (last !== undefined && now - last < 1200) {
      this.stats.rateLimited++;
      return { ok: false, reason: 'rate_limited' };
    }
    this.lastCommandAt.set(user, now);
    if (this.lastCommandAt.size > 5000) this.lastCommandAt.clear();
    const applied = this.addPoints(p, this.config.points.comment, 'comment', now);
    this.log('command', user, `${text} → ${cmd.cmd}`, { demo: !!ev.demo }, now);

    switch (cmd.cmd) {
      case 'dance':
        p.animation = 'dance'; p.animationUntil = now + 5000;
        this.enqueue({ kind: 'dance', user, displayName: p.displayName, command: 'dance', label: `💃 ${p.displayName} يرقص!`, duration: 5 }, now);
        break;
      case 'right': case 'left':
        this.enqueue({ kind: 'move', user, displayName: p.displayName, command: cmd.cmd, direction: cmd.cmd, label: `${p.displayName} → ${cmd.cmd === 'right' ? 'يمين' : 'شمال'}`, duration: 2 }, now);
        break;
      case 'jump':
        p.animation = 'jump'; p.animationUntil = now + 1500;
        this.enqueue({ kind: 'jump', user, displayName: p.displayName, command: 'jump', label: `⬆️ ${p.displayName} قفز!`, duration: 2 }, now);
        break;
      case 'mic':
        if (p.level >= 5) this.sendToStage(user, now, { mic: true });
        else this.toast(user, `🎤 ${p.displayName}: المايك يحتاج مستوى STAR (1500 نقطة) — عندك ${Math.round(p.score)}`, now);
        break;
      case 'duel': {
        if (this.battle.active) this.toast(user, '⚔️ فيه معركة شغالة دلوقتي!', now);
        else if (!this.startBattle(user, null, now)) this.toast(user, '⚔️ لسه مفيش منافس للمعركة', now);
        break;
      }
      case 'vote':
        if (this.vote.active) this.toast(user, '🗳️ التصويت شغال — اكتب رقم أو اسم الخيار', now);
        else this.startVote('music', now);
        break;
    }
    return { ok: true, known: true, action: cmd.cmd, points: applied };
  }

  // ---------- لايك / متابعة / مشاركة ----------
  ingestLike(ev = {}, now = Date.now()) {
    if (this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };
    const user = String(ev.user || ev.username || 'مشاهد');
    const count = clamp(Math.floor(+ev.count || 1), 1, 100000);
    const p = this.ensurePlayer(user, ev.displayName, now, !!ev.demo);
    this.markEvent(now);
    this.stats.likes += count;
    const applied = this.addPoints(p, this.config.points.like * count, 'like', now);
    if (count >= 20) { p.animation = 'dance'; p.animationUntil = now + 3000; }
    this.log('like', user, `❤️ ×${count} (+${applied})`, { demo: !!ev.demo }, now);
    return { ok: true, points: applied };
  }

  ingestFollow(ev = {}, now = Date.now()) {
    if (this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };
    const user = String(ev.user || ev.username || 'مشاهد');
    const p = this.ensurePlayer(user, ev.displayName, now, !!ev.demo);
    this.markEvent(now);
    this.stats.follows++;
    const applied = this.addPoints(p, this.config.points.follow, 'follow', now);
    this.enqueue({ kind: 'celebrate', user, displayName: p.displayName, label: `➕ ${p.displayName} تابعنا! (+${applied})`, duration: 3, demo: !!ev.demo }, now);
    this.log('follow', user, `متابعة جديدة (+${applied})`, { demo: !!ev.demo }, now);
    return { ok: true, points: applied };
  }

  ingestShare(ev = {}, now = Date.now()) {
    if (this.isDuplicate(ev.id)) return { ok: false, reason: 'duplicate' };
    const user = String(ev.user || ev.username || 'مشاهد');
    const p = this.ensurePlayer(user, ev.displayName, now, !!ev.demo);
    this.markEvent(now);
    this.stats.shares++;
    const applied = this.addPoints(p, this.config.points.share, 'share', now);
    this.enqueue({ kind: 'celebrate', user, displayName: p.displayName, label: `🔗 ${p.displayName} شارك البث! (+${applied})`, duration: 3, demo: !!ev.demo }, now);
    this.log('share', user, `مشاركة البث (+${applied})`, { demo: !!ev.demo }, now);
    return { ok: true, points: applied };
  }

  // ---------- التصويت ----------
  startVote(kind = 'music', now = Date.now(), seconds) {
    if (typeof kind === 'number') { now = kind; kind = 'music'; }
    if (kind && typeof kind === 'object') { seconds = kind.seconds; kind = kind.kind || 'music'; }
    if (!VOTE_DEFS[kind]) kind = 'music';
    let options = VOTE_DEFS[kind].options.map(o => ({ ...o, votes: 0 }));
    if (kind === 'challenger') {
      options = this.ranked().slice(0, 4).map(p => ({ id: p.username, label: p.displayName, votes: 0 }));
      if (options.length < 2) { this.toast('', '⚔️ محتاجين لاعبين أكتر لتصويت المتحدي', now); return null; }
    }
    const secs = clamp(+seconds || this.config.voteSeconds, 2, 300);
    this.vote = {
      active: true, kind, question: VOTE_DEFS[kind].question,
      options, endsAt: now + secs * 1000, voters: new Set(),
    };
    this.enqueue({
      kind: 'vote_start', user: '', voteKind: kind, question: this.vote.question,
      options: options.map(o => ({ id: o.id, label: o.label })),
      label: `🗳️ ${this.vote.question}`, duration: 3,
    }, now);
    this.log('vote', '', `بدأ تصويت ${kind}: ${this.vote.question}`, {}, now);
    return this.vote;
  }

  matchVoteOption(norm) {
    const idx = /^[1-9]$/.test(norm) ? +norm - 1 : -1;
    if (idx >= 0 && this.vote.options[idx]) return this.vote.options[idx];
    return this.vote.options.find(o =>
      norm === normalizeText(o.id) || norm === normalizeText(o.label) ||
      norm.split(/\s+/).includes(normalizeText(o.label)) ||
      normalizeText(o.label).split(/\s+/).some(w => w.length > 2 && norm.split(/\s+/).includes(w))) || null;
  }

  ingestVote(user, optionId, now = Date.now(), ev = {}) {
    user = String(user || 'مشاهد');
    // تصويت معركة عبر نفس الدالة
    if (this.battle.active && this.battle.phase === 'vote' && !this.vote.active) {
      const side = optionId === 'a' || optionId === this.battle.a ? 'a'
        : optionId === 'b' || optionId === this.battle.b ? 'b' : null;
      if (side) return this.ingestBattleVote(user, side, now, ev);
    }
    if (!this.vote.active) return { ok: false, reason: 'no_vote' };
    const opt = this.vote.options.find(o => o.id === optionId) || this.matchVoteOption(normalizeText(optionId));
    if (!opt) return { ok: false, reason: 'bad_option' };
    if (this.vote.voters.has(user)) return { ok: true, vote: 'already' };
    this.vote.voters.add(user);
    opt.votes++;
    this.stats.votes++;
    const p = this.ensurePlayer(user, ev.displayName, now, !!ev.demo);
    const applied = this.addPoints(p, this.config.points.vote, 'vote', now);
    this.log('vote', user, `صوّت لـ ${opt.label} (+${applied})`, { demo: !!ev.demo }, now);
    return { ok: true, vote: opt.id, points: applied };
  }

  resolveVote(now = Date.now()) {
    if (!this.vote.active) return null;
    this.vote.active = false;
    const winner = [...this.vote.options].sort((a, b) => b.votes - a.votes)[0];
    const kind = this.vote.kind;
    this.log('vote', '', `فاز في التصويت: ${winner.label} (${winner.votes} صوت)`, {}, now);
    // تطبيق الفائز
    if (kind === 'lighting') this.setLighting(winner.id, 'vote', now);
    else if (kind === 'music') this.musicTrack = winner.id;
    else if (kind === 'dance') this.danceStyle = winner.id;
    else if (kind === 'event') {
      if (winner.id === 'spotlight') {
        const top = this.ranked()[0];
        if (top) this.enqueue({ kind: 'spotlight', user: top.username, displayName: top.displayName, label: `🔦 سبوت لايت على ${top.displayName}!`, duration: 4 }, now);
      } else if (winner.id === 'celebrate') {
        this.enqueue({ kind: 'celebrate', user: '', label: '🎉 احتفال جماعي!', duration: 4 }, now);
      } else if (winner.id === 'dj_camera') this.setCamera('dj', now, { auto: this.camera.auto });
      else if (winner.id === 'party_lights') this.setLighting('pink', 'party', now);
    }
    this.enqueue({
      kind: 'vote_end', user: '', voteKind: kind, winner: { id: winner.id, label: winner.label, votes: winner.votes },
      label: `🏆 اختيار الجمهور: ${winner.label}`, duration: 3,
    }, now);
    if (kind === 'challenger') {
      const opponent = this.ranked().find(p => p.username !== winner.id);
      if (opponent) this.startBattle(winner.id, opponent.username, now);
    }
    return winner;
  }

  // ---------- Dance Battle ----------
  startBattle(a, b, now = Date.now()) {
    if (typeof a === 'number') { now = a; a = null; b = null; }
    if (this.battle.active) return null;
    const ranked = this.ranked();
    let pa = a ? this.ensurePlayer(a, null, now) : ranked[0];
    let pb = b ? this.ensurePlayer(b, null, now) : ranked.find(p => p.username !== pa?.username);
    if (!pa || !pb || pa.username === pb.username) return null;
    this.battle = {
      active: true, phase: 'countdown', a: pa.username, b: pb.username,
      endsAt: now + 3000, votes: { a: 0, b: 0 }, voters: new Set(), winner: null,
    };
    this.enqueue({
      kind: 'battle_start', user: '', a: pa.username, b: pb.username,
      label: `⚔️ معركة رقص: ${pa.displayName} ضد ${pb.displayName}!`, duration: 3,
    }, now);
    this.log('battle', '', `بدأت معركة: ${pa.displayName} ضد ${pb.displayName}`, {}, now);
    this.recomputeTop(now);
    return this.battle;
  }

  battleSideFor(norm) {
    const pa = this.players.get(this.battle.a);
    const pb = this.players.get(this.battle.b);
    const match = p => p && (norm === normalizeText(p.username) || norm === normalizeText(p.displayName) ||
      norm.split(/\s+/).includes(normalizeText(p.displayName)));
    if (match(pa)) return 'a';
    if (match(pb)) return 'b';
    return null;
  }

  ingestBattleVote(user, side, now = Date.now(), ev = {}) {
    if (!this.battle.active || this.battle.phase !== 'vote') return { ok: false, reason: 'no_battle_vote' };
    if (this.battle.voters.has(user)) return { ok: true, vote: 'already' };
    this.battle.voters.add(user);
    this.battle.votes[side]++;
    this.stats.votes++;
    const p = this.ensurePlayer(user, ev.displayName, now, !!ev.demo);
    const applied = this.addPoints(p, this.config.points.vote, 'vote', now);
    const target = this.players.get(side === 'a' ? this.battle.a : this.battle.b);
    this.log('vote', user, `صوّت في المعركة لـ ${target?.displayName || side} (+${applied})`, { demo: !!ev.demo }, now);
    return { ok: true, vote: side, points: applied };
  }

  tickBattle(now) {
    const bt = this.battle;
    if (!bt.active || now < bt.endsAt) return;
    if (bt.phase === 'countdown') {
      bt.phase = 'perform';
      bt.endsAt = now + this.config.battleDuration * 1000;
      for (const u of [bt.a, bt.b]) {
        const p = this.players.get(u);
        if (p) { p.animation = 'dance'; p.animationUntil = bt.endsAt; }
      }
      this.log('battle', '', 'بدأ عرض المعركة 💃', {}, now);
    } else if (bt.phase === 'perform') {
      bt.phase = 'vote';
      bt.endsAt = now + clamp(this.config.battleDuration, 3, 15) * 1000;
      this.toast('', '🗳️ صوّتوا بكتابة اسم المتنافس في التعليقات!', now);
      this.log('battle', '', 'بدأ تصويت المعركة', {}, now);
    } else if (bt.phase === 'vote') {
      const pa = this.players.get(bt.a);
      const pb = this.players.get(bt.b);
      let winnerSide;
      if (bt.votes.a !== bt.votes.b) winnerSide = bt.votes.a > bt.votes.b ? 'a' : 'b';
      else winnerSide = (pa?.score || 0) >= (pb?.score || 0) ? 'a' : 'b';
      const winner = winnerSide === 'a' ? pa : pb;
      bt.winner = winner?.username || null;
      bt.phase = 'result';
      bt.endsAt = now + 5000;
      if (winner) {
        this.winners.unshift({ username: winner.username, displayName: winner.displayName, opponent: winnerSide === 'a' ? bt.b : bt.a, votes: { ...bt.votes }, at: now });
        if (this.winners.length > 20) this.winners.length = 20;
        winner.animation = 'celebrate'; winner.animationUntil = now + 5000;
        this.enqueue({
          kind: 'battle_end', user: winner.username, displayName: winner.displayName,
          winner: winner.username, votes: { ...bt.votes }, points: this.config.battleBonus,
          label: `🏆 ${winner.displayName} فاز بالمعركة! (+${this.config.battleBonus})`, duration: 5,
        }, now);
        this.log('battle', winner.username, `فاز بالمعركة (+${this.config.battleBonus})`, {}, now);
        this.addPoints(winner, this.config.battleBonus, 'battle', now);
      }
    } else if (bt.phase === 'result') {
      bt.active = false;
      bt.phase = 'idle';
    }
  }

  // ---------- نجم المسرح ----------
  queueStar(p, now, { front = false, mic = false } = {}) {
    if (this.star?.username === p.username) {
      this.star.level = Math.max(this.star.level, p.level);
      if (mic || p.level >= 6) this.enqueue({ kind: 'mic', user: p.username, displayName: p.displayName, label: `🎤 ${p.displayName} مسك المايك!`, duration: 4 }, now);
      return { ok: true, active: true };
    }
    const existing = this.starQueue.find(q => q.username === p.username);
    if (existing) { existing.level = Math.max(existing.level, p.level); existing.mic = existing.mic || mic; }
    else if (front) this.starQueue.unshift({ username: p.username, level: p.level, mic });
    else this.starQueue.push({ username: p.username, level: p.level, mic });
    this.activateNextStar(now);
    return { ok: true, queued: this.star?.username !== p.username, active: this.star?.username === p.username };
  }

  sendToStage(username, now = Date.now(), opts = {}) {
    if (typeof now === 'object') { opts = now; now = Date.now(); }
    const p = this.ensurePlayer(username, opts.displayName, now);
    const r = this.queueStar(p, now, { front: true, mic: !!opts.mic });
    this.recomputeTop(now);
    return { ...r, username: p.username };
  }

  activateNextStar(now) {
    if (this.star || !this.starQueue.length) return;
    const next = this.starQueue.shift();
    const p = this.players.get(next.username);
    if (!p) return this.activateNextStar(now);
    p.lastStarLevel = Math.max(p.lastStarLevel, p.level);
    this.star = { username: p.username, level: p.level, until: now + this.config.starSeconds * 1000 };
    p.animation = p.level >= 6 || next.mic ? 'mic' : 'dance';
    p.animationUntil = this.star.until;
    this.enqueue({ kind: 'stage', user: p.username, displayName: p.displayName, level: p.level, label: `⭐ ${p.displayName} على المسرح!`, duration: 4 }, now);
    if (p.level >= 6 || next.mic) {
      this.enqueue({ kind: 'mic', user: p.username, displayName: p.displayName, label: `🎤 ${p.displayName} مسك المايك!`, duration: 4 }, now);
    }
    this.log('stage', p.username, `صعد المسرح (${LEVEL_NAMES[p.level - 1]})`, {}, now);
    if (this.camera.auto) this.setCamera('star', now, { auto: true, internal: true });
    this.recomputeTop(now);
  }

  tickStar(now) {
    if (!this.star || now < this.star.until) return;
    const p = this.players.get(this.star.username);
    this.log('stage', this.star.username, 'انتهى عرض النجم', {}, now);
    if (p) { p.animation = 'dance'; p.animationUntil = now + 2000; }
    this.star = null;
    if (this.camera.auto && this.camera.mode === 'star') this.setCamera('dancefloor', now, { auto: true, internal: true });
    this.activateNextStar(now);
    this.recomputeTop(now);
  }

  // ---------- كاميرا وإضاءة ومؤثرات يدوية ----------
  setCamera(mode, now = Date.now(), opts = {}) {
    if (!CAMERA_MODES.includes(mode)) return null;
    this.camera.mode = mode;
    this.camera.auto = opts.auto !== undefined ? !!opts.auto : false; // يدوي = إيقاف auto
    this.config.cameraAuto = this.camera.auto;
    this.lastCameraAt = now;
    this.enqueue({ kind: 'camera', user: '', mode, auto: this.camera.auto, label: `🎥 كاميرا: ${mode}`, duration: 2 }, now);
    return this.camera;
  }

  setLighting(color, mode = 'party', now = Date.now()) {
    this.lighting = { color: String(color || 'purple'), mode: String(mode || 'party') };
    this.enqueue({ kind: 'lighting', user: '', color: this.lighting.color, mode: this.lighting.mode, label: `💡 إضاءة ${this.lighting.color}`, duration: 2 }, now);
    return this.lighting;
  }

  manualEffect(kind, now = Date.now(), opts = {}) {
    if (typeof now === 'object') { opts = now; now = Date.now(); }
    if (!ACTION_KINDS.includes(kind)) return null;
    if (kind === 'camera') return this.setCamera(opts.mode || 'club', now, { auto: opts.auto });
    if (kind === 'lighting') return this.setLighting(opts.color || 'purple', opts.mode || 'party', now);
    const user = opts.user || opts.username || '';
    if (user) {
      const p = this.ensurePlayer(user, opts.displayName, now);
      p.animation = kind === 'spotlight' ? 'celebrate' : kind;
      p.animationUntil = now + 4000;
      this.recomputeTop(now);
    }
    const a = this.enqueue({ kind, user, label: opts.label || `مؤثر يدوي: ${kind}`, duration: 4 }, now);
    this.log('manual', user, `تشغيل مؤثر: ${kind}`, {}, now);
    return a;
  }


  // إضافة/حذف يدوي من لوحة الإدارة
  addPlayer(username, points = 0, now = Date.now(), displayName) {
    const p = this.ensurePlayer(username, displayName || username, now);
    if (+points > 0) this.addPoints(p, +points, 'manual', now);
    else this.recomputeTop(now);
    this.log('manual', p.username, `أُضيفت شخصية يدويًا (+${+points || 0})`, {}, now);
    return p;
  }

  removePlayer(username, now = Date.now()) {
    const p = this.players.get(String(username));
    if (!p) return false;
    this.players.delete(p.username);
    this.displayed.delete(p.username);
    this.pendingExit.delete(p.username);
    this.starQueue = this.starQueue.filter(q => q.username !== p.username);
    if (this.star?.username === p.username) { this.star = null; this.activateNextStar(now); }
    if (this.battle.active && (this.battle.a === p.username || this.battle.b === p.username)) {
      this.battle.active = false; this.battle.phase = 'idle';
    }
    this.enqueue({ kind: 'exit', user: p.username, displayName: p.displayName, label: `👋 ${p.displayName} غادر الديسكو`, duration: 2 }, now);
    this.log('manual', p.username, 'حُذفت الشخصية يدويًا', {}, now);
    this.recomputeTop(now);
    return true;
  }

  // ---------- الجولات ----------
  start(now = Date.now()) {
    this.running = true;
    this.paused = false;
    this.round++;
    this.startAt = now;
    this.pausedAccum = 0;
    this.phase = 'playing';
    this.lastCameraAt = now;
    this.log('round', '', `بدأت الجولة ${this.round}`, {}, now);
    this.enqueue({ kind: 'celebrate', user: '', label: `🪩 الجولة ${this.round} بدأت!`, duration: 3 }, now);
    this.recomputeTop(now);
    // معركة رقص تلقائية كل N جولة بين أفضل متفاعلين حقيقيين
    const every = this.config.autoBattleEveryRounds;
    if (every > 0 && this.round % every === 0 && !this.battle.active && !this.star) {
      const real = this.ranked().filter(p => !p.demo);
      if (real.length >= 2) {
        this.enqueue({ kind: 'celebrate', user: '', label: '⚔️ معركة رقص! صوّتوا لنجمكم بالهدايا والتعليقات', duration: 4 }, now);
        this.startBattle(real[0].username, real[1].username, now);
      }
    }
  }

  stop(now = Date.now()) {
    this.running = false;
    this.paused = false;
    this.phase = 'idle';
    this.vote.active = false;
    if (this.battle.active) { this.battle.active = false; this.battle.phase = 'idle'; }
    this.log('round', '', 'توقفت اللعبة', {}, now);
  }

  pause(now = Date.now()) {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.pauseAt = now;
  }

  resume(now = Date.now()) {
    if (!this.paused) return;
    const shift = now - this.pauseAt;
    this.pausedAccum += shift;
    this.paused = false;
    // إزاحة كل المواعيد حتى لا تتقدم المؤقّتات أثناء الإيقاف
    if (this.vote.active) this.vote.endsAt += shift;
    if (this.battle.active) this.battle.endsAt += shift;
    if (this.star) this.star.until += shift;
    if (this.phase === 'result') this.resultUntil += shift;
    for (const [u, t] of this.pendingExit) this.pendingExit.set(u, t + shift);
    if (this.lastCameraAt != null) this.lastCameraAt += shift;
  }

  restart(now = Date.now()) {
    this.round = Math.max(0, this.round - 1);
    this.start(now);
  }

  reset(now = Date.now()) {
    this.running = false;
    this.paused = false;
    this.phase = 'idle';
    this.round = 0;
    this.players.clear();
    this.displayed.clear();
    this.pendingExit.clear();
    this.lastSlot.clear();
    this.recentGifts = [];
    this.recentEvents = [];
    this.winners = [];
    this.vote = { active: false, kind: 'music', question: '', options: [], endsAt: 0, voters: new Set() };
    this.battle = { active: false, phase: 'idle', a: null, b: null, endsAt: 0, votes: { a: 0, b: 0 }, voters: new Set(), winner: null };
    this.star = null;
    this.starQueue = [];
    this.queue = [];
    this.seenIds.clear();
    this.lastCommandAt.clear();
    this.pendingStreaks.clear();
    this.eventTimes = [];
    this.stats = { gifts: 0, coins: 0, comments: 0, likes: 0, follows: 0, shares: 0, votes: 0, events: 0, deduped: 0, rateLimited: 0, dropped: 0 };
    this.log('round', '', 'تم تصفير كل شيء', {}, now);
  }

  elapsedSec(now) {
    if (!this.running) return 0;
    const end = this.paused ? this.pauseAt : now;
    return Math.max(0, (end - this.startAt - this.pausedAccum) / 1000);
  }

  tick(now = Date.now()) {
    if (this.paused) return this.dispatchDue(now);
    this.flushStreaks(now);
    if (this.vote.active && now >= this.vote.endsAt) this.resolveVote(now);
    this.tickBattle(now);
    this.tickStar(now);
    this.recomputeTop(now); // خروج بعد grace

    if (this.running) {
      if (this.phase === 'result') {
        if (now >= this.resultUntil) this.start(now); // جولة جديدة، النقاط تبقى
      } else if (this.elapsedSec(now) >= this.config.roundDuration) {
        this.phase = 'result';
        this.resultUntil = now + 8000;
        const top = this.ranked()[0];
        this.enqueue({
          kind: 'celebrate', user: top?.username || '',
          label: top ? `🏁 انتهت الجولة ${this.round}! المتصدر: ${top.displayName}` : `🏁 انتهت الجولة ${this.round}!`,
          duration: 5,
        }, now);
        this.log('round', '', `انتهت الجولة ${this.round}`, {}, now);
      }
    }

    // كاميرا تلقائية: أولوية النجم، وإلا تنقّل هادئ كل ~18 ثانية
    if (this.camera.auto) {
      if (this.lastCameraAt == null) this.lastCameraAt = now;
      else if (this.star && this.camera.mode !== 'star') this.setCamera('star', now, { auto: true, internal: true });
      else if (!this.star && now - this.lastCameraAt >= 18000) {
        const idx = CAMERA_CYCLE.indexOf(this.camera.mode);
        this.setCamera(CAMERA_CYCLE[(idx + 1) % CAMERA_CYCLE.length], now, { auto: true, internal: true });
      }
    }
    return this.dispatchDue(now);
  }

  // ---------- TikTok (حالة صادقة) ----------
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

  // ---------- حفظ/استعادة ----------
  snapshot() {
    return {
      round: this.round,
      stats: { ...this.stats },
      players: [...this.players.values()].filter(p => !p.demo).map(p => ({
        username: p.username, displayName: p.displayName, score: p.score,
        giftScore: p.giftScore, commentScore: p.commentScore, likeScore: p.likeScore,
        otherScore: p.otherScore, firstSeen: p.firstSeen, lastSeen: p.lastSeen,
      })),
      recentGifts: this.recentGifts.filter(g => !g.demo),
      log: this.recentEvents.filter(e => !e.demo).slice(0, 40),
      winners: this.winners,
      lighting: this.lighting, camera: this.camera,
      musicTrack: this.musicTrack, danceStyle: this.danceStyle,
      savedAt: Date.now(),
    };
  }

  restore(snap) {
    if (!snap) return;
    this.round = snap.round || 0;
    if (snap.stats) this.stats = { ...this.stats, ...snap.stats };
    const LEGACY_DEMO = new Set(['sara_disco','ahmed_beats','noura_star','khaled_k','layan_l','omar_o','reem_r','fahad_f','mona_m','youssef_y','hind_h','tarek_t','dina_d','sami_s','rana_r','karim_k','mariam_m','ziad_z','lama_l','hassan_h']);
    for (const s of snap.players || []) {
      if (s.demo || LEGACY_DEMO.has(s.username)) continue; // لا أسماء وهمية بعد إعادة التشغيل
      const p = this.ensurePlayer(s.username, s.displayName, s.firstSeen || Date.now());
      Object.assign(p, {
        score: s.score || 0, giftScore: s.giftScore || 0, commentScore: s.commentScore || 0,
        likeScore: s.likeScore || 0, otherScore: s.otherScore || 0,
        firstSeen: s.firstSeen || p.firstSeen, lastSeen: s.lastSeen || p.lastSeen,
      });
      p.level = this.levelForScore(p.score);
      p.lastStarLevel = p.level >= 5 ? p.level : 0; // لا إعادة عرض نجم بعد إعادة التشغيل
    }
    this.recentGifts = (snap.recentGifts || []).filter(g => !g.demo);
    this.recentEvents = (snap.log || []).filter(e => !e.demo);
    this.winners = snap.winners || [];
    if (snap.lighting) this.lighting = snap.lighting;
    if (snap.camera) this.camera = snap.camera;
    if (snap.musicTrack) this.musicTrack = snap.musicTrack;
    if (snap.danceStyle) this.danceStyle = snap.danceStyle;
    this.recomputeTop(Date.now(), true);
  }

  // ---------- الحالة للواجهة (عقد API) ----------
  state(now = Date.now()) {
    const ranked = this.ranked();
    const rankOf = new Map(ranked.map((p, i) => [p.username, i + 1]));
    const players = ranked
      .filter(p => this.displayed.has(p.username))
      .map(p => this.playerState(p, rankOf.get(p.username), this.lastSlot.get(p.username) ?? Math.min(this.config.topN - 1, rankOf.get(p.username) - 1), now));
    const dur = this.config.roundDuration;
    this.eventTimes = this.eventTimes.filter(t => now - t <= 10000);
    const recent5 = this.eventTimes.filter(t => now - t <= 5000).length;
    const bt = this.battle;
    return {
      running: this.running,
      paused: this.paused,
      round: this.round,
      phase: this.phase,
      timeLeft: this.running ? Math.max(0, Math.ceil(dur - this.elapsedSec(now))) : dur,
      roundDuration: dur,
      config: structuredClone(this.config),
      camera: { ...this.camera },
      lighting: { ...this.lighting },
      musicTrack: this.musicTrack,
      danceStyle: this.danceStyle,
      players,
      totalPlayers: this.players.size,
      topSupporter: ranked[0] ? this.playerState(ranked[0], 1, 0, now) : null,
      recentGifts: this.recentGifts.map(g => ({ ...g })),
      vote: {
        active: this.vote.active,
        kind: this.vote.kind,
        question: this.vote.question,
        options: this.vote.options.map(o => ({ id: o.id, label: o.label, votes: o.votes })),
        secondsLeft: this.vote.active ? Math.max(0, Math.ceil((this.vote.endsAt - now) / 1000)) : 0,
      },
      battle: {
        active: bt.active,
        phase: bt.phase,
        a: bt.a,
        b: bt.b,
        aName: bt.a ? this.players.get(bt.a)?.displayName || bt.a : null,
        bName: bt.b ? this.players.get(bt.b)?.displayName || bt.b : null,
        votes: { ...bt.votes },
        secondsLeft: bt.active ? Math.max(0, Math.ceil((bt.endsAt - now) / 1000)) : 0,
        winner: bt.winner,
      },
      winners: this.winners.map(w => ({ ...w })),
      star: this.star ? { ...this.star } : null,
      starQueue: this.starQueue.map(q => q.username),
      stats: { ...this.stats },
      queueLength: this.queue.length,
      eventsPerSec: Math.round((recent5 / 5) * 100) / 100,
      tiktok: { ...this.tiktok },
      log: this.recentEvents.slice(0, 40).map(e => ({ ...e })),
    };
  }
}
