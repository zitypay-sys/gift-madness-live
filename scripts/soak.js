// اختبار تحمّل طويل (اختياري): أحداث Demo عشوائية ضد سيرفر يعمل
// الاستخدام: npm start في نافذة، ثم node scripts/soak.js [دقائق] [رابط]
// اختبار ساعتين حقيقي يحتاج تشغيلًا فعليًا بهذه المدة — لا يُختصر ولا يُدّعى.
const minutes = +process.argv[2] || 120;
const base = process.argv[3] || 'http://localhost:8090';
const scenarios = ['rose', 'rose20', 'simultaneous', 'comment_ar', 'likes', 'mixed'];
const end = Date.now() + minutes * 60000;
let sent = 0, errors = 0;
console.log(`بدء soak لمدة ${minutes} دقيقة ضد ${base}`);
await fetch(`${base}/api/control`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'start' }) });
await fetch(`${base}/api/demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scenario: 'seed20' }) });
while (Date.now() < end) {
  const scenario = scenarios[Math.floor(Math.random() * scenarios.length)];
  try {
    const r = await fetch(`${base}/api/demo`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scenario }) });
    if (r.ok) sent++; else errors++;
  } catch { errors++; }
  if (sent % 60 === 0 && sent > 0) {
    const s = await (await fetch(`${base}/api/state`)).json();
    console.log(`[${new Date().toISOString()}] أُرسل=${sent} أخطاء=${errors} جولة=${s.round} قائمة=${s.queueLength} لاعبون=${s.players?.length}`);
  }
  await new Promise(r => setTimeout(r, 1000 + Math.random() * 2000));
}
console.log(`انتهى soak: أُرسل=${sent} أخطاء=${errors}`);
