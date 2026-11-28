/* 星涡信使 · Swirlstar Courier (3D) — an original ride-and-fly game through Van Gogh's paintings. */
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const PAINTINGS = window.PAINTINGS;
const NZ = PAINTINGS.length;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
let rs = 1;
const rnd = () => { rs |= 0; rs = (rs + 0x6D2B79F5) | 0; let x = Math.imul(rs ^ (rs >>> 15), 1 | rs); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = (a) => a[(rnd() * a.length) | 0];

const store = {
  get(k, d) { try { const v = localStorage.getItem('swc3_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('swc3_' + k, JSON.stringify(v)); } catch (e) {} }
};

// ------------------------------------------------------------------ i18n
const T = {
  zh: {
    tagline: '骑车、飞翔，穿进梵高的名画', start: '进入画中', gallery: '画册', how: '玩法', best: '最高分', galleryCount: '已入画',
    ok: '明白了', back: '返回', paused: '暂停', resume: '继续', menu: '主菜单', finish: '结束骑行', classic: '经典 2D 版 →',
    overTitle: '今夜的骑行结束了', newBest: '新纪录！', worlds: '穿过的画', delivered: '送达星光', houses: '点亮小屋',
    again: '再骑一次', share: '分享', entering: '— 进入画作 —', loading: '正在调色…', energy: '飞行能量',
    joyHint: '左手拖摇杆：转向 / 加减速', act1: '跳', act2: '按住飞',
    galleryNote: '骑进画作解锁故事；点亮全部小屋后，穿金色画框进下一幅。',
    locked: '尚未入画', unlockedNew: '新解锁：',
    how1: '左手拖摇杆转向、上推加速、下拉减速；电脑用 WASD 或方向键。',
    how2: '右下大按钮点一下跳、按住飞（耗能量）；飞行时摇杆上下控升降，电脑用空格。',
    how3: '收金色星光装进车篮（最多 12 颗），同时补飞行能量。',
    how4: '骑到黑窗小屋旁自动点亮；连续点亮每次多加四分之一分数。',
    how5: '飞过天上的金色光环，加分并回满飞行能量。',
    how6: '点亮画中全部小屋后出现金色画框，穿过去进入下一幅画。',
    how7: '顶部箭头指路；麦田乌鸦会撞掉星光，飞高可躲开。',
    goal: (n) => `点亮 ${n} 间小屋，打开下一幅画的金色画框`,
    hDeliver: '已点亮小屋！', full: '篮子满了！快去点亮小屋', lit: '已点亮！', allLit: '小屋全亮了！穿金色画框进下一幅 →',
    ring: '能量回满！', crow: '乌鸦撞掉星光了！', portalIn: '进入下一幅画…', noEnergy: '能量不足，快去收星光',
    world: (n) => `第 ${n} 幅`, shareText: (s, w) => w > 0 ? `我在《星涡信使》里骑车穿过了 ${w} 幅梵高的画，得了 ${s} 分！` : `我在《星涡信使》里骑车进了梵高的画，得了 ${s} 分！`, copied: '链接已复制',
    streak: '连送', night: (n) => `第 ${n} 夜`, needStar: '先收星光，再骑到黑窗小屋旁', firstTip: '顺着箭头收星光，再去点亮小屋'
  },
  en: {
    tagline: "Ride and fly into Van Gogh's paintings", start: 'Step into the painting', gallery: 'Gallery', how: 'How to play', best: 'Best', galleryCount: 'Paintings',
    ok: 'Got it', back: 'Back', paused: 'Paused', resume: 'Resume', menu: 'Menu', finish: 'End ride', classic: 'Classic 2D version →',
    overTitle: "Tonight's ride is over", newBest: 'New best!', worlds: 'Paintings crossed', delivered: 'Starlight delivered', houses: 'Windows lit',
    again: 'Ride again', share: 'Share', entering: '— entering the painting —', loading: 'Mixing colours…', energy: 'Flight energy',
    joyHint: 'Left stick: steer / speed', act1: 'JUMP', act2: 'hold to fly',
    galleryNote: 'Ride into a painting to unlock its story; light all cottages to open the golden frame.',
    locked: 'Not reached yet', unlockedNew: 'Unlocked: ',
    how1: 'Drag left stick to steer, push up to speed up, pull down to slow down; WASD or arrows on desktop.',
    how2: 'Bottom-right button: tap to jump, hold to fly (uses energy); stick up/down to climb/dive; Space on desktop.',
    how3: 'Gather starlight into your basket (up to 12) to refill flight energy too.',
    how4: 'Ride near a dark-window cottage to light it; streaks add a quarter more points each time.',
    how5: 'Fly through golden rings in the sky for points and full flight energy.',
    how6: 'Light every cottage to open the golden frame, then ride through to the next painting.',
    how7: 'Top arrow shows your next goal; fly higher to dodge crows knocking starlight loose.',
    goal: (n) => `Light ${n} cottages to open the golden frame to the next painting`,
    hDeliver: 'Cottage lit!', full: 'Basket full! Go light a cottage', lit: 'Lit!', allLit: 'All cottages lit! Ride through the golden frame →',
    ring: 'Energy full!', crow: 'Crows knocked starlight loose!', portalIn: 'Entering next painting…', noEnergy: 'Low energy—gather starlight',
    world: (n) => `Painting ${n}`, shareText: (s, w) => w > 0 ? `I rode and flew through ${w} Van Gogh painting${w === 1 ? '' : 's'} in Swirlstar Courier: ${s} points!` : `I rode into a Van Gogh painting in Swirlstar Courier: ${s} points!`, copied: 'Link copied',
    streak: 'Streak', night: (n) => `Night ${n}`, needStar: 'Gather starlight first, then ride to a dark cottage', firstTip: 'Follow the arrow for starlight, then light cottages'
  }
};
let lang = store.get('lang', (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
const t = (k) => T[lang][k] ?? k;

// ------------------------------------------------------------------ renderer
const stage = $('#stage');
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
function fatal(err) {
  $('#fatal').classList.remove('hidden'); document.querySelector('#loading .spin').style.display = 'none';
  document.querySelector('#loading [data-i="loading"]').style.display = 'none'; document.querySelector('#loading .classic-link').classList.add('now');
  throw err;
}
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: !isMobile || (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' }); }
catch (err) { fatal(err); }
let pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 4000);
// ---- painterly post pass: the whole frame is re-sampled through a field of brush strokes,
// so edges smear along stroke directions and every surface gets impasto ridges.
const post = {
  on: true,
  // 8-bit sRGB target: colour-renderable on every WebGL2 device (no float extensions needed), and the
  // sRGB encoding keeps dark night skies free of banding
  rt: new THREE.WebGLRenderTarget(4, 4, { samples: isMobile ? 0 : 4, type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace }),
  scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat: null
};
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = h > w ? 74 : 58;
  camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio();
  post.rt.setSize(Math.round(w * pr), Math.round(h * pr));
  if (post.mat) post.mat.uniforms.uRes.value.set(w * pr, h * pr);
}
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 250));
onResize();

// ------------------------------------------------------------------ canvas textures
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function jitter(hex, amt) { const [r, g, b] = hexRgb(hex); const l = (rnd() - .5) * amt; const j = () => (rnd() - .5) * amt * .4; return `rgb(${clamp(r + l + j(), 0, 255) | 0},${clamp(g + l + j(), 0, 255) | 0},${clamp(b + l + j(), 0, 255) | 0})`; }
function brush(c, x, y, ang, len, w, col) {
  const dx = Math.cos(ang) * len / 2, dy = Math.sin(ang) * len / 2;
  c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - dx, y - dy); c.quadraticCurveTo(x - dy * .25, y + dx * .25, x + dx, y + dy); c.stroke();
}
function texFrom(cv, repeat) {
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(repeat, repeat); }
  tx.anisotropy = 4; return tx;
}
function strokeTile(cols, n, size, angBase, angVar, lenR, wR, seed) {
  rs = seed; const cv = mkCanvas(size, size), c = cv.getContext('2d'); c.lineCap = 'round';
  c.fillStyle = cols[0]; c.fillRect(0, 0, size, size);
  for (let i = 0; i < n; i++) {
    const x = rnd() * size, y = rnd() * size, a = angBase + rr(-angVar, angVar), col = jitter(pick(cols), 26), l = rr(lenR[0], lenR[1]), w = rr(wR[0], wR[1]);
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) if (Math.abs(x + ox - size / 2) < size * .7 && Math.abs(y + oy - size / 2) < size * .7) brush(c, x + ox, y + oy, a, l, w, col);
  }
  return cv;
}
function glowCanvas(rgb, size = 128, core = 0.25) {
  const cv = mkCanvas(size, size), c = cv.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(core, `rgba(${rgb},.6)`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(0, 0, size, size); return cv;
}
function haloCanvas(size = 256) {
  rs = 42; const cv = mkCanvas(size, size), c = cv.getContext('2d'); c.lineCap = 'round';
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(.12, 'rgba(255,240,170,.9)'); g.addColorStop(.3, 'rgba(255,220,120,.25)'); g.addColorStop(1, 'rgba(255,220,120,0)');
  c.fillStyle = g; c.fillRect(0, 0, size, size);
  for (let k = 1; k <= 4; k++) {
    const r = size * (.1 + k * .085), n = Math.round(r * .45);
    for (let j = 0; j < n; j++) { const a = j / n * TAU + rnd() * .1; brush(c, size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r, a + Math.PI / 2, rr(8, 14), rr(2.5, 4.5), k % 2 ? 'rgba(255,236,150,.85)' : 'rgba(200,225,255,.75)'); }
  }
  return cv;
}
function singleStroke(cols, w = 64, h = 256, seed = 5) {
  rs = seed; const cv = mkCanvas(w, h), c = cv.getContext('2d'); c.lineCap = 'round';
  for (let i = 0; i < 9; i++) { const x = w / 2 + rr(-w * .18, w * .18); c.strokeStyle = jitter(pick(cols), 30); c.lineWidth = rr(w * .14, w * .26); c.beginPath(); c.moveTo(x, h - 4); c.quadraticCurveTo(x + rr(-8, 8), h * .5, w / 2 + rr(-w * .1, w * .1), rr(8, 30)); c.stroke(); }
  return cv;
}

// brush field: R,G = stroke direction, B = ridge profile across the stroke, A = stroke id noise
function brushFieldCanvas(size = 256) {
  rs = 4242; const cv = mkCanvas(size, size), c = cv.getContext('2d'); c.lineCap = 'round';
  c.fillStyle = 'rgb(255,128,128)'; c.fillRect(0, 0, size, size);
  const flow = (x, y) => Math.sin(x / size * TAU * 2 + Math.cos(y / size * TAU * 2) * 1.6) * 1.1 + Math.cos(y / size * TAU) * .6;
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * size, y = rnd() * size, a = flow(x, y) + rr(-.35, .35);
    const len = rr(9, 22), wd = rr(3.5, 7), dx = Math.cos(a) * len / 2, dy = Math.sin(a) * len / 2;
    const r = Math.round((Math.cos(a) * .5 + .5) * 255), g = Math.round((Math.sin(a) * .5 + .5) * 255);
    for (let k = 3; k >= 1; k--) { // ridge: darker edges, lighter centre
      const b = Math.round(70 + (3 - k) * 70 + rr(-20, 20));
      c.strokeStyle = `rgb(${r},${g},${b})`; c.lineWidth = wd * k / 3;
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
        if (Math.abs(x + ox - size / 2) > size * .7 || Math.abs(y + oy - size / 2) > size * .7) continue;
        c.beginPath(); c.moveTo(x + ox - dx, y + oy - dy); c.lineTo(x + ox + dx, y + oy + dy); c.stroke();
      }
    }
  }
  return cv;
}
function initPost() {
  const bt = new THREE.CanvasTexture(brushFieldCanvas()); bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.colorSpace = THREE.NoColorSpace; bt.generateMipmaps = false; bt.minFilter = THREE.LinearFilter;
  post.mat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: post.rt.texture }, tBrush: { value: bt }, uRes: { value: new THREE.Vector2(1, 1) }, uAmt: { value: 1 }, uSat: { value: 1.12 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform sampler2D tScene; uniform sampler2D tBrush; uniform vec2 uRes; uniform float uAmt; uniform float uSat;
      varying vec2 vUv;
      void main(){
        float sc = max(uRes.x, uRes.y) / 1100.0;           // stroke size follows screen size
        vec4 b = texture2D(tBrush, vUv * uRes / (256.0 * max(sc, 0.6)));
        vec2 dir = (b.rg * 2.0 - 1.0);
        vec2 px = 1.0 / uRes * max(sc, 0.6) * uAmt;
        vec2 perp = vec2(-dir.y, dir.x) * (b.b - 0.5) * 2.2;
        vec2 uv = vUv + perp * px;
        vec3 c = texture2D(tScene, uv).rgb * 0.5
               + texture2D(tScene, uv + dir * px * 1.7).rgb * 0.25
               + texture2D(tScene, uv - dir * px * 1.7).rgb * 0.25;
        c *= 0.86 + b.b * 0.28 * uAmt;                       // impasto ridges
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        c = max(mix(vec3(l), c, uSat), 0.0);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  });
  const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post.mat); q.frustumCulled = false; post.scene.add(q);
  onResize();
}
function renderFrame() {
  if (post.on && post.mat) {
    renderer.setRenderTarget(post.rt); renderer.render(scene, camera);
    renderer.setRenderTarget(null); renderer.render(post.scene, post.cam);
  } else renderer.render(scene, camera);
}

const TX = {};
function buildSharedTextures() {
  TX.glowY = texFrom(glowCanvas('255,214,90'));
  TX.glowW = texFrom(glowCanvas('255,248,225'));
  TX.glowB = texFrom(glowCanvas('170,205,255'));
  TX.halo = texFrom(haloCanvas());
  TX.orb = texFrom((() => { const cv = glowCanvas('255,220,110', 128, .18); const c = cv.getContext('2d'); c.fillStyle = '#fffbe6'; c.beginPath(); c.arc(64, 64, 13, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,235,150,.9)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(64, 64, 26, .3, 2.2); c.stroke(); c.beginPath(); c.arc(64, 64, 26, 3.4, 5.3); c.stroke(); return cv; })());
  TX.petal = texFrom((() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(32, 32, 26, 14, .5, 0, TAU); c.fill(); return cv; })());
  TX.blossom = texFrom((() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; c.fillStyle = k % 2 ? '#ffffff' : '#fbe9ee'; c.beginPath(); c.ellipse(32 + Math.cos(a) * 12, 32 + Math.sin(a) * 12, 12, 9, a, 0, TAU); c.fill(); } c.fillStyle = '#d4607a'; c.beginPath(); c.arc(32, 32, 5, 0, TAU); c.fill(); return cv; })());
  TX.sunflower = texFrom((() => { rs = 9; const cv = mkCanvas(128, 128), c = cv.getContext('2d'); c.lineCap = 'round'; for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; brush(c, 64 + Math.cos(a) * 38, 64 + Math.sin(a) * 38, a, 40, 14, jitter('#f6c230', 40)); } c.fillStyle = '#6a3d12'; c.beginPath(); c.arc(64, 64, 26, 0, TAU); c.fill(); for (let i = 0; i < 50; i++) { c.fillStyle = jitter('#3a200a', 40); c.beginPath(); c.arc(64 + rr(-18, 18), 64 + rr(-18, 18), 3, 0, TAU); c.fill(); } return cv; })());
  TX.crow = texFrom((() => { const cv = mkCanvas(128, 64), c = cv.getContext('2d'); c.fillStyle = '#10121f'; c.beginPath(); c.moveTo(64, 40); c.quadraticCurveTo(30, 0, 2, 22); c.quadraticCurveTo(34, 18, 60, 46); c.quadraticCurveTo(94, 18, 126, 22); c.quadraticCurveTo(98, 0, 64, 40); c.fill(); c.beginPath(); c.ellipse(64, 42, 10, 7, 0, 0, TAU); c.fill(); return cv; })());
  TX.beam = texFrom((() => { const cv = mkCanvas(64, 256), c = cv.getContext('2d'); const g = c.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(.5, 'rgba(255,236,170,1)'); g.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 256); const g2 = c.createLinearGradient(0, 0, 0, 256); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g2; c.fillRect(0, 0, 64, 256); return cv; })());
  TX.stroke = texFrom(singleStroke(['#ffffff', '#f0f0f0', '#dddddd']));
  TX.detail = texFrom(strokeTile(['#e4e4e4', '#ffffff', '#cfcfcf', '#f4f4f4', '#bdbdbd'], 900, 256, -.3, .6, [16, 36], [5, 10], 77), 1);
  TX.wall = texFrom(strokeTile(['#e2d2a4', '#d6c290', '#efe0b8', '#c9b27c'], 500, 256, -Math.PI / 2, .3, [10, 22], [4, 7], 11), 1);
  TX.roof = texFrom(strokeTile(['#b8502e', '#c8643a', '#9a3e22', '#d47a4a'], 500, 256, 0, .3, [12, 26], [4, 8], 12), 1);
  TX.roofBlue = texFrom(strokeTile(['#34558f', '#3f66a6', '#2a4578', '#5a7fbf'], 500, 256, 0, .3, [12, 26], [4, 8], 13), 1);
  TX.cypress = texFrom(strokeTile(['#163a2a', '#1f4d33', '#2f6a3e', '#0f2a20', '#45804a'], 700, 256, -Math.PI / 2, .6, [14, 30], [4, 8], 14), 1);
  TX.bark = texFrom(strokeTile(['#4a3424', '#5c4030', '#3a281c', '#6a4a36'], 400, 128, -Math.PI / 2, .2, [10, 22], [3, 6], 15), 1);
  TX.gold = texFrom(strokeTile(['#d9a63a', '#f3d27a', '#b07a24', '#ffe9a0'], 500, 256, 0, 1.2, [10, 22], [4, 7], 16), 1);
  TX.window = texFrom((() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'); c.fillStyle = '#ffd95a'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#ffefa8'; c.fillRect(8, 8, 20, 20); c.fillRect(36, 8, 20, 20); c.fillRect(8, 36, 20, 20); c.fillRect(36, 36, 20, 20); c.strokeStyle = '#7a4c14'; c.lineWidth = 6; c.strokeRect(0, 0, 64, 64); c.beginPath(); c.moveTo(32, 0); c.lineTo(32, 64); c.moveTo(0, 32); c.lineTo(64, 32); c.stroke(); return cv; })());
  TX.windowDark = texFrom((() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'); c.fillStyle = '#1b2550'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#0d1230'; c.lineWidth = 6; c.strokeRect(0, 0, 64, 64); c.beginPath(); c.moveTo(32, 0); c.lineTo(32, 64); c.moveTo(0, 32); c.lineTo(64, 32); c.stroke(); return cv; })());
  TX.facade = texFrom((() => { rs = 21; const cv = mkCanvas(256, 512), c = cv.getContext('2d'); c.lineCap = 'round'; c.fillStyle = '#3a4a8a'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 700; i++) brush(c, rr(0, 256), rr(0, 512), -Math.PI / 2 + rr(-.2, .2), rr(10, 20), rr(3, 6), jitter(pick(['#3a4a8a', '#46529a', '#2f3e7c', '#5a5a96']), 26)); for (let y = 40; y < 470; y += 80) for (let x = 30; x < 230; x += 70) { const lit = rnd() < .5; c.fillStyle = lit ? '#ffd95a' : '#1d2656'; c.fillRect(x, y, 36, 50); c.strokeStyle = '#141a3a'; c.lineWidth = 4; c.strokeRect(x, y, 36, 50); } return cv; })());
  TX.facadeYellow = texFrom((() => { rs = 22; const cv = mkCanvas(256, 512), c = cv.getContext('2d'); c.lineCap = 'round'; c.fillStyle = '#e8b440'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 700; i++) brush(c, rr(0, 256), rr(0, 512), -Math.PI / 2 + rr(-.2, .2), rr(10, 20), rr(3, 6), jitter(pick(['#e8b440', '#f2c85a', '#d49a2a', '#f6d870']), 26)); for (let y = 40; y < 380; y += 80) for (let x = 30; x < 230; x += 70) { c.fillStyle = '#ffeaa0'; c.fillRect(x, y, 36, 50); c.strokeStyle = '#8a5a14'; c.lineWidth = 4; c.strokeRect(x, y, 36, 50); } c.fillStyle = '#2a7a5a'; c.fillRect(0, 420, 256, 92); return cv; })());
  TX.water = texFrom(strokeTile(['#1c3270', '#24408a', '#2e4f9a', '#1a2e6a', '#3b5fa8'], 600, 256, 0, .15, [16, 34], [3, 6], 23), 8);
  TX.ring = texFrom((() => { rs = 31; const cv = mkCanvas(512, 64), c = cv.getContext('2d'); c.lineCap = 'round'; c.fillStyle = '#f2c84a'; c.fillRect(0, 0, 512, 64); for (let i = 0; i < 260; i++) brush(c, rr(0, 512), rr(0, 64), rr(-.2, .2), rr(18, 40), rr(4, 9), jitter(pick(['#ffe27a', '#fff6c4', '#9ec3ec', '#f2b43a', '#ffffff']), 30)); return cv; })());
}

// ------------------------------------------------------------------ painting images
const paintImgs = PAINTINGS.map((p) => {
  const rec = { img: new Image(), ok: false, p: null };
  rec.p = new Promise((res) => { rec.img.onload = () => { rec.ok = rec.done = true; res(true); }; rec.img.onerror = () => { rec.done = true; res(false); }; });
  rec.img.src = `assets/paintings/${p.id}.jpg`;
  return rec;
});

// ------------------------------------------------------------------ world style (3D specifics per painting)
const STYLE = {
  starry: { night: true, fog: '#24407a', fogNear: 120, fogFar: 760, hemi: ['#a8c4ff', '#3a5a70', 2.0], sun: ['#cfe0ff', 1.1, [0.4, 1, 0.3]], hills: 16, ground: ['#1f3a4d', '#28505c', '#33656a', '#173040', '#3f7a74'], grass: ['#6aa59a', '#2f6b66', '#89c2a8', '#1f4d4a'], feature: 'village', houses: 5, crows: false },
  wheat: { night: false, fog: '#5d82b8', fogNear: 140, fogFar: 820, hemi: ['#d0e0ff', '#8a7030', 1.7], sun: ['#fff0c8', 1.4, [0.6, 1, 0.2]], hills: 12, ground: ['#c99a30', '#d9a62e', '#e8c04a', '#b9822a'], grass: ['#f2d468', '#e0b445', '#c98d22', '#f7e07a'], feature: 'wheat', houses: 5, crows: true },
  sunflowers: { night: false, fog: '#bfe0d0', fogNear: 160, fogFar: 900, hemi: ['#fff6d0', '#6a8a30', 1.8], sun: ['#fff4c0', 1.5, [0.3, 1, -0.4]], hills: 14, ground: ['#6d8f2a', '#86a634', '#5a7a22', '#a2b843'], grass: ['#c8d24a', '#8fb03a', '#5f7d22', '#e0d65a'], feature: 'sunflower', houses: 5, crows: false },
  rhone: { night: true, fog: '#1a2c62', fogNear: 110, fogFar: 700, hemi: ['#9fb4ff', '#3a4070', 1.9], sun: ['#ffe2a0', .9, [-0.5, 1, 0.2]], hills: 9, ground: ['#3b3f6b', '#4a4f82', '#2c3058', '#585e95'], grass: ['#8a8fc0', '#5a5f9a', '#f2c24a', '#3b3f6b'], feature: 'river', houses: 5, crows: false },
  cafe: { night: true, fog: '#22307a', fogNear: 110, fogFar: 700, hemi: ['#b0c0ff', '#4a4a70', 1.9], sun: ['#ffe7a8', 1.0, [0.2, 1, 0.5]], hills: 6, ground: ['#4a5a9a', '#5b6cae', '#3b4a86', '#7a74a8'], grass: ['#8a96d0', '#5b6cae', '#e0b44a', '#3b4a86'], feature: 'cafe', houses: 5, crows: false },
  almond: { night: false, fog: '#9dd3cf', fogNear: 150, fogFar: 880, hemi: ['#f0fff8', '#6a9a80', 1.8], sun: ['#ffffff', 1.3, [0.3, 1, 0.3]], hills: 13, ground: ['#7fb59a', '#93c4a2', '#6aa088', '#a8d1aa'], grass: ['#d8f0d0', '#a8d1aa', '#5d8f78', '#ffffff'], feature: 'almond', houses: 5, crows: false }
};

// ------------------------------------------------------------------ noise & terrain
let seedN = 1;
function hash2(a, b) { let n = Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(seedN, 1442695041); n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967295; }
function vnoise(x, z) { const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi; const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf); return lerp(lerp(hash2(xi, zi), hash2(xi + 1, zi), u), lerp(hash2(xi, zi + 1), hash2(xi + 1, zi + 1), u), v); }
function fbm(x, z) { return vnoise(x, z) * .55 + vnoise(x * 2.1, z * 2.1) * .3 + vnoise(x * 4.3, z * 4.3) * .15; }
const WORLD_R = 360;
let W = null; // current world
function riverZ(x) { return 70 + Math.sin(x / 110) * 45; }
function height(x, z) {
  const st = W ? W.st : STYLE.starry;
  const r = Math.hypot(x, z);
  let h = (fbm(x / 95, z / 95) - .5) * 2 * st.hills + (vnoise(x / 22, z / 22) - .5) * 2.2;
  h *= smooth(10, 70, r);
  if (r > WORLD_R - 40) { const e = r - (WORLD_R - 40); h += Math.min(e * e * 0.03, 26) + (vnoise(x / 40, z / 40) - .5) * 10 * smooth(0, 60, e); }
  if (st.feature === 'river') { const d = Math.abs(z - riverZ(x)); if (d < 26) h = lerp(h, -3.2, 1 - smooth(10, 26, d)); }
  if (st.feature === 'cafe') { h *= 0.6; }
  return h;
}
function waterAt(x, z) { return W && W.st.feature === 'river' && Math.abs(z - riverZ(x)) < 14; }

// ------------------------------------------------------------------ geometry helpers
function mergeGeos(list) {
  // list of [geometry, matrix?, color?]
  const pos = [], nor = [], uv = [], col = [];
  for (const [g0, m, c] of list) {
    const g = g0.index ? g0.toNonIndexed() : g0.clone();
    if (m) g.applyMatrix4(m);
    const p = g.attributes.position.array, n = g.attributes.normal.array, u = g.attributes.uv ? g.attributes.uv.array : null;
    for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    for (let i = 0; i < p.length / 3; i++) { uv.push(u ? u[i * 2] : 0, u ? u[i * 2 + 1] : 0); const cc = c || [1, 1, 1]; col.push(cc[0], cc[1], cc[2]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sy) => { const m = new THREE.Matrix4(); m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(s, sy ?? s, s)); return m; };
const hex3 = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

const windUniform = { value: 0 };
function addWind(mat, amp = 0.25) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windUniform;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sw = sin(uTime * 1.7 + ip.x * 0.11 + ip.z * 0.07) * ${amp.toFixed(2)} * uv.y;
      transformed.x += sw; transformed.z += sw * 0.6;`);
  };
  return mat;
}

// ground: a seamless tile of directional strokes in the painting's palette, flowing like Van Gogh's fields
function groundCanvas(cols, seed, swirl, size = 1024) {
  rs = seed; const cv = mkCanvas(size, size), c = cv.getContext('2d'); c.lineCap = 'round';
  c.fillStyle = cols[0]; c.fillRect(0, 0, size, size);
  const fl = (x, y) => { const u = x / size * TAU, v = y / size * TAU; return Math.sin(u * 2 + Math.cos(v) * 1.5) * (.5 + swirl) + Math.sin(v * 3 + u) * swirl * .8 + Math.cos(u + v * 2) * .3; };
  const n = isMobile ? 6500 : 9000;
  for (let i = 0; i < n; i++) {
    const x = rnd() * size, y = rnd() * size, a = fl(x, y) + rr(-.25, .25), col = jitter(pick(cols), 30), l = rr(26, 58), w = rr(7, 14);
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) if (Math.abs(x + ox - size / 2) < size * .56 && Math.abs(y + oy - size / 2) < size * .56) brush(c, x + ox, y + oy, a, l, w, col);
  }
  // thin light accents on top, like dry-brush highlights
  for (let i = 0; i < n / 6; i++) { const x = rnd() * size, y = rnd() * size; brush(c, x, y, fl(x, y), rr(14, 30), rr(2, 4), 'rgba(255,255,240,.28)'); }
  return cv;
}
function sampleSkyBottom(i) {
  const p = PAINTINGS[i], rec = paintImgs[i];
  try {
    if (p.sky && rec.ok) {
      const cv = mkCanvas(32, 4), c = cv.getContext('2d'), im = rec.img, [fx0, , fx1, fy1] = p.sky;
      const sy = im.naturalHeight * fy1;
      c.drawImage(im, im.naturalWidth * fx0, sy - im.naturalHeight * .06, im.naturalWidth * (fx1 - fx0), im.naturalHeight * .06, 0, 0, 32, 4);
      const d = c.getImageData(0, 0, 32, 4).data; let r = 0, g = 0, b = 0; for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; }
      const n = d.length / 4; return new THREE.Color(`rgb(${(r / n) | 0},${(g / n) | 0},${(b / n) | 0})`);
    }
  } catch (e) { /* tainted canvas etc: fall back */ }
  return new THREE.Color(p.pal.sky[p.pal.sky.length - 1]);
}

// ------------------------------------------------------------------ sky
function proceduralSkyCanvas(p, seed) {
  rs = seed;
  const w = 2048, h = 1024, cv = mkCanvas(w, h), c = cv.getContext('2d'); c.lineCap = 'round';
  const pal = p.pal.sky; const g = c.createLinearGradient(0, 0, 0, h); pal.forEach((col, i) => g.addColorStop(i / (pal.length - 1), col)); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const vort = []; for (let i = 0; i < 4; i++) vort.push({ x: rr(0, w), y: rr(h * .1, h * .5), r: rr(90, 170), dir: rnd() < .5 ? 1 : -1 });
  const ang = (x, y) => { let vx = 1, vy = Math.sin(x / w * TAU * 3 + y * .01) * .45; for (const v of vort) { let dx = x - v.x; dx -= Math.round(dx / w) * w; const dy = y - v.y; const ww = Math.exp(-(dx * dx + dy * dy) / (v.r * v.r)) * 2.4; const a = Math.atan2(dy, dx) + v.dir * Math.PI / 2; vx += Math.cos(a) * ww; vy += Math.sin(a) * ww; } return Math.atan2(vy, vx); };
  const n = 16000;
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, tt = y / h;
    const col = rnd() < .07 ? pick(p.pal.accent) : pal[clamp(Math.floor(tt * pal.length + (rnd() - .5) * 1.8), 0, pal.length - 1)];
    const jc = jitter(col, 24), a = ang(x, y), l = rr(14, 34), lw = rr(4, 8);
    for (const ox of [0, -w, w]) if (x + ox > -40 && x + ox < w + 40) brush(c, x + ox, y, a, l, lw, jc);
  }
  for (const v of vort) for (let k = 0; k < 3; k++) { const rad = v.r * (.35 + k * .22), m = Math.round(rad * .55); for (let j = 0; j < m; j++) { const a0 = j / m * TAU; const jc = jitter(pick(p.pal.accent), 20); for (const ox of [0, -w, w]) brush(c, v.x + ox + Math.cos(a0) * rad, v.y + Math.sin(a0) * rad * .7, a0 + Math.PI / 2, rr(12, 22), rr(3, 5), jc); } }
  return cv;
}
function buildSky(i) {
  const p = PAINTINGS[i], rec = paintImgs[i];
  const R = 1500, H = 1500;
  const geo = new THREE.CylinderGeometry(R, R, H, 64, 1, true);
  let mat;
  if (p.sky && rec.ok) {
    // make the painting's sky band tile seamlessly: cross-fade its right edge into its left edge
    const [fx0, fy0, fx1, fy1] = p.sky, im = rec.img;
    const sw = im.naturalWidth * (fx1 - fx0), sh = im.naturalHeight * (fy1 - fy0), sc = Math.min(1, 2048 / sw);
    const cw = Math.round(sw * sc), ch = Math.round(sh * sc), band = Math.round(cw * .14);
    const cv = mkCanvas(cw - band, ch), c = cv.getContext('2d');
    c.drawImage(im, im.naturalWidth * fx0, im.naturalHeight * fy0, sw, sh, 0, 0, cw, ch);
    const tmp = mkCanvas(band, ch), tc = tmp.getContext('2d');
    tc.drawImage(im, im.naturalWidth * fx0 + sw * (cw - band) / cw, im.naturalHeight * fy0, sw * band / cw, sh, 0, 0, band, ch);
    tc.globalCompositeOperation = 'destination-in'; const gr = tc.createLinearGradient(0, 0, band, 0); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); tc.fillStyle = gr; tc.fillRect(0, 0, band, ch);
    c.drawImage(tmp, 0, 0);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.ClampToEdgeWrapping;
    const aspect = cv.width / cv.height, circ = TAU * R, panelW = H * aspect;
    const rep = Math.max(2, Math.round(circ / panelW));
    tx.repeat.set(rep, 1);
    tx.anisotropy = 4; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
    mat = new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false, depthWrite: false });
  } else {
    const tx = texFrom(proceduralSkyCanvas(p, 500 + i * 13)); tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(3, 1);
    mat = new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false, depthWrite: false });
  }
  const sky = new THREE.Mesh(geo, mat); sky.position.y = H / 2 - 260; sky.renderOrder = -10;
  const capCol = new THREE.Color(p.pal.sky[0]);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ color: capCol, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  cap.rotation.x = Math.PI / 2; cap.position.y = H - 262; cap.renderOrder = -10;
  // horizon haze: blends the painted backdrop into the fogged far terrain so there is no seam
  const hz = mkCanvas(4, 128), hc2 = hz.getContext('2d'), hg = hc2.createLinearGradient(0, 0, 0, 128);
  hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(.55, 'rgba(255,255,255,.55)'); hg.addColorStop(.8, 'rgba(255,255,255,.95)'); hg.addColorStop(1, 'rgba(255,255,255,1)');
  hc2.fillStyle = hg; hc2.fillRect(0, 0, 4, 128);
  const hzt = new THREE.CanvasTexture(hz);
  const haze = new THREE.Mesh(new THREE.CylinderGeometry(R * .62, R * .62, 220, 48, 1, true), new THREE.MeshBasicMaterial({ map: hzt, color: scene.fog.color, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  haze.position.y = 40; haze.renderOrder = -6;
  const g = new THREE.Group(); g.add(sky, cap, haze); return g;
}

// ------------------------------------------------------------------ world builder
function disposeGroup(obj) {
  obj.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { for (const k in m) { const v = m[k]; if (v && v.isTexture && !Object.values(TX).includes(v)) v.dispose(); } m.dispose(); }); } });
}

function buildWorld(idx, night) {
  const i = idx % NZ, p = PAINTINGS[i], st = STYLE[p.id];
  seedN = 1000 + idx * 97; rs = 7000 + idx * 131;
  const w = { idx, i, p, st, group: new THREE.Group(), colliders: [], houses: [], stars: null, starData: [], rings: [], crows: [], portal: null, anim: [] };
  W = w;
  const G = w.group;
  // lights & fog
  const fogC = new THREE.Color(st.fog).lerp(sampleSkyBottom(i), .7);
  scene.fog = new THREE.Fog(fogC, st.fogNear, st.fogFar);
  renderer.setClearColor(fogC);
  w.trailCol = st.night ? [.7, .85, 1] : [1, .86, .5];
  const hemi = new THREE.HemisphereLight(st.hemi[0], st.hemi[1], st.hemi[2]); G.add(hemi);
  const sun = new THREE.DirectionalLight(st.sun[0], st.sun[1]); sun.position.set(...st.sun[2]).multiplyScalar(100); G.add(sun);
  G.add(buildSky(i));

  // terrain
  const SIZE = 1000, SEG = isMobile ? 120 : 160;
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
  const pa = tg.attributes.position, cols = new Float32Array(pa.count * 3);
  const gc = st.ground.map((h) => new THREE.Color(h)), white = new THREE.Color(1, 1, 1);
  for (let k = 0; k < pa.count; k++) {
    const x = pa.getX(k), z = pa.getZ(k), y = height(x, z); pa.setY(k, y);
    const n = vnoise(x / 30 + 50, z / 30), c = gc[Math.floor(n * gc.length) % gc.length].clone().lerp(gc[(Math.floor(n * gc.length) + 1) % gc.length], (n * gc.length) % 1);
    c.lerp(white, .45);
    const shade = 0.88 + vnoise(x / 9, z / 9) * 0.26;
    cols[k * 3] = c.r * shade * 1.25; cols[k * 3 + 1] = c.g * shade * 1.25; cols[k * 3 + 2] = c.b * shade * 1.25;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); tg.computeVertexNormals();
  const gtex = texFrom(groundCanvas(st.ground.concat(st.grass.slice(0, 2)), 77 + i, st.night ? .9 : .5), 1); gtex.repeat.set(9, 9); gtex.anisotropy = 8;
  const gmat = new THREE.MeshLambertMaterial({ map: gtex, vertexColors: true });
  gmat.onBeforeCompile = (sh) => {
    sh.uniforms.tDetail = { value: TX.detail };
    sh.fragmentShader = 'uniform sampler2D tDetail;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= mix(1.0, texture2D(tDetail, vMapUv * 14.0).r * 1.22, 0.6);`);
  };
  const terrain = new THREE.Mesh(tg, gmat);
  G.add(terrain);

  // water
  if (st.feature === 'river') {
    const wg = new THREE.PlaneGeometry(1000, 30, 200, 1); wg.rotateX(-Math.PI / 2);
    const wp = wg.attributes.position; for (let k = 0; k < wp.count; k++) { const x = wp.getX(k); wp.setZ(k, wp.getZ(k) + riverZ(x)); wp.setY(k, -1.4); }
    const wt = TX.water.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(40, 1.5);
    const water = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ map: wt, color: '#9ab0ff' })); G.add(water);
    w.anim.push((dt) => { wt.offset.x += dt * 0.02; });
  }

  // places for houses (spread around center)
  const housePos = [];
  const nH = st.houses;
  const baseA = rr(0, TAU);
  for (let k = 0; k < nH; k++) {
    let a = baseA + k / nH * TAU + rr(-.3, .3), r = rr(110, 250), x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (st.feature === 'river') { let tries = 0; while (Math.abs(z - riverZ(x)) < 34 && tries++ < 20) { r = rr(90, 260); x = Math.cos(a) * r; z = Math.sin(a) * r; } }
    housePos.push([x, z]);
  }
  const portalA = baseA + Math.PI / nH; const portalPos = [Math.cos(portalA) * 60, Math.sin(portalA) * 60];
  const nearSpecial = (x, z, d) => housePos.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < d) || Math.hypot(x, z) < 26 || Math.hypot(x - portalPos[0], z - portalPos[1]) < d;

  // ---- brush grass (instanced)
  {
    const N = isMobile ? 2600 : 4200;
    const geo = new THREE.PlaneGeometry(.45, 1.3); geo.translate(0, .65, 0);
    const mat = addWind(new THREE.MeshLambertMaterial({ map: TX.stroke, alphaTest: .45, side: THREE.DoubleSide }), .2);
    const im = new THREE.InstancedMesh(geo, mat, N); const m = new THREE.Matrix4(), c = new THREE.Color();
    for (let k = 0; k < N; k++) {
      const r = Math.sqrt(rnd()) * 300, a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (waterAt(x, z)) { m.makeScale(0, 0, 0); im.setMatrixAt(k, m); continue; }
      const s = rr(.7, 1.6); m.compose(new THREE.Vector3(x, height(x, z) - .1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rr(0, TAU), rr(-.2, .2))), new THREE.Vector3(s, s * rr(.8, 1.4), s));
      im.setMatrixAt(k, m); im.setColorAt(k, c.set(pick(st.grass)));
    }
    G.add(im);
  }

  // ---- feature-specific scenery
  const cypressGeo = (() => {
    const pts = []; for (let k = 0; k <= 12; k++) { const tt = k / 12; pts.push(new THREE.Vector2(Math.sin(Math.PI * (0.08 + tt * .92)) * (1 - tt * .55) * 2.2 + (k === 12 ? 0 : 0), tt * 22)); }
    pts[12].x = 0; return new THREE.LatheGeometry(pts, 9);
  })();
  const addCypresses = (n, minR, maxR) => {
    const mat = addWind(new THREE.MeshLambertMaterial({ map: TX.cypress }), .02);
    const im = new THREE.InstancedMesh(cypressGeo, mat, n); const m = new THREE.Matrix4();
    for (let k = 0; k < n; k++) {
      let x, z, tries = 0; do { const r = rr(minR, maxR), a = rr(0, TAU); x = Math.cos(a) * r; z = Math.sin(a) * r; } while ((nearSpecial(x, z, 22) || waterAt(x, z)) && tries++ < 30);
      const s = rr(.8, 1.5); m.compose(new THREE.Vector3(x, height(x, z) - .5, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.05, .05), rr(0, TAU), rr(-.05, .05))), new THREE.Vector3(s, s * rr(.9, 1.3), s));
      im.setMatrixAt(k, m); w.colliders.push({ x, z, r: 2.4 * s });
    }
    G.add(im);
  };
  const addFarVillage = (n) => {
    const parts = [];
    for (let k = 0; k < n; k++) {
      const a = rr(0, TAU), r = rr(280, 330), x = Math.cos(a) * r, z = Math.sin(a) * r, y = height(x, z);
      const sx = rr(4, 7), sy = rr(3, 5);
      parts.push([new THREE.BoxGeometry(sx, sy, sx * .8), M4(x, y + sy / 2, z, 0, a, 0), hex3(pick(['#3a4f7a', '#4a5f8a', '#2f4470']))]);
      parts.push([new THREE.ConeGeometry(sx * .8, sy * .8, 4), M4(x, y + sy + sy * .4, z, 0, a + Math.PI / 4, 0), hex3('#24365e')]);
      if (rnd() < .7) parts.push([new THREE.PlaneGeometry(1, 1.2), M4(x + Math.cos(a) * -sx * .45, y + sy * .55, z + Math.sin(a) * -sx * .45, 0, -a - Math.PI / 2, 0), hex3('#ffd95a')]);
    }
    const mesh = new THREE.Mesh(mergeGeos(parts), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#1a1a10', side: THREE.DoubleSide }));
    G.add(mesh);
  };
  if (st.feature === 'village') { addCypresses(16, 40, 300); addFarVillage(40); }
  if (st.feature === 'wheat') {
    addCypresses(4, 150, 300);
    const N = isMobile ? 5000 : 8000;
    const geo = new THREE.PlaneGeometry(.9, 2.6); geo.translate(0, 1.3, 0);
    const mat = addWind(new THREE.MeshLambertMaterial({ map: TX.stroke, alphaTest: .45, side: THREE.DoubleSide }), .45);
    const im = new THREE.InstancedMesh(geo, mat, N); const m = new THREE.Matrix4(), c = new THREE.Color();
    let k = 0;
    while (k < N) {
      const r = Math.sqrt(rnd()) * 320, a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (vnoise(x / 40 + 9, z / 40) < .42 || nearSpecial(x, z, 14)) { if (rnd() < .02) { m.makeScale(0, 0, 0); im.setMatrixAt(k++, m); } continue; }
      const s = rr(.8, 1.3); m.compose(new THREE.Vector3(x, height(x, z) - .1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rr(0, TAU), rr(-.15, .15))), new THREE.Vector3(s, s, s));
      im.setMatrixAt(k, m); im.setColorAt(k, c.set(pick(['#f2d468', '#e0b445', '#f6dc6a', '#d6a83a', '#c98d22']))); k++;
    }
    G.add(im);
  }
  if (st.feature === 'sunflower') {
    addCypresses(5, 160, 300);
    const N = isMobile ? 700 : 1100;
    const stemG = new THREE.CylinderGeometry(.06, .08, 2.2, 5); stemG.translate(0, 1.1, 0);
    const headG = new THREE.CircleGeometry(.75, 14); headG.translate(0, 0, .05);
    const stems = new THREE.InstancedMesh(stemG, new THREE.MeshLambertMaterial({ color: '#4f7d32' }), N);
    const heads = new THREE.InstancedMesh(headG, new THREE.MeshLambertMaterial({ map: TX.sunflower, alphaTest: .3, side: THREE.DoubleSide }), N);
    const m = new THREE.Matrix4(); let k = 0;
    while (k < N) {
      const r = Math.sqrt(rnd()) * 300, a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (vnoise(x / 35 + 3, z / 35) < .45 || nearSpecial(x, z, 12)) continue;
      const s = rr(.8, 1.4), y = height(x, z);
      m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); stems.setMatrixAt(k, m);
      m.compose(new THREE.Vector3(x, y + 2.2 * s, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-.3, .1), 0.6 + rr(-.4, .4), 0)), new THREE.Vector3(s, s, s)); heads.setMatrixAt(k, m); k++;
    }
    G.add(stems, heads);
    // giant vase landmark
    const vase = new THREE.Group();
    const vg = new THREE.LatheGeometry([0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => new THREE.Vector2(3 + Math.sin(k / 8 * Math.PI) * 2.2 - (k > 6 ? .8 : 0), k * 1.2)), 16);
    vase.add(new THREE.Mesh(vg, new THREE.MeshLambertMaterial({ map: TX.gold, color: '#f0c050' })));
    for (let k = 0; k < 9; k++) { const h = new THREE.Mesh(new THREE.CircleGeometry(2.4, 18), new THREE.MeshLambertMaterial({ map: TX.sunflower, alphaTest: .3, side: THREE.DoubleSide })); const a = k / 9 * TAU; h.position.set(Math.cos(a) * 3.2, 12 + rr(0, 5), Math.sin(a) * 3.2); h.lookAt(Math.cos(a) * 20, 14 + rr(-4, 8), Math.sin(a) * 20); vase.add(h); }
    const vx = -portalPos[0] * .5, vz = -portalPos[1] * .5; vase.position.set(vx, height(vx, vz), vz); G.add(vase); w.colliders.push({ x: vx, z: vz, r: 5.5 });
  }
  const addLamp = (x, z, refl) => {
    const y = height(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 5, 6), new THREE.MeshLambertMaterial({ color: '#1a2040' })); pole.position.set(x, y + 2.5, z);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.7, .8, .7), new THREE.MeshBasicMaterial({ color: '#ffe27a' })); lamp.position.set(x, y + 5.2, z);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .9 })); glow.scale.set(7, 7, 1); glow.position.copy(lamp.position);
    G.add(pole, lamp, glow); w.colliders.push({ x, z, r: .6 });
    if (refl) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 14), new THREE.MeshBasicMaterial({ map: TX.beam, color: '#ffd060', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.rotation.x = -Math.PI / 2; s.position.set(x, -1.3, refl); G.add(s); }
  };
  if (st.feature === 'river') {
    addCypresses(6, 160, 300); addFarVillage(30);
    for (let x = -300; x <= 300; x += 26) { const zc = riverZ(x); addLamp(x, zc - 17, zc - 6); if (Math.abs(x) % 52 === 0) addLamp(x + 13, zc + 17, zc + 6); }
  }
  if (st.feature === 'cafe') {
    // ring of facades forming streets
    const parts = [], partsY = [];
    for (let k = 0; k < 34; k++) {
      const a = k / 34 * TAU + rr(-.03, .03), r = k % 2 ? rr(150, 175) : rr(300, 320);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (nearSpecial(x, z, 26)) continue;
      const wdt = rr(14, 22), hgt = rr(16, 30), y = height(x, z);
      const yellow = rnd() < .3;
      (yellow ? partsY : parts).push([new THREE.BoxGeometry(wdt, hgt, 10), M4(x, y + hgt / 2 - 1, z, 0, -a + Math.PI / 2, 0), [1, 1, 1]]);
      w.colliders.push({ x, z, r: wdt * .55 });
      if (yellow) { const aw = new THREE.Mesh(new THREE.BoxGeometry(wdt + 2, .4, 5), new THREE.MeshLambertMaterial({ color: '#f6d24a', emissive: '#5a4000' })); aw.position.set(x - Math.cos(a) * 6, y + 5, z - Math.sin(a) * 6); aw.rotation.y = -a + Math.PI / 2; G.add(aw); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 })); gl.scale.set(22, 14, 1); gl.position.set(x - Math.cos(a) * 9, y + 3, z - Math.sin(a) * 9); G.add(gl); }
    }
    if (parts.length) G.add(new THREE.Mesh(mergeGeos(parts), new THREE.MeshLambertMaterial({ map: TX.facade, emissive: '#101030' })));
    if (partsY.length) G.add(new THREE.Mesh(mergeGeos(partsY), new THREE.MeshLambertMaterial({ map: TX.facadeYellow, emissive: '#3a2a00' })));
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, r = 120; addLamp(Math.cos(a) * r, Math.sin(a) * r, 0); }
    // café tables near center
    for (let k = 0; k < 10; k++) { const a = rr(0, TAU), r = rr(30, 50), x = Math.cos(a) * r, z = Math.sin(a) * r; if (nearSpecial(x, z, 10)) continue; const tb = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .12, 10), new THREE.MeshLambertMaterial({ color: '#e8e0c8' })); tb.position.set(x, height(x, z) + 1.1, z); const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.1, 5), new THREE.MeshLambertMaterial({ color: '#2a2a40' })); leg.position.set(x, height(x, z) + .55, z); G.add(tb, leg); }
  }
  if (st.feature === 'almond') {
    const branchParts = [], blossomPts = [];
    const growTree = (bx, bz) => {
      const by = height(bx, bz);
      const rec = (x, y, z, dir, len, rad, depth) => {
        const end = new THREE.Vector3(x, y, z).addScaledVector(dir, len);
        const mid = new THREE.Vector3(x, y, z).addScaledVector(dir, len / 2);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
        branchParts.push([new THREE.CylinderGeometry(rad * .7, rad, len, 5), m, [1, 1, 1]]);
        if (depth === 0 || len < 1.2) { for (let k = 0; k < 14; k++) blossomPts.push(end.x + rr(-1.4, 1.4), end.y + rr(-1, 1.2), end.z + rr(-1.4, 1.4)); return; }
        const nb = 2 + (rnd() < .5 ? 1 : 0);
        for (let k = 0; k < nb; k++) { const d = dir.clone().add(new THREE.Vector3(rr(-.8, .8), rr(-.1, .5), rr(-.8, .8))).normalize(); rec(end.x, end.y, end.z, d, len * rr(.62, .78), rad * .65, depth - 1); }
      };
      rec(bx, by - .3, bz, new THREE.Vector3(rr(-.1, .1), 1, rr(-.1, .1)).normalize(), rr(4, 6), .55, 4);
      w.colliders.push({ x: bx, z: bz, r: 1 });
    };
    let n = 0, tries = 0; while (n < 26 && tries++ < 300) { const r = rr(30, 300), a = rr(0, TAU), x = Math.cos(a) * r, z = Math.sin(a) * r; if (nearSpecial(x, z, 16)) continue; growTree(x, z); n++; }
    G.add(new THREE.Mesh(mergeGeos(branchParts), new THREE.MeshLambertMaterial({ map: TX.bark, color: '#8a6a5a' })));
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(blossomPts, 3));
    G.add(new THREE.Points(bg, new THREE.PointsMaterial({ map: TX.blossom, size: 1.1, sizeAttenuation: true, transparent: true, alphaTest: .35, depthWrite: true })));
  }

  // ---- big sky stars (halo sprites) for night paintings
  if (st.night) {
    const n = p.id === 'rhone' ? 7 : 9;
    for (let k = 0; k < n; k++) {
      const a = p.id === 'rhone' ? (-0.6 + k * 0.12) : rr(0, TAU), el = p.id === 'rhone' ? (0.35 + [0, .05, .02, .08, .14, .2, .22][k]) : rr(.25, .7);
      const d = 1100, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: .9 }));
      s.position.set(Math.cos(a) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(a) * Math.cos(el) * d);
      const sc = rr(70, 130); s.scale.set(sc, sc, 1); s.renderOrder = -5; G.add(s);
      const ph = rr(0, TAU); w.anim.push((dt, tm) => { s.material.rotation = tm * .15 + ph; s.material.opacity = .75 + Math.sin(tm * 2 + ph) * .2; });
    }
  }

  // ---- houses
  for (const [x, z] of housePos) {
    const y = height(x, z), g = new THREE.Group();
    const roofTex = rnd() < .5 ? TX.roof : TX.roofBlue;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 7), new THREE.MeshLambertMaterial({ map: TX.wall })); body.position.y = 3;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 4.4, 4), new THREE.MeshLambertMaterial({ map: roofTex })); roof.position.y = 8.2; roof.rotation.y = Math.PI / 4;
    const chim = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 1), new THREE.MeshLambertMaterial({ color: '#6a4a3a' })); chim.position.set(2, 9, 1.2);
    const winMat = new THREE.MeshBasicMaterial({ map: TX.windowDark });
    const wins = [];
    for (const [wx, wy, wz, ry] of [[-2, 3.4, 3.52, 0], [2, 3.4, 3.52, 0], [-2, 3.4, -3.52, Math.PI], [2, 3.4, -3.52, Math.PI], [4.02, 3.4, 0, Math.PI / 2], [-4.02, 3.4, 0, -Math.PI / 2]]) { const wm = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.8), winMat); wm.position.set(wx, wy, wz); wm.rotation.y = ry; g.add(wm); wins.push(wm); }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.6), new THREE.MeshLambertMaterial({ color: '#3a2418' })); door.position.set(0, 1.3, 3.53);
    g.add(body, roof, chim, door);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.set(26, 20, 1); glow.position.y = 4; g.add(glow);
    const beacon = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 60), new THREE.MeshBasicMaterial({ map: TX.beam, color: '#ffe8a0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beacon.position.y = 36; g.add(beacon);
    const beacon2 = beacon.clone(); beacon2.rotation.y = Math.PI / 2; g.add(beacon2);
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); star.scale.set(6, 6, 1); star.position.y = 14; g.add(star);
    g.position.set(x, y - .2, z); g.rotation.y = Math.atan2(-x, -z); // face center
    G.add(g);
    const hs = { x, z, lit: false, g, wins, winMat, glow, beacon: [beacon, beacon2], star };
    w.houses.push(hs); w.colliders.push({ x, z, r: 5.2 });
  }

  // ---- starlight orbs (Points) & rings
  const sp = [];
  const addStar = (x, y, z) => { sp.push(x, y, z); w.starData.push({ x, y, z, by: y, alive: true, ph: rnd() * TAU }); };
  // trails from center toward each house
  for (const [hx, hz] of housePos) {
    const n = 7; for (let k = 1; k <= n; k++) { const tt = k / (n + 2), x = hx * tt + rr(-3, 3), z = hz * tt + rr(-3, 3); if (waterAt(x, z)) continue; addStar(x, height(x, z) + 1.6, z); }
  }
  // scattered clusters
  for (let c = 0; c < 10; c++) { const r = rr(40, 300), a = rr(0, TAU), cx = Math.cos(a) * r, cz = Math.sin(a) * r; for (let k = 0; k < 5; k++) { const x = cx + Math.cos(k / 5 * TAU) * 4, z = cz + Math.sin(k / 5 * TAU) * 4; if (waterAt(x, z)) continue; addStar(x, height(x, z) + 1.6, z); } }
  // sky rings route: loop around the world at altitude
  const nR = 9, ringAlt = 34, ringR = 170;
  for (let k = 0; k < nR; k++) {
    const a = baseA + k / nR * TAU + .3, x = Math.cos(a) * ringR, z = Math.sin(a) * ringR, y = Math.max(height(x, z), 0) + ringAlt + Math.sin(k * 1.7) * 14;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6, .7, 8, 40), new THREE.MeshBasicMaterial({ map: TX.ring, color: '#ffffff' }));
    ring.position.set(x, y, z); ring.rotation.y = -a; // ring plane faces tangent direction
    G.add(ring);
    const hal = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .5 })); hal.scale.set(18, 18, 1); hal.position.copy(ring.position); G.add(hal);
    w.rings.push({ mesh: ring, hal, x, y, z, a, done: false });
    // aerial stars between rings
    const a2 = a + TAU / nR / 2; for (let j = -1; j <= 1; j++) { const aa = a2 + j * .03; addStar(Math.cos(aa) * ringR, y + 4, Math.sin(aa) * ringR); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  w.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: TX.orb, size: 3.2, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  G.add(w.stars);

  // ---- crows
  if (st.crows) {
    const mat = new THREE.MeshBasicMaterial({ map: TX.crow, transparent: true, alphaTest: .3, side: THREE.DoubleSide });
    for (let f = 0; f < 3; f++) {
      const cx = rr(-180, 180), cz = rr(-180, 180), rad = rr(25, 45), alt = rr(4, 9);
      for (let k = 0; k < 6; k++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), mat); G.add(m);
        w.crows.push({ m, cx, cz, rad: rad + rr(-5, 5), alt: alt + rr(-1, 2), ph: k / 6 * TAU + rr(0, .4), sp: rr(.35, .5) * (f % 2 ? 1 : -1), cool: 0 });
      }
    }
  }

  // ---- portal (hidden until all lit)
  {
    const g = new THREE.Group();
    const nextI = (idx + 1) % NZ, rec = paintImgs[nextI];
    const fw = 14, fh = 10;
    const frameMat = new THREE.MeshLambertMaterial({ map: TX.gold, emissive: '#5a3a00' });
    for (const [bx, by, bw, bh] of [[0, fh + .9, fw + 3.6, 1.8], [0, -.9, fw + 3.6, 1.8], [-(fw / 2 + .9), fh / 2, 1.8, fh + 3.6], [(fw / 2 + .9), fh / 2, 1.8, fh + 3.6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 1.4), frameMat); b.position.set(bx, by, 0); g.add(b); }
    let pm;
    if (rec.ok) { const tx = new THREE.Texture(rec.img); tx.needsUpdate = true; tx.colorSpace = THREE.SRGBColorSpace; pm = new THREE.MeshBasicMaterial({ map: tx, side: THREE.DoubleSide, fog: false }); }
    else pm = new THREE.MeshBasicMaterial({ map: texFrom(proceduralSkyCanvas(PAINTINGS[nextI], 99)), side: THREE.DoubleSide, fog: false });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), pm); pic.position.y = fh / 2; g.add(pic);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowW, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .6 })); glow.scale.set(40, 30, 1); glow.position.y = fh / 2; g.add(glow);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(8, 200), new THREE.MeshBasicMaterial({ map: TX.beam, color: '#fff2c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 100; g.add(beam);
    const beam2 = beam.clone(); beam2.rotation.y = Math.PI / 2; g.add(beam2);
    const [px, pz] = portalPos; g.position.set(px, height(px, pz) + 1.2, pz); g.rotation.y = Math.atan2(px, pz); // face outward from center
    g.visible = false; g.scale.setScalar(.01); G.add(g);
    w.portal = { g, x: px, z: pz, open: false, nextI, pic };
  }

  // ---- ambient particles (petals / fireflies)
  {
    const N = 220, pos = new Float32Array(N * 3);
    for (let k = 0; k < N; k++) { pos[k * 3] = rr(-80, 80); pos[k * 3 + 1] = rr(0, 40); pos[k * 3 + 2] = rr(-80, 80); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const day = !st.night;
    const mat = new THREE.PointsMaterial({ map: p.id === 'almond' ? TX.blossom : day ? TX.petal : TX.glowY, size: p.id === 'almond' ? .6 : day ? .35 : .9, color: p.id === 'sunflowers' ? '#ffd040' : '#ffffff', transparent: true, depthWrite: false, blending: day ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: day && p.id !== 'almond' ? .8 : 1 });
    const pts = new THREE.Points(g, mat); G.add(pts);
    w.ambient = { pts, pos, N, day };
  }
  scene.add(G);
  return w;
}

// ------------------------------------------------------------------ rider
function buildRider() {
  const g = new THREE.Group(), body = new THREE.Group();
  const toon = (c) => new THREE.MeshToonMaterial({ color: c, emissive: c, emissiveIntensity: .28 });
  const ink = toon('#16203f');
  const wheel = (z) => { const wg = new THREE.Group(); const tire = new THREE.Mesh(new THREE.TorusGeometry(.62, .07, 6, 24), ink); wg.add(tire); const rim = new THREE.Mesh(new THREE.TorusGeometry(.52, .025, 4, 20), toon('#f2d470')); wg.add(rim); for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 1.04, 3), toon('#cfd6e8')); s.rotation.z = k / 3 * Math.PI; wg.add(s); } wg.rotation.y = Math.PI / 2; wg.position.set(0, .62, z); return wg; };
  const wb = wheel(-.85), wf = wheel(.85); g.add(wb, wf);
  const red = toon('#c0392b');
  const bar = (a, b, r = .05, m = red) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b); const len = va.distanceTo(vb); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), m); c.position.copy(va).add(vb).multiplyScalar(.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); return c; };
  const RH = [0, .62, -.85], FH = [0, .62, .85], C = [0, .55, 0], SE = [0, 1.3, -.35], HD = [0, 1.35, .65];
  g.add(bar(RH, C), bar(C, SE), bar(SE, RH), bar(SE, HD), bar(HD, C), bar(HD, FH), bar(HD, [0, 1.6, .55], .04, ink));
  const hb = bar([-.35, 1.6, .55], [.35, 1.6, .55], .035, ink); g.add(hb);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.22, .08, .4), ink); seat.position.set(0, 1.4, -.38); g.add(seat);
  // basket with glow
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(.32, .26, .3, 10, 1, true), new THREE.MeshToonMaterial({ color: '#b07a32', side: THREE.DoubleSide })); basket.position.set(0, 1.5, .95); g.add(basket);
  const bglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.orb, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); bglow.position.set(0, 1.62, .95); bglow.scale.set(0, 0, 1); g.add(bglow);
  // rider
  const coat = toon('#2d5aa6'), skin = toon('#f1c9a0');
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(.24, .3, .85, 8), coat); torso.position.set(0, 1.85, -.15); torso.rotation.x = .45; body.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), skin); head.position.set(0, 2.42, .12); body.add(head);
  const beard = new THREE.Mesh(new THREE.SphereGeometry(.17, 10, 8, 0, TAU, Math.PI * .45, Math.PI * .5), toon('#d0702a')); beard.position.set(0, 2.38, .16); body.add(beard);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .03, 16), toon('#f2cf5a')); brim.position.set(0, 2.6, .1); brim.rotation.x = .15; body.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, .2, 12), toon('#f2cf5a')); crown.position.set(0, 2.71, .09); crown.rotation.x = .15; body.add(crown);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.225, .225, .05, 12), toon('#3a5aa0')); band.position.set(0, 2.64, .1); band.rotation.x = .15; body.add(band);
  const armL = bar([.2, 2.1, .05], [.33, 1.62, .55], .07, coat), armR = bar([-.2, 2.1, .05], [-.33, 1.62, .55], .07, coat); body.add(armL, armR);
  g.add(body);
  // legs (animated)
  const legs = [];
  for (const side of [1, -1]) {
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(.08, .09, .55, 6), toon(side > 0 ? '#2a4580' : '#20356a'));
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(.07, .08, .55, 6), toon(side > 0 ? '#2a4580' : '#20356a'));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.12, .08, .25), toon('#3a2418'));
    g.add(thigh, shin, foot); legs.push({ thigh, shin, foot, side });
  }
  // scarf
  const scarf = []; for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.16, .05, .22), toon('#e0602a')); g.add(s); scarf.push(s); }
  // blob shadow
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1.1, 20), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: .3, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; scene.add(sh);
  // flight swirl trail
  const trailN = 48, trailPos = new Float32Array(trailN * 3), trailCol = new Float32Array(trailN * 3), trailAge = new Float32Array(trailN).fill(9);
  for (let k = 0; k < trailN; k++) trailPos[k * 3 + 1] = -999;
  const trailG = new THREE.BufferGeometry(); trailG.setAttribute('position', new THREE.BufferAttribute(trailPos, 3)); trailG.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trail = new THREE.Points(trailG, new THREE.PointsMaterial({ map: TX.glowW, size: .75, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false; scene.add(trail);
  g.scale.setScalar(RIDER_SCALE);
  return { g, body, wb, wf, legs, scarf, bglow, sh, trail, trailPos, trailCol, trailAge, trailN, trailI: 0 };
}

// ------------------------------------------------------------------ audio (procedural)
const AU = {
  ac: null, master: null, music: null, sfx: null, on: store.get('sound', true), next: 0, step: 0,
  init() { if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC(); this.master = ac.createGain(); this.master.gain.value = this.on ? .9 : 0; this.master.connect(ac.destination); this.music = ac.createGain(); this.music.gain.value = .3; this.sfxG = ac.createGain(); this.sfxG.gain.value = .6; const d = ac.createDelay(1); d.delayTime.value = .36; const fb = ac.createGain(); fb.gain.value = .35; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2000; d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.master); this.music.connect(this.master); this.music.connect(d); this.sfxG.connect(this.master); this.sfxG.connect(d); this.next = ac.currentTime + .1; },
  setOn(v) { this.on = v; store.set('sound', v); if (this.master) this.master.gain.setTargetAtTime(v ? .9 : 0, this.ac.currentTime, .05); },
  tone(f, when, dur, type, vol, dest, slide) { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); if (slide) o.frequency.exponentialRampToValueAtTime(slide, when + dur); g.gain.setValueAtTime(.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + .015); g.gain.exponentialRampToValueAtTime(.0001, when + dur); o.connect(g); g.connect(dest || this.sfxG); o.start(when); o.stop(when + dur + .05); },
  noise(when, dur, vol, freq) { const ac = this.ac, len = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, len, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len); const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; const g = ac.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.sfxG); s.start(when); },
  mt(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  play(name, k) {
    if (!this.ac || !this.on) return; const n = this.ac.currentTime;
    if (name === 'orb') { const m = 79 + [0, 2, 4, 7, 9, 12, 14, 16][(k | 0) % 8]; this.tone(this.mt(m), n, .3, 'sine', .16); this.tone(this.mt(m + 12), n + .02, .18, 'triangle', .04); }
    else if (name === 'jump') { this.noise(n, .18, .22, 900); this.tone(300, n, .15, 'sine', .07, null, 520); }
    else if (name === 'fly') { this.noise(n, .5, .18, 1600); this.tone(420, n, .4, 'sine', .06, null, 900); }
    else if (name === 'ring') { [0, 4, 7, 11, 14].forEach((s, i) => this.tone(this.mt(76 + s), n + i * .04, .5, 'sine', .1)); }
    else if (name === 'deliver') { [0, 4, 7, 12, 16].forEach((s, i) => this.tone(this.mt(67 + s + (k || 0)), n + i * .08, .8, 'triangle', .11)); }
    else if (name === 'hit') { this.tone(160, n, .35, 'sawtooth', .12, null, 60); this.noise(n, .3, .35, 400); }
    else if (name === 'portal') { [0, 7, 12, 16, 19, 24].forEach((s, i) => this.tone(this.mt(60 + s), n + i * .1, 1.6, 'triangle', .09)); }
    else if (name === 'open') { [0, 5, 9, 12].forEach((s, i) => this.tone(this.mt(72 + s), n + i * .15, 1.2, 'sine', .12)); }
  },
  tick(p, playing) {
    if (!this.ac || !this.on) return; const ac = this.ac, spb = 60 / 88 / 2;
    if (this.next < ac.currentTime - .3) this.next = ac.currentTime + .05; // after a pause or mute, don't replay missed notes
    while (this.next < ac.currentTime + .25) {
      const roots = p.music, bar = Math.floor(this.step / 8) % roots.length, root = roots[bar], pos = this.step % 8, when = this.next;
      const minor = root === 57 || root === 59, ch = minor ? [0, 3, 7, 12, 15] : [0, 4, 7, 12, 16];
      if (pos === 0) { this.tone(this.mt(root - 24), when, spb * 7.5, 'sine', .2, this.music); this.tone(this.mt(root - 12), when, spb * 6, 'triangle', .05, this.music); }
      this.tone(this.mt(root + ch[[0, 2, 1, 3, 2, 4, 3, 1][pos]]), when, spb * 2.4, 'triangle', .06, this.music);
      if (playing && (pos === 3 || pos === 6) && Math.random() < .5) this.tone(this.mt(root + 12 + pick([0, 2, 4, 7, 9, 12])), when, spb * 3, 'sine', .05, this.music);
      this.next += spb; this.step++;
    }
  }
};

// ------------------------------------------------------------------ input
const input = { steer: 0, throttle: 0, act: false, actT: 0, keys: {} };
const joyZone = $('#joyZone'), joyBase = $('#joyBase'), joyKnob = $('#joyKnob'), btnAct = $('#btnAct');
let joyId = null, joyO = [0, 0];
const JR = 56;
function joyRest() { const r = joyZone.getBoundingClientRect(); joyBase.style.left = (r.left + Math.min(110, r.width * .35)) + 'px'; joyBase.style.top = (window.innerHeight - Math.min(140, window.innerHeight * .26)) + 'px'; joyKnob.style.transform = 'translate(0,0)'; joyBase.classList.remove('active'); }
joyZone.addEventListener('pointerdown', (e) => { e.preventDefault(); if (joyId !== null) return; joyId = e.pointerId; joyO = [e.clientX, e.clientY]; joyBase.style.left = e.clientX + 'px'; joyBase.style.top = e.clientY + 'px'; joyBase.classList.add('active'); try { joyZone.setPointerCapture(e.pointerId); } catch (er) {} AU.init(); $('#joyHint').style.opacity = 0; });
joyZone.addEventListener('pointermove', (e) => { if (e.pointerId !== joyId) return; let dx = e.clientX - joyO[0], dy = e.clientY - joyO[1]; const d = Math.hypot(dx, dy); if (d > JR) { dx *= JR / d; dy *= JR / d; } joyKnob.style.transform = `translate(${dx}px,${dy}px)`; input.steer = dx / JR; input.throttle = -dy / JR; });
const joyEnd = (e) => { if (e.pointerId !== joyId) return; joyId = null; input.steer = 0; input.throttle = 0; joyRest(); };
joyZone.addEventListener('pointerup', joyEnd); joyZone.addEventListener('pointercancel', joyEnd);
btnAct.addEventListener('pointerdown', (e) => { e.preventDefault(); AU.init(); actDown(); btnAct.classList.add('on'); try { btnAct.setPointerCapture(e.pointerId); } catch (er) {} });
const actEnd = () => { actUp(); btnAct.classList.remove('on'); };
btnAct.addEventListener('pointerup', actEnd); btnAct.addEventListener('pointercancel', actEnd);
window.addEventListener('keydown', (e) => {
  if (e.repeat) return; input.keys[e.code] = true;
  if (e.code === 'Space') { const tag = document.activeElement?.tagName; if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return; e.preventDefault(); if (state === 'menu') startGame(); else actDown(); }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pauseGame(); else if (state === 'paused') resumeGame(); }
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; if (e.code === 'Space') actUp(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
window.addEventListener('blur', () => { input.keys = {}; input.steer = 0; input.throttle = 0; input.act = false; joyId = null; joyRest(); btnAct.classList.remove('on'); });
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

function actDown() { if (state !== 'play') return; input.act = true; input.actT = 0; if (P.onGround) { P.vy = 12; P.onGround = false; AU.play('jump'); } }
function actUp() { input.act = false; }

// ------------------------------------------------------------------ game state
let state = 'loading';
const RIDER_SCALE = 1.45;
const P = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, vy: 0, onGround: true, flying: false, energy: .6, carry: 0, cap: 12, roll: 0, pitch: 0, crank: 0, wheel: 0, hitT: 0 };
let rider = null;
let score = 0, delivered = 0, housesLit = 0, worldsCrossed = 0, streak = 0, newlyUnlocked = [], night = 1, worldIdx = 0, worldT = 0;
let transitioning = false, rideId = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

function placePlayerStart() {
  P.x = 0; P.z = 0; P.y = height(0, 0); P.vy = 0; P.onGround = true; P.flying = false; P.speed = 0;
  const h = W.houses[0]; P.yaw = Math.atan2(h.x, h.z);
  camPos.set(P.x - Math.sin(P.yaw) * 10, P.y + 5, P.z - Math.cos(P.yaw) * 10);
  camLook.set(P.x, P.y + 2, P.z);
}

function loadWorld(idx) {
  if (W) { scene.remove(W.group); disposeGroup(W.group); }
  buildWorld(idx);
  if (!rider) { rider = buildRider(); scene.add(rider.g); }
  placePlayerStart();
  worldT = 0; streak = 0;
  updateHUD(true);
}

// ------------------------------------------------------------------ HUD / DOM
const el = { hud: $('#hud'), score: $('#hScore'), world: $('#hWorld'), carry: $('#hCarry'), cap: $('#hCap'), lit: $('#hLit'), houses: $('#hHouses'), basket: $('#hBasket'), energy: $('#energy'), eFill: $('#eFill'), compass: $('#compass'), arrow: $('#cArrow'), cdist: $('#cDist'), toast: $('#toast'), intro: $('#intro'), menu: $('#menu'), over: $('#over'), pause: $('#pause'), how: $('#how'), gallery: $('#gallery'), detail: $('#detail'), loading: $('#loading'), flash: $('#flash') };
const hc = {};
const setT = (n, k, v) => { if (hc[k] !== v) { hc[k] = v; n.textContent = v; } };
function updateHUD(force) {
  if (force) for (const k in hc) delete hc[k];
  setT(el.score, 's', String(Math.floor(score)));
  setT(el.world, 'w', `${t('night')(night)} · ${PAINTINGS[W.i].title[lang]}`);
  setT(el.carry, 'c', String(P.carry)); setT(el.cap, 'cap', String(P.cap));
  setT(el.lit, 'l', String(W.houses.filter((h) => h.lit).length)); setT(el.houses, 'h', String(W.houses.length));
  const full = P.carry >= P.cap; if (hc.full !== full) { hc.full = full; el.basket.classList.toggle('full', full); }
  const ew = Math.round(P.energy * 100) + '%'; if (hc.e !== ew) { hc.e = ew; el.eFill.style.width = ew; }
}
let toastTimer = 0;
function toast(m, d) { el.toast.textContent = m; el.toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('show'), d || 1800); }
const show = (n) => n.classList.remove('hidden'), hide = (n) => n.classList.add('hidden');
const playUI = ['hud', 'energy'].map((k) => el[k]).concat([joyZone, joyBase, btnAct, $('#joyHint')]);

function applyLang() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i]').forEach((n) => { const v = T[lang][n.dataset.i]; if (typeof v === 'string') n.textContent = v; });
  const icons = ['🕹️', '🌀', '✨', '🏠', '💫', '🖼️', '🧭'];
  $('#howList').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((i, k) => `<li><span class="ic">${icons[k]}</span><span>${t('how' + i)}</span></li>`).join('');
  const lb = lang === 'zh' ? '中 / EN' : 'EN / 中'; $('#btnLang').textContent = lb; $('#btnPauseLang').textContent = lb;
  document.title = lang === 'zh' ? '星涡信使 · 骑进梵高的画' : 'Swirlstar Courier · Ride into Van Gogh';
  refreshMenu(); buildGallery(); if (W) updateHUD(true);
}
function toggleLang() { lang = lang === 'zh' ? 'en' : 'zh'; store.set('lang', lang); applyLang(); }
function refreshSound() { const s = AU.on ? '♪ ON' : '♪ OFF'; $('#btnSound').textContent = s; $('#btnPauseSound').textContent = s; }
function toggleSound() { AU.init(); AU.setOn(!AU.on); refreshSound(); }
function refreshMenu() { $('#mBest').textContent = store.get('best', 0); $('#mUnlocked').textContent = store.get('unlocked', []).length; }
const fallbackSrc = {};
function paintSrc(i) { // the real painting once loaded, otherwise the game's own painterly stand-in
  if (paintImgs[i].ok || !paintImgs[i].done) return paintImgs[i].img.src;
  if (!fallbackSrc[i]) { const c = mkCanvas(320, 240); c.getContext('2d').drawImage(proceduralSkyCanvas(PAINTINGS[i], 3 + i), 0, 0, 320, 240); fallbackSrc[i] = c.toDataURL('image/jpeg', .8); }
  return fallbackSrc[i];
}
function buildGallery() {
  const grid = $('#galleryGrid'); grid.innerHTML = ''; const un = store.get('unlocked', []);
  PAINTINGS.forEach((p, i) => {
    const locked = !un.includes(p.id);
    const item = document.createElement('button'); item.className = 'g-item' + (locked ? ' locked' : '');
    const th = document.createElement('div'); th.className = 'g-thumb';
    const img = document.createElement('img'); img.src = paintSrc(i); img.alt = p.title[lang]; img.loading = 'lazy'; th.appendChild(img);
    if (locked) { const l = document.createElement('div'); l.className = 'g-lock'; l.textContent = '🔒'; th.appendChild(l); }
    item.appendChild(th);
    const nm = document.createElement('div'); nm.className = 'g-name'; nm.textContent = locked ? t('locked') : p.title[lang]; item.appendChild(nm);
    const yr = document.createElement('div'); yr.className = 'g-year'; yr.textContent = locked ? '?' : p.year; item.appendChild(yr);
    if (!locked) item.addEventListener('click', () => openDetail(i));
    grid.appendChild(item);
  });
}
function openDetail(i) { const p = PAINTINGS[i]; $('#detailImg').src = paintSrc(i); $('#detailTitle').textContent = p.title[lang]; $('#detailMeta').textContent = `Vincent van Gogh · ${p.year} · ${p.place[lang]} · ${p.museum[lang]}`; $('#detailFact').textContent = p.fact[lang]; show(el.detail); }
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', (e) => { const sc = e.target.closest('.screen'); hide(sc); if (sc === el.how && state === 'paused') show(el.pause); }));

function playIntro(i) {
  const p = PAINTINGS[i], rec = paintImgs[i];
  const img = $('#introImg'), cv = $('#introCanvas');
  if (rec.ok) { img.src = rec.img.src; img.style.display = ''; cv.style.display = 'none'; }
  else { img.style.display = 'none'; cv.style.display = ''; const c = proceduralSkyCanvas(p, 3); cv.width = 400; cv.height = 300; cv.getContext('2d').drawImage(c, 0, 0, 400, 300); }
  $('#introTitle').textContent = p.title[lang];
  $('#introYear').textContent = `Vincent van Gogh · ${p.year} · ${p.place[lang]}`;
  $('#introGoal').textContent = t('goal')(W.houses.length);
  el.intro.classList.remove('run'); void el.intro.offsetWidth; el.intro.classList.add('run');
  const un = store.get('unlocked', []); if (!un.includes(p.id)) { un.push(p.id); store.set('unlocked', un); newlyUnlocked.push(p.title[lang]); }
  setTimeout(() => { if (state === 'play' && W && W.i === i) toast(p.tip[lang], 3000); }, 3400);
}

// ------------------------------------------------------------------ flow
async function startGame() {
  AU.init();
  hide(el.menu); hide(el.over); hide(el.pause);
  score = 0; delivered = 0; housesLit = 0; worldsCrossed = 0; newlyUnlocked = []; night = 1; worldIdx = 0; streak = 0; worldT = 0; rideId++;
  P.carry = 0; P.energy = .6; P.cap = 12;
  if (!W || W.idx !== 0) loadWorld(0); else placePlayerStart();
  W.houses.forEach((h) => setHouseLit(h, false));
  resetWorldItems();
  state = 'play'; playUI.forEach(show); joyRest(); $('#joyHint').style.opacity = 1;
  playIntro(W.i); AU.play('portal');
  setTimeout(() => { if (state === 'play') toast(t('firstTip'), 2400); }, 6800);
}
function resetWorldItems() {
  const pa = W.stars.geometry.attributes.position;
  W.starData.forEach((s, k) => { s.alive = true; pa.setXYZ(k, s.x, s.by, s.z); }); pa.needsUpdate = true;
  W.rings.forEach((r) => { r.done = false; r.mesh.visible = true; r.hal.visible = true; });
  W.portal.open = false; W.portal.g.visible = false; W.portal.g.scale.setScalar(.01);
}
function pauseGame() { if (state !== 'play') return; state = 'paused'; show(el.pause); }
function resumeGame() { if (state !== 'paused') return; state = 'play'; hide(el.pause); hide(el.how); clock.getDelta(); }
function finishRide() {
  state = 'over'; rideId++; hide(el.pause); playUI.forEach(hide);
  const s = Math.floor(score), best = store.get('best', 0), nb = s > best; if (nb) store.set('best', s);
  $('#oScore').textContent = s; $('#oWorlds').textContent = worldsCrossed; $('#oDelivered').textContent = delivered; $('#oHouses').textContent = housesLit; $('#oBest').textContent = Math.max(s, best);
  $('#oNewBest').classList.toggle('hidden', !nb);
  $('#oUnlocks').innerHTML = newlyUnlocked.map((n) => `<span class="u">🖼️ ${t('unlockedNew')}${n}</span>`).join('');
  show(el.over); buildGallery();
}
function toMenu() { state = 'menu'; hide(el.over); hide(el.pause); playUI.forEach(hide); refreshMenu(); show(el.menu); }
$('#btnStart').addEventListener('click', startGame);
$('#btnAgain').addEventListener('click', startGame);
$('#btnGallery').addEventListener('click', () => { buildGallery(); show(el.gallery); });
$('#btnHow').addEventListener('click', () => show(el.how));
$('#btnPauseHow').addEventListener('click', () => { hide(el.pause); show(el.how); });
$('#btnLang').addEventListener('click', toggleLang); $('#btnPauseLang').addEventListener('click', toggleLang);
$('#btnSound').addEventListener('click', toggleSound); $('#btnPauseSound').addEventListener('click', toggleSound);
$('#btnPause').addEventListener('click', pauseGame);
$('#btnResume').addEventListener('click', resumeGame);
$('#btnFinish').addEventListener('click', finishRide);
$('#btnOverMenu').addEventListener('click', toMenu);
$('#btnShare').addEventListener('click', async () => { const text = T[lang].shareText(Math.floor(score), worldsCrossed), url = location.origin + location.pathname; try { if (navigator.share) { await navigator.share({ title: '星涡信使 Swirlstar Courier', text, url }); return; } } catch (e) { return; } try { await navigator.clipboard.writeText(text + ' ' + url); toast(t('copied')); } catch (e) {} });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); if (AU.ac) AU.ac.suspend(); } else if (AU.ac && AU.on) AU.ac.resume(); });

function setHouseLit(h, lit) {
  h.lit = lit; h.winMat.map = lit ? TX.window : TX.windowDark; h.winMat.needsUpdate = true;
  h.glow.material.opacity = lit ? .85 : 0; h.beacon.forEach((b) => b.visible = !lit); h.star.visible = !lit;
}

function enterPortal() {
  if (transitioning) return; transitioning = true;
  AU.play('portal'); toast(t('portalIn'), 1200);
  el.flash.classList.add('on');
  const rid = rideId;
  const go = () => {
    if (rid !== rideId || state === 'over' || state === 'menu') { el.flash.classList.remove('on'); transitioning = false; return; }
    if (state === 'paused') { setTimeout(go, 200); return; } // the switch waits for the ride to resume
    score += 200 + Math.max(0, 240 - worldT) * 2;
    worldIdx++; worldsCrossed++;
    if (worldIdx % NZ === 0) night++;
    loadWorld(worldIdx);
    P.energy = Math.max(P.energy, .5);
    playIntro(W.i);
    el.flash.classList.remove('on');
    transitioning = false;
  };
  setTimeout(go, 450);
}

// ------------------------------------------------------------------ update
const clock = new THREE.Clock();
let time = 0;
const fwd = new THREE.Vector3();
function update(dt) {
  time += dt; windUniform.value = time;
  if (!W) return;
  W.anim.forEach((f) => f(dt, time));
  const playing = state === 'play' && !transitioning;
  worldT += playing ? dt : 0;

  // input
  let steer = input.steer, thr = input.throttle;
  const k = input.keys;
  if (k.KeyA || k.ArrowLeft) steer = -1; if (k.KeyD || k.ArrowRight) steer = 1;
  if (k.KeyW || k.ArrowUp) thr = 1; if (k.KeyS || k.ArrowDown) thr = -1;
  if (!playing) { steer = Math.sin(time * .3) * .25; thr = 0; }

  // speed
  const cruise = P.flying ? 20 : 13;
  const target = thr >= 0 ? cruise + thr * (P.flying ? 12 : 11) : cruise * (1 + thr * 1.1);
  P.speed = lerp(P.speed, Math.max(0, target), clamp(dt * (thr < 0 ? 3 : 1.4), 0, 1));
  if (!playing && state !== 'play') P.speed = lerp(P.speed, 9, dt);
  if (waterAt(P.x, P.z) && P.onGround) P.speed = Math.min(P.speed, 7);
  P.yaw -= steer * dt * (1.6 + (P.flying ? .2 : 0)) * clamp(P.speed / 10, .5, 1.3);

  // flight
  if (input.act && playing) { input.actT += dt; if (!P.onGround && P.energy > 0.02) { if (!P.flying) { P.flying = true; AU.play('fly'); } } else if (!P.onGround && P.energy <= 0.02 && input.actT < .1) toast(t('noEnergy'), 1200); }
  if (P.flying && (!input.act || P.energy <= 0)) P.flying = false;

  const ground = height(P.x, P.z);
  if (P.flying) {
    P.energy = Math.max(0, P.energy - dt * .085);
    const climb = thr * 14 + 3.5;
    P.vy = lerp(P.vy, climb, clamp(dt * 3, 0, 1));
  } else if (!P.onGround) {
    P.vy -= 30 * dt;
    if (input.act && P.vy < 0) P.vy = Math.max(P.vy, -6); // gentle glide while holding
  }
  fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw));
  let nx = P.x + fwd.x * P.speed * dt, nz = P.z + fwd.z * P.speed * dt;
  // colliders (ground level only)
  if (P.y - height(nx, nz) < 8) for (const c of W.colliders) { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), rr0 = c.r + .9; if (d < rr0 && d > 0.001) { nx = c.x + dx / d * rr0; nz = c.z + dz / d * rr0; P.speed *= .97; } }
  // world boundary
  const rr1 = Math.hypot(nx, nz); if (rr1 > WORLD_R) { nx *= WORLD_R / rr1; nz *= WORLD_R / rr1; P.yaw += dt * 2.2 * Math.sign(Math.sin(P.yaw - Math.atan2(nx, nz)) || 1); }
  P.x = nx; P.z = nz;
  const g2 = height(P.x, P.z);
  if (P.onGround) {
    const slope = (g2 - ground) / Math.max(.001, P.speed * dt);
    P.y = g2; P.vy = 0;
    P.pitch = lerp(P.pitch, -Math.atan(slope), clamp(dt * 8, 0, 1));
  } else {
    P.y += P.vy * dt;
    P.y = Math.min(P.y, 230);
    if (P.y <= g2) { P.y = g2; P.vy = 0; P.onGround = true; P.flying = false; }
    P.pitch = lerp(P.pitch, -clamp(P.vy / 30, -.5, .5), clamp(dt * 5, 0, 1));
  }
  if (P.onGround && P.flying) P.onGround = false;
  P.roll = lerp(P.roll, -steer * clamp(P.speed / 14, 0, 1) * (P.flying ? .55 : .35), clamp(dt * 6, 0, 1));
  P.crank += dt * P.speed * (P.onGround ? .9 : .35); P.wheel += dt * P.speed / .62;
  P.hitT = Math.max(0, P.hitT - dt);

  if (playing) gameplay(dt);
  updateRider(dt);
  updateCamera(dt);
  updateAmbient(dt);
}

function gameplay(dt) {
  const rx = P.x, ry = P.y + 1.9, rz = P.z;
  // stars
  const pa = W.stars.geometry.attributes.position;
  for (let k = 0; k < W.starData.length; k++) {
    const s = W.starData[k]; if (!s.alive) continue;
    const y = s.by + Math.sin(time * 2 + s.ph) * .35;
    const dx = s.x - rx, dy = y - ry, dz = s.z - rz;
    if (dx * dx + dy * dy + dz * dz < 2.6 * 2.6) {
      s.alive = false; pa.setXYZ(k, 0, -999, 0);
      P.energy = Math.min(1, P.energy + .06);
      if (P.carry < P.cap) { P.carry++; score += 5; el.basket.classList.add('bump'); setTimeout(() => el.basket.classList.remove('bump'), 120); }
      else { score += 2; if (!hc.fullT || time - hc.fullT > 6) { hc.fullT = time; toast(t('full'), 1500); } }
      AU.play('orb', P.carry); burst(s.x, y, s.z, '#ffe27a');
    } else pa.setY(k, y);
  }
  // never strand the player: if cottages still need light but no starlight is left on the ground, it grows back
  if (P.carry === 0 && time - (W.reseedT || 0) > 2) {
    W.reseedT = time;
    const ground = (s) => s.by - height(s.x, s.z) < 5;
    if (W.houses.some((h) => !h.lit) && !W.starData.some((s) => s.alive && ground(s))) {
      W.starData.forEach((s, k) => { if (!s.alive && ground(s)) { s.alive = true; pa.setXYZ(k, s.x, s.by, s.z); burst(s.x, s.by, s.z, '#ffe27a', 3); } });
    }
  }
  pa.needsUpdate = true;
  // rings
  for (const r of W.rings) {
    if (r.done) { r.mesh.rotation.z += dt; continue; }
    r.mesh.rotation.z += dt * .6; r.hal.material.opacity = .4 + Math.sin(time * 3 + r.a) * .15;
    const d = Math.hypot(r.x - rx, r.y - ry, r.z - rz);
    if (d < 6.5) { r.done = true; r.hal.visible = false; P.energy = 1; score += 25; AU.play('ring'); toast(t('ring') + ' +25', 900); burst(r.x, r.y, r.z, '#cfe3ff', 30); }
  }
  // houses
  const lit = W.houses.filter((h) => h.lit).length;
  for (const h of W.houses) {
    h.star.material.rotation = time; h.star.position.y = 14 + Math.sin(time * 2) * .6;
    if (h.lit) continue;
    const d = Math.hypot(h.x - rx, h.z - rz);
    if (d < 13 && P.y - height(rx, rz) < 20) {
      if (P.carry > 0) {
        const n = P.carry; P.carry = 0; streak++;
        const pts = Math.round(n * 20 * (1 + (streak - 1) * .25)); score += pts; delivered += n; housesLit++;
        setHouseLit(h, true); AU.play('deliver', Math.min(streak, 7));
        toast(`${t('lit')} +${pts}${streak > 1 ? ` · ${t('streak')} ×${streak}` : ''}`, 1500);
        for (let j = 0; j < Math.min(n, 14); j++) flyers.push({ sx: rx, sy: ry + .5, sz: rz, tx: h.x, ty: height(h.x, h.z) + 4, tz: h.z, t: -j * .05 });
        if (lit + 1 === W.houses.length) openPortal();
      } else if (!h.warnT || time - h.warnT > 8) { h.warnT = time; toast(t('needStar'), 1600); }
    }
  }
  // crows
  for (const c of W.crows) {
    c.ph += dt * c.sp; c.cool = Math.max(0, c.cool - dt);
    const x = c.cx + Math.cos(c.ph) * c.rad, z = c.cz + Math.sin(c.ph) * c.rad, y = Math.max(height(x, z), 0) + c.alt + Math.sin(time * 2 + c.ph * 3) * 1.2;
    c.m.position.set(x, y, z); c.m.rotation.y = -c.ph + (c.sp > 0 ? 0 : Math.PI); c.m.scale.y = .7 + Math.abs(Math.sin(time * 10 + c.ph)) * .6;
    if (c.cool <= 0 && P.hitT <= 0 && Math.hypot(x - rx, y - ry, z - rz) < 2.4) {
      c.cool = 3; P.hitT = 1.5; const lost = Math.min(P.carry, 3); P.carry -= lost; streak = 0; AU.play('hit'); if (lost) toast(t('crow'), 1300); burst(x, y, z, '#202030', 14);
      try { navigator.vibrate && navigator.vibrate(50); } catch (e) {}
    }
  }
  // portal
  const po = W.portal;
  if (po.open) {
    po.g.scale.setScalar(lerp(po.g.scale.x, 1, clamp(dt * 2, 0, 1)));
    const lx = rx - po.x, lz = rz - po.z, ly = ry - po.g.position.y;
    if (Math.hypot(lx, lz) < 8 && ly > -2 && ly < 13) enterPortal();
  }
  // flyers
  for (let j = flyers.length - 1; j >= 0; j--) { const f = flyers[j]; f.t += dt; if (f.t > .7) { flyers.splice(j, 1); continue; } }
  // compass
  updateCompass();
  updateHUD();
}
const flyers = [];
function openPortal() {
  const po = W.portal; po.open = true; po.g.visible = true; AU.play('open');
  setTimeout(() => { if (state === 'play') toast(t('allLit'), 3200); }, 900);
}
function updateCompass() {
  let tx, tz, portal = false;
  if (W.portal.open) { tx = W.portal.x; tz = W.portal.z; portal = true; }
  else if (P.carry > 0 || !W.starData.some((s) => s.alive)) {
    let best = null, bd = 1e9; for (const h of W.houses) if (!h.lit) { const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < bd) { bd = d; best = h; } }
    if (best) { tx = best.x; tz = best.z; }
  }
  if (tx === undefined) { let bd = 1e9; for (const s of W.starData) if (s.alive && s.by - height(s.x, s.z) < 5) { const d = Math.hypot(s.x - P.x, s.z - P.z); if (d < bd) { bd = d; tx = s.x; tz = s.z; } } }
  if (tx === undefined) { el.compass.style.visibility = 'hidden'; return; }
  el.compass.style.visibility = 'visible';
  const ang = Math.atan2(tx - P.x, tz - P.z) - P.yaw; // relative bearing, 0 = straight ahead
  const deg = -ang * 180 / Math.PI - 90;
  el.arrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
  const dist = Math.round(Math.hypot(tx - P.x, tz - P.z));
  setT(el.cdist, 'cd', `${dist} m`);
  if (hc.portal !== portal) { hc.portal = portal; el.compass.classList.toggle('portal', portal); }
}

// sparkle bursts
const BURST_N = 160, burstPos = new Float32Array(BURST_N * 3), burstVel = new Float32Array(BURST_N * 3), burstLife = new Float32Array(BURST_N);
let burstI = 0, burstPts = null;
function initBurst() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  burstPts = new THREE.Points(g, new THREE.PointsMaterial({ map: TX.glowY, size: 1.1, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  burstPts.frustumCulled = false; scene.add(burstPts);
  for (let k = 0; k < BURST_N; k++) burstPos[k * 3 + 1] = -999;
}
function burst(x, y, z, col, n = 12) { for (let k = 0; k < n; k++) { const i = burstI++ % BURST_N; burstPos[i * 3] = x; burstPos[i * 3 + 1] = y; burstPos[i * 3 + 2] = z; const a = rr(0, TAU), b = rr(-1, 1), v = rr(3, 9); burstVel[i * 3] = Math.cos(a) * v * Math.sqrt(1 - b * b); burstVel[i * 3 + 1] = b * v + 3; burstVel[i * 3 + 2] = Math.sin(a) * v * Math.sqrt(1 - b * b); burstLife[i] = rr(.4, .8); } }
const flyerPts = { pts: null, pos: new Float32Array(30 * 3) };
function initFlyers() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(flyerPts.pos, 3)); flyerPts.pts = new THREE.Points(g, new THREE.PointsMaterial({ map: TX.orb, size: 2, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); flyerPts.pts.frustumCulled = false; scene.add(flyerPts.pts); }

function updateAmbient(dt) {
  for (let k = 0; k < BURST_N; k++) { if (burstLife[k] <= 0) continue; burstLife[k] -= dt; if (burstLife[k] <= 0) { burstPos[k * 3 + 1] = -999; continue; } burstPos[k * 3] += burstVel[k * 3] * dt; burstPos[k * 3 + 1] += burstVel[k * 3 + 1] * dt; burstPos[k * 3 + 2] += burstVel[k * 3 + 2] * dt; burstVel[k * 3 + 1] -= 9 * dt; }
  if (burstPts) burstPts.geometry.attributes.position.needsUpdate = true;
  // flyers
  const fp = flyerPts.pos; for (let k = 0; k < 30; k++) fp[k * 3 + 1] = -999;
  flyers.slice(0, 30).forEach((f, k) => { if (f.t < 0) return; const e = clamp(f.t / .7, 0, 1), s = e * e * (3 - 2 * e); fp[k * 3] = lerp(f.sx, f.tx, s); fp[k * 3 + 1] = lerp(f.sy, f.ty, s) + Math.sin(e * Math.PI) * 6; fp[k * 3 + 2] = lerp(f.sz, f.tz, s); });
  if (flyerPts.pts) flyerPts.pts.geometry.attributes.position.needsUpdate = true;
  // ambient around player
  const a = W.ambient; if (!a) return;
  for (let k = 0; k < a.N; k++) {
    let x = a.pos[k * 3], y = a.pos[k * 3 + 1], z = a.pos[k * 3 + 2];
    if (a.day) { x += Math.sin(time + k) * dt * 2 - dt * 3; y -= dt * (1 + (k % 3)); z += Math.cos(time * .7 + k) * dt * 2; }
    else { x += Math.sin(time * .8 + k) * dt * 1.2; y += Math.cos(time * .6 + k * 1.3) * dt * .8; z += Math.cos(time * .9 + k) * dt * 1.2; }
    const dx = x - P.x, dz = z - P.z;
    if (dx > 70) x -= 140; if (dx < -70) x += 140; if (dz > 70) z -= 140; if (dz < -70) z += 140;
    const gy = height(x, z);
    if (a.day) { if (y < gy) y = P.y + rr(15, 40); } else { if (y < gy + .5 || y > gy + 14) y = gy + rr(1, 8); }
    a.pos[k * 3] = x; a.pos[k * 3 + 1] = y; a.pos[k * 3 + 2] = z;
  }
  a.pts.geometry.attributes.position.needsUpdate = true;
}

const tmpV = new THREE.Vector3();
function updateRider(dt) {
  const r = rider; if (!r) return;
  r.g.position.set(P.x, P.y, P.z);
  r.g.rotation.set(0, 0, 0); r.g.rotation.order = 'YXZ';
  r.g.rotation.y = P.yaw; r.g.rotation.x = P.pitch; r.g.rotation.z = P.roll;
  r.g.visible = !(P.hitT > 0 && Math.floor(time * 14) % 2 === 0);
  r.wb.rotation.x = P.wheel; r.wf.rotation.x = P.wheel;
  r.wb.children.forEach(() => {}); // noop
  r.wf.rotation.set(P.wheel, Math.PI / 2 - (input.steer || 0) * .3 * 0, 0);
  r.wb.rotation.set(P.wheel, Math.PI / 2, 0);
  // legs: hip (0,1.45,-.3) to pedal around crank (0,.55,0)
  for (const L of r.legs) {
    const a = P.crank + (L.side > 0 ? 0 : Math.PI);
    const hip = new THREE.Vector3(L.side * .14, 1.45, -.3), ped = new THREE.Vector3(L.side * .18, .55 + Math.sin(a) * .25, Math.cos(a) * .25);
    const d = hip.distanceTo(ped), Ll = .55, h = Math.sqrt(Math.max(0, Ll * Ll - d * d / 4));
    const mid = hip.clone().add(ped).multiplyScalar(.5), dir = ped.clone().sub(hip).normalize();
    const perp = new THREE.Vector3(0, -dir.z, dir.y).normalize(); // knee forward
    const knee = mid.clone().addScaledVector(perp, -h);
    if (knee.z < mid.z) knee.copy(mid).addScaledVector(perp, h);
    const place = (m, a0, b0) => { m.position.copy(a0).add(b0).multiplyScalar(.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b0.clone().sub(a0).normalize()); };
    place(L.thigh, hip, knee); place(L.shin, knee, ped); L.foot.position.copy(ped);
  }
  // scarf
  r.scarf.forEach((s, k) => { s.position.set(Math.sin(time * 9 - k * .8) * .06 * k, 2.2 - k * .02 + Math.sin(time * 12 - k) * .05 * k, -.15 - k * .22 - (P.speed / 25) * k * .05); s.rotation.y = Math.sin(time * 8 - k) * .3; });
  // basket glow
  const bs = P.carry > 0 ? .8 + Math.min(P.carry, 12) * .12 : 0; r.bglow.scale.set(bs, bs, 1);
  // shadow
  const gy = height(P.x, P.z); r.sh.position.set(P.x, gy + .08, P.z); const hgt = P.y - gy; const ss = clamp(1 - hgt / 40, .2, 1); r.sh.scale.setScalar(ss * RIDER_SCALE); r.sh.material.opacity = .3 * ss;
  // trail while flying
  // swirl trail: two ribbons of sparks spiralling off the wheels, fading with age
  for (let k = 0; k < r.trailN; k++) r.trailAge[k] += dt;
  r.trailT = (r.trailT || 0) + dt;
  if (P.flying && r.trailT > .03) for (let n = 0; n < 2; n++) {
    r.trailT = 0;
    const i = r.trailI++ % r.trailN, sw = time * 7 + n * Math.PI;
    tmpV.set(Math.cos(sw) * .75, .8 + Math.sin(sw) * .6, -1.2).multiplyScalar(RIDER_SCALE).applyEuler(r.g.rotation).add(r.g.position);
    r.trailPos[i * 3] = tmpV.x; r.trailPos[i * 3 + 1] = tmpV.y; r.trailPos[i * 3 + 2] = tmpV.z; r.trailAge[i] = 0;
  }
  const tc = W.trailCol || [1, .9, .55];
  for (let k = 0; k < r.trailN; k++) { const f = Math.max(0, 1 - r.trailAge[k] / .55) * .8; r.trailCol[k * 3] = tc[0] * f; r.trailCol[k * 3 + 1] = tc[1] * f; r.trailCol[k * 3 + 2] = tc[2] * f; }
  r.trail.geometry.attributes.position.needsUpdate = true; r.trail.geometry.attributes.color.needsUpdate = true;
}

function updateCamera(dt) {
  const fl = !P.onGround;
  const portrait = window.innerHeight > window.innerWidth;
  const back = (P.flying ? 9.5 : 6.6 + P.speed * .06) * (portrait ? 1.08 : 1), up = P.flying ? 3.8 : 3.0;
  const tx = P.x - Math.sin(P.yaw) * back, tz = P.z - Math.cos(P.yaw) * back;
  let ty = P.y + up - (P.flying ? P.pitch * 6 : 0);
  ty = Math.max(ty, height(tx, tz) + 1.5);
  const k = clamp(dt * (fl ? 3 : 4.5), 0, 1);
  camPos.x = lerp(camPos.x, tx, k); camPos.z = lerp(camPos.z, tz, k); camPos.y = lerp(camPos.y, ty, clamp(dt * 3, 0, 1));
  camLook.lerp(tmpV.set(P.x + Math.sin(P.yaw) * 7, P.y + 2.3, P.z + Math.cos(P.yaw) * 7), clamp(dt * 6, 0, 1));
  camera.position.copy(camPos); camera.lookAt(camLook);
  if (W) { const sky = W.group.children.find((c) => c.isGroup); if (sky) { sky.position.x = P.x; sky.position.z = P.z; } }
}

// ------------------------------------------------------------------ loop + adaptive quality
let fAcc = 0, fN = 0, checked = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), .05);
  if (state !== 'paused' && state !== 'loading') update(dt);
  renderFrame();
  if (W && (state === 'play' || state === 'menu')) AU.tick(W.p, state === 'play');
  if (state === 'play') {
    fAcc += dt; fN++;
    if (fAcc > 3 && checked < 3) {
      const avg = fAcc / fN; fAcc = 0; fN = 0; checked++;
      if (avg > 1 / 38) {
        if (pixelRatio > 1.05) { pixelRatio = Math.max(1, pixelRatio * .75); renderer.setPixelRatio(pixelRatio); onResize(); }
        else if (post.on) post.on = false;
        else if (pixelRatio > .8) { pixelRatio = .75; renderer.setPixelRatio(pixelRatio); onResize(); }
      }
    }
  }
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ boot
async function boot() {
  applyLang(); refreshSound();
  buildSharedTextures(); initPost(); initBurst(); initFlyers();
  await Promise.race([paintImgs[0].p, new Promise((r) => setTimeout(r, 4000))]);
  loadWorld(0);
  state = 'menu'; hide(el.loading); show(el.menu);
  clock.getDelta(); loop();
  // preload remaining paintings quietly
  Promise.all(paintImgs.map((r) => r.p)).then(() => buildGallery());
}
boot();
window.__swc = { P, post, get state() { return state; }, get W() { return W; }, startGame, enterPortal, loadWorld: (i) => { worldIdx = i; loadWorld(i); playIntro(W.i); }, get score() { return score; } };
