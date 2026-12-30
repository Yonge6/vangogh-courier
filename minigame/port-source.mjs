import { modelPackages } from './models.mjs';

export function patchOne(source, before, after) {
  const at = source.indexOf(before);
  if (at < 0 || source.includes(before, at + before.length)) {
    throw new Error('WeChat port expects one match for ' + before.slice(0, 94));
  }
  return source.slice(0, at) + after + source.slice(at + before.length);
}

function replaceRegion(source, open, close, replacement) {
  const start = source.indexOf(open);
  const end = source.indexOf(close, start + open.length);
  if (start < 0 || end < 0) throw new Error('WeChat port cannot find ' + open);
  return source.slice(0, start) + replacement + '\n' + source.slice(end);
}

const windowAlias = 'const window = globalThis.__swirlstarRuntime;';

export function prepareThree(source) {
  const aliases = 'const self = globalThis.__swirlstarRuntime;\n' +
    'const { document, navigator, performance, requestAnimationFrame, cancelAnimationFrame } = self;\n';
  const calls = ['r.getProgramInfoLog(f)', 'r.getShaderInfoLog(M)', 'r.getShaderInfoLog(S)', 't.getShaderInfoLog(e)'];
  for (const call of calls) source = patchOne(source, call + '.trim()', '(' + call + '||"").trim()');
  return aliases + source;
}

export function prepareLoader(source) {
  // Use the Mini Game's packaged Image path instead of requiring browser fetch().
  source = replaceRegion(source, '\t\t// Use an ImageBitmapLoader if imageBitmaps are supported.',
    '\t\tthis.textureLoader.setCrossOrigin( this.options.crossOrigin );',
    '\t\tthis.textureLoader = new TextureLoader( this.options.manager );\n');
  source = patchOne(source, 'parser.fileLoader.setRequestHeader( this.requestHeader );',
    'parser.fileLoader.load = (path, onLoad, _onProgress, onError) => {\n' +
    '  globalThis.__swirlstarRuntime.readPackageFile(path).then(onLoad, onError);\n' +
    '};');
  return 'const self = globalThis.__swirlstarRuntime;\nconst { TextDecoder } = self;\n' + source;
}

export function prepareGame(source, displayName, packages = modelPackages, current = false) {
  const name = JSON.stringify(displayName);
  source = patchOne(source,
    "  $('.logo-zh').textContent = lang === 'zh' ? '星涡信使' : 'Swirlstar Courier'; $('.logo-en').textContent = lang === 'zh' ? 'Swirlstar Courier' : '星涡信使';",
    `  $('.logo-zh').textContent = lang === 'zh' ? ${name} : 'Swirlstar Courier'; $('.logo-en').textContent = lang === 'zh' ? 'Swirlstar Courier' : ${name};`);
  source = patchOne(source, "document.title = lang === 'zh' ? '星涡信使 · 骑进梵高的画'",
    `document.title = lang === 'zh' ? ${name}`);
  source = patchOne(source, "spaced('星涡信使', Wc / 2 - 120, 1020, 12);",
    `spaced(${name}, Wc / 2 - 120, 1020, 12);`);
  const imports = "import * as THREE from 'three';";
  const modelPacks = Object.fromEntries(Object.entries(packages).flatMap(([pack, models]) =>
    models.map(name => [name, pack])));
  source = patchOne(source, imports, [
    imports,
    "import { GLTFLoader } from './vendor/GLTFLoader.js';",
    "import { createGameUI } from 'swirlstar:ui';",
    windowAlias,
    'const { document, navigator, localStorage, location, Image, requestAnimationFrame, cancelAnimationFrame, performance, URL, URLSearchParams, CustomEvent } = window;',
    `const modelPacks = ${JSON.stringify(modelPacks)};`,
    'async function localModel(name) {',
    '  const pack = modelPacks[name];',
    '  await window.loadPackage(pack);',
    "  const source = await window.readPackageFile(pack + '/' + name + '.gltf', 'utf8');",
    "  return new GLTFLoader().parseAsync(source, pack + '/');",
    '}'
  ].join('\n'));
  const initRenderer = 'try { renderer = new THREE.WebGLRenderer({ antialias: !isMobile || (window.devicePixelRatio || 1) < 2, powerPreference: \'high-performance\' }); }';
  source = patchOne(source, initRenderer,
    "try { renderer = new THREE.WebGLRenderer({ canvas: window.canvas, antialias: !isMobile || (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' }); }");
  source = patchOne(source, 'renderer.setSize(window.innerWidth, window.innerHeight);',
    'renderer.setSize(window.innerWidth, window.innerHeight, false);');
  source = patchOne(source, 'renderer.setSize(w, h);', 'renderer.setSize(w, h, false);');
  source = patchOne(source, 'stage.appendChild(renderer.domElement);',
    'const ui = createGameUI({ THREE, renderer, canvas: window.canvas, document, platform: window.platform, runtime: window });\nwindow.attachUI(ui);');
  source = patchOne(source, "function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }",
    'function mkCanvas(w, h) { return window.createCanvas(w, h); }');
  source = patchOne(source, "const cv = document.createElement('canvas'); cv.width = cv.height = 256;",
    'const cv = mkCanvas(256, 256);');
  // WeChat image objects can expose a native src setter that cannot be wrapped.
  source = patchOne(source, 'r.img.src = src; return r;',
    'r.img.src = window.assetPath(src); return r;');
  source = patchOne(source, "atlas.img.src = 'assets/tex/impasto.jpg';",
    "atlas.img.src = window.assetPath('assets/tex/impasto.jpg');");
  if (current) source = patchOne(source, 'rec.img.src = `assets/paintings/${p.id}.jpg${revision}`;', 'rec.img.src = `assets/paintings/${p.id}.jpg`;');
  source = patchOne(source, 'rec.img.src = `assets/paintings/${p.id}.jpg`;',
    'rec.img.src = window.assetPath(`assets/paintings/${p.id}.jpg`);');

  // Byte render targets clamp highlights at 1.0, which the H5 HDR threshold would reject.
  source = patchOne(source, 'smoothstep(uThr, uThr * 2.2, m)',
    'smoothstep(uThr, uThr > 1.0 ? uThr * 2.2 : 1.0, m)');
  source = patchOne(source, 'const post = { on: true, rt:',
    'const post = { on: true, bloomLevels: BLOOM_N, rt:');
  source = patchOne(source, 'for (let i = 0; i < BLOOM_N; i++) { const u = post.mDown.uniforms;',
    'const levels = post.bloomLevels;\n' +
    '  const bloomThreshold = hdrOK ? 1.15 : .78;\n' +
    '  for (let i = 0; i < levels; i++) { const u = post.mDown.uniforms;');
  source = patchOne(source, 'u.uThr.value = i === 0 ? 1.15 : 0;', 'u.uThr.value = i === 0 ? bloomThreshold : 0;');
  source = patchOne(source, 'for (let i = BLOOM_N - 2; i >= 0; i--) { const u = post.mUp.uniforms, lower = i === BLOOM_N - 2',
    'for (let i = levels - 2; i >= 0; i--) { const u = post.mUp.uniforms, lower = i === levels - 2');
  source = patchOne(source, 'const Q = QUALITY, pr = pixelRatio, po = post.on;',
    'const Q = QUALITY, pr = pixelRatio, bloomLevels = post.bloomLevels;');
  source = patchOne(source, 'if (k === 2 && po) { post.on = false; return () => { post.on = po; }; }',
    'if (k === 2 && bloomLevels > 3) {\n' +
    '      // Keep the filmic colour, outlines and bloom even in the lowest quality tier.\n' +
    '      post.bloomLevels = 3;\n' +
    '      post.mat.uniforms.uAOSamples.value = 3;\n' +
    '      return () => {\n' +
    '        post.bloomLevels = bloomLevels;\n' +
    '        post.mat.uniforms.uAOSamples.value = isMobile ? 6 : 10;\n' +
    '      };\n' +
    '    }');
  source = patchOne(source, 'uAO: { value: .75 }, uSat:', 'uAO: { value: .75 }, uAOSamples: { value: isMobile ? 6 : 10 }, uSat:');
  source = patchOne(source, 'uniform float uAO; uniform float uSat;', 'uniform float uAO; uniform float uAOSamples; uniform float uSat;');
  source = patchOne(source, 'for (int i = 0; i < AO_N; i++) {\n        float a = (float(i) + 0.5) * 6.2832 / float(AO_N)',
    'for (int i = 0; i < AO_N; i++) {\n' +
    '        if (float(i) >= uAOSamples) break;\n' +
    '        float a = (float(i) + 0.5) * 6.2832 / uAOSamples');
  source = patchOne(source, 'occ / float(AO_N) * uAO', 'occ / uAOSamples * uAO');

  for (const [constant, name] of [['RIDER_MODEL', 'vincent'], ['BIKE_MODEL', 'bicycle']]) {
    const loader = "const { GLTFLoader } = await import('./vendor/GLTFLoader.js');\n" +
      '    const gltf = await new GLTFLoader().loadAsync(' + constant + '.url);';
    source = patchOne(source, loader, "const gltf = await localModel('" + name + "');");
  }
  source = patchOne(source,
    "const [{ GLTFLoader }, SU] = await Promise.all([import('./vendor/GLTFLoader.js'), import('./vendor/SkeletonUtils.js')]);",
    "const SU = await import('./vendor/SkeletonUtils.js');");
  source = patchOne(source, 'new GLTFLoader().loadAsync(M.url)', "localModel('npc-' + kind)");
  source = patchOne(source,
    "const { GLTFLoader } = await import('./vendor/GLTFLoader.js'); const gltf = await new GLTFLoader().loadAsync(CAR_MODEL.url);",
    "const gltf = await localModel('carriage');");
  source = patchOne(source, 'let walker = null, walkerLoading = null, walkerTries = 0;',
    'let walker = null, walkerLoading = null;');
  source = replaceRegion(source, '  walkerLoading = (async () => { try {', '    const B = {}; let mesh = null;',
    "  walkerLoading = (async () => { try {\n" +
    "    let timer;\n" +
    "    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('walking model: timed out')), 60000); });\n" +
    "    const gltf = await Promise.race([localModel('vincent-walk'), timeout]).finally(() => clearTimeout(timer));");
  source = patchOne(source, 'let rider = null;', 'let rider = null;\nlet riderReady;');
  source = patchOne(source, 'if (!rider) { rider = buildRider(); scene.add(rider.g); loadFigure(rider); }',
    'if (!rider) { rider = buildRider(); scene.add(rider.g); riderReady = loadFigure(rider); }');
  source = patchOne(source, "  loadWorld(0);\n  state = 'menu';",
    "  loadWorld(0);\n" +
    "  let modelTimeout;\n" +
    "  try {\n" +
    "    await Promise.race([riderReady, new Promise((resolve) => { modelTimeout = setTimeout(resolve, 3000); })]);\n" +
    "  } finally { clearTimeout(modelTimeout); }\n" +
    "  state = 'menu';");
  // Start at the demo rider so the first visible menu frame cannot lerp through the town.
  source = patchOne(source, 'const L = W.village.lanes[0]; let u = (W.demoU ?? 30)',
    "const freshDemo = state === 'menu' && W.demoU === undefined;\n" +
    '    const L = W.village.lanes[0]; let u = (W.demoU ?? 30)');
  source = patchOne(source, 'if (wrap) { camPos.set(P.x - Math.sin(P.yaw) * 7,',
    'if (wrap || freshDemo) { camPos.set(P.x - Math.sin(P.yaw) * 7,');
  source = replaceRegion(source, 'const unmute = {', 'const firstSound =',
    'const unmute = { el: null, go: () => AU.init() };');
  source = patchOne(source, "if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; }",
    'if (this.ac) return;');
  source = replaceRegion(source, 'const FEEDBACK = [', 'function fillFeedback()', 'const FEEDBACK = [];');
  source = replaceRegion(source, 'const CHAL = (() =>', 'function showChallenge()', 'const CHAL = null;');
  source = replaceRegion(source, 'async function shareChallenge(s) {', "document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame();",
    'function shareChallenge() {}');
  source = patchOne(source, "document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); if (AU.ac) AU.ac.suspend(); } else if (AU.ac && AU.on) AU.ac.resume(); });",
    "document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });");
  source = patchOne(source, 'makeCard(s); show(el.over); buildGallery();', 'show(el.over); buildGallery();');
  if (!current) source = patchOne(source, 'apps = SHOPS.filter((d) => !d.rent && !d.builtin), lets = SHOPS.filter((d) => d.rent)',
    'apps = SHOPS.filter((d) => !d.stall && !d.builtin), lets = SHOPS.filter((d) => d.stall)');
  source = replaceRegion(source, '  const safeUrl = (u) =>', "  } else if (d.builtin === 'gallery')",
    '');
  source = patchOne(source, "  } else if (d.builtin === 'gallery')", "  if (d.builtin === 'gallery')");
  if (current) {
    source = patchOne(source, 'im.src = def.img;', 'im.src = window.assetPath(def.img);');
    source = patchOne(source, 'const webFreePlay = () => WEB_FREE_PLAY && !inApp();', 'const webFreePlay = () => true;');
    source = patchOne(source, "setShopContact($('#shopAdContact'), d);", "setShopContact($('#shopAdContact'), d); $('#shop').dataset.room = d.room || (d.rent ? SHOP_ROOM_RENT : '');");
    source = patchOne(source, 'link.href = `mailto:${SHOP_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;', "link.removeAttribute('href');");
    source = prepareLeaderboard(source);
    // Keep the direct mix if the device has no convolution or delay nodes.
    source = patchOne(source, 'const len = Math.ceil(ac.sampleRate * 2.6)', 'if (ac.createConvolver) { const len = Math.ceil(ac.sampleRate * 2.6)');
    source = patchOne(source, 'this.hall = hall;', 'this.hall = hall; }');
    source = patchOne(source, 'const d = ac.createDelay(1);', 'if (ac.createDelay) { const d = ac.createDelay(1);');
    source = patchOne(source, 'this.music.connect(this.master); this.music.connect(hall); this.music.connect(d); this.sfxG.connect(this.master); this.sfxG.connect(d);',
      'this.music.connect(d); this.sfxG.connect(d); } this.music.connect(this.master); this.sfxG.connect(this.master); if (this.hall) { const hall = this.hall; this.music.connect(hall);');
    source = patchOne(source, 'sh.connect(hall);', 'sh.connect(hall); }');
    source = patchOne(source, 'o.detune.value = dt;', 'if (o.detune) o.detune.value = dt;');
    source = patchOne(source, "const q = await fetch('assets/audio/band.m4a?v=1'); if (!q.ok) throw new Error(q.status); const raw = await q.arrayBuffer(), buf",
      "await window.loadPackage('artpack'); const raw = await window.readPackageFile('artpack/assets/audio/band.m4a'), buf");
    source = patchOne(source, 'const unmute = { el:', `
    for (const k of ['init', 'play', 'tick', 'hush']) {
      const action = AU[k];
      AU[k] = function(...args) {
        if (this.unavailable) return;
        try { return action.apply(this, args); }
        catch (e) {
          this.unavailable = true;
          if (this.master) this.master.gain.value = 0;
          this.ac = null;
          console.warn('Audio unavailable', e.message);
        }
      };
    }
    const unmute = { el:`);
  } else {
    source = replaceRegion(source, 'function setShopContact(link, def) {', 'function setShopPrompt(def) {',
      "function setShopContact(link) { link.removeAttribute('href'); hide(link); }");
    source = patchOne(source, "'这间店铺还空着，等一个好品牌入驻。'", "'在屋里歇一会儿，再继续骑行。'");
    source = patchOne(source, "'This shop is still empty, waiting for a good brand to move in.'", "'Take a short rest before riding on.'");
  }
  source = patchOne(source, "'骑完把成绩发给朋友下战书，看看谁的分更高。'", "'发现的秘密与画作会保存在本机。'");
  source = patchOne(source, '  renderFrame();\n  if (W &&',
    '  renderFrame();\n  ui.render();\n  if (W &&');
  source = patchOne(source, 'boot().catch((err) => { console.error(err); try { fatal(err); } catch (e) { /* the 2D link is now showing */ } });',
    "boot().catch((err) => {\n" +
    "  console.error(err);\n" +
    "  try { fatal(err); } catch (failure) { ui.render(); }\n" +
    '});');
  source = patchOne(source, 'async function boot() {\n  applyLang(); refreshSound();',
    'async function boot() {\n  applyLang(); refreshSound(); ui.render();');
  return source;
}

export function preparePaintings(source) {
  return windowAlias + '\n' + source;
}

function prepareLeaderboard(source) {
  source = patchOne(source, "fill($('#joinA'), LB_A, 0);", `
  for (const sel of [$('#joinA'), $('#joinB')]) {
    sel.onclick = () => {
      sel.value = (Number(sel.value) + 1) % sel.children.length;
      sel.onchange();
    };
  }
  fill($('#joinA'), LB_A, 0);`);
  source = patchOne(source, 'await fetch(LB_BASE + \'run\'', 'await window.rankRequest(LB_BASE + \'run\'');
  source = patchOne(source, 'await fetch(LB_BASE + \'top?\'', 'await window.rankRequest(LB_BASE + \'top?\'');
  source = replaceRegion(source, "  $('#joinGo').onclick = async () => {", "    LB.name = nm;", `
  const go = $('#joinGo'), later = $('#joinLater');
  let cancelled = false;
  go.disabled = false;
  later.onclick = () => { cancelled = true; hide(box); };
  go.onclick = async () => {
    if (go.disabled || cancelled) return;
    go.disabled = true;
    const allowed = await window.authorizeRank();
    if (cancelled || box.classList.contains('hidden')) return;
    if (!allowed) {
      go.disabled = false;
      hide(box);
      toast(lang === 'zh' ? '未授权，本次未上榜，仍可继续游戏' : 'Score not shared. You can keep playing.', 2600);
      return;
    }
    if (!LB.token) {
      try {
        const token = await window.newRankToken();
        if (cancelled || box.classList.contains('hidden')) return;
        store.set('lbToken', token);
        if (rawGet('lbToken', null) !== token) throw new Error('storage unavailable');
        LB.token = token;
      } catch {
        go.disabled = false;
        $('#joinName').textContent = t('rankFail');
        return;
      }
    }`);
  return source;
}
