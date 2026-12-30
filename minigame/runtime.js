'use strict';

// The game uses this small DOM model for state and input. The UI renders it to a
// native canvas, so none of the nodes require a browser or a WebView.
class GameEvent {
  constructor(type, options = {}) {
    this.type = type;
    this.bubbles = false;
    this.cancelable = false;
    this.defaultPrevented = false;
    Object.assign(this, options);
  }

  preventDefault() { if (this.cancelable) this.defaultPrevented = true; }
  stopPropagation() { this.stopped = true; }
  stopImmediatePropagation() { this.immediate = this.stopped = true; }
}

class EventTarget {
  constructor() { this.listeners = new Map(); }

  addEventListener(type, callback, options) {
    if (typeof callback !== 'function' && !callback?.handleEvent) return;
    const capture = options === true || !!options?.capture;
    const entries = this.listeners.get(type) || [];
    if (!entries.some((entry) => entry.callback === callback && entry.capture === capture)) {
      entries.push({ callback, capture, once: !!options?.once });
      this.listeners.set(type, entries);
    }
  }

  removeEventListener(type, callback, options) {
    const capture = options === true || !!options?.capture;
    const entries = this.listeners.get(type);
    if (!entries) return;
    const index = entries.findIndex((entry) => entry.callback === callback && entry.capture === capture);
    if (index !== -1) entries.splice(index, 1);
    if (!entries.length) this.listeners.delete(type);
  }

  dispatchEvent(event) {
    const parents = [];
    event.target = this;
    for (let node = this.parentNode; node; node = node.parentNode) parents.push(node);
    for (let i = parents.length - 1; i >= 0 && !event.stopped; i--) callListeners(parents[i], event, true);
    if (!event.stopped) {
      callListeners(this, event, true);
      if (!event.immediate) callListeners(this, event, false);
    }
    if (event.bubbles) {
      for (const node of parents) {
        if (event.stopped) break;
        callListeners(node, event, false);
      }
    }
    event.currentTarget = null;
    return !event.defaultPrevented;
  }
}

function callListeners(node, event, capture) {
  event.currentTarget = node;
  const entries = node.listeners.get(event.type) || [];
  for (const entry of [...entries]) {
    if (event.immediate) break;
    if (entry.capture !== capture || !entries.includes(entry)) continue;
    if (entry.once) node.removeEventListener(event.type, entry.callback, capture);
    if (typeof entry.callback === 'function') entry.callback.call(node, event);
    else entry.callback.handleEvent(event);
  }
  if (!capture && !event.immediate) node['on' + event.type]?.(event);
}

class Style {
  setProperty(name, value) { this[name] = String(value); }
  getPropertyValue(name) { return this[name] ?? ''; }
  removeProperty(name) {
    const value = this.getPropertyValue(name);
    delete this[name];
    return value;
  }
}

class Classes {
  constructor(node) { this.node = node; }
  get tokens() { return this.node.className.split(/\s+/).filter(Boolean); }
  contains(token) { return this.tokens.includes(token); }
  add(...tokens) { this.node.className = [...new Set([...this.tokens, ...tokens])].join(' '); }
  remove(...tokens) { this.node.className = this.tokens.filter((token) => !tokens.includes(token)).join(' '); }
  toggle(token, force = !this.contains(token)) {
    if (force) this.add(token);
    else this.remove(token);
    return force;
  }
}

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
function decodeHTML(text) {
  return text.replace(/&(#(?:x[\da-f]+|\d+)|\w+);/gi, (match, name) => {
    if (name[0] !== '#') return entities[name] || match;
    const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : '\ufffd';
  });
}

function rectangle(value = {}) {
  const left = value.left ?? value.x ?? 0;
  const top = value.top ?? value.y ?? 0;
  const width = value.width ?? ((value.right ?? left) - left);
  const height = value.height ?? ((value.bottom ?? top) - top);
  return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height };
}

class Element extends EventTarget {
  constructor(document, name) {
    super();
    this.ownerDocument = document;
    this.tagName = name.toUpperCase();
    this.nodeName = this.tagName;
    this.nodeType = 1;
    this.childNodes = [];
    this.attributes = Object.create(null);
    this.dataset = Object.create(null);
    this.style = new Style();
    this.classList = new Classes(this);
    this.parentNode = null;
    this.scrollLeft = 0;
    this.scrollTop = 0;
    this._markup = '';
  }

  get children() { return this.childNodes.filter((child) => child.nodeType === 1); }
  get firstElementChild() { return this.children[0] || null; }
  get parentElement() { return this.parentNode?.nodeType === 1 ? this.parentNode : null; }
  get id() { return this.getAttribute('id') || ''; }
  set id(value) { this.setAttribute('id', value); }
  get className() { return this.getAttribute('class') || ''; }
  set className(value) { this.setAttribute('class', value); }
  get href() { return this.getAttribute('href') || ''; }
  set href(value) { this.setAttribute('href', value); }
  get src() { return this.getAttribute('src') || ''; }
  set src(value) { this.setAttribute('src', value); }
  get hidden() { return this.hasAttribute('hidden'); }
  set hidden(value) { if (value) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); }
  get textContent() { return this.childNodes.map((child) => child.textContent).join(''); }
  set textContent(value) { this.clear(); if (value != null && value !== '') this.append(String(value)); }
  get innerHTML() { return this._markup; }
  set innerHTML(value) {
    this.clear();
    this._markup = String(value ?? '');
    appendHTML(this, this._markup);
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name.startsWith('data-')) this.dataset[dataName(name)] = String(value);
  }
  getAttribute(name) { return this.attributes[name] ?? null; }
  hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); }
  removeAttribute(name) {
    delete this.attributes[name];
    if (name.startsWith('data-')) delete this.dataset[dataName(name)];
  }

  appendChild(child) {
    // The main canvas is already on-screen, and the virtual tree only stores
    // interface nodes. WebGL still receives the real device canvas.
    if (child === this.ownerDocument.runtime.canvas) return child;
    child.remove?.();
    child.parentNode = this;
    this.childNodes.push(child);
    return child;
  }
  append(...children) {
    for (const child of children) this.appendChild(typeof child === 'string' ? textNode(child) : child);
  }
  removeChild(child) {
    const index = this.childNodes.indexOf(child);
    if (index !== -1) {
      this.childNodes.splice(index, 1);
      child.parentNode = null;
    }
    return child;
  }
  clear() { for (const child of this.childNodes) child.parentNode = null; this.childNodes = []; this._markup = ''; }
  remove() { this.parentNode?.removeChild?.(this); }
  contains(other) {
    for (let node = other; node; node = node.parentNode) if (node === this) return true;
    return false;
  }

  querySelector(selector) { return query(this, selector, true); }
  querySelectorAll(selector) { return query(this, selector, false); }
  matches(selector) { return parseSelector(selector).some((parts) => matchChain(this, parts)); }
  closest(selector) {
    const list = parseSelector(selector);
    for (let node = this; node?.nodeType === 1; node = node.parentElement) {
      if (list.some((parts) => matchChain(node, parts))) return node;
    }
    return null;
  }

  getBoundingClientRect() {
    const runtime = this.ownerDocument.runtime;
    const uiRect = runtime.ui?.rectFor?.(this) || this.rect;
    if (uiRect) return rectangle(uiRect);
    if (['BODY', 'HTML'].includes(this.tagName)) return rectangle({ width: runtime.innerWidth, height: runtime.innerHeight });
    if (this.id === 'joyZone') return rectangle({ width: runtime.innerWidth * .58, height: runtime.innerHeight * .7, top: runtime.innerHeight * .3 });
    return rectangle({ width: this.canvas?.width, height: this.canvas?.height });
  }
  get clientWidth() { return this.getBoundingClientRect().width; }
  get clientHeight() { return this.getBoundingClientRect().height; }
  get offsetWidth() { return this.clientWidth; }
  get offsetHeight() { return this.clientHeight; }
  get scrollWidth() { return Math.max(this.clientWidth, this.contentWidth ?? 0); }
  get scrollHeight() { return Math.max(this.clientHeight, this.contentHeight ?? 0); }
  focus() { this.ownerDocument.activeElement = this; }
  blur() { if (this.ownerDocument.activeElement === this) this.ownerDocument.activeElement = this.ownerDocument.body; }
  click() { return this.dispatchEvent(new GameEvent('click', { bubbles: true, cancelable: true, detail: 0 })); }
  setPointerCapture(id) { this.ownerDocument.runtime.capturePointer(id, this); }
  releasePointerCapture(id) { this.ownerDocument.runtime.releasePointer(id, this); }
}

function dataName(attr) { return attr.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()); }
function textNode(text) {
  return { nodeType: 3, textContent: text, parentNode: null, remove() { this.parentNode?.removeChild(this); } };
}

class CanvasElement extends Element {
  constructor(document) {
    super(document, 'canvas');
    this.canvas = document.runtime.createCanvas(300, 150);
  }
  get width() { return this.canvas.width; }
  set width(value) { this.canvas.width = Number(value); }
  get height() { return this.canvas.height; }
  set height(value) { this.canvas.height = Number(value); }
  getContext(...args) { return this.canvas.getContext(...args); }
  toDataURL(...args) { return this.canvas.toDataURL?.(...args) || ''; }
  setAttribute(name, value) {
    super.setAttribute(name, value);
    if (name === 'width' || name === 'height') this[name] = value;
  }
}

const voidTags = new Set(['AREA', 'BASE', 'BR', 'COL', 'EMBED', 'HR', 'IMG', 'INPUT', 'LINK', 'META', 'PARAM', 'SOURCE', 'TRACK', 'WBR']);
function appendHTML(root, markup) {
  const html = markup.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '');
  const stack = [root];
  const entries = html.matchAll(/<\/?[a-z][\w:-]*(?:\s+(?:"[^"]*"|'[^']*'|[^'">])*)?\s*\/?>|[^<]+|</gi);
  for (const [token] of entries) {
    const current = stack[stack.length - 1];
    const tag = /^<(\/?)([\w:-]+)([\s\S]*?)\/?\s*>$/.exec(token);
    if (!tag) {
      current.append(decodeHTML(token));
    } else if (tag[1]) {
      const name = tag[2].toUpperCase();
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tagName === name) { stack.length = i; break; }
      }
    } else {
      const node = root.ownerDocument.createElement(tag[2]);
      for (const [, name, double, single, bare] of tag[3].matchAll(/([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        node.setAttribute(name.toLowerCase(), decodeHTML(double ?? single ?? bare ?? ''));
      }
      current.appendChild(node);
      if (!voidTags.has(node.tagName) && !/\/\s*>$/.test(token)) stack.push(node);
    }
  }
}

function parseSelector(selector) {
  return selector.split(',').map((part) => part.trim().split(/\s+(?![^\[]*\])/).filter(Boolean));
}

function matchChain(node, parts) {
  if (!parts.length || !matchPart(node, parts[parts.length - 1])) return false;
  let ancestor = node.parentElement;
  for (let i = parts.length - 2; i >= 0; i--) {
    while (ancestor && !matchPart(ancestor, parts[i])) ancestor = ancestor.parentElement;
    if (!ancestor) return false;
    ancestor = ancestor.parentElement;
  }
  return true;
}

function matchPart(node, part) {
  const negated = [...part.matchAll(/:not\(([^)]+)\)/g)].map((match) => match[1]);
  if (negated.some((inner) => matchPart(node, inner))) return false;
  const positive = part.replace(/:not\([^)]+\)/g, '');
  const tag = /^[a-z][\w:-]*/i.exec(positive);
  if (tag && node.tagName !== tag[0].toUpperCase()) return false;
  const plain = positive.replace(/\[[^\]]+\]/g, '');
  for (const [, prefix, token] of plain.matchAll(/([#.])([\w-]+)/g)) {
    if (prefix === '#' ? node.id !== token : !node.classList.contains(token)) return false;
  }
  for (const [, attr, quoted, single, bare] of positive.matchAll(/\[([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]+)))?\]/g)) {
    if (!node.hasAttribute(attr)) return false;
    const value = quoted ?? single ?? bare;
    if (value !== undefined && node.getAttribute(attr) !== value) return false;
  }
  return true;
}

function query(root, selector, first) {
  const parts = parseSelector(selector);
  const matches = [];
  function visit(node) {
    for (const child of node.children) {
      if (parts.some((part) => matchChain(child, part))) {
        if (first) return child;
        matches.push(child);
      }
      const result = visit(child);
      if (result) return result;
    }
    return null;
  }
  const match = visit(root);
  return first ? match : matches;
}

class GameDocument extends EventTarget {
  constructor(runtime) {
    super();
    this.runtime = runtime;
    this.parentNode = runtime;
    this.nodeType = 9;
    this.hidden = false;
    this.documentElement = new Element(this, 'html');
    this.documentElement.parentNode = this;
    this.body = new Element(this, 'body');
    this.documentElement.appendChild(this.body);
    this.activeElement = this.body;
  }
  get children() { return [this.documentElement]; }
  createElement(tag) { return tag.toLowerCase() === 'canvas' ? new CanvasElement(this) : new Element(this, tag); }
  createElementNS(_namespace, tag) {
    if (tag === 'img') return new this.runtime.Image();
    if (tag === 'canvas') return this.runtime.createCanvas(300, 150);
    return this.createElement(tag);
  }
  getElementById(id) { return query(this, '#' + id, true); }
  querySelector(selector) { return query(this, selector, true); }
  querySelectorAll(selector) { return query(this, selector, false); }
  elementFromPoint(x, y) { return this.runtime.ui?.hitTest?.(x, y) || null; }
  get visibilityState() { return this.hidden ? 'hidden' : 'visible'; }
}

function findDescriptor(object, key) {
  for (let node = object; node; node = Object.getPrototypeOf(node)) {
    const descriptor = Object.getOwnPropertyDescriptor(node, key);
    if (descriptor) return descriptor;
  }
  return null;
}

function addCanvasEvents(canvas) {
  const events = new EventTarget();
  if (!canvas.addEventListener) canvas.addEventListener = events.addEventListener.bind(events);
  if (!canvas.removeEventListener) canvas.removeEventListener = events.removeEventListener.bind(events);
  if (!canvas.dispatchEvent) canvas.dispatchEvent = events.dispatchEvent.bind(events);
  if (!canvas.setAttribute) canvas.setAttribute = (name, value) => { canvas[name] = value; };
  if (!canvas.style) canvas.style = new Style();
}

function addImageEvents(image) {
  if (image.addEventListener && image.removeEventListener) return;
  const events = new EventTarget();
  const installed = new Set();
  image.addEventListener = (type, callback, options) => {
    events.addEventListener(type, callback, options);
    if (!installed.has(type)) {
      installed.add(type);
      const previous = image['on' + type];
      image['on' + type] = (data) => {
        previous?.call(image, data);
        events.dispatchEvent(new GameEvent(type, { error: type === 'error' ? data : undefined }));
      };
    }
  };
  image.removeEventListener = events.removeEventListener.bind(events);
}

function complete2D(context) {
  if (!context) return context;
  if (!context.ellipse) {
    context.ellipse = (x, y, rx, ry, angle, start, end, reverse) => {
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.scale(rx, ry);
      context.arc(0, 0, 1, start, end, reverse);
      context.restore();
    };
  }
  if (!context.roundRect) {
    context.roundRect = (x, y, width, height, radius) => {
      const r = Math.max(0, Math.min(radius, width / 2, height / 2));
      context.moveTo(x + r, y);
      context.lineTo(x + width - r, y);
      context.quadraticCurveTo(x + width, y, x + width, y + r);
      context.lineTo(x + width, y + height - r);
      context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
      context.lineTo(x + r, y + height);
      context.quadraticCurveTo(x, y + height, x, y + height - r);
      context.lineTo(x, y + r);
      context.quadraticCurveTo(x, y, x + r, y);
      context.closePath();
      return context;
    };
  }
  return context;
}

function queryData(parameters) {
  return Object.entries(parameters || {}).map(([key, value]) => encodeURIComponent(key) + '=' + encodeURIComponent(value)).join('&');
}

class QueryParams {
  constructor(value = '') {
    this.data = new Map();
    if (value && typeof value === 'object') value = queryData(value);
    for (const part of String(value).replace(/^\?/, '').split('&')) {
      if (!part) continue;
      const i = part.indexOf('=');
      const key = fromQuery(i < 0 ? part : part.slice(0, i));
      if (!this.data.has(key)) this.data.set(key, fromQuery(i < 0 ? '' : part.slice(i + 1)));
    }
  }
  toString() { return this.data ? Array.from(this.data, ([key, value]) => encodeURIComponent(key) + '=' + encodeURIComponent(value)).join('&') : ''; }
  get(key) { return this.data.get(key) ?? null; }
}

function fromQuery(value) {
  try { return decodeURIComponent(value.replace(/\+/g, ' ')); } catch (_) { return value; }
}

function parseURL(input, base = 'https://star.wonderelian.com/') {
  let value = String(input).trim();
  const baseURL = /^(https?:)\/\/([^/?#]+)([^?#]*)/i.exec(String(base));
  if (!/^[a-z][\w+.-]*:/i.test(value) && baseURL) {
    if (value.startsWith('//')) value = baseURL[1] + value;
    else if (value.startsWith('/')) value = baseURL[1] + '//' + baseURL[2] + value;
    else value = baseURL[1] + '//' + baseURL[2] + (baseURL[3].replace(/[^/]*$/, '') || '/') + value;
  }
  const parsed = /^([a-z][\w+.-]*:)\/\/([^/?#]+)([^?#]*)(\?[^#]*)?(#.*)?$/i.exec(value);
  if (!parsed) throw new TypeError('Unsupported URL: ' + value);
  const [, protocol, host, path, search = '', hash = ''] = parsed;
  const origin = protocol.toLowerCase() + '//' + host;
  const pathname = path || '/';
  return { href: origin + pathname + search + hash, protocol: protocol.toLowerCase(), host, origin, pathname, search, hash };
}

function toBytes(value) {
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  if (value instanceof GameBlob) return value.bytes;
  const escaped = encodeURIComponent(String(value));
  const out = [];
  for (let i = 0; i < escaped.length; i++) {
    if (escaped[i] === '%') { out.push(parseInt(escaped.slice(i + 1, i + 3), 16)); i += 2; }
    else out.push(escaped.charCodeAt(i));
  }
  return new Uint8Array(out);
}

class GameBlob {
  constructor(parts = [], options = {}) {
    const chunks = Array.from(parts, toBytes);
    this.bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
    this.type = options.type || '';
    let offset = 0;
    for (const chunk of chunks) { this.bytes.set(chunk, offset); offset += chunk.length; }
  }
  get size() { return this.bytes.length; }
  arrayBuffer() { return Promise.resolve(this.bytes.buffer); }
}

class GameFile extends GameBlob {
  constructor(parts, name, options) { super(parts, options); this.name = name; }
}

class GameTextDecoder {
  decode(bytes) {
    const values = toBytes(bytes);
    try { return decodeURIComponent(Array.from(values, (n) => '%' + n.toString(16).padStart(2, '0')).join('')); }
    catch (_) { return Array.from(values, (n) => n < 128 ? String.fromCharCode(n) : '\ufffd').join(''); }
  }
}

class GameRequest {
  constructor(input, options = {}) {
    this.url = typeof input === 'string' ? input : input.url;
    Object.assign(this, options);
  }
}

class GameHeaders {
  constructor(initial = {}) { this.values = new Map(Object.entries(initial).map(([k, v]) => [k.toLowerCase(), String(v)])); }
  get(key) { return this.values.get(key.toLowerCase()) ?? null; }
  set(key, value) { this.values.set(key.toLowerCase(), String(value)); }
  entries() { return this.values.entries(); }
}

function response(bytes, url, status = 200, headers = {}) {
  const data = toBytes(bytes).slice();
  const decode = () => new GameTextDecoder().decode(data);
  return {
    url, status, statusText: status < 400 ? 'OK' : 'Request failed', ok: status >= 200 && status < 300,
    headers: new GameHeaders(headers), body: null,
    arrayBuffer: async () => data.buffer,
    text: async () => decode(),
    json: async () => JSON.parse(decode()),
    blob: async () => new GameBlob([data], { type: headers['content-type'] || '' })
  };
}

function installRuntime(platform, ui) {
  const runtime = new EventTarget();
  const mainCanvas = platform.createCanvas();
  const fileSystem = platform.getFileSystemManager?.();
  const baseInfo = platform.getAppBaseInfo?.() || platform.getSystemInfoSync?.() || {};
  const launchOptions = platform.getLaunchOptionsSync?.() || {};
  const readViewport = () => platform.getWindowInfo?.() || platform.getSystemInfoSync?.() || {};
  let viewport = readViewport();
  let resizeSize, resizeTimer, landscapeSide = 'landscape';
  let safeArea = safeAreaFor(viewport);
  let audioContext, audioTransition;
  let assetResolver = (path) => path;
  const pointers = new Map();
  const captured = new Map();
  const blobs = new Map();
  let serial = 0;

  runtime.canvas = mainCanvas;
  runtime.canvasElement = mainCanvas;
  addCanvasEvents(mainCanvas);
  runtime.attachUI = (controller) => { runtime.ui = controller; };
  runtime.attachUI(ui);
  runtime.performance = typeof performance === 'object' ? performance : { now: () => Date.now() };
  runtime.setAssetResolver = (resolve) => { assetResolver = resolve; };
  runtime.assetPath = (value) => {
    const path = String(value);
    if (/^(?:https?:|wxfile:|file:|data:|blob:|\/)/i.test(path)) return path;
    return assetResolver(path.replace(/^\.\//, '').split(/[?#]/, 1)[0]);
  };

  runtime.createCanvas = (width, height) => {
    const canvas = platform.createOffscreenCanvas?.({ type: '2d', width, height }) || platform.createCanvas();
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    complete2D(context);
    return canvas;
  };
  runtime.document = new GameDocument(runtime);
  runtime.hydrate = (markup) => {
    const html = /<html\b[^>]*\blang=["']([^"']+)/i.exec(markup);
    if (html) runtime.document.documentElement.lang = html[1];
    const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(markup);
    runtime.document.body.innerHTML = body ? body[1] : markup;
    return runtime.document;
  };

  runtime.Image = function Image() {
    const image = mainCanvas.createImage?.() || platform.createImage?.();
    if (!image) throw new Error('This WeChat runtime cannot create images');
    const native = findDescriptor(image, 'src');
    if (native?.set && Object.getOwnPropertyDescriptor(image, 'src')?.configurable !== false) {
      let assigned = '';
      Object.defineProperty(image, 'src', {
        configurable: true,
        get: () => assigned,
        set: (path) => {
          assigned = String(path);
          const resolved = imagePath(assigned);
          if (typeof resolved?.then === 'function') {
            const requested = assigned;
            resolved.then((next) => { if (assigned === requested) native.set.call(image, next); })
              .catch((error) => image.onerror?.(error));
          }
          else native.set.call(image, resolved);
        }
      });
    }
    if (!('naturalWidth' in image)) Object.defineProperty(image, 'naturalWidth', { get: () => image.width });
    if (!('naturalHeight' in image)) Object.defineProperty(image, 'naturalHeight', { get: () => image.height });
    addImageEvents(image);
    return image;
  };
  runtime.resolveImagePath = (path) => imagePath(path);

  function imagePath(path) {
    if (!blobs.has(path)) return runtime.assetPath(path);
    const record = blobs.get(path);
    if (!record.file) {
      const type = record.blob.type.split('/')[1] || 'bin';
      const ext = type === 'jpeg' ? 'jpg' : type.replace(/[^a-z0-9]/gi, '') || 'bin';
      const filename = platform.env?.USER_DATA_PATH + '/swirlstar-' + record.id + '.' + ext;
      if (!fileSystem?.writeFileSync || !platform.env?.USER_DATA_PATH) throw new Error('WeChat local file writer unavailable');
      fileSystem.writeFileSync(filename, record.blob.bytes.buffer);
      record.file = filename;
    }
    return record.file;
  }

  runtime.Blob = GameBlob;
  runtime.File = GameFile;
  runtime.TextDecoder = GameTextDecoder;
  runtime.Request = GameRequest;
  runtime.Headers = GameHeaders;
  runtime.URLSearchParams = QueryParams;
  runtime.URL = class URL {
    constructor(url, base) { Object.assign(this, parseURL(url, base)); }
    toString() { return this.href; }
    static createObjectURL(blob) {
      const id = ++serial;
      const url = 'blob:swirlstar/' + id;
      blobs.set(url, { id, blob });
      return url;
    }
    static revokeObjectURL(url) {
      const record = blobs.get(url);
      if (record?.file) fileSystem.unlink?.({ filePath: record.file });
      blobs.delete(url);
    }
  };
  const launchQuery = queryData(launchOptions.query);
  runtime.location = parseURL('https://star.wonderelian.com/' + (launchQuery ? '?' + launchQuery : ''));

  runtime.fetch = async (input) => {
    const url = typeof input === 'string' ? input : input.url;
    const blob = blobs.get(url)?.blob;
    if (blob) return response(blob.bytes, url, 200, { 'content-type': blob.type });
    const source = await runtime.assetPath(url);
    if (/^https?:\/\//i.test(source)) throw new Error('The Mini Game loads only packaged assets');
    if (/^data:/i.test(source)) {
      const [, format, data] = /^data:([^,]*),(.*)$/.exec(source) || [];
      if (data === undefined) throw new TypeError('Invalid asset data URL');
      const value = /;base64$/i.test(format) ? platform.base64ToArrayBuffer(data) : decodeURIComponent(data);
      return response(value, source, 200, { 'content-type': format.split(';', 1)[0] });
    }
    if (!fileSystem) throw new Error('WeChat local asset reader unavailable');
    return new Promise((resolve, reject) => fileSystem.readFile({
      filePath: source, success: (res) => resolve(response(res.data, source)), fail: reject
    }));
  };

  runtime.navigator = {
    userAgent: 'Mozilla/5.0 Mobile MicroMessenger MiniGame',
    language: baseInfo.language || 'zh_CN',
    maxTouchPoints: 5,
    vibrate: () => { platform.vibrateShort?.({ type: 'light' }); return true; }
  };
  runtime.prompt = () => {};
  runtime.matchMedia = () => ({ matches: false });
  runtime.swirlstarNativeApp = true;
  runtime.CustomEvent = GameEvent;
  runtime.Event = GameEvent;
  runtime.localStorage = {
    getItem: (key) => {
      const value = platform.getStorageSync?.(String(key));
      return value === '' || value == null ? null : String(value);
    },
    setItem: (key, value) => platform.setStorageSync?.(String(key), String(value)),
    removeItem: (key) => platform.removeStorageSync?.(String(key))
  };
  if (platform.createWebAudioContext) {
    runtime.AudioContext = function AudioContext() {
      audioContext = platform.createWebAudioContext();
      return audioContext;
    };
  }

  function syncAudio() {
    const context = audioContext;
    const visible = !runtime.document.hidden;
    if (audioTransition || context?.state !== (visible ? 'suspended' : 'running')) return;
    try {
      audioTransition = Promise.resolve(visible ? context.resume() : context.suspend())
        .catch((error) => console.warn('WeChat Web Audio state change failed', error))
        .finally(() => {
          audioTransition = null;
          if (visible !== !runtime.document.hidden) syncAudio();
        });
    } catch (error) {
      console.warn('WeChat Web Audio state change failed', error);
    }
  }

  runtime.window = runtime.self = runtime;
  Object.defineProperties(runtime, {
    innerWidth: { get: () => viewport.windowWidth || viewport.screenWidth || mainCanvas.width },
    innerHeight: { get: () => viewport.windowHeight || viewport.screenHeight || mainCanvas.height },
    devicePixelRatio: { get: () => viewport.pixelRatio || 1 },
    safeArea: { get: () => safeArea || rectangle({ width: runtime.innerWidth, height: runtime.innerHeight }) }
  });

  const defaultFrame = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null;
  const cancelDefault = typeof cancelAnimationFrame === 'function' ? cancelAnimationFrame : null;
  const requestNative = mainCanvas.requestAnimationFrame?.bind(mainCanvas) || defaultFrame
    || ((callback) => setTimeout(() => callback(runtime.performance.now()), 16));
  const cancelNative = mainCanvas.cancelAnimationFrame?.bind(mainCanvas) || cancelDefault || clearTimeout;
  const frames = new Map();
  function queueFrame(id, record) {
    record.native = requestNative((time) => { frames.delete(id); record.callback(time); });
  }
  runtime.requestAnimationFrame = (callback) => {
    const id = ++serial;
    const record = { callback, native: undefined };
    frames.set(id, record);
    if (!runtime.document.hidden) queueFrame(id, record);
    return id;
  };
  runtime.cancelAnimationFrame = (id) => {
    const record = frames.get(id);
    if (record?.native !== undefined) cancelNative(record.native);
    frames.delete(id);
  };

  runtime.capturePointer = (id, node) => { if (pointers.has(id)) captured.set(id, node); };
  runtime.releasePointer = (id, node) => { if (captured.get(id) === node) captured.delete(id); };
  function pointer(node, type, touch, id) {
    node.dispatchEvent(new GameEvent(type, {
      bubbles: true, cancelable: true, detail: type === 'click' ? 1 : 0,
      pointerType: 'touch', pointerId: id, clientX: touch.x, clientY: touch.y, button: 0
    }));
  }
  function processTouches(type, event) {
    for (const raw of event.changedTouches || event.touches || []) {
      const id = raw.identifier ?? 0;
      const touch = { x: raw.clientX ?? raw.x ?? raw.pageX, y: raw.clientY ?? raw.y ?? raw.pageY };
      if (!Number.isFinite(touch.x) || !Number.isFinite(touch.y)) continue;
      const hit = runtime.document.elementFromPoint(touch.x, touch.y) || runtime.document.body;
      if (type === 'pointerdown') pointers.set(id, { origin: touch, hit, moved: false, last: touch });
      const record = pointers.get(id);
      if (!record) continue;
      record.last = touch;
      if (Math.hypot(touch.x - record.origin.x, touch.y - record.origin.y) > 8) record.moved = true;
      pointer(captured.get(id) || record.hit, type, touch, id);
      if (type === 'pointercancel' || type === 'pointerup') {
        captured.delete(id);
        pointers.delete(id);
        if (type === 'pointerup' && !record.moved && (hit === record.hit || record.hit.contains(hit))) {
          pointer(record.hit, 'click', touch, id); // as in a browser: the click belongs to what was pressed, never to a button that appeared under the finger meanwhile
        }
      }
    }
  }
  platform.onTouchStart?.((event) => processTouches('pointerdown', event));
  platform.onTouchMove?.((event) => processTouches('pointermove', event));
  platform.onTouchEnd?.((event) => {
    processTouches('pointerup', event);
    syncAudio();
  });
  platform.onTouchCancel?.((event) => processTouches('pointercancel', event));

  function clearPointers() {
    for (const [id, record] of pointers) pointer(captured.get(id) || record.hit, 'pointercancel', record.last, id);
    pointers.clear();
    captured.clear();
  }

  platform.onHide?.(() => {
    clearPointers();
    runtime.document.hidden = true;
    runtime.dispatchEvent(new GameEvent('blur'));
    runtime.document.dispatchEvent(new GameEvent('visibilitychange'));
    syncAudio();
    for (const record of frames.values()) {
      if (record.native !== undefined) cancelNative(record.native);
      record.native = undefined;
    }
  });
  platform.onShow?.(() => {
    if (!runtime.document.hidden) return;
    runtime.document.hidden = false;
    runtime.document.dispatchEvent(new GameEvent('visibilitychange'));
    syncAudio();
    refreshViewport();
    for (const [id, record] of frames) if (record.native === undefined) queueFrame(id, record);
  });

  function safeAreaFor(info) {
    if (!info.safeArea) return null;
    const bounds = rectangle(info.safeArea);
    const width = info.windowWidth || info.screenWidth || mainCanvas.width;
    const height = info.windowHeight || info.screenHeight || mainCanvas.height;
    if (width <= height || bounds.width >= bounds.height) return bounds;

    // getWindowInfo may report the safe area in the device's upright portrait coordinates.
    const screenWidth = info.screenWidth || width;
    const screenHeight = info.screenHeight || height;
    const portraitWidth = Math.min(screenWidth, screenHeight);
    const portraitHeight = Math.max(screenWidth, screenHeight);
    if (landscapeSide === 'landscapeReverse') {
      return rectangle({ left: portraitHeight - bounds.bottom, right: portraitHeight - bounds.top, top: bounds.left, bottom: bounds.right });
    }
    return rectangle({ left: bounds.top, right: bounds.bottom, top: portraitWidth - bounds.right, bottom: portraitWidth - bounds.left });
  }

  function refreshViewport(size, direction) {
    if (size) resizeSize = size;
    if (direction === 'landscape' || direction === 'landscapeReverse') landscapeSide = direction;
    if (resizeTimer !== undefined) return;
    // Native rotation and resize can describe the same viewport in either order.
    resizeTimer = setTimeout(() => {
      resizeTimer = undefined;
      const native = readViewport();
      const next = { ...viewport, ...native, ...resizeSize };
      if (resizeSize && native.windowWidth === resizeSize.windowWidth && native.windowHeight === resizeSize.windowHeight) {
        resizeSize = undefined;
      }
      const previous = viewport;
      const previousSafeArea = safeArea;
      viewport = next;
      safeArea = safeAreaFor(viewport);
      const changed = ['windowWidth', 'windowHeight', 'pixelRatio', 'screenWidth', 'screenHeight']
        .some((key) => next[key] !== previous[key]) || ['left', 'top', 'right', 'bottom']
        .some((key) => safeArea?.[key] !== previousSafeArea?.[key]);
      if (!changed) return;
      clearPointers();
      runtime.dispatchEvent(new GameEvent('resize'));
    }, 0);
  }

  platform.onWindowResize?.((event) => refreshViewport(event?.size));
  platform.onDeviceOrientationChange?.((event) => refreshViewport(undefined, event?.value));
  if (typeof platform.setDeviceOrientation === 'function') {
    runtime.setOrientation = (value) => new Promise((resolve, reject) => {
      if (value !== 'portrait' && value !== 'landscape') {
        reject(new TypeError('Expected portrait or landscape'));
        return;
      }
      platform.setDeviceOrientation({
        value,
        success: () => { refreshViewport(); resolve(); },
        fail: (error) => reject(new Error(error?.errMsg || 'Unable to change screen orientation'))
      });
    });
  }
  runtime.getComputedStyle = (node) => node.style;
  return runtime;
}

module.exports = { installRuntime };
