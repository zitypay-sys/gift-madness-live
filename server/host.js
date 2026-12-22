// مذيع ترويجي صوتي بالعامية المصرية — محرك ردود بقواعد/كلمات مفتاحية (بدون LLM خارجي)
// قواعد صارمة: ممنوع ذكر أي سعر نهائيًا، لا وعود مبالغ فيها، لا أرقام مخترعة.
// سؤال السعر رده دائمًا: «كلمني واتساب وأبعتلك التفاصيل».
import { EventEmitter } from 'node:events';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const WHATSAPP_DISPLAY = '+20 121 227 5273';

export function normalizeAr(s = '') {
  return String(s)
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/ـ/g, '').toLowerCase().trim();
}

const ABUSE = ['كس', 'طيز', 'شرموط', 'قحبه', 'منيك', 'زب', 'fuck', 'shit', 'bitch', 'porn', 'سكس'];
export function isSpamOrAbuse(text = '') {
  const t = normalizeAr(text);
  if (!t) return true;
  if (/https?:\/\/|www\.|\.com|\.net|t\.me|bit\.ly/.test(t)) return true;
  if (ABUSE.some(w => t.includes(w))) return true;
  if (/(.)\1{7,}/.test(t)) return true;                 // تكرار حرف مبالغ فيه
  const words = t.split(/\s+/);
  if (words.length >= 4 && new Set(words).size === 1) return true; // نفس الكلمة مكررة
  return false;
}

const cleanName = n => String(n || '').replace(/[<>{}[\]\\]/g, '').trim().slice(0, 24) || 'يا نجم';

// عبارات ترويجية متواصلة متنوعة — بدون أي سعر أو رقم مخترع
export const PROMO_LINES = [
  'أهلاً بيكم في لايف فارس القرش، هنا بنعمل متاجر إلكترونية فخمة تخلي منتجاتك تليق بيك وبعملائك.',
  'عندك مشروع ولسه بتبيع من الرسائل بس؟ متجرك الإلكتروني هيجمع منتجاتك كلها في مكان واحد شيك ومرتب.',
  'أحلى حاجة عند فارس إنك بتشوف نموذج متجرك بمنتجاتك الحقيقية قبل أي التزام، تشوف بعينك وبعدين تقرر.',
  'اكتب في التعليقات مشروعك إيه، حلويات ولا عطور ولا ملابس، والمذيع هيرد عليك على طول.',
  'متجرك عندنا بيشتغل على الموبايل بشكل ممتاز، لأن أغلب عملائك بيطلبوا من موبايلاتهم.',
  'الطلبات بتوصل على واتساب بشكل منظم، اسم العميل وطلبه وعنوانه، من غير لخبطة الرسائل.',
  'لو عجبك اللي بتسمعه اعمل متابعة وشارك اللايف مع صاحب مشروع تعرفه، ممكن تكون سبب في رزقه.',
  'تصميم فخم بهوية براندك وألوانك، متجر يدي عميلك ثقة من أول ثانية يدخل فيها.',
  'فارس بيهتم بالتفاصيل الصغيرة، صور المنتجات، ترتيب الأقسام، وسهولة الطلب خطوة بخطوة.',
  'سؤال بيجيلنا كتير، أبدأ إزاي؟ ببساطة كلمنا واتساب، الرقم ظاهر على الشاشة، وابعت صور منتجاتك.',
  'عندك كافيه أو مخبز؟ متجرك يعرض المنيو والمنتجات بشكل يفتح النفس ويخلي الطلب سهل.',
  'الدفع الإلكتروني ممكن يتربط على حسابك أنت، بشرط موافقة مزود الدفع على مستنداتك، وده بنوضحهولك من الأول.',
  'متجرك مش مجرد صفحة، دي واجهة مشروعك قدام الناس، ولازم تكون في مستوى شغلك وتعبك.',
  'اكتب كلمة متجر في التعليقات لو عاوز تعرف التفاصيل، أو كلمنا واتساب على الرقم اللي على الشاشة.',
  'بنعمل نموذج بمنتجاتك أنت، مش صور جاهزة، عشان تشوف متجرك الحقيقي قبل ما تلتزم بأي حاجة.',
  'كل ما تكبس لايك وتشارك، اللايف يوصل لناس أكتر، ويمكن صاحب مشروع يستفيد بسببك.',
  'عندك براند عطور أو بخور؟ تخيل منتجاتك معروضة بتصميم فخم يليق بريحتها وقيمتها.',
  'العميل بيحب السهولة، يدخل يلاقي المنتج والسعر وزر الطلب واضح، من غير ما يسأل ويستنى الرد.',
  'فارس القرش بيشتغل مع أصحاب المشاريع الصغيرة وبيفهم ظروفهم، وبيقدم شغل نضيف يستاهله مشروعك.',
  'لو عندك منتجات حلوة بس عرضها ضعيف، المشكلة ممكن تكون في الواجهة مش في المنتج نفسه.',
  'تابعنا واكتب سؤالك في التعليقات، أي سؤال عن المتاجر هنجاوبك عليه هنا في اللايف.',
  'متجرك الإلكتروني شغال وانت نايم، العميل يدخل ويطلب في أي وقت، وطلباته توصلك على واتساب.',
  'بنرتب لك الأقسام والمنتجات بشكل يخلي العميل يوصل للي عاوزه بسرعة ومن غير ما يتوه.',
  'عندك مشروع هدايا أو ورد؟ العرض الجميل بيفرق جدًا، ومتجرك هيكون واجهة تليق بذوقك.',
  'مش لازم تكون خبير تقنية، فارس بيظبط لك كل حاجة ويسلمك متجر جاهز تستقبل عليه طلبات.',
  'شارك اللايف مع أي حد عنده مشروع، واكتب في التعليقات أنت من أي مدينة.',
  'الثقة بتتبني من الشكل، متجر مرتب وفخم يخلي عميلك يطلب وهو مطمن.',
  'لو بتفكر تبدأ مشروعك، المتجر الإلكتروني خطوة أساسية من أول يوم، مش رفاهية.',
  'كلمنا واتساب وابعت اسم مشروعك وصور منتجاتك، وهنوريك نموذج متجرك قبل أي التزام.',
  'أصحاب المشاريع اللي معانا في اللايف، اكتبوا مشروعكم في التعليقات وخلينا نرحب بيكم بالاسم.',
  'متجرك بهويتك أنت، شعارك وألوانك واسمك، مش قالب شبه كل الناس.',
  'الطلب من متجرك أسهل على عميلك من الرسائل، وهو ده اللي بيخليه يرجع يطلب تاني.',
  'فارس بيحب شغله وبيتابعه لحظة بلحظة، وده بيبان في جودة المتاجر اللي بيطلعها.',
  'عندك سؤال عن الشحن أو الدفع أو البداية؟ اكتبه في التعليقات وهنرد عليك فورًا.',
  'اللايف ده معمول عشانك، اسأل وشارك وتابع، وخلي مشروعك ياخد الخطوة اللي يستحقها.',
  'وجود متجر إلكتروني بيخلي مشروعك شكله أكبر وأقوى قدام عملائك ومنافسينك.',
];

const REPLIES = {
  price: [
    n => `أهلاً ${n}، كلمني واتساب وأبعتلك التفاصيل، الرقم ظاهر على الشاشة.`,
    n => `${n}، كلمني واتساب وأبعتلك التفاصيل على طول، الرقم قدامك على الشاشة.`,
  ],
  contact: [
    n => `${n}، كلمنا واتساب على الرقم اللي ظاهر على الشاشة، وابعت اسم مشروعك وصور منتجاتك.`,
    n => `أهلاً ${n}، التواصل واتساب والرقم على الشاشة، مستنيين رسالتك.`,
  ],
  start: [
    n => `${n}، البداية سهلة، كلمنا واتساب وابعت صور منتجاتك واسم مشروعك، وهنعملك نموذج بمنتجاتك تشوفه قبل أي التزام.`,
    n => `أهلاً ${n}، ابعتلنا واتساب تفاصيل مشروعك ومنتجاتك، وهنجهز لك نموذج متجرك وتشوفه بعينك الأول.`,
  ],
  demo: [
    n => `${n}، أيوه بنعملك نموذج متجر بمنتجاتك الحقيقية قبل أي التزام، تشوف الشكل والتصميم وبعدين تقرر براحتك.`,
    n => `تمام ${n}، النموذج بيكون بمنتجاتك أنت مش صور جاهزة، عشان تحكم على متجرك الحقيقي قبل ما تلتزم.`,
  ],
  payment: [
    n => `${n}، الطلبات بتوصل واتساب، والدفع الإلكتروني ممكن يتربط على حسابك أنت بشرط موافقة مزود الدفع على مستنداتك.`,
    n => `أهلاً ${n}، عندك طلبات واتساب من أول يوم، والدفع الإلكتروني على حسابك بعد موافقة مزود الدفع، وهنوضحلك الخطوات واتساب.`,
  ],
  shipping: [
    n => `${n}، الشحن والتوصيل بيكونوا حسب ترتيبك أنت مع شركات الشحن، والمتجر بيجمع لك بيانات العميل وعنوانه بشكل منظم في الطلب.`,
    n => `تمام ${n}، المتجر بينظم لك الطلبات بعناوين العملاء، وانت تتعامل مع شركة الشحن اللي تناسبك.`,
  ],
  examples: [
    n => `${n}، كلمنا واتساب وهنبعتلك نماذج شغل حقيقية تشوف مستوى التصميم بنفسك.`,
    n => `أهلاً ${n}، ابعتلنا واتساب وهنوريك أمثلة متاجر عملناها، وكمان نموذج بمنتجاتك أنت.`,
  ],
  duration: [
    n => `${n}، المدة بتتحدد حسب مشروعك وعدد منتجاتك، كلمنا واتساب وهنقولك التفاصيل بوضوح.`,
  ],
  domain: [
    n => `${n}، ممكن متجرك يكون على رابط خاص باسم مشروعك، كلمنا واتساب وهنشرحلك الاختيارات.`,
  ],
  trust: [
    n => `${n}، حقك تطمن، عشان كده بتشوف نموذج متجرك بمنتجاتك قبل أي التزام، وتقرر بعد ما تشوف بعينك.`,
  ],
  sector: [
    (n, s) => `أهلاً ${n}، مشروع ${s} ينفع له متجر فخم يعرض منتجاتك بشكل يليق بيها، كلمنا واتساب وابعت صور منتجاتك وهنعملك نموذج تشوفه قبل أي التزام.`,
    (n, s) => `${n}، ${s} من المشاريع اللي المتجر بيفرق معاها جدًا في العرض والطلبات، ابعتلنا واتساب وهنوريك نموذج بمنتجاتك.`,
  ],
  greeting: [
    n => `أهلاً وسهلاً ${n}، نورت اللايف، اكتب مشروعك إيه وخلينا نساعدك.`,
    n => `يا هلا ${n}، منورنا، عندك مشروع وبتفكر في متجر إلكتروني؟ اكتبلنا في التعليقات.`,
    n => `أهلاً ${n}، نورت، تابعنا وشارك اللايف، واكتب سؤالك عن المتاجر وهنرد عليك.`,
  ],
  thanks: [
    n => `العفو ${n}، ده واجبنا، ولو عندك أي سؤال تاني اكتبه على طول.`,
    n => `تسلم ${n}، وجودك منور اللايف، شاركه مع صاحب مشروع تعرفه.`,
  ],
  question: [
    n => `${n}، سؤالك وصل، كلمنا واتساب على الرقم اللي على الشاشة وهنرد عليك بالتفصيل، أو اكتب مشروعك هنا.`,
    n => `أهلاً ${n}، اكتب تفاصيل مشروعك في التعليقات أو كلمنا واتساب وهنساعدك خطوة بخطوة.`,
  ],
  engage: [
    n => `منور ${n}، اكتب مشروعك إيه في التعليقات، يمكن متجرك الإلكتروني يكون الخطوة الجاية لمشروعك.`,
    n => `أهلاً ${n}، كبس لايك وشارك اللايف، واكتب سؤالك عن المتاجر وهنرد عليك فورًا.`,
    n => `${n} نورتنا، عندك مشروع؟ اكتبه في التعليقات وخلينا نرحب بيك ونساعدك.`,
  ],
};

const SECTORS = [
  ['حلويات', 'الحلويات'], ['كيك', 'الكيك والحلويات'], ['كوكيز', 'الكوكيز'], ['مخبز', 'المخبوزات'],
  ['كافيه', 'الكافيه'], ['قهوه', 'القهوة'], ['عطور', 'العطور'], ['بخور', 'البخور'],
  ['ملابس', 'الملابس'], ['عبايات', 'العبايات'], ['احذيه', 'الأحذية'], ['شنط', 'الشنط'],
  ['مكياج', 'المكياج'], ['عنايه', 'منتجات العناية'], ['هدايا', 'الهدايا'], ['ورد', 'الورد'],
  ['اثاث', 'الأثاث'], ['اكسسوارات', 'الإكسسوارات'], ['ساعات', 'الساعات'], ['تمر', 'التمور'],
  ['عسل', 'العسل'], ['مطعم', 'المطاعم'], ['بوفيه', 'البوفيهات'], ['عبايه', 'العبايات'],
];

const has = (t, words) => words.some(w => t.includes(normalizeAr(w)));

export class HostBrain {
  constructor({ userCooldownMs = 20000, welcomeCooldownMs = 600000 } = {}) {
    this.userCooldownMs = userCooldownMs;
    this.welcomeCooldownMs = welcomeCooldownMs;
    this.lastReplyAt = new Map();
    this.lastWelcomeAt = new Map();
    this.lastTextByUser = new Map();
    this.rot = {};            // تدوير صيغ الردود
    this.promoIdx = Math.floor(Math.random() * PROMO_LINES.length);
    this.lastSpoken = '';
    this.stats = { replies: 0, ignored: 0, promos: 0, welcomes: 0, gifts: 0 };
  }

  #pick(cat, ...args) {
    const arr = REPLIES[cat];
    let i = (this.rot[cat] = ((this.rot[cat] ?? -1) + 1) % arr.length);
    let text = arr[i](...args);
    if (text === this.lastSpoken && arr.length > 1) { i = (i + 1) % arr.length; this.rot[cat] = i; text = arr[i](...args); }
    return text;
  }

  nextPromo() {
    let text = PROMO_LINES[this.promoIdx % PROMO_LINES.length];
    this.promoIdx++;
    if (text === this.lastSpoken) { text = PROMO_LINES[this.promoIdx % PROMO_LINES.length]; this.promoIdx++; }
    this.stats.promos++;
    return text;
  }

  markSpoken(text) { this.lastSpoken = text; }

  // يرجع نص الرد أو null لو يُتجاهل
  replyToComment({ user = '', displayName = '', text = '' } = {}, now = Date.now()) {
    const raw = String(text || '').slice(0, 200);
    if (isSpamOrAbuse(raw)) { this.stats.ignored++; return null; }
    const key = String(user || displayName || 'مشاهد');
    if (this.lastTextByUser.get(key) === normalizeAr(raw)) { this.stats.ignored++; return null; }
    const last = this.lastReplyAt.get(key) || 0;
    if (now - last < this.userCooldownMs) { this.stats.ignored++; return null; }
    const t = normalizeAr(raw);
    const n = cleanName(displayName || user);
    let reply = null;
    if (has(t, ['سعر', 'بكام', 'كم السعر', 'التكلفه', 'تكلفه', 'الثمن', 'price', 'cost'])) reply = this.#pick('price', n);
    else if (has(t, ['واتساب', 'رقمك', 'رقم التواصل', 'اتواصل', 'اكلمك', 'whatsapp'])) reply = this.#pick('contact', n);
    else if (has(t, ['نموذج', 'تجربه', 'اجرب', 'اشوف قبل', 'قبل ما ادفع', 'قبل الالتزام'])) reply = this.#pick('demo', n);
    else if (has(t, ['دفع', 'فيزا', 'مدى', 'ابل باي', 'apple pay', 'تابي', 'تمارا', 'تقسيط', 'payment'])) reply = this.#pick('payment', n);
    else if (has(t, ['شحن', 'توصيل', 'شركه شحن', 'delivery', 'shipping'])) reply = this.#pick('shipping', n);
    else if (has(t, ['امثله', 'نماذج شغل', 'اعمالك', 'شغلك', 'سابقه اعمال', 'portfolio'])) reply = this.#pick('examples', n);
    else if (has(t, ['كم يوم', 'المده', 'بياخد وقت', 'متى يجهز', 'امتى يجهز'])) reply = this.#pick('duration', n);
    else if (has(t, ['دومين', 'رابط خاص', 'نطاق', 'domain'])) reply = this.#pick('domain', n);
    else if (has(t, ['نصب', 'ثقه', 'مضمون', 'ازاي اضمن', 'خايف'])) reply = this.#pick('trust', n);
    else if (has(t, ['ازاي ابدا', 'كيف ابدا', 'ابدا ازاي', 'عاوز متجر', 'ابغى متجر', 'اريد متجر', 'عندي مشروع', 'مشروعي', 'ابني لي', 'اعمل لي متجر', 'سوي لي متجر'])) {
      const sector = SECTORS.find(([w]) => t.includes(normalizeAr(w)));
      reply = sector ? this.#pick('sector', n, sector[1]) : this.#pick('start', n);
    } else {
      const sector = SECTORS.find(([w]) => t.includes(normalizeAr(w)));
      if (sector && has(t, ['عندي', 'مشروع', 'محل', 'براند', 'ابيع', 'شغلي'])) reply = this.#pick('sector', n, sector[1]);
      else if (has(t, ['السلام', 'هلا', 'اهلا', 'مرحبا', 'صباح', 'مساء', 'هاي', 'hello', 'hi '])) reply = this.#pick('greeting', n);
      else if (has(t, ['شكرا', 'تسلم', 'يعطيك العافيه', 'جزاك'])) reply = this.#pick('thanks', n);
      else if (raw.includes('؟') || raw.includes('?') || has(t, ['ازاي', 'كيف', 'هل ', 'ممكن', 'ينفع'])) reply = this.#pick('question', n);
      else reply = this.#pick('engage', n);
    }
    if (!reply) return null;
    this.lastReplyAt.set(key, now);
    this.lastTextByUser.set(key, normalizeAr(raw));
    if (this.lastReplyAt.size > 5000) this.lastReplyAt.clear();
    this.stats.replies++;
    return reply;
  }

  welcome({ user = '', displayName = '' } = {}, now = Date.now()) {
    const key = String(user || displayName || '');
    if (!key) return null;
    if (this.lastWelcomeAt.has(key) && now - this.lastWelcomeAt.get(key) < this.welcomeCooldownMs) return null;
    this.lastWelcomeAt.set(key, now);
    if (this.lastWelcomeAt.size > 5000) this.lastWelcomeAt.clear();
    this.stats.welcomes++;
    const n = cleanName(displayName || user);
    const lines = [
      `أهلاً ${n}، نورت اللايف، اكتب مشروعك إيه وخلينا نساعدك.`,
      `يا هلا ${n}، منورنا، عندك مشروع وبتفكر في متجر إلكتروني؟ اكتبلنا.`,
      `نورت ${n}، تابعنا وشارك اللايف، وأي سؤال عن المتاجر اكتبه وهنرد عليك.`,
    ];
    return lines[this.stats.welcomes % lines.length];
  }

  giftThanks({ displayName = '', user = '', giftName = '' } = {}) {
    this.stats.gifts++;
    const n = cleanName(displayName || user);
    const lines = [
      `تسلم ${n} على الهدية، كلك ذوق، نورت اللايف وشجعتنا نكمل.`,
      `شكرًا ${n} على دعمك، الهدية وصلت وفرحتنا، شارك اللايف مع أصحاب المشاريع.`,
      `يا سلام عليك ${n}، شكرًا على الهدية، وجودك ودعمك بيفرقوا معانا.`,
    ];
    return lines[this.stats.gifts % lines.length];
  }

  followThanks({ displayName = '', user = '' } = {}) {
    const n = cleanName(displayName || user);
    return `شكرًا ${n} على المتابعة، نورت عيلة فارس القرش، اكتب مشروعك في التعليقات.`;
  }

  shareThanks({ displayName = '', user = '' } = {}) {
    const n = cleanName(displayName || user);
    return `تسلم ${n} على مشاركة اللايف، ممكن مشاركتك توصل لصاحب مشروع محتاج متجر.`;
  }
}

// ---------- خدمة المذيع: طابور كلام + توليد صوت + ترجمة على الشاشة ----------
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PRIORITY = { custom: 3, reply: 2, gift: 2, welcome: 2, follow: 2, share: 2, promo: 1 };

export class HostService extends EventEmitter {
  constructor({ dataDir, enabled = false, continuous = true, maxQueue = 12 } = {}) {
    super();
    this.brain = new HostBrain();
    this.enabled = !!enabled;
    this.continuous = continuous;
    this.maxQueue = maxQueue;
    this.queue = [];        // {id,text,kind,priority,status:'pending|synthing|ready',file,createdAt}
    this.seq = 0;
    this.current = null;    // الجملة المنطوقة الآن {id,text,kind,startedAt}
    this.recentComments = [];
    this.synthActive = 0;
    this.cacheDir = path.join(dataDir, 'host-cache');
    this.commentsPath = path.join(dataDir, 'host-comments.jsonl');
    fs.mkdirSync(this.cacheDir, { recursive: true });
    this.lastJoinWelcomeAt = 0;
    this.timer = setInterval(() => this.#tick(), 1000);
    this.timer.unref?.();
  }

  setEnabled(on) {
    this.enabled = !!on;
    if (!this.enabled) this.queue = this.queue.filter(q => q.kind === 'custom');
    this.emit('state', this.state());
    return this.enabled;
  }

  enqueue(text, kind = 'promo') {
    const clean = String(text || '').trim().slice(0, 400);
    if (!clean) return null;
    if (this.queue.length >= this.maxQueue && kind === 'promo') return null;
    if (this.queue.some(q => q.text === clean)) return null; // لا تكرار في الطابور
    const item = {
      id: ++this.seq, text: clean, kind,
      priority: PRIORITY[kind] ?? 1, status: 'pending', file: null, createdAt: Date.now(),
    };
    this.queue.push(item);
    this.#pumpSynth();
    return item;
  }

  // رد مخصص محقون من المراقب — أولوية قصوى على الكلام الدوري
  sayCustom(text) { return this.enqueue(text, 'custom'); }

  handleComment(ev = {}, now = Date.now()) {
    this.recordComment(ev, now);
    if (!this.enabled) return null;
    const reply = this.brain.replyToComment(ev, now);
    if (reply) this.enqueue(reply, 'reply');
    return reply;
  }

  handleJoin(ev = {}, now = Date.now()) {
    if (!this.enabled) return null;
    if (now - this.lastJoinWelcomeAt < 12000) return null; // لا إغراق بترحيب الداخلين
    const line = this.brain.welcome(ev, now);
    if (line) { this.lastJoinWelcomeAt = now; this.enqueue(line, 'welcome'); }
    return line;
  }

  handleGift(ev = {}) { if (this.enabled) this.enqueue(this.brain.giftThanks(ev), 'gift'); }
  handleFollow(ev = {}) { if (this.enabled) this.enqueue(this.brain.followThanks(ev), 'follow'); }
  handleShare(ev = {}) { if (this.enabled) this.enqueue(this.brain.shareThanks(ev), 'share'); }

  recordComment({ user = '', displayName = '', text = '', demo = false } = {}, now = Date.now()) {
    const entry = { ts: now, user: String(user), displayName: String(displayName || user), text: String(text).slice(0, 300), demo: !!demo };
    this.recentComments.unshift(entry);
    if (this.recentComments.length > 100) this.recentComments.length = 100;
    try {
      const st = fs.existsSync(this.commentsPath) ? fs.statSync(this.commentsPath) : null;
      if (st && st.size > 512 * 1024) fs.renameSync(this.commentsPath, this.commentsPath + '.old');
      fs.appendFileSync(this.commentsPath, JSON.stringify(entry) + '\n');
    } catch { /* التسجيل لا يوقف المذيع */ }
    return entry;
  }

  #tick() {
    if (!this.enabled || !this.continuous) return;
    // كلام متواصل: عبارة ترويجية جاهزة دائمًا في الانتظار بفواصل قصيرة يديرها المشغّل
    const pending = this.queue.filter(q => q.kind === 'promo').length;
    if (pending < 2 && this.queue.length < 4) this.enqueue(this.brain.nextPromo(), 'promo');
  }

  #pumpSynth() {
    while (this.synthActive < 2) {
      const next = [...this.queue].filter(q => q.status === 'pending')
        .sort((a, b) => b.priority - a.priority || a.id - b.id)[0];
      if (!next) return;
      next.status = 'synthing';
      this.synthActive++;
      this.#synthesize(next).finally(() => { this.synthActive--; this.#pumpSynth(); });
    }
  }

  async #synthesize(item) {
    const hash = crypto.createHash('sha1').update(item.text).digest('hex');
    const file = path.join(this.cacheDir, hash + '.mp3');
    item.file = file;
    if (fs.existsSync(file) && fs.statSync(file).size > 1000) { item.status = 'ready'; return; }
    const py = process.env.TTS_PYTHON
      || (fs.existsSync(path.join(ROOT, 'data/venv-tts/bin/python')) ? path.join(ROOT, 'data/venv-tts/bin/python') : 'python3');
    const ok = await new Promise(resolve => {
      const p = spawn(py, [path.join(ROOT, 'server/tts.py'), item.text, file], { stdio: ['ignore', 'pipe', 'pipe'] });
      let err = '';
      p.stderr.on('data', d => { err += d; });
      const killer = setTimeout(() => { try { p.kill('SIGKILL'); } catch {} }, 60000);
      p.on('error', () => { clearTimeout(killer); resolve(false); });
      p.on('close', code => {
        clearTimeout(killer);
        if (code !== 0) console.error('[host] TTS فشل:', err.slice(-300));
        resolve(code === 0 && fs.existsSync(file) && fs.statSync(file).size > 1000);
      });
    });
    if (ok) item.status = 'ready';
    else { this.queue = this.queue.filter(q => q !== item); } // لا تعليق الطابور على عبارة فاشلة
  }

  // سكربت البث يسحب الجملة الجاهزة الأعلى أولوية
  pullReady() {
    const ready = [...this.queue].filter(q => q.status === 'ready')
      .sort((a, b) => b.priority - a.priority || a.id - b.id)[0];
    if (!ready) return null;
    this.queue = this.queue.filter(q => q !== ready);
    return ready;
  }

  markPlaying(id, text, kind) {
    this.current = { id, text, kind, startedAt: Date.now() };
    this.brain.markSpoken(text);
    this.emit('subtitle', this.current);
  }

  state() {
    return {
      enabled: this.enabled, continuous: this.continuous,
      current: this.current,
      queue: this.queue.map(q => ({ id: q.id, text: q.text, kind: q.kind, status: q.status })),
      stats: this.brain.stats,
      whatsapp: WHATSAPP_DISPLAY,
    };
  }
}
