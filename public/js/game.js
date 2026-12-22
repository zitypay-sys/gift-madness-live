// GIFT DISCO LIVE 🪩 — صالة ديسكو ثلاثية الأبعاد إجرائية (Three.js)
// عقد السيرفر: WS يرسل {type:'state',state} و {type:'action',action:{kind,user,label,...}}
import * as THREE from 'three';
import { DiscoAudio } from './audio.js';

const params = new URLSearchParams(location.search);
const OBS = params.get('obs') === '1';
if (OBS) document.body.classList.add('obs');
// وضع خفيف للبث بلا GPU: بلا ظلال/تنعيم وبكسلات أقل
const LITE = params.get('lite') === '1';
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- اللغة (عربي أولًا + toggle محفوظ) ----------
let lang = localStorage.getItem('gift-disco-lang') || 'ar';
let langLocked = !!localStorage.getItem('gift-disco-lang');
const I18N = {
  ar: {
    round: 'الجولة', waiting: 'بانتظار البدء', paused: '⏸️ إيقاف مؤقت',
    topSupporter: '👑 أعلى داعم', top5: '🏆 أفضل 5', vote: '🗳️ صوّتوا!',
    demo: 'وضع Demo', connecting: 'يتصل بـ TikTok…', connected: 'TikTok مباشر 🔴',
    disconnected: 'TikTok غير متصل ⚠️', points: 'نقطة',
    goal: '🎯 الهدف: اجمع النقاط واصعد حتى تصبح SUPERSTAR وتمسك المايك على المسرح 🎤',
    earn: '🎁 الهدية = نقاط كبيرة • اكتب «ارقص» في التعليقات • اللايك والتصويت = نقاط مجانية ❤️',
    note: n => `⭐ أفضل ${n} فقط يظهرون بشخصياتهم وأسمائهم — هل ستكون منهم؟`,
    emptyTitle: '🌟 كن أول نجم في الصالة!', emptySub: 'اكتب «ارقص» أو ابعت هدية واسمك يظهر هنا', waiting: 'بانتظار أول متفاعل…',
    welcome: u => `🎉 أهلًا ${u} في الصالة!`, levelup: (u, l) => `⬆️ ${u} وصل إلى ${l}!`,
    mic: u => `🎤 ${u} هو الـ SUPERSTAR ويمسك المايك!`, stage: u => `🌟 ${u} صعد إلى المسرح!`,
    battleStart: '⚔️ بدأت معركة الرقص! ادعموا بطلكم بالهدايا 🎁',
    battleWin: u => `🏆 ${u} فاز بمعركة الرقص!`, voteStart: '🗳️ بدأ التصويت!',
    combo: n => `COMBO ×${n} 🔥`,
    phases: { idle: 'بانتظار البدء', intro: '🎬 بداية الجولة', play: '🪩 الحفلة شغالة', dance: '🪩 الحفلة شغالة', vote: '🗳️ تصويت!', battle: '⚔️ معركة رقص', result: '🏁 النتيجة', paused: '⏸️ إيقاف مؤقت' },
  },
  en: {
    round: 'Round', waiting: 'Waiting to start', paused: '⏸️ Paused',
    topSupporter: '👑 Top Supporter', top5: '🏆 Top 5', vote: '🗳️ Vote now!',
    demo: 'Demo mode', connecting: 'Connecting to TikTok…', connected: 'TikTok LIVE 🔴',
    disconnected: 'TikTok offline ⚠️', points: 'pts',
    goal: '🎯 Goal: earn points, climb up, become the SUPERSTAR and grab the mic on stage 🎤',
    earn: '🎁 Gifts = big points • Type "dance" in chat • Likes & votes = free points ❤️',
    note: n => `⭐ Only the Top ${n} appear with their avatars & names — will you be one?`,
    emptyTitle: '🌟 Be the first star!', emptySub: 'Type "dance" or send a gift and your name appears here', waiting: 'Waiting for the first fan…',
    welcome: u => `🎉 Welcome ${u} to the club!`, levelup: (u, l) => `⬆️ ${u} reached ${l}!`,
    mic: u => `🎤 ${u} is the SUPERSTAR on the mic!`, stage: u => `🌟 ${u} is on stage!`,
    battleStart: '⚔️ Dance battle started! Support your star with gifts 🎁',
    battleWin: u => `🏆 ${u} won the dance battle!`, voteStart: '🗳️ Voting started!',
    combo: n => `COMBO ×${n} 🔥`,
    phases: { idle: 'Waiting to start', intro: '🎬 Round intro', play: '🪩 Party on!', dance: '🪩 Party on!', vote: '🗳️ Vote!', battle: '⚔️ Dance battle', result: '🏁 Result', paused: '⏸️ Paused' },
  },
};
const T = () => I18N[lang] || I18N.ar;
const LEVEL_NAMES = ['GUEST', 'ACTIVE', 'DANCER', 'VIP', 'STAR', 'SUPERSTAR'];
const LEVEL_COLORS = ['#b0bec5', '#69f0ae', '#40c4ff', '#d500f9', '#ffb300', '#ffe082'];

// ---------- الصوت ----------
const audio = new DiscoAudio();
audio.forceObs = OBS;
if (OBS) audio.ensure(true);
addEventListener('pointerdown', () => audio.ensure());
addEventListener('keydown', () => audio.ensure());

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: !LITE, powerPreference: 'high-performance' });
renderer.setPixelRatio(LITE ? 0.75 : Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !LITE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x12041f);
scene.fog = new THREE.Fog(0x12041f, 26, 60);

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 120);
camera.position.set(0, 9.5, 26);
const camTarget = new THREE.Vector3(0, 2.4, -2.5);
const camGoalPos = camera.position.clone();
const camGoalTarget = camTarget.clone();
camera.lookAt(camTarget);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- خامات وأدوات بناء ----------
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...opts });
const glowMat = (color, i = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: i, roughness: 0.4 });
const basicMat = (color, opts = {}) => new THREE.MeshBasicMaterial({ color, ...opts });
function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  if (!LITE) { m.castShadow = true; m.receiveShadow = true; }
  return m;
}
const ball = (r, material, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, LITE ? 14 : 24, LITE ? 10 : 18), material, x, y, z);
  m.scale.set(sx, sy, sz); return m;
};
const box = (w, h, d, material, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z);
const cyl = (rt, rb, h, material, x, y, z, seg = 18) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material, x, y, z);

// ---------- إضاءة أساسية ----------
scene.add(new THREE.HemisphereLight(0x8e6cc8, 0x1a0530, 0.85));
const keyLight = new THREE.DirectionalLight(0xfff2cc, 1.5);
keyLight.position.set(6, 15, 12);
if (!LITE) {
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -11; keyLight.shadow.camera.right = 11;
  keyLight.shadow.camera.top = 13; keyLight.shadow.camera.bottom = -4;
}
scene.add(keyLight);
const pinkLight = new THREE.PointLight(0xff2e93, 90, 34); pinkLight.position.set(-7, 7, 4); scene.add(pinkLight);
const cyanLight = new THREE.PointLight(0x00c8ff, 90, 34); cyanLight.position.set(7, 7, 4); scene.add(cyanLight);
const stageLight = new THREE.SpotLight(0xffe9a8, 260, 40, 0.5, 0.55, 1.4);
stageLight.position.set(0, 11, 2);
stageLight.target.position.set(0, 1.4, -6.4);
scene.add(stageLight, stageLight.target);

// ---------- هيكل الصالة ----------
const club = new THREE.Group(); scene.add(club);
const STAGE_Y = 1.15, STAGE_Z = -6.5;

// أرضية داكنة + جدران
const floorBase = box(17, 0.3, 24, mat(0x1b0a33, { roughness: 0.35, metalness: 0.25 }), 0, -0.16, -1);
club.add(floorBase);
const backWall = box(17, 13, 0.4, mat(0x1e0838, { roughness: 0.9 }), 0, 6.5, -9.8);
backWall.castShadow = false; club.add(backWall);
[-8.4, 8.4].forEach(x => {
  const wall = box(0.4, 13, 24, mat(0x180632, { roughness: 0.95 }), x, 6.5, -1);
  wall.castShadow = false; club.add(wall);
});
// شرائط نيون على الجدار الخلفي
const neonStrips = [];
[-7.4, -6.4, 6.4, 7.4].forEach((x, i) => {
  const c = [0xff2e93, 0x00e5ff, 0x00e5ff, 0xff2e93][i];
  const s = box(0.14, 10.5, 0.1, glowMat(c, 1.6), x, 5.6, -9.55);
  s.castShadow = false; club.add(s); neonStrips.push(s);
});
const topStrip = box(15.6, 0.16, 0.1, glowMat(0xd500f9, 1.5), 0, 11.4, -9.55);
topStrip.castShadow = false; club.add(topStrip); neonStrips.push(topStrip);

// أعمدة نيون جانبية
const pillars = [];
[-6.9, 6.9].forEach(x => [-4.5, 0.5, 5.5].forEach((z, i) => {
  const c = [0xd500f9, 0x00e5ff, 0xff2e93][i];
  const p = cyl(0.17, 0.17, 8.6, glowMat(c, 1.25), x, 4.3, z, 12);
  p.castShadow = false; club.add(p); pillars.push(p);
  club.add(cyl(0.34, 0.42, 0.35, mat(0x2a1450), x, 0.18, z, 12));
}));

// ---------- أرضية الرقص المضيئة (InstancedMesh تنبض مع الإيقاع) ----------
const TILE_COLS = 8, TILE_ROWS = 8, TILE = 1.42;
const tileMesh = new THREE.InstancedMesh(
  new THREE.BoxGeometry(TILE * 0.94, 0.16, TILE * 0.94),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
  TILE_COLS * TILE_ROWS);
tileMesh.position.set(0, 0.02, 0);
club.add(tileMesh);
const TILE_PALETTE = [0xff2e93, 0x00c8ff, 0xffe082, 0x69f0ae, 0xd500f9, 0xff7b39, 0x40c4ff, 0xff5c8a]
  .map(c => new THREE.Color(c));
const tileDummy = new THREE.Object3D();
const tilePos = [];
for (let ix = 0; ix < TILE_COLS; ix++) for (let iz = 0; iz < TILE_ROWS; iz++) {
  const x = (ix - (TILE_COLS - 1) / 2) * TILE;
  const z = 4.6 - iz * TILE;
  tilePos.push({ x, z, ix, iz });
  tileDummy.position.set(x, 0, z); tileDummy.updateMatrix();
  tileMesh.setMatrixAt(tilePos.length - 1, tileDummy.matrix);
  tileMesh.setColorAt(tilePos.length - 1, TILE_PALETTE[(ix + iz) % TILE_PALETTE.length]);
}
tileMesh.instanceMatrix.needsUpdate = true;
// إطار نيون حول أرضية الرقص
[[0, 5.45, 11.9, 0.14], [0, -5.6, 11.9, 0.14]].forEach(([x, z, w, d]) => {
  const s = box(w, 0.1, d, glowMat(0x00e5ff, 1.4), x, 0.08, z); s.castShadow = false; club.add(s);
});
[-5.95, 5.95].forEach(x => {
  const s = box(0.14, 0.1, 11.2, glowMat(0xff2e93, 1.4), x, 0.08, -0.05); s.castShadow = false; club.add(s);
});

// ---------- المسرح + الشاشة العملاقة ----------
const stage = box(9.6, STAGE_Y, 3.9, mat(0x2a1450, { roughness: 0.4, metalness: 0.2 }), 0, STAGE_Y / 2, STAGE_Z);
club.add(stage);
const stageTrim = box(9.7, 0.14, 0.14, glowMat(0xffd54f, 1.7), 0, STAGE_Y + 0.02, STAGE_Z + 1.96);
stageTrim.castShadow = false; club.add(stageTrim);
const stageTrim2 = box(9.7, 0.1, 3.95, glowMat(0xd500f9, 0.55), 0, 0.22, STAGE_Z);
stageTrim2.castShadow = false; club.add(stageTrim2);
// درجات أمام المسرح
[-1.6, 1.6].forEach(x => {
  club.add(box(1.7, 0.38, 0.8, mat(0x3a1c66), x, 0.19, STAGE_Z + 2.35));
  club.add(box(1.7, 0.76, 0.7, mat(0x331860), x, 0.38, STAGE_Z + 2.05));
});

// شاشة خلفية canvas texture
const screenCanvas = document.createElement('canvas');
screenCanvas.width = 1024; screenCanvas.height = 540;
const screenCtx = screenCanvas.getContext('2d');
const screenTex = new THREE.CanvasTexture(screenCanvas);
screenTex.colorSpace = THREE.SRGBColorSpace;
const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 5.6),
  new THREE.MeshBasicMaterial({ map: screenTex }));
screenMesh.position.set(0, 6.1, -9.55);
club.add(screenMesh);
const screenFrame = box(11.0, 6.0, 0.18, mat(0x0d0221, { roughness: 0.3, metalness: 0.5 }), 0, 6.1, -9.68);
screenFrame.castShadow = false; club.add(screenFrame);
let screenKey = '', screenEqTick = 0;
function drawScreen(starName, starLevel, beat) {
  const c = screenCtx, W = 1024, H = 540;
  const g = c.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#2a0650'); g.addColorStop(0.5, '#12041f'); g.addColorStop(1, '#3d0a5e');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // دوائر ديسكو خلفية
  const cols = ['#ff2e93', '#00c8ff', '#ffe082', '#d500f9', '#69f0ae'];
  for (let i = 0; i < 26; i++) {
    const x = ((i * 173) % W), y = ((i * 97) % H), r = 14 + (i % 5) * 13;
    c.globalAlpha = 0.16 + 0.12 * Math.sin(beat * 2 + i);
    c.fillStyle = cols[i % cols.length];
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  c.globalAlpha = 1;
  // أعمدة إيكولايزر أسفل الشاشة
  for (let i = 0; i < 32; i++) {
    const h = 26 + Math.abs(Math.sin(beat * 3.1 + i * 0.7)) * 95;
    c.fillStyle = cols[i % cols.length]; c.globalAlpha = 0.75;
    c.fillRect(18 + i * 31, H - h, 20, h);
  }
  c.globalAlpha = 1; c.textAlign = 'center';
  if (starName && starLevel >= 6) {
    c.fillStyle = '#ffe082'; c.font = '900 74px "Segoe UI", Arial';
    c.shadowColor = '#ff8f00'; c.shadowBlur = 34;
    c.fillText('⭐ SUPERSTAR ⭐', W / 2, 130);
    c.fillStyle = '#ffffff'; c.font = '900 96px "Segoe UI", Arial';
    c.shadowColor = '#d500f9'; c.shadowBlur = 40;
    c.fillText(fitText(c, starName, W - 120), W / 2, 268);
    c.shadowBlur = 0; c.fillStyle = '#b9f6ff'; c.font = '800 44px "Segoe UI", Arial';
    c.fillText('🎤 GIFT DISCO LIVE 🪩', W / 2, 352);
  } else if (starName) {
    c.fillStyle = '#ffb300'; c.font = '900 68px "Segoe UI", Arial';
    c.shadowColor = '#ff6f00'; c.shadowBlur = 30;
    c.fillText('🌟 STAR OF THE CLUB 🌟', W / 2, 140);
    c.fillStyle = '#ffffff'; c.font = '900 92px "Segoe UI", Arial';
    c.shadowColor = '#00c8ff'; c.shadowBlur = 38;
    c.fillText(fitText(c, starName, W - 120), W / 2, 272);
    c.shadowBlur = 0; c.fillStyle = '#b9f6ff'; c.font = '800 42px "Segoe UI", Arial';
    c.fillText('من سيصبح الـ SUPERSTAR ويمسك المايك؟ 🎤', W / 2, 356);
  } else {
    c.font = '900 108px "Segoe UI", Arial';
    const tg = c.createLinearGradient(0, 90, 0, 300);
    tg.addColorStop(0, '#fff59d'); tg.addColorStop(0.55, '#ff4081'); tg.addColorStop(1, '#d500f9');
    c.fillStyle = tg; c.shadowColor = '#d500f9'; c.shadowBlur = 42;
    c.fillText('GIFT DISCO', W / 2, 205);
    c.fillStyle = '#69f0ff'; c.shadowColor = '#00c8ff';
    c.fillText('LIVE 🪩', W / 2, 330);
    c.shadowBlur = 0; c.fillStyle = '#ffffff'; c.font = '800 40px "Segoe UI", Arial';
    c.fillText('Your Gifts. Your Avatar. Your Stage.', W / 2, 408);
  }
  screenTex.needsUpdate = true;
}
function fitText(c, text, maxW) {
  let s = String(text);
  while (s.length > 3 && c.measureText(s).width > maxW) s = s.slice(0, -1);
  return s === String(text) ? s : s + '…';
}
drawScreen(null, 0, 0);

// ---------- ميكروفون المسرح على حامل ----------
const micStand = new THREE.Group();
micStand.position.set(0, STAGE_Y, STAGE_Z + 0.55);
const micBase = cyl(0.34, 0.42, 0.09, mat(0x222233, { metalness: 0.7, roughness: 0.3 }), 0, 0.05, 0);
const micPole = cyl(0.035, 0.035, 1.5, mat(0xb0bec5, { metalness: 0.85, roughness: 0.25 }), 0, 0.8, 0, 10);
const micHeadGroup = new THREE.Group();
micHeadGroup.position.set(0, 1.62, 0.1); micHeadGroup.rotation.x = 0.5;
const micBody = cyl(0.075, 0.09, 0.42, mat(0x1a1a2e, { metalness: 0.6, roughness: 0.35 }), 0, 0, 0, 12);
const micGrille = ball(0.16, mat(0xffd54f, { metalness: 0.85, roughness: 0.28, emissive: 0x664d00 }), 0, 0.3, 0);
const micRing = mesh(new THREE.TorusGeometry(0.13, 0.028, 8, 20), glowMat(0xff2e93, 1.4), 0, 0.16, 0);
micRing.rotation.x = Math.PI / 2;
micHeadGroup.add(micBody, micGrille, micRing);
micStand.add(micBase, micPole, micHeadGroup);
club.add(micStand);

// ---------- سماعات كبيرة جانبية ----------
const speakerCones = [];
function makeSpeakerStack(x) {
  const g = new THREE.Group(); g.position.set(x, 0, STAGE_Z - 0.3);
  const cabMat = mat(0x14101f, { roughness: 0.6 });
  [[1.15, 2.3], [3.35, 2.1], [5.3, 1.8]].forEach(([y, h], i) => {
    g.add(box(1.7, h, 1.25, cabMat, 0, y, 0));
    const trim = box(1.74, 0.09, 1.29, glowMat(i % 2 ? 0x00e5ff : 0xff2e93, 1.2), 0, y + h / 2, 0);
    trim.castShadow = false; g.add(trim);
    const r = [0.62, 0.55, 0.44][i];
    const cone = cyl(r, r * 0.45, 0.3, mat(0x2e2a3d, { roughness: 0.8 }), 0, y - 0.15, 0.62, 24);
    cone.rotation.x = Math.PI / 2; g.add(cone); speakerCones.push(cone);
    const dust = ball(r * 0.42, glowMat(i % 2 ? 0x00e5ff : 0xffd54f, 0.7), 0, y - 0.15, 0.78, 1, 1, 0.45);
    g.add(dust); speakerCones.push(dust);
    const tweet = ball(0.17, mat(0x90a4ae, { metalness: 0.8, roughness: 0.3 }), 0, y + h / 2 - 0.42, 0.64, 1, 1, 0.5);
    g.add(tweet);
  });
  club.add(g);
  return g;
}
makeSpeakerStack(-5.85); makeSpeakerStack(5.85);

// ---------- منطقة DJ (جناح المسرح الأيسر) ----------
const djGroup = new THREE.Group();
djGroup.position.set(-3.55, STAGE_Y, STAGE_Z - 0.75);
club.add(djGroup);
{
  const table = box(2.3, 0.95, 0.95, mat(0x1a0b33, { roughness: 0.35, metalness: 0.3 }), 0, 0.48, 0.35);
  const tableGlow = box(2.34, 0.1, 0.99, glowMat(0x00e5ff, 1.3), 0, 0.98, 0.35);
  tableGlow.castShadow = false;
  const deckMat = mat(0x11111e, { metalness: 0.6, roughness: 0.35 });
  djGroup.add(table, tableGlow);
  [-0.62, 0.62].forEach(x => {
    djGroup.add(box(0.85, 0.12, 0.7, deckMat, x, 1.08, 0.35));
    const platter = cyl(0.3, 0.3, 0.05, mat(0x263238, { metalness: 0.7, roughness: 0.3 }), x, 1.17, 0.35, 28);
    djGroup.add(platter); djGroup.userData['platter' + x] = platter;
    const label = cyl(0.11, 0.11, 0.06, glowMat(x < 0 ? 0xff2e93 : 0xffe082, 0.9), x, 1.18, 0.35, 20);
    djGroup.add(label);
  });
  // ميكسر بأزرار مضيئة + لابتوب
  djGroup.add(box(0.5, 0.1, 0.6, deckMat, 0, 1.07, 0.35));
  for (let i = 0; i < 8; i++) {
    const b = box(0.07, 0.04, 0.07, glowMat([0xff2e93, 0x00e5ff, 0x69f0ae, 0xffe082][i % 4], 1.5),
      -0.16 + (i % 4) * 0.11, 1.14, 0.22 + Math.floor(i / 4) * 0.24);
    b.castShadow = false; djGroup.add(b);
  }
  const laptopBase = box(0.62, 0.04, 0.44, mat(0x37474f, { metalness: 0.7, roughness: 0.3 }), 0, 1.05, -0.05);
  const laptopScreen = box(0.62, 0.44, 0.03, basicMat(0x69f0ff), 0, 1.28, -0.27);
  laptopScreen.rotation.x = -0.28; laptopScreen.castShadow = false;
  djGroup.add(laptopBase, laptopScreen);
  const djSign = box(1.5, 0.34, 0.06, glowMat(0xd500f9, 1.1), 0, 0.55, 0.85);
  djSign.castShadow = false; djGroup.add(djSign);
}
// DJ بسيط يتحرك خلف الطاولة
const dj = new THREE.Group();
dj.position.set(0, 0, -0.55);
djGroup.add(dj);
const djParts = {};
{
  const skin = mat(0x8d5524), shirt = mat(0x11111e), accent = glowMat(0x00e5ff, 1.2);
  const torso = cyl(0.34, 0.44, 0.85, shirt, 0, 1.15, 0, 16);
  const stripe = box(0.5, 0.12, 0.05, accent, 0, 1.28, 0.4); stripe.castShadow = false;
  const head = ball(0.36, skin, 0, 1.95, 0);
  const capTop = ball(0.38, mat(0xff2e93), 0, 2.08, -0.03, 1, 0.62, 1);
  const capBrim = cyl(0.34, 0.38, 0.05, mat(0xff2e93), 0, 2.12, -0.38, 16); // كاب مقلوب
  const shades = box(0.52, 0.15, 0.08, mat(0x0a0a14, { metalness: 0.7, roughness: 0.2 }), 0, 2.0, 0.31);
  const smile = mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 16, Math.PI), mat(0xffffff), 0, 1.82, 0.33);
  smile.rotation.z = Math.PI;
  // سماعات رأس
  const band = mesh(new THREE.TorusGeometry(0.4, 0.045, 8, 24, Math.PI), mat(0x222233), 0, 2.02, 0);
  const cupL = cyl(0.15, 0.15, 0.12, glowMat(0xffd54f, 0.8), -0.4, 1.98, 0, 14); cupL.rotation.z = Math.PI / 2;
  const cupR = cupL.clone(); cupR.position.x = 0.4;
  dj.add(torso, stripe, head, capTop, capBrim, shades, smile, band, cupL, cupR);
  djParts.head = head;
  [-1, 1].forEach(s => {
    const arm = new THREE.Group(); arm.position.set(s * 0.42, 1.48, 0);
    const upper = cyl(0.11, 0.09, 0.62, shirt, 0, -0.3, 0, 10);
    const hand = ball(0.13, skin, 0, -0.66, 0);
    arm.add(upper, hand); dj.add(arm);
    djParts[s < 0 ? 'armL' : 'armR'] = arm;
  });
}

// ---------- كرة الديسكو ----------
const discoBallGroup = new THREE.Group();
discoBallGroup.position.set(0, 8.6, -1.2);
club.add(discoBallGroup);
{
  const rod = cyl(0.03, 0.03, 2.4, mat(0x90a4ae, { metalness: 0.8 }), 0, 1.9, 0, 8);
  rod.castShadow = false; discoBallGroup.add(rod);
  // خامة مرايا مربعة مرسومة على canvas
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const shades = ['#eceff1', '#b0bec5', '#ffffff', '#90a4ae', '#ffe082', '#f8bbd0', '#b9f6ff'];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    g.fillStyle = shades[(x * 7 + y * 13) % shades.length];
    g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, LITE ? 20 : 36, LITE ? 14 : 26),
    new THREE.MeshStandardMaterial({ map: tex, metalness: 0.85, roughness: 0.22, emissive: 0x333344, emissiveIntensity: 0.5 }));
  ballMesh.castShadow = false;
  discoBallGroup.add(ballMesh);
  discoBallGroup.userData.ball = ballMesh;
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.35, 20, 14),
    basicMat(0xff9ecb, { transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false }));
  discoBallGroup.add(glow);
}
const discoLight = new THREE.PointLight(0xff9ecb, 70, 30);
discoLight.position.copy(discoBallGroup.position);
scene.add(discoLight);

// ---------- تراس + moving heads + ليزر ----------
const truss = box(11.5, 0.22, 0.22, mat(0x263238, { metalness: 0.7, roughness: 0.35 }), 0, 9.6, -4.6);
club.add(truss);
[-5.5, 5.5].forEach(x => club.add(cyl(0.09, 0.09, 9.6, mat(0x263238, { metalness: 0.7 }), x, 4.8, -4.6, 10)));

const beamGeo = new THREE.ConeGeometry(1.15, 11, 20, 1, true);
beamGeo.translate(0, -5.5, 0); // القمة عند نقطة التعليق
function makeBeam(color, opacity = 0.13) {
  const m = new THREE.Mesh(beamGeo, basicMat(color, {
    transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: false,
  }));
  m.castShadow = false; m.receiveShadow = false;
  return m;
}
const movingHeads = [];
[-4.4, -2.2, 0, 2.2, 4.4].forEach((x, i) => {
  const pivot = new THREE.Group(); pivot.position.set(x, 9.45, -4.6);
  const yoke = box(0.34, 0.42, 0.34, mat(0x14101f, { metalness: 0.5 }), 0, -0.1, 0);
  const lensColor = [0xff2e93, 0x00c8ff, 0xffe082, 0x69f0ae, 0xd500f9][i];
  const lens = ball(0.15, glowMat(lensColor, 2), 0, -0.34, 0.1);
  lens.castShadow = false;
  const beam = makeBeam(lensColor, LITE ? 0.1 : 0.14);
  beam.position.y = -0.34;
  pivot.add(yoke, lens, beam);
  club.add(pivot);
  movingHeads.push({ pivot, beam, phase: i * 1.35, speed: 0.55 + i * 0.09 });
});
// كشافا إضاءة حقيقيان فقط للأداء (الباقي أشعة مرئية)
const realSpots = [0xff2e93, 0x00c8ff].map((c, i) => {
  const s = new THREE.SpotLight(c, 320, 42, 0.42, 0.6, 1.5);
  s.position.set(i ? 4.4 : -4.4, 9.4, -4.6);
  scene.add(s, s.target);
  return s;
});

// ليزر: أسطوانات رفيعة مضيئة دوّارة من الزوايا العلوية
const lasers = [];
[[-6.6, 8.8, -8.6, 0x00ff88], [6.6, 8.8, -8.6, 0xff2e63], [-6.6, 8.8, 5.8, 0x00e5ff], [6.6, 8.8, 5.8, 0xd500f9]]
  .forEach(([x, y, z, c], i) => {
    if (LITE && i >= 2) return;
    const pivot = new THREE.Group(); pivot.position.set(x, y, z);
    const emitter = box(0.3, 0.3, 0.3, mat(0x14101f), 0, 0, 0);
    pivot.add(emitter);
    for (let k = 0; k < 3; k++) {
      const geo = new THREE.CylinderGeometry(0.016, 0.016, 17, 5);
      geo.translate(0, -8.5, 0);
      const ray = new THREE.Mesh(geo, basicMat(c, {
        transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
      }));
      ray.rotation.z = (k - 1) * 0.16;
      ray.castShadow = false;
      pivot.add(ray);
    }
    club.add(pivot);
    lasers.push({ pivot, phase: i * 1.7, dir: x < 0 ? 1 : -1 });
  });

// ---------- دخان خفيف ----------
function radialTexture(inner = 'rgba(255,255,255,0.85)') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const smokeTex = radialTexture('rgba(220,200,255,0.55)');
const smokes = [];
for (let i = 0; i < (LITE ? 7 : 14); i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: smokeTex, transparent: true, opacity: 0.1 + Math.random() * 0.09, depthWrite: false,
  }));
  const s = 4.5 + Math.random() * 4;
  sp.scale.set(s, s * 0.55, 1);
  sp.position.set((Math.random() - 0.5) * 11, 0.5 + Math.random() * 1.6, -5 + Math.random() * 10);
  club.add(sp);
  smokes.push({ sp, vx: (Math.random() - 0.5) * 0.22, phase: Math.random() * 6.28 });
}

// ---------- كونفيتي (Points pool) ----------
const MAX_PARTICLES = LITE ? 500 : 1100;
const pPos = new Float32Array(MAX_PARTICLES * 3);
const pCol = new Float32Array(MAX_PARTICLES * 3);
const particles = new Array(MAX_PARTICLES).fill(null);
let pCursor = 0;
for (let i = 0; i < MAX_PARTICLES; i++) pPos[i * 3 + 1] = -60;
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 0.17, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
}));
points.frustumCulled = false;
scene.add(points);
const CONFETTI = [0xff2e93, 0x00c8ff, 0xffe082, 0x69f0ae, 0xd500f9, 0xff7b39, 0xffffff];
const tmpColor = new THREE.Color();
function burst(x, y, z, count = 60, colors = CONFETTI, speed = 3.6, up = 4.2, life = 1.6) {
  for (let n = 0; n < count; n++) {
    const i = pCursor; pCursor = (pCursor + 1) % MAX_PARTICLES;
    const a = Math.random() * Math.PI * 2, r = Math.random() * speed;
    particles[i] = {
      x, y, z, vx: Math.cos(a) * r, vy: up * (0.45 + Math.random()),
      vz: Math.sin(a) * r * 0.7, life: life * (0.6 + Math.random() * 0.8), age: 0,
      flutter: Math.random() * 6.28,
    };
    tmpColor.set(colors[Math.floor(Math.random() * colors.length)]);
    pCol[i * 3] = tmpColor.r; pCol[i * 3 + 1] = tmpColor.g; pCol[i * 3 + 2] = tmpColor.b;
  }
  pGeo.attributes.color.needsUpdate = true;
}
function updateParticles(dt, t) {
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = particles[i];
    if (!p) continue;
    p.age += dt;
    if (p.age >= p.life) { particles[i] = null; pPos[i * 3 + 1] = -60; continue; }
    p.vy -= 6.5 * dt;
    p.vx *= (1 - 1.4 * dt); p.vz *= (1 - 1.4 * dt);
    p.x += (p.vx + Math.sin(t * 9 + p.flutter) * 0.55) * dt;
    p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < 0.08) { p.y = 0.08; p.vy = 0; }
    pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
  }
  pGeo.attributes.position.needsUpdate = true;
}

// ---------- أشعة spotlight على الشخصيات (pool) ----------
const spotBeams = [];
for (let i = 0; i < 4; i++) {
  const beam = makeBeam(0xffe082, 0.2);
  beam.visible = false;
  scene.add(beam);
  spotBeams.push({ beam, until: 0, entity: null });
}
function spotlightOn(entity, seconds = 3, color = 0xffe082) {
  const slot = spotBeams.find(s => performance.now() > s.until) || spotBeams[0];
  slot.entity = entity;
  slot.until = performance.now() + seconds * 1000;
  slot.beam.material.color.set(color);
  slot.beam.visible = true;
}

// ---------- نوتات موسيقية تطفو من النجم ----------
function noteTexture(sym, color) {
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const g = c.getContext('2d');
  g.font = '900 72px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = color; g.shadowBlur = 14; g.fillStyle = color;
  g.fillText(sym, 48, 52);
  return new THREE.CanvasTexture(c);
}
const noteTexs = [noteTexture('♪', '#ffe082'), noteTexture('♫', '#69f0ff'), noteTexture('♥', '#ff5c8a')];
const notes = [];
for (let i = 0; i < 16; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: noteTexs[i % 3], transparent: true, opacity: 0, depthWrite: false,
  }));
  sp.scale.set(0.55, 0.55, 1); sp.visible = false;
  scene.add(sp);
  notes.push({ sp, age: 99, life: 2.2, vx: 0 });
}
let noteCursor = 0;
function spawnNote(x, y, z) {
  const n = notes[noteCursor]; noteCursor = (noteCursor + 1) % notes.length;
  n.sp.position.set(x + (Math.random() - 0.5) * 0.7, y, z + 0.3);
  n.sp.visible = true; n.age = 0; n.vx = (Math.random() - 0.5) * 0.5;
}
function updateNotes(dt, t) {
  for (const n of notes) {
    if (n.age >= n.life) { n.sp.visible = false; continue; }
    n.age += dt;
    n.sp.position.y += dt * 0.95;
    n.sp.position.x += (n.vx + Math.sin(t * 3 + n.vx * 8) * 0.25) * dt;
    n.sp.material.opacity = Math.sin(Math.min(1, n.age / n.life) * Math.PI) * 0.95;
  }
}

// ---------- 20 تصميم شخصية متنوع حسب avatarId ----------
// bodyW/bodyH: عرض/طول الجسم، head: حجم الرأس، limb: طول الأطراف
const SKINS = [0xffd9b3, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffe0bd];
const AVATARS = [
  // 0 قصير ضخم
  { skin: 0, shirt: 0xff5252, pants: 0x37474f, hair: 0x263238, hairStyle: 'flat', bodyW: 0.62, bodyH: 0.72, head: 0.4, limb: 0.5, acc: 'none' },
  // 1 طويل نحيف
  { skin: 1, shirt: 0x40c4ff, pants: 0x1a237e, hair: 0x4e2600, hairStyle: 'spiky', bodyW: 0.34, bodyH: 1.15, head: 0.34, limb: 0.85, acc: 'none' },
  // 2 رأس كبير جسم صغير
  { skin: 5, shirt: 0xffd93d, pants: 0xff6f00, hair: 0x6a1b9a, hairStyle: 'tuft', bodyW: 0.36, bodyH: 0.55, head: 0.58, limb: 0.42, acc: 'none' },
  // 3 نظارة ضخمة
  { skin: 2, shirt: 0x69f0ae, pants: 0x004d40, hair: 0x212121, hairStyle: 'flat', bodyW: 0.44, bodyH: 0.85, head: 0.42, limb: 0.62, acc: 'bigglasses' },
  // 4 شعر أفرو ملون
  { skin: 4, shirt: 0xff2e93, pants: 0x4a148c, hair: 0xd500f9, hairStyle: 'afro', bodyW: 0.46, bodyH: 0.88, head: 0.4, limb: 0.66, acc: 'none' },
  // 5 موهوك
  { skin: 3, shirt: 0x212121, pants: 0xb71c1c, hair: 0x00e5ff, hairStyle: 'mohawk', bodyW: 0.44, bodyH: 0.9, head: 0.38, limb: 0.68, acc: 'none' },
  // 6 شعر طويل + فستان
  { skin: 0, shirt: 0xff5c8a, pants: 0xff5c8a, hair: 0x3e2723, hairStyle: 'long', bodyW: 0.42, bodyH: 0.85, head: 0.39, limb: 0.64, acc: 'bow', dress: true },
  // 7 رياضي بعضلات
  { skin: 3, shirt: 0xffffff, pants: 0xd50000, hair: 0x212121, hairStyle: 'flat', bodyW: 0.6, bodyH: 0.95, head: 0.37, limb: 0.7, acc: 'headband', buff: true },
  // 8 قبعة كاوبوي
  { skin: 2, shirt: 0x8d5a2b, pants: 0x3e2723, hair: 0x212121, hairStyle: 'none', bodyW: 0.47, bodyH: 0.88, head: 0.4, limb: 0.64, acc: 'cowboy' },
  // 9 روبوت معدني
  { skin: 0xb0bec5, shirt: 0x78909c, pants: 0x546e7a, hair: 0x00e5ff, hairStyle: 'antenna', bodyW: 0.5, bodyH: 0.9, head: 0.42, limb: 0.64, acc: 'visor', robot: true },
  // 10 أطراف قصيرة كروي
  { skin: 1, shirt: 0xff9800, pants: 0x6a1b9a, hair: 0xffe082, hairStyle: 'tuft', bodyW: 0.58, bodyH: 0.78, head: 0.44, limb: 0.36, acc: 'none' },
  // 11 بدلة أنيقة + نظارة شمسية
  { skin: 2, shirt: 0x1a1a2e, pants: 0x1a1a2e, hair: 0x212121, hairStyle: 'slick', bodyW: 0.46, bodyH: 0.98, head: 0.38, limb: 0.7, acc: 'sunglasses', suit: true },
  // 12 كعكة شعر + فستان بنفسجي
  { skin: 4, shirt: 0x7b1fa2, pants: 0x7b1fa2, hair: 0x12041f, hairStyle: 'bun', bodyW: 0.44, bodyH: 0.9, head: 0.39, limb: 0.66, acc: 'earrings', dress: true },
  // 13 كاب + سماعات
  { skin: 3, shirt: 0x00bfa5, pants: 0x263238, hair: 0x212121, hairStyle: 'none', bodyW: 0.45, bodyH: 0.88, head: 0.4, limb: 0.65, acc: 'capphones' },
  // 14 شعر وردي ذيل حصان
  { skin: 5, shirt: 0xffffff, pants: 0xff2e93, hair: 0xff5c8a, hairStyle: 'ponytail', bodyW: 0.4, bodyH: 0.86, head: 0.4, limb: 0.64, acc: 'none' },
  // 15 عملاق لطيف
  { skin: 2, shirt: 0x2e7d32, pants: 0x4e342e, hair: 0x5d4037, hairStyle: 'beard', bodyW: 0.66, bodyH: 1.12, head: 0.42, limb: 0.78, acc: 'none' },
  // 16 صغير سريع بقبعة صوف
  { skin: 0, shirt: 0x2979ff, pants: 0xffd600, hair: 0x212121, hairStyle: 'none', bodyW: 0.38, bodyH: 0.62, head: 0.42, limb: 0.44, acc: 'beanie' },
  // 17 راقصة ذهبية
  { skin: 4, shirt: 0xffc400, pants: 0xff8f00, hair: 0x212121, hairStyle: 'afro', bodyW: 0.43, bodyH: 0.92, head: 0.39, limb: 0.72, acc: 'earrings', dress: true },
  // 18 روبوت ذهبي صغير
  { skin: 0xffd54f, shirt: 0xffb300, pants: 0x8d6e00, hair: 0xff2e93, hairStyle: 'antenna', bodyW: 0.42, bodyH: 0.66, head: 0.46, limb: 0.46, acc: 'visor', robot: true },
  // 19 نجم روك: شعر طويل ملون + جاكيت
  { skin: 1, shirt: 0x4a148c, pants: 0x12041f, hair: 0x00e5ff, hairStyle: 'long', bodyW: 0.45, bodyH: 0.94, head: 0.39, limb: 0.7, acc: 'sunglasses' },
];
const SHOE_COLORS = [0xffffff, 0xff2e93, 0x00c8ff, 0xffe082, 0x212121];

function buildAvatar(avatarId) {
  const a = AVATARS[((avatarId % 20) + 20) % 20];
  const skinColor = a.robot ? a.skin : SKINS[a.skin % SKINS.length];
  const skinMat = a.robot
    ? mat(skinColor, { metalness: 0.85, roughness: 0.28 })
    : mat(skinColor, { roughness: 0.65 });
  const shirtMat = a.robot ? mat(a.shirt, { metalness: 0.7, roughness: 0.35 }) : mat(a.shirt);
  const pantsMat = mat(a.pants);
  const hairMat = mat(a.hair, { roughness: 0.85 });
  const shoeMat = mat(SHOE_COLORS[avatarId % SHOE_COLORS.length], { roughness: 0.4 });

  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const legLen = a.limb * 0.95;
  const hipY = legLen + 0.12;
  const torsoY = hipY + a.bodyH / 2;
  const shoulderY = hipY + a.bodyH - 0.08;
  const headY = hipY + a.bodyH + a.head * 0.92;

  // الجذع
  if (a.dress) {
    const skirt = cyl(a.bodyW * 0.72, a.bodyW * 1.35, a.bodyH * 0.95, shirtMat, 0, hipY + a.bodyH * 0.42, 0, 20);
    body.add(skirt);
    body.add(ball(a.bodyW * 0.78, shirtMat, 0, shoulderY - 0.05, 0, 1, 0.85, 0.82));
    const belt = mesh(new THREE.TorusGeometry(a.bodyW * 0.8, 0.05, 8, 24), glowMat(0xffe082, 0.8), 0, hipY + a.bodyH * 0.72, 0);
    belt.rotation.x = Math.PI / 2; body.add(belt);
  } else if (a.robot) {
    body.add(box(a.bodyW * 1.7, a.bodyH, a.bodyW * 1.15, shirtMat, 0, torsoY, 0));
    const panel = box(a.bodyW * 1.1, a.bodyH * 0.5, 0.05, mat(0x10222e, { metalness: 0.6 }), 0, torsoY + 0.05, a.bodyW * 0.6);
    body.add(panel);
    [0xff2e93, 0x00e5ff, 0x69f0ae].forEach((c, i) => {
      const dot = ball(0.055, glowMat(c, 1.8), (i - 1) * 0.17, torsoY + 0.12, a.bodyW * 0.64);
      dot.castShadow = false; body.add(dot);
    });
    const core = ball(0.1, glowMat(0xffe082, 1.6), 0, torsoY - 0.18, a.bodyW * 0.62);
    core.castShadow = false; body.add(core);
  } else {
    body.add(ball(a.bodyW, shirtMat, 0, torsoY, 0, 1, a.bodyH / (a.bodyW * 2) * 1.06, 0.82));
    if (a.suit) {
      body.add(box(0.2, a.bodyH * 0.62, 0.05, mat(0xffffff), 0, torsoY + 0.08, a.bodyW * 0.8));
      body.add(box(0.09, a.bodyH * 0.5, 0.06, mat(0xd50000), 0, torsoY + 0.05, a.bodyW * 0.83));
    }
    // حزام/خصر
    const waist = cyl(a.bodyW * 0.92, a.bodyW * 0.98, 0.2, pantsMat, 0, hipY + 0.02, 0, 18);
    body.add(waist);
  }

  // الرأس والوجه
  const head = new THREE.Group(); head.position.set(0, headY, 0); body.add(head);
  if (a.robot) {
    head.add(box(a.head * 1.75, a.head * 1.6, a.head * 1.55, skinMat, 0, 0, 0));
    [-0.42, 0.42].forEach(s => {
      const ear = cyl(0.11, 0.11, 0.1, glowMat(0x00e5ff, 1.2), s * a.head * 1.85, 0, 0, 12);
      ear.rotation.z = Math.PI / 2; head.add(ear);
    });
  } else {
    head.add(ball(a.head, skinMat, 0, 0, 0, 0.96, 1.02, 0.94));
    // خدود
    [-1, 1].forEach(s => {
      const cheek = ball(a.head * 0.2, mat(0xff9ecb, { roughness: 0.9 }), s * a.head * 0.58, -a.head * 0.22, a.head * 0.78, 1, 0.7, 0.4);
      cheek.castShadow = false; head.add(cheek);
    });
    head.add(ball(a.head * 0.13, skinMat, 0, -a.head * 0.08, a.head * 0.95));
  }
  // عيون (ترمش)
  const eyes = [];
  [-1, 1].forEach(s => {
    const eye = new THREE.Group();
    eye.position.set(s * a.head * 0.36, a.head * 0.14, a.head * (a.robot ? 0.8 : 0.86));
    if (a.robot) {
      const e = ball(a.head * 0.17, glowMat(0x00e5ff, 2), 0, 0, 0, 1, 1, 0.4);
      e.castShadow = false; eye.add(e);
    } else {
      eye.add(ball(a.head * 0.19, mat(0xffffff, { roughness: 0.25 }), 0, 0, 0, 1, 1.15, 0.45));
      const pupil = ball(a.head * 0.1, mat(0x1a1a2e, { roughness: 0.2 }), 0, 0.01, a.head * 0.07, 1, 1.1, 0.5);
      pupil.castShadow = false; eye.add(pupil);
      const glint = ball(a.head * 0.035, basicMat(0xffffff), a.head * 0.04, a.head * 0.06, a.head * 0.13);
      glint.castShadow = false; eye.add(glint);
    }
    head.add(eye); eyes.push(eye);
  });
  // فم مبتسم (روبوت: شبكة)
  if (a.robot) {
    for (let i = 0; i < 4; i++) {
      const slot = box(0.035, a.head * 0.34, 0.03, glowMat(0x00e5ff, 1.1),
        (i - 1.5) * a.head * 0.2, -a.head * 0.42, a.head * 0.79);
      slot.castShadow = false; head.add(slot);
    }
  } else {
    const mouth = mesh(new THREE.TorusGeometry(a.head * 0.3, a.head * 0.055, 8, 18, Math.PI),
      mat(0x8e3b2f, { roughness: 0.6 }), 0, -a.head * 0.3, a.head * 0.86);
    mouth.rotation.z = Math.PI; mouth.castShadow = false; head.add(mouth);
  }

  // الشعر
  const H = a.head;
  switch (a.hairStyle) {
    case 'afro': head.add(ball(H * 1.22, hairMat, 0, H * 0.42, -H * 0.12, 1.05, 0.95, 1.05)); break;
    case 'mohawk': {
      const fin = box(0.09, H * 1.15, H * 1.7, hairMat, 0, H * 0.95, -H * 0.05);
      fin.rotation.x = -0.12; head.add(fin); break;
    }
    case 'long': {
      head.add(ball(H * 1.04, hairMat, 0, H * 0.3, -H * 0.18, 1, 0.95, 1));
      head.add(box(H * 1.7, H * 2.5, H * 0.5, hairMat, 0, -H * 0.85, -H * 0.72));
      [-1, 1].forEach(s => head.add(box(H * 0.42, H * 1.9, H * 0.55, hairMat, s * H * 0.92, -H * 0.55, H * 0.1)));
      break;
    }
    case 'ponytail': {
      head.add(ball(H * 1.03, hairMat, 0, H * 0.32, -H * 0.14, 1, 0.9, 1));
      const tail = cyl(H * 0.2, H * 0.34, H * 2.1, hairMat, 0, -H * 0.5, -H * 1.0, 10);
      tail.rotation.x = 0.35; head.add(tail); break;
    }
    case 'bun': {
      head.add(ball(H * 1.03, hairMat, 0, H * 0.3, -H * 0.12, 1, 0.92, 1));
      head.add(ball(H * 0.48, hairMat, 0, H * 1.12, -H * 0.25)); break;
    }
    case 'spiky':
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const spike = mesh(new THREE.ConeGeometry(H * 0.24, H * 0.85, 8), hairMat,
          Math.cos(ang) * H * 0.5, H * 0.92, Math.sin(ang) * H * 0.5 - H * 0.05);
        spike.rotation.z = -Math.cos(ang) * 0.5; spike.rotation.x = Math.sin(ang) * 0.5;
        head.add(spike);
      }
      head.add(ball(H * 1.0, hairMat, 0, H * 0.38, -H * 0.1, 1, 0.8, 1));
      break;
    case 'tuft':
      [-0.3, 0, 0.3].forEach((o, i) => {
        const t = mesh(new THREE.ConeGeometry(H * 0.2, H * (0.7 + (i === 1 ? 0.3 : 0)), 8), hairMat, o * H, H * 1.05, 0);
        t.rotation.z = -o * 1.1; head.add(t);
      });
      break;
    case 'slick': head.add(ball(H * 1.02, hairMat, 0, H * 0.42, -H * 0.22, 1, 0.78, 1)); break;
    case 'beard': {
      head.add(ball(H * 1.0, hairMat, 0, H * 0.4, -H * 0.15, 1, 0.82, 1));
      head.add(ball(H * 0.82, hairMat, 0, -H * 0.62, H * 0.42, 1.05, 0.95, 0.75));
      break;
    }
    case 'antenna': {
      head.add(cyl(0.025, 0.025, H * 0.9, mat(0x90a4ae, { metalness: 0.85 }), 0, H * 1.15, 0, 8));
      const tip = ball(H * 0.2, glowMat(a.hair, 2), 0, H * 1.68, 0);
      tip.castShadow = false; head.add(tip);
      head.userData.antennaTip = tip;
      break;
    }
    case 'flat': head.add(ball(H * 1.02, hairMat, 0, H * 0.4, -H * 0.14, 1, 0.8, 1)); break;
  }

  // إكسسوارات
  const darkMat = mat(0x14101f, { metalness: 0.5, roughness: 0.3 });
  if (a.acc === 'bigglasses' || a.acc === 'sunglasses') {
    const big = a.acc === 'bigglasses';
    [-1, 1].forEach(s => {
      const lens = mesh(new THREE.TorusGeometry(H * (big ? 0.34 : 0.27), H * 0.06, 8, 22),
        big ? mat(0xff2e93, { roughness: 0.35 }) : darkMat, s * H * 0.37, H * 0.14, H * 0.92);
      head.add(lens);
      if (!big) {
        const glass = ball(H * 0.25, mat(0x0a0a14, { metalness: 0.8, roughness: 0.15 }), s * H * 0.37, H * 0.14, H * 0.9, 1, 0.85, 0.3);
        head.add(glass);
      }
    });
    head.add(box(H * 0.3, H * 0.07, H * 0.07, big ? mat(0xff2e93) : darkMat, 0, H * 0.2, H * 0.92));
  } else if (a.acc === 'cowboy') {
    head.add(cyl(H * 1.55, H * 1.65, H * 0.1, mat(0x8d5a2b), 0, H * 0.72, 0, 24));
    head.add(cyl(H * 0.82, H * 0.95, H * 0.75, mat(0xa06a35), 0, H * 1.05, 0, 20));
    head.add(cyl(H * 0.97, H * 0.97, H * 0.16, mat(0x4e2600), 0, H * 0.8, 0, 20));
  } else if (a.acc === 'capphones' || a.acc === 'beanie') {
    const capColor = a.acc === 'beanie' ? 0xff5252 : 0x2979ff;
    head.add(ball(H * 1.06, mat(capColor), 0, H * 0.42, -H * 0.06, 1, 0.82, 1));
    if (a.acc === 'beanie') {
      head.add(cyl(H * 1.04, H * 1.04, H * 0.3, mat(0xffffff), 0, H * 0.52, 0, 20));
      head.add(ball(H * 0.3, mat(0xffffff), 0, H * 1.3, 0));
    } else {
      const brim = cyl(H * 0.62, H * 0.7, H * 0.08, mat(capColor), 0, H * 0.66, H * 0.95, 16);
      brim.scale.z = 1.25; head.add(brim);
      const band = mesh(new THREE.TorusGeometry(H * 1.08, H * 0.09, 8, 24, Math.PI), darkMat, 0, H * 0.2, 0);
      head.add(band);
      [-1, 1].forEach(s => {
        const cup = cyl(H * 0.34, H * 0.34, H * 0.22, glowMat(0xffd54f, 0.7), s * H * 1.08, H * 0.12, 0, 14);
        cup.rotation.z = Math.PI / 2; head.add(cup);
      });
    }
  } else if (a.acc === 'headband') {
    const band = cyl(H * 1.03, H * 1.03, H * 0.34, mat(0xd50000), 0, H * 0.55, 0, 22);
    head.add(band);
  } else if (a.acc === 'bow') {
    [-1, 1].forEach(s => {
      const wing = ball(H * 0.34, mat(0xff2e93), H * 0.55 + s * H * 0.3, H * 1.05, H * 0.3, 1.25, 0.7, 0.5);
      wing.rotation.z = s * 0.5; head.add(wing);
    });
    head.add(ball(H * 0.16, glowMat(0xffe082, 0.9), H * 0.55, H * 1.05, H * 0.38));
  } else if (a.acc === 'earrings') {
    [-1, 1].forEach(s => {
      const e = mesh(new THREE.TorusGeometry(H * 0.17, H * 0.045, 8, 18), glowMat(0xffd54f, 1.1), s * H * 0.98, -H * 0.32, 0);
      e.rotation.y = Math.PI / 2; head.add(e);
    });
  }

  // أذرع (محور عند الكتف)
  const arms = {};
  [-1, 1].forEach(s => {
    const arm = new THREE.Group();
    arm.position.set(s * (a.bodyW + 0.04), shoulderY, 0);
    const armR = a.buff ? 0.17 : 0.115;
    const sleeve = cyl(armR * 1.25, armR * 1.1, a.limb * 0.42, shirtMat, 0, -a.limb * 0.2, 0, 12);
    const fore = cyl(armR * 0.85, armR * 0.75, a.limb * 0.62, skinMat, 0, -a.limb * 0.68, 0, 12);
    const hand = ball(armR * 1.25, skinMat, 0, -a.limb - 0.02, 0);
    arm.add(sleeve, fore, hand);
    if (a.buff) arm.add(ball(0.21, skinMat, 0, -a.limb * 0.34, 0, 1, 1.25, 1));
    arm.rotation.z = s * 0.22;
    body.add(arm);
    arms[s < 0 ? 'L' : 'R'] = arm;
  });

  // أرجل (محور عند الورك)
  const legs = {};
  [-1, 1].forEach(s => {
    const leg = new THREE.Group();
    leg.position.set(s * a.bodyW * 0.45, hipY, 0);
    if (a.dress) {
      leg.add(cyl(0.1, 0.085, legLen, skinMat, 0, -legLen / 2, 0, 10));
    } else {
      leg.add(cyl(0.15, 0.12, legLen * 0.92, pantsMat, 0, -legLen * 0.46, 0, 12));
    }
    const shoe = box(0.24, 0.13, 0.42, shoeMat, 0, -legLen - 0.02, 0.09);
    leg.add(shoe);
    body.add(leg);
    legs[s < 0 ? 'L' : 'R'] = leg;
  });

  // مايك يدوي (يظهر للـ SUPERSTAR فقط)
  const handMic = new THREE.Group();
  handMic.add(cyl(0.045, 0.055, 0.34, darkMat, 0, 0.1, 0, 10));
  handMic.add(ball(0.11, mat(0xffd54f, { metalness: 0.85, roughness: 0.28, emissive: 0x664d00 }), 0, 0.34, 0));
  handMic.position.set(0, -a.limb - 0.02, 0.05);
  handMic.rotation.x = -0.7;
  handMic.visible = false;
  arms.R.add(handMic);

  const height = headY + a.head * 1.15;
  return { root, body, head, eyes, armL: arms.L, armR: arms.R, legL: legs.L, legR: legs.R, handMic, height, params: a };
}

// ---------- سبرايت الاسم فوق الرأس ----------
function makeNameSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 640; canvas.height = 150;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false,
  }));
  sprite.scale.set(2.15, 0.52, 1);
  sprite.renderOrder = 20;
  return { sprite, canvas, tex, key: '' };
}
function drawNameSprite(ns, rank, name, level) {
  const key = `${rank}|${name}|${level}`;
  if (ns.key === key) return;
  ns.key = key;
  const c = ns.canvas.getContext('2d');
  const W = 640, H = 150;
  c.clearRect(0, 0, W, H);
  // خلفية داكنة شفافة بحواف دائرية
  const r = 62;
  c.beginPath();
  if (c.roundRect) c.roundRect(6, 18, W - 12, H - 36, r);
  else c.rect(6, 18, W - 12, H - 36);
  c.fillStyle = 'rgba(8,2,24,0.92)';
  c.fill();
  c.lineWidth = 8;
  c.strokeStyle = LEVEL_COLORS[clamp(level - 1, 0, 5)];
  c.stroke();
  // شارة الترتيب
  c.beginPath(); c.arc(72, H / 2, 46, 0, Math.PI * 2);
  c.fillStyle = LEVEL_COLORS[clamp(level - 1, 0, 5)]; c.fill();
  c.fillStyle = '#1a0530'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = '900 52px "Segoe UI", Arial';
  c.fillText(rank >= 1 && rank <= 3 ? ['🥇', '🥈', '🥉'][rank - 1] : String(rank || '•'), 72, H / 2 + 3);
  // الاسم
  c.fillStyle = '#ffffff'; c.textAlign = 'left';
  c.font = '900 68px "Segoe UI", Tahoma, Arial';
  c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 6;
  let label = String(name || '');
  while (label.length > 3 && c.measureText(label).width > W - 175) label = label.slice(0, -1);
  if (label !== String(name || '')) label += '…';
  c.fillText(label, 138, H / 2 + 2);
  ns.tex.needsUpdate = true;
}

// ---------- أماكن الوقوف: 5 فقط موزعين على كامل الحلبة ----------
// الترتيب 1 في المنتصف الأمامي، 2/3 جانبيه، 4/5 في الطرفين أبعد قليلًا
const SLOT_SPOTS = [
  { x: 0,    z: 2.2, face: 0 },
  { x: -2.05, z: 3.1, face: 0.18 },
  { x: 2.05,  z: 3.1, face: -0.18 },
  { x: -3.05, z: 4.6, face: 0.3 },
  { x: 3.05,  z: 4.6, face: -0.3 },
];
function spotFor(player) {
  if (player.location === 'stage') return { x: 0, y: STAGE_Y, z: STAGE_Z + 0.1, face: 0 };
  const slot = clamp(player.slot ?? (player.rank ? player.rank - 1 : 0), 0, SLOT_SPOTS.length - 1);
  const base = SLOT_SPOTS[slot];
  // المستوى الأعلى يتقدم نحو المسرح قليلًا دون كسر التوزيع
  const advance = player.location === 'front' ? -1.1 : player.location === 'dancefloor' ? -0.45 : 0;
  return { x: base.x, y: 0, z: base.z + advance, face: base.face };
}

// ---------- كيانات اللاعبين ----------
const entities = new Map(); // username -> entity
let serverState = null;
const displayNameOf = p => typeof p === 'string' ? p
  : (p && (p.displayName || p.username || p.user || p.name)) || '';
const usernameOf = p => typeof p === 'string' ? p
  : (p && (p.username || p.user || p.displayName || p.name)) || '';
// اسم النجم للعرض: state.star يحمل username فقط، فنبحث عن displayName بين اللاعبين
function starDisplay(state) {
  const star = state?.star || (state?.players || []).find(p => (p.level || 0) >= 5) || null;
  if (!star) return null;
  const found = (state.players || []).find(p => usernameOf(p) === usernameOf(star));
  return { name: displayNameOf(found || star), level: star.level || found?.level || 0 };
}

function createEntity(player) {
  const avatar = buildAvatar(player.avatarId ?? 0);
  const ns = makeNameSprite();
  avatar.root.add(ns.sprite);
  const spot = spotFor(player);
  avatar.root.position.set(spot.x, spot.y + 5.5, spot.z); // ينزل من الأعلى عند الدخول
  scene.add(avatar.root);
  const e = {
    username: usernameOf(player), player, avatar, ns,
    avatarId: player.avatarId ?? 0,
    target: spot, face: spot.face || 0,
    scaleCur: 0.01, spawnT: 0, landed: false,
    animKind: null, animUntil: 0,
    jumpY: 0, jumpV: 0, spinAngle: 0, spinVel: 0,
    phase: Math.random() * 6.28, blinkOff: Math.random() * 4,
    exiting: false, exitT: 0, noteT: Math.random(),
    level: player.level || 1,
  };
  entities.set(e.username, e);
  drawNameSprite(ns, player.rank, displayNameOf(player), player.level || 1);
  return e;
}

function removeEntity(e) {
  scene.remove(e.avatar.root);
  e.avatar.root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material !== e.ns.sprite.material) o.material.dispose?.();
  });
  e.ns.tex.dispose();
  e.ns.sprite.material.dispose();
  entities.delete(e.username);
}

function startExit(e) {
  if (e.exiting) return;
  e.exiting = true; e.exitT = 0;
  const dir = e.avatar.root.position.x >= 0 ? 1 : -1;
  e.target = { x: dir * 10.5, y: 0, z: e.avatar.root.position.z + 3.5, face: dir * 1.2 };
  e.avatar.root.traverse(o => {
    if (o.material) { o.material.transparent = true; }
  });
}

function syncPlayers(players) {
  const seen = new Set();
  for (const p of players || []) {
    const uname = usernameOf(p);
    if (!uname) continue;
    seen.add(uname);
    let e = entities.get(uname);
    if (!e) { e = createEntity(p); }
    else if (e.exiting) { // عاد قبل اختفائه
      e.exiting = false;
      e.avatar.root.traverse(o => { if (o.material) o.material.opacity = 1; });
    }
    if ((p.avatarId ?? 0) !== e.avatarId) { // تغيّر التصميم: إعادة بناء مع الحفاظ على المكان
      const pos = e.avatar.root.position.clone();
      scene.remove(e.avatar.root);
      e.avatar = buildAvatar(p.avatarId ?? 0);
      e.avatar.root.add(e.ns.sprite);
      e.avatar.root.position.copy(pos);
      scene.add(e.avatar.root);
      e.avatarId = p.avatarId ?? 0;
      e.ns.key = '';
    }
    if ((p.level || 1) > e.level && e.spawnT >= 1) { // ترقية مستوى من الحالة
      const pos = e.avatar.root.position;
      burst(pos.x, pos.y + 2.2, pos.z, 55, CONFETTI, 3.2, 4.4, 1.5);
      spotlightOn(e, 2.4, 0xffd54f);
      e.animKind = 'celebrate'; e.animUntil = performance.now() + 1800;
    }
    e.level = p.level || 1;
    e.player = p;
    e.target = spotFor(p);
    drawNameSprite(e.ns, p.rank, displayNameOf(p), p.level || 1);
  }
  for (const e of [...entities.values()]) {
    if (!seen.has(e.username) && !e.exiting) startExit(e);
  }
}

// موضع المعركة يتجاوز المكان العادي: المتنافسان على المسرح يمين/شمال
function effectiveTarget(e) {
  const b = serverState?.battle;
  if (b?.active) {
    if (usernameOf(b.a) === e.username) return { x: -2.15, y: STAGE_Y, z: STAGE_Z + 0.35, face: 0.38 };
    if (usernameOf(b.b) === e.username) return { x: 2.15, y: STAGE_Y, z: STAGE_Z + 0.35, face: -0.38 };
  }
  return e.target;
}

// ---------- رقص الشخصيات ----------
let beatFloat = 0, beatPulse = 0;
const BPM = 128;
function animateEntity(e, t, dt) {
  const p = e.player || {};
  const level = clamp(p.level || 1, 1, 6);
  const a = e.avatar;
  const now = performance.now();
  const inBattle = serverState?.battle?.active &&
    (usernameOf(serverState.battle.a) === e.username || usernameOf(serverState.battle.b) === e.username);
  const celebrating = e.animKind === 'celebrate' && now < e.animUntil;
  const dancing = e.animKind === 'dance' && now < e.animUntil;

  // سعة وسرعة حسب المستوى: GUEST يتمايل، VIP+ حركات أوسع، المعركة أقصى قوة
  let amp = [0.32, 0.62, 0.85, 1.12, 1.35, 1.3][level - 1];
  if (inBattle) amp = 1.55;
  if (p.animation === 'dance') amp = Math.max(amp, 0.8);
  if (celebrating) amp = Math.max(amp, 1.45);
  if (dancing) amp = Math.max(amp, 1.05);
  const speedMul = level === 1 ? 0.5 : 1;
  const ph = beatFloat * Math.PI * speedMul + e.phase * 0.35;
  const pattern = ((e.avatarId % 5) + 5) % 5;
  const s = Math.sin(ph), c = Math.cos(ph);
  const bounce = Math.abs(Math.sin(ph));

  const body = a.body;
  body.position.y = bounce * 0.13 * amp;
  body.rotation.set(0, 0, 0);
  a.head.rotation.set(0, 0, 0);
  // قيم افتراضية للأطراف
  let armLz = -0.25 - 0.35 * amp, armRz = 0.25 + 0.35 * amp;
  let armLx = 0, armRx = 0, legLx = 0, legRx = 0, legLz = 0, legRz = 0;

  if (level === 6 && p.location === 'stage' && !inBattle) {
    // SUPERSTAR يمسك المايك ويغني استعراضيًا
    armRx = -2.35 + Math.sin(t * 2.2 + e.phase) * 0.14; // اليد اليمنى عند الفم
    armRz = 0.55;
    armLz = -1.5 + Math.sin(ph * 0.5) * 0.85;           // اليد الحرة تخاطب الجمهور
    armLx = -0.5 + c * 0.4;
    body.rotation.y = Math.sin(t * 0.9 + e.phase) * 0.38;
    body.rotation.z = s * 0.09;
    a.head.rotation.z = Math.sin(t * 1.7 + e.phase) * 0.16;
    a.head.rotation.x = -0.14 + Math.sin(ph) * 0.07;
    legLx = s * 0.4; legRx = -s * 0.4;
    body.position.y = bounce * 0.17;
    if (beatFloat % 8 < dt * BPM / 60 && e.jumpV === 0 && e.jumpY === 0) e.jumpV = 3.4; // قفزة كل 8 نبضات
    e.noteT -= dt;
    if (e.noteT <= 0) {
      e.noteT = 0.65;
      const pos = a.root.position;
      spawnNote(pos.x, pos.y + a.height * e.scaleCur + 0.2, pos.z);
    }
  } else if (celebrating) {
    armLz = -2.75 + s * 0.35; armRz = 2.75 - s * 0.35;
    body.position.y = bounce * 0.3;
    if (e.jumpY === 0 && e.jumpV === 0) e.jumpV = 4.6;
    legLx = 0.5; legRx = -0.5;
    a.head.rotation.x = -0.22;
  } else {
    switch (pattern) {
      case 0: // تمايل جانبي + أذرع تتأرجح
        body.rotation.z = s * 0.15 * amp;
        body.position.x = s * 0.1 * amp;
        armLx = s * 0.85 * amp; armRx = -s * 0.85 * amp;
        armLz = -0.4 - bounce * 0.5 * amp; armRz = 0.4 + bounce * 0.5 * amp;
        legLx = s * 0.3 * amp; legRx = -s * 0.3 * amp;
        a.head.rotation.z = -s * 0.14 * amp;
        break;
      case 1: // قفز + أذرع لأعلى بالتناوب
        body.position.y = bounce * 0.24 * amp;
        armLz = -2.5 + Math.max(0, s) * 0.9 * amp;
        armRz = 2.5 - Math.max(0, -s) * 0.9 * amp;
        legLz = -0.16 * amp; legRz = 0.16 * amp;
        legLx = -bounce * 0.35 * amp; legRx = -bounce * 0.35 * amp;
        a.head.rotation.x = -bounce * 0.16 * amp;
        break;
      case 2: // التواء الجسم + أذرع مفتوحة
        body.rotation.y = s * 0.55 * amp;
        armLz = -1.55 + c * 0.3 * amp; armRz = 1.55 + c * 0.3 * amp;
        armLx = c * 0.45 * amp; armRx = -c * 0.45 * amp;
        legLx = c * 0.42 * amp; legRx = -c * 0.42 * amp;
        a.head.rotation.y = -s * 0.4 * amp;
        break;
      case 3: // خطوات جانبية + تصفيق
        body.position.x = (Math.sin(ph * 0.5) > 0 ? 1 : -1) * 0.14 * amp * bounce;
        armLx = -1.35; armRx = -1.35;
        armLz = 0.15 + bounce * 0.55 * amp; armRz = -0.15 - bounce * 0.55 * amp;
        legLz = -0.3 * amp * Math.max(0, s); legRz = 0.3 * amp * Math.max(0, -s);
        body.rotation.z = c * 0.08 * amp;
        a.head.rotation.z = s * 0.1 * amp;
        break;
      default: // هز أكتاف + دوران دوري للمستويات العالية
        body.rotation.z = Math.sin(ph * 2) * 0.1 * amp;
        armLz = -0.9 - Math.sin(ph * 2) * 0.55 * amp;
        armRz = 0.9 + Math.sin(ph * 2 + Math.PI) * 0.55 * amp;
        armLx = -0.4 * amp; armRx = -0.4 * amp;
        legLx = s * 0.5 * amp; legRx = -s * 0.5 * amp;
        a.head.rotation.z = Math.sin(ph * 2) * 0.12 * amp;
        if (level >= 4 && beatFloat % 16 < dt * BPM / 60) e.spinVel = Math.max(e.spinVel, 9);
    }
    if (level === 5 && p.location === 'stage') { // STAR على المسرح: استعراض أكبر
      armLz = Math.min(armLz, -1.9); armRz = Math.max(armRz, 1.9);
      body.position.y = Math.max(body.position.y, bounce * 0.22);
      e.noteT -= dt;
      if (e.noteT <= 0) {
        e.noteT = 1.5;
        const pos = a.root.position;
        spawnNote(pos.x, pos.y + a.height * e.scaleCur + 0.2, pos.z);
      }
    }
  }
  if (pattern !== 0 && pattern !== 3) body.position.x *= 0.8;

  a.armL.rotation.z = armLz; a.armR.rotation.z = armRz;
  a.armL.rotation.x = armLx; a.armR.rotation.x = armRx;
  a.legL.rotation.x = legLx; a.legR.rotation.x = legRx;
  a.legL.rotation.z = legLz; a.legR.rotation.z = legRz;
  a.handMic.visible = level >= 6;

  // رمش العيون
  const blinkCycle = (t + e.blinkOff) % 3.4;
  const eyeScale = blinkCycle < 0.14 ? Math.max(0.08, Math.abs(blinkCycle - 0.07) / 0.07) : 1;
  a.eyes.forEach(eye => { eye.scale.y = eyeScale; });
  // طرف هوائي الروبوت ينبض
  const tip = a.head.userData.antennaTip;
  if (tip) tip.scale.setScalar(1 + beatPulse * 0.45);

  // حركة نحو الهدف + قفز + دوران
  const target = effectiveTarget(e);
  const pos = a.root.position;
  const k = 1 - Math.exp(-2.6 * dt);
  pos.x = lerp(pos.x, target.x, k);
  pos.z = lerp(pos.z, target.z, k);
  let baseY = lerp(pos.y - e.jumpY, target.y, 1 - Math.exp(-3.2 * dt));
  if (e.spawnT < 1) {
    e.spawnT = Math.min(1, e.spawnT + dt / 0.85);
    const drop = (1 - e.spawnT) * (1 - e.spawnT) * 5.5;
    baseY = target.y + drop;
    if (e.spawnT >= 1 && !e.landed) {
      e.landed = true;
      burst(pos.x, target.y + 0.4, pos.z, 34, CONFETTI, 2.6, 3.2, 1.1);
      e.jumpV = 2.6;
    }
  }
  if (e.jumpV !== 0 || e.jumpY > 0) {
    e.jumpY += e.jumpV * dt;
    e.jumpV -= 13 * dt;
    if (e.jumpY <= 0) { e.jumpY = 0; e.jumpV = 0; }
  }
  pos.y = baseY + e.jumpY;

  // الحجم حسب size والمستوى مع نبضة دخول
  const sizeScale = clamp(p.size ?? 1, 0.6, 2.1) * (1 + (level - 1) * 0.04);
  const spawnPop = e.spawnT < 1 ? 0.55 + 0.45 * e.spawnT : 1;
  e.scaleCur = lerp(e.scaleCur, sizeScale * spawnPop, 1 - Math.exp(-5 * dt));
  a.root.scale.setScalar(Math.max(0.01, e.scaleCur));

  // الاتجاه + دوران الاستعراض
  let faceDiff = (target.face || 0) - e.face;
  while (faceDiff > Math.PI) faceDiff -= Math.PI * 2;
  while (faceDiff < -Math.PI) faceDiff += Math.PI * 2;
  e.face += faceDiff * (1 - Math.exp(-3 * dt));
  if (Math.abs(e.spinVel) > 0.05) {
    e.spinAngle += e.spinVel * dt;
    e.spinVel *= Math.exp(-1.15 * dt);
  } else e.spinAngle = lerp(e.spinAngle, Math.round(e.spinAngle / (Math.PI * 2)) * Math.PI * 2, 1 - Math.exp(-6 * dt));
  a.root.rotation.y = e.face + e.spinAngle;

  // سبرايت الاسم فوق الرأس (تعويض مقياس الجذر)
  e.ns.sprite.position.y = a.height + 0.62;
  e.ns.sprite.scale.set(2.15 / e.scaleCur, 0.52 / e.scaleCur, 1);

  // خروج تدريجي
  if (e.exiting) {
    e.exitT += dt;
    const fade = clamp(1 - Math.max(0, e.exitT - 0.55) / 0.9, 0, 1);
    a.root.traverse(o => { if (o.material) o.material.opacity = fade; });
    if (e.exitT > 1.6) removeEntity(e);
  }
}

// ---------- HUD ----------
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const fmtNum = n => {
  n = Number(n) || 0;
  return n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n);
};

function toast(text, gold = false) {
  if (!text) return;
  const boxEl = $('toasts');
  while (boxEl.children.length >= 3) boxEl.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (gold ? ' gold' : '');
  el.textContent = text;
  boxEl.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3650);
}
let bannerTimer = null;
function banner(text) {
  if (!text) return;
  const el = $('banner');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), 3600);
}
let comboTimer = null;
function floatCombo(text) {
  const el = $('combo');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(comboTimer);
  comboTimer = setTimeout(() => el.classList.remove('show'), 1100);
}

// لوحة التعليمات + عتبات المستويات من state.config.thresholds
let lastThresholds = [0, 50, 200, 600, 1500, 4000];
let lastTopN = 5; // افتراضي قبل وصول الحالة، ثم من config.thresholds
function normalizeThresholds(th) {
  if (!Array.isArray(th) || !th.length) return lastThresholds;
  const nums = th.map(v => Number(v) || 0);
  if (nums.length >= 6) return nums.slice(0, 6);
  if (nums.length === 5) return [0, ...nums];
  return [...nums, ...lastThresholds.slice(nums.length)];
}
function renderInstructions() {
  $('inst-goal').textContent = T().goal;
  $('inst-earn').textContent = T().earn;
  $('inst-note').textContent = typeof T().note === 'function' ? T().note(lastTopN) : T().note;
  $('inst-levels').innerHTML = LEVEL_NAMES.map((name, i) =>
    `<div class="lvl-chip" style="--c:${LEVEL_COLORS[i]}">` +
    `<span class="ln">${name}</span><span class="lt">${fmtNum(lastThresholds[i])}</span></div>`).join('');
}

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('lang-toggle').textContent = lang === 'ar' ? 'EN' : 'عربي';
  $('top5-title').textContent = T().top5;
  renderInstructions();
  if (serverState) applyState(serverState, true);
}
$('lang-toggle').addEventListener('click', () => {
  lang = lang === 'ar' ? 'en' : 'ar';
  langLocked = true;
  localStorage.setItem('gift-disco-lang', lang);
  audio.ensure(); audio.play('click');
  applyLang();
});

// ---------- أفعال السيرفر ----------
function entityFor(action) {
  const uname = action.user || action.username || action.displayName;
  return uname ? entities.get(uname) : null;
}
function celebrateEntity(e, big = false) {
  if (!e) return;
  e.animKind = 'celebrate';
  e.animUntil = performance.now() + (big ? 3200 : 2000);
  if (e.jumpY === 0) e.jumpV = big ? 5.4 : 4.4;
  const pos = e.avatar.root.position;
  burst(pos.x, pos.y + 2.4, pos.z, big ? 130 : 70, CONFETTI, big ? 5 : 3.8, 5, 1.9);
}
function perform(action) {
  if (!action || !action.kind) return;
  const kind = action.kind;
  const e = entityFor(action);
  const name = action.displayName || action.user || action.username || '';
  audio.play(kind === 'gift' ? 'gift' : kind);
  const goldKinds = ['levelup', 'mic', 'stage', 'battle_end', 'celebrate'];
  if (action.label && !['camera', 'lighting', 'move', 'jump', 'battle_start', 'mic', 'stage'].includes(kind)) {
    toast(action.label, goldKinds.includes(kind));
  }
  switch (kind) {
    case 'welcome':
      if (e) { e.spawnT = Math.min(e.spawnT, 0.15); e.landed = false; spotlightOn(e, 2, 0x69f0ff); }
      if (!action.label && name) toast(T().welcome(name));
      break;
    case 'exit':
      if (e) startExit(e);
      break;
    case 'levelup':
      celebrateEntity(e, true);
      if (e) spotlightOn(e, 3, 0xffd54f);
      if (!action.label && name) toast(T().levelup(name, action.levelName || LEVEL_NAMES[clamp((action.level || e?.level || 2) - 1, 0, 5)]), true);
      break;
    case 'stage':
      banner(action.label || (name ? T().stage(name) : '🌟'));
      celebrateEntity(e, true);
      if (e) spotlightOn(e, 3.5, 0xffb300);
      break;
    case 'mic':
      banner(action.label || (name ? T().mic(name) : '🎤 SUPERSTAR!'));
      celebrateEntity(e, true);
      if (e) { spotlightOn(e, 4.5, 0xffe082); e.spinVel = 10; }
      burst(0, STAGE_Y + 3.6, STAGE_Z, 160, [...CONFETTI, 0xffe082], 6, 5.5, 2.2);
      break;
    case 'dance': case 'command':
      if (e) { e.animKind = 'dance'; e.animUntil = performance.now() + 3200; e.spinVel = Math.max(e.spinVel, 7); }
      break;
    case 'celebrate':
      celebrateEntity(e, true);
      if (e) spotlightOn(e, 3, 0xff2e93);
      break;
    case 'combo': {
      const n = action.combo ?? action.count ?? e?.player?.combo;
      if (n) floatCombo(T().combo(n));
      celebrateEntity(e, false);
      if (e) spotlightOn(e, 2.2, 0xff7b39);
      break;
    }
    case 'spotlight':
      if (e) { spotlightOn(e, 3.5, 0x69f0ff); e.animKind = 'dance'; e.animUntil = performance.now() + 3000; }
      break;
    case 'battle_start': {
      const nameA = displayNameOf(entities.get(action.a)?.player) || action.a;
      const nameB = displayNameOf(entities.get(action.b)?.player) || action.b;
      banner(action.label || (nameA && nameB ? `⚔️ ${nameA} ضد ${nameB} ⚔️` : T().battleStart));
      burst(-2.15, STAGE_Y + 2.6, STAGE_Z, 90, [0xff5252, 0xffd54f, 0xffffff], 4.4, 5, 1.9);
      burst(2.15, STAGE_Y + 2.6, STAGE_Z, 90, [0x40c4ff, 0x69f0ff, 0xffffff], 4.4, 5, 1.9);
      break;
    }
    case 'battle_end': {
      const winnerName = displayNameOf(action.winner) || action.winner || name;
      banner(action.label || (winnerName ? T().battleWin(winnerName) : '🏆'));
      const w = entities.get(usernameOf(action.winner) || action.winner || action.user);
      celebrateEntity(w || e, true);
      if (w || e) spotlightOn(w || e, 4, 0xffe082);
      burst(0, STAGE_Y + 4.2, STAGE_Z, 220, CONFETTI, 7, 6, 2.4);
      break;
    }
    case 'vote_start':
      if (!action.label) toast(T().voteStart);
      break;
    case 'vote_end':
      burst(0, 4.5, 0, 90, CONFETTI, 5, 4.5, 1.7);
      break;
    case 'jump':
      if (e && e.jumpY === 0) e.jumpV = 5.6;
      break;
    case 'move':
      if (e) { if (e.jumpY === 0) e.jumpV = 3.6; e.spinVel = Math.max(e.spinVel, 6); }
      break;
    case 'lighting':
      burst(0, 7.5, -3, 60, CONFETTI, 6, 2.5, 1.4);
      if (action.label) toast(action.label);
      break;
    case 'gift':
      if (e) {
        const pos = e.avatar.root.position;
        burst(pos.x, pos.y + 2.3, pos.z, 55, [0xffe082, 0xffd54f, 0xff2e93, 0xffffff], 3.4, 4.6, 1.5);
        e.animKind = 'dance'; e.animUntil = performance.now() + 2400;
      }
      break;
    case 'toast': case 'camera': default:
      if (action.label && kind === 'camera') toast(action.label);
      break;
  }
}

// ---------- تطبيق حالة السيرفر على HUD والمشهد ----------
let lastTop5Sig = '', lastGiftsSig = '', lastVoteSig = '', lastStarKey = '', lastGiftHeadSig = '';
let lightingMode = 'party', lightingColor = null;
function applyState(state, forceHud = false) {
  if (!state) return;
  serverState = state;
  const cfg = state.config || {};
  audio.applyConfig(cfg);
  if (!langLocked && (cfg.lang === 'ar' || cfg.lang === 'en') && cfg.lang !== lang) {
    lang = cfg.lang;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $('lang-toggle').textContent = lang === 'ar' ? 'EN' : 'عربي';
    $('top5-title').textContent = T().top5;
    renderInstructions();
  }
  if (cfg.topN && cfg.topN !== lastTopN) { lastTopN = cfg.topN; renderInstructions(); }
  const th = normalizeThresholds(cfg.thresholds);
  if (th.join(',') !== lastThresholds.join(',') || forceHud) {
    lastThresholds = th;
    renderInstructions();
  }
  if (state.lighting) {
    lightingMode = state.lighting.mode || 'party';
    const named = { purple: '#d500f9', gold: '#ffb300', blue: '#2979ff', pink: '#ff2e93', red: '#ff1744', green: '#00e676' };
    lightingColor = named[state.lighting.color] || state.lighting.color || null;
  }

  syncPlayers(state.players || []);

  // جولة / وقت / مرحلة
  $('round').textContent = `${T().round} ${Math.max(1, state.round || 1)}`;
  const tLeft = Math.max(0, Math.round(state.timeLeft || 0));
  $('timer').textContent = `${Math.floor(tLeft / 60)}:${String(tLeft % 60).padStart(2, '0')}`;
  $('phase').textContent = state.paused ? T().paused
    : (T().phases[state.phase] || (state.running ? T().phases.play : T().waiting));

  // «أعلى داعم» مكرر مع لوحة الأفضل — مخفي لتوفير مساحة للصالة
  $('topsupporter').classList.remove('show');
  // حالة فارغة: لا أسماء وهمية، دعوة لأول نجم
  const isEmpty = !(state.players || []).length;
  const emptyEl = $('empty-state');
  if (emptyEl) {
    emptyEl.classList.toggle('show', isEmpty);
    $('empty-title').textContent = T().emptyTitle;
    $('empty-sub').textContent = T().emptySub;
  }

  // أفضل 5
  const top5 = [...(state.players || [])]
    .sort((a, b) => (a.rank || 99) - (b.rank || 99)).slice(0, lastTopN);
  const top5Sig = top5.map(p => `${p.rank}:${displayNameOf(p)}:${p.score}:${p.level}`).join('|') + lang;
  if (top5Sig !== lastTop5Sig || forceHud) {
    lastTop5Sig = top5Sig;
    $('top5').classList.add('show');
    $('top5-list').innerHTML = top5.length ? top5.map(p =>
      `<li><span class="nm">${['🥇', '🥈', '🥉'][p.rank - 1] || `#${p.rank}`} ${p.demo ? '🧪 ' : ''}${esc(displayNameOf(p))}</span>` +
      `<span class="sc">${fmtNum(p.score || 0)}</span></li>`).join('')
      : `<li class="waiting">${esc(T().waiting)}</li>`;
  }

  // آخر الهدايا
  const gifts = (state.recentGifts || []).slice(0, 2);
  const giftsSig = gifts.map(g => `${g.user}:${g.giftName}:${g.count}:${g.points}`).join('|');
  if (giftsSig !== lastGiftsSig || forceHud) {
    lastGiftsSig = giftsSig;
    $('gifts').innerHTML = gifts.map(g =>
      `<span class="gift-chip">🎁 <b>${esc(g.user || '')}</b> ${esc(g.giftName || '')}` +
      `${g.count > 1 ? ` ×${g.count}` : ''}${g.points ? ` (+${fmtNum(g.points)})` : ''}</span>`).join('');
    // هدية جديدة: احتفال صغير عند صاحبها
    const head = gifts[0];
    const headSig = head ? `${head.user}:${head.giftName}:${head.count}:${head.points}` : '';
    if (head && headSig !== lastGiftHeadSig && lastGiftHeadSig !== '' && !forceHud) {
      const e = entities.get(head.user);
      if (e) {
        const pos = e.avatar.root.position;
        burst(pos.x, pos.y + 2.3, pos.z, 42, [0xffe082, 0xffd54f, 0xff2e93], 3, 4.2, 1.4);
        e.animKind = 'dance'; e.animUntil = performance.now() + 2200;
        audio.play('gift');
      }
    }
    lastGiftHeadSig = headSig;
  }

  // تصويت
  const vote = state.vote || {};
  const voteEl = $('vote');
  if (vote.active) {
    voteEl.classList.add('show');
    $('vote-q').textContent = vote.question ? `🗳️ ${vote.question}` : T().vote;
    $('vote-timer').textContent = vote.secondsLeft != null ? `(${vote.secondsLeft})` : '';
    const opts = vote.options || [];
    const voteSig = opts.map(o => `${o.id}:${o.label}:${o.votes}`).join('|');
    if (voteSig !== lastVoteSig || forceHud) {
      lastVoteSig = voteSig;
      const total = Math.max(1, opts.reduce((s, o) => s + (o.votes || 0), 0));
      $('vote-opts').innerHTML = opts.map((o, i) =>
        `<div class="vopt"><div class="fill" style="width:${((o.votes || 0) / total) * 100}%"></div>` +
        `<span>${i + 1} — ${esc(o.label)}</span><span>${o.votes || 0}</span></div>`).join('');
    }
  } else voteEl.classList.remove('show');

  // معركة
  const battle = state.battle || {};
  const bb = $('battlebar');
  if (battle.active) {
    bb.classList.add('show');
    const fmtSide = (s, name, votes) => {
      const n = name || displayNameOf(s);
      const sc = votes ?? ((s && typeof s === 'object') ? (s.score ?? s.points) : null);
      return n + (sc != null ? ` (${fmtNum(sc)})` : '');
    };
    $('battle-a').textContent = `🔴 ${fmtSide(battle.a, battle.aName, battle.votes?.a)}`;
    $('battle-b').textContent = `${fmtSide(battle.b, battle.bName, battle.votes?.b)} 🔵`;
    $('battle-timer').textContent = battle.secondsLeft != null ? `⏱️ ${battle.secondsLeft}` : '';
  } else bb.classList.remove('show');

  // النجم على الشاشة العملاقة
  const star = starDisplay(state);
  const starKey = star ? `${star.name}:${star.level}` : '';
  if (starKey !== lastStarKey) {
    lastStarKey = starKey;
    drawScreen(star?.name || null, star?.level || 0, beatFloat);
  }
  // مايك الحامل يختفي عندما يمسكه الـ SUPERSTAR
  const superstarOnStage = (state.players || []).some(p => (p.level || 0) >= 6 && p.location === 'stage');
  micHeadGroup.visible = !superstarOnStage;

  // حالة TikTok — صادقة دائمًا
  const status = state.tiktok?.status || 'demo';
  const dot = $('conndot'), txt = $('conntext');
  dot.className = status === 'connected' ? 'connected'
    : status === 'connecting' ? 'connecting'
    : status === 'error' ? 'error' : '';
  txt.textContent = status === 'connected' ? T().connected
    : status === 'connecting' ? T().connecting
    : status === 'error' ? T().disconnected
    : T().demo;
}

// ---------- الكاميرات ----------
const CAMS = {
  club:       { pos: new THREE.Vector3(0, 7.2, 18.5),  look: new THREE.Vector3(0, 1.9, -1.2) },
  dancefloor: { pos: new THREE.Vector3(0, 4.9, 14),    look: new THREE.Vector3(0, 1.5, -0.5) },
  star:       { pos: new THREE.Vector3(3.6, 4.4, 3.2), look: new THREE.Vector3(0, 2.6, STAGE_Z) },
  dj:         { pos: new THREE.Vector3(-0.4, 3.8, -0.6), look: new THREE.Vector3(-3.55, STAGE_Y + 1.7, STAGE_Z - 0.8) },
  crowd:      { pos: new THREE.Vector3(0, 5.4, 15.5),  look: new THREE.Vector3(0, 1.6, 0.5) },
};
let camMode = 'club';
function updateCamera(t, dt) {
  const mode = serverState?.camera?.mode;
  if (mode && CAMS[mode]) camMode = mode;
  const cam = CAMS[camMode];
  camGoalPos.copy(cam.pos);
  camGoalTarget.copy(cam.look);
  if (camMode === 'club') { // نبض وتمايل خفيف مع الإيقاع
    camGoalPos.y += beatPulse * 0.14;
    camGoalPos.x += Math.sin(t * 0.45) * 0.4;
  } else if (camMode === 'dancefloor') {
    camGoalPos.x += Math.sin(t * 0.6) * 0.7;
    camGoalPos.y += beatPulse * 0.08;
  } else if (camMode === 'star') {
    camGoalPos.x += Math.sin(t * 0.5) * 0.55;
  }
  const k = 1 - Math.exp(-2.1 * dt);
  camera.position.lerp(camGoalPos, k);
  camTarget.lerp(camGoalTarget, k);
  camera.lookAt(camTarget);
}

// ---------- حلقة الرسم ----------
const clock = new THREE.Clock();
let elapsed = 0, frames = 0, fpsTimer = 0, tileFrame = 0, screenTimer = 0;
const tileColorTmp = new THREE.Color();
const discoColorTmp = new THREE.Color();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  const t = elapsed;
  beatFloat = t * BPM / 60;
  const beatFrac = beatFloat % 1;
  beatPulse = Math.exp(-beatFrac * 4.2);
  const chill = lightingMode === 'chill' || lightingMode === 'calm';
  const strobe = lightingMode === 'strobe';
  const motionMul = chill ? 0.35 : 1;

  // FPS (عرض خارج OBS + إرسال للسيرفر)
  frames++; fpsTimer += dt;
  if (fpsTimer >= 1) {
    const fps = Math.round(frames / fpsTimer);
    if (!OBS) $('fps').textContent = `${fps} FPS${LITE ? ' · lite' : ''}`;
    if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'fps', fps }));
    frames = 0; fpsTimer = 0;
  }

  // بلاطات الرقص تنبض مع الإيقاع وتتبدل ألوانها كل نبضة
  tileFrame++;
  if (!LITE || tileFrame % 2 === 0) {
    const beatIdx = Math.floor(beatFloat);
    for (let i = 0; i < tilePos.length; i++) {
      const tp = tilePos[i];
      const wave = 0.5 + 0.5 * Math.sin(beatFloat * Math.PI - (tp.ix + tp.iz) * 0.55);
      const bright = (0.32 + 0.68 * wave) * (strobe ? (beatFrac < 0.18 ? 1.25 : 0.55) : 1);
      tileColorTmp.copy(TILE_PALETTE[(tp.ix + tp.iz + beatIdx) % TILE_PALETTE.length])
        .multiplyScalar(chill ? bright * 0.55 : bright);
      tileMesh.setColorAt(i, tileColorTmp);
    }
    if (tileMesh.instanceColor) tileMesh.instanceColor.needsUpdate = true;
  }

  // كرة الديسكو + إضاءتها الملونة
  discoBallGroup.userData.ball.rotation.y += dt * 0.55 * motionMul;
  discoBallGroup.position.y = 8.6 + Math.sin(t * 0.8) * 0.12;
  discoColorTmp.setHSL((t * 0.06) % 1, 0.85, 0.65);
  discoLight.color.copy(discoColorTmp);
  discoLight.intensity = (chill ? 38 : 62) + beatPulse * 46;
  pinkLight.intensity = 70 + beatPulse * 55;
  cyanLight.intensity = 70 + (1 - beatPulse) * 55;
  stageLight.intensity = strobe ? 180 + beatPulse * 260 : 240 + beatPulse * 70;
  if (lightingColor) {
    try {
      pinkLight.color.set(lightingColor);
      stageLight.color.set(lightingColor);
    } catch { /* لون غير صالح من السيرفر */ }
  }

  // moving heads + كشافات حقيقية
  for (const h of movingHeads) {
    h.pivot.rotation.x = -0.62 + Math.sin(t * h.speed * motionMul + h.phase) * 0.34;
    h.pivot.rotation.z = Math.sin(t * h.speed * 0.8 * motionMul + h.phase * 1.7) * 0.62;
    h.beam.material.opacity = (LITE ? 0.09 : 0.12) + beatPulse * 0.07;
  }
  realSpots.forEach((s, i) => {
    s.target.position.set(Math.sin(t * 0.7 * motionMul + i * 2.4) * 4.2, 0.4,
      1.5 + Math.cos(t * 0.55 * motionMul + i * 1.8) * 3.4);
  });

  // ليزر
  for (const l of lasers) {
    const front = l.pivot.position.z > 0;
    l.pivot.rotation.x = (front ? -0.85 : 0.85) + Math.sin(t * 1.15 * motionMul + l.phase) * 0.3;
    l.pivot.rotation.z = l.dir * 0.45 + Math.cos(t * 0.9 * motionMul + l.phase) * 0.38;
  }

  // نيون وأعمدة تنبض
  neonStrips.forEach((s, i) => { s.material.emissiveIntensity = 1.25 + Math.sin(t * 2.4 + i * 1.3) * 0.45 + beatPulse * 0.4; });
  pillars.forEach((p, i) => { p.material.emissiveIntensity = 1.0 + beatPulse * 0.8 * ((i % 2) ? 1 : 0.4); });
  stageTrim.material.emissiveIntensity = 1.4 + beatPulse * 0.9;
  micRing.material.emissiveIntensity = 1.1 + beatPulse * 1.1;

  // سماعات تنبض مع الباس
  const coneScale = 1 + beatPulse * 0.13;
  speakerCones.forEach(c => c.scale.set(coneScale, coneScale, 1));

  // DJ يرقص ويخدش الأسطوانات
  const djBob = Math.abs(Math.sin(beatFloat * Math.PI));
  dj.position.y = djBob * 0.09;
  dj.rotation.y = Math.sin(t * 0.9) * 0.22;
  djParts.armR.rotation.x = -0.95 + Math.sin(t * 7.5) * 0.28; // scratch
  djParts.armR.rotation.z = 0.45;
  djParts.armL.rotation.z = (beatFloat % 8) < 1 ? -2.6 : -0.55 - djBob * 0.4;
  djParts.armL.rotation.x = -0.3;
  djParts.head.rotation.z = Math.sin(beatFloat * Math.PI) * 0.14;
  for (const key of Object.keys(djGroup.userData)) {
    if (key.startsWith('platter')) djGroup.userData[key].rotation.y += dt * 3.4;
  }

  // دخان ينجرف
  for (const s of smokes) {
    s.sp.position.x += s.vx * dt;
    s.sp.position.y += Math.sin(t * 0.5 + s.phase) * dt * 0.12;
    if (s.sp.position.x > 7) s.sp.position.x = -7;
    if (s.sp.position.x < -7) s.sp.position.x = 7;
  }

  // شاشة عملاقة: إيكولايزر متحرك (إعادة رسم محدودة المعدل)
  screenTimer += dt;
  if (screenTimer > (LITE ? 0.32 : 0.17)) {
    screenTimer = 0;
    const star = starDisplay(serverState);
    drawScreen(star?.name || null, star?.level || 0, beatFloat);
  }

  // الشخصيات
  for (const e of [...entities.values()]) animateEntity(e, t, dt);

  // أشعة spotlight تتبع أصحابها
  const now = performance.now();
  for (const s of spotBeams) {
    if (!s.entity || now > s.until) { s.beam.visible = false; continue; }
    const pos = s.entity.avatar.root.position;
    s.beam.visible = true;
    s.beam.position.set(pos.x * 0.55, 9.3, pos.z - 1.6);
    s.beam.lookAt(pos.x, pos.y + 0.6, pos.z);
    s.beam.rotateX(-Math.PI / 2);
    s.beam.scale.set(0.85, 0.8, 0.85);
    s.beam.material.opacity = 0.2 * clamp((s.until - now) / 700, 0, 1);
  }

  updateParticles(dt, t);
  updateNotes(dt, t);
  updateCamera(t, dt);
  renderer.render(scene, camera);
}

// ---------- ترجمة المذيع ----------
let hostSubtitleTimer = null;
function showHostSubtitle(text) {
  const el = document.getElementById('host-subtitle');
  if (!el) return;
  if (!text) { el.classList.remove('show'); return; }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(hostSubtitleTimer);
  hostSubtitleTimer = setTimeout(() => el.classList.remove('show'), Math.max(4000, text.length * 110));
}

// ---------- WebSocket ----------
let ws;
function connectWS() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onmessage = ev => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'state') applyState(msg.state);
      if (msg.type === 'action') perform(msg.action);
      if (msg.type === 'host' || msg.type === 'host-state') showHostSubtitle(msg.current?.text || '');
    } catch { /* تجاهل الرسائل التالفة */ }
  };
  ws.onclose = () => setTimeout(connectWS, 2000);
  ws.onerror = () => ws.close();
}
applyLang();
connectWS();
fetch('/api/state').then(r => r.json()).then(s => applyState(s?.state || s)).catch(() => {});
animate();
