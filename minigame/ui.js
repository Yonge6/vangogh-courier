// Paint the game's existing menu and HUD onto the Mini Game framebuffer.
// The canvas does not own gameplay state. Hit regions return the original elements
// to the runtime, which dispatches the same pointer and click events as the H5 game.
function createGameUI({ THREE, renderer, canvas, document, platform, runtime }) {
  const layer = runtime.createCanvas(1, 1);
  const ctx = layer.getContext('2d');
  if (!ctx) throw new Error('Swirlstar UI needs a 2D offscreen canvas');
  const texture = new THREE.CanvasTexture(layer);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.MeshBasicMaterial({
    map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false
  });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 5);
  camera.position.z = 1;
  const panel = new THREE.Mesh(geometry, material);
  panel.frustumCulled = false;
  scene.add(panel);

  const host = runtime.window || globalThis.window || globalThis;
  const $ = id => document.getElementById(id);
  const children = node => Array.from(node?.children || []);
  const has = (node, name) => node?.classList?.contains(name);
  const visible = node => Boolean(node && !has(node, 'hidden'));
  const text = node => String(node?.textContent || '').replace(/\s+/g, ' ').trim();
  const value = id => text($(id));
  const english = () => String(document.documentElement.lang || '').startsWith('en');
  const localized = (zh, en) => english() ? en : zh;
  const palette = {
    ink: '#f4efe2', muted: 'rgba(244,239,226,.76)', dim: 'rgba(244,239,226,.52)', gold: '#f0d48a',
    slate: 'rgba(6,9,24,.94)', line: 'rgba(244,239,226,.16)', goldLine: 'rgba(240,212,138,.72)',
    goldSoft: 'rgba(240,212,138,.26)'
  };
  const sans = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  const display = '"Playfair Display", "Noto Serif SC", Georgia, serif';
  const small = `Manrope, ${sans}`;
  const rotation = /rotate\((-?(?:\d+(?:\.\d*)?|\.\d+))deg\)/;
  const translation = /translate\((-?(?:\d+(?:\.\d*)?|\.\d+))(?:px)?,\s*(-?(?:\d+(?:\.\d*)?|\.\d+))(?:px)?\)/;
  const hitRegions = [];
  const rects = new WeakMap();
  const images = new Map();
  const mutedImages = new Map();
  let viewport, width, height, frameAt = 0;
  let capsule;
  let activePage = '', pageIndex = 0, privacyOpen = false;
  let introStart = 0, introWorld, wasRiding = false;
  let flashAlpha = 0, flashAt = 0;
  let menuFrame = '';
  let rankKey = '';
  const modalIDs = ['join', 'rank', 'detail', 'how', 'over', 'fin', 'pause', 'bigMap', 'gallery', 'shop', 'contact'];

  function virtualButton(listener) {
    const node = document.createElement('button');
    node.addEventListener('click', listener);
    return node;
  }
  const privacy = virtualButton(() => { privacyOpen = true; frameAt = 0; });
  const closePrivacy = virtualButton(() => { privacyOpen = false; frameAt = 0; });
  let consent = null;
  if (runtime.authorizeRank && typeof platform.onNeedPrivacyAuthorization === 'function' &&
      typeof platform.openPrivacyContract === 'function') {
    platform.onNeedPrivacyAuthorization(resolve => {
      consent = { resolve, shown: false, failed: false };
      frameAt = 0;
    });
  }
  function answerConsent(event) {
    if (!consent?.shown) return;
    const { resolve } = consent;
    consent = null;
    frameAt = 0;
    resolve({ event });
  }
  const declineRank = virtualButton(() => answerConsent('disagree'));
  const agreeRank = virtualButton(() => answerConsent('agree'));
  const readContract = virtualButton(() => {
    const current = consent;
    if (!current) return;
    current.failed = false;
    const fail = () => { current.failed = true; frameAt = 0; };
    try { platform.openPrivacyContract({ fail }); } catch { fail(); }
  });
  const previous = virtualButton(() => { pageIndex = Math.max(0, pageIndex - 1); frameAt = 0; });
  const next = virtualButton(() => { pageIndex += 1; frameAt = 0; });
  let changingOrientation = false;
  const orientation = virtualButton(async () => {
    if (changingOrientation || typeof runtime.setOrientation !== 'function') return;
    changingOrientation = true;
    try { await runtime.setOrientation(width > height ? 'portrait' : 'landscape'); }
    catch {} finally { changingOrientation = false; frameAt = 0; }
  });
  const orientationLabel = () => width > height ? localized('竖屏', 'Portrait') : localized('横屏', 'Landscape');

  function dimensions() {
    const w = Number(host.innerWidth || canvas.width) || 320;
    const h = Number(host.innerHeight || canvas.height) || 480;
    const allowed = runtime.safeArea || {};
    if (w !== width || h !== height) {
      try { capsule = platform.getMenuButtonBoundingClientRect?.(); } catch {}
    }
    const left = Math.max(0, Number(allowed.left) || 0);
    const right = Math.max(0, w - (Number(allowed.right) || w));
    const bottom = Math.max(0, h - (Number(allowed.bottom) || h));
    const nativeBottom = Number(capsule?.bottom);
    const capsuleSafe = nativeBottom > 0 && nativeBottom < Math.min(120, h * .35) ? nativeBottom + 3 : 0;
    const safeTop = Math.max(0, Number(allowed.top) || 0);
    const top = Math.max(safeTop, capsuleSafe);
    const scale = Math.min(Number(host.devicePixelRatio) || 1, 1.75, 1200 / Math.max(w, h));
    return { w, h, left, right, top, safeTop, bottom, scale };
  }

  function makeRect(x, y, w, h) {
    return { x, y, left: x, top: y, right: x + w, bottom: y + h, width: w, height: h };
  }

  function region(node, x, y, w, h, interactive = true) {
    if (!node) return;
    const box = makeRect(x, y, w, h);
    rects.set(node, box);
    if (interactive) hitRegions.push({ node, box });
  }

  function rounded(x, y, w, h, radius, fill, stroke) {
    if (w <= 0 || h <= 0) return;
    const r = Math.min(radius, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function label(str, x, y, size = 14, options = {}) {
    if (!str) return;
    ctx.save();
    ctx.font = `${options.italic ? 'italic ' : ''}${options.weight || (options.bold ? 600 : 400)} ${size}px ${options.family || (options.serif ? display : sans)}`;
    ctx.textAlign = options.align || 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = options.color || palette.ink;
    if (options.shadow) {
      ctx.shadowColor = 'rgba(0,0,0,.67)';
      ctx.shadowBlur = options.shadow;
      ctx.shadowOffsetY = 1;
    }
    if (options.track) {
      const glyphs = Array.from(str);
      const widths = glyphs.map(glyph => ctx.measureText(glyph).width);
      const span = widths.reduce((sum, advance) => sum + advance, 0) + (glyphs.length - 1) * options.track;
      const scale = options.max && span > options.max ? options.max / span : 1;
      let cursor = options.align === 'left' ? 0 : options.align === 'right' ? -span : -span / 2;
      ctx.translate(x, y);
      ctx.scale(scale, 1);
      ctx.textAlign = 'left';
      glyphs.forEach((glyph, i) => {
        ctx.fillText(glyph, cursor, 0);
        cursor += widths[i] + options.track;
      });
    } else if (options.max) ctx.fillText(str, x, y, options.max);
    else ctx.fillText(str, x, y);
    ctx.restore();
  }

  function wrap(str, limit, size, hangPunctuation = false) {
    if (!str) return [];
    ctx.font = `${size}px sans-serif`;
    const parts = str.match(/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+|\s+/gu) || [];
    const result = [];
    let line = '';
    for (const part of parts) {
      if (line && ctx.measureText(line + part).width > limit && !(hangPunctuation && /^[，。、；：！？]$/.test(part))) {
        result.push(line.trim());
        line = part.trimStart();
      } else {
        line += part;
      }
    }
    if (line.trim()) result.push(line.trim());
    return result;
  }

  function lines(str, x, top, limit, size, options = {}) {
    const list = wrap(str, limit, size).slice(0, options.limit || 99);
    const lineHeight = size * 1.4;
    list.forEach((line, i) => label(line, x, top + lineHeight * (i + .5), size, options));
    return list.length * lineHeight;
  }

  function gilt(y, height) {
    const fill = ctx.createLinearGradient(0, y, 0, y + height);
    fill.addColorStop(0, '#f9e3a0');
    fill.addColorStop(1, '#dba94c');
    return fill;
  }

  function button(node, title, x, y, w, h, style = false) {
    if (!node || !title || w <= 0 || h <= 0) return;
    const gold = style === 'gilt', end = style === 'end';
    const fill = gold ? gilt(y, h) : end ? 'rgba(120,28,18,.30)' : style ? 'rgba(4,6,18,.55)' : 'rgba(4,6,18,.30)';
    const edge = gold ? '#8a6222' : end ? 'rgba(232,106,82,.65)' : style ? palette.goldLine : 'rgba(244,239,226,.30)';
    rounded(x, y, w, h, 0, fill, edge);
    label(localized(title, title.toUpperCase()), x + w / 2, y + h / 2, 12, {
      track: localized(2.5, 1.8), color: gold ? '#1b1530' : end ? '#f08a72' : style ? palette.gold : palette.ink, max: w - 12
    });
    region(node, x, y, w, h);
  }

  function imageFor(source) {
    if (!source || /^(?:https?:)?\/\//i.test(source)) return null;
    if (!images.has(source)) {
      try {
        const NativeImage = runtime.Image || host.Image || globalThis.Image;
        const image = NativeImage ? new NativeImage() : canvas.createImage?.();
        const item = { image, ready: false };
        images.set(source, item);
        if (image) {
          image.onload = () => { item.ready = true; frameAt = 0; };
          image.src = runtime.assetPath(source);
        }
      } catch {
        images.set(source, null);
      }
    }
    const item = images.get(source);
    return item?.ready ? item.image : null;
  }

  function picture(source, x, y, w, h) {
    const image = typeof source === 'string' ? imageFor(source) : (source?.canvas || source);
    if (!image) return false;
    const iw = image.naturalWidth || image.width;
    const ih = image.naturalHeight || image.height;
    if (!(iw > 0 && ih > 0 && w > 0 && h > 0)) return false;
    const ratio = Math.max(w / iw, h / ih), sw = w / ratio, sh = h / ratio;
    ctx.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
    return true;
  }

  function tint(alpha) {
    ctx.fillStyle = `rgba(5, 8, 21, ${alpha})`;
    ctx.fillRect(0, 0, width, height);
  }

  function shade(x, y, w, h, stops) {
    const gradient = ctx.createLinearGradient(0, y, 0, y + h);
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(x, y, w, h);
  }

  function glow(x, y, rx, ry, stops) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function veil() {
    shade(0, 0, width, height, [[0, 'rgba(4,6,18,.55)'], [.3, 'rgba(4,6,18,.08)'],
      [.52, 'rgba(4,6,18,.1)'], [1, 'rgba(4,6,18,.86)']]);
    glow(width * (width > height ? .25 : .5), height * .28, width * .68, height * .42,
      [[0, 'rgba(4,9,30,.66)'], [1, 'rgba(4,6,18,0)']]);
  }

  function navBar(y) {
    const { left, right } = viewport;
    const entries = [
      [$('btnGallery'), value('btnGallery')],
      [$('btnHow'), value('btnHow')],
      [$('btnSound'), value('btnSound')],
      [$('btnLang'), value('btnLang')],
      [privacy, localized('隐私政策', 'Privacy')]
    ];
    if (visible($('btnRank'))) entries.splice(1, 0, [$('btnRank'), value('btnRank')]);
    if (typeof runtime.setOrientation === 'function') entries.push([orientation, orientationLabel()]);
    const size = localized(12, 11);
    const track = localized(2.2, 1.6);
    ctx.font = `500 ${size}px ${small}`;
    const titles = entries.map(([, title]) => localized(title, title.toUpperCase()));
    const widths = titles.map(title => Math.max(34, ctx.measureText(title).width + title.length * track + 24));
    const total = widths.reduce((sum, w) => sum + w, 0);
    const scale = Math.min(1, (width - left - right - 12) / total);
    let x = width - right - 8 - total * scale;
    entries.forEach(([node], i) => {
      const w = widths[i] * scale;
      if (i) {
        ctx.fillStyle = palette.line;
        ctx.fillRect(x, y + 11, 1, 10);
      }
      label(titles[i], x + w / 2, y + 16, size, { track, family: small, color: palette.muted, max: w - 8, shadow: 6 });
      region(node, x, y - 3, w, 38);
      x += w;
    });
    return y + 32;
  }

  function paintings(entries, area, columns) {
    const gap = 8;
    const perRow = Math.min(columns, entries.length);
    if (perRow === 0) return;
    const rows = Math.ceil(entries.length / perRow);
    const ww = (area.width - gap * (perRow - 1)) / perRow;
    const hh = (area.height - gap * (rows - 1)) / rows;
    const captionH = hh < 76 ? 26 : 33;
    if (ww < 25 || hh < 28) return;
    entries.forEach((node, i) => {
      const x = area.left + (i % perRow) * (ww + gap);
      const y = area.top + Math.floor(i / perRow) * (hh + gap);
      const locked = has(node, 'locked');
      const image = node.querySelector('img');
      const title = text(node.querySelector('.lv-name, .g-name, .at-name'));
      const subtitle = text(node.querySelector('.lv-meta, .g-year, .at-meta'));
      rounded(x, y, ww, hh, 4, palette.slate, palette.line);
      if (image) picture(image.src, x + 2, y + 2, ww - 4, Math.max(2, hh - captionH - 2));
      if (locked) {
        ctx.fillStyle = 'rgba(4, 6, 18, .56)';
        ctx.fillRect(x + 2, y + 2, ww - 4, Math.max(2, hh - captionH - 2));
        label(localized('未解锁', 'Locked'), x + ww / 2, y + Math.max(6, (hh - captionH) / 2), 10, {
          color: palette.muted, max: ww - 8
        });
      }
      label(title, x + ww / 2, y + hh - (captionH === 26 ? 12 : 22), 12, { max: ww - 8 });
      if (captionH > 26) label(subtitle, x + ww / 2, y + hh - 8, 9, { max: ww - 8, color: palette.muted });
      region(node, x, y, ww, hh);
    });
  }

  function fadedPainting(source) {
    const image = imageFor(source);
    if (!image) return null;
    if (mutedImages.has(source)) return mutedImages.get(source);
    try {
      const thumb = runtime.createCanvas(196, 120);
      const context = thumb.getContext('2d');
      const iw = image.naturalWidth || image.width, ih = image.naturalHeight || image.height;
      const ratio = Math.max(196 / iw, 120 / ih), sw = 196 / ratio, sh = 120 / ratio;
      context.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, 196, 120);
      const bitmap = context.getImageData(0, 0, 196, 120);
      for (let i = 0; i < bitmap.data.length; i += 4) {
        const shade = (.2126 * bitmap.data[i] + .7152 * bitmap.data[i + 1] + .0722 * bitmap.data[i + 2]) * .82;
        bitmap.data[i] = shade;
        bitmap.data[i + 1] = shade;
        bitmap.data[i + 2] = shade;
      }
      context.putImageData(bitmap, 0, 0);
      mutedImages.set(source, thumb);
    } catch {
      mutedImages.set(source, image);
    }
    return mutedImages.get(source);
  }

  function lockIcon(x, y) {
    const color = 'rgba(244,239,226,.72)';
    ctx.beginPath();
    ctx.arc(x, y - 3, 3, Math.PI, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    rounded(x - 5, y - 2, 10, 8, 1.2, null, color);
  }

  function filmstrip(x, y, w, cardW, cardH, deckGap) {
    const rail = $('levels');
    const entries = children(rail);
    const gap = 7, inset = 6;
    const content = entries.length * (cardW + gap) - gap + inset * 2;
    rail.contentWidth = Math.max(w, content);
    rail.scrollLeft = Math.max(0, Math.min(rail.contentWidth - w, Number(rail.scrollLeft) || 0));
    const start = x + Math.max(inset, (w - content) / 2 + inset) - rail.scrollLeft;
    const centre = x + w / 2;
    const caption = text(document.querySelector('.levels-k'));
    label(localized(caption, caption.toUpperCase()), centre, y - deckGap - 10, localized(11, 10), {
      family: small, track: localized(3.4, 2.6), color: palette.muted, max: w - 20, shadow: 6
    });
    region(rail, x, y - inset, w, cardH + inset + 4);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, cardH);
    ctx.clip();
    entries.forEach((node, i) => {
      const left = start + i * (cardW + gap), right = left + cardW;
      if (right <= x || left >= x + w) return;
      const locked = has(node, 'locked'), soon = has(node, 'soon');
      const source = node.querySelector('img')?.src;
      ctx.fillStyle = '#111';
      ctx.fillRect(left, y, cardW, cardH);
      if (soon) {
        shade(left, y, cardW, cardH, [[0, '#0d1a45'], [.6, '#1b2d6b'], [1, '#2a3a74']]);
        ctx.save();
        ctx.setLineDash?.([3, 3]);
        ctx.strokeStyle = palette.goldLine;
        ctx.strokeRect(left + .5, y + .5, cardW - 1, cardH - 1);
        ctx.restore();
        glow(left + cardW / 2, y + cardH * .43, 17, 17,
          [[0, '#ffe9a8'], [.38, '#ffe9a8'], [.4, 'rgba(240,212,138,.35)'], [1, 'rgba(240,212,138,0)']]);
      } else {
        ctx.globalAlpha = locked ? .9 : .86;
        picture(locked ? fadedPainting(source) : source, left, y, cardW, cardH);
        ctx.globalAlpha = 1;
        shade(left, y, cardW, cardH, [[0, 'rgba(4,6,18,.5)'], [.34, 'rgba(4,6,18,0)'],
          [.42, 'rgba(4,6,18,0)'], [1, 'rgba(4,6,18,.82)']]);
      }
      label(text(node.querySelector('.lv-no')), left + 12, y + 15, 10, {
        align: 'left', family: small, track: 2.2, color: locked ? palette.dim : palette.gold
      });
      label(text(node.querySelector('.lv-meta')), right - 10, y + 15, 9, {
        align: 'right', family: small, track: 1.3, color: soon ? palette.gold : palette.muted, max: cardW - 56
      });
      if (locked) lockIcon(left + cardW / 2, y + cardH * .38);
      const size = localized(13, 14);
      const titles = wrap(text(node.querySelector('.lv-name')), cardW - 22, size).slice(0, 2);
      titles.forEach((title, line) => label(title, left + 12, y + cardH - 14 - (titles.length - 1 - line) * size,
        size, { align: 'left', serif: english(), max: cardW - 22, color: locked ? palette.muted : '#fff' }));
      const edge = Math.max(left, x);
      region(node, edge, y, Math.min(right, x + w) - edge, cardH);
    });
    ctx.restore();
  }

  function menu() {
    veil();
    const { left, right, top, bottom } = viewport;
    const landscape = width > height && height <= 520;
    const narrow = width <= 640;
    const compact = narrow && !landscape && height <= 700;
    const w = width - left - right;
    const wide = width > height && w > 520;
    const pane = wide ? Math.min(w * .53, 600) : w;
    const centre = left + (wide ? w * .29 : w / 2);
    const topBarEnd = navBar(top + (landscape ? 6 : 15));
    const cardW = landscape ? 124 : compact ? 138 : narrow ? 148 : 168;
    const cardH = landscape ? 72 : compact ? 86 : narrow ? 94 : 100;
    const deckGap = landscape ? 6 : 12;
    const cardY = height - bottom - (landscape ? 14 : 32) - cardH;
    const daily = visible($('daily')) ? $('daily') : null;
    const dailyHeight = daily ? (landscape ? 32 : 48) : 0;
    const bodyEnd = cardY - deckGap - 20 - dailyHeight;
    const available = bodyEnd - topBarEnd;
    const tiny = available < 165;
    const title = text(document.querySelector('.logo-zh')) || localized('星涡信使', 'Swirlstar Courier');
    const titleSize = landscape ? 34 : compact ? 33 : localized(Math.min(66, Math.max(36, pane * .092)),
      Math.min(84, Math.max(40, w * .084)));
    const subtitleSize = landscape ? 18 : compact ? localized(20, 16) :
      localized(Math.max(20, Math.min(30, w * .04)), Math.max(14, Math.min(18, w * .026)));
    let elements = [
      [text(document.querySelector('.menu-k')), narrow ? 9 : 11, 0,
        { family: small, weight: 500, track: narrow ? 3.6 : 5.9, color: palette.gold }],
      [title, titleSize, landscape ? 10 : compact ? 14 : 22,
        { weight: 500, family: english() ? display : '"Songti SC", "STSong", "Noto Serif SC", serif', track: titleSize * localized(.13, .02), color: '#f7e2a6' }],
      [text(document.querySelector('.logo-en')), subtitleSize, landscape ? 8 : compact ? 10 : 16,
        { weight: localized(500, 300), serif: !english(), italic: !english(),
          track: subtitleSize * localized(.06, .6), color: palette.gold }],
      [text(document.querySelector('.tagline')), landscape || narrow ? 13 : localized(15, 18), landscape ? 8 : compact ? 12 : 18,
        { weight: localized(300, 400), track: localized(narrow ? 2.5 : 4, .3), serif: english(), italic: english() }]
    ];
    if (tiny) elements = [elements[1]];
    const contentH = elements.reduce((total, [, size, space]) => total + size + space, 0);
    const buttonH = tiny ? 31 : landscape ? 36 : compact ? 43 : 49;
    const walk = $('btnGalleryWalk');
    const walkText = visible(walk) ? text(walk) : '';
    const sideBySide = Boolean(walkText) && (landscape || available < 305);
    const walkH = sideBySide ? buttonH : 37;
    const controls = buttonH + (walkText && !sideBySide ? walkH + 7 : 0) + 32;
    const scale = Math.max(.38, Math.min(1, (available - controls - 6) / contentH));
    const air = Math.max(0, available - controls - contentH * scale);
    let y = topBarEnd + air * (wide ? .35 : .12);
    elements.forEach(([line, size, space, options]) => {
      y += space * scale;
      label(line, centre, y + size * scale / 2, size * scale, { ...options, track: options.track * scale, max: pane * .92, shadow: 9 });
      y += size * scale;
    });
    const play = value('btnStart');
    const playW = Math.min(sideBySide ? (pane - 24) / 2 : pane - 34, localized(204, 238));
    y = bodyEnd - controls - (wide ? air * .18 : 0);
    const playH = buttonH;
    const playX = sideBySide ? centre - playW - 5 : centre - playW / 2;
    rounded(playX, y, playW, playH, 0, gilt(y, playH), '#8a6222');
    label(`${localized(play, play.toUpperCase())}  →`, playX + playW / 2, y + playH / 2, localized(15, 13), {
      color: '#1b1530', track: localized(5.7, 3), max: playW - 28, weight: 500
    });
    region($('btnStart'), playX, y, playW, playH);
    ctx.strokeStyle = 'rgba(99,58,10,.35)';
    ctx.strokeRect(playX + 3.5, y + 3.5, playW - 7, playH - 7);
    if (walkText) button(walk, walkText, sideBySide ? centre + 5 : playX, sideBySide ? y : y + playH + 7, playW, walkH, true);
    const best = `${localized('最高分', 'BEST')} ${value('mBest')}  ·  ${localized('已入画', 'EXPLORED')} ${value('mUnlocked')}/6`;
    filmstrip(left, cardY, w, cardW, cardH, deckGap);
    if (daily) {
      const ww = Math.min(pane - 22, 374), h = dailyHeight - 4;
      const tag = [value('dailyK'), value('dailyDays')].filter(Boolean).join(' · ');
      const dx = centre - ww / 2, dy = bodyEnd, tx = dx + h + 12;
      rounded(dx, dy, ww, h, 0, 'rgba(7,16,41,.88)', palette.goldSoft);
      picture('assets/paintings/' + daily.dataset.art + '.jpg', dx, dy, h, h);
      const opts = {align: 'left', max: ww - h - 24};
      if (landscape) label(tag + '   ·   ' + value('dailyT'), tx, dy + h/2, 12, {...opts, color: palette.gold});
      else {
        label(tag, tx, dy + 12, 11, {...opts, color: palette.gold, track: 1.5});
        label(value('dailyT'), tx, dy + 30, 13, opts);
      }
      const progress = parseFloat(daily.style['--progress']) || 0;
      ctx.fillStyle = palette.gold;
      ctx.fillRect(dx, dy + h - 1, ww * progress / 100, 2);
      if (!daily.disabled) region(daily, centre - ww/2, bodyEnd, ww, h);
    }
    if (has($('toast'), 'show')) {
      message(value('toast'), height * (landscape ? .40 : .68), localized(14, 16),
        { serif: english(), italic: english(), track: localized(.8, .1) });
    } else {
      label(best + value('mCol'), centre, y + controls - 16, 11,
        { max: pane - 16, track: .6, family: small, color: palette.muted, shadow: 6 });
    }
  }

  function miniMapRect() {
    const narrow = width <= 640;
    const short = width > height && height <= 520;
    const size = short ? 64 : narrow ? 68 : 82;
    return makeRect(viewport.left + (narrow ? 14 : 24), viewport.top + (narrow ? 12 : 18) + 24 + (narrow ? 26 : 34) + 16, size, size);
  }

  function hud() {
    const { left, right, top, bottom } = viewport;
    const narrow = width <= 640;
    const short = width > height && height <= 520;
    const xLeft = left + (narrow ? 14 : 24);
    const xRight = width - right - (narrow ? 14 : 24);
    const y = top + (narrow ? 12 : 18);
    const { top: mapY, width: mapSize } = miniMapRect();
    const countSize = narrow ? 16 : 20;
    const labelSize = english() || narrow ? 9 : 10;
    const scoreSize = narrow ? 26 : 34;
    const titleColor = { family: small, track: english() ? 2.4 : narrow ? 1.5 : 2.6, color: palette.gold, shadow: 5 };
    const hudTop = short ? 95 : 126;
    shade(0, 0, width, Math.min(height * .5, y + hudTop), [[0, 'rgba(4,6,18,.42)'], [1, 'rgba(4,6,18,0)']]);
    label(text(document.querySelector('.stat.score small')), xLeft, y + 5, labelSize, { ...titleColor, align: 'left' });
    label(value('hScore'), xLeft, y + 14 + scoreSize / 2, scoreSize, {
      serif: true, align: 'left', color: '#fff', shadow: 6
    });
    const worldY = y + 24 + scoreSize;
    label(value('hWorld'), xLeft, worldY, localized(narrow ? 10 : 11, 14), {
      align: 'left', serif: english(), italic: english(), track: localized(narrow ? 1.4 : 2.5, .2),
      max: narrow ? 128 : (xRight - xLeft) * .26, color: palette.muted, shadow: 6
    });
    const mapCentreX = xLeft + mapSize / 2, mapCentreY = mapY + mapSize / 2;
    disk(mapCentreX, mapCentreY, mapSize / 2 + 3, gilt(mapY, mapSize), '#49320f');
    ctx.save();
    ctx.beginPath();
    ctx.arc(mapCentreX, mapCentreY, mapSize / 2, 0, Math.PI * 2);
    ctx.clip();
    picture($('miniMap'), xLeft, mapY, mapSize, mapSize);
    ctx.restore();

    const pauseSize = narrow ? 30 : 34, pauseX = xRight - pauseSize / 2, pauseY = y + pauseSize / 2 + 2;
    disk(pauseX, pauseY, pauseSize / 2, 'rgba(4,6,18,.25)', 'rgba(244,239,226,.4)');
    ctx.fillStyle = palette.ink;
    ctx.fillRect(pauseX - 4, pauseY - 5.5, 2, 11);
    ctx.fillRect(pauseX + 2, pauseY - 5.5, 2, 11);

    const stats = children(document.querySelector('.hud-right')).filter(node =>
      has(node, 'stat') && visible(node) && !(width <= 400 && node === $('hSecBox')));
    const gap = width <= 400 ? 9 : narrow ? 12 : 22;
    let statsX = xRight - pauseSize - gap;
    stats.reverse().forEach(node => {
      const title = text(node.querySelector('small'));
      const name = localized(title, title.toUpperCase());
      const count = text(node.querySelector('b'));
      const color = has(node, 'full') ? palette.gold : '#fff';
      label(name, statsX, y + 5, labelSize, {
        ...titleColor, color: has(node, 'full') ? palette.gold : palette.dim,
        align: 'right', max: narrow ? 57 : 98
      });
      label(count, statsX, y + 14 + countSize / 2, countSize, {
        align: 'right', serif: true, color, shadow: 5
      });
      const textWidth = measure(name, labelSize, small) + Math.max(0, name.length - 1) * titleColor.track;
      statsX -= Math.max(measure(count, countSize, display), Math.min(narrow ? 57 : 98, textWidth)) + gap;
    });

    const compass = $('compass'), goal = $('goalLine');
    const distance = value('cDist');
    const showCompass = distance && compass.style.visibility !== 'hidden';
    const distanceSize = narrow ? 18 : 22;
    const compassY = y + (narrow ? 52 : 13);
    const compassW = 32 + measure(distance, distanceSize, display);
    const compassX = narrow ? xRight - compassW : width / 2 - compassW / 2;
    if (showCompass) {
      const twist = String($('cArrow')?.style.transform || '').match(rotation);
      const color = has(compass, 'portal') ? '#fff' : palette.gold;
      ctx.save();
      ctx.translate(compassX + 11, compassY);
      ctx.rotate(twist ? Number(twist[1]) * Math.PI / 180 : -Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(8, 0);
      ctx.moveTo(2, -5.5);
      ctx.lineTo(8, 0);
      ctx.lineTo(2, 5.5);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
      label(distance, compassX + 31, compassY, distanceSize, {
        serif: true, track: .6, color, shadow: 6, align: 'left'
      });
    }
    const goalText = text(goal);
    const goalWidth = narrow ? Math.max(130, xRight - xLeft - 126) : Math.min(width * .46, 520);
    const goalSize = narrow ? 11.5 : 13;
    const goalY = compassY + (showCompass ? 25 : 2);
    const goalStyle = { align: narrow ? 'right' : 'center', track: localized(narrow ? 1 : 2, .6),
      color: has(goal, 'portal') ? palette.gold : '#fff', shadow: 7, max: goalWidth };
    const goalRows = narrow ? wrap(goalText, goalWidth * .87, goalSize).slice(0, 2) : [goalText];
    goalRows.forEach((row, i) => label(row, narrow ? xRight : width / 2, goalY + 15 * i, goalSize, goalStyle));

    touchControls(short, xLeft);
    region(document.querySelector('.easel'), xLeft - 5, mapY - 5, mapSize + 10, mapSize + 10);
    const go = $('btnGo');
    if (visible(go)) button(go, `${text(go)} ▾`, xLeft, mapY + mapSize + 10, Math.max(75, mapSize), 32, true);
    region($('btnPause'), pauseX - 22, pauseY - 22, 44, 44);
    if (visible($('energy'))) {
      const energyLabel = text($('energy').querySelector('span'));
      const labelW = measure(energyLabel, 10, small) + 2.5 * energyLabel.length;
      const w = Math.min(200, width * .34), x = (width - w - 12 - labelW) / 2;
      const energyY = height - bottom - 22;
      const energy = Math.max(0, Math.min(100, Number.parseFloat($('eFill')?.style.width) || 0));
      ctx.fillStyle = 'rgba(244,239,226,.2)';
      ctx.fillRect(x, energyY, w, 2);
      if (energy > 0) {
        const fill = ctx.createLinearGradient(x, 0, x + w * energy / 100, 0);
        fill.addColorStop(0, '#9cc0ff');
        fill.addColorStop(1, '#f4efe2');
        ctx.fillStyle = fill;
        ctx.fillRect(x, energyY, w * energy / 100, 2);
      }
      label(energyLabel, x + w + 12, energyY + 1, 10, { align: 'left', family: small, track: 2.5, color: palette.dim, shadow: 6 });
    }
    rideMessages(narrow, short);
    if (visible($('goList'))) destinations(xLeft, mapY + mapSize + 47, short);
  }

  function measure(str, size, family = sans) {
    ctx.font = `400 ${size}px ${family}`;
    return ctx.measureText(str).width;
  }

  function touchControls(short, left) {
    const joy = $('joyZone'), base = $('joyBase'), act = $('btnAct');
    if (visible(joy)) {
      const zone = joyBounds();
      region(joy, zone.left, zone.top, zone.width, zone.height);
      if (visible(base)) {
        const x = Number.parseFloat(base.style.left) || zone.left + Math.min(110, zone.width * .35);
        const y = Number.parseFloat(base.style.top) || height - Math.min(140, height * .26);
        const offset = String($('joyKnob').style.transform || '').match(translation);
        const active = has(base, 'active');
        ctx.save();
        ctx.globalAlpha = active ? 1 : .6;
        disk(x, y, 62, 'rgba(4,6,18,.09)', active ? palette.goldLine : 'rgba(244,239,226,.4)');
        disk(x + Number(offset?.[1] || 0), y + Number(offset?.[2] || 0), 23, 'rgba(244,239,226,.82)');
        ctx.restore();
      }
      const hint = $('joyHint');
      if (visible(hint) && String(hint.style.opacity) !== '0') {
        label(text(hint), left, height - viewport.bottom - (short ? 181 : 219), 11,
          { align: 'left', track: localized(2.1, 1.2), color: palette.muted, shadow: 6, max: width * .52 });
      }
    }
    if (visible(act)) {
      const radius = short ? 39 : 44;
      const x = width - viewport.right - (short ? 20 : 28) - radius;
      const y = height - viewport.bottom - (short ? 18 : 30) - radius;
      const pressed = has(act, 'on'), title = text(act.querySelector('.a1'));
      disk(x, y, radius * (pressed ? .94 : 1), pressed ? 'rgba(240,212,138,.28)' : 'rgba(4,6,18,.32)', palette.goldLine);
      label(localized(title, title.toUpperCase()), x, y - 6, localized(18, 13), {
        track: localized(4, 2.4), color: pressed ? '#fff' : palette.gold, shadow: 5
      });
      label(text(act.querySelector('.a2')), x, y + 11, 10, {
        track: localized(1.7, .8), color: palette.muted, max: radius * 1.8, shadow: 5
      });
      region(act, x - radius, y - radius, radius * 2, radius * 2);
      const walk = $('btnWalk');
      if (visible(walk)) button(walk, text(walk), x - 40, y - radius - 43, 80, 34, has(walk, 'on') ? 'gilt' : true);
    }
  }

  function rideMessages(narrow, short) {
    const { top, bottom, right, safeTop } = viewport;
    const centre = width / 2;
    if (visible($('shopPrompt'))) {
      const title = value('shopPrompt'), w = Math.min(278, width - 77);
      button($('shopPrompt'), title, centre - w / 2, height - bottom - 188, w, 38, true);
      if (visible($('shopPromptAdContact'))) message(value('shopPromptAdContact'), height - bottom - 144, 10);
    }
    if (visible($('talkPrompt'))) {
      const w = Math.min(246, width - 77);
      const offset = visible($('shopPrompt')) ? 231 : 188;
      button($('talkPrompt'), value('talkPrompt'), centre - w / 2, height - bottom - offset, w, 38, true);
    }
    if (has($('coach'), 'on')) {
      const y = height * (short ? .70 : .74) - bottom - 22;
      const text = value('coachT');
      const size = narrow ? 14 : 16;
      message(text, y, size, { coach: true, track: localized(narrow ? .9 : 1.5, .4) });
    }
    if (has($('toast'), 'show')) {
      message(value('toast'), height * (narrow ? .38 : short ? .30 : .24) + safeTop + 17,
        localized(narrow ? 14 : 16, 18), { serif: english(), italic: english(), track: localized(1.6, .1) });
    }
    if (has($('banner'), 'show')) {
      const y = height * (narrow ? .34 : .20) + safeTop + 16;
      glow(centre, y + 25, width * .45, 52, [[0, 'rgba(4,6,18,.66)'], [1, 'rgba(4,6,18,0)']]);
      label(value('bannerK').toUpperCase(), centre, y, 10, { color: palette.gold, family: small, track: 4, max: width * .78 });
      label(value('bannerT'), centre, y + 25, localized(narrow ? 18 : 22, 26), {
        color: '#fff', serif: english(), italic: english(), track: localized(2, .2), max: width * .84, shadow: 9
      });
      ctx.fillStyle = palette.goldLine;
      ctx.fillRect(centre - 20, y + 46, 40, 1);
    }
    if (has($('loreToast'), 'on')) {
      const w = Math.min(340, width - viewport.left - right - 26), x = width - right - 16 - w;
      const y = Math.min(height - 152, top + (short ? 70 : narrow ? 145 : 96));
      glow(x + w * .63, y + 52, w * .70, 83, [[0, 'rgba(4,6,18,.78)'], [1, 'rgba(4,6,18,0)']]);
      picture($('loreToast').querySelector('img')?.src, x, y, 84, 84);
      label(text($('loreToast').querySelector('.lt-k')).toUpperCase(), x + 98, y + 7, 9,
        { align: 'left', family: small, color: palette.gold, track: 2.1, max: w - 100 });
      label(value('ltTitle'), x + 98, y + 26, 18,
        { align: 'left', serif: true, color: '#fff', max: w - 100, shadow: 6 });
      lines(value('ltText'), x + 98, y + 39, w - 100, 12, { limit: 3, align: 'left', max: w - 100, shadow: 6 });
      ctx.fillStyle = palette.goldLine;
      ctx.fillRect(x + 98, y + 91, w - 100, 1);
      region($('loreToast'), x, y, w, 96);
    }
    if (visible($('talk'))) conversation();
  }

  function destinations(left, top, short) {
    const list = $('goList');
    const items = children($('goItems'));
    const availableW = width - viewport.left - viewport.right - 26;
    const columns = short ? 2 : 1;
    const w = Math.min(availableW, short ? 540 : 300), rowH = short ? 38 : 45;
    const h = 36 + Math.ceil(items.length / columns) * rowH;
    const x = Math.min(left, width - viewport.right - w - 10);
    const y = Math.max(viewport.top + 42, Math.min(top, height - viewport.bottom - h - 16));
    shade(x, y, w, h, [[0, '#11172f'], [1, '#090e20']]);
    rounded(x, y, w, h, 0, null, palette.goldLine);
    label(text(list.querySelector('.go-head')), x + 13, y + 16, 12,
      { align: 'left', color: palette.gold, track: 1.6 });
    region(list, x, y, w, h);
    const colW = (w - 18) / columns;
    items.forEach((item, i) => {
      const bx = x + 9 + i % columns * colW, by = y + 28 + Math.floor(i / columns) * rowH;
      if (has(item, 'go-clear')) {
        button(item, text(item), bx + 2, by + 3, colW - 4, rowH - 7);
        return;
      }
      rounded(bx, by, colW, rowH, 0, has(item, 'on') ? 'rgba(240,212,138,.12)' : null, palette.goldSoft);
      disk(bx + 18, by + rowH / 2, 12, 'rgba(4,6,18,.50)', palette.goldLine);
      label(text(item.querySelector('.go-ic')), bx + 18, by + rowH / 2, 13, { color: palette.gold });
      label(text(item.querySelector('b')), bx + 36, by + (short ? 12 : 15), 13,
        { align: 'left', max: colW - 99 });
      label(text(item.querySelector('small')), bx + 36, by + (short ? 27 : 33), 10,
        { align: 'left', max: colW - 99, color: palette.gold });
      label(text(item.querySelector('.go-d')), bx + colW - 7, by + rowH / 2, 12,
        { align: 'right', max: 55, serif: true });
      region(item, bx, by, colW, rowH);
    });
  }

  function conversation() {
    const w = Math.min(560, width - viewport.left - viewport.right - 28);
    const size = width > height ? 14 : 15;
    const rows = wrap(value('talkText'), w - 28, size);
    const h = 67 + rows.length * size * 1.4;
    const x = (width - w) / 2;
    const y = Math.max(viewport.top + 35, height - viewport.bottom - h - 126);
    shade(x, y, w, h, [[0, '#161b36'], [1, '#090e20']]);
    rounded(x, y, w, h, 0, null, palette.goldLine);
    label(value('talkName'), x + 14, y + 17, 12, { align: 'left', color: palette.gold });
    rows.forEach((row, i) => label(row, x + 14, y + 34 + (i + .5) * size * 1.4, size,
      { align: 'left', serif: true, max: w - 28 }));
    region($('talk'), x, y, w, h);
    button($('talkGo'), value('talkGo'), x + w - 100, y + h - 34, 88, 28, true);
  }

  function walkGallery() {
    const { left, top, right, bottom } = viewport;
    const short = width > height;
    touchControls(short, left + 14);
    button($('galBack'), `← ${value('galBack')}`, left + 12, top + 9, 113, 34, true);
    label(value('galTitle'), (left + width - right) / 2, top + (width < 460 ? 61 : 26),
      localized(16, 20), { serif: english(), track: 1, color: '#f6e3ac', max: width * .60, shadow: 8 });
    const prompt = $('galPrompt');
    if (visible(prompt)) {
      const w = Math.min(width - left - right - 40, 322);
      button(prompt, text(prompt), (width - w) / 2, height - bottom - 98, w, 42, has(prompt, 'locked') ? true : 'gilt');
    }
    if (has($('coach'), 'on')) message(value('coachT'), height - bottom - 143, 13, { coach: true });
  }

  function townsfolk() {
    children($('bubbles')).forEach(node => {
      if (node.style.display === 'none') return;
      const match = String(node.style.transform || '').match(translation);
      if (!match) return;
      const x = Number(match[1]), y = Number(match[2]);
      const quote = text(node), size = localized(13, 15);
      const w = Math.min(width - 18, measure(quote, size, english() ? display : sans) + 24), h = size + 12;
      if (x + w / 2 < 0 || x - w / 2 > width || y < 0 || y - h > height) return;
      ctx.save();
      const opacity = Number.parseFloat(node.style.opacity);
      if (Number.isFinite(opacity)) ctx.globalAlpha = Math.min(1, Math.max(0, opacity));
      rounded(x - w / 2, y - h, w, h, 2, 'rgba(250,246,234,.94)');
      label(quote, x, y - h / 2, size, { serif: english(), italic: english(), max: w - 16, color: '#1d1a2e' });
      ctx.restore();
    });
  }

  function disk(x, y, r, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }

  function message(content, y, size, options = {}) {
    if (!content) return;
    const w = Math.min(560, (width - viewport.left - viewport.right) * .86);
    const rows = wrap(content, w - 36, size).slice(0, 3);
    const h = rows.length * size * 1.5, centre = width / 2;
    rounded(centre - w / 2, y - h / 2 - 8, w, h + 16, 4, 'rgba(5,8,22,.62)', palette.goldSoft);
    rows.forEach((row, i) => label(row, centre, y - h / 2 + (i + .5) * size * 1.5, size,
      { ...options, color: '#fff', weight: 300, shadow: 8, max: w - 22 }));
    if (options.coach) {
      const lineW = Math.min(w - 50, measure(rows[0] || '', size) + 28);
      const start = centre - lineW / 2, end = centre + lineW / 2;
      disk(start, y, 2.5, palette.gold);
      const line = ctx.createLinearGradient(start, 0, end, 0);
      line.addColorStop(0, 'rgba(240,212,138,0)');
      line.addColorStop(.5, palette.goldLine);
      line.addColorStop(1, 'rgba(240,212,138,0)');
      ctx.fillStyle = line;
      ctx.fillRect(start, y + h / 2 + 5, lineW, 1);
    }
  }

  function joyBounds() {
    const landscape = width > height && height <= 520;
    const top = height * (landscape ? .20 : .30);
    return makeRect(viewport.left, top, Math.max(0, width * (landscape ? .50 : .58) - viewport.left),
      Math.max(0, height - top - viewport.bottom));
  }

  function modalArea(limits = {}) {
    hitRegions.length = 0;
    tint(.63);
    const ww = Math.min(limits.width || 710, width - viewport.left - viewport.right - 16);
    const hh = Math.min(limits.height || 590, height - viewport.top - viewport.bottom - 16);
    const x = viewport.left + (width - viewport.left - viewport.right - ww) / 2;
    const y = viewport.top + (height - viewport.top - viewport.bottom - hh) / 2;
    shade(x, y, ww, hh, [[0, 'rgba(10,15,35,.97)'], [1, palette.slate]]);
    ctx.strokeStyle = palette.line;
    ctx.strokeRect(x + .5, y + .5, ww - 1, hh - 1);
    ctx.fillStyle = palette.goldLine;
    ctx.fillRect(x + (ww - 64) / 2, y, 64, 1);
    return makeRect(x, y, ww, hh);
  }

  function modalHeader(box, heading, close, closeLabel = localized('返回', 'Back')) {
    label('←  ' + localized(closeLabel, closeLabel.toUpperCase()), box.left + 14, box.top + 26, 11,
      { align: 'left', family: small, track: 1.2, color: palette.muted, max: 73 });
    region(close, box.left + 4, box.top + 5, 88, 42);
    label(heading, box.left + box.width / 2 + 22, box.top + 28, 22, {
      serif: english(), track: localized(3, .3), weight: localized(300, 500), max: box.width - 125, color: '#fff'
    });
  }

  function pauseCard() {
    const canRotate = typeof runtime.setOrientation === 'function';
    const box = modalArea({ width: Math.min(width * .92, 400), height: 340 });
    const x = box.left + 15, w = box.width - 30, mid = x + w / 2;
    const step = box.height / 8;
    rounded(box.left + 2, box.top + 2, box.width - 4, box.height - 4, 0, null, palette.goldLine);
    rounded(box.left + 7, box.top + 7, box.width - 14, box.height - 14, 0, null, palette.goldSoft);
    label(value('pauseK'), mid, box.top + step * .54, 11, { color: palette.gold, max: w });
    label(text($('pause').querySelector('h2')), mid, box.top + step * 1.18, localized(23, 26),
      { serif: true, color: '#f6e3ac', max: w });
    label('—  ✦  —', mid, box.top + step * 1.78, 11, { color: palette.gold });
    const stats = children($('pause').querySelector('.pc-stats'));
    stats.forEach((stat, i) => {
      const count = w / stats.length, sx = x + count * (i + .5);
      label(text(stat.querySelector('b')), sx, box.top + step * 2.42, 20, { serif: true });
      label(text(stat.querySelector('span')), sx, box.top + step * 2.96, 10, { color: palette.gold, max: count - 6 });
    });
    button($('btnResume'), value('btnResume'), x, box.top + 3.46 * step, w, 1.05 * step, 'gilt');
    const tiles = ['btnPauseLang', 'btnPauseSound', 'btnPauseHow'].map(id => [$(id), value(id)]);
    if (canRotate) tiles.push([orientation, orientationLabel()]);
    const gap = 6, tileW = (w - gap * (tiles.length - 1)) / tiles.length;
    tiles.forEach(([node, title], i) => button(node, title, x + i * (tileW + gap), box.top + 4.8 * step, tileW, 1.18 * step, true));
    const endW = Math.min(w, 164);
    button($('btnFinish'), value('btnFinish'), mid - endW / 2, box.top + 6.44 * step, endW, .94 * step, 'end');
  }

  function mapOverlay(node) {
    hitRegions.length = 0;
    tint(.72);
    const { top, bottom, left, right } = viewport;
    const w = width - left - right, availableH = height - top - bottom;
    const mid = left + w / 2;
    const size = Math.min(w * .86, height * .72, availableH - 95, 620);
    const x = mid - size / 2, y = top + (availableH - size - 63) / 2;
    const map = $('bigMapC');
    picture(map, x, y, size, size);
    ctx.strokeStyle = palette.goldLine;
    ctx.strokeRect(x - 8, y - 8, size + 16, size + 16);
    const legend = children(node.querySelector('.bm-legend')).map(child => text(child));
    const font = 11, widths = legend.map(title => measure(title, font) + 25);
    const span = Math.min(w - 24, widths.reduce((sum, n) => sum + n, 0));
    const scale = span / Math.max(1, widths.reduce((sum, n) => sum + n, 0));
    let marker = mid - span / 2;
    const rowY = y + size + 31;
    const symbols = [
      x => disk(x, rowY, 4.5, '#ffd95a', '#3a2a08'),
      x => disk(x, rowY, 4.5, 'rgba(4,6,18,0)', 'rgba(255,217,90,.8)'),
      x => {
        ctx.fillStyle = 'rgba(244,239,226,.85)';
        ctx.fillRect(x - 4.5, rowY - 4.5, 9, 9);
      },
      x => {
        ctx.beginPath();
        ctx.moveTo(x, rowY - 5);
        ctx.lineTo(x + 5, rowY + 5);
        ctx.lineTo(x - 5, rowY + 5);
        ctx.closePath();
        ctx.fillStyle = '#fff';
        ctx.fill();
      }
    ];
    legend.forEach((title, i) => {
      symbols[i]?.(marker + 4.5);
      label(title, marker + 13, rowY, font, { align: 'left', color: palette.muted, max: widths[i] * scale - 16 });
      marker += widths[i] * scale;
    });
    label(text(node.querySelector('.bm-close')), mid, y + size + 56, 10,
      { color: palette.dim, family: small, track: 2.3, max: w - 22 });
    region(map, x, y, size, size, false);
    region(node, left, top, w, availableH);
  }

  function paragraphs(box, content, offset = 51) {
    const x = box.left + 18, y = box.top + offset;
    const fontSize = height < 430 ? 13 : 15;
    const lineHeight = fontSize * 1.45;
    const lineLimit = Math.max(1, Math.floor((box.bottom - y - 44) / lineHeight));
    const rows = content.filter(Boolean).flatMap(para => [...wrap(para, box.width - 36, fontSize), '']);
    const pageCount = Math.max(1, Math.ceil(rows.length / lineLimit));
    pageIndex = Math.min(pageIndex, pageCount - 1);
    rows.slice(pageIndex * lineLimit, (pageIndex + 1) * lineLimit).forEach((row, i) =>
      label(row, x, y + (i + .5) * lineHeight, fontSize, { align: 'left', color: palette.ink })
    );
    if (pageCount > 1) {
      const mid = box.left + box.width / 2, footer = box.bottom - 39;
      label(`${pageIndex + 1} / ${pageCount}`, mid, footer + 16, 11, { color: palette.muted });
      if (pageIndex > 0) button(previous, localized('上一页', 'Previous'), mid - 133, footer, 86, 31);
      if (pageIndex + 1 < pageCount) button(next, localized('下一页', 'Next'), mid + 47, footer, 86, 31);
    }
  }

  function rankCard(area, close) {
    const x = area.left + 12, w = area.width - 24, mid = x + w / 2;
    const compact = area.height < 310;
    const tabs = children($('rankTabs')), periods = children($('rankPeriod'));
    const controls = children($('rankFoot')), items = children($('rankList'));
    const selected = tabs.findIndex(tab => has(tab, 'on'));
    const key = selected + '/' + periods.findIndex(tab => has(tab, 'on'));
    if (rankKey !== key) { rankKey = key; pageIndex = 0; }
    const artH = compact ? 49 : 80;
    const cover = 'assets/paintings/' + $('rank').dataset.art + '.jpg';
    picture(cover, area.left + 1, area.top + 1, area.width - 2, artH);
    shade(area.left, area.top, area.width, artH, [[0,'rgba(7,14,38,.55)'],[1,'rgba(8,14,33,.96)']]);
    label('←  ' + localized('返回', 'BACK'), x + 4, area.top + 26, 12, {align: 'left', color: palette.ink});
    region(close, area.left + 4, area.top + 4, 76, 42);
    label(value('btnRank'), mid, area.top + 28, 22, { family: english() ? display : '"Songti SC", "STSong", serif', track: localized(3, .4), max: w - 126, color: '#fff1ce', shadow: 5 });
    const painting = runtime.PAINTINGS.find(p => p.id === $('rank').dataset.art);
    if (!compact && painting) {
      const caption = localized(painting.title.zh, painting.title.en) + '  ·  ' + painting.year;
      label(caption, mid, area.top + 58, 13, {color: palette.gold, track: 1.2, max: w - 12});
    }
    let y = area.top + artH + 4;
    const rowHeight = compact ? 28 : 36;
    const buttons = (nodes, columns, left, size) => {
      const cell = (size + 4) / columns;
      nodes.forEach((b, i) => {
        const xx = left + i % columns * cell, yy = y + Math.floor(i / columns) * rowHeight;
        if (has(b, 'on')) {
          shade(xx, yy, cell - 4, rowHeight - 3, [[0,'rgba(240,212,138,0)'],[1,'rgba(240,212,138,.12)']]);
          ctx.fillStyle = palette.gold;
          ctx.fillRect(xx, yy + rowHeight - 3, cell - 4, 1);
        }
        label(text(b), xx + cell / 2 - 2, yy + rowHeight / 2, 12, {max: cell - 9, color: has(b,'on') ? palette.gold : palette.ink});
        region(b, xx, yy, cell - 4, rowHeight - 2);
      });
    };
    if (w <= 540 && tabs.length === 7 && !compact) {
      buttons(tabs.slice(0, 1), 1, x, w);
      y += rowHeight;
      buttons(tabs.slice(1), 3, x, w);
      y += 2 * rowHeight;
    } else {
      const columns = w > 540 ? 7 : 4;
      buttons(tabs, columns, x, w);
      y += Math.ceil(tabs.length / columns) * rowHeight;
    }
    const hintWidth = periods.length ? w - Math.min(w * .46, 175) - 8 : w;
    label(value('rankHint'), x, y + 15, 12, { align: 'left', color: palette.muted, max: hintWidth });
    if (periods.length) buttons(periods, 2, x + hintWidth + 8, w - hintWidth - 8);
    y += rowHeight;
    const footer = area.bottom - (compact ? 36 : 48);
    const rowH = compact ? 24 : 32;
    const rows = Math.max(1, Math.floor((footer - y - 32) / rowH));
    const pages = Math.max(1, Math.ceil(items.length / rows));
    pageIndex = Math.min(pageIndex, pages - 1);
    items.slice(pageIndex * rows, (pageIndex + 1) * rows).forEach((row, i) => {
      const top = y + i * rowH, line = top + rowH / 2;
      const [place, name, time] = children(row);
      if (row.tagName === 'BUTTON') { button(row, text(row), mid-70, top, 140, rowH-1, true); return; }
      if (!place) { label(text(row), mid, line, 13, { max: w }); return; }
      if (has(row, 'me') || !(i % 2)) rounded(x, top, w, rowH - 1, 2, has(row, 'me') ? palette.goldSoft : 'rgba(255,255,255,.045)');
      label(text(place), x + 23, line, 13, { color: palette.gold, max: 40 });
      label(text(name), x + 50, line, 13, { align: 'left', max: w - 132 });
      label(text(time), x + w - 8, line, 13, { align: 'right', color: palette.gold, max: 70 });
    });
    if (pages > 1) {
      if (pageIndex > 0) button(previous, localized('上一页', 'Prev'), x, footer - 32, 72, 28);
      label((pageIndex + 1) + ' / ' + pages, mid, footer - 18, 12);
      if (pageIndex + 1 < pages) button(next, localized('下一页', 'Next'), x + w - 72, footer - 32, 72, 28);
    }
    if (controls.length === 3) {
      const fw = Math.min(w * .56, 213);
      label(text(controls[0]), x, footer + 15, 12, { align: 'left', max: w - fw - 7, color: palette.gold });
      button(controls[1], text(controls[1]), x + w - fw, footer, fw * .4 - 4, 30);
      button(controls[2], text(controls[2]), x + w - fw * .6, footer, fw * .6, 30, 'end');
    } else if (controls[0]?.tagName === 'BUTTON') {
      button(controls[0], text(controls[0]), mid - 80, footer, 160, 31, 'gilt');
    } else label(text(controls[0]), mid, footer + 15, 12, { max: w, color: palette.muted });
  }

  function joinCard(area) {
    const mid = area.left + area.width / 2, w = area.width - 36;
    const top = area.top, compact = area.height < 300;
    modalHeader(area, text($('join').querySelector('h2')), $('joinLater'));
    label(value('joinName'), mid, top + (compact ? 63 : 82), 21, { max: w, color: palette.gold });
    const tw = Math.min(114, (w - 10) / 3);
    const y = top + (compact ? 81 : 108);
    for (const [i, id] of ['joinA', 'joinB', 'joinShuffle'].entries()) {
      const node = $(id);
      const title = i === 2 ? text(node) : text(children(node)[Number(node.value)]) + ' ›';
      button(node, title, mid + (i - 1.5) * tw + 2, y, tw - 4, 32, true);
    }
    const note = text($('join').querySelector('.muted'));
    const noteWidth = Math.min(w, english() ? 330 : 266);
    lines(note, mid, y + 48, noteWidth, compact ? 11 : 13, { color: palette.muted });
    const size = Math.min(w / 2 - 4, 135);
    button($('joinLater'), value('joinLater'), mid - size - 4, area.bottom - 50, size, 37);
    button($('joinGo'), $('joinGo').disabled ? '…' : value('joinGo'), mid + 4, area.bottom - 50, size, 37, 'gilt');
  }

  function consentCard() {
    const box = modalArea({ width: 420, height: 280 });
    const mid = box.left + box.width / 2, w = box.width - 36;
    const h = Math.min(40, box.height * .15);
    const bottom = box.bottom - 14 - h;
    const half = (w - 10) / 2;
    label(localized('排行榜隐私授权', 'Leaderboard privacy'), mid, box.top + 26, 20,
      { max: w, color: palette.gold, serif: true });
    const note = localized('为计算排名、防止刷榜，我们会处理随机标识、化名、成绩、点灯记录和 IP 地址摘要。化名、榜号和成绩将公开。不上榜也能看榜和游玩。',
      'We use a random ID, alias, score, in-game lamp events and an IP digest for ranking and fair play. Your alias, rank ID and time are public. You can decline and still play and view scores.');
    const size = box.height < 255 ? 11 : 13;
    const rows = wrap(note, w - size, size, true);
    const gap = Math.min(1.65 * size, (bottom - h - box.top - 61) / rows.length);
    const center = (box.top + 42 + bottom - h - 12) / 2;
    rows.forEach((row, i) => label(row, mid, center + (i - (rows.length - 1) / 2) * gap, size, { max: w }));
    button(readContract, consent.failed ? localized('指引打开失败，点此重试', 'Retry privacy guide') :
      localized('《星涡信使梵高之旅隐私保护指引》', 'Read the privacy guide'), box.left + 18, bottom - h - 12, w, h, true);
    button(declineRank, localized('暂不上榜', 'Decline'), box.left + 18, bottom, half, h);
    if (!consent.failed) button(agreeRank, localized('同意上榜', 'Agree'), mid + 5, bottom, half, h, 'gilt');
    if (!consent.shown) {
      consent.shown = true;
      consent.resolve({ event: 'exposureAuthorization' });
    }
  }

  function drawModal(type) {
    if (type === 'consent') return consentCard();
    const node = $(type);
    if (type === 'pause') { pauseCard(); return; }
    if (type === 'fin') { // the closing card: how it went, the way onto the board, where to go next
      const races = visible($('finRank')) ? children($('finRank')).filter(n => has(n, 'or-row')) : [];
      const rank = races.length && $('finRank').querySelector('button');
      const need = 206 + races.length * 24 + (rank ? 50 : 0);
      const area = modalArea({ width: 400, height: need }), mid = area.left + area.width / 2, w = area.width - 36;
      const k = Math.min(1, area.height / need), at = y => area.top + y * k; // a short screen gets the same card drawn smaller: every button stays on it
      label(value('finK'), mid, at(24), 12 * k, { color: palette.gold, max: w });
      label(value('finT'), mid, at(53), 22 * k, { serif: true, color: '#fff3cf', max: w });
      label(value('finS'), mid, at(83), 12 * k, { max: w });
      let y = 106;
      races.forEach(r => { label(children(r).map(text).filter(Boolean).join('  ·  '), mid, at(y + 8), 12 * k, { max: w }); y += 24; });
      if (rank) { button(rank, text(rank), area.left + 18, at(y), w, 40 * k, has(rank, 'primary') ? 'gilt' : true); y += 50; }
      button($('finGo'), value('finGo'), area.left + 18, at(y), w, 40 * k, has($('finGo'), 'primary') ? 'gilt' : true); y += 50;
      const stay = visible($('finStay')), half = stay ? (w - 8) / 2 : w;
      if (stay) button($('finStay'), value('finStay'), area.left + 18, at(y), half, 36 * k, true);
      button($('finEnd'), localized('结束骑行', 'Finish the ride'), area.left + 18 + (stay ? half + 8 : 0), at(y), half, 36 * k, true);
      return;
    }
    if (type === 'bigMap') { mapOverlay(node); return; }
    const close = node?.querySelector('[data-close]');
    if (type === 'rank') {
      const count = children($('rankList')).length;
      return rankCard(modalArea({width: 630, height: Math.min(660, 318 + 32 * Math.max(2, count))}), close);
    }
    if (type === 'join') return joinCard(modalArea({width: 420, height: english() ? 354 : 319}));
    const area = modalArea();
    const inner = makeRect(area.left + 13, area.top + 53, area.width - 26, area.height - 66);
    if (type === 'how') {
      modalHeader(area, localized('玩法', 'How to play'), close);
      const instructions = children($('howList')).map(text);
      paragraphs(area, instructions.slice(0, 6));
    } else if (type === 'gallery') {
      modalHeader(area, localized('画册', 'Gallery'), close);
      paintings(children($('galleryGrid')), inner, width > height ? 3 : 2);
    } else if (type === 'detail') {
      modalHeader(area, value('detailTitle'), close);
      const imageH = Math.min(inner.height * .33, 140);
      picture($('detailImg')?.src, inner.left, inner.top, inner.width, imageH);
      const lore = children($('detailLore')).map(text);
      paragraphs(area, [value('detailMeta'), value('detailFact'), ...lore], 57 + imageH);
    } else if (type === 'shop') {
      modalHeader(area, value('shopName'), $('shopBackTop'));
      const atelier = node.querySelector('.atelier-grid');
      if (atelier) {
        const walk = node.querySelector('.at-walk');
        const walkW = Math.min(inner.width, 230), walkH = inner.height < 175 ? 29 : 36;
        if (walk) button(walk, text(walk), inner.left + (inner.width - walkW) / 2,
          inner.top, walkW, walkH, 'gilt');
        const galleryTop = inner.top + (walk ? walkH + 8 : 0);
        paintings(children(atelier), makeRect(inner.left, galleryTop, inner.width, inner.bottom - galleryTop), width > height ? 3 : 2);
      } else {
        const shopContents = visible($('shopAdContact')) ? value('shopAdContact') : '';
        const cover = node.dataset.room || node.querySelector('#shopBody img')?.src;
        const imageHeight = cover ? Math.min(210, inner.height * .43) : 0;
        if (cover) {
          picture(cover, inner.left, inner.top, inner.width, imageHeight);
        }
        const details = children($('shopBody')).flatMap(element => children(element).length ?
          children(element).flatMap(child => has(child, 'rent-list') ? children(child).map(text) : [text(child)]) :
          [text(element)]);
        const pitch = children($('shopWhy')).map(text);
        paragraphs(area, [value('shopTag'), shopContents, value('shopHook'), ...(pitch.length ? pitch : details)], 62 + imageHeight);
      }
    } else if (type === 'over') {
      const title = text(node.querySelector('h2'));
      const mid = area.left + area.width / 2;
      const compact = area.height < 280;
      const statsY = area.top + (compact ? 96 : 127);
      label(title, mid, area.top + (compact ? 20 : 31), 21, { serif: true, color: palette.gold, max: area.width - 20 });
      label(value('oScore'), mid, area.top + (compact ? 49 : 72), compact ? 31 : 39, {
        serif: true, color: palette.gold
      });
      if (visible($('oNewBest'))) label(value('oNewBest'), mid, statsY - 24, 13);
      const stats = [value('oWorlds'), value('oDelivered'), value('oHouses'), value('oBest')];
      const titles = [localized('穿过的画', 'Worlds'), localized('点亮进度', 'Painted'),
        localized('点亮小屋', 'Cottages'), localized('最高分', 'Best')];
      const ww = Math.min(86, (area.width - 30) / 4);
      stats.forEach((stat, i) => {
        const x = mid + (i - 1.5) * ww;
        label(stat, x, statsY, 18, { color: palette.gold, bold: true });
        label(titles[i], x, statsY + 21, 11, { color: palette.muted, max: ww - 2 });
      });
      const result = visible($('oRank')) && $('oRank').querySelector('button');
      if (result) {
        const races = children($('oRank')).filter(n => has(n, 'or-row'));
        const y = area.bottom - 96;
        if (y - statsY > 65) {
          const show = Math.min(races.length, Math.floor((y - statsY - 36) / 24));
          races.slice(-show).forEach((r,i) => label(children(r).map(text).join('  ·  '), mid, y - (show - i) * 24, 12, {max: area.width - 24}));
        }
        button(result, text(result), mid - 102, y, 204, 34, 'gilt');
      }
      if (area.height > (result ? 380 : 256) && value('oUnlocks')) {
        lines(value('oUnlocks'), mid, area.top + 162, area.width - 26, 12, { limit: 2 });
      }
      const btnW = Math.min(145, area.width / 2 - 13), y = area.bottom - 53;
      button($('btnAgain'), value('btnAgain'), mid - btnW - 5, y, btnW, 40, true);
      button($('btnOverMenu'), value('btnOverMenu'), mid + 5, y, btnW, 40);
    } else if (type === 'contact') {
      modalHeader(area, localized('敬请期待', 'Coming soon'), close);
      paragraphs(area, [text(node.querySelector('.soon-line'))]);
    } else if (type === 'privacy') {
      modalHeader(area, localized('隐私政策', 'Privacy'), closePrivacy);
      paragraphs(area, [
        localized('语言、声音、进度和分数保存在设备上。', 'The game stores language, sound settings, progress, and scores on your device.'),
        localized('无需注册，不读取定位、通讯录或微信资料。', 'Play without creating a game account. The game does not request access to location, contacts, or your WeChat profile.'),
        localized('清除本地数据可重置进度。平台规则见微信隐私保护指引。', 'Clear the Mini Game’s local data to reset progress. Refer to WeChat’s privacy guidance for how it handles platform data.'),
        ...($('btnRank') ? [
          localized('深圳三慢科技有限公司提供联网排行榜，参与自愿。', '深圳三慢科技有限公司 operates the online leaderboard. You can play without joining.'),
          localized('选择上榜后，为排名和防作弊，会自动上传随机标识、词表化名、画作、日期、用时及点灯时间和游戏内坐标。', 'If you join, we send a random ID, preset alias, painting, date, time and in-game cottage events to recognise your scores, rank players and prevent cheating. Coordinates are in the game only.'),
          localized('化名、随机榜号、名次和用时公开。上传限流用的 IP 摘要约 48 小时后清理。每日备份保留 7 份。', 'Your alias, public ID, rank and time are public. Uploads are rate-limited using IP hashes kept for about 48 hours. We keep the last seven daily backups.'),
          localized('「停止上传」清除待传成绩，已上传成绩仍保留。如需删除，请将化名和榜号发至', 'Stop sharing on the leaderboard to clear pending scores and stop future uploads. Existing records remain. To request deletion, email your alias and public ID to'),
          'elian986888@gmail.com'
        ] : [localized('联系邮箱 · hustyy986@gmail.com', 'Contact · hustyy986@gmail.com')])
      ]);
    }
  }

  function intro() {
    const now = Date.now();
    const riding = visible($('hud'));
    const currentWorld = (host.__swc || globalThis.__swc)?.W;
    if (riding && (!wasRiding || currentWorld !== introWorld) && has($('intro'), 'run')) introStart = now;
    wasRiding = riding;
    introWorld = currentWorld;
    const elapsed = (now - introStart) / 1000;
    if (!riding || !has($('intro'), 'run') || elapsed > 3.15 || !value('introTitle')) return;
    const opacity = Math.min(1, elapsed / .3, Math.max(0, (3.15 - elapsed) / .58));
    if (!opacity) return;
    ctx.save();
    ctx.globalAlpha = opacity;
    const image = $('introImg');
    const art = image?.style.display !== 'none' ? imageFor(image?.src) : $('introCanvas')?.canvas;
    const short = width > height && height <= 520;
    const maxW = Math.min(width * .72, 740), maxH = height * (short ? .50 : .44);
    const aspect = (art?.naturalWidth || art?.width || 4) / (art?.naturalHeight || art?.height || 3);
    const ww = Math.min(maxW, maxH * aspect), hh = ww / aspect;
    const mid = width / 2, x = mid - ww / 2, y = (height - hh - (short ? 120 : 146)) / 2;
    glow(mid, height / 2, width * .62, height * .66, [[0, 'rgba(4,6,18,.50)'], [1, 'rgba(4,6,18,0)']]);
    rounded(x - 2, y - 2, ww + 4, hh + 4, 0, '#131630', palette.goldSoft);
    ctx.strokeStyle = palette.goldLine;
    ctx.strokeRect(x - 8, y - 8, ww + 16, hh + 16);
    picture(art, x, y, ww, hh);
    const kickerY = y + hh + (short ? 21 : 36);
    label(text(document.querySelector('.intro-kicker')).toUpperCase(), mid, kickerY, 10, {
      color: palette.muted, family: small, track: 4.5, shadow: 6
    });
    label(value('introTitle'), mid, kickerY + 33, localized(34, 38), {
      serif: english(), color: '#fff', weight: localized(300, 500), track: localized(8, .4), max: width * .9, shadow: 8
    });
    label(value('introYear'), mid, kickerY + 65, 16, { serif: true, italic: true, track: 1.2, color: palette.gold, max: width * .88 });
    label(value('introGoal'), mid, kickerY + 89, 13, { track: localized(1.8, .7), max: width * .8, shadow: 7 });
    ctx.restore();
  }

  function paint(now) {
    frameAt = now;
    hitRegions.length = 0;
    ctx.setTransform(viewport.scale, 0, 0, viewport.scale, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (visible($('loading'))) {
      const isFatal = visible($('fatal'));
      if (!picture('assets/paintings/starry.jpg', 0, 0, width, height)) {
        ctx.fillStyle = '#0b1536';
        ctx.fillRect(0, 0, width, height);
      }
      tint(.60);
      label(text(document.querySelector('.logo-zh')), width / 2, height * .43, 34, {
        serif: true, color: palette.gold, max: width - 32
      });
      lines(isFatal ? localized('此设备无法启动 3D 画面。', 'This device could not start the 3D scene.') :
        localized('正在调色…', 'Mixing colours…'), width / 2, height * .52, width - 36, 14);
    } else if (visible($('menu'))) {
      menu();
      wasRiding = false;
    } else if (visible($('hud'))) {
      glow(width * .50, height * .46, width * .68, height * .68,
        [[0, 'rgba(4,6,18,0)'], [.64, 'rgba(4,6,18,0)'], [1, 'rgba(4,6,18,.42)']]);
      townsfolk();
      intro();
      hud();
      const flashing = has($('flash'), 'on');
      const dt = Math.min(80, now - flashAt);
      flashAlpha = Math.max(0, Math.min(1, flashAlpha + (flashing ? dt / 350 : -dt / 500)));
      if (flashAlpha) {
        ctx.fillStyle = `rgba(255,248,220,${flashAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (visible($('galBack'))) {
      walkGallery();
      wasRiding = false;
    } else if (!has(document.body, 'finale')) { // after the closing card he rides on in the same painting: no second introduction
      wasRiding = false;
    }
    flashAt = now;
    const chosen = consent ? 'consent' : privacyOpen ? 'privacy' : modalIDs.find(id => visible($(id)));
    if (activePage !== chosen) { activePage = chosen; pageIndex = 0; }
    if (chosen) drawModal(chosen);
    texture.needsUpdate = true;
  }

  function syncSize() {
    const info = dimensions();
    const changed = !viewport || info.w !== width || info.h !== height || info.scale !== viewport.scale ||
      ['top', 'safeTop', 'right', 'bottom', 'left'].some(key => info[key] !== viewport[key]);
    viewport = info;
    width = info.w;
    height = info.h;
    if (!changed) return;
    layer.width = Math.max(1, Math.round(width * info.scale));
    layer.height = Math.max(1, Math.round(height * info.scale));
    frameAt = 0;
  }

  function render() {
    const t = Date.now();
    // Use logical coordinates, with a capped pixel density to bound texture uploads.
    if (!viewport || t - frameAt >= 32) {
      syncSize();
      // The menu's 3D background animates independently; its canvas only needs
      // replacement when a control, chapter, language, or carousel position changes.
      const staticMenu = !visible($('loading')) && visible($('menu')) && !consent && !privacyOpen && !modalIDs.some(id => visible($(id)));
      const nextMenuFrame = staticMenu ? [document.documentElement.lang, value('mBest'), value('mUnlocked'),
        value('daily'), value('mCol'), value('btnSound'), value('btnStart'), value('btnGalleryWalk'), $('levels').scrollLeft, has($('toast'), 'show'), value('toast'),
        ...children($('levels')).map(node => node.className + text(node))].join('|') : '';
      if (!frameAt || !staticMenu || nextMenuFrame !== menuFrame) {
        paint(t);
        menuFrame = nextMenuFrame;
      } else {
        frameAt = t;
      }
    }
    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    try { renderer.render(scene, camera); } finally { renderer.autoClear = autoClear; }
  }

  function rectFor(node) {
    if (!viewport) syncSize();
    if (node === $('miniMap')) return miniMapRect();
    if (node === $('joyZone')) return joyBounds();
    if (node === $('bigMapC') && !rects.has(node)) {
      const square = Math.max(120, Math.min(width - 52, height - viewport.top - viewport.bottom - 75));
      return makeRect((width - square) / 2, viewport.top + 55, square, square);
    }
    return rects.get(node);
  }

  function hitTest(x, y) {
    for (let i = hitRegions.length - 1; i >= 0; i--) {
      const { node, box } = hitRegions[i];
      if (x >= box.left && x < box.right && y >= box.top && y < box.bottom) return node;
    }
    return null;
  }

  syncSize();
  return { render, rectFor, hitTest };
}

module.exports = { createGameUI };
