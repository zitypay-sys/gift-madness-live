// GIFT MADNESS LIVE — مشهد Three.js: فلفل 🌶️ ضد أبو كرش 👹
// كل المجسمات إجرائية (بدون ملفات خارجية) حتى يعمل المشروع فورًا بعد npm install.
import * as THREE from 'three';
import { GameAudio } from './audio.js';

const params = new URLSearchParams(location.search);
if (params.get('obs') === '1') document.body.classList.add('obs');
// وضع خفيف للبث من أجهزة بلا GPU (رندر برمجي): بلا ظلال/تنعيم وبكسلات أقل لرفع FPS
const LITE = params.get('lite') === '1';

const audio = new GameAudio();
addEventListener('pointerdown', () => audio.ensure(), { once: false });
addEventListener('keydown', () => audio.ensure());

// ---------- renderer / scene ----------
const container = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ antialias: !LITE, powerPreference: 'high-performance' });
renderer.setPixelRatio(LITE ? 0.75 : Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = !LITE;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);
scene.fog = new THREE.Fog(0x87ceeb, 30, 90);

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 200);
const CAM_HOME = new THREE.Vector3(0, 5.6, 20);
camera.position.copy(CAM_HOME);
camera.lookAt(0, 3.0, 0);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------- إضاءة ----------
const hemi = new THREE.HemisphereLight(0xffffff, 0x8a5a2b, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2cc, 2.4);
sun.position.set(8, 16, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
sun.shadow.camera.top = 16; sun.shadow.camera.bottom = -6;
scene.add(sun);
const fill = new THREE.PointLight(0xff9ecb, 60, 40);
fill.position.set(-8, 7, 8);
scene.add(fill);
const rim = new THREE.PointLight(0x66ccff, 50, 40);
rim.position.set(9, 6, -6);
scene.add(rim);

// ---------- خامات مشتركة ----------
const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, ...opts });
const MATS = {
  white: mat(0xffffff), black: mat(0x222222, { roughness: 0.35 }),
  green: mat(0x2e9e44), darkGreen: mat(0x1e7031),
  gold: mat(0xffc400, { metalness: 0.75, roughness: 0.25, emissive: 0x664d00 }),
  pink: mat(0xff8fab), skin: mat(0xffd9b3),
  wood: mat(0x8d5a2b), steel: mat(0xb0bec5, { metalness: 0.7, roughness: 0.3 }),
  yellow: mat(0xffd93d), purple: mat(0x7b4bb7), teal: mat(0x1fa8a0),
};
const shadowed = m => { m.castShadow = true; m.receiveShadow = true; return m; };
function ball(r, material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const m = shadowed(new THREE.Mesh(new THREE.SphereGeometry(r, 28, 22), material));
  m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  return m;
}
function box(w, h, d, material, x = 0, y = 0, z = 0) {
  const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material));
  m.position.set(x, y, z);
  return m;
}
function cyl(rt, rb, h, material, x = 0, y = 0, z = 0, seg = 24) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), material));
  m.position.set(x, y, z);
  return m;
}

// ---------- السماء والديكور ----------
const skyGroup = new THREE.Group(); scene.add(skyGroup);
const sunBall = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 18),
  new THREE.MeshBasicMaterial({ color: 0xffdf5e }));
sunBall.position.set(-11, 13.5, -26); skyGroup.add(sunBall);
const sunGlow = new THREE.Mesh(new THREE.SphereGeometry(3.4, 24, 18),
  new THREE.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.35 }));
sunGlow.position.copy(sunBall.position); skyGroup.add(sunGlow);

// قوس قزح
[0xff5252, 0xff9800, 0xffeb3b, 0x69f0ae, 0x40c4ff, 0xb388ff].forEach((c, i) => {
  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(15.5 - i * 0.55, 0.27, 10, 60, Math.PI),
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.75 }));
  arc.position.set(0, 1.5, -24);
  skyGroup.add(arc);
});

// غيوم
const clouds = [];
function makeCloud(x, y, z, s) {
  const g = new THREE.Group();
  const cm = mat(0xffffff, { roughness: 1 });
  [[0, 0, 0, 1.15], [1.1, -0.15, 0, 0.85], [-1.1, -0.2, 0, 0.8], [0.4, 0.45, 0, 0.8]]
    .forEach(([cx, cy, cz, r]) => { const b = ball(r, cm, cx, cy, cz); b.castShadow = false; g.add(b); });
  g.position.set(x, y, z); g.scale.setScalar(s);
  skyGroup.add(g); clouds.push(g);
  return g;
}
makeCloud(-9, 11.5, -18, 1.3); makeCloud(8.5, 12.8, -20, 1.6);
makeCloud(-4, 14, -24, 1.1); makeCloud(12, 9.5, -14, 0.9); makeCloud(-13, 8.5, -13, 0.85);

// نجوم (تظهر في الثيم الليلي)
const starGeo = new THREE.BufferGeometry();
{
  const pts = [];
  for (let i = 0; i < 500; i++) pts.push((Math.random() - 0.5) * 90, 6 + Math.random() * 30, -20 - Math.random() * 25);
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
}
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0 }));
scene.add(stars);

// جبال خلفية
[[-15, -22, 7, 0x8e6cc8], [14, -24, 9, 0x6a8fd0], [0, -36, 8.5, 0xb39ddb], [-24, -18, 6, 0x7fb069], [24, -17, 6, 0x7fb069]]
  .forEach(([x, z, h, c]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(h * 0.85, h, 7), mat(c, { flatShading: true }));
    m.position.set(x, h / 2 - 0.5, z); scene.add(m);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(h * 0.3, h * 0.36, 7), mat(0xffffff, { flatShading: true }));
    cap.position.set(x, h - h * 0.18 - 0.5, z); scene.add(cap);
  });

// ---------- الساحة ----------
const THEMES = {
  candy:  { sky: 0x8fd8ff, fog: 0xaee6ff, tiles: [0xff8fab, 0xffd93d, 0x6ee7c8, 0x8ecbff, 0xc39bff], hemi: 1.05, sun: 2.4, stars: 0, ground: 0x58c472 },
  night:  { sky: 0x141b3d, fog: 0x1d2650, tiles: [0x3d348b, 0x5a4fcf, 0x2a9d8f, 0x8338ec, 0x3a86ff], hemi: 0.55, sun: 1.1, stars: 1, ground: 0x1f3a4d },
  desert: { sky: 0xffc98a, fog: 0xffd9a8, tiles: [0xe8a34c, 0xf2c063, 0xd97b3f, 0xf7dc9a, 0xc96f4a], hemi: 1.0, sun: 2.6, stars: 0, ground: 0xe0aa5e },
};
let currentTheme = 'candy';

const groundBase = cyl(13.5, 15, 1.2, mat(0x58c472), 0, -1.25, -2, 40);
groundBase.receiveShadow = true;
scene.add(groundBase);

const tiles = [];
const tileGeo = new THREE.BoxGeometry(1.72, 0.5, 1.72);
for (let ix = -4; ix <= 4; ix++) {
  for (let iz = -3; iz <= 3; iz++) {
    const t = new THREE.Mesh(tileGeo, mat(0xffffff));
    t.position.set(ix * 1.82, -0.45, iz * 1.82 - 0.6);
    t.receiveShadow = true; t.castShadow = false;
    t.userData.phase = (ix + iz) * 0.55;
    scene.add(t); tiles.push(t);
  }
}
// حافة الساحة الذهبية
const rimRing = new THREE.Mesh(new THREE.TorusGeometry(8.6, 0.22, 12, 64), MATS.gold);
rimRing.rotation.x = Math.PI / 2; rimRing.position.set(0, -0.15, -0.6);
scene.add(rimRing);

// منصات قفز جانبية + منصات نطّاطة
const platforms = [];
function makePlatform(x, y, z, color, w = 2.6) {
  const g = new THREE.Group();
  const top = cyl(w / 2, w / 2 * 0.82, 0.42, mat(color), 0, 0, 0, 28);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(w / 2, 0.09, 10, 40), MATS.white);
  trim.rotation.x = Math.PI / 2; trim.position.y = 0.2;
  g.add(top, trim);
  g.position.set(x, y, z);
  scene.add(g);
  platforms.push({ x, topY: y + 0.21, r: w / 2, group: g, baseY: y });
  return g;
}
makePlatform(-5.6, 1.7, -1.2, 0xff6b9d, 2.9);
makePlatform(5.6, 1.7, -1.2, 0x4cc9f0, 2.9);
makePlatform(-3.4, 3.6, -3.4, 0xffd93d, 2.4);
makePlatform(3.4, 3.6, -3.4, 0x95d96b, 2.4);
makePlatform(0, 5.2, -5.2, 0xc39bff, 2.6);
// نطّاطات
[[-2.8, 0x00e5ff], [2.8, 0xff4081]].forEach(([x, c]) => {
  const pad = cyl(0.85, 1.0, 0.35, mat(c, { emissive: c, emissiveIntensity: 0.35 }), x, 0.0, 1.6, 24);
  scene.add(pad);
  platforms.push({ x, topY: 0.18, r: 0.9, bounce: true, group: pad, baseY: 0 });
});

// أشجار حلوى وبالونات
function candyTree(x, z, color, s = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.16, 0.24, 1.6, MATS.wood, 0, 0.8, 0));
  g.add(ball(0.95, mat(color), 0, 2.15, 0));
  g.add(ball(0.62, mat(color), 0.55, 1.75, 0.2));
  g.add(ball(0.55, mat(0xffffff), -0.5, 1.85, -0.15));
  [[0.4, 2.5, 0.6], [-0.6, 2.3, 0.45], [0.1, 1.9, 0.8]].forEach(([fx, fy, fz]) =>
    g.add(ball(0.13, MATS.pink, fx, fy, fz)));
  g.position.set(x, -0.2, z); g.scale.setScalar(s);
  scene.add(g);
}
candyTree(-8.2, -3.5, 0xff6b9d, 1.25); candyTree(8.2, -3.5, 0x4cc9f0, 1.25);
candyTree(-7.4, 2.2, 0x95d96b, 0.95); candyTree(7.4, 2.2, 0xffd93d, 0.95);
candyTree(-10.5, -7, 0xc39bff, 1.5); candyTree(10.5, -7, 0xff8fab, 1.5);

const balloons = [];
[[-6.8, 6.4, -4, 0xff5252], [6.8, 7.0, -4.5, 0x40c4ff], [-8.6, 5.2, 0.5, 0xffd93d], [8.6, 5.6, 0.5, 0x69f0ae]]
  .forEach(([x, y, z, c]) => {
    const g = new THREE.Group();
    g.add(ball(0.62, mat(c, { roughness: 0.25 }), 0, 0, 0, 1, 1.18, 1));
    const knot = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 10), mat(c));
    knot.position.y = -0.8; knot.rotation.x = Math.PI; g.add(knot);
    const string = cyl(0.015, 0.015, 1.7, MATS.white, 0, -1.7, 0, 6);
    string.castShadow = false; g.add(string);
    g.position.set(x, y, z);
    scene.add(g); balloons.push({ g, baseY: y, phase: Math.random() * 6 });
  });

// أعلام مثلثة على الجانبين
function bunting(x0, x1, y, z) {
  const colors = [0xff5252, 0xffd93d, 0x69f0ae, 0x40c4ff, 0xff8fab];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1);
    const x = x0 + (x1 - x0) * t;
    const sag = Math.sin(t * Math.PI) * -0.85;
    const shape = new THREE.Shape([new THREE.Vector2(-0.34, 0), new THREE.Vector2(0.34, 0), new THREE.Vector2(0, -0.72)]);
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide }));
    flag.position.set(x, y + sag, z);
    scene.add(flag);
  }
}
bunting(-8.6, 8.6, 9.6, -6.5);

// بوابة سرية
const portal = new THREE.Group();
const portalRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.16, 14, 48),
  mat(0xb388ff, { emissive: 0x7c4dff, emissiveIntensity: 0.9 }));
const portalCore = new THREE.Mesh(new THREE.CircleGeometry(1.12, 40),
  new THREE.MeshBasicMaterial({ color: 0x9d7bff, transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
portal.add(portalRing, portalCore);
portal.position.set(-6.9, 2.5, -5.6);
scene.add(portal);
const portal2 = portal.clone();
portal2.position.set(6.9, 2.5, -5.6);
scene.add(portal2);

// قشر موز على الأرض
function bananaPeel(x, z, rot) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const peel = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.0, 8), MATS.yellow);
    const a = (i / 4) * Math.PI * 2;
    peel.position.set(Math.cos(a) * 0.28, 0.16, Math.sin(a) * 0.28);
    peel.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
    peel.castShadow = true;
    g.add(peel);
  }
  g.add(ball(0.17, mat(0xfff3b0), 0, 0.12, 0));
  g.position.set(x, -0.18, z); g.rotation.y = rot;
  scene.add(g);
  return g;
}
bananaPeel(-1.9, 2.3, 0.6); bananaPeel(2.1, 2.5, 2.2); bananaPeel(0.2, -3.2, 4.0);

// المطرقة الضخمة
const hammerPivot = new THREE.Group();
hammerPivot.position.set(5.7, 0, -1.7);
const hammerArm = new THREE.Group();
const hammerPole = cyl(0.17, 0.2, 5.6, MATS.wood, 0, 2.8, 0);
const hammerHead = box(2.5, 1.5, 1.5, mat(0xff7043), 0, 5.9, 0);
const hammerBand1 = box(2.56, 0.34, 1.56, MATS.gold, 0, 6.45, 0);
const hammerBand2 = box(2.56, 0.34, 1.56, MATS.gold, 0, 5.35, 0);
hammerArm.add(hammerPole, hammerHead, hammerBand1, hammerBand2);
hammerPivot.add(hammerArm);
hammerPivot.add(cyl(0.85, 1.05, 0.7, MATS.steel, 0, 0.15, 0));
scene.add(hammerPivot);

// دلو الماء المعلق
const bucket = new THREE.Group();
const bucketBody = cyl(0.78, 0.58, 1.05, mat(0x42a5f5, { metalness: 0.35, roughness: 0.35 }), 0, 0, 0, 26);
const bucketWater = cyl(0.7, 0.7, 0.1, mat(0x81d4fa, { emissive: 0x29b6f6, emissiveIntensity: 0.5 }), 0, 0.5, 0, 26);
const bucketHandle = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 8, 28, Math.PI), MATS.steel);
bucketHandle.position.y = 0.52;
const bucketRope = cyl(0.03, 0.03, 6, MATS.wood, 0, 4.2, 0, 6);
bucket.add(bucketBody, bucketWater, bucketHandle, bucketRope);
bucket.position.set(-4.3, 8.6, -0.6); bucket.scale.setScalar(0.92);
scene.add(bucket);

// صندوق مفاجأة
const giftBox = new THREE.Group();
const giftBase = box(1.25, 1.05, 1.25, mat(0xd81b60), 0, 0.52, 0);
const giftLid = box(1.4, 0.34, 1.4, mat(0xff4081), 0, 1.2, 0);
const giftRibbonV = box(0.3, 1.42, 1.44, MATS.gold, 0, 0.72, 0);
const giftRibbonH = box(1.44, 1.42, 0.3, MATS.gold, 0, 0.72, 0);
const giftBow = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 10, 24), MATS.gold);
giftBow.position.y = 1.55; giftBow.rotation.x = Math.PI / 2.4;
giftBox.add(giftBase, giftLid, giftRibbonV, giftRibbonH, giftBow);
giftBox.position.set(0, -6, 1.4);
giftBox.visible = false;
scene.add(giftBox);

// ---------- فلفل 🌶️ ----------
const pepper = new THREE.Group();
const pepperBodyMat = mat(0xe53935, { roughness: 0.32 });
let pepperBody, armL, armR, legL, legR, eyeL, eyeR, mouth, crown, browL, browR;
{
  // جسم فلفل منحني بطريقة Lathe
  const pts = [];
  const profile = [[0.02, 0], [0.34, 0.12], [0.62, 0.5], [0.82, 1.05], [0.88, 1.6], [0.8, 2.15], [0.62, 2.55], [0.38, 2.78], [0.1, 2.88]];
  profile.forEach(([x, y]) => pts.push(new THREE.Vector2(x, y)));
  pepperBody = shadowed(new THREE.Mesh(new THREE.LatheGeometry(pts, 36), pepperBodyMat));
  pepperBody.position.y = 0.55;
  pepper.add(pepperBody);
  // بطن فاتح + لمعة
  const belly = ball(0.62, mat(0xff8a75, { roughness: 0.4 }), 0, 1.65, 0.42, 0.95, 1.25, 0.62);
  pepper.add(belly);
  const shine = ball(0.16, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), -0.42, 2.75, 0.62, 0.7, 1.5, 0.4);
  shine.rotation.z = 0.5; pepper.add(shine);
  // ساق خضراء وورقة
  const stem = cyl(0.13, 0.2, 0.62, MATS.green, 0.08, 3.62, 0);
  stem.rotation.z = -0.28; pepper.add(stem);
  const calyx = cyl(0.52, 0.72, 0.34, MATS.darkGreen, 0, 3.36, 0, 9);
  pepper.add(calyx);
  const leaf = ball(0.42, MATS.green, 0.55, 3.72, 0, 1.25, 0.28, 0.7);
  leaf.rotation.z = -0.45; pepper.add(leaf);
  // عيون
  function eye(x) {
    const g = new THREE.Group();
    g.add(ball(0.21, MATS.white, 0, 0, 0, 1, 1.22, 0.72));
    g.add(ball(0.105, MATS.black, 0, 0.02, 0.14));
    const hl = ball(0.04, new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.045, 0.09, 0.22);
    hl.castShadow = false; g.add(hl);
    g.position.set(x, 2.62, 0.72);
    pepper.add(g);
    return g;
  }
  eyeL = eye(-0.3); eyeR = eye(0.3);
  browL = box(0.34, 0.09, 0.08, MATS.black, -0.3, 3.02, 0.74);
  browR = box(0.34, 0.09, 0.08, MATS.black, 0.3, 3.02, 0.74);
  browL.rotation.z = 0.18; browR.rotation.z = -0.18;
  pepper.add(browL, browR);
  // أنف وخدود وفم مبتسم
  pepper.add(ball(0.11, mat(0xc62828), 0, 2.38, 0.86));
  pepper.add(ball(0.17, mat(0xff9e9e, { roughness: 0.9 }), -0.52, 2.28, 0.66, 1, 0.72, 0.45));
  pepper.add(ball(0.17, mat(0xff9e9e, { roughness: 0.9 }), 0.52, 2.28, 0.66, 1, 0.72, 0.45));
  mouth = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.065, 10, 28, Math.PI), mat(0x6d1b1b));
  mouth.position.set(0, 2.22, 0.8); mouth.rotation.z = Math.PI;
  pepper.add(mouth);
  const tongue = ball(0.13, mat(0xff6b9d), 0, 2.02, 0.78, 1.15, 0.55, 0.5);
  pepper.add(tongue);
  // ذراعان
  function arm(side) {
    const g = new THREE.Group();
    const a = cyl(0.11, 0.13, 0.95, pepperBodyMat, side * 0.32, -0.42, 0);
    a.rotation.z = side * 0.55;
    const hand = ball(0.21, MATS.white, side * 0.62, -0.82, 0);
    g.add(a, hand);
    g.position.set(side * 0.78, 2.35, 0);
    pepper.add(g);
    return g;
  }
  armL = arm(-1); armR = arm(1);
  // ساقان وحذاء
  function leg(side) {
    const g = new THREE.Group();
    g.add(cyl(0.13, 0.15, 0.55, pepperBodyMat, 0, -0.28, 0));
    const shoe = ball(0.27, mat(0x283593, { roughness: 0.35 }), 0, -0.58, 0.13, 1, 0.62, 1.45);
    const sole = box(0.5, 0.12, 0.82, MATS.white, 0, -0.72, 0.14);
    g.add(shoe, sole);
    g.position.set(side * 0.34, 0.78, 0);
    pepper.add(g);
    return g;
  }
  legL = leg(-1); legR = leg(1);
  // تاج الملك
  crown = new THREE.Group();
  const band = cyl(0.52, 0.56, 0.34, MATS.gold, 0, 0, 0, 24);
  crown.add(band);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 8), MATS.gold);
    spike.position.set(Math.cos(a) * 0.48, 0.36, Math.sin(a) * 0.48);
    spike.castShadow = true;
    crown.add(spike);
    crown.add(ball(0.09, mat([0xff1744, 0x00e5ff, 0x69f0ae][i % 3], { emissive: 0x333333 }),
      Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55));
  }
  crown.position.set(0, 3.62, 0);
  crown.rotation.z = 0.1;
  crown.visible = false;
  pepper.add(crown);
}
pepper.position.set(0, 0, 0.6);
scene.add(pepper);

// ---------- أبو كرش 👹 ----------
const boss = new THREE.Group();
let bossArmL, bossArmR, bossHead, bossBelly, bossMouth, bossBrowL, bossBrowR;
{
  const skin = mat(0x26a69a, { roughness: 0.5 });
  const skinDark = mat(0x17877d);
  bossBelly = ball(1.85, skin, 0, 2.5, 0, 1.12, 1.05, 0.95);
  boss.add(bossBelly);
  boss.add(ball(1.35, mat(0xb2dfdb), 0, 2.25, 1.05, 1, 1.05, 0.55)); // كرش فاتح
  boss.add(ball(0.16, skinDark, 0, 2.1, 1.78)); // سرّة
  // حزام
  const belt = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.2, 12, 48), mat(0x5d4037));
  belt.rotation.x = Math.PI / 2; belt.position.y = 1.55; belt.scale.set(1.05, 0.92, 1);
  belt.castShadow = true; boss.add(belt);
  boss.add(box(0.62, 0.5, 0.18, MATS.gold, 0, 1.55, 1.86));
  // رأس
  bossHead = new THREE.Group();
  bossHead.add(ball(1.12, skin, 0, 0, 0, 1.08, 0.95, 0.95));
  bossHead.add(ball(0.42, skinDark, 0, -0.32, 0.92, 1.25, 0.72, 0.8)); // خطم
  bossHead.add(ball(0.14, mat(0x0d4f47), -0.2, -0.18, 1.32));
  bossHead.add(ball(0.14, mat(0x0d4f47), 0.2, -0.18, 1.32));
  // عيون غاضبة
  [-0.42, 0.42].forEach(x => {
    bossHead.add(ball(0.27, MATS.white, x, 0.38, 0.88, 1, 1.1, 0.7));
    bossHead.add(ball(0.13, mat(0xd50000), x, 0.36, 1.08));
    bossHead.add(ball(0.06, MATS.black, x, 0.36, 1.18));
  });
  bossBrowL = box(0.62, 0.16, 0.12, MATS.black, -0.42, 0.78, 0.95);
  bossBrowR = box(0.62, 0.16, 0.12, MATS.black, 0.42, 0.78, 0.95);
  bossBrowL.rotation.z = -0.5; bossBrowR.rotation.z = 0.5;
  bossHead.add(bossBrowL, bossBrowR);
  // فم وأنياب
  bossMouth = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.11, 10, 28, Math.PI), mat(0x4a1414));
  bossMouth.position.set(0, -0.52, 1.12); bossMouth.rotation.z = Math.PI;
  bossHead.add(bossMouth);
  [-0.34, -0.12, 0.12, 0.34].forEach((x, i) => {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.09, i % 2 ? 0.3 : 0.42, 8), MATS.white);
    tooth.position.set(x, -0.78, 1.14); tooth.rotation.x = Math.PI;
    bossHead.add(tooth);
  });
  // قرون وأذنان
  [-1, 1].forEach(side => {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.05, 12), mat(0xffe0b2));
    horn.position.set(side * 0.92, 0.92, 0); horn.rotation.z = -side * 0.55;
    horn.castShadow = true; bossHead.add(horn);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.85, 10), skinDark);
    ear.position.set(side * 1.28, 0.15, 0); ear.rotation.z = -side * 1.35;
    ear.castShadow = true; bossHead.add(ear);
  });
  // شعر خفيف مضحك
  for (let i = -1; i <= 1; i++) {
    const hair = cyl(0.045, 0.06, 0.55, MATS.black, i * 0.22, 1.2, 0, 6);
    hair.rotation.z = i * 0.35;
    bossHead.add(hair);
  }
  bossHead.position.set(0, 5.05, 0.25);
  boss.add(bossHead);
  // ذراعان ضخمتان
  function bossArm(side) {
    const g = new THREE.Group();
    const a = cyl(0.42, 0.52, 2.5, skin, side * 0.55, -1.15, 0);
    a.rotation.z = side * 0.42;
    g.add(a);
    g.add(ball(0.62, skinDark, side * 1.12, -2.35, 0.15));
    [-0.3, 0, 0.3].forEach(dx => g.add(ball(0.2, skinDark, side * 1.12 + dx, -2.85, 0.35)));
    g.position.set(side * 1.95, 4.05, 0);
    boss.add(g);
    return g;
  }
  bossArmL = bossArm(-1); bossArmR = bossArm(1);
  // قدمان
  [-0.95, 0.95].forEach(x => {
    boss.add(cyl(0.5, 0.58, 0.9, skinDark, x, 0.75, 0));
    boss.add(ball(0.68, mat(0x4e342e), x, 0.32, 0.35, 1, 0.55, 1.4));
  });
  // قلادة عظمة
  const necklace = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 8, 32), mat(0x5d4037));
  necklace.position.set(0, 4.35, 0.85); necklace.rotation.x = 0.5;
  boss.add(necklace);
  boss.add(ball(0.2, MATS.white, 0, 3.75, 1.55));
}
boss.position.set(3.1, -9, -2.6);
boss.scale.setScalar(0.92);
boss.visible = false;
scene.add(boss);

// ---------- الجسيمات (كونفيتي/شرر/رشّات) ----------
const MAX_PARTICLES = 1600;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAX_PARTICLES * 3);
const pCol = new Float32Array(MAX_PARTICLES * 3);
const particles = [];
for (let i = 0; i < MAX_PARTICLES; i++) { pPos[i * 3 + 1] = -50; particles.push(null); }
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 0.17, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false,
}));
points.frustumCulled = false;
scene.add(points);
let pCursor = 0;
const tmpColor = new THREE.Color();
function burst(x, y, z, count, colors, speed = 5, up = 4, life = 1.4, gravity = -7) {
  for (let n = 0; n < count; n++) {
    const i = pCursor; pCursor = (pCursor + 1) % MAX_PARTICLES;
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * speed;
    particles[i] = {
      x, y, z,
      vx: Math.cos(a) * r, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * r * 0.7,
      life: life * (0.6 + Math.random() * 0.8), age: 0, gravity,
    };
    tmpColor.set(colors[Math.floor(Math.random() * colors.length)]);
    pCol[i * 3] = tmpColor.r; pCol[i * 3 + 1] = tmpColor.g; pCol[i * 3 + 2] = tmpColor.b;
  }
  pGeo.attributes.color.needsUpdate = true;
}
const CONFETTI = [0xff5252, 0xffd93d, 0x69f0ae, 0x40c4ff, 0xff8fab, 0xb388ff];
function updateParticles(dt) {
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const p = particles[i];
    if (!p) continue;
    p.age += dt;
    if (p.age >= p.life) { particles[i] = null; pPos[i * 3 + 1] = -50; continue; }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    if (p.y < -0.1) { p.y = -0.1; p.vy *= -0.35; p.vx *= 0.8; }
    pPos[i * 3] = p.x; pPos[i * 3 + 1] = p.y; pPos[i * 3 + 2] = p.z;
  }
  pGeo.attributes.position.needsUpdate = true;
}

// قلوب طافية
const hearts = [];
{
  const s = new THREE.Shape();
  s.moveTo(0, 0.32);
  s.bezierCurveTo(0, 0.52, -0.42, 0.52, -0.42, 0.24);
  s.bezierCurveTo(-0.42, 0.02, 0, -0.18, 0, -0.42);
  s.bezierCurveTo(0, -0.18, 0.42, 0.02, 0.42, 0.24);
  s.bezierCurveTo(0.42, 0.52, 0, 0.52, 0, 0.32);
  const heartGeo = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 });
  for (let i = 0; i < 26; i++) {
    const h = new THREE.Mesh(heartGeo, mat(0xff4081, { emissive: 0x880e4f, emissiveIntensity: 0.55 }));
    h.visible = false;
    scene.add(h);
    hearts.push({ mesh: h, age: 0, life: 0, vx: 0 });
  }
}
function spawnHearts(x, y, z, n = 10) {
  let spawned = 0;
  for (const h of hearts) {
    if (spawned >= n) break;
    if (h.life > 0) continue;
    h.life = 1.8 + Math.random(); h.age = 0;
    h.vx = (Math.random() - 0.5) * 1.4;
    h.mesh.position.set(x + (Math.random() - 0.5) * 3.0, y + Math.random() * 0.8, z + 0.9);
    h.baseScale = 0.42 + Math.random() * 0.34; h.mesh.scale.setScalar(h.baseScale);
    h.mesh.visible = true;
    spawned++;
  }
}

// صواريخ
const rockets = [];
function launchRocket(x) {
  const g = new THREE.Group();
  g.add(cyl(0.17, 0.2, 0.95, mat(0xef5350), 0, 0, 0, 14));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.48, 14), MATS.gold);
  tip.position.y = 0.72; tip.castShadow = true; g.add(tip);
  for (let i = 0; i < 3; i++) {
    const fin = box(0.05, 0.34, 0.22, mat(0x42a5f5), 0, -0.42, 0);
    const a = (i / 3) * Math.PI * 2;
    fin.position.set(Math.cos(a) * 0.22, -0.42, Math.sin(a) * 0.22);
    fin.rotation.y = -a;
    g.add(fin);
  }
  g.position.set(x, 0.2, -1.5);
  scene.add(g);
  rockets.push({ g, vy: 6.5, age: 0 });
}
function updateRockets(dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.age += dt;
    r.vy += 7 * dt;
    r.g.position.y += r.vy * dt;
    r.g.rotation.z = Math.sin(r.age * 9) * 0.08;
    burst(r.g.position.x, r.g.position.y - 0.7, r.g.position.z, 2, [0xffab40, 0xffe082, 0xff7043], 0.7, -1.5, 0.55, 1);
    if (r.g.position.y > 11.5) {
      burst(r.g.position.x, r.g.position.y, r.g.position.z, 130, CONFETTI, 5.5, 1.6, 1.9, -4.5);
      audio.play('rocket');
      scene.remove(r.g);
      rockets.splice(i, 1);
    }
  }
}

// حلقة طاقة
const shockwave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 10, 56),
  new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0 }));
shockwave.rotation.x = Math.PI / 2;
shockwave.position.y = 0.4;
scene.add(shockwave);
let shockAge = 99;

// ---------- حالة اللعب المحلية ----------
const P = {
  x: 0, y: 0, z: 0.6, vy: 0, targetX: 0, grounded: true,
  anim: null, animT: 0, animDur: 0, kingUntil: 0, squash: 0, spinVel: 0,
  faceDir: 1,
};
let bossAnim = null, bossAnimT = 0, bossVisible = false, bossTargetY = -9, bossBaseY = -9;
let hammerSwing = 0, bucketDrop = 0, giftAnim = 0, camZoom = 0, camShake = 0;
let serverState = null;
let lang = 'ar';

const groundYAt = (x, z) => {
  let gy = -0.2;
  for (const pf of platforms) {
    const dz = z - (pf.group.position.z ?? 0);
    if (Math.abs(x - pf.x) < pf.r && Math.abs(dz) < pf.r && pf.topY > gy && P.y >= pf.topY - 0.6) gy = pf.topY;
  }
  return gy;
};

function startAnim(kind, dur) { P.anim = kind; P.animT = 0; P.animDur = dur; }

function perform(action) {
  const kind = action.kind;
  const dur = action.duration || 3;
  audio.play(kind);
  if (action.label && !['boss_hit', 'move_left', 'move_right', 'jump'].includes(kind)) {
    toast(action.label, ['king', 'cinematic'].includes(kind));
  }
  const px = pepper.position.x, py = pepper.position.y;
  switch (kind) {
    case 'dance':
      startAnim('dance', dur);
      burst(px, py + 3.4, P.z, 45, CONFETTI, 3.4, 3.2, 1.3);
      break;
    case 'heart':
      startAnim('heart', 2.2);
      if (P.grounded) P.vy = 8.5;
      spawnHearts(px, py + 3.3, P.z, 9);
      break;
    case 'celebrate':
      startAnim('celebrate', dur);
      burst(px, py + 4, P.z, 110, CONFETTI, 5, 4.5, 1.8);
      launchRocket(px - 3.4); launchRocket(px + 3.4);
      break;
    case 'cinematic':
      startAnim('cinematic', 5);
      camZoom = 1;
      burst(px, py + 4.2, P.z, 190, [...CONFETTI, 0xffe082, 0xffffff], 6.5, 5, 2.2);
      launchRocket(-4.5); launchRocket(0); launchRocket(4.5);
      banner(action.user ? `🌟 هدية أسطورية من ${action.user}!` : '🌟 لحظة سينمائية!');
      break;
    case 'king':
      P.kingUntil = performance.now() + 12000;
      crown.visible = true;
      startAnim('king', 3.2);
      burst(px, py + 4.4, P.z, 130, [0xffd93d, 0xffe082, 0xfff8e1], 5, 4.5, 2);
      banner(`👑 ${charName()} صار ملكًا!`);
      break;
    case 'surprise': {
      giftAnim = 0.001;
      giftBox.visible = true;
      giftBox.position.set(P.x, 9.5, 1.6);
      setTimeout(() => {
        const pool = ['dance', 'heart', 'banana', 'water', 'rocket', 'portal'];
        perform({ kind: pool[Math.floor(Math.random() * pool.length)], label: '🎁 مفاجأة!', duration: 3 });
      }, 950);
      break;
    }
    case 'move_left': P.targetX = Math.max(-6.4, P.targetX - 2.3); P.faceDir = -1; break;
    case 'move_right': P.targetX = Math.min(6.4, P.targetX + 2.3); P.faceDir = 1; break;
    case 'jump': if (P.grounded) { P.vy = 10.5; startAnim('jump', 0.9); } break;
    case 'rescue':
      burst(px, py + 2, P.z, 70, [0xb388ff, 0xea80fc, 0xffffff], 3.5, 3.5, 1.3);
      P.targetX = 0; P.x = 0; P.vy = 9;
      spawnHearts(0, 3, P.z, 10);
      banner(`🦸 تم إنقاذ ${charName()}!`);
      break;
    case 'portal':
      burst(px, py + 2, P.z, 80, [0xb388ff, 0x7c4dff, 0xffffff], 4, 3.5, 1.4);
      P.x = P.x < 0 ? 5.4 : -5.4; P.targetX = P.x; P.vy = 8;
      setTimeout(() => burst(P.x, 2.5, P.z, 60, [0xb388ff, 0xffffff], 3.5, 3, 1.2), 60);
      break;
    case 'banana': startAnim('banana', 1.9); P.spinVel = 13; break;
    case 'hammer': hammerSwing = 0.001; break;
    case 'water': bucketDrop = 0.001; bucket.position.x = P.x; break;
    case 'rocket':
      launchRocket(P.x - 2.6); launchRocket(P.x + 2.6);
      if (P.grounded) P.vy = 7;
      startAnim('celebrate', 2);
      break;
    case 'energy_blast':
      shockAge = 0;
      shockwave.position.x = P.x; shockwave.position.z = P.z;
      burst(px, py + 2.4, P.z, 120, [0x00e5ff, 0x69f0ae, 0xffffff], 6, 4, 1.5);
      banner('⚡ طاقة الجمهور انفجرت!');
      break;
    case 'boss_spawn':
      boss.visible = true; bossVisible = true; bossTargetY = -0.2;
      bossAnim = 'spawn'; bossAnimT = 0; camShake = 0.7;
      banner('👹 ظهر أبو كرش! الهدايا تهاجمه واللايكات تشحن الطاقة');
      break;
    case 'boss_hit':
      bossAnim = 'hit'; bossAnimT = 0;
      burst(boss.position.x, 4.6, -1.2, 26, [0xffe082, 0xff8a80, 0xffffff], 3.4, 2.6, 0.9);
      if (action.power) floatText(`-${action.power}`);
      break;
    case 'boss_defeat':
      bossAnim = 'defeat'; bossAnimT = 0;
      banner(action.label || '🎉 سقط أبو كرش!');
      burst(0, 5, 0, 260, CONFETTI, 8, 6, 2.6);
      launchRocket(-4); launchRocket(0); launchRocket(4);
      startAnim('dance', 6);
      break;
    case 'boss_win':
      bossAnim = 'win'; bossAnimT = 0;
      banner(action.label || '😈 أبو كرش فاز بالجولة');
      startAnim('banana', 2);
      break;
  }
}

function charName() { return serverState?.config?.character?.name || 'فلفل'; }

// ---------- HUD ----------
const $ = id => document.getElementById(id);
const PHASE_AR = { idle: 'بانتظار البدء', intro: '🎬 بداية الجولة', play: '🎮 العبوا مع فلفل', surprise: '🗳️ تصويت!', boss: '👹 معركة أبو كرش', result: '🏁 النتيجة' };
const PHASE_EN = { idle: 'Waiting to start', intro: '🎬 Round intro', play: '🎮 Play with Pepper', surprise: '🗳️ Vote!', boss: '👹 Boss fight', result: '🏁 Result' };

function toast(text, gold = false) {
  const box = $('toasts');
  while (box.children.length >= 3) box.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast' + (gold ? ' gold' : '');
  el.textContent = text;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3000);
  setTimeout(() => el.remove(), 3450);
}
let bannerTimer = null;
function banner(text) {
  const el = $('banner');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => el.classList.remove('show'), 3400);
}
function floatText(text) {
  const el = $('combo');
  el.textContent = text;
  el.classList.add('show');
  setTimeout(() => { if (el.textContent === text) el.classList.remove('show'); }, 900);
}

let lastPhase = '', lastRound = 0, lastCombo = 0;
function applyState(state) {
  serverState = state;
  const cfg = state.config;
  // إعدادات
  if (cfg.arena !== currentTheme) applyTheme(cfg.arena);
  if (cfg.character?.color) pepperBodyMat.color.set(cfg.character.color);
  if (cfg.lang !== lang) { lang = cfg.lang; applyLang(); }
  audio.applyConfig(cfg);

  $('round').textContent = (lang === 'ar' ? 'الجولة ' : 'Round ') + Math.max(1, state.round);
  const t = state.timeLeft;
  $('timer').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  $('phase').textContent = (lang === 'ar' ? PHASE_AR : PHASE_EN)[state.phase] || state.phase;
  if (state.paused) $('phase').textContent += lang === 'ar' ? ' ⏸️' : ' ⏸️';

  const pct = Math.min(100, Math.round((state.energy / state.energyMax) * 100));
  $('energyfill').style.width = pct + '%';
  $('energy-num').textContent = `${state.energy}/${state.energyMax} (${pct}%)`;

  const bw = $('bossbar-wrap');
  if (state.boss.active) {
    bw.classList.add('show');
    $('bossfill').style.width = Math.max(0, (state.boss.hp / state.boss.maxHp) * 100) + '%';
    $('bossname').textContent = `👹 أبو كرش — ${state.boss.hp} HP`;
    if (!bossVisible) { boss.visible = true; bossVisible = true; bossTargetY = -0.2; }
  } else bw.classList.remove('show');

  // تصويت
  const voteEl = $('vote');
  if (state.vote.active) {
    voteEl.classList.add('show');
    $('vote-timer').textContent = `(${state.vote.secondsLeft})`;
    const total = Math.max(1, state.vote.options.reduce((s, o) => s + o.votes, 0));
    $('vote-opts').innerHTML = state.vote.options.map((o, i) =>
      `<div class="vopt"><div class="fill" style="width:${(o.votes / total) * 100}%"></div>` +
      `<span>${i + 1} — ${o.label}</span><span>${o.votes}</span></div>`).join('');
  } else voteEl.classList.remove('show');

  // كومبو
  if (state.combo.count >= 5 && state.combo.count !== lastCombo) {
    lastCombo = state.combo.count;
    floatText(`COMBO ×${state.combo.count} 🔥`);
  }

  // داعمون
  const sup = $('supporters');
  if (state.supporters.length) {
    sup.classList.add('show');
    sup.textContent = '🏆 ' + state.supporters.slice(0, 3)
      .map(s => `${s.user} (${s.coins}🪙)`).join(' • ');
  } else sup.classList.remove('show');

  // حالة الاتصال — صادقة دائمًا
  const dot = $('conndot'), txt = $('conntext');
  dot.className = state.tiktok.status === 'connected' ? 'connected'
    : state.tiktok.status === 'connecting' ? 'connecting'
    : state.tiktok.status === 'error' ? 'error' : '';
  txt.textContent = state.tiktok.status === 'connected' ? `TikTok @${state.tiktok.username} 🔴`
    : state.tiktok.status === 'connecting' ? 'يتصل بـ TikTok…'
    : state.tiktok.status === 'error' ? 'TikTok غير متصل ⚠️'
    : 'وضع Demo';

  if (state.phase !== lastPhase) {
    if (state.phase === 'intro' && state.round !== lastRound) {
      banner(lang === 'ar' ? `🎮 الجولة ${state.round} — هيا بنا!` : `🎮 Round ${state.round}!`);
      lastRound = state.round;
    }
    if (state.phase === 'result' && state.resultText) banner(state.resultText);
    lastPhase = state.phase;
  }
  if (!state.running && bossVisible && !state.boss.active) {
    bossTargetY = -9; bossVisible = false;
  }
}

function applyTheme(name) {
  const th = THEMES[name] || THEMES.candy;
  currentTheme = name;
  scene.background.set(th.sky);
  scene.fog.color.set(th.fog);
  hemi.intensity = th.hemi;
  sun.intensity = th.sun;
  stars.material.opacity = th.stars;
  sunBall.material.color.set(name === 'night' ? 0xf5f3ce : 0xffdf5e);
  groundBase.material.color.set(th.ground);
  tiles.forEach((t, i) => t.material.color.set(th.tiles[i % th.tiles.length]));
}

function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  $('subtitle').textContent = lang === 'ar'
    ? 'فلفل يحتاج مساعدتكم! الهدايا والتعليقات واللايكات تتحكم في اللعبة'
    : 'Pepper needs you! Gifts, comments and likes control the game';
  $('hint').textContent = lang === 'ar'
    ? 'اكتبوا: يمين • شمال • اقفز • ارقص • أنقذ فلفل — والهدايا تشغّل حركات خاصة 🎁'
    : 'Type: left • right • jump • dance • rescue — gifts trigger special moves 🎁';
}
applyTheme('candy');

// ---------- WebSocket ----------
let ws;
function connectWS() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.onmessage = ev => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.type === 'state') applyState(msg.state);
      if (msg.type === 'action') perform(msg.action);
    } catch { /* تجاهل */ }
  };
  ws.onclose = () => setTimeout(connectWS, 2000);
  ws.onerror = () => ws.close();
}
connectWS();
fetch('/api/state').then(r => r.json()).then(applyState).catch(() => {});

// اختصارات لوحة مفاتيح للتجربة المحلية
addEventListener('keydown', e => {
  const map = { ArrowLeft: 'move_left', ArrowRight: 'move_right', ' ': 'jump', d: 'dance', h: 'heart' };
  if (map[e.key]) perform({ kind: map[e.key], duration: 4 });
});

// ---------- حلقة اللعب ----------
const clock = new THREE.Clock();
let elapsed = 0, frames = 0, fpsTimer = 0, blinkTimer = 2;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  const t = elapsed;

  // FPS → admin
  frames++; fpsTimer += dt;
  if (fpsTimer >= 1) {
    if (ws?.readyState === 1) ws.send(JSON.stringify({ type: 'fps', fps: frames / fpsTimer }));
    frames = 0; fpsTimer = 0;
  }

  // بلاطات متموجة وديكور حي
  for (const tile of tiles) tile.position.y = -0.45 + Math.sin(t * 2.1 + tile.userData.phase) * 0.055;
  clouds.forEach((c, i) => { c.position.x += dt * (0.22 + i * 0.05); if (c.position.x > 19) c.position.x = -19; });
  balloons.forEach(b => { b.g.position.y = b.baseY + Math.sin(t * 1.3 + b.phase) * 0.35; b.g.rotation.z = Math.sin(t + b.phase) * 0.09; });
  portal.rotation.z += dt * 1.6; portal2.rotation.z -= dt * 1.6;
  portalCore.material.opacity = 0.35 + Math.sin(t * 4) * 0.15;
  rimRing.rotation.z += dt * 0.15;
  platforms.forEach((pf, i) => { if (pf.group.position.y !== undefined && !pf.bounce) pf.group.position.y = pf.baseY + Math.sin(t * 1.4 + i * 1.3) * 0.09; });
  sunGlow.scale.setScalar(1 + Math.sin(t * 2) * 0.06);

  // مطرقة: تأرجح خفيف دائم + ضربة عند الحدث
  if (hammerSwing > 0) {
    hammerSwing += dt / 1.15;
    const k = hammerSwing;
    hammerArm.rotation.z = k < 0.42
      ? -0.25 - Math.sin((k / 0.42) * Math.PI * 0.5) * 0.75          // رفع
      : k < 0.58 ? -1.0 + ((k - 0.42) / 0.16) * 2.15                  // ضرب سريع نحو فلفل
      : 1.15 - Math.sin(Math.min(1, (k - 0.58) / 0.42) * Math.PI * 0.5) * 1.4; // عودة
    if (k >= 0.56 && k - dt / 1.15 < 0.56) {
      P.squash = 1; camShake = Math.max(camShake, 0.35);
      burst(P.x, 0.4, P.z, 34, [0xffe082, 0xffffff, 0xffab91], 3.6, 2.4, 0.9);
      audio.play('hammer');
      toast('🔨 المطرقة سحقت فلفل!');
    }
    if (k >= 1) { hammerSwing = 0; hammerArm.rotation.z = -0.25; }
  } else {
    hammerArm.rotation.z = -0.25 + Math.sin(t * 1.15) * 0.14;
  }

  // دلو ماء
  if (bucketDrop > 0) {
    bucketDrop += dt / 1.5;
    const k = bucketDrop;
    if (k < 0.38) bucket.position.y = 8.6 - (k / 0.38) ** 2 * 4.6;
    else if (k < 0.5) {
      bucket.rotation.z = Math.PI * 0.92;
      if (k - dt / 1.5 < 0.38) {
        burst(P.x, P.y + 3.6, P.z, 130, [0x4fc3f7, 0x81d4fa, 0xe1f5fe], 3.2, 1.2, 1.15, -11);
        startAnim('wet', 1.6);
        toast('🪣 دلو ماء على فلفل!');
      }
    } else {
      bucket.rotation.z = Math.PI * 0.92 * (1 - (k - 0.5) / 0.5);
      bucket.position.y = 4 + ((k - 0.5) / 0.5) * 4.6;
    }
    if (k >= 1) { bucketDrop = 0; bucket.position.set(-4.3, 8.6, -0.6); bucket.scale.setScalar(0.92); bucket.rotation.z = 0; }
  } else {
    bucket.position.y = 8.6 + Math.sin(t * 1.2) * 0.18;
    bucket.rotation.z = Math.sin(t * 0.9) * 0.07;
  }

  // صندوق مفاجأة
  if (giftAnim > 0) {
    giftAnim += dt / 1.5;
    const k = giftAnim;
    if (k < 0.55) giftBox.position.y = 9.5 - (k / 0.55) ** 2 * 9.3;
    else {
      giftBox.position.y = 0.2 + Math.abs(Math.sin((k - 0.55) * 9)) * 0.25;
      giftLid.position.y = 1.2 + (k - 0.55) * 3.2;
      giftLid.rotation.z = (k - 0.55) * 2.4;
      if (k - dt / 1.5 < 0.55) burst(giftBox.position.x, 1.6, 1.6, 90, CONFETTI, 4.5, 4.5, 1.5);
    }
    giftBox.rotation.y += dt * 2.2;
    if (k >= 1) { giftAnim = 0; giftBox.visible = false; giftLid.position.y = 1.2; giftLid.rotation.z = 0; }
  }

  // فيزياء فلفل
  P.x += (P.targetX - P.x) * Math.min(1, dt * 5.5);
  const gy = groundYAt(P.x, P.z);
  P.vy -= 26 * dt;
  P.y += P.vy * dt;
  if (P.y <= gy) {
    if (!P.grounded && P.vy < -7) {
      P.squash = Math.min(1, -P.vy / 16);
      burst(P.x, gy + 0.2, P.z, 12, [0xffffff, 0xffe082], 1.8, 1.2, 0.6);
      // نطّاطة؟
      const pad = platforms.find(pf => pf.bounce && Math.abs(P.x - pf.x) < 0.95);
      if (pad) { P.vy = 13.5; audio.play('jump'); }
    }
    if (P.vy <= 0 && !(platforms.some(pf => pf.bounce && Math.abs(P.x - pf.x) < 0.95) && P.vy > 0)) {
      P.y = gy; if (P.vy < 0) P.vy = 0; P.grounded = true;
    } else P.grounded = false;
  } else P.grounded = false;

  // حركة فلفل
  P.squash = Math.max(0, P.squash - dt * 3.2);
  const squashY = 1 - P.squash * 0.42;
  const squashXZ = 1 + P.squash * 0.3;
  pepper.position.set(P.x, P.y, P.z);
  // فلفل يرقص دائمًا على الموسيقى ما لم توجد حركة أخرى
  let rotY = Math.sin(t * 4.5) * 0.85 + (P.targetX - P.x) * 0.14;
  let bobY = Math.abs(Math.sin(t * 9)) * 0.42;
  let armSwingL = -2.7 + Math.sin(t * 11) * 0.75, armSwingR = 2.7 - Math.cos(t * 11) * 0.75;
  let legSwing = Math.sin(t * 9) * 0.85, bodyTilt = Math.sin(t * 9) * 0.13;
  const moving = Math.abs(P.targetX - P.x) > 0.12;
  if (moving && P.grounded) {
    legSwing = Math.sin(t * 15) * 0.75;
    armSwingL = Math.sin(t * 15) * 0.8; armSwingR = -Math.sin(t * 15) * 0.8;
    bobY = Math.abs(Math.sin(t * 15)) * 0.14;
    bodyTilt = (P.targetX - P.x) * 0.05;
  }
  if (!P.grounded) { armSwingL = -2.5; armSwingR = 2.5; legSwing = 0.4; }

  if (P.anim) {
    P.animT += dt;
    const k = P.animT, total = P.animDur;
    if (k >= total) P.anim = null;
    else if (P.anim === 'dance') {
      bobY = Math.abs(Math.sin(k * 9)) * 0.42;
      rotY = Math.sin(k * 4.5) * 0.85;
      armSwingL = -2.7 + Math.sin(k * 11) * 0.75;
      armSwingR = 2.7 - Math.cos(k * 11) * 0.75;
      legSwing = Math.sin(k * 9) * 0.85;
      bodyTilt = Math.sin(k * 9) * 0.13;
      if (Math.random() < dt * 2.2) burst(P.x, P.y + 3.6, P.z, 16, CONFETTI, 2.6, 2.6, 1.1);
    } else if (P.anim === 'heart' || P.anim === 'celebrate') {
      rotY = k * 5.2;
      armSwingL = -2.9; armSwingR = 2.9;
      bobY = Math.abs(Math.sin(k * 8)) * 0.2;
    } else if (P.anim === 'king') {
      bodyTilt = Math.sin(Math.min(1, k / total) * Math.PI) * 0.34; // انحناءة ملكية
      armSwingR = 2.6 + Math.sin(k * 6) * 0.4; // تلويح
      armSwingL = -0.5;
      bobY = Math.abs(Math.sin(k * 5)) * 0.1;
    } else if (P.anim === 'cinematic') {
      rotY = k * 3.4;
      armSwingL = -2.9; armSwingR = 2.9;
      bobY = Math.sin(k * 3) * 0.22 + 0.25;
      if (Math.random() < dt * 5) burst(P.x + (Math.random() - 0.5) * 5, 4.5 + Math.random() * 3, P.z - 1, 30, CONFETTI, 3.4, 1.4, 1.5, -4);
    } else if (P.anim === 'banana') {
      rotY = k * 12;
      bodyTilt = Math.sin(k * 10) * 0.55;
      armSwingL = -3 + Math.sin(k * 16) * 0.6;
      armSwingR = 3 - Math.cos(k * 16) * 0.6;
      bobY = Math.abs(Math.sin(k * 7)) * 0.3;
    } else if (P.anim === 'wet') {
      rotY = Math.sin(k * 26) * 0.16; // اهتزاز من البلل
      bodyTilt = Math.sin(k * 22) * 0.07;
      armSwingL = -1.4; armSwingR = 1.4;
      if (Math.random() < dt * 9) burst(P.x, P.y + 2.6, P.z, 5, [0x81d4fa], 2.6, 1.6, 0.6, -9);
    } else if (P.anim === 'jump') {
      armSwingL = -2.7; armSwingR = 2.7;
    }
  }
  pepper.rotation.set(bodyTilt * 0.4, rotY, bodyTilt);
  pepper.position.y = P.y + (P.grounded ? bobY : 0);
  pepper.scale.set(squashXZ, squashY, squashXZ);
  armL.rotation.z = armSwingL * 0.55;
  armR.rotation.z = armSwingR * 0.55;
  legL.rotation.x = legSwing;
  legR.rotation.x = -legSwing;
  // رمش
  blinkTimer -= dt;
  const blink = blinkTimer < 0.12 ? 0.12 : 1;
  if (blinkTimer <= 0) blinkTimer = 1.8 + Math.random() * 2.4;
  eyeL.scale.y = blink; eyeR.scale.y = blink;
  // تاج
  if (crown.visible && performance.now() > P.kingUntil) crown.visible = false;
  if (crown.visible) crown.rotation.y += dt * 1.4;

  // الزعيم
  if (boss.visible) {
    bossBaseY += (bossTargetY - bossBaseY) * Math.min(1, dt * 4.5);
    const bt = t;
    let bBob = Math.sin(bt * 1.9) * 0.14;
    let bArmL = Math.sin(bt * 1.9) * 0.28, bArmR = -Math.sin(bt * 1.9) * 0.28;
    let bRotZ = Math.sin(bt * 1.4) * 0.035, bRotX = 0, bHeadTilt = Math.sin(bt * 1.7) * 0.07;
    const mood = serverState?.boss?.mood;
    if (bossAnim) {
      bossAnimT += dt;
      const k = bossAnimT;
      if (bossAnim === 'hit') {
        bRotZ = Math.sin(k * 26) * 0.09 * Math.max(0, 1 - k * 2.4);
        bHeadTilt = Math.sin(k * 22) * 0.16;
        bossBelly.scale.set(1.12 + Math.sin(k * 18) * 0.05, 1.05, 0.95);
        if (k > 0.55) { bossAnim = null; bossBelly.scale.set(1.12, 1.05, 0.95); }
      } else if (bossAnim === 'spawn') {
        bArmL = -2.6; bArmR = 2.6;
        bBob = Math.abs(Math.sin(k * 6)) * 0.4;
        if (k > 1.4) bossAnim = null;
      } else if (bossAnim === 'defeat') {
        const fall = Math.min(1, k / 1.1);
        bRotX = -fall * Math.PI / 2.15;
        bossBaseY = -0.2 - fall * 0.4;
        bArmL = -2.9; bArmR = 2.9;
        if (k > 4.6) { boss.visible = false; bossVisible = false; boss.rotation.set(0, 0, 0); bossBaseY = -9; bossTargetY = -9; bossAnim = null; }
      } else if (bossAnim === 'win') {
        bBob = Math.abs(Math.sin(k * 7)) * 0.55; // رقصة فوز + ضحك
        bArmL = -2.8 + Math.sin(k * 9) * 0.5; bArmR = 2.8 - Math.cos(k * 9) * 0.5;
        bHeadTilt = Math.sin(k * 8) * 0.18;
        if (k > 5) { bossAnim = null; bossTargetY = -9; bossVisible = false; }
      }
    } else if (mood === 'angry' && serverState?.boss?.active) {
      bArmL = -1.7 + Math.sin(bt * 7) * 0.45;
      bArmR = 1.7 - Math.cos(bt * 7) * 0.45;
      bBob = Math.abs(Math.sin(bt * 5.2)) * 0.24;
      if (Math.random() < dt * 0.7) audio.play('boss_hit');
    }
    if (bossAnim !== 'defeat') boss.rotation.set(bRotX, Math.sin(bt * 0.8) * 0.1 - 0.12, bRotZ);
    else boss.rotation.x = bRotX;
    boss.position.x = 3.1;
    boss.position.y = bossBaseY + (bossAnim === 'defeat' ? 0 : bBob);
    bossArmL.rotation.z = bArmL * 0.6;
    bossArmR.rotation.z = bArmR * 0.6;
    bossHead.rotation.z = bHeadTilt;
    bossBelly.position.y = 2.5 + Math.sin(bt * 2.3) * 0.05; // تنفس الكرش
    if (bossBaseY < -8.5 && !bossVisible) boss.visible = false;
  }

  // قلوب
  for (const h of hearts) {
    if (h.life <= 0) continue;
    h.age += dt;
    if (h.age >= h.life) { h.life = 0; h.mesh.visible = false; continue; }
    h.mesh.position.y += dt * 1.7;
    h.mesh.position.x += (h.vx + Math.sin(t * 5 + h.mesh.position.y) * 0.4) * dt;
    h.mesh.rotation.y += dt * 3;
    const s = Math.min(1, (h.life - h.age) / 0.4);
    h.mesh.scale.setScalar(Math.max(0.01, s * (h.baseScale || 0.7)));
  }

  // موجة طاقة
  if (shockAge < 1.1) {
    shockAge += dt;
    const k = shockAge / 1.1;
    shockwave.scale.setScalar(0.5 + k * 8.5);
    shockwave.material.opacity = 0.85 * (1 - k);
  } else shockwave.material.opacity = 0;

  updateParticles(dt);
  updateRockets(dt);

  // كاميرا: تنفس + زوم سينمائي + اهتزاز
  camZoom = Math.max(0, camZoom - dt * 0.16);
  camShake = Math.max(0, camShake - dt * 1.6);
  const zoomK = P.anim === 'cinematic' ? Math.min(1, camZoom + dt * 2) : camZoom;
  const targetZ = CAM_HOME.z - zoomK * 5.4;
  const targetY = CAM_HOME.y - zoomK * 1.5 + Math.sin(t * 0.55) * 0.22;
  camera.position.x += ((P.x * 0.16 + Math.sin(t * 0.4) * 0.35) - camera.position.x) * Math.min(1, dt * 2.2);
  camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 2.2);
  camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 2.2);
  if (camShake > 0) {
    camera.position.x += (Math.random() - 0.5) * camShake * 0.5;
    camera.position.y += (Math.random() - 0.5) * camShake * 0.5;
  }
  camera.lookAt(P.x * 0.22, 3.35, 0);

  renderer.render(scene, camera);
}
animate();

// للاختبار البصري الآلي
window.__giftMadness = { perform, scene, pepper, boss, renderer };
