// اختبار حمل سريع داخل المحرك مباشرة: 500 حدث مختلط وقياس الزمن والقائمة
import { Engine } from '../server/engine.js';
const engine = new Engine({});
engine.start(Date.now());
const t0 = Date.now();
for (let i = 0; i < 500; i++) {
  const user = 'user' + (i % 60);
  if (i % 3 === 0) engine.ingestGift({ id: 'g' + i, user, giftName: i % 9 === 0 ? 'Crown' : 'Rose', coins: i % 9 === 0 ? 500 : 1, repeatCount: 1, demo: true });
  else if (i % 3 === 1) engine.ingestComment({ id: 'c' + i, user, text: 'ارقص', demo: true });
  else engine.ingestLike({ id: 'l' + i, user, count: 5, demo: true });
}
const ingestMs = Date.now() - t0;
let now = Date.now();
for (let s = 0; s < 160; s++) { now += 1000; engine.tick(now); } // يتجاوز فترة السماح 120ث
const st = engine.state();
console.log(`500 حدث في ${ingestMs}ms — قائمة بعد التصريف=${st.queueLength} لاعبون Top=${st.players.length} أحداث=${st.stats.events} مكرر=${st.stats.deduped} محذوف=${st.stats.dropped}`);
if (st.players.length > 20) { console.error('فشل: أكثر من 20 لاعبًا معروضًا'); process.exit(1); }
console.log('load-test ناجح');
