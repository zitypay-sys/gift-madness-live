import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HostBrain, HostService, PROMO_LINES, isSpamOrAbuse } from '../server/host.js';

test('سؤال السعر: الرد واتساب فقط وبدون أي رقم سعر', () => {
  const b = new HostBrain();
  for (const q of ['بكام المتجر؟', 'كم سعر المتجر', 'ايه التكلفة؟', 'price please']) {
    const r = b.replyToComment({ user: 'u' + q, displayName: 'أحمد', text: q }, Date.now() + Math.random() * 1e9);
    assert.ok(r, q);
    assert.match(r, /كلمني واتساب وأبعتلك التفاصيل/);
    assert.doesNotMatch(r, /\d/, 'لا أرقام في رد السعر: ' + r);
  }
});

test('لا أسعار ولا أرقام مخترعة في كل العبارات الترويجية', () => {
  assert.ok(PROMO_LINES.length >= 30, 'تنوع كافٍ للكلام المتواصل');
  assert.equal(new Set(PROMO_LINES).size, PROMO_LINES.length, 'بدون تكرار');
  for (const line of PROMO_LINES) {
    assert.doesNotMatch(line, /\d/, line);
    assert.doesNotMatch(line, /ريال|جنيه|دولار|خصم|مجانا|مجاني/, line);
  }
});

test('السبام والإساءات والروابط تُتجاهل', () => {
  const b = new HostBrain();
  assert.equal(b.replyToComment({ user: 'a', displayName: 'x', text: 'https://spam.com ادخل' }), null);
  assert.equal(b.replyToComment({ user: 'b', displayName: 'x', text: 'كسسسسسسسس' }), null);
  assert.equal(b.replyToComment({ user: 'c', displayName: 'x', text: 'اربح اربح اربح اربح' }), null);
  assert.equal(isSpamOrAbuse('fuck you'), true);
  assert.equal(isSpamOrAbuse('عندي مشروع حلويات'), false);
});

test('cooldown لكل مستخدم ولا تكرار نفس التعليق', () => {
  const b = new HostBrain({ userCooldownMs: 20000 });
  const t0 = 1_000_000;
  assert.ok(b.replyToComment({ user: 'u1', displayName: 'سارة', text: 'ازاي ابدا؟' }, t0));
  assert.equal(b.replyToComment({ user: 'u1', displayName: 'سارة', text: 'ازاي ابدا؟' }, t0 + 1000), null);
  assert.equal(b.replyToComment({ user: 'u1', displayName: 'سارة', text: 'سؤال تاني؟' }, t0 + 2000), null);
  assert.ok(b.replyToComment({ user: 'u2', displayName: 'عمر', text: 'ازاي ابدا؟' }, t0 + 2000));
  assert.ok(b.replyToComment({ user: 'u1', displayName: 'سارة', text: 'الدفع ازاي؟' }, t0 + 21000));
});

test('ردود الأسئلة الأساسية بالعامية وبالاسم', () => {
  const b = new HostBrain({ userCooldownMs: 0 });
  const cases = [
    ['عندي مشروع حلويات وعاوز متجر', /الحلويات/],
    ['الدفع الالكتروني متاح؟', /مزود الدفع/],
    ['الشحن والتوصيل ازاي؟', /الشحن/],
    ['ممكن اشوف نموذج قبل ما التزم؟', /نموذج/],
    ['عاوز اشوف امثلة شغلك', /واتساب/],
    ['السلام عليكم', /نورت/],
    ['رقم الواتساب ايه؟', /واتساب/],
  ];
  cases.forEach(([q, re], i) => {
    const r = b.replyToComment({ user: 'u' + i, displayName: 'نورة', text: q }, 2_000_000 + i * 1000);
    assert.match(r, re, q + ' => ' + r);
    assert.match(r, /نورة/, 'يخاطب بالاسم');
    assert.doesNotMatch(r, /\d/);
  });
});

test('ترحيب وهدايا ومتابعة ومشاركة بدون تكرار متتالٍ', () => {
  const b = new HostBrain();
  assert.match(b.welcome({ user: 'x', displayName: 'خالد' }, 1000), /خالد/);
  assert.equal(b.welcome({ user: 'x', displayName: 'خالد' }, 2000), null);
  assert.match(b.giftThanks({ displayName: 'ريم' }), /ريم/);
  assert.match(b.followThanks({ displayName: 'ريم' }), /المتابعة/);
  assert.match(b.shareThanks({ displayName: 'ريم' }), /مشاركة/);
  const p1 = b.nextPromo(); b.markSpoken(p1);
  assert.notEqual(b.nextPromo(), p1);
});

test('خدمة المذيع: حقن مخصص له أولوية، تسجيل تعليقات، حد الطابور', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'host-'));
  const svc = new HostService({ dataDir: dir, enabled: true, continuous: false });
  try {
    const reply = svc.handleComment({ user: 'u1', displayName: 'ليان', text: 'بكام المتجر؟' });
    assert.match(reply, /كلمني واتساب/);
    assert.equal(svc.recentComments[0].text, 'بكام المتجر؟');
    assert.ok(fs.existsSync(path.join(dir, 'host-comments.jsonl')));
    const custom = svc.sayCustom('أهلاً ليان، فارس بيقولك ابعتيلنا صور منتجاتك واتساب وهنعملك النموذج.');
    assert.equal(custom.priority, 3);
    assert.equal(svc.sayCustom('أهلاً ليان، فارس بيقولك ابعتيلنا صور منتجاتك واتساب وهنعملك النموذج.'), null, 'لا تكرار في الطابور');
    // محاكاة جاهزية الصوت لاختبار أولوية السحب
    for (const q of svc.queue) { q.status = 'ready'; q.file = '/tmp/x.mp3'; }
    assert.equal(svc.pullReady().kind, 'custom', 'المخصص يُسحب قبل الردود والدوري');
    svc.setEnabled(false);
    assert.equal(svc.handleComment({ user: 'u2', displayName: 'عمر', text: 'ازاي ابدا؟' }), null);
    assert.equal(svc.recentComments[0].user, 'u2', 'التسجيل للمراقبة يعمل حتى والمذيع متوقف');
  } finally {
    clearInterval(svc.timer);
  }
});
