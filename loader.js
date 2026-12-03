// Loading screen: Vincent rides his bicycle under a swirling starry sky while the 3D painting gets ready.
// Plain 2D canvas, no libraries, so it starts at once while three.js and the paintings are still downloading.
// It stops by itself as soon as #loading is hidden.
(function () {
  const box = document.getElementById('loading');
  if (!box) return;
  const cv = document.createElement('canvas');
  cv.className = 'load-art';
  cv.setAttribute('aria-hidden', 'true');
  box.insertBefore(cv, box.firstChild);
  const c = cv.getContext('2d');
  const sky = document.createElement('canvas'), s = sky.getContext('2d');
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;
  let W = 0, H = 0, dpr = 1, parts = [], t = 0, last = 0, raf = 0, scroll = 0;
  const SKY = ['#1d3c8c', '#2a55b0', '#3d6fd0', '#6d9be6', '#a9c8f2', '#f4e7a1', '#f2cf5a', '#e7f0ff'];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function size() {
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    W = box.clientWidth || window.innerWidth; H = box.clientHeight || window.innerHeight;
    for (const k of [cv, sky]) { k.width = Math.round(W * dpr); k.height = Math.round(H * dpr); }
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    s.setTransform(dpr, 0, 0, dpr, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    s.fillStyle = '#0b1a4a'; s.fillRect(0, 0, W, H);
    const n = Math.round(Math.min(900, W * H / 900));
    parts = []; for (let i = 0; i < n; i++) parts.push(spawn({}));
  }
  function spawn(p) { p.x = rnd(-20, W + 20); p.y = rnd(0, H * .72); p.life = rnd(40, 160); p.col = SKY[(Math.random() * (Math.random() < .82 ? 5 : SKY.length)) | 0]; p.w = rnd(1.2, 3.2); return p; }

  // two great swirls and a rolling wind, like the sky of the Starry Night
  const swirls = () => [[W * .34, H * .3, H * .2], [W * .62, H * .2, H * .13], [W * .14, H * .16, H * .09]];
  function flow(x, y, sw) {
    let vx = 1.1 + .5 * Math.sin(y / 60 + t * .4), vy = .35 * Math.sin(x / 90 + t * .3);
    for (const [cx, cy, r] of sw) { const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy, f = Math.exp(-d2 / (2 * r * r)) * 3.2; vx += -dy / r * f; vy += dx / r * f; }
    return [vx, vy];
  }
  function paintSky(dt) {
    s.globalCompositeOperation = 'source-over';
    s.fillStyle = 'rgba(11, 26, 74, 0.055)'; s.fillRect(0, 0, W, H);
    const sw = swirls(); s.lineCap = 'round';
    for (const p of parts) {
      const [vx, vy] = flow(p.x, p.y, sw), k = dt * 60 * .9, nx = p.x + vx * k, ny = p.y + vy * k;
      s.strokeStyle = p.col; s.lineWidth = p.w; s.globalAlpha = .55;
      s.beginPath(); s.moveTo(p.x, p.y); s.lineTo(nx, ny); s.stroke();
      p.x = nx; p.y = ny; p.life -= dt * 60;
      if (p.life < 0 || p.x > W + 30 || p.y < -30 || p.y > H * .78) spawn(p), p.x = Math.random() < .6 ? rnd(-20, 10) : p.x;
    }
    s.globalAlpha = 1;
  }

  function glow(x, y, r, col, rings) {
    const g = c.createRadialGradient(x, y, 0, x, y, r * 3.2); g.addColorStop(0, col); g.addColorStop(.35, 'rgba(244,231,161,.35)'); g.addColorStop(1, 'rgba(244,231,161,0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r * 3.2, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(244,231,161,.5)'; c.lineWidth = 1.4;
    for (let i = 1; i <= rings; i++) { const rr = r * (1 + i * .55) + Math.sin(t * 1.6 + i) * 1.5; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.stroke(); }
    c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  const hill = (x, base, amp) => base - amp * (Math.sin((x + scroll * .35) / 140) * .6 + Math.sin((x + scroll * .35) / 57) * .25);
  function cypress(x, gy, h, w) {
    c.fillStyle = '#0f2a22';
    c.beginPath(); c.moveTo(x - w / 2, gy);
    for (let i = 0; i <= 10; i++) { const k = i / 10, yy = gy - h * k, ww = w / 2 * (1 - k) * (1 + .25 * Math.sin(k * 14 + t * 2)); c.lineTo(x - ww, yy); }
    for (let i = 10; i >= 0; i--) { const k = i / 10, yy = gy - h * k, ww = w / 2 * (1 - k) * (1 + .25 * Math.sin(k * 14 + 1 + t * 2)); c.lineTo(x + ww, yy); }
    c.closePath(); c.fill();
    c.strokeStyle = 'rgba(70,120,80,.6)'; c.lineWidth = 2;
    for (let i = 1; i < 6; i++) { const k = i / 6, yy = gy - h * k; c.beginPath(); c.moveTo(x - w * .2 * (1 - k), yy + 6); c.quadraticCurveTo(x, yy - 4, x + w * .2 * (1 - k), yy + 6); c.stroke(); }
  }
  function house(x, gy, w, h, lit) {
    c.fillStyle = '#1b2b55'; c.fillRect(x, gy - h, w, h);
    c.fillStyle = '#132042'; c.beginPath(); c.moveTo(x - 3, gy - h); c.lineTo(x + w / 2, gy - h - h * .55); c.lineTo(x + w + 3, gy - h); c.fill();
    if (lit) { c.fillStyle = '#f2cf5a'; c.fillRect(x + w * .3, gy - h * .62, w * .22, h * .28); }
  }

  function rider(cx, gy, sc) {
    const r = 21 * sc, wb = 64 * sc, ax = cx - wb / 2, bx = cx + wb / 2, wy = gy - r;
    const spin = -scroll / r;
    for (const x of [ax, bx]) {
      c.strokeStyle = '#1a1414'; c.lineWidth = 3.2 * sc; c.beginPath(); c.arc(x, wy, r, 0, TAU); c.stroke();
      c.strokeStyle = 'rgba(244,239,226,.55)'; c.lineWidth = 1;
      for (let i = 0; i < 6; i++) { const a = spin + i * TAU / 6; c.beginPath(); c.moveTo(x, wy); c.lineTo(x + Math.cos(a) * r, wy + Math.sin(a) * r); c.stroke(); }
    }
    // frame
    const crank = [cx - 4 * sc, wy], seat = [cx - 10 * sc, wy - 34 * sc], bar = [bx - 6 * sc, wy - 38 * sc];
    c.strokeStyle = '#c8342b'; c.lineWidth = 3.4 * sc; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(ax, wy); c.lineTo(crank[0], crank[1]); c.lineTo(seat[0], seat[1] + 6 * sc); c.lineTo(ax, wy);
    c.moveTo(crank[0], crank[1]); c.lineTo(bar[0] - 4 * sc, bar[1] + 8 * sc); c.lineTo(seat[0], seat[1] + 6 * sc);
    c.moveTo(bx, wy); c.lineTo(bar[0], bar[1]); c.stroke();
    c.strokeStyle = '#1a1414'; c.lineWidth = 3 * sc; c.beginPath(); c.moveTo(bar[0] - 6 * sc, bar[1]); c.lineTo(bar[0] + 8 * sc, bar[1] - 2 * sc); c.stroke();
    // basket of starlight on the front
    c.fillStyle = '#a8742e'; c.fillRect(bx - 2 * sc, bar[1] + 2 * sc, 16 * sc, 11 * sc);
    for (let i = 0; i < 3; i++) { c.fillStyle = 'rgba(255,230,130,' + (.6 + .4 * Math.sin(t * 4 + i)) + ')'; c.beginPath(); c.arc(bx + (2 + i * 5) * sc, bar[1] + 1 * sc, 2.6 * sc, 0, TAU); c.fill(); }
    // legs: hip to pedal with a bent knee
    const hip = [seat[0] + 2 * sc, seat[1] - 2 * sc], pa = -scroll / (r * .55);
    for (const ph of [0, Math.PI]) {
      const px = crank[0] + Math.cos(pa + ph) * 9 * sc, py = crank[1] + Math.sin(pa + ph) * 9 * sc;
      const mx = (hip[0] + px) / 2 + 9 * sc, my = (hip[1] + py) / 2 - 3 * sc;
      c.strokeStyle = ph ? '#1f3d78' : '#2a4f96'; c.lineWidth = 5.5 * sc; c.beginPath(); c.moveTo(hip[0], hip[1]); c.lineTo(mx, my); c.lineTo(px, py); c.stroke();
      c.fillStyle = '#1a1414'; c.fillRect(px - 4 * sc, py - 1.5 * sc, 8 * sc, 3 * sc);
    }
    // body in the blue painter's smock, leaning toward the handlebar
    const sh = [hip[0] + 10 * sc, hip[1] - 26 * sc];
    c.strokeStyle = '#2f5fb8'; c.lineWidth = 12 * sc; c.beginPath(); c.moveTo(hip[0], hip[1]); c.lineTo(sh[0], sh[1]); c.stroke();
    c.strokeStyle = '#2a4f96'; c.lineWidth = 5 * sc; c.beginPath(); c.moveTo(sh[0], sh[1] + 2 * sc); c.lineTo(bar[0] - 2 * sc, bar[1] - 1 * sc); c.stroke();
    // the painting on his back
    c.save(); c.translate(hip[0] - 6 * sc, hip[1] - 22 * sc); c.rotate(-.35);
    c.fillStyle = '#b8862e'; c.fillRect(-11 * sc, -9 * sc, 22 * sc, 18 * sc);
    c.fillStyle = '#284c9e'; c.fillRect(-9 * sc, -7 * sc, 18 * sc, 14 * sc);
    c.fillStyle = '#f2cf5a'; c.beginPath(); c.arc(4 * sc, -3 * sc, 2.2 * sc, 0, TAU); c.fill();
    c.fillStyle = '#0f2a22'; c.fillRect(-6 * sc, -3 * sc, 3 * sc, 10 * sc);
    c.restore();
    // head: orange beard, straw hat
    const hx = sh[0] + 4 * sc, hy = sh[1] - 9 * sc;
    c.fillStyle = '#e9b48c'; c.beginPath(); c.arc(hx, hy, 7 * sc, 0, TAU); c.fill();
    c.fillStyle = '#d2682a'; c.beginPath(); c.arc(hx + 1 * sc, hy + 3.5 * sc, 5.5 * sc, 0, Math.PI); c.fill();
    c.fillStyle = '#f2cf5a'; c.beginPath(); c.ellipse(hx, hy - 5 * sc, 13 * sc, 3.4 * sc, -.08, 0, TAU); c.fill();
    c.fillStyle = '#e6b93e'; c.beginPath(); c.ellipse(hx, hy - 8 * sc, 6.5 * sc, 4.5 * sc, 0, Math.PI, TAU); c.fill();
    c.strokeStyle = '#b8862e'; c.lineWidth = 1.2 * sc; c.beginPath(); c.moveTo(hx - 6 * sc, hy - 6.5 * sc); c.lineTo(hx + 6 * sc, hy - 6.5 * sc); c.stroke();
  }

  function frame(now) {
    if (box.classList.contains('hidden') || !box.isConnected) { cancelAnimationFrame(raf); cv.remove(); return; }
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
    if (cv.width !== Math.round((box.clientWidth || window.innerWidth) * dpr)) size();
    t += dt; scroll += dt * 120;
    paintSky(dt);
    c.drawImage(sky, 0, 0, W, H);
    const m = Math.min(W, H);
    glow(W * .84, H * .14, m * .045, '#f4e7a1', 3);
    [[.16, .1, .012], [.46, .08, .01], [.7, .3, .011], [.28, .42, .009], [.92, .4, .01]].forEach(([x, y, r], i) => glow(W * x, H * y, m * r * (1 + .15 * Math.sin(t * 2 + i)), '#fff6cf', 2));
    // far hills and the village, then the near road
    const gy = H * .8, sc = Math.max(.9, Math.min(1.7, m / 420));
    c.fillStyle = '#1a2f66'; c.beginPath(); c.moveTo(0, H);
    for (let x = 0; x <= W; x += 8) c.lineTo(x, hill(x, H * .7, 22)); c.lineTo(W, H); c.fill();
    const span = 260, off = (scroll * .55) % span;
    for (let k = -1; k < W / span + 2; k++) { const x = k * span - off, id = Math.abs(Math.round((k * span - (scroll * .55 - off)) / span)); house(x + 30, hill(x + 30, H * .7, 22) + 4, 26, 20, id % 2 === 0); house(x + 70, hill(x + 70, H * .7, 22) + 6, 20, 16, id % 3 !== 1); }
    c.fillStyle = '#0d1a3c'; c.fillRect(0, gy, W, H - gy);
    c.strokeStyle = 'rgba(244,231,161,.22)'; c.lineWidth = 2;
    const dash = 46, d0 = scroll % dash; for (let x = -d0; x < W; x += dash) { c.beginPath(); c.moveTo(x, gy + 14); c.lineTo(x + 20, gy + 14); c.stroke(); }
    const cspan = 520, coff = scroll % cspan;
    for (let k = -1; k < W / cspan + 2; k++) cypress(k * cspan - coff + 120, gy + 2, 150 * sc, 34 * sc);
    rider(W * .5, gy + 2, sc);
    if (!still) raf = requestAnimationFrame(frame);
  }
  size(); window.addEventListener('resize', size);
  if (still) { for (let i = 0; i < 90; i++) { t += .016; paintSky(.016); } frame(performance.now()); }
  else raf = requestAnimationFrame(frame);
})();
