'use strict';
/* GIFT MADNESS LIVE — admin dashboard logic.
   Talks to the server exactly per contract:
   GET /api/state · WS /ws {type:'state',state} · POST /api/control · /api/config · /api/demo · /api/tiktok */

const $ = (id) => document.getElementById(id);
const esc = (v) => String(v == null ? '' : v)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : (d || 0); };

const EFFECTS = [
  ['dance', '💃 رقص'], ['heart', '❤️ قلوب'], ['celebrate', '🎉 احتفال'],
  ['surprise', '🎁 مفاجأة'], ['king', '👑 تتويج ملك'], ['cinematic', '🎬 سينمائي'],
  ['hammer', '🔨 مطرقة'], ['water', '💦 مية'], ['banana', '🍌 موزة'],
  ['rocket', '🚀 صاروخ'], ['portal', '🌀 بوابة'], ['jump', '🦘 قفزة'],
  ['move_left', '⬅️ تحرك شمال'], ['move_right', '➡️ تحرك يمين'],
  ['rescue', '🛟 إنقاذ'], ['energy_blast', '⚡ انفجار طاقة'],
];
const PHASE_LABELS = {
  idle: 'في الانتظار', intro: 'الافتتاحية', play: 'اللعب جارٍ',
  surprise: 'مفاجأة!', boss: 'معركة أبو كرش', result: 'النتيجة',
};
const TIKTOK_LABELS = {
  disconnected: 'غير متصل', connecting: 'جارٍ الاتصال…',
  connected: 'متصل بالبث', error: 'خطأ في الاتصال',
};
const EVENT_LABELS = {
  gift: 'هدية', comment: 'تعليق', like: 'لايك', join: 'انضمام',
  follow: 'متابعة', share: 'مشاركة', system: 'نظام', demo: 'تجريبي',
  boss: 'زعيم', vote: 'تصويت', effect: 'مؤثر', control: 'تحكم',
};

/* ---------- Toasts ---------- */
function toast(msg, ok) {
  const box = $('toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + (ok ? 'ok' : 'err');
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3600);
}

/* ---------- API helper ---------- */
async function post(path, body, okMsg) {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    let data = null;
    const text = await res.text();
    if (text) { try { data = JSON.parse(text); } catch (_) { /* plain text */ } }
    if (!res.ok) {
      const detail = (data && (data.error || data.message)) || text || ('HTTP ' + res.status);
      throw new Error(detail);
    }
    if (data && data.state) applyState(data.state);
    if (okMsg) toast(okMsg, true);
    return data;
  } catch (err) {
    toast('❌ فشل الطلب: ' + (err && err.message ? err.message : err), false);
    return null;
  }
}
const control = (action, okMsg) => post('/api/control', { action }, okMsg);
const sendConfig = (patch, okMsg) => post('/api/config', { patch }, okMsg);

/* ---------- Effects buttons ---------- */
(function buildEffects() {
  const box = $('effectsBox');
  EFFECTS.forEach(([id, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.dataset.effect = id;
    b.addEventListener('click', () =>
      post('/api/control', { action: 'effect', effect: id }, '✨ تم تشغيل مؤثر: ' + label));
    box.appendChild(b);
  });
})();

/* ---------- Round control ---------- */
const CONTROL_MSGS = {
  start: '▶ بدأت الجولة', stop: '⏹ تم إيقاف الجولة', pause: '⏸ إيقاف مؤقت',
  resume: '⏵ تم الاستئناف', restart: '🔄 أعيدت الجولة',
  boss: '👑 أبو كرش في الطريق!', vote_start: '🗳️ بدأ التصويت',
  vote_resolve: '✅ تم حسم التصويت',
};
document.querySelectorAll('[data-control]').forEach((b) => {
  b.addEventListener('click', () => control(b.dataset.control, CONTROL_MSGS[b.dataset.control]));
});

$('saveRoundBtn').addEventListener('click', async () => {
  const patch = {
    roundDuration: num($('roundDuration').value),
    bossSeconds: num($('bossSeconds').value),
    energyMax: num($('energyMax').value),
  };
  if (patch.roundDuration <= 0 || patch.bossSeconds <= 0 || patch.energyMax <= 0) {
    toast('❌ القيم لازم تكون أرقامًا موجبة', false); return;
  }
  const r = await sendConfig(patch, '💾 تم حفظ إعدادات الجولة');
  if (r) ['roundDuration', 'bossSeconds', 'energyMax'].forEach((id) => { delete $(id).dataset.dirty; });
});

/* ---------- Demo simulator ---------- */
const DEMO_MSGS = {
  rose: '🌹 أُرسلت وردة تجريبية', rose20: '🌹 أُرسلت 20 وردة',
  mixed: '🎁 أُرسلت هدايا مختلطة', viewers: '👥 وصلت موجة مشاهدين',
  comment_ok: '💬 أُرسل تعليق معروف', comment_unknown: '❓ أُرسل تعليق غير معروف',
  likes: '❤️ أُرسلت لايكات', disconnect: '🔌 فصل تجريبي',
  reconnect: '🔗 إعادة وصل تجريبية',
};
document.querySelectorAll('[data-demo]').forEach((b) => {
  b.addEventListener('click', () =>
    post('/api/demo', { scenario: b.dataset.demo }, DEMO_MSGS[b.dataset.demo] || '🧪 تم تنفيذ السيناريو'));
});

$('sendGiftBtn').addEventListener('click', () => {
  const giftName = $('giftName').value.trim();
  if (!giftName) { toast('❌ اكتب اسم الهدية أولًا', false); return; }
  post('/api/demo', {
    scenario: 'gift',
    giftName,
    coins: num($('giftCoins').value),
    repeatCount: Math.max(1, num($('giftRepeat').value, 1)),
    user: $('giftUser').value.trim() || 'demo_user',
  }, '🎁 أُرسلت الهدية التجريبية: ' + giftName);
});

$('sendCommentBtn').addEventListener('click', () => {
  const text = $('commentText').value.trim();
  if (!text) { toast('❌ اكتب نص التعليق أولًا', false); return; }
  post('/api/demo', {
    scenario: 'comment', text,
    user: $('commentUser').value.trim() || 'demo_user',
  }, '💬 أُرسل التعليق التجريبي');
});
$('commentText').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('sendCommentBtn').click();
});

$('sendLikesBtn').addEventListener('click', () => {
  const count = Math.max(1, num($('likeCount').value, 1));
  post('/api/demo', { scenario: 'like', count }, '❤️ أُرسلت ' + count + ' لايك تجريبي');
});

/* ---------- Character / arena / language ---------- */
$('saveCharBtn').addEventListener('click', async () => {
  const patch = {
    character: { name: $('charName').value.trim() || 'فلفل', color: $('charColor').value },
    arena: $('arenaSelect').value,
    lang: $('langSelect').value,
  };
  const r = await sendConfig(patch, '💾 تم حفظ الشخصية والساحة واللغة');
  if (r) ['charName', 'charColor', 'arenaSelect', 'langSelect'].forEach((id) => { delete $(id).dataset.dirty; });
});

/* ---------- Audio (saves immediately) ---------- */
$('volumeRange').addEventListener('input', () => {
  $('volumeVal').textContent = Math.round(num($('volumeRange').value) * 100) + '%';
});
$('volumeRange').addEventListener('change', async () => {
  const r = await sendConfig({ volume: num($('volumeRange').value) }, '🔊 تم حفظ مستوى الصوت');
  if (r) delete $('volumeRange').dataset.dirty;
});
$('mutedToggle').addEventListener('change', async (e) => {
  const r = await sendConfig({ muted: e.target.checked }, e.target.checked ? '🔇 تم كتم الصوت' : '🔊 تم إلغاء الكتم');
  if (r) delete e.target.dataset.dirty;
});
$('musicToggle').addEventListener('change', async (e) => {
  const r = await sendConfig({ music: e.target.checked }, e.target.checked ? '🎵 الموسيقى شغالة' : '🎵 الموسيقى متوقفة');
  if (r) delete e.target.dataset.dirty;
});

/* ---------- TikTok connect / disconnect ---------- */
$('tiktokConnect').addEventListener('click', () => {
  const username = $('tiktokUser').value.trim().replace(/^@/, '');
  if (!username) { toast('❌ اكتب اسم مستخدم TikTok أولًا', false); return; }
  post('/api/tiktok', { action: 'connect', username },
    '🔗 جارٍ الاتصال ببث @' + username + ' — الحالة هتتحدث عند النجاح الفعلي');
});
$('tiktokDisconnect').addEventListener('click', () =>
  post('/api/tiktok', { action: 'disconnect' }, '🔌 تم طلب قطع اتصال TikTok'));

/* ---------- OBS ---------- */
$('obsUrl').value = window.location.origin + '/live?obs=1';
$('copyObsBtn').addEventListener('click', async () => {
  const url = $('obsUrl').value;
  try {
    await navigator.clipboard.writeText(url);
    toast('📋 تم نسخ رابط OBS', true);
  } catch (_) {
    $('obsUrl').select();
    try {
      document.execCommand('copy');
      toast('📋 تم نسخ رابط OBS', true);
    } catch (e) {
      toast('❌ تعذّر النسخ التلقائي — انسخ الرابط يدويًا', false);
    }
  }
});

/* ---------- Gift rules editor ---------- */
let localRules = [];
let rulesDirty = false;
let lastRulesSignature = '';

function effectOptions(selected) {
  return EFFECTS.map(([id, label]) =>
    '<option value="' + id + '"' + (id === selected ? ' selected' : '') + '>' + esc(label) + '</option>'
  ).join('');
}

function renderRules() {
  const body = $('giftRulesBody');
  if (!localRules.length) {
    body.innerHTML = '<tr><td colspan="5" class="empty">لا توجد قواعد بعد — اضغط «إضافة قاعدة»</td></tr>';
    return;
  }
  body.innerHTML = localRules.map((r, i) =>
    '<tr data-idx="' + i + '">' +
      '<td><input type="text" data-field="giftId" value="' + esc(r.giftId) + '" placeholder="مثال: 5655" dir="ltr" style="text-align:left"></td>' +
      '<td><input type="text" data-field="name" value="' + esc(r.name) + '" placeholder="Rose"></td>' +
      '<td><input type="number" data-field="minCoins" value="' + esc(num(r.minCoins)) + '" min="0" inputmode="numeric"></td>' +
      '<td><select data-field="action">' + effectOptions(r.action) + '</select></td>' +
      '<td><button type="button" class="small danger" data-del="' + i + '">🗑 حذف</button></td>' +
    '</tr>'
  ).join('');
}

function collectRulesFromDom() {
  const rows = $('giftRulesBody').querySelectorAll('tr[data-idx]');
  const out = [];
  rows.forEach((tr, i) => {
    const get = (f) => tr.querySelector('[data-field="' + f + '"]').value;
    out.push({
      id: (localRules[i] && localRules[i].id) || ('rule-' + Date.now() + '-' + i),
      giftId: get('giftId').trim(),
      name: get('name').trim(),
      minCoins: Math.max(0, num(get('minCoins'))),
      action: get('action'),
    });
  });
  return out;
}

$('giftRulesBody').addEventListener('input', () => { rulesDirty = true; });
$('giftRulesBody').addEventListener('change', () => { rulesDirty = true; });
$('giftRulesBody').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-del]');
  if (!btn) return;
  localRules = collectRulesFromDom();
  localRules.splice(num(btn.dataset.del), 1);
  rulesDirty = true;
  renderRules();
  toast('🗑 حُذفت القاعدة من الجدول — اضغط «حفظ» لتثبيت الحذف على السيرفر', true);
});

$('addRuleBtn').addEventListener('click', () => {
  localRules = collectRulesFromDom();
  localRules.push({
    id: 'rule-' + Date.now(),
    giftId: '', name: '', minCoins: 1, action: EFFECTS[0][0],
  });
  rulesDirty = true;
  renderRules();
  const inputs = $('giftRulesBody').querySelectorAll('tr[data-idx] input[data-field="giftId"]');
  if (inputs.length) inputs[inputs.length - 1].focus();
});

$('saveRulesBtn').addEventListener('click', async () => {
  const rules = collectRulesFromDom();
  const bad = rules.find((r) => !r.giftId && !r.name);
  if (bad) { toast('❌ كل قاعدة تحتاج giftId أو اسم هدية على الأقل', false); return; }
  const r = await sendConfig({ giftRules: rules }, '💾 تم حفظ قواعد ربط الهدايا (' + rules.length + ')');
  if (r) {
    localRules = rules;
    rulesDirty = false;
    lastRulesSignature = JSON.stringify(rules);
  }
});

/* ---------- Dirty tracking: never overwrite what the user is editing ---------- */
['roundDuration', 'bossSeconds', 'energyMax', 'charName', 'charColor',
 'arenaSelect', 'langSelect', 'volumeRange', 'mutedToggle', 'musicToggle',
 'tiktokUser'].forEach((id) => {
  const el = $(id);
  if (!el) return;
  el.addEventListener('input', () => { el.dataset.dirty = '1'; });
  el.addEventListener('change', () => { el.dataset.dirty = '1'; });
});
function syncInput(id, value) {
  const el = $(id);
  if (!el || value == null) return;
  if (document.activeElement === el || el.dataset.dirty) return;
  if (el.type === 'checkbox') el.checked = !!value;
  else el.value = value;
}

/* ---------- Rendering state ---------- */
function fmtTime(ts) {
  if (ts == null || ts === '') return '';
  let d = typeof ts === 'number' ? new Date(ts < 1e12 ? ts * 1000 : ts) : new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function fmtClock(sec) {
  sec = Math.max(0, Math.round(num(sec)));
  const m = Math.floor(sec / 60), s = sec % 60;
  return m + ':' + String(s).padStart(2, '0');
}

function applyState(state) {
  if (!state || typeof state !== 'object') return;
  const cfg = state.config || {};
  const tk = state.tiktok || {};
  const boss = state.boss || {};
  const combo = state.combo || {};
  const vote = state.vote || {};
  const stats = state.stats || {};

  /* Header */
  const tkStatus = TIKTOK_LABELS[tk.status] ? tk.status : 'disconnected';
  $('connDot').className = 'dot ' + tkStatus;
  $('connText').textContent = 'TikTok: ' + TIKTOK_LABELS[tkStatus] +
    (tk.username ? ' (@' + tk.username + ')' : '');
  $('fpsVal').textContent = state.fps == null ? '—' : Math.round(num(state.fps));
  $('queueVal').textContent = num(state.queueLength);
  $('phaseVal').textContent = (PHASE_LABELS[state.phase] || state.phase || '—') +
    (state.paused ? ' (موقوف مؤقتًا)' : '') + (state.running ? '' : ' · متوقف');
  $('timerVal').textContent = state.running || state.timeLeft ? fmtClock(state.timeLeft) : '—';

  /* Meters */
  const eMax = num(state.energyMax, num(cfg.energyMax));
  const energy = num(state.energy);
  $('energyVal').textContent = Math.round(energy) + ' / ' + Math.round(eMax);
  $('energyBar').style.width = (eMax > 0 ? Math.min(100, energy / eMax * 100) : 0) + '%';
  $('roundVal').textContent = state.round == null ? '—' : ('#' + state.round) +
    (state.roundDuration ? ' · مدتها ' + fmtClock(state.roundDuration) : '');

  if (boss.active) {
    $('bossVal').textContent = Math.round(num(boss.hp)) + ' / ' + Math.round(num(boss.maxHp)) + ' HP';
    $('bossBar').style.width = (num(boss.maxHp) > 0
      ? Math.max(0, Math.min(100, num(boss.hp) / num(boss.maxHp) * 100)) : 0) + '%';
  } else {
    $('bossVal').textContent = 'الزعيم غير نشط';
    $('bossBar').style.width = '0%';
  }
  $('bossMood').textContent = boss.mood || '—';

  $('comboVal').textContent = '×' + num(combo.count);
  $('comboLabel').textContent = combo.label || (num(combo.count) > 0 ? 'كومبو شغال!' : 'لا يوجد كومبو بعد');

  if (vote.active && Array.isArray(vote.options) && vote.options.length) {
    $('voteTimer').textContent = 'متبقي ' + Math.round(num(vote.secondsLeft)) + ' ث';
    $('voteList').innerHTML = vote.options.map((o) =>
      '<div class="vote-opt"><span>' + esc(o.label || o.id) + '</span><b>' + num(o.votes) + ' صوت</b></div>'
    ).join('');
  } else {
    $('voteTimer').textContent = '';
    $('voteList').innerHTML = '<div class="empty" style="padding:6px 0">لا يوجد تصويت نشط</div>';
  }

  /* Stats */
  $('statGifts').textContent = num(stats.gifts).toLocaleString('ar-EG');
  $('statCoins').textContent = num(stats.coins).toLocaleString('ar-EG');
  $('statComments').textContent = num(stats.comments).toLocaleString('ar-EG');
  $('statLikes').textContent = num(stats.likes).toLocaleString('ar-EG');
  $('statUnknown').textContent = num(stats.unknownComments).toLocaleString('ar-EG');
  $('statDeduped').textContent = num(stats.deduped).toLocaleString('ar-EG');
  $('statRate').textContent = num(stats.rateLimited).toLocaleString('ar-EG');

  /* Supporters */
  const sup = Array.isArray(state.supporters) ? state.supporters : [];
  $('supportersList').innerHTML = sup.length
    ? sup.map((s, i) =>
        '<li class="sup-item"><span>' + (i + 1) + '. <b>' + esc(s.user || '—') + '</b> ' +
        '<span class="gifts">(' + num(s.gifts) + ' هدية)</span></span>' +
        '<span class="coins">🪙 ' + num(s.coins).toLocaleString('ar-EG') + '</span></li>'
      ).join('')
    : '<li class="empty">لسه مفيش داعمين — الهدايا هتظهر هنا</li>';

  /* Recent events */
  const evs = Array.isArray(state.recentEvents) ? state.recentEvents : [];
  $('eventsList').innerHTML = evs.length
    ? evs.slice().reverse().map((ev) =>
        '<div class="ev"><time>' + esc(fmtTime(ev.ts)) + '</time>' +
        '<span class="tag">' + esc(EVENT_LABELS[ev.type] || ev.type || 'حدث') + '</span>' +
        '<span>' + (ev.user ? '<span class="who">' + esc(ev.user) + '</span> ' : '') +
        esc(ev.text || '') + '</span></div>'
      ).join('')
    : '<div class="empty">لا توجد أحداث بعد</div>';

  /* TikTok panel */
  $('tiktokStatusDetail').textContent = TIKTOK_LABELS[tkStatus] +
    (tk.username ? ' — @' + tk.username : '');
  $('tiktokLastEvent').textContent = tk.lastEventAt
    ? '· آخر حدث: ' + fmtTime(tk.lastEventAt) : '';
  $('tiktokError').textContent = tk.error ? ('⚠️ ' + tk.error) : '';
  if (tk.username) syncInput('tiktokUser', tk.username);

  /* Config inputs (only when not being edited) */
  syncInput('roundDuration', cfg.roundDuration);
  syncInput('bossSeconds', cfg.bossSeconds);
  syncInput('energyMax', cfg.energyMax);
  syncInput('arenaSelect', cfg.arena);
  syncInput('langSelect', cfg.lang);
  if (cfg.character) {
    syncInput('charName', cfg.character.name);
    if (/^#[0-9a-fA-F]{6}$/.test(cfg.character.color || '')) syncInput('charColor', cfg.character.color);
  }
  if (cfg.volume != null && document.activeElement !== $('volumeRange') && !$('volumeRange').dataset.dirty) {
    $('volumeRange').value = num(cfg.volume);
    $('volumeVal').textContent = Math.round(num(cfg.volume) * 100) + '%';
  }
  syncInput('mutedToggle', cfg.muted);
  syncInput('musicToggle', cfg.music);

  /* Gift rules (only when table isn't being edited) */
  if (Array.isArray(cfg.giftRules) && !rulesDirty &&
      !$('giftRulesBody').contains(document.activeElement)) {
    const sig = JSON.stringify(cfg.giftRules);
    if (sig !== lastRulesSignature) {
      lastRulesSignature = sig;
      localRules = cfg.giftRules.map((r) => ({
        id: r.id || ('rule-' + Math.random().toString(36).slice(2, 9)),
        giftId: r.giftId == null ? '' : String(r.giftId),
        name: r.name || '',
        minCoins: num(r.minCoins),
        action: EFFECTS.some(([id]) => id === r.action) ? r.action : EFFECTS[0][0],
      }));
      renderRules();
    }
  }
}

/* ---------- Live updates: WebSocket + polling fallback ---------- */
let pollTimer = null;
let wsRetryTimer = null;

async function pollOnce() {
  try {
    const res = await fetch('/api/state');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    applyState(data && data.state ? data.state : data);
  } catch (_) { /* keep last known state; next poll retries */ }
}
function startPolling() {
  if (pollTimer) return;
  pollOnce();
  pollTimer = setInterval(pollOnce, 2000);
}
function stopPolling() {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
}

function connectWs() {
  let ws;
  try {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(proto + '//' + window.location.host + '/ws');
  } catch (_) {
    startPolling();
    scheduleWsRetry();
    return;
  }
  ws.addEventListener('open', () => stopPolling());
  ws.addEventListener('message', (e) => {
    try {
      const msg = JSON.parse(e.data);
      if (msg && msg.type === 'state' && msg.state) applyState(msg.state);
      /* {type:'action'} messages are for the game screen; the panel only mirrors state. */
    } catch (_) { /* ignore malformed frames */ }
  });
  const onDown = () => { startPolling(); scheduleWsRetry(); };
  ws.addEventListener('close', onDown);
  ws.addEventListener('error', () => { try { ws.close(); } catch (_) { onDown(); } });
}
function scheduleWsRetry() {
  if (wsRetryTimer) return;
  wsRetryTimer = setTimeout(() => { wsRetryTimer = null; connectWs(); }, 5000);
}

/* ---------- Boot ---------- */
renderRules();
pollOnce();   // paint immediately even before WS opens
connectWs();
