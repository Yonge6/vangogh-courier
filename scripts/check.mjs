import { existsSync, readFileSync, statSync } from 'node:fs';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { runInNewContext } from 'node:vm';

const gameFile = 'game3d.js';
const htmlFile = 'index.html';
const paintingsFile = 'paintings.js';
const fetchFile = 'scripts/fetch_paintings.py';
const languages = ['zh', 'en'];
const problems = new Set();
const report = (message) => { problems.add(message.replace(/[\r\n\u2028\u2029]+/g, ' ')); };
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function read(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch (error) {
    report(`${file} 无法读取，请恢复该文件并确认可读（${error.code}）。`);
  }
}

function evaluate(source, file, key, context = {}) {
  try {
    return runInNewContext(source, context, { filename: file, timeout: 1000 });
  } catch (error) {
    report(`${file} 的 ${key} 无法求值，请修正语法或数据定义（${error.message}）。`);
  }
}

function compareKeys(left, right, leftLabel, rightLabel) {
  for (const key of left) {
    if (!right.has(key)) report(`${rightLabel} 缺少键 ${key}，请按 ${leftLabel} 补齐。`);
  }
  for (const key of right) {
    if (!left.has(key)) report(`${rightLabel} 多出键 ${key}，请与 ${leftLabel} 对齐。`);
  }
}

function checkTranslations(game) {
  const source = game.match(/^const T[ \t]*=[ \t]*(\{[\s\S]*?^\});[ \t]*\r?\n(?=let lang\b)/m)?.[1];
  if (!source) return report(`${gameFile} 找不到 T 对象，请在 let lang 的上一行用 }; 结束 const T 对象。`);
  const translations = evaluate(`(${source})`, gameFile, 'T');
  if (!translations) return;
  for (const lang of languages) {
    const table = translations[lang];
    if (!isObject(table)) {
      report(`${gameFile} 的 T.${lang} 必须是文案对象，请补齐该语言。`);
      continue;
    }
    for (const [key, value] of Object.entries(table)) {
      if (!['string', 'function'].includes(typeof value)) report(`${gameFile} 的 T.${lang}.${key} 必须改为字符串或函数。`);
    }
  }
  const { zh, en } = translations;
  if (isObject(zh) && isObject(en)) {
    compareKeys(new Set(Object.keys(zh)), new Set(Object.keys(en)), `${gameFile} 的 T.zh`, `${gameFile} 的 T.en`);
    for (const key of Object.keys(zh)) {
      if (Object.hasOwn(en, key) && typeof zh[key] !== typeof en[key]) {
        report(`${gameFile} 的 T.zh.${key} 和 T.en.${key} 类型不同，请统一为字符串或函数。`);
      }
    }
  }
  if (isObject(zh)) checkHow(game, zh);
  return translations;
}

function checkHow(game, zh) {
  const count = Object.keys(zh).filter((key) => /^how\d+$/.test(key)).length;
  for (let i = 1; i <= count; i++) {
    if (!Object.hasOwn(zh, `how${i}`)) report(`${gameFile} 的 T.zh 缺少 how${i}，请从 how1 开始连续编号。`);
  }
  const applyLang = game.match(/^function applyLang\s*\(\)\s*\{([\s\S]*?)^\}/m)?.[1];
  const array = applyLang?.match(/(\[[\d, \t]*\])[ \t]*\.[ \t]*map\s*\(/)?.[1];
  if (array === undefined) return console.warn(`${gameFile} 的 applyLang 未找到数字数组的 .map 调用，已跳过 how 数量检查。`);
  const length = evaluate(`${array}.length`, gameFile, 'applyLang 的 how 数组');
  if (length !== undefined && length !== count) report(`${gameFile} 的 applyLang 数组有 ${length} 项，T.zh 有 ${count} 个 how 数字键，请统一数量。`);
}

function checkTranslationKey(translations, key, location, needsString = false) {
  for (const lang of languages) {
    const table = translations?.[lang];
    if (!isObject(table)) continue;
    const label = `${gameFile} 的 T.${lang}.${key}`;
    if (!Object.hasOwn(table, key)) report(`${location} 缺少对应文案，请补齐 ${label}。`);
    else if (needsString && typeof table[key] !== 'string') report(`${location} 需要字符串，请将 ${label} 改为字符串。`);
  }
}

function checkCalls(game, translations) {
  // 跳过注释与普通字符串，并继续识别模板插值中的调用。
  const quoted = String.raw`'(?:\\[\s\S]|[^'\\\r\n])*'|"(?:\\[\s\S]|[^"\\\r\n])*"`;
  const comment = String.raw`//[^\r\n]*|/\*[\s\S]*?\*/`;
  const gap = String.raw`(?:\s|${comment})*`;
  const call = String.raw`(?<![\w$.])t${gap}\(${gap}(${quoted})${gap}(?:,${gap})?\)`;
  const code = new RegExp(String.raw`${call}|${quoted}|${comment}|[{}\x60]`, 'g');
  const template = /\\[\s\S]|`|\$\{/g;
  const stack = [];
  let pattern = code;
  for (let match; (match = pattern.exec(game));) {
    const position = pattern.lastIndex;
    const [token, literal] = match;
    if (literal) {
      const key = evaluate(`(${literal})`, gameFile, 't 调用的字面量');
      if (typeof key === 'string') checkTranslationKey(translations, key, `${gameFile} 的 t(${JSON.stringify(key)})`);
    }
    if (token === '}' || (pattern === template && token === '`')) stack.pop();
    else if (token === '{' || token === '${' || token === '`') stack.push(token);
    pattern = stack.at(-1) === '`' ? template : code;
    pattern.lastIndex = position;
  }
}

function checkPaintings(source) {
  const window = {};
  evaluate(source, paintingsFile, 'window.PAINTINGS', { window });
  if (!Array.isArray(window.PAINTINGS)) return report(`${paintingsFile} 的 window.PAINTINGS 必须定义为数组。`);
  const ids = new Set();
  for (const [index, painting] of window.PAINTINGS.entries()) {
    const entry = `${paintingsFile} 的 PAINTINGS[${index}]`;
    const id = painting?.id;
    if (typeof id !== 'string' || !/^[a-z]+$/.test(id)) report(`${entry}.id 必须是只含小写英文字母的字符串。`);
    else if (ids.has(id)) report(`${entry}.id（${id}）重复，请改成唯一 id 或删除重复条目。`);
    else ids.add(id);
    const label = typeof id === 'string' ? `${entry}（${id}）` : entry;
    for (const field of ['title', 'place', 'museum', 'fact', 'tip']) {
      for (const lang of languages) {
        const value = painting?.[field]?.[lang];
        if (typeof value !== 'string' || !value.trim()) report(`${label} 的 ${field}.${lang} 必须补为非空字符串。`);
      }
    }
    if (typeof painting?.year !== 'string' || !/^\d{4}$/.test(painting.year)) report(`${label} 的 year 必须改为四位数字字符串。`);
    if (!isObject(painting?.pal)) report(`${label} 的 pal 必须补为调色板对象。`);
    if (!Array.isArray(painting?.music) || !painting.music.length || ![...painting.music].every(Number.isFinite)) {
      report(`${label} 的 music 必须改为非空的有限数字数组。`);
    }
  }
  return ids;
}

function checkIdTable(ids, source, block, keys, label) {
  if (source === undefined) return;
  const body = source.match(block)?.[1];
  if (body === undefined) report(`${label} 缺少可识别的定义，请恢复逐行排列的画作键。`);
  else if (ids) compareKeys(ids, new Set(Array.from(body.matchAll(keys), (match) => match[1])), `${paintingsFile} 的 PAINTINGS id`, label);
}

function checkResource(value, key) {
  const isImport = key === 'importmap 的 three';
  const external = /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value);
  if (!isImport && (!value || external)) return;
  try {
    const path = decodeURIComponent(value.split(/[?#]/, 1)[0]).replace(/^\/+/, '');
    const file = relative('.', resolve(path));
    const deployed = `assets${sep}paintings`;
    if (!external && (file === deployed || file.startsWith(`${deployed}${sep}`))) return;
    const inside = file !== '..' && !file.startsWith(`..${sep}`) && !isAbsolute(file);
    const stat = !external && inside ? statSync(file || '.', { throwIfNoEntry: false }) : undefined;
    if (isImport ? stat?.isFile() : file === 'classic' ? stat?.isDirectory() : stat) return;
  } catch { /* 无法读取时使用同一条路径提示。 */ }
  report(`${htmlFile} 的 ${key}（${value}）找不到对应本地资源，请修正路径或补齐资源。`);
}

function checkHtml(html, translations) {
  const tags = /<!--[\s\S]*?-->|<([a-z][\w:-]*)\b((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi;
  const attrs = /([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
  let importMap;
  for (const match of html.matchAll(tags)) {
    const [, tag, attributes] = match;
    if (!tag) continue;
    for (const [, name, double, single, bare] of attributes.matchAll(attrs)) {
      const key = name.toLowerCase();
      const value = double ?? single ?? bare ?? '';
      if (key === 'data-i') checkTranslationKey(translations, value, `${htmlFile} 的 data-i=${JSON.stringify(value)}`, true);
      if (key === 'src' || key === 'href') checkResource(value.trim(), key);
      if (key === 'type' && tag.toLowerCase() === 'script' && value.toLowerCase() === 'importmap') {
        importMap = html.slice(match.index + match[0].length).match(/^([\s\S]*?)<\/script\s*>/i)?.[1] ?? '';
      }
    }
  }
  if (importMap === undefined) return report(`${htmlFile} 缺少 importmap，请添加指向 Three.js 本地文件的 imports.three。`);
  try {
    const three = JSON.parse(importMap)?.imports?.three;
    if (typeof three === 'string' && three.trim()) checkResource(three.trim(), 'importmap 的 three');
    else report(`${htmlFile} 的 importmap 缺少有效的 imports.three，请填入 Three.js 的本地文件路径。`);
  } catch {
    report(`${htmlFile} 的 importmap 无法读取，请修正 JSON 和 imports.three 的本地路径。`);
  }
}

const [game, html, paintings, fetch] = [gameFile, htmlFile, paintingsFile, fetchFile].map(read);
const translations = game === undefined ? undefined : checkTranslations(game);
if (translations) checkCalls(game, translations);
if (html !== undefined) checkHtml(html, translations);
const ids = paintings === undefined ? undefined : checkPaintings(paintings);
checkIdTable(ids, game, /^const STYLE[ \t]*=[ \t]*\{([\s\S]*?)^\};/m, /^[ \t]+([\w$]+)[ \t]*:[ \t]*\{/gm, `${gameFile} 的 STYLE`);
checkIdTable(ids, fetch, /^PAINTINGS[ \t]*=[ \t]*\{([\s\S]*?)^\}/m, /^[ \t]+["']([^"']+)["'][ \t]*:/gm, `${fetchFile} 的 PAINTINGS`);

// 分享文案里的数字必须和玩家看到的一致：分数用结算的同一个分数，秘密数用同一个计数函数。
{
  const g = read(gameFile) ?? '';
  if (!/t\('chalShare'\)\(s, secretsGot\(\)\.length\)/.test(g)) report(`${gameFile} 的分享文案没有用 t('chalShare')(s, secretsGot().length)，请让分享里的分数和秘密数与结算页、右上角计数用同一来源。`);
  if (/shareText\(/.test(g)) report(`${gameFile} 还在调用旧的 shareText，请改用 chalShare。`);
}

// 启动失败必须落到「打不开 3D」的提示，不能停在加载页；部件清单不能因为贴图缺失变成 null。
{
  const g = read(gameFile) ?? '';
  if (!/\nboot\(\)\.catch\(/.test(g)) report(`${gameFile} 的 boot() 没有 .catch，启动出错会卡在加载页，请写成 boot().catch(... fatal(err) ...)。`);
  if (/wood: [^,]*\? \[\] : null/.test(g)) report(`${gameFile} 有部件清单会因贴图缺失变成 null，请始终用空数组并给材质备用贴图。`);
}

// 店铺页面不能拿到游戏同源权限：allow-same-origin 只能在「网址不是本站」时加上。
{
  const g = read(gameFile) ?? '';
  const sb = [...g.matchAll(/setAttribute\('sandbox', ([^)]*)\)/g)].map((m) => m[1]);
  if (!sb.length) report(`${gameFile} 的店铺 iframe 没有设置 sandbox，请加上并且不要给外部页面 allow-same-origin。`);
  for (const v of sb) if (/allow-same-origin/.test(v) && !/u\.origin !== location\.origin \? ' allow-same-origin'/.test(v)) report(`${gameFile} 店铺 iframe 对本站页面也开了 allow-same-origin，请只在 u.origin !== location.origin 时加。`);
}

// 存档必须跨标签页合并：最高分取大、收藏取并集，不能用本页缓存直接覆盖。
{
  const g = read(gameFile) ?? '';
  if (!/const MERGED = new Set\(\[[^\]]*'best'[^\]]*'unlocked'[^\]]*'secrets'[^\]]*'lore'/.test(g) || !/mergeSaved\(JSON\.parse\(cur\), v\)/.test(g)) report(`${gameFile} 的 store.set 没有和已保存的进度合并（best / unlocked / secrets / lore），多个标签页会互相覆盖，请保留 mergeSaved。`);
}


// 不再有 2D 版入口；街上每间店都要有内容：网页、内置画室，或者招租卡。
{
  for (const f of ['index.html', gameFile]) if (/classic\//.test(read(f) ?? '')) report(`${f} 里还有指向 classic/ 的 2D 版入口，请删掉。`);
  const src = read('shops.js') ?? '';
  const shops = [...src.matchAll(/\{ id: '([^']+)'([^\n]*)/g)];
  if (!shops.length) report('shops.js 里没有店铺。');
  for (const [, id, rest] of shops) if (!/url: 'https:\/\/[^']+'|builtin: 'gallery'|rent: true/.test(rest)) report(`shops.js 的店铺 ${id} 是空的：请填 https 网址，或标成 rent: true 显示招租卡。`);
  for (const [, , rest] of shops) { const m = rest.match(/img: '([^']+)'/); if (m && !existsSync(m[1])) report(`shops.js 的店招图标 ${m[1]} 不存在。`); }
  // 店门口只放进店按钮和推荐语，合作邮箱只在店里出现。
  if (/shopPromptAdContact/.test((read('index.html') ?? '') + (read(gameFile) ?? ''))) report('店门口又出现了合作邮箱（shopPromptAdContact）：门口只放进店按钮，联系方式放店里的 #shopAdContact。');
  // 推荐语：每间带网址的店都要有门口一句 hook（中文 20 字内）、进店三条理由 why、按钮 cta，中英都要。
  // 理由要站在玩家这边写（什么时候用得上、得到什么），这一点机器判断不了，写在 shops.js 顶部。
  {
    const box = { window: {} }; evaluate(src, 'shops.js', 'window.SHOPS', box);
    const txt = (x) => typeof x === 'string' && x.trim() !== '';
    for (const d of box.window.SHOPS || []) if (d.room && !existsSync(d.room)) report(`shops.js 的店铺 ${d.id} 的店内图 ${d.room} 不存在。`);
    if ((box.window.SHOPS || []).some((d) => d.rent) && !existsSync('assets/shops/room-rent.jpg')) report('缺少招租店的店内图 assets/shops/room-rent.jpg。');
    for (const d of box.window.SHOPS || []) if (d.url && !d.room) report(`shops.js 的店铺 ${d.id} 没有 room（店内图）：进店后要像一间专卖店，不是一张空卡片。`);
    for (const d of box.window.SHOPS || []) {
      if (!d.url) continue;
      for (const L of ['zh', 'en']) {
        const hook = d.hook?.[L], why = d.why?.[L], cta = d.cta?.[L];
        if (!txt(hook)) report(`shops.js 的店铺 ${d.id} 缺 hook.${L}：门口那句推荐语，要说清玩家为什么值得进来。`);
        else if (L === 'zh' && [...hook].length > 20) report(`shops.js 的店铺 ${d.id} 的 hook.zh 有 ${[...hook].length} 个字，门口一眼读不完，请压到 20 字内。`);
        if (!Array.isArray(why) || why.length !== 3 || ![0, 1, 2].every((i) => txt(why[i]))) report(`shops.js 的店铺 ${d.id} 的 why.${L} 要正好三条有内容的理由。`);
        else if (L === 'zh' && why.some((x) => [...x].length > 22)) report(`shops.js 的店铺 ${d.id} 有一条 why.zh 超过 22 个字，手机上一行放不下，请写短。`);
        if (!txt(cta)) report(`shops.js 的店铺 ${d.id} 缺 cta.${L}：店里那个按钮上写什么。`);
      }
    }
  }
}

// 界面只用一套字体：中文用系统字（苹方/宋体/Noto CJK），拉丁字 Playfair Display / Manrope 由本站 fonts/ 自带（星夜电影方向），旧字体不许回来。
{
  for (const f of ['index.html', 'style.css']) { const src = read(f) ?? ''; for (const old of ['Cormorant', 'family=Inter', '"Inter"']) if (src.includes(old)) report(`${f} 里还在用旧字体 ${old}，请换成 style.css 顶部定义的 --sans / --serif / --display / --label。`); }
  const html = read('index.html') ?? '';
  if (!/<link rel="stylesheet" href="fonts\/fonts\.css/.test(html)) report('index.html 没有加载 fonts/fonts.css，英文标题和数字会退回系统字体。');
  const fc = read('fonts/fonts.css') ?? ''; for (const fam of ['Playfair Display', 'Manrope']) if (!fc.includes(`'${fam}'`)) report(`fonts/fonts.css 没有声明字体 ${fam}。`);
}

// 声音默认开；第一次点屏幕任意处就出音乐；iPhone 静音键下也能听见；微信里一打开就放。
{
  const g = read(gameFile) ?? '';
  if (!/on: store\.get\('sound', true\)/.test(g)) report(`${gameFile} 的声音默认值必须是开（store.get('sound', true)）。`);
  for (const [re, msg] of [[/WeixinJSBridgeReady/, '微信里自动放音乐（WeixinJSBridgeReady）'], [/audioSession\.type = 'playback'/, 'iPhone 静音键下也能出声（audioSession playback）'], [/addEventListener\(ev, firstSound, true\)/, '第一次点屏幕任意处就开声音']])
    if (!re.test(g)) report(`${gameFile} 少了：${msg}。`);
}

// 每个面板顶部都有返回按钮；文森特画室展示全部画作和介绍，不上锁、不变灰。
{
  const html = read('index.html') ?? '', g = read(gameFile) ?? '';
  for (const id of ['how', 'gallery', 'detail', 'shop']) { const m = html.match(new RegExp(`<div id="${id}" class="screen modal hidden">\\s*<div class="card[^"]*">\\s*<button class="card-back"`)); if (!m) report(`index.html 的 #${id} 面板顶部没有返回按钮（card-back）。`); }
  if (!/openDetail\(i, true\)/.test(g) || !/className = 'atelier-grid'/.test(g)) report(`${gameFile} 的文森特画室要直接展示全部画作和介绍（atelier-grid + openDetail(i, true)）。`);
}

// 手机上主菜单按实际露出的屏幕高度排（--app-h），底部选关不能被浏览器工具栏挡住。
{
  if (!/#menu \{[^}]*height: var\(--app-h/.test(read('style.css') ?? '') || !/setProperty\('--app-h'/.test(read(gameFile) ?? '')) report('主菜单高度要用页面量出来的可见高度 --app-h（style.css 的 #menu 和 game3d.js 的 fitScreen），否则手机上底部选关会被工具栏挡住。');
}
// 标题放不下时要自动收紧（fitMenu），微信/安卓的大字体设置也不能把底部选关挤出屏幕。
{
  const css = read('style.css') ?? '', js = read(gameFile) ?? '';
  if (!/text-size-adjust: 100%/.test(css) || !/#menu\.fit3/.test(css) || !/const fitMenu/.test(js) || !/setFontSizeCallback/.test(js)) report('主菜单要保留自动收紧（game3d.js 的 fitMenu + style.css 的 #menu.fit1–fit3）和禁止手机放大字体（text-size-adjust、微信 setFontSizeCallback），否则手机上底部六幅画会被挤成一条。');
}
// iPhone 上所有浏览器（含微信、Chrome）都用苹果的排版引擎：它算选关条宽度时不看 flex-basis，卡片不写死 width 就会缩成一条细缝。
{
  const css = read('style.css') ?? '';
  const decls = (body) => Object.fromEntries(body.split(';').map((d) => d.split(':')).filter((d) => d.length > 1).map(([k, ...v]) => [k.trim(), v.join(':').replace(/\s+/g, ' ').trim()]));
  const lvRules = [...css.matchAll(/(?:^|\n)\s*\.lv\s*\{([^}]*)\}/g)].map((m) => decls(m[1]));
  const strip = decls(/\.levels\s*\{([^}]*)\}/.exec(css)?.[1] ?? '');
  const base = lvRules[0] ?? {};
  if (strip['align-self'] !== 'stretch' || base.width !== 'var(--lvw)' || base['min-width'] !== 'var(--lvw)' || lvRules.some((r) => 'flex-basis' in r || (r.flex && r.flex !== '0 0 var(--lvw)') || ('width' in r && r.width !== 'var(--lvw)')))
    report('选关卡片的尺寸只能改 --lvw（style.css 的 .lv）：基础 .lv 要有 width 和 min-width 都等于 var(--lvw)，.levels 要 align-self: stretch；别再单独写 flex-basis，否则 iPhone 上选关条会缩成一条细缝。');
}
// 和 noon 一样留联系方式：选关条最后一张「敬请期待」卡打开联系面板，结算面板底部也有；面板要有返回按钮。
{
  const js = read(gameFile) ?? '', html = read('index.html') ?? '';
  const links = ['https://wonderelian.com/', 'xhslink.cn', 'v.douyin.com', 'x.com/yongyuan1', 'tiktok.com/@wonderelian'];
  const panel = /<div id="contact"[\s\S]*?class="card-back"[\s\S]*?class="fb-links"/.test(html);
  const over = /<div id="over"[\s\S]*?class="fb-links"[\s\S]*?<\/div>\s*<\/div>/.test(html);
  if (!links.every((l) => js.includes(l)) || !/lv soon/.test(js) || !panel || !over) report('联系方式缺了：game3d.js 的 FEEDBACK 要有 wonderelian.com、小红书、抖音、X、TikTok 五个链接，选关条末尾要有「敬请期待」卡（lv soon），index.html 要有带返回按钮的 #contact 面板，结算面板 #over 底部要有 .fb-links。');
}
// 屏幕中央的大字横幅（找到秘密、连成星座、赢了挑战、全部点亮）靠 show 这个类淡入淡出；给它加 hidden 会让它整局都出不来。
{
  const js = read(gameFile) ?? '';
  if (/hide\(\$\('#banner'\)\)|\$\('#banner'\)\.classList\.add\('hidden'\)/.test(js)) report('别用 hide() 藏 #banner：它没有对应的 show()，藏一次之后所有横幅都不再出现。要收起横幅用 classList.remove(\'show\')。');
  const cw = /function completeWorld\(\) \{[\s\S]*?\n\}/.exec(js)?.[0] ?? '';
  if (!/banner\(`\$\{W\.p\.title\[lang\]\} · \+\$\{bonus\}`/.test(cw)) report('点亮全部小屋的那一刻要用 banner() 打出画名和奖励分（game3d.js 的 completeWorld），这是一幅画的高潮，不能只弹一行小提示。');
}
// 骑车的梵高是一个带骨头的立体模型：模型文件、加载器都要在仓库里；加载失败时必须退回代码拼的骑手，不能让游戏卡住。
{
  const js = read(gameFile) ?? '';
  for (const f of ['assets/models/vincent.glb', 'assets/models/bicycle.glb', 'vendor/GLTFLoader.js', 'vendor/BufferGeometryUtils.js']) if (!existsSync(new URL('../' + f, import.meta.url))) report(`缺少 ${f}：骑车梵高的立体模型和它的加载器要随网站一起发布。`);
  const fn = /async function loadRiderModel\(r\) \{[\s\S]*?\n\}/.exec(js)?.[0] ?? '';
  if (!/try \{/.test(fn) || !/catch \(err\)/.test(fn) || !/import\('\.\/vendor\/GLTFLoader\.js'\)/.test(fn)) report('loadRiderModel 要用 try/catch 包住，并用 import() 按需加载 vendor/GLTFLoader.js：模型或加载器下载失败时保留代码拼的骑手继续玩。');
  const bk = /async function loadBikeModel\(r\) \{[\s\S]*?\n\}/.exec(js)?.[0] ?? '';
  if (!/try \{/.test(bk) || !/catch \(err\)/.test(bk) || !/'frame', 'wheelB', 'wheelF', 'crank'/.test(bk)) report('loadBikeModel 要用 try/catch 包住并检查 frame、wheelB、wheelF、crank 四个部件都在：缺一个就保留代码画的自行车。');
  if (!/if \(r\.bike\) \{ r\.bike\.wB\.rotation\.x = r\.bike\.wF\.rotation\.x = P\.wheel; r\.bike\.crank\.rotation\.x/.test(js)) report('updateRider 里要每帧转动模型自行车的两个轮子和曲柄，否则脚在踩、轮子和踏板却不动。');
  if (!/G\.pedalX/.test(js) || !/r\.bikeGeo \|\| BIKE_CODE/.test(js)) report('riderIK 要按当前自行车（r.bikeGeo 或 BIKE_CODE）的中轴、曲柄长和踏板位置算脚的位置，不能写死数字：换了车脚会踩空。');
  if (!/if \(r\.model\) riderIK\(r\)/.test(js)) report('updateRider 里要每帧调用 riderIK：模型的腿靠它踩在踏板上，漏了腿就僵在半空。');
}
// 衣摆、围巾、帽带是厚布：飘动要慢。基础频率写在 stepRibbons 的 sp 里，超过每秒约半圈（sp 的两项相加大于 4）就成了抖动。
{
  const m = /const f = r\.flow, sp = ([\d.]+) \+ f \* ([\d.]+);/.exec(read(gameFile) ?? '');
  const fn = /function stepRibbons[\s\S]*?\n\}/.exec(read(gameFile) ?? '')?.[0] ?? '';
  if (/time \* sp/.test(fn)) report('stepRibbons 里的波动要用累积相位（r.clothPh += dt * sp），不能写 time * sp：频率随车速变化时，用总时间乘频率会让衣摆突然跳一下。');
  if (!m || Number(m[1]) + Number(m[2]) > 4) report('stepRibbons 的飘动频率 sp（game3d.js）要保持在 "基础 + f × 增量" 且两者之和不超过 4：再快衣摆就不是飘而是抖。');
}
// 雕塑模型的外套自己有下摆：额外的两片衣摆只会像从座位上长出来，所以换上模型后必须藏起来（用户指出过“像从屁股出来的”）。
{
  const fn = /async function loadRiderModel\(r\) \{[\s\S]*?\n\}/.exec(read(gameFile) ?? '')?.[0] ?? '';
  if (!/for \(const R of \[tl, tr\]\) \{ R\.mesh\.visible = false; R\.off = true; \}/.test(fn)) report('loadRiderModel 换上模型后要把两片衣摆（tl、tr）藏起来并停算：模型外套自带下摆，额外的衣摆会像从座位上长出来。');
}
// 每幅画都要有自己的内容：至少 5 张知识卡（中英文齐全、截取原画的范围在 0–1 之间）、自己的秘密地点（每个都有中英文横幅），野外关卡要有广告小摊的样式；
// 咖啡馆那关必须用自己的广场布局，不能再借用第一关的小镇（用户指出过两关一模一样）。
{
  const js = read(gameFile) ?? '', pj = read('paintings.js') ?? '';
  let P = []; try { const win = {}; new Function('window', pj)(win); P = win.PAINTINGS || []; } catch (e) { report('paintings.js 读不出来：' + e.message); }
  for (const p of P) {
    const L = p.lore || [];
    if (L.length < 5) report(`《${p.title?.zh}》只有 ${L.length} 张知识卡，每幅画至少要 5 张（paintings.js 的 lore）。`);
    const ids = new Set();
    for (const l of L) {
      if (ids.has(l.id)) report(`《${p.title?.zh}》的知识卡 id「${l.id}」重复了。`); ids.add(l.id);
      if (!l.title?.zh || !l.title?.en || !l.text?.zh || !l.text?.en) report(`《${p.title?.zh}》的知识卡「${l.id}」缺中文或英文的标题/正文。`);
      if (!Array.isArray(l.crop) || l.crop.length !== 4 || l.crop.some((v) => !(v >= 0 && v <= 1)) || l.crop[0] >= l.crop[2] || l.crop[1] >= l.crop[3]) report(`《${p.title?.zh}》的知识卡「${l.id}」的 crop 要是 [x0, y0, x1, y1]，都在 0–1 之间且左上小于右下。`);
      if (!new RegExp(`\\b${l.at}:\\s*\\[|spots\\.${l.at}\\s*=`).test(js)) report(`《${p.title?.zh}》的知识卡「${l.id}」放在「${l.at}」，但 game3d.js 里没有这个位置（spots 里找不到），这张卡不会出现在画里。`);
    }
  }
  const sm = /const SECRETS = (\{[^\n]*?\});/.exec(js); let SEC = {};
  try { SEC = sm ? new Function(`return ${sm[1]}`)() : {}; } catch (e) { report('SECRETS 读不出来。'); }
  for (const p of P) { const list = SEC[p.id] || []; if (list.length < 2) report(`《${p.title?.zh}》要有至少 2 个秘密地点（game3d.js 的 SECRETS）。`);
    for (const id of list) { const n = (js.match(new RegExp(`secret_${id}: '`, 'g')) || []).length; if (n < 2) report(`秘密「${id}」缺中文或英文横幅（game3d.js 的 secret_${id}）。`); if (!new RegExp(`'${id}'`).test(js.replace(/const SECRETS = [^\n]*/, ''))) report(`秘密「${id}」在 SECRETS 里登记了，但场景里没有放（找不到 '${id}'）。`); } }
  if (!/st\.feature === 'cafe' \? planCafe\(\)/.test(js)) report('第五关（夜间咖啡馆）要用 planCafe() 搭自己的广场，不能再用 planVillage()。');
  for (const id of ['wheat', 'sunflowers', 'rhone', 'almond']) if (!new RegExp(`\\n  ${id}: \\{ roof:`).test(js)) report(`野外关卡「${id}」缺广告小摊的样式（game3d.js 的 STALL_STYLE）。`);
}
// 挑战链接里带着找到的秘密数，上限必须是登记的秘密总数（审查拦截过：写死的 9 让找到 10 个以上的人被少报）。
{
  const js = read(gameFile) ?? '';
  if (!/se: Math\.min\(se, Object\.values\(SECRETS\)\.flat\(\)\.length\)/.test(js)) report('挑战链接的秘密数上限要用 Object.values(SECRETS).flat().length，不能写死数字。');
  if (js.indexOf('const SECRETS = {') > js.indexOf('const CHAL = ')) report('SECRETS 要定义在 CHAL 之前：挑战链接在启动时就要读秘密总数。');
}
// 页面脚本必须能被浏览器解析：一处语法错误会让游戏卡在加载画面。
{
  const { execFileSync } = await import('node:child_process');
  for (const [f, type] of [[gameFile, 'module'], ['loader.js', 'commonjs']]) { try { execFileSync(process.execPath, [`--input-type=${type}`, '--check'], { input: read(f) ?? '', stdio: 'pipe' }); } catch (e) { report(`${f} 有语法错误，浏览器会卡在加载画面：${String(e.stderr || e.message).split('\n').slice(0, 5).join(' ')}`); } }
}
// 田野类关卡（麦田、向日葵、罗纳河、杏花）要有小路、居民和小动物；麦田的乌鸦要在小路附近成群，而不是远在天边。
{
  const js = read(gameFile) ?? '';
  const need = [/function planCountry\(/, /buildCountryLife\(w, G, st, country, farms\)/, /buildAmbient\(w, G, st\)/, /if \(st\.crows && country\) buildCrows\(w, G, country\)/, /stepCrows\(dt, time, rx, ry, rz\)/, /wheat: \{[^}]*crows: true/];
  if (!need.every((r) => r.test(js))) report('田野关卡的生活气息缺了一部分：game3d.js 要保留 planCountry（小路）、buildCountryLife（居民）、buildAmbient（蝴蝶/花瓣/萤火虫）、buildCrows + stepCrows（麦田乌鸦，沿小路成群），且麦田的 crows 为 true。');
}

// 手机上要能滑动面板和选关：整页不能用 touch-action: none（只给游戏画面、摇杆、按钮用）；选关条由 game3d.js 自己处理拖动和点击。
{
  const css = read('style.css') ?? '', g = read(gameFile) ?? '';
  if (!/html, body \{ touch-action: manipulation; \}/.test(css)) report('style.css 的 html, body 要用 touch-action: manipulation，用 none 会让部分手机滑不动面板和选关。');
  if (!/dispatchEvent\(new CustomEvent\('pick'\)\)/.test(g)) report(`${gameFile} 的选关条要保留自己的拖动和点击处理（pick 事件），否则部分手机上点不动、滑不动。`);
}

// 国内打开要快：字体自带（谷歌字体国内大多连不上），服务器要压缩 JS 和模型，发布时要带上字体目录；分享卡片和桌面图标的文件要在。
{
  const html = read(htmlFile) ?? '', deploy = read('deploy/server-deploy.sh') ?? '', wf = read('.github/workflows/pages.yml') ?? '';
  if (/fonts\.googleapis|fonts\.gstatic/.test(html + (read('style.css') ?? ''))) report('index.html / style.css 不要引用谷歌字体：国内大多加载不了。字体放 fonts/ 并在 fonts/fonts.css 里声明。');
  for (const f of ['fonts/fonts.css', 'fonts/OFL.txt', 'assets/icons/share.jpg', 'assets/icons/apple-touch-icon.png']) if (!existsSync(f)) report(`缺少 ${f}。`);
  for (const m of (read('fonts/fonts.css') ?? '').matchAll(/url\(([^)]+)\)/g)) if (!existsSync(`fonts/${m[1]}`)) report(`fonts/fonts.css 引用的 fonts/${m[1]} 不存在。`);
  if (!/cp -r [^\n]*\bfonts\b/.test(wf)) report('.github/workflows/pages.yml 发布时要复制 fonts 目录，否则线上字体 404。');
  const gz = (deploy.match(/gzip_types ([^;]+);/) || [])[1] || '';
  for (const t of ['text/javascript', 'model/gltf-binary']) if (!gz.split(/\s+/).includes(t)) report(`deploy/server-deploy.sh 的 gzip_types 要包含 ${t}（nginx 给 .js 用 text/javascript，不压缩手机要多下 1MB 以上）。`);
  if (!/location \^~ \/vendor\//.test(deploy)) report('deploy/server-deploy.sh 的 /vendor/ 要用 location ^~，否则会被 .js 的规则抢走，three.js 每次都要重新确认。');
  if (!/const show = \(n\) => n\?\.classList\.remove\('hidden'\), hide = \(n\) => n\?\.classList\.add\('hidden'\)/.test(read(gameFile) ?? '')) report(`${gameFile} 的 show / hide 要对不存在的元素直接跳过（n?.classList）：发布切换那一刻旧页面会配上新脚本，新按钮不存在会让游戏卡在加载页。`);
  if (!/og:image" content="https:\/\/[^"]+\/assets\/icons\/share\.jpg"/.test(html)) report('index.html 要有 og:image（完整网址指向 assets/icons/share.jpg），分享到聊天软件才有图。');
}

// 骑行姿势：脚要踩在踏板上（鞋底修正 RIDER_MODEL.sole 用在腿的 IK 里），身体前倾那行不能被注释吞掉，后轮模型不能带着链条转。
{
  const g = read(gameFile) ?? '';
  if (!/sole: \{ L: \[[^\]]+\], R: \[[^\]]+\] \}/.test(g) || !/RIDER_MODEL\.sole\[s\]/.test(g)) report(`${gameFile}：RIDER_MODEL.sole 要保留并在 riderIK 里用上，否则鞋底会离开踏板（左脚踩到曲柄里侧、鞋底沉到踏板下）。`);
  const lean = g.split('\n').find((l) => l.includes('holder.rotation.x = pitch'));
  if (!lean || lean.indexOf('holder.rotation.x = pitch') > (lean.indexOf('//') < 0 ? Infinity : lean.indexOf('//'))) report(`${gameFile}：holder.rotation.x = pitch 要写在注释前面，被 // 吞掉后梵高不会前倾，手够不到车把。`);
  { // the carriage horse trots: its four legs are their own pieces and the street swings them every frame
    try {
      const b = readFileSync('assets/models/carriage.glb'), len = b.readUInt32LE(12), J = JSON.parse(b.toString('utf8', 20, 20 + len));
      for (const k of ['body', 'wheelR', 'wheelF', 'legHL', 'legHR', 'legFL', 'legFR']) if (!J.nodes.some((x) => x.name === k)) report(`assets/models/carriage.glb 缺部件 ${k}：马腿要单独切出来才能走动，用 scripts/rider-model/horselegs.mjs 处理。`);
    } catch (e) { report(`assets/models/carriage.glb 读不出来（${e.message}）。`); }
    if (!g.includes('legBend(N.legHL, sw); legBend(N.legFR, sw); legBend(N.legHR, -sw); legBend(N.legFL, -sw);')) report(`${gameFile}：马车的动画里要每帧用 legBend() 摆动四条马腿（对角两条一起），否则马是滑着走的。`);
    if (/N\.leg[A-Z]{2}\.rotation\.x\s*=/.test(g)) report(`${gameFile}：马腿不能整条硬转（N.legXX.rotation.x = …），肚子下面会裂开一条缝；用 legBend() 从胯部弯过去。`);
  }
  try {
    const b = readFileSync('assets/models/bicycle.glb'), len = b.readUInt32LE(12), J = JSON.parse(b.toString('utf8', 20, 20 + len));
    const m = J.meshes.find((x) => x.name === 'wheelB'), n = m && J.accessors[m.primitives[0].indices].count;
    if (!n || n > 29000) report('assets/models/bicycle.glb 的后轮（wheelB）三角面太多：链条又被算进后轮了，会跟着车轮转像掉链子。用 scripts/rider-model/chainfix.mjs 处理。');
    const c = J.meshes.find((x) => x.name === 'crank'), nc = c && J.accessors[c.primitives[0].indices].count / 3;
    { // nothing of the frame may sit out at the pedals: anything there stays still while the cranks turn
      const bin = b.subarray(28 + len), fi = J.nodes.findIndex((x) => x.name === 'frameMesh'), fn = J.nodes[fi], par = J.nodes.find((x) => (x.children || []).includes(fi)) || {}, bbN = J.nodes.find((x) => x.name === 'crank');
      const pr = J.meshes[fn.mesh].primitives[0], pa = J.accessors[pr.attributes.POSITION], pv = J.bufferViews[pa.bufferView], ia = J.accessors[pr.indices], iv = J.bufferViews[ia.bufferView];
      const S = fn.scale || [1, 1, 1], Tn = fn.translation || [0, 0, 0], Tp = par.translation || [0, 0, 0], BB = bbN.translation, st = pv.byteStride || 8, norm = pa.normalized ? 32767 : 1;
      const at = (i, k) => { const o = (pv.byteOffset || 0) + (pa.byteOffset || 0) + i * st + k * 2; return bin.readInt16LE(o) / norm * S[k] + Tn[k] + Tp[k]; };
      const idx = (k) => ia.componentType === 5125 ? bin.readUInt32LE((iv.byteOffset || 0) + (ia.byteOffset || 0) + k * 4) : bin.readUInt16LE((iv.byteOffset || 0) + (ia.byteOffset || 0) + k * 2);
      let stuck = 0; if (pa.componentType === 5122 && !pv.extensions) for (let k = 0; k < ia.count; k += 3) { if ([0, 1, 2].every((d) => { const i = idx(k + d); return Math.abs(at(i, 0) - BB[0]) > .15 && Math.hypot(at(i, 1) - BB[1], at(i, 2) - BB[2]) < .4; })) stuck++; }
      if (stuck) report(`assets/models/bicycle.glb 的车架（frame）在踏板位置还有 ${stuck} 个三角面：踩踏时它们停在原地。用 scripts/rider-model/crankmerge.mjs 处理。`);
    }
    if (!nc || nc < 2500) report(`assets/models/bicycle.glb 的曲柄（crank）只有 ${nc | 0} 个三角面：牙盘、曲柄和踏板有一半留在车架里不转，骑车时踏板看起来不动。用 scripts/rider-model/crankmerge.mjs 处理。`);
  } catch (e) { report(`读不了 assets/models/bicycle.glb：${e.message}`); }
}

// 关卡规则：每关至少 10 间小屋，每间至少 5 颗星光才能点亮（点亮时只扣这么多，多出来的留在篮子里）。
{
  const g = read(gameFile) ?? '';
  const hs = Number((g.match(/const HOUSE_STARS = (\d+)/) || [])[1]);
  if (!(hs >= 5)) report(`${gameFile}：HOUSE_STARS 要 ≥ 5（每间小屋至少 5 颗星光才能点亮）。`);
  if (!/if \(P\.carry >= HOUSE_STARS\) \{\n\s*const n = HOUSE_STARS; P\.carry -= n;/.test(g)) report(`${gameFile}：点亮小屋要先判断 P.carry >= HOUSE_STARS，且只扣 HOUSE_STARS 颗。`);
  for (const m of g.matchAll(/^  (\w+): \{ night:[^\n]*?houses: (\d+)/gm)) if (Number(m[2]) < 10) report(`${gameFile}：${m[1]} 关的小屋只有 ${m[2]} 间，每关至少 10 间。`);
  for (const m of g.matchAll(/while \(light\.length < (\d+) && light\.length < cand\.length\)/g)) if (Number(m[1]) < 10) report(`${gameFile}：小镇关卡要点亮的小屋只有 ${m[1]} 间，每关至少 10 间。`);
}

// 骑行中不能有离开游戏的链接：玩法弹窗里的隐私政策只在从主菜单打开时出现。
{
  const g = read(gameFile) ?? '', css = read('style.css') ?? '';
  if (!/btnPauseHow'\)\.addEventListener\('click', \(\) => \{[^}]*classList\.add\('in-ride'\)/.test(g) || !/#how\.in-ride \.how-privacy \{ display: none; \}/.test(css)) report('暂停里打开「玩法」时要隐藏隐私政策链接（#how.in-ride），否则点进去再返回会丢掉这一局。');
}

// 店铺招牌跟着界面语言：切换中英文时要重画街上的招牌。
{
  const g = read(gameFile) ?? '';
  if (!/liveSigns\.forEach\(\(sg\) => sg\.repaint\(\)\)/.test(g) || !/const nm = def\.name\[lang\]/.test(g)) report(`${gameFile}：店铺招牌要用 def.name[lang]，并在 applyLang 里 liveSigns.forEach(sg => sg.repaint())，否则切换语言后招牌还是旧语言。`);
}

// 顶部菜单在窄屏上可以折行，但不许把任何入口挤出屏幕。
{
  const css = read('style.css') ?? '';
  if (!/\.topbar \{[^}]*flex-wrap: wrap;/.test(css)) report('style.css 的 .topbar 要 flex-wrap: wrap：英文 iPhone 上 5 个入口放不下时要能折行，不能把「画册」挤出屏幕。');
}

// 下车步行：站姿梵高的模型和骨骼要在，读不到模型时不能卡住（loadWalker 有 try/catch），小地图要跟着人转。
{
  const g = read(gameFile) ?? '';
  if (!existsSync('assets/models/vincent-walk.glb')) report('缺少 assets/models/vincent-walk.glb（下车步行用的站姿梵高）。');
  else { try { const b = readFileSync('assets/models/vincent-walk.glb'), J = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))), names = J.nodes.map((n) => n.name);
    for (const n of ['body', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'armL', 'foreL', 'armR', 'foreR']) if (!names.includes(n)) report(`assets/models/vincent-walk.glb 缺少骨骼 ${n}：用 scripts/rider-model/skinwalk.mjs 重新生成。`); } catch (e) { report(`读不了 assets/models/vincent-walk.glb：${e.message}`); } }
  if (!g.includes('resetWalk(); setTimeout(loadWalker') || !g.includes('liveSigns.clear(); resetWalk();') || !g.includes('if (rider) riderOnBike(true)')) report(`${gameFile}：每一局开始、每进一幅新画都要 resetWalk()（回到车上并显示骑手），否则下车后重开会只剩一辆空车。`);
  if (!/function setWalk\(on\)/.test(g) || !/catch \(err\) \{ console\.warn\('walking model not loaded'/.test(g)) report(`${gameFile}：下车步行要保留 setWalk，且 loadWalker 读不到模型时只告警不报错。`);
  if (!/c\.rotate\(ph\)/.test(g) || !/const ph = Math\.PI \+ P\.yaw|ph = Math\.PI \+ P\.yaw/.test(g)) report(`${gameFile}：小地图要跟着人转向（drawLiveMini 里按 P.yaw 旋转）。`);
}

// 画廊：菜单能走进去，走到画前能穿越到对应关卡，没解锁的画不能进；步行时也能跳。
{
  const g = read(gameFile) ?? '', html = read(htmlFile) ?? '';
  for (const id of ['btnGalleryWalk', 'galPrompt', 'galBack', 'galTitle']) if (!html.includes(`id="${id}"`)) report(`index.html 缺少画廊用的 #${id}。`);
  if (!g.includes('async function enterGallery(') || !g.includes("if (state === 'gallery') { updateGallery3D(dt); return; }") || !g.includes('if (sp.locked) { toast(t(\'galLocked\')')) report(`${gameFile}：画廊要保留 enterGallery / updateGallery3D，未解锁的画只提示、不放行。`);
  if (!g.includes("rej(new Error('walking model: timed out'))") || !g.includes('walkerLoading = null; return null;')) report(`${gameFile}：步行模型的下载要有时限，超时或失败后清掉 walkerLoading，下次点击重新下载，否则慢网下画廊会一直进不去。`);
  if (!g.includes('P.vy = P.walk ? 9.5 : 12')) report(`${gameFile}：步行时按跳跃键也要能跳（actDown 里 P.walk 也起跳）。`);
  if (!g.includes('w.ph += dt * TAU * (w.S > 1e-3 ? sp / w.S : 1 / Tc) * dir')) report(`${gameFile}：走路的步频要按走过的距离算（walkStep 里 sp / w.S），否则脚会在地上打滑。`);
  if (!/if \(t < duty\) \{ const e = t \/ duty; return \{ z: S \* duty \* \(\.5 - e\)/.test(g)) report(`${gameFile}：poseWalker 里着地的脚要以每圈 S 的速度向后移（z: S * duty * (.5 - e)），和身体前进一样快，脚才不会滑。`);
  for (const k of ['updateWalker', 'updateGallery3D']) { const body = g.slice(g.indexOf(`function ${k}(`), g.indexOf(`function ${k}(`) + 3000); if (!body.includes('walkStep(w, sp, dt')) report(`${gameFile}：${k} 要用 walkStep 推进步伐，不要自己算步长，否则脚步和移动速度对不上。`); }
}

// 网页开放全部画作。App 完整版保留购买验证，loadWorld 最后再检查一次。
{
  const g = read(gameFile) ?? '', html = read(htmlFile) ?? '';
  if (!g.includes('!(inApp() && !storeBridge())')) report(`${gameFile}：没有购买通道的旧版 App 要全部开放（paid() 里的 !(inApp() && !storeBridge())），否则网页先上线时旧 App 用户会被锁住又买不了。`);
  if (!/const FREE_N = 2;/.test(g)) report(`${gameFile}：免费的画是前两幅（FREE_N = 2），改动要先和用户确认。`);
  const policy = g.match(/^const WEB_FREE_PLAY = [\s\S]*?(?=^\{ const s0 = window\.swirlstarStoreState)/m)?.[0];
  const PAINTINGS = Array.from({ length: 6 }, (_, i) => ({ id: String(i) }));
  if (!policy) report(`${gameFile}：找不到网页和 App 的关卡开放规则。`);
  else {
    const probe = `${policy}\nPAINTINGS.map((_, i) => [paid(i), canStartPainting(i, [])]);`;
    const web = evaluate(probe, gameFile, '网页关卡开放', { window: {}, NZ: 6, PAINTINGS });
    const app = evaluate(probe, gameFile, 'App 关卡开放', {
      window: { swirlstarNativeApp: true, webkit: { messageHandlers: { swirlstarStore: {} } } },
      NZ: 6, PAINTINGS,
    });
    if (!web?.every(([cost, open]) => !cost && open)) report(`${gameFile}：网页首次游玩时每幅画都要免费且能够直接进入。`);
    if (!app?.every(([cost, open], i) => cost === (i >= 2) && open === (i === 0))) report(`${gameFile}：App 内购及原有的关卡进度规则须保持有效。`);
  }
  const need = [
    [/function loadWorld\(idx\) \{\n\s*if \(paid\(idx\)\)/, 'loadWorld 第一行要拦住付费画（if (paid(idx))），这是最后一道保险'],
    [/!paid\(from\) && canStartPainting\(from\)/, 'startGame 的起点要检查付费和关卡入口'],
    [/if \(paid\(next\)\) \{ \/\/ the next painting belongs to the full version/, '金色画框（enterPortal）进下一幅前要过 paid(next)'],
    [/if \(sp\.paid\) \{ openPay\(/, '画廊里进画（galleryAct）要先看 sp.paid'],
    [/if \(paid\(i\)\) openPay\(\{ from: 'menu'/, '菜单画卡（buildLevels）点付费画要打开解锁卡片'],
    [/if \(!inApp\(\) \|\| !s \|\| typeof s !== 'object'\) return;/, 'swirlstarStoreUpdate 只在 App 里生效，网页上不能被当成已购买'],
    [/typeof s\.full === 'boolean' && \(s\.full \|\| !FULL\.on \|\| st === 'revoked'\)/, 'swirlstarStoreUpdate 里只有 revoked（退款、撤销）能把已买的人重新锁上；迟到的 ready、nothing、failed 等回话不能'],
    [/if \(!b \|\| FULL\.busy\) return; FULL\.busy = action;/, '购买和恢复一次只能进行一个（storeAsk 里 FULL.busy 挡住第二个）'],
  ];
  for (const [re, msg] of need) if (!re.test(g)) report(`${gameFile}：${msg}。`);
  for (const id of ['pay', 'payTitle', 'payArt', 'payText', 'payBuy', 'payApp', 'payNote', 'payRestore', 'paySkip']) if (!html.includes(`id="${id}"`)) report(`index.html 缺少 #${id}（解锁卡片）。`);
  const ways = (g.match(/\bloadWorld\(/g) || []).length; if (ways !== 6) report(`${gameFile}：loadWorld 的调用处变了（现在 ${ways} 处）。新的进画入口要先过 paid()，确认后把这里的数字改掉。`);
}

// 画面饱和度：用户要求调高过（1.04 → 1.2），不能再调回灰淡。
{
  const g = read(gameFile) ?? '', sat = Number((g.match(/uSat: \{ value: ([\d.]+) \}/) || [])[1]);
  if (!(sat >= 1.15)) report(`${gameFile}：后期调色的饱和度 uSat 是 ${sat}，要保持在 1.15 以上（用户要求画面更鲜艳）。`);
}

// 人物模型（NPC）：NPC_MODELS 里登记的每个模型文件要在、骨骼要齐；读不到时退回手搭小人，不能卡住。
{
  const g = read(gameFile) ?? '';
  for (const m of g.matchAll(/(\w+): \{ url: '(assets\/models\/npc-[\w-]+\.glb)[^']*', k: [\d.]+, legs: (true|false)/g)) {
    const [, kind, file, legs] = m;
    if (!existsSync(file)) { report(`缺少 ${file}（NPC_MODELS.${kind}）。`); continue; }
    try { const b = readFileSync(file), J = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))), names = J.nodes.map((n) => n.name);
      for (const n of ['body', 'armL', 'foreL', 'armR', 'foreR'].concat(legs === 'true' ? ['thighL', 'shinL', 'thighR', 'shinR'] : [])) if (!names.includes(n)) report(`${file} 缺少骨骼 ${n}：用 scripts/rider-model/skinnpc.mjs 重新生成。`);
      if (b.length > 900000) report(`${file} 有 ${(b.length / 1024).toFixed(0)}KB，NPC 模型同屏几十个，单个要控制在 900KB 以内（低模约 6000 面、贴图 1024）。`);
    } catch (e) { report(`读不了 ${file}：${e.message}`); }
  }
  { // 画笔材质也用在不受光的水面上：那种材质没有 vViewPosition，写了整片水就画不出来
    const b = g.slice(g.indexOf('function brushed('), g.indexOf('const VISTA = {')); if (/vViewPosition|vNormal\b/.test(b)) report(`${gameFile}：brushed() 里不能用 vViewPosition/vNormal，请用 cameraPosition 和 vWp 算距离`);
  }
  { // 原画晚到：进画后才下载完，也要把真正的天空、画框里的画、背上的画换上
    if (!g.includes("paintImgs[i].p.then((ok) => { if (ok && W === w) skyArrives(w); });") || (g.match(/hangPicture\(/g) || []).length < 3) report(`${gameFile}：原画在进画之后才到时，要用 skyArrives / hangPicture 换上，不能整趟都用备用画面`);
    const bs = g.slice(g.indexOf('function buildSky('), g.indexOf('function disposeGroup(')); if ((bs.match(/scene\.fog/g) || []).length > 2 || !bs.includes('buildSky(w.i, w.fogC)')) report(`${gameFile}：buildSky / skyArrives 里不能直接读 scene.fog（人在画室时它是空的），请用传进来的 air、w.fogC`);
    const wd = {}; try { new Function('window', read('paintings.js') ?? '')(wd); } catch { /* 前面已报 */ } const low = (g.match(/const SKY_LOW = \{([^}]*)\}/) || [])[1] ?? '';
    for (const p of wd.PAINTINGS || []) if (p.sky && !new RegExp(`\\b${p.id}: '#[0-9a-f]{6}'`).test(low)) report(`${gameFile} 的 SKY_LOW 缺少 ${p.id}：请填这幅画天空底边的平均颜色`);
  }
  { // 首次打开：菜单出来之前只许下载菜单要用的东西（贴图四张 + 第一幅画），其他都等菜单出来后再下
    const b = g.slice(g.indexOf('async function boot() {')), before = b.slice(0, b.indexOf("state = 'menu';"));
    for (const call of ['loadNpcModels(', 'loadCarriage(', 'loadWalker(']) if (before.includes(call)) report(`${gameFile}：boot() 里 ${call}) 不能放在菜单出来之前，会拖慢首次打开，请移到 state = 'menu' 之后`);
    if (!g.includes("if (state === 'loading' && i) return BLANK;") || !g.includes('rec.load = () => {')) report(`${gameFile}：第一幅以外的画要等菜单出来再下载（paintSrc 里的 BLANK、rec.load）`);
    // 从真正的加载代码里取地址，和网页里的提前下载标签（忽略注释和属性顺序）逐字比较
    const page = (read('index.html') ?? '').replace(/<!--[\s\S]*?-->/g, ''), code = g.replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, ''), first = ((read('paintings.js') ?? '').match(/\bid:\s*['"]([\w-]+)['"]/) || [])[1], rev = (code.match(new RegExp(`p\\.id === ['"]${first}['"] \\? ['"]([^'"]*)['"]`)) || [])[1] ?? '';
    const tags = [...page.matchAll(/<(?:link|script)\b((?:[^"'<>]|"[^"]*"|'[^']*')*)>/gi)].map((m) => Object.fromEntries([...m[1].matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g)].map((x) => [x[1].toLowerCase(), x[2] ?? x[3] ?? x[4] ?? ''])));
    const sheets = [...code.matchAll(/(?:loadImg\(\s*|\.img\.src\s*=\s*)['"`](assets\/tex\/[^'"`]+)['"`]/g)].map((m) => m[1]), need = sheets.concat(`assets/paintings/${first}.jpg${rev}`).sort(), pre = tags.filter((t) => t.rel === 'preload' && t.as === 'image').map((t) => t.href).sort();
    if (sheets.length < 4 || pre.join() !== need.join()) report(`index.html 提前下载的图片要和 game3d.js 用的地址一字不差，否则会下载两遍或白等：应为 ${need.join('、')}`);
    let three = ''; try { three = JSON.parse((page.match(/<script type="importmap">([\s\S]*?)<\/script>/) || [])[1]).imports.three.replace(/^\.\//, ''); } catch { /* checkHtml 会报 */ }
    const main = tags.find((t) => t.type === 'module' && /^game3d\.js/.test(t.src || ''))?.src, mods = tags.filter((t) => t.rel === 'modulepreload').map((t) => t.href); if (!main || !mods.includes(main) || !mods.includes(three)) report('index.html：modulepreload 的 game3d.js 版本号要和正文里的一致，three.module.min.js 也要提前下载');
    if (!before.includes('if (!closed) build(rec);') || !before.includes('closed = true;')) report(`${gameFile}：菜单出来后才到的贴图不能再用，否则同一局里地图会变、点亮的小屋会对不上（boot 里的 closed）`);
    if (before.indexOf('buildSharedTextures()') < 0 || before.indexOf('buildSharedTextures()') > before.indexOf('await ')) report(`${gameFile}：不依赖图片的准备工作（buildSharedTextures 等）要放在等图片之前，别让手机白等`);
    const kb = sheets.reduce((a, n) => { const f = n.split('?')[0]; if (existsSync(f)) return a + statSync(f).size; report(`${gameFile} 要加载的 ${f} 不存在，请改正路径或补上文件`); return a; }, 0) / 1024;
    if (kb > 1350) report(`首次打开要下载的贴图共 ${Math.round(kb)}KB，超过 1350KB：请用质量 80 左右重新压缩，或去掉没画到屏幕上的图`);
  }
  if (!g.includes("console.warn('townsfolk model not loaded, keeping the hand-built figure:'") || !existsSync('vendor/SkeletonUtils.js')) report(`${gameFile}：NPC 模型读不到时要退回手搭小人（loadNpcModels 里逐个 try/catch），vendor/SkeletonUtils.js 要在。`);
}

// 马车：模型文件和三个部件（车身、前后轮）要在；读不到时街上没有马车，但游戏照常。
{
  const g = read(gameFile) ?? '', f = 'assets/models/carriage.glb';
  if (!existsSync(f)) report(`缺少 ${f}（小镇主街上的马车）。`);
  else { try { const b = readFileSync(f), J = JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))), names = J.nodes.map((n) => n.name); for (const n of ['body', 'wheelR', 'wheelF']) if (!names.includes(n)) report(`${f} 缺少部件 ${n}：用 scripts/rider-model/carprep.mjs 重新生成。`); if (b.length > 2600000) report(`${f} 有 ${(b.length / 1048576).toFixed(1)}MB，控制在 2.5MB 以内。`); } catch (e) { report(`读不了 ${f}：${e.message}`); } }
  if (!/st\.feature === 'wheat' \|\| st\.feature === 'sunflower'\) \{[^\n]*\n[^\n]*\n\s*if \(carKit\) addCarriage\(w, G, V2\)/.test(g)) report(`${gameFile}：麦田和向日葵两关也要有马车（最长的田间小路上）。`);
  if (!g.includes("console.warn('carriage model not loaded: the street stays without it'") || !g.includes('if (!carKit || !V.lanes')) report(`${gameFile}：马车模型读不到时要跳过（loadCarriage 的 try/catch、addCarriage 开头的判断），不能让关卡建不出来。`);
}

// 下车的梵高要和镇上的人一样高（约 3.3，含帽子）：WALK_MODEL.k × 模型高 1.12 ≈ NPC_S × 1.75 × 人物模型高。
{
  const g = read(gameFile) ?? '', k = Number((g.match(/const WALK_MODEL = \{[^}]*k: ([\d.]+)/) || [])[1]), ns = Number((g.match(/const NPC_S = ([\d.]+)/) || [])[1]);
  const vin = k * 1.12, npc = ns * 1.75 * 1.13;
  if (!(vin > npc * .9 && vin < npc * 1.1)) report(`${gameFile}：下车的梵高高 ${vin.toFixed(2)}，镇上的人约 ${npc.toFixed(2)}，要差不多高（相差 10% 以内）：调 WALK_MODEL.k。`);
}

// 步行对话、去处列表、地平线小镇、画室进画廊：入口和关键函数要在。
{
  const g = read(gameFile) ?? '', html = read(htmlFile) ?? '';
  for (const id of ['talkPrompt', 'talk', 'talkName', 'talkText', 'talkGo', 'btnGo', 'goList', 'goItems']) if (!html.includes(`id="${id}"`)) report(`index.html 缺少 #${id}。`);
  for (const [frag, why] of [['function startTalk(n)', '步行时和镇上的人对话'], ['if (!playing || TALK.n) { steer = 0; thr = 0; }', '对话时人要停下'], ['function goList()', '去处列表'], ['if (W.go) { tx = W.go.x; tz = W.go.z; }', '选了去处后指南针改指那里'], ['// ---- a town on the horizon', '地平线上的远方小镇'], ["go.addEventListener('click', () => enterGallery('ride'))", '画室里走进画廊']]) if (!g.includes(frag)) report(`${gameFile}：缺少「${why}」（${frag}）。`);
  for (const pid of ['starry', 'wheat', 'sunflowers', 'rhone', 'cafe', 'almond']) if (!new RegExp(`talkLore: \\(\\) => \\(\\{[\\s\\S]*?${pid}: \\[`).test(g)) report(`${gameFile}：talkLore 缺少 ${pid} 的知识台词。`);
}

// 同一趟骑行里换画（金色画框或画室画廊）再回来，这幅画的进度要还在：小屋、星光、光环、星座。
{
  const g = read(gameFile) ?? '';
  if (!/saveRideWorld\(\); \/\/ the painting left behind[^\n]*\n\s*const cross = \(to\) => \{[^\n]*loadWorld\(worldIdx\); restoreRideWorld\(\);/.test(g)) report(`${gameFile}：穿过金色画框前要 saveRideWorld()，进新画后 restoreRideWorld()。`);
  if (!g.includes('flashEl(); saveRideWorld(); worldIdx = worldIdx - (worldIdx % NZ) + to; worldsCrossed++; loadWorld(worldIdx); restoreRideWorld();')) report(`${gameFile}：经画室画廊换画也要保存和恢复进度。`);
  if (!/rings: W\.rings\.map\(\(r\) => r\.done\), constNext:/.test(g)) report(`${gameFile}：保存的进度要包括飞过的光环和星座，否则回来能重复领奖励。`);
}

// 镜头和提示：镜头不能穿墙、不能被树挡住主角；横屏时提示条在主角上方，不能压在他身上。
{
  const g = read(gameFile) ?? '', css = read('style.css') ?? '';
  const cam = g.slice(g.indexOf('function updateCamera('), g.indexOf('function updateCamera(') + 4000);
  if (!g.includes('function camClear(') || (cam.match(/camClear\(/g) || []).length < 3) report(`${gameFile}：updateCamera 的目标位置、缓动后的位置和开场环绕都要过 camClear()，否则镜头会钻进墙里或被树挡住主角。`);
  if (!/@media \(orientation: landscape\) \{\s*\.coach \{ bottom: auto; top:/.test(css)) report('style.css：横屏时 .coach 提示条要放在主角上方（bottom: auto; top: …），放在下方会压在主角身上。');
}

// 野外的画要有层次：田块拼色、远山、靠近镜头的植物渐隐（否则花会把主角整个挡住）。
{
  const g = read(gameFile) ?? '';
  if (!g.includes('if (parcels) {') || !/const parcels = \(\{ wheat: \[/.test(g)) report(`${gameFile}：野外地面要有田块拼色（parcels），否则从空中看是一整片单色。`);
  if (!g.includes('// the Alpilles')) report(`${gameFile}：野外的画要有远山（the Alpilles 那一段），否则地平线是空的。`);
  if (!g.includes('if (min(vClear, smoothstep(2.2, 4.4, dd)) < ign + 0.02) discard;') || !g.includes('riderUniform.value.set(P.x, P.y, P.z);')) report(`${gameFile}：植物要给主角让路（spriteField 里的 vClear 和 dd 渐隐，riderUniform 每帧更新），否则一株花能把主角整个挡住。`);
}

// 声音：每幅画有自己的曲调（song），有厅堂混响和环境声（风、路面）；静音时环境声也要停。
{
  const g = read(gameFile) ?? '';
  { // 真实乐器：文件要在、不能太大，读不到时要退回合成音色
    if (!existsSync('assets/audio/band.m4a')) report('assets/audio/band.m4a 不见了：用 scripts/audio/band.py 重新生成。'); else if (statSync('assets/audio/band.m4a').size > 1024 * 1024) report('assets/audio/band.m4a 超过 1MB，手机加载会变慢。');
    if (!g.includes("console.warn('recorded instruments not loaded, playing the synthesised ones'") || (g.match(/if \(this\.bank\) \{/g) || []).length < 3) report(`${gameFile}：录音乐器读不到时，keys、pad、sing 都要退回合成音色。`);
  }
  for (const [needle, why] of [['song(p) {', '每幅画自己的曲调（AU.song）'], ['createConvolver()', '厅堂混响'], ["this.wind = loop('bandpass'", '风声和路面声'], ['this.on && playing', '环境声要跟着静音开关和暂停']]) if (!g.includes(needle)) report(`${gameFile}：声音里缺少${why}（找不到 ${needle}）。`);
}

// 今日委托：只存在本机；奖励每天只发一次；进不去的画要换成免费的那幅。
{
  const g = read(gameFile) ?? '', html = read(htmlFile) ?? '';
  for (const [needle, why] of [['housesLit++; dailyHouse();', '点亮小屋时要推进今日委托'], ['return canStartPainting(i) ? i : 0; };', '今日委托指向付费或还没解锁的画时要换成进得去的画'], ['const d = dailyFresh(); if (d.done || !W || W.i !== dailyAt(d))', '今日委托结算前要先读另一个标签页的最新进度，完成后不能重复发奖'], ['dailyOwed(); dailyHello(from);', '上次骑行没记上的委托奖励要在下次开局补上'], ["state = 'over'; dailyBank(); rideId++;", '骑行结束时才把委托奖励记为已发'], ['else AU.hush();', '暂停、进店、结算时风声和路面声要停'], ["if ((performance.now() < Math.max(this.until || 0, toastUntil, bannerUntil)) && id !== 'stuck') return false;", '教学提示一次只出一条，后一条要等'], ['showDaily(); showCollection();', '回到主菜单要刷新今日委托和收藏进度']]) if (!g.includes(needle)) report(`${gameFile}：${why}（找不到 ${needle}）。`);
  for (const id of ['daily', 'dailyK', 'dailyT', 'dailyDays', 'mCol']) if (!html.includes(`id="${id}"`)) report(`${htmlFile}：缺少 #${id}，主菜单的今日委托和收藏进度会显示不出来。`);
}

// 首页：主角要露在空处（宽屏在右半边、竖屏在标题下面），不能被按钮挡住；镜头切到首页时直接切，不穿房子飞过去。
{
  const g = read(gameFile) ?? '', css = read('style.css') ?? '';
  if (!g.includes("if (state === 'menu' && W) { // the title shot")) report(`${gameFile}：首页要用专门的标题镜头（updateCamera 里 state === 'menu' 那一段），否则主角会被按钮挡住。`);
  if (!/@media \(orientation: landscape\) and \(min-width: 900px\) \{\s*#menu \{/.test(css) || !css.includes('#menu .menu-body { align-self: flex-start;')) report('style.css：宽屏首页的文字要靠左（#menu .menu-body align-self: flex-start），把右半边留给主角。');
}

// 开头三十秒：一次只教一件事。画作自己的提示不在第一次骑行出现；小画框的提示等他会骑、会收星光之后再出。
{
  const g = read(gameFile) ?? '';
  if (/setTimeout\(\(\) => \{ if \(state === 'play' && W && W\.i === i\) toast\(p\.tip\[lang\]/.test(g) || !g.includes("store.get('rides', 0) > 1 && !seen.includes(p.id)")) report(`${gameFile}：画作提示（p.tip）不能一开局就弹，第一次骑行不出，每幅画只出一次。`);
  if (!g.includes("if (this.t > 16 || this.seen.has('star')) for (const k of W.lore)")) report(`${gameFile}：小画框的提示要等开局 16 秒后或学会收星光后再出，开头一次只教一件事。`);
}

// 今日委托的行为：两个标签页不能各领一次奖励；骑行没结束就刷新，奖励下次开局补上且只补一次。
{
  const g = read(gameFile) ?? '', block = g.match(/^const dayKey = [\s\S]*?(?=^function dailyHello)/m)?.[0];
  if (!block) report(`${gameFile}：找不到今日委托的结算代码（const dayKey … function dailyHello 之前）。`);
  else {
    const probe = `${block}
      const mk = () => ({ mem: {}, get(k, d) { return k in this.mem ? this.mem[k] : d; }, set(k, v) { this.mem[k] = v; localStorage.setItem('swc3_' + k, JSON.stringify(v)); } });
      const A = mk(), B = mk(); let store = A, out = {};
      const d0 = daily(); W = { i: dailyAt(d0) }; B.mem.daily = JSON.parse(JSON.stringify(d0));
      for (let k = 0; k < d0.n; k++) dailyHouse(); out.first = score;               // 标签页 A 做完
      store = B; score = 0; for (let k = 0; k < d0.n; k++) dailyHouse(); out.second = score; // 标签页 B 拿着旧进度再做一遍
      store = B; score = 0; dailyMine = -1; /* B 是另一个标签页，没有 A 的记号 */ dailyBank(); rideId = 2; dailyOwed(); out.owed = score;   // B 结束自己的骑行不能核销 A 的奖励；刷新后的新一局补上
      const y = JSON.parse(localStorage.getItem('swc3_daily')); y.k -= 1; localStorage.setItem('swc3_daily', JSON.stringify(y)); store = mk(); daily(); rideId = 3; score = 0; dailyOwed(); out.nextDay = score; // 跨日也不丢
      dailyBank(); rideId = 4; score = 0; dailyOwed(); out.again = score; // 结算后不再补
      localStorage.setItem('swc3_dailyRun', JSON.stringify({ n: 5, k: dayKey((() => { const q = new Date(); q.setDate(q.getDate() - 1); return q; })()) })); store = mk(); store.mem.dailyRun = { n: 4, k: 0 }; out.days = dailyDays(); // 旧标签页缓存的连续天数不算数
      out;`;
    const ls = {}; const r = evaluate(probe, gameFile, '今日委托结算', { localStorage: { getItem: (k) => ls[k] ?? null, setItem: (k, v) => { ls[k] = v; } }, NZ: 6, FREE_N: 2, paid: () => false, canStartPainting: () => true, wantFinale() {}, bannerLater() {}, t: () => () => '', AU: { play() {} }, W: null, score: 0, rideId: 1 });
    if (r && !(r.first === 300 && r.second === 0)) report(`${gameFile}：今日委托在两个标签页里被领了两次（第一次 ${r.first}，第二次 ${r.second}）；结算前要读 localStorage 里的最新进度。`);
    if (r && !(r.owed === 300 && r.nextDay === 300 && r.again === 0)) report(`${gameFile}：今日委托的奖励在骑行没结束就刷新后要补上（跨日也要），别的标签页不能替它核销，结算后不再补（补了 ${r.owed}，跨日补了 ${r.nextDay}，结算后又补了 ${r.again}）。`);
    if (r && r.days !== 5) report(`${gameFile}：连续天数要读 localStorage 里的最新记录，不能用本标签页缓存的旧值（读到 ${r.days}，应为 5）。`);
  }
}

// 排行榜：只有上榜后才联网；每间小屋点亮都要记下；词表长度和服务器约定的 24 一致；小屋数量和服务器的 houses.json 一致；隐私政策写明上传什么。
{
  const g = read(gameFile) ?? '', pv = read('privacy.html') ?? '';
  const sends = [...g.matchAll(/fetch\(LB_BASE \+ '(\w+)/g)].map((m) => m[1]);
  if (sends.join() !== 'run,top') report(`${gameFile}：排行榜只许有两处联网（上传成绩 run、读榜 top），现在是 ${sends.join() || '无'}。`);
  if (!/async function lbSend\(r\) \{\n  LB\.token = rawGet\('lbToken', null\);[^\n]*\n  if \(!LB_BASE \|\| !LB\.token\) return null;/.test(g)) report(`${gameFile}：每次上传成绩前都要从 localStorage 重新读 lbToken（别的标签页可能已经停止上传），没上榜不能联网。`);
  if (!g.includes('lbKeep(r, true);') || !g.includes('lbKeep(r, false);') || !g.includes('setTimeout(lbRetry,')) report(`${gameFile}：没收到服务器确认的成绩要存进 lbPending，下次打开时补传，确认后再删。`);
  const dep = read('deploy/server-deploy.sh') ?? '';
  if (!/location \^~ \/api\/lb\/ \{ proxy_pass http:\/\/127\.0\.0\.1:8797;[^}]*access_log off;/.test(dep) || dep.indexOf('install.sh') > dep.indexOf('ln -sfn')) report('deploy/server-deploy.sh：发布脚本会重写 nginx 配置，必须带上 /api/lb/ 转到 127.0.0.1:8797 的规则，不然上线后排行榜是 404；这条规则要关掉访问日志（隐私政策承诺不存 IP），服务要在切换网站之前装好。');
  if (!g.includes('setHouseLit(h, true); lbLit(rx, rz);')) report(`${gameFile}：点亮小屋时要调用 lbLit 记下时间和位置，不然排行榜的成绩无法核对。`);
  if (!g.includes('worldT = 0; streak = 0; lbVisit();')) report(`${gameFile}：进入每幅画时要调用 lbVisit 重新开始计时。`);
  for (const k of ['LB_A', 'LB_B']) { const m = g.match(new RegExp(`const ${k} = \\{ zh: \\[([^\\]]*)\\],\\s*en: \\[([^\\]]*)\\]`)); const n = m ? m.slice(1).map((x) => x.split(',').length) : []; if (n[0] !== 24 || n[1] !== 24) report(`${gameFile}：${k} 词表中英文都要正好 24 个词（服务器只认 0–23），现在是 ${n.join('/') || '找不到'}。`); }
  if (!g.includes("go = make('button', canJoin ? 'btn primary' : 'btn'") || !g.includes("again.classList.toggle('primary', !canJoin)")) report(`${gameFile}：结果页可以上榜时，「上榜」要是唯一的金色主按钮，「再骑一次」退为普通按钮。`);
  if (!g.includes('hide(box); lbOverCard(); // joined') || !g.includes('if (canJoin && !LB.token) lbJoin(false)')) report(`${gameFile}：点了「上榜」后要立刻收起上榜按钮，点击时再查一次 LB.token，不然成绩还在路上时再点会重复提交。`);
  // 点亮整幅画、完成委托都要自动收尾：漏掉任何一处，玩家就看不到成绩和上榜入口。
  for (const [needle, why] of [["t('alive')); wantFinale('paint');", '点亮整幅画（completeWorld）'], ["if (d.got >= d.n) { wantFinale('daily', true);", '完成今日委托（dailyHouse）'], ["wantFinale(r.board === 'paint' ? 'paint' : 'daily');", '跑出一条榜单成绩（lbDone）'], ['gameplay(dt); finaleStep(dt);', '每帧检查是否开始收尾'], ['endFinale(); state = \'over\';', '结束骑行时收起收尾卡']]) if (!g.includes(needle)) report(`${gameFile}：结尾演出缺了一环：${why}。`);
  if (/(?<![.\w])matchMedia\(/.test(g)) report(`${gameFile}：要写 window.matchMedia?.(...)，小游戏里没有全局的 matchMedia，直接调用会中断游戏。`);
  if (!g.includes('const send = lbShown().filter(') || !g.includes('const runs = lbShown();')) report(`${gameFile}：点「上榜」只能上传卡片上列出的成绩，显示和上传都要用 lbShown()。`);
  if (!g.includes(": FIN.paid ? t('finDailyS')(Math.max(1, dailyDays()), true)")) report(`${gameFile}：结尾卡片的「+300 分」只能在真正发奖的那一次显示（FIN.paid），不要用 dailyMine 推断。`);
  if (/\$\('#(fin|finGo|finStay|finEnd)'\)\.addEventListener/.test(g)) report(`${gameFile}：#fin 系列按钮要用 ?.addEventListener，旧页面缓存里没有这张卡，直接绑定会进不了菜单。`);
  if (!g.includes("window.addEventListener('pointerdown', skipFinale)")) report(`${gameFile}：点画面跳过结尾要绑在 window 上，小游戏的触摸不会发给画布。`);
  for (const [needle, why] of [["(!rename || r.tried)", '改名只能重发已经同意上传过的成绩'], ["W.litHere === W.houses.length ? lbTime", '分几次才点亮的画，结尾卡片不能只报最后一次的用时'], ["if (post.mat && state === 'finale') { camera.fov = finaleFov();", '结尾镜头中转屏要重新取景'], ["if (toastKeep && performance.now()", '进画介绍之后只重放需要保留的提示'], ["if (npcSettled) return;", '居民模型全部有结果后才能判断要不要替换']]) if (!g.includes(needle)) report(`${gameFile}：${why}（找不到 ${needle.slice(0, 40)}）。`);
  if (/if \(state === 'over'\) lbOverCard/.test(g)) report(`${gameFile}：刷新上榜状态直接调用 lbOverCard()，它自己会区分结尾卡片和结果页。`);
  if (!(read('minigame/runtime.js') ?? '').includes("pointer(record.hit, 'click'")) report('minigame/runtime.js：点击要算在按下的元素上，否则手指下新出现的按钮会被误触。');
  for (const [needle, why] of [["live = playing && met && n.g.visible", '居民看不见、或刚生成还没站到自己位置时，不能收星光或打招呼'], ["!n.g.visible || !n.g.parent?.visible) continue; const d2", '看不见的居民不能出现「对话」按钮'], ["if (state === 'finale') { updatePaint(dt);", '结尾镜头期间主角要停在原地，不能继续飞'], ["finaleFit();\n}", '结尾镜头要按屏幕比例拉远，装下所有点亮的小屋'], ["FIN.seen === LB.visit) return false;", '同一次进画只弹一次委托完成卡']]) if (!g.includes(needle)) report(`${gameFile}：${why}（找不到 ${needle.slice(0, 40)}）。`);
  if (!(read('minigame/ui.js') ?? '').includes('k = Math.min(1, area.height / need)')) report('minigame/ui.js：结尾卡片在矮屏上要整体缩小，保证按钮不超出屏幕。');
  if (!g.includes("const playing = state === 'play' && G.visible, FX")) report(`${gameFile}：居民还没显示时不能和玩家互动，不然星光会被看不见的人拿走。`);
  if (!(read('minigame/ui.js') ?? '').includes("type === 'fin'")) report('minigame/ui.js：小游戏的界面是画出来的，网页新增的卡片（#fin）也要在 drawModal 里画，否则小游戏会卡在没有按钮的画面。');
  { // 同一条成绩还在路上时，再怎么点都只发一次
    const code = g.match(/^async function lbSend\(r\) \{[\s\S]*?^function lbJoin/m)?.[0].replace(/function lbJoin$/, '');
    const n = code && evaluate(`let sent = 0; const LB_BASE = '/', LB = { token: 'x', name: [0, 0] }, rawGet = () => 'x', store = { set() {} }, lbKeep = () => {}, rankTimeout = () => undefined, fetch = () => { sent++; return new Promise(() => {}); }; ${code} const r = { events: [] }; lbSend(r); lbSend(r); sent;`, gameFile, '成绩上传');
    if (n !== 1) report(`${gameFile}：同一条成绩上传途中再次调用 lbSend 不能重复发送（发了 ${n} 次，应为 1）。`);
  }
  if (/includes\('game3d\.js\?v=\d+'\)/.test(read('minigame/build.mjs') ?? '')) report('minigame/build.mjs：不要写死某个网页版本号，网页一升级小游戏就会退回旧模式；请比较版本号大小（>= 124）。');
  let hj = null; try { hj = JSON.parse(read('server/leaderboard/houses.json') ?? 'null'); } catch {}
  if (hj) { const want = { starry: 12, wheat: 10, sunflowers: 10, rhone: 10, cafe: 12, almond: 10 }; for (const [k, v] of Object.entries(want)) if (hj.paintings?.[k] !== v) report(`server/leaderboard/houses.json：${k} 的小屋数应为 ${v}（游戏里首圈的数量），现在是 ${hj.paintings?.[k]}。`); }
  if (!pv.includes('<h3>排行榜</h3>') || !pv.includes('<h3>Leaderboard</h3>')) report('privacy.html：隐私政策要有中英文的排行榜一节，写明上榜后上传哪些内容。');
}

// 联系邮箱：游戏里的联系卡、隐私政策、客服页用同一个地址，旧地址不许再出现。
{
  const mail = (read(gameFile) ?? '').match(/const SHOP_CONTACT_EMAIL = '([^']+)'/)?.[1];
  if (!mail) report(`${gameFile}：找不到 SHOP_CONTACT_EMAIL。`);
  for (const f of ['privacy.html', 'support.html', gameFile, htmlFile]) { const x = read(f) ?? ''; if (x.includes('hustyy986@')) report(`${f}：还留着旧联系邮箱 hustyy986@gmail.com，要换成 ${mail}。`); for (const m of x.matchAll(/[\w.+-]+@gmail\.com/g)) if (m[0] !== mail) report(`${f}：联系邮箱 ${m[0]} 和游戏里的 ${mail} 不一致。`); }
}

for (const problem of problems) console.error(problem);
if (problems.size) process.exitCode = 1;
else console.log('check ok');
