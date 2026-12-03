/* 星涡信使 · Swirlstar Courier — an original side-scrolling bike game through Van Gogh's paintings. */
(() => {
'use strict';

const $ = (s) => document.querySelector(s);
const PAINTINGS = window.PAINTINGS;
const NZ = PAINTINGS.length;

// ---------------------------------------------------------------- storage
const store = {
  get(k, d) { try { const v = localStorage.getItem('swc_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('swc_' + k, JSON.stringify(v)); } catch (e) {} }
};

// ---------------------------------------------------------------- i18n
const T = {
  zh: {
    title: '星涡信使', tagline: '骑车穿进梵高的名画，收集星光，点亮每一扇窗',
    start: '开始骑行', gallery: '画册', how: '玩法', best: '最高分', galleryCount: '已入画',
    ok: '明白了', back: '返回', paused: '暂停', resume: '继续', menu: '主菜单',
    overTitle: '今夜的骑行结束了', newBest: '新纪录！', dist: '距离 (米)', delivered: '送达星光', houses: '点亮小屋',
    again: '再骑一次', share: '分享', combo: '连送', m: '米', entering: '— 进入画作 —',
    galleryNote: '骑进一幅画就能解锁它的故事。每 2 公里换一幅画。',
    locked: '尚未入画', unlockedNew: '新解锁：',
    how1: '点击屏幕任意位置：跳跃。在空中再点一次：二段跳。',
    how2: '跳起后按住不放：乘着星涡滑翔，越过更宽的断崖。',
    how3: '收集金色星光，装进车篮。篮子有容量上限。',
    how4: '骑过小屋时，星光会自动送进窗户把它点亮。连续点亮小屋会叠加连送倍数，错过一间有星光可送的小屋就会中断。',
    how5: '风车会让这次送达的分数翻倍。',
    how6: '避开石头、滚动的草垛、低飞的乌鸦，别掉进断崖。撞到会掉一颗心和一半星光。',
    how7: '道具：🌻 向日葵磁力、🌙 月光护盾、🌀 星涡之翼（短暂飞行）、🌺 罂粟回复一颗心。',
    how8: '每骑 2 公里就会穿进下一幅梵高名画，解锁画册里的故事。',
    hJump: '点击屏幕：跳跃', hDouble: '空中再点一次：二段跳', hGlide: '跳起后按住：滑翔',
    hDeliver: '骑过小屋，把星光送进窗户！', full: '篮子满了！快去送星光',
    windmill: '风车 ×2！', shield: '🌙 月光护盾', magnet: '🌻 向日葵磁力', wings: '🌀 星涡之翼', heart: '🌺 +1 ❤',
    shieldBreak: '护盾替你挡住了！', missed: '错过了小屋，连送中断', lit: '点亮！',
    shareText: (s, d) => `我在《星涡信使》里骑进了梵高的画，得了 ${s} 分，骑了 ${d} 米！`,
    copied: '链接已复制', speedUp: '速度提升！'
  },
  en: {
    title: 'Swirlstar Courier', tagline: "Ride into Van Gogh's paintings, gather starlight, and light every window",
    start: 'Start riding', gallery: 'Gallery', how: 'How to play', best: 'Best', galleryCount: 'Paintings',
    ok: 'Got it', back: 'Back', paused: 'Paused', resume: 'Resume', menu: 'Menu',
    overTitle: "Tonight's ride is over", newBest: 'New best!', dist: 'Distance (m)', delivered: 'Starlight delivered', houses: 'Windows lit',
    again: 'Ride again', share: 'Share', combo: 'Streak', m: 'm', entering: '— entering the painting —',
    galleryNote: 'Ride into a painting to unlock its story. A new painting every 2 km.',
    locked: 'Not reached yet', unlockedNew: 'Unlocked: ',
    how1: 'Tap anywhere to jump. Tap again in mid-air to double jump.',
    how2: 'Hold after jumping to glide on the swirling wind across wider gaps.',
    how3: 'Collect golden starlight into your basket. The basket has a limit.',
    how4: 'Ride past a cottage to deliver your starlight and light its windows. Lighting cottages in a row builds a streak; passing one while carrying starlight breaks it.',
    how5: 'Windmills double the points of that delivery.',
    how6: 'Avoid rocks, rolling hay, low crows and cliffs. A hit costs a heart and half your starlight.',
    how7: 'Power-ups: 🌻 sunflower magnet, 🌙 moon shield, 🌀 swirl wings (short flight), 🌺 poppy restores a heart.',
    how8: 'Every 2 km you ride into the next Van Gogh painting and unlock its story.',
    hJump: 'Tap to jump', hDouble: 'Tap again in mid-air: double jump', hGlide: 'Hold after a jump to glide',
    hDeliver: 'Ride past cottages to deliver starlight!', full: 'Basket full! Go deliver',
    windmill: 'Windmill ×2!', shield: '🌙 Moon shield', magnet: '🌻 Sunflower magnet', wings: '🌀 Swirl wings', heart: '🌺 +1 ❤',
    shieldBreak: 'Shield saved you!', missed: 'Missed a cottage: streak lost', lit: 'Lit!',
    shareText: (s, d) => `I rode into Van Gogh's paintings in Swirlstar Courier: ${s} points, ${d} m!`,
    copied: 'Link copied', speedUp: 'Speeding up!'
  }
};
let lang = store.get('lang', (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
const t = (k) => T[lang][k] ?? k;

// ---------------------------------------------------------------- rng / math
let rs = 1;
const rnd = () => { rs |= 0; rs = (rs + 0x6D2B79F5) | 0; let x = Math.imul(rs ^ (rs >>> 15), 1 | rs); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = (arr) => arr[(rnd() * arr.length) | 0];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const hash = (n) => { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const TAU = Math.PI * 2;

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function jitter(hex, amt) {
  const [r, g, b] = hexToRgb(hex); const j = () => (rnd() - 0.5) * amt;
  const l = j();
  return `rgb(${clamp(r + l + j() * .4, 0, 255) | 0},${clamp(g + l + j() * .4, 0, 255) | 0},${clamp(b + l + j() * .4, 0, 255) | 0})`;
}

// ---------------------------------------------------------------- canvas & sizing
const canvas = $('#game');
const ctx = canvas.getContext('2d', { alpha: false });
let DPR = Math.min(window.devicePixelRatio || 1, 2);
let Wp = 0, Hp = 0, S = 1, viewW = 0, viewH = 0, anchorX = 0, anchorY = 0, portrait = false;
let lowQuality = false;

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  Wp = Math.round(w * DPR); Hp = Math.round(h * DPR);
  canvas.width = Wp; canvas.height = Hp;
  portrait = h > w;
  S = Math.min(Hp / 720, Wp / (h > w ? 600 : 480));
  viewW = Wp / S; viewH = Hp / S;
  anchorX = viewW * (portrait ? 0.2 : 0.28);
  anchorY = viewH * (portrait ? 0.66 : 0.68);
  zoneCache.clear();
  buildSprites();
  ensureZone(curZoneIdx()); ensureZone(curZoneIdx() + 1);
}

// ---------------------------------------------------------------- painting images
const paintImgs = PAINTINGS.map((p) => {
  const img = new Image();
  const rec = { img, ok: false };
  img.onload = () => { rec.ok = true; zoneCache.forEach((z, k) => { if (k % NZ === PAINTINGS.indexOf(p)) zoneCache.delete(k); }); };
  img.onerror = () => { rec.ok = false; };
  img.decoding = 'async';
  img.src = `../assets/paintings/${p.id}.jpg`;
  return rec;
});

// ---------------------------------------------------------------- brush helpers
function brush(c, x, y, ang, len, w, col) {
  const dx = Math.cos(ang) * len * 0.5, dy = Math.sin(ang) * len * 0.5;
  c.strokeStyle = col; c.lineWidth = w;
  c.beginPath(); c.moveTo(x - dx, y - dy);
  c.quadraticCurveTo(x - dy * 0.25, y + dx * 0.25, x + dx, y + dy);
  c.stroke();
}
function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// ---------------------------------------------------------------- zone layer builders
const SKY_TW = 1400, FAR_TW = 1600, MID_TW = 1800, FAR_H = 380, MID_H = 420;
const zoneCache = new Map();

function skyFlowAngle(x, y, vort, tw) {
  let vx = 1, vy = Math.sin((x / tw) * TAU * 2 + y * 0.012) * 0.45;
  for (const v of vort) {
    let dx = x - v.x; dx -= Math.round(dx / tw) * tw;
    const dy = y - v.y, d2 = (dx * dx + dy * dy) / (v.r * v.r);
    const w = Math.exp(-d2) * 2.4;
    const a = Math.atan2(dy, dx) + v.dir * Math.PI / 2;
    vx += Math.cos(a) * w; vy += Math.sin(a) * w;
  }
  return Math.atan2(vy, vx);
}

function buildProceduralSky(p, tw, th, R, seed) {
  rs = seed;
  const cv = mkCanvas(tw * R, th * R), c = cv.getContext('2d');
  c.scale(R, R); c.lineCap = 'round';
  const pal = p.pal.sky;
  const g = c.createLinearGradient(0, 0, 0, th);
  pal.forEach((col, i) => g.addColorStop(i / (pal.length - 1), col));
  c.fillStyle = g; c.fillRect(0, 0, tw, th);
  const vort = [];
  const nv = p.id === 'starry' ? 3 : 2;
  for (let i = 0; i < nv; i++) vort.push({ x: rr(0, tw), y: rr(th * 0.12, th * 0.5), r: rr(90, 170), dir: rnd() < 0.5 ? 1 : -1 });
  const count = Math.round((tw * th) / (lowQuality ? 260 : 150));
  for (let i = 0; i < count; i++) {
    const x = rnd() * tw, y = rnd() * th;
    const a = skyFlowAngle(x, y, vort, tw);
    const tt = y / th;
    let idx = clamp(Math.floor(tt * pal.length + (rnd() - 0.5) * 1.8), 0, pal.length - 1);
    let col = rnd() < 0.08 ? pick(p.pal.accent) : pal[idx];
    const len = rr(10, 26), w = rr(2.5, 5.5);
    const jc = jitter(col, 26);
    for (const ox of [0, -tw, tw]) {
      if (x + ox < -30 || x + ox > tw + 30) continue;
      brush(c, x + ox, y, a, len, w, jc);
    }
  }
  // vortex highlight rings
  for (const v of vort) {
    for (let k = 0; k < 3; k++) {
      const rad = v.r * (0.35 + k * 0.22);
      const n = Math.round(rad * 0.6);
      for (let j = 0; j < n; j++) {
        const a0 = (j / n) * TAU + rnd() * 0.1;
        const px = v.x + Math.cos(a0) * rad, py = v.y + Math.sin(a0) * rad * 0.7;
        const jc = jitter(pick(p.pal.accent), 20), ln = rr(10, 18), wd = rr(2, 4);
        for (const ox of [0, -tw, tw]) brush(c, px + ox, py, a0 + Math.PI / 2, ln, wd, jc);
      }
    }
  }
  // stars (static parts) — dynamic twinkle drawn per frame
  const stars = [];
  const isDay = p.id === 'almond' || p.id === 'sunflowers';
  if (!isDay) {
    const ns = p.id === 'starry' ? 11 : 8;
    for (let i = 0; i < ns; i++) stars.push({ x: rr(30, tw - 30), y: rr(20, th * 0.5), r: rr(5, 11) });
    // moon
    stars.push({ x: tw * 0.82, y: th * 0.13, r: 20, moon: true });
    for (const s of stars) {
      const rings = s.moon ? 4 : 3;
      for (let k = rings; k >= 1; k--) {
        const rad = s.r * (1 + k * 0.9);
        const n = Math.round(rad * 0.9);
        for (let j = 0; j < n; j++) {
          const a0 = (j / n) * TAU;
          brush(c, s.x + Math.cos(a0) * rad, s.y + Math.sin(a0) * rad, a0 + Math.PI / 2, rr(6, 11), rr(2, 3.6), jitter(k % 2 ? '#f4e9a0' : '#cfe3ff', 24));
        }
      }
      c.fillStyle = s.moon ? '#ffe680' : '#fff8d0';
      c.beginPath(); c.arc(s.x, s.y, s.r, 0, TAU); c.fill();
      if (s.moon) { c.fillStyle = pal[1]; c.beginPath(); c.arc(s.x + s.r * 0.45, s.y - s.r * 0.25, s.r * 0.85, 0, TAU); c.fill(); }
    }
  } else {
    // a soft sun / bright patch with swirling strokes
    const sx = tw * 0.7, sy = th * 0.18;
    for (let k = 6; k >= 1; k--) {
      const rad = 18 + k * 16, n = Math.round(rad * 0.7);
      for (let j = 0; j < n; j++) { const a0 = (j / n) * TAU; brush(c, sx + Math.cos(a0) * rad, sy + Math.sin(a0) * rad, a0 + Math.PI / 2, rr(8, 16), rr(2.5, 5), jitter(k < 3 ? '#fff6b0' : pick(p.pal.accent), 20)); }
    }
    c.fillStyle = '#fff3a0'; c.beginPath(); c.arc(sx, sy, 22, 0, TAU); c.fill();
  }
  return { cv, stars };
}

function buildImageSky(p, rec, tw, th, R) {
  // Crop the sky part of the real painting, scale to sky height, and tile it mirrored so the seam is invisible.
  const img = rec.img, [fx0, fy0, fx1, fy1] = p.sky;
  const sx = img.naturalWidth * fx0, sy = img.naturalHeight * fy0;
  const sw = img.naturalWidth * (fx1 - fx0), sh = img.naturalHeight * (fy1 - fy0);
  const dh = th, dw = sw * (dh / sh);
  const tileW = dw * 2;
  const cv = mkCanvas(tileW * R, th * R), c = cv.getContext('2d');
  c.scale(R, R);
  c.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
  c.save(); c.translate(tileW, 0); c.scale(-1, 1); c.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh); c.restore();
  return { cv, stars: [], tw: tileW, img: true };
}

function farHill(x, seedA, tw) { const k = TAU / tw; return 160 + Math.sin(x * k * 2 + seedA) * 46 + Math.sin(x * k * 5 + seedA * 2) * 20 + Math.sin(x * k * 11 + 1) * 7; }

function buildFar(p, R, seed) {
  rs = seed;
  const tw = FAR_TW, th = FAR_H;
  const cv = mkCanvas(tw * R, th * R), c = cv.getContext('2d');
  c.scale(R, R); c.lineCap = 'round';
  const sa = rr(0, 6);
  c.fillStyle = p.pal.far[0];
  c.beginPath(); c.moveTo(0, th);
  for (let x = 0; x <= tw; x += 8) c.lineTo(x, farHill(x, sa, tw));
  c.lineTo(tw, th); c.closePath(); c.fill();
  const n = Math.round(tw * th / (lowQuality ? 200 : 110));
  for (let i = 0; i < n; i++) {
    const x = rnd() * tw, top = farHill(x, sa, tw), y = rr(top + 4, th);
    const sl = (farHill(x + 4, sa, tw) - farHill(x - 4, sa, tw)) / 8;
    const a = Math.atan(sl) * (1 - (y - top) / (th - top + 1)) + (rnd() - .5) * .3;
    const jc = jitter(pick(p.pal.far), 22), ln = rr(12, 26), wd = rr(3, 6);
    for (const ox of [0, -tw, tw]) brush(c, x + ox, y, a, ln, wd, jc);
  }
  // dark outline on ridge
  c.strokeStyle = 'rgba(10,15,40,.45)'; c.lineWidth = 3; c.beginPath();
  for (let x = 0; x <= tw; x += 8) { const y = farHill(x, sa, tw); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  return cv;
}

function drawCypress(c, x, base, h, w, cols) {
  c.fillStyle = cols[0];
  c.beginPath(); c.moveTo(x - w / 2, base);
  c.bezierCurveTo(x - w * 0.7, base - h * 0.5, x - w * 0.2, base - h * 0.85, x, base - h);
  c.bezierCurveTo(x + w * 0.25, base - h * 0.8, x + w * 0.7, base - h * 0.45, x + w / 2, base); c.fill();
  const n = Math.round(h * w / 40);
  for (let i = 0; i < n; i++) {
    const yy = rr(0, 1), hw = (w / 2) * Math.sin(Math.PI * (0.15 + yy * 0.85)) * (1 - yy * 0.6);
    const px = x + rr(-hw, hw), py = base - yy * h;
    brush(c, px, py, -Math.PI / 2 + Math.sin(py * 0.05 + px * 0.1) * 0.6, rr(10, 22), rr(2.5, 5), jitter(pick(cols), 18));
  }
}
function drawHouseSil(c, x, base, w, h, wall, roof, lit) {
  c.fillStyle = wall; c.fillRect(x, base - h, w, h);
  c.fillStyle = roof; c.beginPath(); c.moveTo(x - 4, base - h); c.lineTo(x + w / 2, base - h - h * 0.6); c.lineTo(x + w + 4, base - h); c.fill();
  if (lit) { c.fillStyle = '#ffd95a'; c.fillRect(x + w * 0.25, base - h * 0.65, w * 0.18, h * 0.25); if (w > 26) c.fillRect(x + w * 0.6, base - h * 0.65, w * 0.18, h * 0.25); }
  c.strokeStyle = 'rgba(10,15,40,.55)'; c.lineWidth = 1.6; c.strokeRect(x, base - h, w, h);
}

function buildMid(p, R, seed) {
  rs = seed;
  const tw = MID_TW, th = MID_H;
  const cv = mkCanvas(tw * R, th * R), c = cv.getContext('2d');
  c.scale(R, R); c.lineCap = 'round';
  const base = th - 40;
  const kind = p.pal.mid;
  const wrap = (fn) => { const s0 = rs; for (const ox of [0, -tw, tw]) { rs = s0; c.save(); c.translate(ox, 0); fn(); c.restore(); } };
  if (kind === 'village') {
    // rolling band + houses + cypresses
    c.fillStyle = '#1a2c4a'; c.beginPath(); c.moveTo(0, th);
    for (let x = 0; x <= tw; x += 10) c.lineTo(x, base - 30 + Math.sin(x / tw * TAU * 3) * 14); c.lineTo(tw, th); c.fill();
    for (let i = 0; i < 26; i++) { const x = rr(0, tw - 40); const w = rr(20, 38); wrap(() => drawHouseSil(c, x, base - 22 + Math.sin(x / tw * TAU * 3) * 14 + 8, w, rr(14, 24), jitter('#3a4f7a', 30), jitter('#24365e', 20), rnd() < .7)); }
    for (let i = 0; i < 4; i++) { const x = rr(60, tw - 60); wrap(() => drawCypress(c, x, th, rr(220, 320), rr(46, 70), ['#0f2a24', '#1d3d2c', '#2f5a3a', '#123020', '#3d6b3a'])); }
  } else if (kind === 'wheat') {
    for (let band = 0; band < 3; band++) {
      const y0 = base - 70 + band * 34;
      const cols = band === 0 ? ['#c9952e', '#e0b445', '#a8792a'] : band === 1 ? ['#e8c04a', '#f2d468', '#c99a30'] : ['#d6a83a', '#f6dc6a', '#b07a24'];
      c.fillStyle = cols[0]; c.beginPath(); c.moveTo(0, th);
      for (let x = 0; x <= tw; x += 10) c.lineTo(x, y0 + Math.sin(x / tw * TAU * (2 + band) + band) * 12); c.lineTo(tw, th); c.fill();
      for (let i = 0; i < 900; i++) { const x = rnd() * tw, top = y0 + Math.sin(x / tw * TAU * (2 + band) + band) * 12; const y = rr(top, th); wrap(() => brush(c, x, y, -1.2 + Math.sin(x * 0.03) * 0.5, rr(8, 18), rr(2, 4), jitter(pick(cols), 26))); }
    }
    // paths
    c.strokeStyle = '#8a4a2a'; c.lineWidth = 6;
    for (let i = 0; i < 3; i++) { const x = rr(0, tw); c.beginPath(); c.moveTo(x, th); c.quadraticCurveTo(x + 30, base - 20, x + rr(-60, 60), base - 60); c.stroke(); }
    // little crow silhouettes
    c.strokeStyle = '#0d1020'; c.lineWidth = 3;
    for (let i = 0; i < 18; i++) { const x = rr(0, tw), y = rr(20, base - 120), s = rr(5, 10); c.beginPath(); c.moveTo(x - s, y - s * .4); c.quadraticCurveTo(x - s * .4, y - s * .7, x, y); c.quadraticCurveTo(x + s * .4, y - s * .7, x + s, y - s * .4); c.stroke(); }
  } else if (kind === 'sunflower') {
    for (let i = 0; i < 900; i++) { const x = rnd() * tw, y = rr(base - 40, th); brush(c, x, y, -1.4 + rr(-.3, .3), rr(10, 20), rr(2, 4), jitter(pick(['#4f7d32', '#6d9a3a', '#3d6a2c']), 22)); }
    for (let i = 0; i < 60; i++) {
      const x = rr(0, tw), y = rr(base - 70, base + 10), s = rr(8, 18);
      wrap(() => {
        c.strokeStyle = '#3d6a2c'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rr(-4, 4), th); c.stroke();
        for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; brush(c, x + Math.cos(a) * s * .8, y + Math.sin(a) * s * .8, a, s * .9, s * .35, jitter('#f2c230', 30)); }
        c.fillStyle = jitter('#6a3d12', 20); c.beginPath(); c.arc(x, y, s * .45, 0, TAU); c.fill();
      });
    }
  } else if (kind === 'river') {
    // far shore town lights, river with long reflections
    c.fillStyle = '#121d44'; c.fillRect(0, base - 70, tw, 30);
    for (let i = 0; i < 40; i++) { const x = rr(0, tw - 30); wrap(() => drawHouseSil(c, x, base - 66, rr(16, 30), rr(10, 22), '#1b2856', '#141f48', rnd() < .5)); }
    const rg = c.createLinearGradient(0, base - 40, 0, th); rg.addColorStop(0, '#1c3270'); rg.addColorStop(1, '#0e1a44');
    c.fillStyle = rg; c.fillRect(0, base - 40, tw, th);
    for (let i = 0; i < 700; i++) { const x = rnd() * tw, y = rr(base - 38, th); brush(c, x, y, rr(-.15, .15), rr(14, 30), rr(2, 4), jitter(pick(['#24408a', '#2e4f9a', '#1a2e6a', '#3b5fa8']), 20)); }
    for (let i = 0; i < 22; i++) {
      const x = rr(0, tw);
      c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(x, base - 46, 3, 0, TAU); c.fill();
      for (let k = 0; k < 14; k++) { const y = base - 34 + k * 7; wrap(() => brush(c, x + rr(-3, 3), y, 0, rr(8, 22) * (1 - k / 18), rr(2.5, 4), jitter(k % 2 ? '#f2b84a' : '#ffe27a', 24))); }
    }
  } else if (kind === 'cafe') {
    // facades of a lamp-lit street
    let x = 0;
    while (x < tw) {
      const w = rr(110, 190), h = rr(170, 280), isCafe = rnd() < 0.35;
      const wall = isCafe ? '#e8b440' : pick(['#3a4a8a', '#46529a', '#2f3e7c', '#5a5a96']);
      c.fillStyle = wall; c.fillRect(x, base - h, w - 6, h + 40);
      const n = Math.round(w * h / 60);
      for (let i = 0; i < n; i++) brush(c, x + rr(0, w - 6), base - rr(0, h), -Math.PI / 2 + rr(-.2, .2), rr(8, 16), rr(2, 4), jitter(wall, 30));
      for (let fy = base - h + 24; fy < base - 30; fy += 46) for (let fx = x + 14; fx < x + w - 30; fx += 34) {
        const lit = rnd() < 0.45;
        c.fillStyle = lit ? '#ffd95a' : '#1d2656'; c.fillRect(fx, fy, 14, 22);
        c.strokeStyle = '#1a2040'; c.lineWidth = 1.5; c.strokeRect(fx, fy, 14, 22);
      }
      if (isCafe) { c.fillStyle = '#f6d24a'; c.beginPath(); c.moveTo(x - 8, base - 70); c.lineTo(x + w + 2, base - 70); c.lineTo(x + w - 8, base - 40); c.lineTo(x + 4, base - 40); c.fill(); c.strokeStyle = '#b07a18'; c.lineWidth = 2; c.stroke(); }
      x += w;
    }
  } else if (kind === 'almond') {
    // branching blossom trees
    const branch = (x, y, a, len, wd, depth) => {
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      c.strokeStyle = '#3a2a22'; c.lineWidth = wd; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2 + rr(-10, 10), (y + y2) / 2 + rr(-10, 10), x2, y2); c.stroke();
      if (depth <= 0 || len < 14) {
        for (let k = 0; k < 6; k++) { const bx = x2 + rr(-16, 16), by = y2 + rr(-12, 12); c.fillStyle = pick(['#ffffff', '#f6eef0', '#f3d6dc', '#fbeff2']); c.beginPath(); c.arc(bx, by, rr(3, 6), 0, TAU); c.fill(); c.fillStyle = '#d86a7a'; c.beginPath(); c.arc(bx, by, 1.2, 0, TAU); c.fill(); }
        return;
      }
      const n = 2 + (rnd() < .4 ? 1 : 0);
      for (let i = 0; i < n; i++) branch(x2, y2, a + rr(-0.7, 0.7), len * rr(0.62, 0.8), wd * 0.68, depth - 1);
    };
    c.fillStyle = '#7fb59a'; c.fillRect(0, base - 10, tw, th);
    for (let i = 0; i < 600; i++) brush(c, rnd() * tw, rr(base - 10, th), rr(-.2, .2), rr(10, 22), rr(2, 4), jitter(pick(['#7fb59a', '#93c4a2', '#6aa088']), 18));
    for (let i = 0; i < 6; i++) { const x = rr(80, tw - 80); wrap(() => branch(x, base, -Math.PI / 2 + rr(-.2, .2), rr(70, 100), 10, 5)); }
  }
  return cv;
}

function buildGroundPattern(p, seed) {
  rs = seed;
  const N = 256; // 128 world units at 2x
  const cv = mkCanvas(N, N), c = cv.getContext('2d');
  c.fillStyle = p.pal.ground[0]; c.fillRect(0, 0, N, N); c.lineCap = 'round';
  const n = lowQuality ? 260 : 420;
  for (let i = 0; i < n; i++) {
    const x = rnd() * N, y = rnd() * N, a = rr(-0.5, 0.5) + (p.id === 'wheat' ? -0.9 : 0);
    const jc = jitter(pick(p.pal.ground), 24), ln = rr(14, 34), wd = rr(4, 9);
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) brush(c, x + ox, y + oy, a, ln, wd, jc);
  }
  return cv;
}

function zoneSeed(i) { return 1000 + i * 7919; }
function ensureZone(i) {
  if (i < 0) return null;
  if (zoneCache.has(i)) return zoneCache.get(i);
  const p = PAINTINGS[i % NZ];
  const rec = paintImgs[i % NZ];
  const R = Math.min(S, lowQuality ? 0.75 : 1.1);
  let sky;
  const skyH = viewH;
  if (p.sky && rec.ok && rec.img.naturalWidth) sky = buildImageSky(p, rec, SKY_TW, skyH * 0.78, R);
  else { sky = buildProceduralSky(p, SKY_TW, skyH * 0.78, R, zoneSeed(i)); sky.tw = SKY_TW; }
  const z = {
    p, sky, skyH: skyH * 0.78,
    far: buildFar(p, R, zoneSeed(i) + 1),
    mid: buildMid(p, R, zoneSeed(i) + 2),
    pat: ctx.createPattern(buildGroundPattern(p, zoneSeed(i) + 3), 'repeat')
  };
  if (z.pat.setTransform) { try { z.pat.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0])); } catch (e) {} }
  zoneCache.set(i, z);
  // drop far-away zones to save memory
  for (const k of zoneCache.keys()) if (k < i - 1 || k > i + 1) { if (k !== curZoneIdx() && k !== curZoneIdx() + 1) zoneCache.delete(k); }
  return z;
}

// ---------------------------------------------------------------- sprites
const SP = {};
function makeSprite(w, h, ox, oy, fn) {
  const R = Math.min(2, S * 1.05);
  const cv = mkCanvas(w * R, h * R), c = cv.getContext('2d');
  c.scale(R, R); c.translate(ox, oy); c.lineCap = 'round'; c.lineJoin = 'round';
  rs = (w * 31 + h * 17) | 0;
  fn(c);
  return { cv, w, h, ox, oy };
}
function glowSprite(rgb, size) {
  const cv = mkCanvas(size, size), c = cv.getContext('2d');
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(0.25, `rgba(${rgb},.55)`); g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g; c.fillRect(0, 0, size, size); return cv;
}
const INK = '#16203f';
function buildSprites() {
  SP.glowY = glowSprite('255,214,90', 96);
  SP.glowW = glowSprite('255,248,220', 96);
  SP.glowB = glowSprite('150,200,255', 96);
  SP.glowR = glowSprite('255,120,90', 96);
  SP.rock = makeSprite(64, 46, 32, 44, (c) => {
    c.fillStyle = '#5a6a8a'; c.beginPath(); c.ellipse(0, -20, 28, 20, 0, 0, TAU); c.fill();
    for (let i = 0; i < 40; i++) { const a = rr(0, TAU), r = rr(0, 1); brush(c, Math.cos(a) * 22 * r, -20 + Math.sin(a) * 15 * r, rr(-1, 1), rr(6, 12), rr(2, 4), jitter(pick(['#6f80a8', '#4a5878', '#8a98b8', '#3d4a68']), 20)); }
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.ellipse(0, -20, 28, 20, 0, 0, TAU); c.stroke();
  });
  SP.hay = makeSprite(64, 64, 32, 32, (c) => {
    c.fillStyle = '#e0b445'; c.beginPath(); c.arc(0, 0, 28, 0, TAU); c.fill();
    for (let r = 4; r < 28; r += 4) { const n = Math.round(r * 0.9); for (let j = 0; j < n; j++) { const a = j / n * TAU; brush(c, Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2, rr(5, 9), rr(1.8, 3), jitter(pick(['#f6dc6a', '#c9952e', '#e8c04a']), 24)); } }
    c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 28, 0, TAU); c.stroke();
    c.strokeStyle = '#8a4a2a'; c.lineWidth = 3; c.beginPath(); c.moveTo(-28, 0); c.lineTo(28, 0); c.stroke();
  });
  const crow = (up) => makeSprite(80, 50, 40, 25, (c) => {
    c.fillStyle = '#121528';
    c.beginPath(); c.ellipse(0, 0, 18, 9, -0.1, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-16, 0); c.lineTo(-28, -5); c.lineTo(-26, 6); c.fill();
    c.beginPath(); c.arc(16, -4, 7, 0, TAU); c.fill();
    c.fillStyle = '#e0a020'; c.beginPath(); c.moveTo(22, -5); c.lineTo(31, -2); c.lineTo(22, -1); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(18, -6, 1.8, 0, TAU); c.fill();
    c.fillStyle = '#1a1e38';
    c.beginPath(); c.moveTo(-6, -3);
    if (up) { c.quadraticCurveTo(-4, -26, 12, -22); c.quadraticCurveTo(4, -12, 6, -2); }
    else { c.quadraticCurveTo(-6, 20, 10, 22); c.quadraticCurveTo(4, 10, 6, 2); }
    c.fill();
  });
  SP.crowA = crow(true); SP.crowB = crow(false);
  // cottages: dark & lit
  const cottage = (lit, style) => makeSprite(140, 150, 70, 140, (c) => {
    const wall = style === 'cafe' ? '#e8b440' : pick(['#d9c79a', '#c8b88a', '#e0cfa0']);
    const roof = style === 'cafe' ? '#c0442a' : pick(['#b8502e', '#3a5a9a', '#a0482a']);
    c.fillStyle = wall; c.fillRect(-46, -70, 92, 70);
    for (let i = 0; i < 60; i++) brush(c, rr(-44, 44), rr(-68, -2), -Math.PI / 2 + rr(-.3, .3), rr(6, 12), rr(2, 4), jitter(wall, 28));
    c.fillStyle = roof; c.beginPath(); c.moveTo(-56, -68); c.lineTo(0, -118); c.lineTo(56, -68); c.closePath(); c.fill();
    for (let i = 0; i < 40; i++) { const y = rr(-114, -70), hw = (y + 118) / 50 * 54; brush(c, rr(-hw, hw), y, rr(-.3, .3), rr(8, 14), rr(2, 4), jitter(roof, 26)); }
    c.fillStyle = '#6a4a3a'; c.fillRect(22, -120, 12, 30);
    const wc = lit ? '#ffd95a' : '#1d2850';
    c.fillStyle = wc; c.fillRect(-34, -54, 20, 22); c.fillRect(14, -54, 20, 22);
    c.fillStyle = lit ? '#ffb84a' : '#2a1c18'; c.fillRect(-8, -36, 16, 36);
    c.strokeStyle = INK; c.lineWidth = 2.5;
    c.strokeRect(-34, -54, 20, 22); c.strokeRect(14, -54, 20, 22); c.strokeRect(-46, -70, 92, 70);
    c.beginPath(); c.moveTo(-24, -54); c.lineTo(-24, -32); c.moveTo(24, -54); c.lineTo(24, -32); c.stroke();
    c.beginPath(); c.moveTo(-56, -68); c.lineTo(0, -118); c.lineTo(56, -68); c.closePath(); c.stroke();
    if (style === 'cafe') {
      c.fillStyle = '#f6d24a'; c.beginPath(); c.moveTo(-54, -30); c.lineTo(54, -30); c.lineTo(46, -14); c.lineTo(-46, -14); c.fill(); c.stroke();
      c.fillStyle = '#2a8a6a'; for (let k = -2; k <= 2; k++) { c.beginPath(); c.arc(k * 18, -2, 5, 0, TAU); c.fill(); }
    }
  });
  rs = 77;
  SP.cottageDark = cottage(false, 'cottage'); rs = 77; SP.cottageLit = cottage(true, 'cottage');
  rs = 99; SP.cafeDark = cottage(false, 'cafe'); rs = 99; SP.cafeLit = cottage(true, 'cafe');
  const mill = (lit) => makeSprite(110, 190, 55, 180, (c) => {
    c.fillStyle = '#8a6a4a'; c.beginPath(); c.moveTo(-26, 0); c.lineTo(-16, -120); c.lineTo(16, -120); c.lineTo(26, 0); c.fill();
    for (let i = 0; i < 50; i++) brush(c, rr(-22, 22), rr(-118, -2), -Math.PI / 2, rr(8, 14), rr(2, 4), jitter('#8a6a4a', 28));
    c.fillStyle = '#5a3a2a'; c.beginPath(); c.moveTo(-22, -118); c.lineTo(0, -142); c.lineTo(22, -118); c.fill();
    c.fillStyle = lit ? '#ffd95a' : '#1d2850'; c.fillRect(-7, -90, 14, 18); c.fillRect(-8, -34, 16, 34);
    c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(-26, 0); c.lineTo(-16, -120); c.lineTo(16, -120); c.lineTo(26, 0); c.stroke();
    c.strokeRect(-7, -90, 14, 18);
  });
  SP.millDark = mill(false); SP.millLit = mill(true);
  SP.sunflower = makeSprite(56, 56, 28, 28, (c) => {
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU; brush(c, Math.cos(a) * 15, Math.sin(a) * 15, a, 14, 6, jitter('#f6c230', 30)); }
    c.fillStyle = '#6a3d12'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill();
    for (let i = 0; i < 14; i++) { c.fillStyle = jitter('#3a200a', 30); c.beginPath(); c.arc(rr(-6, 6), rr(-6, 6), 1.5, 0, TAU); c.fill(); }
  });
  SP.moon = makeSprite(56, 56, 28, 28, (c) => {
    c.fillStyle = '#ffe680'; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill();
    c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(8, -5, 15, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
    c.strokeStyle = '#fff6c0'; c.lineWidth = 2; for (let k = 0; k < 18; k++) { const a = k / 18 * TAU; brush(c, Math.cos(a) * 23, Math.sin(a) * 23, a + Math.PI / 2, 6, 2, '#fff6c0'); }
  });
  SP.swirl = makeSprite(56, 56, 28, 28, (c) => {
    for (let i = 0; i < 70; i++) { const tt = i / 70, a = tt * TAU * 2.4, r = 3 + tt * 20; brush(c, Math.cos(a) * r, Math.sin(a) * r, a + Math.PI / 2, 7, 3.5, jitter(i % 3 ? '#9ec3ec' : '#ffffff', 20)); }
  });
  SP.poppy = makeSprite(56, 56, 28, 28, (c) => {
    for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; c.fillStyle = jitter('#e0402a', 30); c.beginPath(); c.ellipse(Math.cos(a) * 9, Math.sin(a) * 9, 11, 8, a, 0, TAU); c.fill(); }
    c.fillStyle = '#1a1020'; c.beginPath(); c.arc(0, 0, 5, 0, TAU); c.fill();
  });
  SP.vignette = null;
}
function drawSp(sp, x, y, rot, sc) {
  if (!rot && !sc) { ctx.drawImage(sp.cv, x - sp.ox, y - sp.oy, sp.w, sp.h); return; }
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (sc) ctx.scale(sc, sc);
  ctx.drawImage(sp.cv, -sp.ox, -sp.oy, sp.w, sp.h); ctx.restore();
}

// ---------------------------------------------------------------- audio
const AU = {
  ac: null, master: null, musicGain: null, sfxGain: null, delay: null, on: store.get('sound', true),
  nextNote: 0, step: 0,
  init() {
    if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const ac = this.ac = new AC();
    this.master = ac.createGain(); this.master.gain.value = this.on ? 0.9 : 0; this.master.connect(ac.destination);
    this.musicGain = ac.createGain(); this.musicGain.gain.value = 0.32;
    this.sfxGain = ac.createGain(); this.sfxGain.gain.value = 0.6;
    const d = this.delay = ac.createDelay(1); d.delayTime.value = 0.33;
    const fb = ac.createGain(); fb.gain.value = 0.32; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.master);
    this.musicGain.connect(this.master); this.musicGain.connect(d);
    this.sfxGain.connect(this.master);
    this.nextNote = ac.currentTime + 0.1;
  },
  setOn(v) { this.on = v; store.set('sound', v); if (this.master) this.master.gain.setTargetAtTime(v ? 0.9 : 0, this.ac.currentTime, 0.05); },
  tone(freq, when, dur, type, vol, dest, slide) {
    const ac = this.ac; const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, when);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, when + dur);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g); g.connect(dest || this.sfxGain); o.start(when); o.stop(when + dur + 0.05);
  },
  noise(when, dur, vol, freq) {
    const ac = this.ac; const len = Math.ceil(ac.sampleRate * dur); const b = ac.createBuffer(1, len, ac.sampleRate); const ch = b.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = ac.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(when);
  },
  mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  sfx(name, k) {
    if (!this.ac || !this.on) return; const n = this.ac.currentTime;
    if (name === 'orb') { const m = 79 + [0, 2, 4, 7, 9, 12, 14][Math.min(6, k | 0)]; this.tone(this.mtof(m), n, 0.25, 'sine', 0.18); this.tone(this.mtof(m + 12), n + 0.02, 0.15, 'triangle', 0.05); }
    else if (name === 'jump') { this.noise(n, 0.18, 0.25, 900); this.tone(300, n, 0.15, 'sine', 0.08, null, 520); }
    else if (name === 'djump') { this.noise(n, 0.22, 0.25, 1400); this.tone(420, n, 0.18, 'sine', 0.08, null, 820); }
    else if (name === 'deliver') { [0, 4, 7, 12].forEach((s, i) => this.tone(this.mtof(72 + s + (k || 0)), n + i * 0.07, 0.6, 'triangle', 0.12)); }
    else if (name === 'hit') { this.tone(140, n, 0.35, 'sawtooth', 0.15, null, 50); this.noise(n, 0.3, 0.4, 300); }
    else if (name === 'power') { [0, 5, 9, 12, 17].forEach((s, i) => this.tone(this.mtof(74 + s), n + i * 0.05, 0.3, 'sine', 0.12)); }
    else if (name === 'zone') { [0, 7, 12, 16, 19].forEach((s, i) => this.tone(this.mtof(60 + s), n + i * 0.12, 1.4, 'triangle', 0.09)); }
    else if (name === 'over') { [12, 7, 3, 0].forEach((s, i) => this.tone(this.mtof(60 + s), n + i * 0.18, 0.8, 'triangle', 0.12)); }
    else if (name === 'land') { this.noise(n, 0.08, 0.15, 400); }
  },
  music(dt, zoneP, playing) {
    if (!this.ac || !this.on) return;
    const ac = this.ac, spb = 60 / 96 / 2; // eighth notes
    while (this.nextNote < ac.currentTime + 0.25) {
      const roots = zoneP.music; const bar = Math.floor(this.step / 8) % roots.length; const root = roots[bar];
      const pos = this.step % 8; const when = this.nextNote;
      const penta = [0, 2, 4, 7, 9, 12, 14, 16];
      const isMinor = root === 57 || root === 59;
      const chord = isMinor ? [0, 3, 7, 12, 15] : [0, 4, 7, 12, 16];
      if (pos === 0) { this.tone(this.mtof(root - 24), when, spb * 7, 'sine', 0.22, this.musicGain); this.tone(this.mtof(root - 12), when, spb * 6, 'triangle', 0.06, this.musicGain); }
      const arpIdx = [0, 2, 1, 3, 2, 4, 3, 1][pos];
      this.tone(this.mtof(root + chord[arpIdx]), when, spb * 2.2, 'triangle', 0.07, this.musicGain);
      if (playing && (pos === 3 || pos === 6) && Math.random() < 0.55) this.tone(this.mtof(root + 12 + pick(penta)), when, spb * 3, 'sine', 0.06, this.musicGain);
      this.nextNote += spb; this.step++;
    }
  }
};

// ---------------------------------------------------------------- game state
const ZONE_LEN = 2000 * 10 / 1; // world units per painting (1 m = 10 units → 2 km)
const UNIT_PER_M = 10;
let state = 'menu';
let seedA = 1, seedB = 2, seedC = 3;
let gaps = [], ents = [], parts = [], pops = [];
let nextFeatureX = 0, lastHouseX = 0, houseCount = 0;
let camX = 0, camY = 0, time = 0;
let score = 0, delivered = 0, housesLit = 0, combo = 0, bestCombo = 0;
let lastZone = -1, newlyUnlocked = [];
let hintsShown = {};
const firstRun = !store.get('played', false);
const R = { x: 0, y: 0, vy: 0, onGround: true, jumps: 0, glide: 1, holding: false, ang: 0, crank: 0, invuln: 0, shield: 0, magnet: 0, wings: 0, hearts: 3, carry: 0, cap: 8, speed: 300, wheelRot: 0, fallen: false };

function terr(x) { return -58 * Math.sin(x * 0.0019 + seedA) - 30 * Math.sin(x * 0.0047 + seedB) - 11 * Math.sin(x * 0.011 + seedC); }
function slopeAt(x) { return (terr(x + 3) - terr(x - 3)) / 6; }
function inGap(x) { for (let i = 0; i < gaps.length; i++) { const g = gaps[i]; if (x > g[0] && x < g[1]) return g; } return null; }
function curZoneIdx() { return Math.max(0, Math.floor(R.x / ZONE_LEN)); }

function resetWorld(playing) {
  rs = (Date.now() & 0xffff) + 7;
  seedA = rr(0, 6); seedB = rr(0, 6); seedC = rr(0, 6);
  gaps = []; ents = []; parts = []; pops = [];
  Object.assign(R, { x: 0, y: terr(0), vy: 0, onGround: true, jumps: 0, glide: 1, holding: false, ang: 0, invuln: 0, shield: 0, magnet: 0, wings: 0, hearts: 3, carry: 0, cap: 8, speed: 300, fallen: false });
  nextFeatureX = 900; lastHouseX = 300; houseCount = 0;
  score = 0; delivered = 0; housesLit = 0; combo = 0; bestCombo = 0; lastZone = playing ? -1 : 0; newlyUnlocked = [];
  camX = R.x; camY = terr(R.x);
  hintsShown = {};
}

// ---------------------------------------------------------------- level generation
function spawnOrbArc(x0, x1, peak) {
  const n = Math.max(3, Math.round((x1 - x0) / 46));
  for (let i = 0; i <= n; i++) {
    const tt = i / n, x = lerp(x0, x1, tt);
    const base = Math.min(terr(x0), terr(x1));
    ents.push({ type: 'orb', x, y: lerp(terr(x0), terr(x1), tt) - 40 - Math.sin(tt * Math.PI) * peak + (base - base), ph: rnd() * TAU });
  }
}
function spawnOrbLine(x0, n, h) { for (let i = 0; i < n; i++) { const x = x0 + i * 44; ents.push({ type: 'orb', x, y: terr(x) - h, ph: rnd() * TAU }); } }

function generate() {
  const limit = camX + viewW + 600;
  while (nextFeatureX < limit) {
    const x = nextFeatureX;
    const dist = x / UNIT_PER_M;
    const d = clamp(dist / 3000, 0, 1);
    const speed = speedAt(x);
    const zi = Math.floor(x / ZONE_LEN), zp = PAINTINGS[zi % NZ];
    // keep the first stretch of each painting calm so the intro is readable
    const inZone = x - zi * ZONE_LEN;
    let len = 0;
    if (x - lastHouseX > rr(1000, 1400)) {
      houseCount++;
      const kind = houseCount % 5 === 0 ? 'mill' : (zp.id === 'cafe' || rnd() < 0.25 ? 'cafe' : 'cottage');
      ents.push({ type: 'house', kind, x: x + 60, y: terr(x + 60), lit: false, checked: false, spin: rnd() * TAU });
      spawnOrbLine(x - 140, 3, 46);
      lastHouseX = x; len = 220;
    } else if (inZone < 500) {
      spawnOrbLine(x, 4, 46); len = 260;
    } else {
      const roll = rnd();
      const wGap = 0.22 + d * 0.12, wRock = 0.15, wHay = 0.08 + d * 0.08, wCrow = zp.id === 'wheat' ? 0.2 : 0.1, wPow = 0.07;
      let acc = 0;
      if (roll < (acc += wGap)) {
        const gw = clamp(rr(120, 170) + speed * rr(0.12, 0.38) * (0.6 + d * 0.6), 120, speed * 0.85);
        const g0 = x + 80, g1 = g0 + gw;
        gaps.push([g0, g1]);
        spawnOrbArc(g0 - 40, g1 + 40, 110 + gw * 0.2);
        len = gw + 220;
      } else if (roll < (acc += wRock)) {
        const xx = x + 60; ents.push({ type: 'rock', x: xx, y: terr(xx) });
        if (rnd() < 0.5 && d > 0.3) { const x2 = xx + rr(200, 260); ents.push({ type: 'rock', x: x2, y: terr(x2) }); len = 380; }
        else { spawnOrbArc(xx - 90, xx + 90, 90); len = 260; }
      } else if (roll < (acc += wHay)) {
        const xx = x + 420; ents.push({ type: 'hay', x: xx, y: terr(xx) - 28, rot: 0, vx: -rr(90, 150) });
        len = 300;
      } else if (roll < (acc += wCrow)) {
        const low = rnd() < 0.55;
        const xx = x + 80; ents.push({ type: 'crow', x: xx, base: low ? 52 : 150, y: terr(xx) - (low ? 52 : 150), ph: rnd() * TAU });
        if (low) spawnOrbArc(xx - 90, xx + 90, 100); else spawnOrbLine(xx - 60, 4, 40);
        len = 280;
      } else if (roll < (acc += wPow)) {
        const kinds = ['magnet', 'shield', 'wings', 'magnet', 'shield', 'wings', R.hearts < 3 ? 'heart' : 'magnet'];
        const xx = x + 80; ents.push({ type: 'power', kind: pick(kinds), x: xx, y: terr(xx) - 110, ph: 0 });
        spawnOrbLine(xx - 120, 3, 46);
        len = 240;
      } else {
        if (rnd() < 0.5) spawnOrbLine(x, (rr(4, 7)) | 0, rnd() < 0.5 ? 46 : 120);
        else { const xx = x + 40; spawnOrbArc(xx, xx + 260, 140); }
        len = 300;
      }
    }
    nextFeatureX = x + len + rr(160, 300) + speed * 0.25;
  }
}

function speedAt(x) { return Math.min(560, 300 + (x / UNIT_PER_M) * 0.075); }

// ---------------------------------------------------------------- input
function press() {
  if (state !== 'play') return;
  AU.init();
  R.holding = true;
  if (R.wings > 0) return;
  if (R.onGround) { R.vy = -820; R.onGround = false; R.jumps = 1; AU.sfx('jump'); puff(R.x - 20, R.y, 6); }
  else if (R.jumps < 2 && !R.fallen) { R.vy = -700; R.jumps = 2; AU.sfx('djump'); swirlBurst(R.x, R.y - 30); }
}
function release() { R.holding = false; }
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
window.addEventListener('pointerup', release);
window.addEventListener('pointercancel', release);
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); if (state === 'menu') startGame(); else press(); }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'play') pauseGame(); else if (state === 'paused') resumeGame(); }
});
window.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') release(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });

// ---------------------------------------------------------------- particles
function puff(x, y, n) { for (let i = 0; i < n; i++) parts.push({ k: 'dust', x, y: y - 4, vx: rr(-80, -20), vy: rr(-60, -10), life: 0, max: rr(.3, .6), s: rr(4, 9) }); }
function sparkle(x, y, n, col) { for (let i = 0; i < n; i++) { const a = rr(0, TAU), v = rr(60, 220); parts.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: rr(.3, .7), s: rr(10, 22), col }); } }
function swirlBurst(x, y) { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; parts.push({ k: 'ring', x, y, a, vx: 0, vy: 0, life: 0, max: .45, s: 6 }); } }
function popText(x, y, text, col, big) { pops.push({ x, y, text, col: col || '#fff3a0', life: 0, max: 1.1, big }); }

// ---------------------------------------------------------------- HUD / DOM
const el = {
  hud: $('#hud'), score: $('#hScore'), dist: $('#hDist'), carry: $('#hCarry'), cap: $('#hCap'), basket: $('#hBasketPill'),
  comboPill: $('#hComboPill'), combo: $('#hCombo'), hearts: $('#hHearts'), powers: $('#hPowers'), toast: $('#toast'),
  menu: $('#menu'), over: $('#over'), pause: $('#pause'), how: $('#how'), gallery: $('#gallery'), detail: $('#detail'), intro: $('#intro')
};
const hudCache = {};
function setText(node, key, v) { if (hudCache[key] !== v) { hudCache[key] = v; node.textContent = v; } }
function updateHUD() {
  setText(el.score, 's', String(Math.floor(score)));
  setText(el.dist, 'd', String(Math.floor(R.x / UNIT_PER_M)));
  setText(el.carry, 'c', String(R.carry)); setText(el.cap, 'cap', String(R.cap));
  const full = R.carry >= R.cap; if (hudCache.full !== full) { hudCache.full = full; el.basket.classList.toggle('full', full); }
  const ch = combo > 1; if (hudCache.ch !== ch) { hudCache.ch = ch; el.comboPill.classList.toggle('hidden', !ch); }
  setText(el.combo, 'cb', String(combo));
  const hk = R.hearts + '|' + R.shield;
  if (hudCache.h !== hk) { hudCache.h = hk; let s = ''; for (let i = 0; i < 3; i++) s += `<span class="${i < R.hearts ? '' : 'off'}">❤️</span>`; if (R.shield) s += '<span>🌙</span>'; el.hearts.innerHTML = s; }
  const pk = (R.magnet > 0 ? 'm' + Math.ceil(R.magnet) : '') + (R.wings > 0 ? 'w' + Math.ceil(R.wings) : '');
  if (hudCache.p !== pk) { hudCache.p = pk; let s = ''; if (R.magnet > 0) s += `<span class="power">🌻 ${Math.ceil(R.magnet)}</span>`; if (R.wings > 0) s += `<span class="power">🌀 ${Math.ceil(R.wings)}</span>`; el.powers.innerHTML = s; }
}
let toastTimer = 0;
function toast(msg, dur) { el.toast.textContent = msg; el.toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('show'), dur || 1800); }
function bumpBasket() { el.basket.classList.add('bump'); setTimeout(() => el.basket.classList.remove('bump'), 120); }

function applyLang() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i]').forEach((n) => { const v = T[lang][n.dataset.i]; if (typeof v === 'string') n.textContent = v; });
  const hl = $('#howList');
  const icons = ['👆', '🌀', '✨', '🏠', '🌬️', '🪨', '🌻', '🖼️'];
  hl.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8].map((i, k) => `<li><span class="ic">${icons[k]}</span><span>${t('how' + i)}</span></li>`).join('');
  const lb = lang === 'zh' ? '中 / EN' : 'EN / 中';
  $('#btnLang').textContent = lb; $('#btnPauseLang').textContent = lb;
  document.title = lang === 'zh' ? '星涡信使 · 骑进梵高的画' : "Swirlstar Courier · Ride into Van Gogh";
  refreshMenu(); buildGallery();
}
function toggleLang() { lang = lang === 'zh' ? 'en' : 'zh'; store.set('lang', lang); applyLang(); }
function refreshSoundBtns() { const s = AU.on ? '♪ ON' : '♪ OFF'; $('#btnSound').textContent = s; $('#btnPauseSound').textContent = s; }
function toggleSound() { AU.init(); AU.setOn(!AU.on); refreshSoundBtns(); }
function refreshMenu() {
  $('#mBest').textContent = store.get('best', 0);
  $('#mUnlocked').textContent = store.get('unlocked', []).length;
}

// gallery
function paintingThumb(i, w, h) {
  const rec = paintImgs[i];
  if (rec.ok) { const img = document.createElement('img'); img.src = rec.img.src; img.alt = PAINTINGS[i].title[lang]; return img; }
  const p = PAINTINGS[i];
  const cv = mkCanvas(w, h); const c = cv.getContext('2d');
  const sky = buildProceduralSky(p, 400, 300, 1, zoneSeed(i));
  c.drawImage(sky.cv, 0, 0, w, h);
  const mid = buildMid(p, 0.5, zoneSeed(i) + 2); c.drawImage(mid, 0, 0, mid.width, mid.height, 0, h * 0.45, w * 2, h * 0.55);
  return cv;
}
const thumbCache = {};
function buildGallery() {
  const grid = $('#galleryGrid'); grid.innerHTML = '';
  const un = store.get('unlocked', []);
  PAINTINGS.forEach((p, i) => {
    const locked = !un.includes(p.id);
    const item = document.createElement('button'); item.className = 'g-item' + (locked ? ' locked' : '');
    const th = document.createElement('div'); th.className = 'g-thumb';
    const key = i + (paintImgs[i].ok ? 'i' : 'p');
    if (!thumbCache[key]) thumbCache[key] = paintingThumb(i, 240, 180);
    th.appendChild(thumbCache[key].cloneNode ? (thumbCache[key].tagName === 'CANVAS' ? cloneCanvas(thumbCache[key]) : thumbCache[key].cloneNode()) : thumbCache[key]);
    if (locked) { const l = document.createElement('div'); l.className = 'g-lock'; l.textContent = '🔒'; th.appendChild(l); }
    item.appendChild(th);
    const nm = document.createElement('div'); nm.className = 'g-name'; nm.textContent = locked ? t('locked') : p.title[lang]; item.appendChild(nm);
    const yr = document.createElement('div'); yr.className = 'g-year'; yr.textContent = locked ? `${(i * 2)}–${i * 2 + 2} km` : p.year; item.appendChild(yr);
    if (!locked) item.addEventListener('click', () => openDetail(i));
    grid.appendChild(item);
  });
}
function cloneCanvas(src) { const c = mkCanvas(src.width, src.height); c.getContext('2d').drawImage(src, 0, 0); return c; }
function openDetail(i) {
  const p = PAINTINGS[i], rec = paintImgs[i];
  const img = $('#detailImg'), cv = $('#detailCanvas');
  if (rec.ok) { img.src = rec.img.src; img.classList.remove('hidden'); cv.classList.add('hidden'); }
  else { img.classList.add('hidden'); cv.classList.remove('hidden'); const th = paintingThumb(i, 480, 360); cv.width = th.width; cv.height = th.height; cv.getContext('2d').drawImage(th, 0, 0); }
  $('#detailTitle').textContent = p.title[lang];
  $('#detailMeta').textContent = `Vincent van Gogh · ${p.year} · ${p.place[lang]} · ${p.museum[lang]}`;
  $('#detailFact').textContent = p.fact[lang];
  show(el.detail);
}
function show(n) { n.classList.remove('hidden'); }
function hide(n) { n.classList.add('hidden'); }
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', (e) => { hide(e.target.closest('.screen')); }));

function playIntro(zi) {
  const p = PAINTINGS[zi % NZ], rec = paintImgs[zi % NZ];
  const img = $('#introImg'), cv = $('#introCanvas');
  if (rec.ok) { img.src = rec.img.src; img.style.display = ''; cv.style.display = 'none'; }
  else { img.removeAttribute('src'); img.style.display = 'none'; cv.style.display = ''; const th = paintingThumb(zi % NZ, 400, 300); cv.width = th.width; cv.height = th.height; cv.getContext('2d').drawImage(th, 0, 0); }
  $('#introTitle').textContent = p.title[lang];
  $('#introYear').textContent = `Vincent van Gogh · ${p.year} · ${p.place[lang]}`;
  el.intro.classList.remove('run'); void el.intro.offsetWidth; el.intro.classList.add('run');
  AU.sfx('zone');
  // unlock
  const un = store.get('unlocked', []);
  if (!un.includes(p.id)) { un.push(p.id); store.set('unlocked', un); newlyUnlocked.push(p.title[lang]); }
  setTimeout(() => { if (state === 'play') toast(p.tip[lang], 2600); }, 3200);
}

// ---------------------------------------------------------------- game flow
function startGame() {
  AU.init();
  resetWorld(true);
  state = 'play';
  hide(el.menu); hide(el.over); hide(el.pause); show(el.hud);
  for (const k in hudCache) delete hudCache[k];
  ensureZone(0); ensureZone(1);
  store.set('played', true);
}
function pauseGame() { if (state !== 'play') return; state = 'paused'; show(el.pause); }
function resumeGame() { if (state !== 'paused') return; state = 'play'; hide(el.pause); lastT = performance.now(); }
function quitToMenu() { state = 'menu'; hide(el.pause); hide(el.over); hide(el.hud); resetWorld(false); refreshMenu(); show(el.menu); }
function gameOver() {
  state = 'over'; AU.sfx('over');
  const s = Math.floor(score), best = store.get('best', 0), nb = s > best;
  if (nb) store.set('best', s);
  $('#oScore').textContent = s; $('#oDist').textContent = Math.floor(R.x / UNIT_PER_M);
  $('#oDelivered').textContent = delivered; $('#oHouses').textContent = housesLit; $('#oBest').textContent = Math.max(s, best);
  $('#oNewBest').classList.toggle('hidden', !nb);
  $('#oUnlocks').innerHTML = newlyUnlocked.map((n) => `<span class="u">🖼️ ${t('unlockedNew')}${n}</span>`).join('');
  setTimeout(() => { if (state === 'over') { hide(el.hud); show(el.over); } }, 900);
  buildGallery();
}
$('#btnStart').addEventListener('click', startGame);
$('#btnAgain').addEventListener('click', startGame);
$('#btnGallery').addEventListener('click', () => { buildGallery(); show(el.gallery); });
$('#btnHow').addEventListener('click', () => show(el.how));
$('#btnLang').addEventListener('click', toggleLang);
$('#btnPauseLang').addEventListener('click', toggleLang);
$('#btnSound').addEventListener('click', toggleSound);
$('#btnPauseSound').addEventListener('click', toggleSound);
$('#btnPause').addEventListener('click', (e) => { e.stopPropagation(); pauseGame(); });
$('#btnPause').addEventListener('pointerdown', (e) => e.stopPropagation());
$('#btnResume').addEventListener('click', resumeGame);
$('#btnQuit').addEventListener('click', quitToMenu);
$('#btnOverMenu').addEventListener('click', quitToMenu);
$('#btnShare').addEventListener('click', async () => {
  const text = T[lang].shareText(Math.floor(score), Math.floor(R.x / UNIT_PER_M));
  const url = location.href.split('#')[0];
  try { if (navigator.share) { await navigator.share({ title: t('title'), text, url }); return; } } catch (e) { return; }
  try { await navigator.clipboard.writeText(text + ' ' + url); toast(t('copied')); } catch (e) {}
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); if (AU.ac) AU.ac.suspend(); } else if (AU.ac && AU.on) AU.ac.resume(); });

// ---------------------------------------------------------------- update
function hurt() {
  if (R.invuln > 0) return;
  if (R.shield) { R.shield = 0; R.invuln = 1.2; toast(t('shieldBreak'), 1200); sparkle(R.x, R.y - 40, 16, 'W'); AU.sfx('land'); return; }
  R.hearts--; R.invuln = 1.6; combo = 0;
  const lost = Math.ceil(R.carry / 2); R.carry -= lost;
  for (let i = 0; i < lost; i++) parts.push({ k: 'drop', x: R.x, y: R.y - 50, vx: rr(-160, 120), vy: rr(-420, -200), life: 0, max: 1.1, s: 14 });
  AU.sfx('hit'); try { navigator.vibrate && navigator.vibrate(60); } catch (e) {}
  shake = 0.35;
  if (R.hearts <= 0) gameOver();
}
let shake = 0;

function update(dt) {
  time += dt;
  const playing = state === 'play';
  if (state === 'over' || state === 'paused') { updateParts(dt); return; }
  // speed
  const sl = slopeAt(R.x);
  const base = playing ? speedAt(R.x) : 260;
  R.speed = lerp(R.speed, base * (1 + clamp(sl, -0.5, 0.5) * 0.35) * (R.wings > 0 ? 1.15 : 1), clamp(dt * 3, 0, 1));
  const prevY = R.y;
  let nx = R.x + R.speed * dt;
  // timers
  R.invuln = Math.max(0, R.invuln - dt); R.magnet = Math.max(0, R.magnet - dt); R.wings = Math.max(0, R.wings - dt);
  if (playing) generate();

  const gap = inGap(nx);
  const ground = terr(nx);
  if (R.wings > 0) {
    const target = ground - 230;
    R.vy = lerp(R.vy, (target - R.y) * 3, clamp(dt * 4, 0, 1));
    R.y += R.vy * dt; R.onGround = false; R.jumps = 1;
  } else if (R.onGround && !gap) {
    R.y = ground; R.vy = 0;
  } else {
    if (R.onGround && gap) { R.onGround = false; R.jumps = Math.max(R.jumps, 1); }
    R.vy += 2300 * dt;
    if (R.holding && R.vy > 0 && R.glide > 0 && !R.fallen) { R.vy = Math.min(R.vy, 150); R.glide -= dt / 1.4; if (!hintsShown.glided) hintsShown.glided = true; }
    R.vy = Math.min(R.vy, 1400);
    R.y += R.vy * dt;
    if (!gap && R.y >= ground) {
      if (prevY <= terr(R.x) + 32) { // landed
        R.y = ground; R.vy = 0; R.onGround = true; R.jumps = 0; R.glide = 1; AU.sfx('land'); puff(nx, ground, 4);
      } else { nx = R.x; R.fallen = true; } // hit cliff wall
    }
  }
  R.x = nx;
  if (!R.onGround && R.y > terr(R.x) + 420) {
    // fell into a gap
    if (playing) {
      const g = gaps.find((g) => g[1] > R.x - 400) || [R.x, R.x];
      hurt();
      if (state === 'play') { R.x = Math.max(g[1], R.x) + 50; R.y = terr(R.x) - 200; R.vy = 0; R.fallen = false; R.jumps = 1; R.invuln = Math.max(R.invuln, 1.6); sparkle(R.x, R.y, 12, 'B'); }
    } else { R.y = terr(R.x); R.onGround = true; R.fallen = false; }
  }
  // angle
  const targetAng = R.onGround ? Math.atan(slopeAt(R.x)) : clamp(R.vy / 2400, -0.35, 0.45);
  R.ang = lerp(R.ang, targetAng, clamp(dt * 10, 0, 1));
  R.crank += dt * R.speed / 22 * (R.onGround ? 1 : 0.4);
  R.wheelRot += dt * R.speed / 22;

  // menu autopilot: jump occasionally for show
  if (!playing && R.onGround && hash(Math.floor(time * 0.5)) > 0.8 && (time % 2) < dt * 1.5) { R.vy = -760; R.onGround = false; }

  // camera
  let cy = terr(R.x + 160) * 0.75 + terr(R.x) * 0.25;
  if (R.y < cy - viewH * 0.38) cy = R.y + viewH * 0.38;
  camY = lerp(camY, cy, clamp(dt * 4, 0, 1));
  camX = R.x;
  shake = Math.max(0, shake - dt);

  if (playing) updateEntities(dt);
  updateParts(dt);

  // zones
  const zi = curZoneIdx();
  if (playing && zi !== lastZone) {
    lastZone = zi;
    R.cap = Math.min(16, 8 + zi * 2);
    playIntro(zi);
    ensureZone(zi + 1);
    if (zi > 0) setTimeout(() => toast(t('speedUp'), 1400), 5600);
  }
  // first-run hints
  if (playing) {
    const m = R.x / UNIT_PER_M;
    if (!hintsShown.a && m > 30 && (firstRun || m < 60)) { hintsShown.a = 1; if (firstRun) toast(t('hJump'), 2200); }
    if (!hintsShown.b && m > 70 && firstRun) { hintsShown.b = 1; toast(t('hDouble'), 2200); }
    if (!hintsShown.c && m > 110 && firstRun) { hintsShown.c = 1; toast(t('hGlide'), 2200); }
    if (!hintsShown.d && R.carry > 0 && m > 20) { hintsShown.d = 1; setTimeout(() => toast(t('hDeliver'), 2400), firstRun ? 9000 : 200); }
    score += (R.speed * dt / UNIT_PER_M) * 0.5;
  }
}

function updateEntities(dt) {
  const rx = R.x, ry = R.y - 44, rr2 = 30;
  const left = camX - anchorX - 200;
  for (let i = ents.length - 1; i >= 0; i--) {
    const e = ents[i];
    if (e.x < left && e.type !== 'house') { ents.splice(i, 1); continue; }
    if (e.type === 'house' && e.x < left - 200) { ents.splice(i, 1); continue; }
    if (e.type === 'orb') {
      e.ph += dt * 3;
      const dx = e.x - rx, dy = e.y - ry, d2 = dx * dx + dy * dy;
      if (R.magnet > 0 && d2 < 280 * 280) { const d = Math.sqrt(d2) + 1; e.x -= dx / d * 700 * dt; e.y -= dy / d * 700 * dt; }
      if (d2 < 46 * 46) {
        ents.splice(i, 1);
        if (R.carry < R.cap) { R.carry++; bumpBasket(); AU.sfx('orb', R.carry % 7); score += 2; }
        else { score += 1; AU.sfx('orb', 0); if (!hintsShown.full || time - hintsShown.full > 6) { hintsShown.full = time; toast(t('full'), 1500); } }
        sparkle(e.x, e.y, 5, 'Y');
      }
    } else if (e.type === 'rock') {
      const dx = e.x - rx, dy = (e.y - 20) - ry;
      if (dx * dx + dy * dy < (rr2 + 22) ** 2) { hurt(); e.hit = true; ents.splice(i, 1); sparkle(e.x, e.y - 20, 8, 'W'); }
    } else if (e.type === 'hay') {
      e.x += e.vx * dt; e.rot += e.vx * dt / 28;
      if (inGap(e.x)) { e.y += 400 * dt; } else e.y = terr(e.x) - 28;
      const dx = e.x - rx, dy = e.y - ry;
      if (dx * dx + dy * dy < (rr2 + 24) ** 2) { hurt(); ents.splice(i, 1); sparkle(e.x, e.y, 10, 'Y'); }
    } else if (e.type === 'crow') {
      e.ph += dt * 9; e.y = terr(e.x) - e.base + Math.sin(e.ph * 0.35) * 10; e.x -= 30 * dt;
      const dx = e.x - rx, dy = e.y - ry;
      if (dx * dx + dy * dy < (rr2 + 16) ** 2) { hurt(); ents.splice(i, 1); for (let k = 0; k < 8; k++) parts.push({ k: 'feather', x: e.x, y: e.y, vx: rr(-100, 100), vy: rr(-150, 0), life: 0, max: 1, s: 6, rot: rr(0, 6) }); }
    } else if (e.type === 'power') {
      e.ph += dt;
      const dx = e.x - rx, dy = (e.y + Math.sin(e.ph * 3) * 8) - ry;
      if (dx * dx + dy * dy < 52 * 52) {
        ents.splice(i, 1); AU.sfx('power'); sparkle(e.x, e.y, 14, 'W');
        if (e.kind === 'magnet') { R.magnet = 8; toast(t('magnet'), 1300); }
        else if (e.kind === 'shield') { R.shield = 1; toast(t('shield'), 1300); }
        else if (e.kind === 'wings') { R.wings = 4.5; toast(t('wings'), 1300); for (let k = 0; k < 14; k++) { const xx = R.x + 300 + k * 50; ents.push({ type: 'orb', x: xx, y: terr(xx) - 230 + Math.sin(k * 0.6) * 30, ph: k }); } }
        else if (e.kind === 'heart') { R.hearts = Math.min(3, R.hearts + 1); toast(t('heart'), 1300); }
      }
    } else if (e.type === 'house') {
      e.spin += dt * 1.5;
      if (!e.checked && rx > e.x - 20) {
        e.checked = true;
        if (R.carry > 0) {
          const n = R.carry; R.carry = 0;
          combo++; bestCombo = Math.max(bestCombo, combo);
          const mult = (1 + (combo - 1) * 0.5) * (e.kind === 'mill' ? 2 : 1);
          const pts = Math.round(n * 10 * mult);
          score += pts; delivered += n; housesLit++;
          e.lit = true;
          for (let k = 0; k < Math.min(n, 12); k++) parts.push({ k: 'fly', sx: R.x + 30, sy: R.y - 60, tx: e.x, ty: e.y - 50, x: R.x, y: R.y, life: -k * 0.05, max: 0.55, s: 16 });
          setTimeout(() => sparkle(e.x, e.y - 50, 18, 'Y'), 450);
          popText(e.x, e.y - 140, `+${pts}`, '#ffe27a', true);
          if (combo > 1) popText(e.x, e.y - 175, `${t('combo')} ×${combo}`, '#ffb86a');
          if (e.kind === 'mill') popText(e.x, e.y - 205, t('windmill'), '#cfe3ff');
          AU.sfx('deliver', Math.min(combo, 7));
        } else if (combo > 0 && delivered > 0) {
          combo = 0; toast(t('missed'), 1200);
        }
      }
    }
  }
  // drop gaps far behind
  while (gaps.length && gaps[0][1] < camX - anchorX - 400) gaps.shift();
}

function updateParts(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life += dt;
    if (p.life > p.max) { parts.splice(i, 1); continue; }
    if (p.life < 0) continue;
    if (p.k === 'fly') { const k = p.life / p.max; const e = k * k * (3 - 2 * k); p.x = lerp(p.sx, p.tx, e); p.y = lerp(p.sy, p.ty, e) - Math.sin(k * Math.PI) * 90; continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.k === 'drop' || p.k === 'feather') p.vy += 900 * dt;
    if (p.k === 'spark') { p.vx *= 0.92; p.vy *= 0.92; }
  }
  for (let i = pops.length - 1; i >= 0; i--) { const p = pops[i]; p.life += dt; p.y -= 40 * dt; if (p.life > p.max) pops.splice(i, 1); }
  // ambient: petals for almond, fireflies elsewhere
  if (parts.length < 60 && rnd() < dt * 6) {
    const zp = PAINTINGS[curZoneIdx() % NZ];
    const x = camX - anchorX + viewW + 20, y = camY - anchorY + rr(0, viewH * 0.8);
    if (zp.id === 'almond' || zp.id === 'sunflowers') parts.push({ k: 'petal', x, y, vx: rr(-160, -80), vy: rr(10, 50), life: 0, max: 8, s: rr(4, 7), rot: rr(0, 6), col: zp.id === 'almond' ? '#fbeff2' : '#f6c230' });
    else parts.push({ k: 'firefly', x: x - rr(0, viewW * 0.4), y: camY + rr(-260, 40), vx: rr(-20, 20), vy: rr(-15, 15), life: 0, max: rr(3, 6), s: rr(10, 18) });
  }
}

// ---------------------------------------------------------------- render
function drawLayerTiled(cv, tw, th, factor, topY) {
  // cv is in R scale; draw at units
  const off = ((camX * factor) % tw + tw) % tw;
  for (let x = -off; x < viewW; x += tw) ctx.drawImage(cv, x, topY, tw, th);
}

function drawZoneBack(z, alpha) {
  ctx.globalAlpha = alpha;
  const p = z.p;
  // sky
  const skyH = z.skyH;
  ctx.fillStyle = p.pal.sky[p.pal.sky.length - 1];
  ctx.fillRect(0, skyH - 2, viewW, viewH - skyH + 2);
  const sTop = clamp(-(camY - terr(camX)) * 0.04, -20, 20) - 10;
  drawLayerTiled(z.sky.cv, z.sky.tw, skyH + 10, 0.04, sTop);
  // twinkle
  if (z.sky.stars.length) {
    ctx.globalCompositeOperation = 'lighter';
    const off = ((camX * 0.04) % z.sky.tw + z.sky.tw) % z.sky.tw;
    for (const s of z.sky.stars) {
      const a = 0.35 + 0.25 * Math.sin(time * 2 + s.x);
      for (let x = s.x - off; x < viewW + 60; x += z.sky.tw) {
        if (x < -60) continue;
        const sz = s.r * (s.moon ? 9 : 7) * (1 + 0.1 * Math.sin(time * 3 + s.y));
        ctx.globalAlpha = alpha * a; ctx.drawImage(SP.glowY, x - sz / 2, s.y + sTop - sz / 2, sz, sz);
      }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha;
  }
  // far + mid
  const vy = -(camY) ;
  const farTop = anchorY - FAR_H + 40 + vy * 0.15 - (z.sky.img ? 5 : 60);
  drawLayerTiled(z.far, FAR_TW, FAR_H, 0.18, farTop);
  ctx.fillStyle = p.pal.far[0]; ctx.fillRect(0, farTop + FAR_H - 1, viewW, viewH);
  const midTop = anchorY - MID_H + 70 + vy * 0.35;
  drawLayerTiled(z.mid, MID_TW, MID_H, 0.42, midTop);
  ctx.fillStyle = p.pal.far[0]; ctx.fillRect(0, midTop + MID_H - 1, viewW, viewH); ctx.fillStyle = 'rgba(5,8,25,.55)'; ctx.fillRect(0, midTop + MID_H - 1, viewW, viewH);
  ctx.globalAlpha = 1;
}

function drawGround(z, x0, x1, alpha) {
  const p = z.p;
  const bottom = camY - anchorY + viewH + 40;
  const step = lowQuality ? 22 : 14;
  ctx.globalAlpha = alpha;
  // build continuous segments
  const segs = []; let s = x0;
  const gs = gaps.filter((g) => g[1] > x0 && g[0] < x1).sort((a, b) => a[0] - b[0]);
  for (const g of gs) { if (g[0] > s) segs.push([s, g[0]]); s = Math.max(s, g[1]); }
  if (s < x1) segs.push([s, x1]);
  ctx.fillStyle = z.pat;
  ctx.beginPath();
  for (const [a, b] of segs) {
    ctx.moveTo(a, bottom); ctx.lineTo(a, terr(a));
    for (let x = Math.ceil(a / step) * step; x < b; x += step) ctx.lineTo(x, terr(x));
    ctx.lineTo(b, terr(b)); ctx.lineTo(b, bottom); ctx.closePath();
  }
  ctx.fill();
  const dg = ctx.createLinearGradient(0, camY + 40, 0, bottom);
  dg.addColorStop(0, 'rgba(8,12,35,0)'); dg.addColorStop(1, 'rgba(8,12,35,.6)');
  ctx.fillStyle = dg; ctx.fill();
  // top edge
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.strokeStyle = p.pal.top; ctx.lineWidth = 9;
  ctx.beginPath();
  for (const [a, b] of segs) { ctx.moveTo(a, terr(a)); for (let x = Math.ceil(a / step) * step; x < b; x += step) ctx.lineTo(x, terr(x)); ctx.lineTo(b, terr(b)); }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(15,20,45,.35)'; ctx.lineWidth = 3; ctx.stroke();
  // cliff sides
  for (const g of gs) {
    for (const [ex, dir] of [[g[0], -1], [g[1], 1]]) {
      const ty = terr(ex);
      ctx.fillStyle = 'rgba(15,20,45,.5)';
      ctx.beginPath(); ctx.moveTo(ex, ty); ctx.lineTo(ex + dir * 16, ty + 40); ctx.lineTo(ex + dir * 6, bottom); ctx.lineTo(ex, bottom); ctx.fill();
    }
  }
  // tufts (deterministic per x)
  const tw = 20;
  ctx.lineWidth = 3.2;
  for (let ci = 0; ci < 2; ci++) {
    ctx.strokeStyle = p.pal.tuft[ci]; ctx.beginPath();
    for (let x = Math.floor(x0 / tw) * tw; x < x1; x += tw) {
      const h = hash(x * 0.37 + ci * 11);
      if (h < 0.35 || inGap(x)) continue;
      const y = terr(x), hh = (p.id === 'wheat' ? 26 : 12) * (0.5 + h), lean = Math.sin(time * 1.5 + x * 0.02) * 4 - 4;
      const xx = x + ci * 7;
      ctx.moveTo(xx, y + 2); ctx.quadraticCurveTo(xx + lean * 0.5, y - hh * 0.5, xx + lean, y - hh);
      if (h > 0.7) { ctx.moveTo(xx + 4, y + 2); ctx.quadraticCurveTo(xx + 4 + lean * 0.3, y - hh * 0.4, xx + 6 + lean, y - hh * 0.75); }
    }
    ctx.stroke();
  }
  // decorative lamps in river/cafe zones
  if (p.id === 'rhone' || p.id === 'cafe') {
    for (let x = Math.floor(x0 / 520) * 520 + 260; x < x1; x += 520) {
      if (inGap(x)) continue;
      const y = terr(x);
      ctx.strokeStyle = '#1a2040'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 110); ctx.stroke();
      ctx.fillStyle = '#ffe27a'; ctx.fillRect(x - 7, y - 126, 14, 16);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = alpha * (0.7 + 0.1 * Math.sin(time * 5 + x));
      ctx.drawImage(SP.glowY, x - 60, y - 178, 120, 120);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = alpha;
    }
  }
  ctx.globalAlpha = 1;
}

function drawOrb(x, y, ph, sc) {
  const s = (sc || 1);
  ctx.globalCompositeOperation = 'lighter';
  const g = 58 * s * (1 + 0.1 * Math.sin(ph * 2));
  ctx.drawImage(SP.glowY, x - g / 2, y - g / 2, g, g);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(x, y, 7 * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,122,.9)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(x, y, 12 * s, ph, ph + 2.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 12 * s, ph + Math.PI, ph + Math.PI + 2.2); ctx.stroke();
}

function drawEntities(x0, x1) {
  for (const e of ents) {
    if (e.x < x0 - 120 || e.x > x1 + 120) continue;
    if (e.type === 'house') {
      const sp = e.kind === 'mill' ? (e.lit ? SP.millLit : SP.millDark) : e.kind === 'cafe' ? (e.lit ? SP.cafeLit : SP.cafeDark) : (e.lit ? SP.cottageLit : SP.cottageDark);
      drawSp(sp, e.x, e.y + 8);
      if (e.kind === 'mill') {
        ctx.save(); ctx.translate(e.x, e.y + 8 - 120); ctx.rotate(e.spin);
        for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.fillStyle = '#e8dcc0'; ctx.fillRect(4, -7, 66, 14); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(4, -7, 66, 14); }
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill(); ctx.restore();
      }
      if (e.lit) {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + 0.15 * Math.sin(time * 4 + e.x);
        ctx.drawImage(SP.glowY, e.x - 110, e.y - 150, 220, 200);
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      } else if (!e.checked) {
        // beacon: soft hint that a window is waiting
        const a = 0.5 + 0.5 * Math.sin(time * 4);
        ctx.fillStyle = `rgba(255,240,180,${0.35 + a * 0.4})`;
        ctx.font = 'bold 30px serif'; ctx.textAlign = 'center';
        ctx.fillText('✦', e.x, e.y - (e.kind === 'mill' ? 210 : 140) - a * 6);
      }
    } else if (e.type === 'orb') drawOrb(e.x, e.y, e.ph);
    else if (e.type === 'rock') drawSp(SP.rock, e.x, e.y + 6);
    else if (e.type === 'hay') drawSp(SP.hay, e.x, e.y, e.rot);
    else if (e.type === 'crow') {
      drawSp(Math.sin(e.ph) > 0 ? SP.crowA : SP.crowB, e.x, e.y, 0, -1 === 0 ? 1 : 0);
      if (e.base < 100) { ctx.fillStyle = 'rgba(255,120,90,.8)'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', e.x, e.y - 26); }
    } else if (e.type === 'power') {
      const y = e.y + Math.sin(e.ph * 3) * 8;
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(e.kind === 'wings' || e.kind === 'shield' ? SP.glowB : e.kind === 'heart' ? SP.glowR : SP.glowY, e.x - 50, y - 50, 100, 100);
      ctx.globalCompositeOperation = 'source-over';
      drawSp(e.kind === 'magnet' ? SP.sunflower : e.kind === 'shield' ? SP.moon : e.kind === 'wings' ? SP.swirl : SP.poppy, e.x, y, e.kind === 'wings' ? -time * 3 : 0, 1.15);
    }
  }
}

function drawRider() {
  if (R.invuln > 0 && Math.floor(time * 14) % 2 === 0) return;
  ctx.save();
  ctx.translate(R.x, R.y); ctx.rotate(R.ang);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // magnet / shield aura
  if (R.shield || R.magnet > 0 || R.wings > 0) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 6);
    ctx.drawImage(R.magnet > 0 ? SP.glowY : SP.glowB, -90, -150, 180, 180);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  // wind swirls under wings
  if (R.wings > 0) {
    ctx.strokeStyle = 'rgba(200,225,255,.8)'; ctx.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const a = time * 8 + k * 2; ctx.beginPath(); ctx.arc(-10 + k * 20, 6, 14 + k * 4, a, a + 2.5); ctx.stroke(); }
  }
  const crank = R.crank;
  const C = [2, -26];
  const ped = (a) => [C[0] + Math.cos(a) * 11, C[1] + Math.sin(a) * 11];
  const hip = [-10, -66];
  const leg = (a, col) => {
    const p = ped(a);
    const dx = p[0] - hip[0], dy = p[1] - hip[1], d = Math.hypot(dx, dy), L = 24;
    const mx = (hip[0] + p[0]) / 2, my = (hip[1] + p[1]) / 2;
    const h = Math.sqrt(Math.max(0, L * L - (d / 2) * (d / 2)));
    const kx = mx + (-dy / d) * -h * -1, ky = my + (dx / d) * -h;
    ctx.strokeStyle = col; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(hip[0], hip[1]); ctx.lineTo(kx, ky); ctx.lineTo(p[0], p[1]); ctx.stroke();
    ctx.fillStyle = '#3a2418'; ctx.beginPath(); ctx.ellipse(p[0] + 3, p[1], 6, 3, 0, 0, TAU); ctx.fill();
  };
  // back leg
  leg(crank + Math.PI, '#20356a');
  // wheels
  const wheel = (cx) => {
    ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.arc(cx, -22, 21, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#f2d470'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, -22, 17, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(30,40,70,.7)'; ctx.lineWidth = 1.4; ctx.beginPath();
    for (let k = 0; k < 4; k++) { const a = R.wheelRot + k * Math.PI / 4; ctx.moveTo(cx + Math.cos(a) * 19, -22 + Math.sin(a) * 19); ctx.lineTo(cx - Math.cos(a) * 19, -22 - Math.sin(a) * 19); }
    ctx.stroke();
  };
  wheel(-30); wheel(32);
  // frame
  const RH = [-30, -22], FH = [32, -22], SE = [-12, -56], HD = [24, -60];
  ctx.strokeStyle = '#b8322a'; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(RH[0], RH[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(SE[0], SE[1]); ctx.lineTo(RH[0], RH[1]);
  ctx.moveTo(SE[0], SE[1]); ctx.lineTo(HD[0], HD[1]); ctx.lineTo(C[0], C[1]); ctx.moveTo(HD[0], HD[1]); ctx.lineTo(FH[0], FH[1]); ctx.stroke();
  ctx.strokeStyle = '#e8705a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(SE[0], SE[1] - 1); ctx.lineTo(HD[0], HD[1] - 1); ctx.stroke();
  // seat & bars
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-20, -60); ctx.lineTo(-4, -60); ctx.stroke();
  ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(HD[0], HD[1]); ctx.lineTo(22, -72); ctx.lineTo(14, -74); ctx.stroke();
  // basket with starlight
  ctx.fillStyle = '#a8742e'; ctx.beginPath(); ctx.moveTo(30, -70); ctx.lineTo(58, -70); ctx.lineTo(54, -50); ctx.lineTo(34, -50); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#6a4418'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let k = 0; k < 4; k++) { ctx.moveTo(32 + k * 7, -70); ctx.lineTo(35 + k * 6, -50); }
  ctx.moveTo(31, -62); ctx.lineTo(56, -62); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(30, -70); ctx.lineTo(58, -70); ctx.lineTo(54, -50); ctx.lineTo(34, -50); ctx.closePath(); ctx.stroke();
  if (R.carry > 0) {
    ctx.globalCompositeOperation = 'lighter';
    const g = 40 + Math.min(R.carry, 16) * 5;
    ctx.globalAlpha = 0.7 + 0.2 * Math.sin(time * 5);
    ctx.drawImage(SP.glowY, 44 - g / 2, -72 - g / 2, g, g);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const vis = Math.min(R.carry, 6);
    for (let k = 0; k < vis; k++) { ctx.fillStyle = '#fffbe0'; ctx.beginPath(); ctx.arc(36 + (k % 3) * 8, -73 - Math.floor(k / 3) * 6 + Math.sin(time * 6 + k) * 1.2, 4, 0, TAU); ctx.fill(); }
  }
  // scarf (behind body)
  ctx.strokeStyle = '#e0602a'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(2, -100);
  for (let k = 1; k <= 5; k++) ctx.lineTo(2 - k * 10, -100 + Math.sin(time * 12 - k * 0.9) * (2 + k * 1.4) + k * 1.5);
  ctx.stroke();
  // torso
  ctx.fillStyle = '#2d5aa6';
  ctx.beginPath(); ctx.moveTo(hip[0] - 8, hip[1] + 4); ctx.lineTo(hip[0] + 8, hip[1] + 4); ctx.lineTo(12, -100); ctx.lineTo(-2, -104); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#4a7ac8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hip[0] - 2, hip[1]); ctx.lineTo(4, -98); ctx.moveTo(hip[0] + 4, hip[1]); ctx.lineTo(9, -98); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(hip[0] - 8, hip[1] + 4); ctx.lineTo(hip[0] + 8, hip[1] + 4); ctx.lineTo(12, -100); ctx.lineTo(-2, -104); ctx.closePath(); ctx.stroke();
  // front leg
  leg(crank, '#2a4580');
  // arm
  ctx.strokeStyle = '#2d5aa6'; ctx.lineWidth = 6.5; ctx.beginPath(); ctx.moveTo(6, -96); ctx.lineTo(16, -82); ctx.lineTo(18, -74); ctx.stroke();
  ctx.fillStyle = '#f1c9a0'; ctx.beginPath(); ctx.arc(18, -73, 3.5, 0, TAU); ctx.fill();
  // head
  const hx = 10, hy = -116;
  ctx.fillStyle = '#f1c9a0'; ctx.beginPath(); ctx.arc(hx, hy, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d0702a'; ctx.beginPath(); ctx.arc(hx - 2, hy + 4, 8, 0.2, Math.PI - 0.3); ctx.fill(); // beard
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(hx + 5, hy - 2, 1.5, 0, TAU); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(hx, hy, 10, 0, TAU); ctx.stroke();
  // straw hat
  ctx.fillStyle = '#f2cf5a';
  ctx.beginPath(); ctx.ellipse(hx - 1, hy - 8, 17, 4.5, -0.08, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 9, hy - 9); ctx.quadraticCurveTo(hx - 8, hy - 22, hx + 1, hy - 21); ctx.quadraticCurveTo(hx + 9, hy - 21, hx + 8, hy - 9); ctx.fill();
  ctx.strokeStyle = '#a87a1a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(hx - 1, hy - 8, 17, 4.5, -0.08, 0, TAU); ctx.stroke();
  ctx.strokeStyle = '#3a5aa0'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(hx - 8, hy - 11); ctx.lineTo(hx + 8, hy - 11); ctx.stroke();
  ctx.restore();
}

function drawParts() {
  for (const p of parts) {
    if (p.life < 0) continue;
    const k = p.life / p.max, a = 1 - k;
    if (p.k === 'spark' || p.k === 'firefly') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = p.k === 'firefly' ? Math.sin(k * Math.PI) * 0.8 : a;
      const img = p.col === 'B' ? SP.glowB : p.col === 'W' ? SP.glowW : SP.glowY;
      ctx.drawImage(img, p.x - p.s / 2, p.y - p.s / 2, p.s, p.s);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    } else if (p.k === 'fly' || p.k === 'drop') {
      ctx.globalAlpha = p.k === 'drop' ? a : 1; drawOrb(p.x, p.y, time * 4, 0.8); ctx.globalAlpha = 1;
    } else if (p.k === 'dust') {
      ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#e8dcc0'; ctx.beginPath(); ctx.arc(p.x, p.y, p.s * (0.6 + k), 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    } else if (p.k === 'ring') {
      ctx.globalAlpha = a; ctx.strokeStyle = '#cfe3ff'; ctx.lineWidth = 3;
      const r = 10 + k * 50; ctx.beginPath(); ctx.arc(p.x, p.y, r, p.a, p.a + 0.3); ctx.stroke(); ctx.globalAlpha = 1;
    } else if (p.k === 'petal' || p.k === 'feather') {
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + time * 2); ctx.globalAlpha = p.k === 'feather' ? a : 0.9;
      ctx.fillStyle = p.k === 'feather' ? '#141830' : p.col; ctx.beginPath(); ctx.ellipse(0, 0, p.s, p.s * 0.5, 0, 0, TAU); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1;
      if (p.k === 'petal') p.vy = Math.sin(time * 2 + p.x * 0.01) * 30;
    }
  }
  for (const p of pops) {
    const a = 1 - p.life / p.max;
    ctx.globalAlpha = a; ctx.textAlign = 'center';
    ctx.font = `bold ${p.big ? 34 : 22}px Georgia, serif`;
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(15,20,50,.85)'; ctx.strokeText(p.text, p.x, p.y);
    ctx.fillStyle = p.col; ctx.fillText(p.text, p.x, p.y);
    ctx.globalAlpha = 1;
  }
}

function render() {
  const zf = R.x / ZONE_LEN, zi = Math.max(0, Math.floor(zf)), local = zf - zi;
  const z = ensureZone(zi);
  let z2 = null, blend = 0;
  const BL = 0.06;
  if (local > 1 - BL) { z2 = zoneCache.get(zi + 1) || ensureZone(zi + 1); blend = (local - (1 - BL)) / BL; }
  ctx.setTransform(S, 0, 0, S, 0, 0);
  ctx.globalAlpha = 1;
  drawZoneBack(z, 1);
  if (z2) drawZoneBack(z2, blend);
  // world
  const sx = shake > 0 ? (Math.random() - 0.5) * 12 * shake : 0, sy = shake > 0 ? (Math.random() - 0.5) * 12 * shake : 0;
  ctx.setTransform(S, 0, 0, S, (anchorX - camX + sx) * S, (anchorY - camY + sy) * S);
  const x0 = camX - anchorX - 20, x1 = camX - anchorX + viewW + 20;
  drawGround(z, x0, x1, 1);
  if (z2) drawGround(z2, x0, x1, blend);
  drawEntities(x0, x1);
  drawRider();
  drawParts();
  // glide meter
  if (state === 'play' && !R.onGround && R.holding && R.glide > 0 && R.vy >= 0 && R.wings <= 0) {
    ctx.strokeStyle = 'rgba(207,227,255,.85)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(R.x, R.y - 60, 64, -Math.PI / 2, -Math.PI / 2 + TAU * R.glide); ctx.stroke();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

// ---------------------------------------------------------------- loop & adaptive quality
let lastT = performance.now(), frameAcc = 0, frameN = 0, qualityChecked = false;
function loop(now) {
  let dt = (now - lastT) / 1000; lastT = now;
  if (dt > 0.1) dt = 0.1;
  // sub-step for stable physics
  const steps = dt > 1 / 45 ? 2 : 1;
  for (let i = 0; i < steps; i++) update(dt / steps);
  render();
  if (state === 'play' || state === 'menu') AU.music(dt, PAINTINGS[curZoneIdx() % NZ], state === 'play');
  if (state === 'play') updateHUD();
  // adaptive quality after ~4s of frames
  if (!qualityChecked && state !== 'paused') {
    frameAcc += dt; frameN++;
    if (frameAcc > 4) {
      qualityChecked = true;
      const avg = frameAcc / frameN;
      if (avg > 1 / 40 && DPR > 1) { DPR = 1; lowQuality = true; resize(); }
    }
  }
  requestAnimationFrame(loop);
}

let resizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });
window.addEventListener('orientationchange', () => setTimeout(resize, 250));

// boot
resetWorld(false);
resize();
applyLang();
refreshSoundBtns();
requestAnimationFrame(loop);
window.__swc = { warp(zi) { R.x = zi * ZONE_LEN + 30; R.y = terr(R.x); R.onGround = true; gaps = []; ents.length = 0; nextFeatureX = R.x + 500; lastHouseX = R.x - 900; camX = R.x; camY = R.y; }, R, get state() { return state; }, startGame, ents, get score() { return score; } };
})();
