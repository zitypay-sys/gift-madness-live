// طبقة اتصال TikTok LIVE — مستقلة تمامًا عن محرك الديسكو.
//
// ⚠️ حقيقة مهمة: لا يوجد API رسمي عام من TikTok لاستقبال أحداث هدايا/تعليقات
// البث المباشر. هذه الطبقة تستخدم مكتبة tiktok-live-connector وهي مكتبة
// غير رسمية (reverse-engineered) تقرأ خدمة Webcast الداخلية، وتوقيع اتصال
// WebSocket يتم عبر خدمة Euler Stream الخارجية، وقد يتطلب مفتاح API
// (SIGN_API_KEY في بيئة السيرفر فقط — لا يوضع أبدًا في الواجهة).
// الحالة لا تُعرض «متصل» إلا بعد نجاح connect() فعلي، وأول حدث حقيقي يُسجَّل كدليل.

export class TikTokBridge {
  constructor(engine, { onSnapshot, onEvent } = {}) {
    this.onEvent = onEvent;
    this.engine = engine;
    this.onSnapshot = onSnapshot;
    this.connection = null;
    this.username = null;
    this.wantConnected = false;
    this.reconnectTimer = null;
    this.backoffMs = 5000;
  }

  async connect(username) {
    const clean = String(username || '').replace(/^@/, '').trim();
    if (!clean) throw new Error('اسم مستخدم TikTok مطلوب');
    this.username = clean;
    this.wantConnected = true;
    this.backoffMs = 5000;
    await this.#attempt();
  }

  async #attempt() {
    if (!this.wantConnected) return;
    this.engine.setTikTokStatus('connecting', { username: this.username, error: null });
    let TikTokLiveConnection;
    try {
      // تحميل كسول: وضع Demo يعمل حتى لو المكتبة غير مثبّتة
      ({ TikTokLiveConnection } = await import('tiktok-live-connector'));
    } catch (e) {
      this.engine.setTikTokStatus('error', { error: 'مكتبة tiktok-live-connector غير متاحة: ' + e.message });
      return;
    }
    const options = { enableExtendedGiftInfo: true, processInitialData: false };
    // مفتاح توقيع Euler Stream من بيئة السيرفر فقط
    if (process.env.SIGN_API_KEY) options.apiKey = process.env.SIGN_API_KEY;

    const conn = new TikTokLiveConnection(this.username, options);
    this.connection = conn;
    this.#bind(conn);
    try {
      const state = await conn.connect();
      this.backoffMs = 5000;
      this.engine.setTikTokStatus('connected', { username: this.username, error: null });
      this.engine.log('tiktok', '', `متصل فعليًا ببث @${this.username} (roomId: ${state?.roomId ?? '؟'}) — بانتظار أول حدث حقيقي`);
    } catch (err) {
      const msg = err?.message || String(err);
      const offline = /offline|not.*live|UserOffline/i.test(msg + err?.constructor?.name);
      this.engine.setTikTokStatus('error', {
        error: offline
          ? `@${this.username} ليس في بث حي الآن — ابدأ البث ثم اضغط Connect`
          : `فشل الاتصال: ${msg}`,
      });
      this.#scheduleReconnect();
    }
  }

  #scheduleReconnect() {
    if (!this.wantConnected) return;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.#attempt(), this.backoffMs);
    this.backoffMs = Math.min(60000, this.backoffMs * 2); // backoff حتى دقيقة
  }

  #bind(conn) {
    const eng = this.engine;
    // username ثابت للهوية/avatar، وdisplayName للعرض
    const userOf = d => d?.user?.uniqueId || d?.uniqueId || d?.user?.nickname || d?.nickname || 'مشاهد';
    const nameOf = d => d?.user?.nickname || d?.nickname || userOf(d);
    const idOf = d => d?.common?.msgId || d?.msgId || d?.id || undefined;

    conn.on('chat', d => {
      eng.markRealEvent();
      eng.ingestComment({ id: idOf(d), user: userOf(d), displayName: nameOf(d), text: d?.comment || '' });
      this.onEvent?.('comment', { user: userOf(d), displayName: nameOf(d), text: d?.comment || '' });
    });
    conn.on('gift', d => {
      eng.markRealEvent();
      const ext = d?.extendedGiftInfo || d?.giftDetails || {};
      eng.ingestGift({
        id: idOf(d),
        user: userOf(d),
        displayName: nameOf(d),
        giftId: d?.giftId ?? ext?.id ?? '',
        giftName: ext?.name || d?.giftName || 'Gift',
        coins: ext?.diamondCount ?? ext?.cost ?? d?.diamondCount ?? 0,
        repeatCount: d?.repeatCount ?? 1,
        // giftType 1 = هدية streak قابلة للتكرار؛ repeatEnd يأتي من المكتبة إن توفر
        repeatEnd: d?.repeatEnd !== undefined ? !!d.repeatEnd : undefined,
      });
      if (d?.repeatEnd !== false) this.onEvent?.('gift', { user: userOf(d), displayName: nameOf(d), giftName: ext?.name || d?.giftName || 'Gift' });
    });
    conn.on('like', d => {
      eng.markRealEvent();
      eng.ingestLike({ id: idOf(d), user: userOf(d), displayName: nameOf(d), count: d?.likeCount ?? d?.count ?? 1 });
    });
    conn.on('follow', d => {
      eng.markRealEvent();
      eng.ingestFollow({ id: idOf(d), user: userOf(d), displayName: nameOf(d) });
      this.onEvent?.('follow', { user: userOf(d), displayName: nameOf(d) });
    });
    conn.on('share', d => {
      eng.markRealEvent();
      eng.ingestShare({ id: idOf(d), user: userOf(d), displayName: nameOf(d) });
      this.onEvent?.('share', { user: userOf(d), displayName: nameOf(d) });
    });
    // بعض إصدارات المكتبة تجمع follow/share في حدث social
    conn.on('social', d => {
      eng.markRealEvent();
      const action = String(d?.displayType || d?.action || '').toLowerCase();
      if (action.includes('follow')) eng.ingestFollow({ id: idOf(d), user: userOf(d), displayName: nameOf(d) });
      else if (action.includes('share')) eng.ingestShare({ id: idOf(d), user: userOf(d), displayName: nameOf(d) });
      else eng.log('social', userOf(d), 'حدث اجتماعي من TikTok');
    });
    conn.on('member', d => { eng.markRealEvent(); eng.log('join', userOf(d), 'انضم إلى البث'); this.onEvent?.('join', { user: userOf(d), displayName: nameOf(d) }); });
    conn.on('streamEnd', () => {
      eng.setTikTokStatus('disconnected', { error: 'انتهى البث' });
      this.wantConnected = false;
      this.onSnapshot?.();
    });
    conn.on('disconnected', () => {
      if (!this.wantConnected) return;
      eng.setTikTokStatus('disconnected', { error: 'انقطع الاتصال — إعادة محاولة تلقائية' });
      this.onSnapshot?.(); // حفظ الحالة عند الانقطاع
      this.#scheduleReconnect();
    });
    conn.on('error', err => {
      eng.log('tiktok', '', 'خطأ اتصال: ' + (err?.message || err));
    });
  }

  async disconnect() {
    this.wantConnected = false;
    clearTimeout(this.reconnectTimer);
    try { await this.connection?.disconnect?.(); } catch { /* تجاهل */ }
    this.connection = null;
    this.engine.setTikTokStatus('disconnected', { error: null });
    this.onSnapshot?.();
  }
}
