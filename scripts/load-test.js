// اختبار حمل سريع: 250 حدثًا مختلطًا دفعة واحدة ضد محرك الأحداث
import { Engine } from '../server/engine.js';
const e = new Engine();
let dispatched = 0;
e.on('action', () => dispatched++);
e.start(Date.now());
const t0 = Date.now();
for (let i = 0; i < 250; i++) {
  const now = t0 + i;
  if (i % 5 === 0) e.ingestGift({ id: `l${i}`, user: `مشاهد${i % 50}`, giftName: 'Rose', coins: 1 }, now);
  else if (i % 5 === 1) e.ingestGift({ id: `l${i}`, user: `مشاهد${i % 50}`, giftName: 'Heart', coins: 5 }, now);
  else if (i % 5 === 2) e.ingestComment({ id: `l${i}`, user: `معلق${i}`, text: 'اقفز' }, now);
  else if (i % 5 === 3) e.ingestLike({ id: `l${i}`, user: `مشاهد${i % 50}`, count: 4 }, now);
  else e.ingestGift({ id: `l${i}`, user: `مشاهد${i % 50}`, giftName: 'Galaxy', coins: 1000 }, now);
}
const ingestMs = Date.now() - t0;
console.log(`استيعاب 250 حدثًا في ${ingestMs}ms`);
console.log(`طول القائمة بعد الدمج: ${e.queue.length} (الحد الأقصى ${e.maxQueue})`);
console.log(`إحصائيات: هدايا=${e.stats.gifts} عملات=${e.stats.coins} تعليقات=${e.stats.comments} لايكات=${e.stats.likes} مسقطة=${e.stats.dropped}`);
for (let t = t0; t < t0 + 60000; t += 50) e.tick(t);
console.log(`أفعال منفذة بعد التفريغ: ${dispatched}، القائمة المتبقية: ${e.queue.length}`);
console.log(e.queue.length === 0 ? '✅ نجح اختبار الحمل' : '❌ القائمة لم تُفرَّغ');
