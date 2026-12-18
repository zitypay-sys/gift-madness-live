// لوحة إدارة GIFT DISCO LIVE
const $ = id => document.getElementById(id);
let state = null;

function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(t._h); t._h = setTimeout(() => t.style.display = 'none', 2600);
}
async function post(path, body, okMsg) {
  try {
    const res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || res.status);
    if (okMsg) toast(okMsg);
    if (data.state) render(data.state);
    return data;
  } catch (e) { toast('⚠️ ' + e.message); }
}
const control = (action, extra = {}, msg) => post('/api/control', { action, ...extra }, msg);
const sendConfig = (patch, msg = '💾 حُفظت الإعدادات') => post('/api/config', { patch }, msg);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

document.querySelectorAll('[data-control]').forEach(b =>
  b.onclick = () => control(b.dataset.control, {}, '✅ ' + b.textContent.trim()));
document.querySelectorAll('[data-demo]').forEach(b =>
  b.onclick = () => post('/api/demo', { scenario: b.dataset.demo }, '🧪 Demo: ' + b.textContent.trim()));
document.querySelectorAll('[data-vote]').forEach(b =>
  b.onclick = () => control('vote', { kind: b.dataset.vote }, '🗳️ بدأ التصويت'));
document.querySelectorAll('[data-camera]').forEach(b =>
  b.onclick = () => control('camera', { mode: b.dataset.camera }, '📷 ' + b.textContent.trim()));
$('vote-resolve').onclick = () => control('vote_resolve', {}, '🗳️ حُسم التصويت');
$('demo-custom').onclick = () => post('/api/demo', {
  scenario: 'custom_gift', user: $('demo-user').value || 'مشاهد تجريبي',
  giftName: $('demo-gift').value || 'Rose', coins: +$('demo-coins').value || 0,
  count: +$('demo-count').value || 1,
}, '🎁 أُرسلت هدية تجريبية');
$('tiktok-connect').onclick = () =>
  post('/api/tiktok', { action: 'connect', username: $('tiktok-user').value.trim() }, '🔌 جارٍ اتصال TikTok…');
$('tiktok-disconnect').onclick = () => post('/api/tiktok', { action: 'disconnect' }, 'قطع الاتصال');
$('char-add').onclick = () => control('add_player',
  { username: $('char-user').value.trim(), points: +$('char-points').value || 0 }, '👤 أُضيفت الشخصية');

const LEVELS = ['GUEST', 'ACTIVE', 'DANCER', 'VIP', 'STAR', 'SUPERSTAR'];
$('thresholds').innerHTML = LEVELS.map((l, i) =>
  `<label>${i + 1}. ${l}<input type="number" id="thr-${i}" min="0"></label>`).join('');
$('save-points').onclick = () => {
  const thresholds = LEVELS.map((_, i) => Math.max(0, +$('thr-' + i).value || 0));
  sendConfig({
    thresholds,
    points: {
      comment: +$('pts-comment').value, like: +$('pts-like').value, vote: +$('pts-vote').value,
      share: +$('pts-share').value, follow: +$('pts-follow').value,
      giftBase: +$('pts-giftBase').value, coinMultiplier: +$('pts-coinMultiplier').value,
      freeCapPerMinute: +$('pts-freeCapPerMinute').value,
    },
    roundDuration: +$('cfg-round').value, battleDuration: +$('cfg-battle').value,
    graceSeconds: +$('cfg-grace').value, battleBonus: +$('cfg-bonus').value,
  });
};
$('cfg-volume').onchange = e => sendConfig({ volume: +e.target.value });
$('cfg-music').onchange = e => sendConfig({ music: e.target.checked });
$('cfg-muted').onchange = e => sendConfig({ muted: e.target.checked });
$('cfg-lang').onchange = e => sendConfig({ lang: e.target.value });
$('cfg-camera-auto').onchange = e => sendConfig({ cameraAuto: e.target.checked });

$('rule-add').onclick = () => {
  const rules = [...(state?.config?.giftRules || []), {
    id: 'rule-' + Date.now(), name: $('rule-name').value.trim(), giftId: $('rule-id').value.trim(),
    minCoins: +$('rule-coins').value || 0,
    points: $('rule-points').value === '' ? null : +$('rule-points').value,
    effect: $('rule-effect').value,
  }];
  sendConfig({ giftRules: rules }, '🎁 أُضيفت قاعدة الهدية');
};

function render(s) {
  state = s;
  const tk = s.tiktok || {};
  $('tiktok-pill').innerHTML = `TikTok: <b class="${tk.status === 'connected' ? 'ok' : tk.status === 'error' ? 'err' : ''}">${esc(tk.status || 'disconnected')}</b>${tk.username ? ' @' + esc(tk.username) : ''}${tk.firstRealEventAt ? ' ✅ حدث حقيقي' : ''}`;
  $('engine-pill').textContent = `المحرك: ${s.running ? (s.paused ? 'متوقف مؤقتًا' : 'يعمل') : 'متوقف'} · جولة ${s.round} · ${s.phase} · ${s.timeLeft}ث`;
  const st = s.stats || {};
  $('stats').innerHTML = [
    ['أحداث', st.events || 0], ['أحداث/ث', s.eventsPerSec ?? 0], ['هدايا', st.gifts || 0],
    ['عملات', st.coins || 0], ['تعليقات', st.comments || 0], ['لايكات', st.likes || 0],
    ['قائمة الانتظار', s.queueLength || 0], ['مكرر محذوف', st.deduped || 0],
  ].map(([k, v]) => `<div class="statbox"><div class="stat">${v}</div><small>${k}</small></div>`).join('');

  $('leaderboard').innerHTML = (s.players || []).map(p => `<tr>
    <td>${p.rank}</td><td><b>${esc(p.displayName || p.username)}</b><br><small class="mut">@${esc(p.username)} · avatar ${p.avatarId}</small></td>
    <td><span class="pill">${p.level} ${esc(p.levelName)}</span></td><td>${Math.round(p.score)}</td>
    <td>${Math.round(p.giftScore || 0)}</td><td>${esc(p.location)}${p.stageStatus && p.stageStatus !== 'none' ? ' 🎤' : ''}</td>
    <td><button data-stage="${esc(p.username)}" title="إرسال للمسرح">🎤</button>
        <button data-dance="${esc(p.username)}" title="رقص">💃</button>
        <button data-remove="${esc(p.username)}" title="حذف">🗑️</button></td></tr>`).join('')
    || '<tr><td colspan="7" class="mut">لا لاعبين بعد — جرّب Demo: 5 مشاهدين وهميين</td></tr>';
  document.querySelectorAll('[data-stage]').forEach(b => b.onclick = () => control('stage', { username: b.dataset.stage }, '🎤 إلى المسرح: ' + b.dataset.stage));
  document.querySelectorAll('[data-dance]').forEach(b => b.onclick = () => control('effect', { effect: 'dance', username: b.dataset.dance }, '💃 ' + b.dataset.dance));
  document.querySelectorAll('[data-remove]').forEach(b => b.onclick = () => control('remove_player', { username: b.dataset.remove }, '🗑️ حُذف ' + b.dataset.remove));
  $('winners').textContent = (s.winners?.length) ? '🏅 فائزون سابقون: ' + s.winners.map(w => w.username || w).join('، ') : '';

  const b = s.battle || {};
  $('battle-status').textContent = b.active ? `⚔️ معركة: ${b.a} ضد ${b.b} · ${b.phase} · ${b.secondsLeft}ث` : 'لا معركة الآن';
  const v = s.vote || {};
  $('vote-status').textContent = v.active
    ? `🗳️ ${v.question} (${v.secondsLeft}ث): ` + v.options.map(o => `${o.label}=${o.votes}`).join(' · ') : 'لا تصويت الآن';

  const c = s.config || {};
  if (document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'SELECT') {
    (c.thresholds || []).forEach((t, i) => { const el = $('thr-' + i); if (el) el.value = t; });
    const pts = c.points || {};
    for (const k of ['comment', 'like', 'vote', 'share', 'follow', 'giftBase', 'coinMultiplier', 'freeCapPerMinute']) {
      const el = $('pts-' + k); if (el && pts[k] != null) el.value = pts[k];
    }
    $('cfg-round').value = c.roundDuration ?? ''; $('cfg-battle').value = c.battleDuration ?? '';
    $('cfg-grace').value = c.graceSeconds ?? ''; $('cfg-bonus').value = c.battleBonus ?? '';
    $('cfg-volume').value = c.volume ?? 0.8; $('cfg-music').checked = !!c.music;
    $('cfg-muted').checked = !!c.muted; $('cfg-lang').value = c.lang || 'ar';
    $('cfg-camera-auto').checked = !!c.cameraAuto;
    if (c.tiktokUsername && !$('tiktok-user').value) $('tiktok-user').value = c.tiktokUsername;
  }
  $('gift-rules').innerHTML = (c.giftRules || []).map((r, i) => `<tr>
    <td>${esc(r.name || '—')}</td><td>${esc(r.giftId || '—')}</td><td>${r.minCoins || 0}</td>
    <td>${r.points ?? 'تلقائي'}</td><td>${esc(r.effect)}</td>
    <td><button data-rule-del="${i}">🗑️</button></td></tr>`).join('');
  document.querySelectorAll('[data-rule-del]').forEach(btn => btn.onclick = () => {
    const rules = [...(state.config.giftRules || [])]; rules.splice(+btn.dataset.ruleDel, 1);
    sendConfig({ giftRules: rules }, 'حُذفت القاعدة');
  });

  $('log').innerHTML = [...(s.log || [])].reverse().slice(0, 80).map(e =>
    `<div>${e.demo ? '🧪' : '•'} <b>${esc(e.user || '')}</b> ${esc(e.text || e.message || '')} <small class="mut">${e.at ? new Date(e.at).toLocaleTimeString('ar-EG') : ''}</small></div>`).join('');
}

async function refresh() {
  try { render(await (await fetch('/api/state')).json()); } catch { /* السيرفر غير متاح مؤقتًا */ }
}
refresh();
setInterval(refresh, 2000);
try {
  const ws = new WebSocket(`ws://${location.host}/ws`);
  ws.onmessage = m => { const d = JSON.parse(m.data); if (d.type === 'state') render(d.state); };
} catch { /* polling يكفي */ }
