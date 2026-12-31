/* 星涡信使 · Swirlstar Courier (3D) — an original ride-and-fly game through Van Gogh's paintings. */
import * as THREE from 'three';

const $ = (s) => document.querySelector(s);
const PAINTINGS = window.PAINTINGS;
const NZ = PAINTINGS.length;
const SHOPS = window.SHOPS || [];
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
let rs = 1;
const rnd = () => { rs |= 0; rs = (rs + 0x6D2B79F5) | 0; let x = Math.imul(rs ^ (rs >>> 15), 1 | rs); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();
const pick = (a) => a[(rnd() * a.length) | 0];

// progress lives in memory first; the browser's storage is a copy that every tab merges into (collections are unions, the best
// score is the highest), so two tabs never wind each other's progress back
const mergeSaved = (old, v) => {
  if (old == null) return v;
  if (typeof v === 'number' && typeof old === 'number') return Math.max(old, v);
  if (Array.isArray(v) && Array.isArray(old)) return [...new Set([...old, ...v])];
  if (v && old && typeof v === 'object' && typeof old === 'object' && !Array.isArray(v)) { const o = { ...old }; for (const k in v) o[k] = mergeSaved(old[k], v[k]); return o; }
  return v;
};
const MERGED = new Set(['best', 'unlocked', 'secrets', 'lore']);
const store = {
  mem: {}, warned: false,
  get(k, d) { if (k in this.mem) return this.mem[k]; try { const v = localStorage.getItem('swc3_' + k); if (v != null) { this.mem[k] = JSON.parse(v); return this.mem[k]; } } catch (e) {} return d; },
  set(k, v) {
    try { if (MERGED.has(k)) { const cur = localStorage.getItem('swc3_' + k); if (cur != null) v = mergeSaved(JSON.parse(cur), v); } localStorage.setItem('swc3_' + k, JSON.stringify(v)); }
    catch (e) { if (!this.warned) { this.warned = true; setTimeout(() => { try { toast(t('noSave'), 3200); } catch (e2) {} }, 0); } }
    this.mem[k] = v;
  }
};

// secret places: each painting keeps its own list; what has been found is one list for all of them
const secretsGot = () => store.get('secrets', []);
const SECRETS = { starry: ['nest', 'spire', 'roofcat', 'easel'], wheat: ['crossroads', 'auvers'], sunflowers: ['giant', 'yellowhouse'], rhone: ['boats', 'reflection'], cafe: ['terrace', 'lantern', 'tower'], almond: ['branch', 'cradle'] }; // each painting keeps its own
const secretsHere = (pid) => { const all = SECRETS[pid] || [], got = secretsGot(); return [all.filter((id) => got.includes(id)).length, all.length]; };

// ------------------------------------------------------------------ i18n
const T = {
  zh: {
    privacy: '隐私政策', getApp: '下载 App', appName: '星涡信使梵高之旅', appLine: '离线骑行 · iPhone / iPad', dismissApp: '关闭下载横幅', appHint: '点微信右上角「···」，选择「在浏览器打开」，再点「下载 App」。', goBtn: '去处', goPortal: '金色画框', goKindPortal: '去下一幅画', goHouse: '最近的黑窗小屋', goKindHouse: (n) => `还剩 ${n} 间`, goKindPlace: '名胜', goKindAtelier: '画室 · 画廊入口', goAuto: '跟着箭头走', goSet: (n) => `去${n}`, goHere: (n) => `到了：${n}`, goTo: (n) => `去${n}`, goChurch: '小镇教堂', goCypress: '高高的柏树', goCross: '三岔路口', goFarm: '田间农舍', goYellow: '黄房子', goGiant: '最高的向日葵', goBank: '罗纳河岸', goPromenade: '河边步道', goTerrace: '咖啡馆露台', goTower: '钟楼', goStreet: '长街', goBranch: '盛开的杏枝',
    talkPrompt: (who) => `和这位${who}聊几句`, talkNext: '继续', talkBye: '再见', talkWho: () => ({ man: '先生', woman: '女士', kid: '小朋友' }), talkName: () => ({ man: '镇上的先生', woman: '镇上的女士', kid: '小朋友' }),
    talkHi: () => ({ man: ['晚上好，文森特。又背着画架出来了？', '文森特先生，今晚的风很舒服。', '哟，画家先生！又去写生啦？'], woman: ['文森特先生，晚上好。星星真亮啊。', '您又出来画画了？小心别着凉。', '今晚适合散步，也适合画画。'], kid: ['画家叔叔！你在画什么？', '叔叔，能让我看看你的画吗？', '哇，你的帽子好大！'] }),
    talkLore: () => ({ starry: ['听说这片星空，是你天亮前从窗口望见的？', '那棵柏树像一团黑色的火焰，一直烧到天上去。', '画里的小镇，听说是你凭记忆添上去的？', '天亮前那颗最亮的星，是金星吧？', '你总把夜空画得像在打转儿一样。'],
      wheat: ['麦子快熟了，风一吹就像金色的海浪。', '你五月才来欧韦吧，这儿的麦田可真宽。', '乌鸦一飞起来，麦田上就暗下来了。', '三条土路岔开去，各通各的远方。', '阴沉沉的蓝天压下来，怕是要变天了。'],
      sunflowers: ['你画了好几幅向日葵，是为了布置房间迎接高更吧？', '你租下的那栋黄房子，里头收拾妥当了吗？', '向日葵开得最好的时候，你说要赶在它们谢之前画完。', '连花瓣快掉光的那几朵，你也一块儿画进去了。'],
      rhone: ['河边的煤气灯把倒影拉得好长。', '你真在夜里支起画架，就在罗纳河边上画？', '天上那七颗星，就是北斗吧。', '岸边挽着手散步的那一对，是镇上的小两口吧。'],
      cafe: ['这家咖啡馆在广场上，整夜都开着灯。', '你说过，夜晚的颜色比白天还要丰富。', '黄篷子配蓝夜空，你说这幅夜景一点黑色都不用？', '论坛广场一到晚上最热闹，大伙儿都爱坐这儿歇脚。', '那盏煤气灯把整块篷子照得跟金子一样。'],
      almond: ['听说你弟弟添了个儿子，也随你叫文森特？', '这一枝杏花，是送给小侄子的吧。', '杏树总是最早开花，冬天还没走它就开了。', '听说你弟弟把这幅杏花挂在了钢琴上方？', '仰着头对着蓝天画花枝，看着心里都亮堂。'] }),
    payK: '完整画卷', payTitle: (n) => `还有 ${n} 幅画，等你骑进去`, payText: '一次买断，解锁全部，以后新增的画也包含在内。', payBuy: '解锁全部', payBusy: '正在连接 App Store…', payGetApp: '在 iPhone App 里解锁', payWebSoon: '网页版可以免费骑前两幅。下载 iPhone App，就能解锁全部。', payRestore: '恢复购买', payLater: '先不用', paySkipRide: '回到星月夜，接着骑', payBackFree: (n) => `第 ${n} 夜 · 回到星月夜接着骑`, payDone: '全部画作已解锁，出发吧', payFail: '这次没能完成购买，稍后再试', payPending: '等待确认中，通过后会自动解锁', payNone: '没有找到可以恢复的购买记录', lvFull: '完整版', galPaid: (n) => `完整版 · ${n}`,
    talkTipHouse: (n) => `篮子里的星光够了，去点亮还黑着的小屋吧，还剩 ${n} 间。`, talkTipStar: '每攒够 5 颗星光，就能点亮一间小屋。', talkTipSecret: (n) => `这幅画里还藏着 ${n} 个秘密地方，到处走走看。`, talkTipLore: '附近有小画框，里面写着这幅画的故事。', talkTipDone: '小屋都亮了！穿过金色画框，去下一幅画吧。', galleryWalk: '走进画廊', galTitle: '提奥的画廊', galBack: '离开画廊', galHint: '走到一幅画前，就能走进画里', galLoading: '正在推门…', galFail: '画廊的门没打开，再点一次试试', galEnter: (n) => `走进《${n}》`, galLocked: (n) => `还没解锁 · 先点亮《${n}》`, galLockedShort: '未解锁', walkOff: '下车', walkOn: '上车', act2Walk: '步行中', act2WalkKey: '空格', walkFail: '这会儿下不了车，稍后再试', coachWalk: '下车走走：可以慢慢看画里的细节',
    shopContact: '广告合作', shopContactSubject: '星涡信使广告合作',
    tagline: '骑着自行车，走进梵高的画', start: '进入画中', gallery: '画册', how: '玩法', best: '最高分', galleryCount: '已入画',
    ok: '明白了', back: '返回', paused: '暂停', resume: '继续', menu: '主菜单', finish: '结束骑行',
    overTitle: '今夜的骑行结束了', newBest: '新纪录！', worlds: '穿过的画', painted: '点亮进度', houses: '点亮小屋',
    again: '再骑一次', share: '分享', save: '保存这张画', entering: '— 进入画作 —', loading: '正在调色…', energy: '飞行能量',
    joyHint: '左手拖摇杆：转向 / 加减速', act1: '跳', act2: '长按飞', act2Key: '空格，长按飞',
    galleryNote: '骑进画作解锁故事；点亮全部小屋后，穿金色画框进下一幅。',
    locked: '尚未入画', unlockedNew: '新解锁：',
    how1: '左手推摇杆骑行：上推前进，下拉刹车或倒车；电脑按 WASD 或方向键。',
    how2: '点右下按钮起跳，按住就能飞；飞起后用摇杆上下控制高低。电脑按空格。',
    how3: '捡起金色星光，每攒够 5 颗，骑到黑窗小屋旁点亮一间；全部点亮后，穿过金画框去下一幅画。',
    how4: '找找画里的小画框，读读这幅画背后的故事；还有 4 处秘密等你发现。',
    how5: '钻进天上的星涡，追着流星许个愿，再把高空的星星连成星座。',
    how6: '镇上的人各过各的日子，有人想要一颗星光，送他会有小惊喜；停在店门口还能下车逛逛。',
    how7: '骑完把成绩发给朋友下战书，看看谁的分更高。',
    goal: (n) => `点亮 ${n} 间小屋，打开下一幅画的金色画框`,
    full: '篮子满了！快去点亮小屋', lit: '已点亮！', allLit: '穿过金色画框，去下一幅画 →', alive: '小屋全亮了！',
    ring: '能量回满！', crow: '乌鸦撞掉星光了！', portalIn: '进入下一幅画…', noEnergy: '能量不足，快去收星光',
    copied: '链接已复制',
    cardLine: (p, n, s) => `点亮 ${n} 间小屋 · ${s} 分`, cardBy: '我骑进了这幅画',
    npcGreet: () => ['晚上好，文森特！', '今晚画什么呀？', '星星真亮！', '帽子真好看！', '给我也画一张吧！', '向日葵开了吗？'], npcOops: () => ['哎呀！', '慢点骑！', '小心！'], npcThanks: () => ['谢谢你的星光！', '好暖和！', '太美了！'], npcWish: '能给我一颗星光吗？', npcChat: () => ['♪', '☕', '🌻', '…', '哈哈', '★', '🥖', '🌙', '是吗？', '可不是嘛'],
    chalText: (sc, se) => `朋友骑进梵高的画走了一趟，拿下 ${sc} 分，一共找到 ${se} 个秘密，敢来接招吗？`, chalGo: '接受挑战', chalK: '挑战', chalBeat: '你超过朋友的分数了！', chalWin: (d) => `比朋友多 ${d} 分，赢了！`, chalLose: (d) => `离朋友还差 ${d} 分，再骑一次？`, chalSend: '发起挑战', chalShare: (sc, se) => `我骑车钻进了梵高的画，这一趟拿了 ${sc} 分，一共找到 ${se} 个秘密，来试试能不能超过我？`, giftK: '朋友的礼物', giftT: '朋友送来一篮星光，快骑去点亮小屋吧',
    chalTie: '和朋友打成平手！', noSave: '浏览器不让保存进度，这次的发现只在本局有效', copyLink: '复制这个链接发给朋友：',
    secretFound: '发现秘密', secret_crossroads: '三条路在此交汇，惊起麦浪里一群乌鸦', secret_auvers: '奥维尔教堂到了！这年夏天梵高也画过它', secret_giant: '登上最高的向日葵，整片花田都在脚下', secret_yellowhouse: '找到了黄房子！梵高在这里等高更来', secret_boats: '岸边的小船亮起暖灯，为你照亮河岸', secret_reflection: '贴着河面飞，星光和灯火全碎在脚下水里', secret_terrace: '骑进露台，在咖啡馆的暖黄灯光下歇口气', secret_lantern: '飞近咖啡馆的煤气灯，整片露台都在它的光里', secret_tower: '登上街尾的钟楼，阿尔勒的屋顶连成一片', secret_branch: '顺着杏枝飞上枝头，花瓣像雪一样飘落', secret_cradle: '杏树下的摇篮！这幅画是送给新生儿的礼物', secret_nest: '大柏树梢顶上，竟藏着一窝金蛋！', secret_spire: '爬上教堂尖塔，整座小镇都在脚下发光', secret_roofcat: '屋顶上的小黑猫，正陪你一起看星星呢', secret_easel: '田野画架上，梵高悄悄画下了《向日葵》',
    vortexRide: '坐上星涡起飞！', vortexOut: '飞出星涡', meteorSeen: '快抬头，流星划过啦！飞进星尾许个愿', wishK: '流星许愿', wishes: () => ['愿今晚的每扇窗都亮着', '愿画里的人都做个好梦', '愿星星永远这么近', '愿向日葵明天开得更大', '愿提奥收到我的信'], constK: '星座连成了', const_sunflower: '天上出现了一朵用星星画的向日葵 +120', const_dipper: '连成了北斗七星，就是梵高画在罗纳河上的那把勺子 +120',
    loreKicker: '画里的知识', loreCount: (n, t2) => `已收集 ${n} / ${t2}`, loreGoal: (n) => `找到画里的 ${n} 个小画框`, loreLocked: '还没找到，去画里找找看', loreGo: '继续骑行',
    shopEnter: '下车逛逛', shopBack: '回到街上', shopBackPath: '回到路上', shopOpen: '在新窗口打开', shopEmpty: '这间店铺还空着，等一个好品牌入驻。', shopGallery: '六幅画都挂在这里，点开看每幅画背后的故事。', shopLoading: '正在开门…', shopGet: 'App Store 下载', rentK: '招租中', rentT: '让你的品牌住进画里', rentText: '长街上的门面，骑过这条街的玩家都能看见。', rentTextPath: '画里小路边的一个摊位，骑过这里的玩家都能看见。', rentList: () => ['店招、橱窗和店内页面都能换成你的品牌', '店里可以直接打开你的网页或小程序', '适合新品发布、联名活动和 App 推广'],
    finPaint: '整幅画都亮了', finDaily: '今日委托完成', finRun: (n) => `${n} 间小屋点亮了`, finPaintS: (n, tm, b) => `${n} 间小屋全部点亮${tm ? ` · 用时 ${tm}` : ''} · +${b} 分`, finDailyS: (n, paid) => (paid ? '+300 分 · ' : '') + `连续 ${n} 天`, finNext: (x) => `去下一幅《${x}》`, finOn: '继续骑', finStay: '再逛逛', finEnd: '结束，领画卡', rankJoinBig: '上榜，看看第几名', rankSee: '看排行榜', rankRetry: '重新加载', rankInvalid: '用时或路线未通过校验，本次不计排名', rank: '排行榜', rankDaily: '今日委托', rankWeek: '本周', rankAll: '总榜', rankEmpty: '还没有人上榜，第一个就是你', rankOff: '暂时连不上排行榜，稍后再试', rankLoading: '正在读取…', rankMe: '你',
    rankJoinT: '起个名字上榜', rankJoinNote: '上榜后会自动上传化名、随机标识、日期、画作、用时和画内点灯记录。榜上公开化名和成绩，可随时停止上传。', rankJoinGo: '上榜', rankJoinLater: '先不了', rankShuffle: '换一个', rankRename: '改名', rankLeave: '停止上传', rankLeft: '已停止，以后的成绩不会再上传',
    rankTime: (s) => `用时 ${s}`, rankGot: (r, n) => `第 ${r} 名 · 共 ${n} 人`, rankWeekGot: (r, n) => `本周第 ${r} 名 · 共 ${n} 人`, rankPending: '结束骑行后可以上榜看名次', rankNoRuns: '点亮一整幅画，或完成今日委托，就能上榜',
    rankRuns: '这次的成绩', rankDailyOf: (name, n) => `《${name}》点亮 ${n} 间`, rankWhole: (name) => `《${name}》整幅画`, rankHint: '比谁更快点亮整幅画', rankDailyHint: (name, n) => `今天比谁更快在《${name}》点亮 ${n} 间小屋`, rankFail: '这次成绩没能上传，稍后再试',
    dailyK: '今日委托', dailyAsk: (name, n, got) => `去《${name}》点亮 ${n} 间小屋 · ${got}/${n}`, dailyDoneLine: '今日委托已完成，明天有新的', dailyDays: (n) => `已连续 ${n} 天`, dailyGoal: (n) => `在这幅画里点亮 ${n} 间小屋`, dailyBack: '上次没记上的 300 分，补给你', dailyDone: (n) => n > 1 ? `完成了 · 已连续 ${n} 天 · +300` : '完成了 · +300', colLore: '知识卡', colSecret: '秘密',
    lvK: '六幅画 · 选一幅出发', mapClose: '点任意处收起', mapHouse: '待点亮的小屋', mapLit: '已点亮', mapShop: '店铺', mapYou: '你', mapTip: '点地图放大', hudScore: '得分', hudStar: '星光', hudHouse: '小屋', hudLore: '知识卡', hudSec: '秘密', soundOn: '声音 开', soundOff: '声音 关', lvLore: '知识', lvLocked: '还没解锁', lvHow: '点亮前一幅画的小屋，穿过金色画框就能来到这里', soonCh: '敬请期待', soonMeta: '还在画', soonLine: '新的画还在路上。', fbAsk: '想骑进哪一幅画？有想法或建议，欢迎在下面找我。', fbK: '联系作者',
    goalStar: '循着箭头，收集星光', goalHouse: (n) => `点亮黑窗小屋 · 还剩 ${n} 间`, goalMore: (n) => `再收 ${n} 颗星光，就能点亮一间小屋`, goalPortal: '穿过金色画框，去下一幅画', goalFull: '篮子满了，快去点亮小屋',
    coachMove: '推左边的摇杆，往前骑', coachMoveKey: '按 W 或 ↑ 前进，A / D 转弯', coachStar: '攒够 5 颗星光了，骑到黑窗小屋旁就能点亮', coachFly: '星光也是飞行能量：按住右下按钮飞起来', coachFlyKey: '星光也是飞行能量：按住空格飞起来', coachLore: '附近有一幅小画框，骑过去看看画里的故事', coachShop: '路边的店铺，可以下车进去逛逛', coachStuck: '卡住了？往后拉摇杆倒车，再转弯', coachStuckKey: '卡住了？按 S 或 ↓ 倒车，再转弯',
    streak: '连送', night: (n) => `第 ${n} 夜`, needStar: (n) => `每间小屋要 5 颗星光，还差 ${n} 颗`, firstTip: '顺着箭头收星光，攒够 5 颗去点亮小屋'
  },
  en: {
    privacy: 'Privacy', getApp: 'Get App', appName: 'Swirlstar Courier', appLine: 'Ride offline · iPhone / iPad', dismissApp: 'Dismiss app banner', appHint: 'Tap ··· in WeChat, open in your browser, then tap Get App.', goBtn: 'Places', goPortal: 'The golden frame', goKindPortal: 'on to the next painting', goHouse: 'Nearest dark cottage', goKindHouse: (n) => `${n} left`, goKindPlace: 'landmark', goKindAtelier: 'atelier · way to the gallery', goAuto: 'Follow the arrow', goSet: (n) => `Heading to ${n}`, goHere: (n) => `You are at ${n}`, goTo: (n) => `To ${n}`, goChurch: 'The village church', goCypress: 'The tall cypress', goCross: 'The crossroads', goFarm: 'The farm in the fields', goYellow: 'The Yellow House', goGiant: 'The tallest sunflower', goBank: 'The bank of the Rhône', goPromenade: 'The riverside walk', goTerrace: 'The café terrace', goTower: 'The bell tower', goStreet: 'The long street', goBranch: 'The almond branch in bloom',
    talkPrompt: (who) => `Talk to the ${who}`, talkNext: 'Next', talkBye: 'Goodbye', talkWho: () => ({ man: 'gentleman', woman: 'lady', kid: 'child' }), talkName: () => ({ man: 'A townsman', woman: 'A townswoman', kid: 'A child' }),
    talkHi: () => ({ man: ['Evening, Vincent. Out with the easel again?', 'Monsieur Vincent, a pleasant breeze tonight.', 'Ah, Monsieur Vincent! Off to paint again?'], woman: ['Good evening, Monsieur Vincent. Such bright stars.', 'Painting again? Mind you do not catch cold.', 'A night for walking, and for painting.'], kid: ['Mister painter! What are you painting?', 'Can I see your picture?', 'Wow, what a big hat!'] }),
    talkLore: () => ({ starry: ['They say you saw this sky from your window, before dawn.', 'That cypress is like a dark flame, burning all the way up to the sky.', 'The village in the picture: you added it from memory, didn\'t you?', 'That brightest star before dawn: that is Venus, isn\'t it?', 'You always paint the night as if the air itself were swirling.'],
      wheat: ['The wheat is nearly ripe. In the wind it rolls like a golden sea.', 'You only came to Auvers in May, and look at these fields.', 'When the crows rise, the whole field goes dark.', 'Three dirt paths, each running off somewhere far.', 'That heavy blue sky: a storm is rolling in.'],
      sunflowers: ['You painted the sunflowers again and again, to dress a room for Gauguin?', 'Is the Yellow House all fixed up inside yet?', 'You said you had to finish before the flowers faded.', 'You even painted the ones dropping their petals.'],
      rhone: ['The gas lamps on the bank stretch their reflections across the water.', 'You really set up your easel at night, right here by the Rhône?', 'Those seven stars up there: that is the Plough, isn\'t it?', 'That couple strolling arm in arm by the bank: sweet, aren\'t they?'],
      cafe: ['The café on the square keeps its lights on all night.', 'You said the night is more richly coloured than the day.', 'Yellow awning, blue night: and you say not a touch of black?', 'The Place du Forum is the liveliest spot in town after dark.', 'That gas lamp makes the whole awning glow like gold.'],
      almond: ['They say your brother has a little boy, named Vincent too?', 'This branch of blossom is for your nephew, isn\'t it?', 'The almond is always first to flower, before winter has even gone.', 'They say your brother hung this one above the piano?', 'Branches against open blue sky: it makes you feel bright inside.'] }),
    payK: 'The full collection', payTitle: (n) => `${n} more paintings to ride into`, payText: 'One purchase unlocks them all, plus every painting added later.', payBuy: 'Unlock all', payBusy: 'Connecting to the App Store…', payGetApp: 'Unlock in the iPhone App', payWebSoon: 'The first two paintings are free to ride on the web. Get the iPhone App to unlock them all.', payRestore: 'Restore purchase', payLater: 'Not now', paySkipRide: 'Back to The Starry Night, keep riding', payBackFree: (n) => `Night ${n} · back to The Starry Night`, payDone: 'All paintings unlocked. Off you ride!', payFail: 'Couldn’t finish the purchase. Please try again later.', payPending: 'Waiting for approval. It will unlock automatically.', payNone: 'No previous purchase found to restore', lvFull: 'Full version', galPaid: (n) => `Full version · ${n}`,
    talkTipHouse: (n) => `You have enough starlight. Go and light a dark cottage: ${n} still to go.`, talkTipStar: 'Every 5 starlights you gather will light one cottage.', talkTipSecret: (n) => `${n} secret place${n > 1 ? 's are' : ' is'} still hidden in this painting. Have a look around.`, talkTipLore: 'There are little frames nearby, each with a story about this painting.', talkTipDone: 'Every cottage is lit! Ride through the golden frame to the next painting.', galleryWalk: 'Walk into the gallery', galTitle: "Théo's Gallery", galBack: 'Leave the gallery', galHint: 'Walk up to a painting to step into it', galLoading: 'Opening the door…', galFail: 'The gallery door stuck. Tap again to open', galEnter: (n) => `Step into ${n}`, galLocked: (n) => `Locked · light up ${n} first`, galLockedShort: 'locked', walkOff: 'Walk', walkOn: 'Ride', act2Walk: 'on foot', act2WalkKey: 'SPACE', walkFail: 'Could not get off just now. Try again in a moment', coachWalk: 'Get off and stroll: take in the painting up close',
    shopContact: 'Advertising inquiries', shopContactSubject: 'Swirlstar Courier advertising inquiry',
    tagline: 'Cycle into the paintings of Van Gogh', start: 'Step into the painting', gallery: 'Gallery', how: 'How to play', best: 'Best', galleryCount: 'Paintings',
    ok: 'Got it', back: 'Back', paused: 'Paused', resume: 'Resume', menu: 'Menu', finish: 'End ride',
    overTitle: "Tonight's ride is over", newBest: 'New best!', worlds: 'Paintings crossed', painted: 'Lit so far', houses: 'Windows lit',
    again: 'Ride again', share: 'Share', save: 'Save this picture', entering: '— entering the painting —', loading: 'Mixing colours…', energy: 'Flight energy',
    joyHint: 'Left stick: steer / speed', act1: 'JUMP', act2: 'hold to fly', act2Key: 'SPACE · hold',
    galleryNote: 'Ride into a painting to unlock its story; light all cottages to open the golden frame.',
    locked: 'Not reached yet', unlockedNew: 'Unlocked: ',
    how1: 'Drag the left stick to ride: up to speed up, down to brake and reverse. WASD or arrow keys on desktop.',
    how2: 'Tap the button at the bottom right to jump, hold it to fly; the stick climbs and dives. Space on desktop.',
    how3: 'Gather golden starlight: every 5 lights one dark cottage, so ride up to one once you have them. Light them all, then ride through the golden frame into the next painting.',
    how4: 'Find the little frames hidden in the painting to read the story behind it, and four secret places waiting to be found.',
    how5: 'Fly into the turning star vortices, chase a shooting star to make a wish, and join the high stars into a constellation.',
    how6: 'The townsfolk have lives of their own. Some would love a little starlight: give it and see. Ride up to a shop door to step inside.',
    how7: 'When the ride is over, send your score to a friend as a challenge.',
    goal: (n) => `Light ${n} cottages to open the golden frame to the next painting`,
    full: 'Basket full! Go light a cottage', lit: 'Lit!', allLit: 'Ride through the golden frame to the next painting →', alive: 'Every cottage is lit!',
    ring: 'Energy full!', crow: 'Crows knocked starlight loose!', portalIn: 'Entering next painting…', noEnergy: 'Low energy—gather starlight',
    copied: 'Link copied',
    cardLine: (p, n, s) => `${n} cottage${n === 1 ? '' : 's'} lit · ${s} points`, cardBy: 'I rode into this painting',
    npcGreet: () => ['Bonsoir, Vincent!', 'What will you paint tonight?', 'The stars are bright!', 'Lovely hat!', 'Paint me next!', 'Are the sunflowers out?'], npcOops: () => ['Whoa!', 'Slow down!', 'Careful!'], npcThanks: () => ['Thank you for the starlight!', 'So warm!', 'Beautiful!'], npcWish: 'A little starlight for me?', npcChat: () => ['♪', '☕', '🌻', '…', 'Ha ha', '★', '🥖', '🌙', 'Really?', 'Indeed!'],
    chalText: (sc, se) => `Your friend rode into Van Gogh's paintings, scored ${sc} in one ride and has found ${se} secrets in all. Can you beat that?`, chalGo: 'Take the challenge', chalK: 'Challenge', chalBeat: 'You passed your friend!', chalWin: (d) => `${d} points ahead of your friend. You win!`, chalLose: (d) => `${d} points behind your friend. Ride again?`, chalSend: 'Challenge a friend', chalShare: (sc, se) => `I rode a bicycle into Van Gogh's paintings: ${sc} points in one ride, ${se} secrets found in all. Can you beat me?`, giftK: 'A gift from your friend', giftT: 'A basket of starlight from your friend: go light the cottages',
    chalTie: 'A tie with your friend!', noSave: 'This browser will not save progress; your finds last for this visit only', copyLink: 'Copy this link for your friend:',
    secretFound: 'Secret found', secret_crossroads: 'Where three paths meet, the crows rise from the wheat at once', secret_auvers: 'The church at Auvers: he painted it that summer too', secret_giant: 'On top of the tallest sunflower, the whole field below you', secret_yellowhouse: 'The Yellow House: his home in Arles, where he waited for Gauguin', secret_boats: 'The boats at the bank light their lamps for you', secret_reflection: 'Skimming the river: stars and lamps in the water beneath you', secret_terrace: 'Into the terrace: a moment under the café\'s yellow light', secret_lantern: 'Up by the café\'s gas lantern, the whole terrace in its light', secret_tower: 'Atop the tower at the end of the street, the roofs of Arles all round', secret_branch: 'Along the great almond branch to its tip: petals fall like snow', secret_cradle: 'A cradle under the almond tree: the painting was made for a newborn', secret_nest: 'Golden eggs in a nest atop the great cypress', secret_spire: 'On top of the steeple, the whole town below you', secret_roofcat: 'A black cat on the roof, watching the stars with you', secret_easel: 'An easel in the fields: Vincent has been painting sunflowers',
    vortexRide: 'Riding the star vortex!', vortexOut: 'Out of the vortex', meteorSeen: 'Look up: a shooting star! Fly through its tail to make a wish', wishK: 'A wish on a falling star', wishes: () => ['May every window glow tonight', 'May everyone in the painting sleep well', 'May the stars stay this close', 'May the sunflowers bloom bigger tomorrow', 'May Theo get my letter'], constK: 'Constellation complete', const_sunflower: 'A sunflower drawn in stars appears in the sky +120', const_dipper: 'The Plough, joined: the ladle he painted over the Rhône +120',
    loreKicker: 'Inside the painting', loreCount: (n, t2) => `Collected ${n} / ${t2}`, loreGoal: (n) => `find the ${n} little frames`, loreLocked: 'Not found yet: look inside the painting', loreGo: 'Ride on',
    shopEnter: 'Step inside', shopBack: 'Back to the street', shopBackPath: 'Back to the path', shopOpen: 'Open in a new tab', shopEmpty: 'This shop is still empty, waiting for a good brand to move in.', shopGallery: 'All six paintings hang here. Tap one for the story behind it.', shopLoading: 'Opening the door…', shopGet: 'Get on the App Store', rentK: 'To let', rentT: 'Put your brand inside the painting', rentText: 'A shopfront on the long street, seen by riders passing by.', rentTextPath: 'A stall beside a path in the painting, seen by riders passing by.', rentList: () => ['Your brand on the sign, the window and inside', 'Open your own web page right in the shop', 'Made for launches, collaborations and app promotion'],
    finPaint: 'The whole painting is lit up', finDaily: 'Today’s errand is done', finRun: (n) => `${n} cottages lit`, finPaintS: (n, tm, b) => `All ${n} cottages lit${tm ? ` · ${tm}` : ''} · +${b} pts`, finDailyS: (n, paid) => (paid ? '+300 pts · ' : '') + (n === 1 ? 'day 1' : `${n} days in a row`), finNext: (x) => `On to ${x}`, finOn: 'Keep riding', finStay: 'Stay a while', finEnd: 'Finish, get my card', rankJoinBig: 'See where you rank', rankSee: 'See the leaderboard', rankRetry: 'Try again', rankInvalid: 'Time or route not eligible for ranking', rank: 'Leaderboard', rankDaily: "Today's errand", rankWeek: 'This week', rankAll: 'All time', rankEmpty: 'Nobody here yet. Be the first', rankOff: 'Cannot reach the leaderboard right now. Try again later', rankLoading: 'Loading…', rankMe: 'You',
    rankJoinT: 'Pick a name', rankJoinNote: 'Joining shares your alias, random ID, date, painting, time and in-game cottage events automatically. Your alias and results are public. You can stop sharing anytime.', rankJoinGo: 'Join', rankJoinLater: 'Not now', rankShuffle: 'Another', rankRename: 'Rename', rankLeave: 'Stop sending', rankLeft: 'Your next times will not be sent',
    rankTime: (s) => `Time ${s}`, rankGot: (r, n) => `No. ${r} of ${n}`, rankWeekGot: (r, n) => `No. ${r} of ${n} this week`, rankPending: 'End the ride to join the leaderboard', rankNoRuns: 'Light a whole painting or finish today\'s errand to get on the board',
    rankRuns: 'This ride', rankDailyOf: (name, n) => `${n} cottages in ${name}`, rankWhole: (name) => `All of ${name}`, rankHint: 'Who lights the whole painting fastest', rankDailyHint: (name, n) => `Today: who lights ${n} cottages in ${name} fastest`, rankFail: 'This time could not be sent. Try again later',
    dailyK: "Today's errand", dailyAsk: (name, n, got) => `Light ${n} cottages in ${name} · ${got}/${n}`, dailyDoneLine: "Today's errand is done. A new one tomorrow", dailyDays: (n) => `${n} days in a row`, dailyGoal: (n) => `Light ${n} cottages in this painting`, dailyBack: 'The 300 that was not counted last time is yours', dailyDone: (n) => n > 1 ? `Done · ${n} days in a row · +300` : 'Done · +300', colLore: 'Cards', colSecret: 'Secrets',
    lvK: 'Six paintings · pick where to start', mapClose: 'Tap anywhere to close', mapHouse: 'Dark cottage', mapLit: 'Lit', mapShop: 'Shop', mapYou: 'You', mapTip: 'Tap the map to enlarge', hudScore: 'Score', hudStar: 'Starlight', hudHouse: 'Cottages', hudLore: 'Stories', hudSec: 'Secrets', soundOn: 'Sound on', soundOff: 'Sound off', lvLore: 'Stories', lvLocked: 'Locked', lvHow: "Light the previous painting's cottages, then ride through its golden frame", soonCh: 'Coming soon', soonMeta: 'In the works', soonLine: 'New paintings are on the way.', fbAsk: 'Which painting should come next? Ideas and feedback welcome below.', fbK: 'Contact the maker',
    goalStar: 'Follow the arrow to collect starlight', goalHouse: (n) => `Light the dark cottages · ${n} left`, goalMore: (n) => `${n} more starlight${n > 1 ? 's' : ''} to light a cottage`, goalPortal: 'Ride through the golden frame', goalFull: 'Basket full — light a cottage',
    coachMove: 'Push the left stick to ride', coachMoveKey: 'Press W or ↑ to ride, A and D to turn', coachStar: 'Five starlights in your basket — ride up to a dark cottage to light it', coachFly: 'Starlight is also flight energy: hold the bottom-right button to fly', coachFlyKey: 'Starlight is also flight energy: hold Space to fly', coachLore: 'A little frame nearby — ride over for its story', coachShop: 'Shops along the street: stop at a door to step inside', coachStuck: 'Stuck? Pull the stick back to reverse, then turn', coachStuckKey: 'Stuck? Press S or ↓ to reverse, then turn',
    streak: 'Streak', night: (n) => `Night ${n}`, needStar: (n) => `Each cottage takes 5 starlights: ${n} more to go`, firstTip: 'Follow the arrow for starlight; every 5 light a cottage'
  }
};
let lang = store.get('lang', (navigator.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en');
const t = (k) => T[lang][k] ?? k;

// ------------------------------------------------------------------ renderer
const stage = $('#stage');
const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1100);
const hasKeys = !isMobile && !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches); // a mouse-and-keyboard machine: the touch stick stays out of the picture
if (hasKeys) document.documentElement.classList.add('keys');
function fatal(err) {
  $('#fatal').classList.remove('hidden'); document.querySelector('#loading .spin').style.display = 'none';
  document.querySelector('#loading [data-i="loading"]').style.display = 'none';
  throw err;
}
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: !isMobile || (window.devicePixelRatio || 1) < 2, powerPreference: 'high-performance' }); }
catch (err) { fatal(err); }
let pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.3, 4000);
// ---- picture pipeline. The scene is drawn in high dynamic range (lamps and windows are truly brighter than
// white), then one composite pass adds: light bleeding out of the brightest paint (bloom), shade gathered in
// corners, dark blue contour lines where depth breaks, far edges broken up by the brush, a filmic curve, vignette.
const hdrOK = (() => { try { return renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')); } catch (e) { return false; } })();
const BLOOM_N = isMobile ? 4 : 5;
const msaa = (() => { // how many samples the scene's colour format can really take (some GPUs allow 4x in general but not for half-float)
  if (isMobile) return 0;
  try { const gl = renderer.getContext(); if (!renderer.capabilities.isWebGL2) return 0; const f = hdrOK ? gl.RGBA16F : gl.RGBA8, sm = gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES); const list = sm ? Array.from(sm) : []; return list.includes(4) ? 4 : list.includes(2) ? 2 : 0; } catch (e) { return 0; }
})();
const mkRT = (depth) => { const rt = new THREE.WebGLRenderTarget(4, 4, { type: hdrOK ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: !!depth, samples: depth ? msaa : 0 }); if (depth) { rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType; } return rt; };
const post = { on: true, rt: mkRT(true), down: [], up: [], scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad: null, mat: null, mDown: null, mUp: null };
for (let i = 0; i < BLOOM_N; i++) { post.down.push(mkRT(false)); post.up.push(mkRT(false)); }
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = h > w ? 74 : 58;
  camera.updateProjectionMatrix();
  const pr = renderer.getPixelRatio(), W2 = Math.round(w * pr), H2 = Math.round(h * pr);
  post.rt.setSize(W2, H2);
  for (let i = 0; i < BLOOM_N; i++) { const bw = Math.max(2, W2 >> (i + 1)), bh = Math.max(2, H2 >> (i + 1)); post.down[i].setSize(bw, bh); post.up[i].setSize(bw, bh); }
  if (post.mat) post.mat.uniforms.uRes.value.set(W2, H2);
  if (post.mat && state === 'finale') { camera.fov = finaleFov(); camera.updateProjectionMatrix(); finaleFit(); } // a phone turned during the closing shot: frame the whole picture again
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
// Thick paint for anything seen from close up: loaded strokes with bristle marks, a lit edge and a shaded one. Red holds the light and dark, green which paint each stroke was dipped in.
function paintTile(size, n, seed) {
  rs = seed; const cv = mkCanvas(size, size), c = cv.getContext('2d'); c.lineCap = 'round'; c.fillStyle = 'rgb(120,128,0)'; c.fillRect(0, 0, size, size);
  for (let i = 0; i < n; i++) {
    const x = rnd() * size, y = rnd() * size, a = rr(-.36, .36), l = rr(40, 104), w = rr(10, 21), id = (rnd() * 255) | 0, lum = rr(112, 150), B = 6, jit = []; for (let b = 0; b < B; b++) jit.push(rr(-20, 20) + (b === 0 ? 44 : b === B - 1 ? -52 : 0), rr(-7, 7));
    const nx = -Math.sin(a), ny = Math.cos(a);
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) { const X = x + ox, Y = y + oy; if (X < -70 || Y < -70 || X > size + 70 || Y > size + 70) continue;
      for (let b = 0; b < B; b++) { const o = (b / (B - 1) - .5) * w; brush(c, X + nx * o + Math.cos(a) * jit[b * 2 + 1], Y + ny * o + Math.sin(a) * jit[b * 2 + 1], a, l, w / B * 1.5, `rgb(${clamp(lum + jit[b * 2], 0, 255) | 0},${id},0)`); } }
  }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.NoColorSpace; tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 8; return tx;
}
// Lays that paint over a surface in world size, two directions of stroke interleaved. tones: three tints the strokes are dipped in; size: metres one tile covers; soft: how far the surface's own picture is blurred beneath it near the lens.
function brushed(mat, tones, size = 7, power = 1, soft = 0) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : ''; const T3 = tones.map((q) => new THREE.Vector3(...q));
  mat.onBeforeCompile = (sh, r) => { prev?.(sh, r); sh.uniforms.tPaint = { value: TX.paint }; sh.uniforms.uTone = { value: T3 };
    sh.fragmentShader = 'uniform sampler2D tPaint; uniform vec3 uTone[3];\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      { vec2 wp = vWp.xz; float dist = distance(cameraPosition, vWp), near = 1.0 - smoothstep(18.0, 95.0, dist);
        ${soft ? `vec4 far = texture2D(map, vMapUv), blur = texture2D(map, vMapUv, ${soft.toFixed(1)}); diffuseColor *= mix(far, blur, near * 0.9);` : 'diffuseColor *= texture2D(map, vMapUv);'}
        vec2 q = wp / ${size.toFixed(2)};
        vec2 a = texture2D(tPaint, vec2(q.x * 0.94 + q.y * 0.34, -q.x * 0.34 + q.y * 0.94)).rg, b = texture2D(tPaint, vec2(q.x * 0.42 - q.y * 0.91, q.x * 0.91 + q.y * 0.42) * 1.17 + 0.37).rg;
        vec2 wide = texture2D(tPaint, vec2(wp.x * 0.8 + wp.y * 0.6, -wp.x * 0.6 + wp.y * 0.8) / 41.0).rg;
        float m = smoothstep(-0.1, 0.1, wide.g - 0.5 + (a.r - b.r) * 0.7); vec2 s = mix(b, a, m);
        vec3 tone = s.g < 0.5 ? mix(uTone[0], uTone[1], smoothstep(0.28, 0.38, s.g)) : mix(uTone[1], uTone[2], smoothstep(0.62, 0.72, s.g));
        float P = ${power.toFixed(2)};
        diffuseColor.rgb *= mix(vec3(1.0), tone, (0.35 + 0.5 * near) * P) * mix(1.0, 0.06 + s.r * 1.92, P) * (0.82 + wide.r * 0.36); }`); };
  mat.customProgramCacheKey = () => `brush${size}|${power}|${soft}|${prevKey}`; return mat;
}
// The land beyond the land: ranges, fields, groves and far farms, painted stroke by stroke once for each picture and hung all round behind the horizon.
// People, bicycle and horse are made of the same paint: strokes that stay on the cloth as it moves (laid in the figure's own space), warm where the light falls and cool where it does not.
function brushedFigure(mat, unit, power = 1) { // unit: how many metres one step of the model's own coordinates is
  mat.onBeforeCompile = (sh) => { sh.uniforms.tPaint = { value: TX.paint };
    sh.vertexShader = 'varying vec3 vOwn; varying vec3 vOwnN; varying float vUp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vOwn = position; vOwnN = normal;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n vUp = inverseTransformDirection(transformedNormal, viewMatrix).y;');
    sh.fragmentShader = 'uniform sampler2D tPaint; varying vec3 vOwn; varying vec3 vOwnN; varying float vUp;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 q = vOwn * ${(unit / 1.15).toFixed(4)}, w = pow(abs(normalize(vOwnN)), vec3(4.0)); w /= w.x + w.y + w.z;
        vec2 s = texture2D(tPaint, q.yz).rg * w.x + texture2D(tPaint, q.zx).rg * w.y + texture2D(tPaint, q.yx).rg * w.z;
        diffuseColor.rgb *= mix(1.0, 0.42 + s.r * 1.2, ${power.toFixed(2)}) * mix(vec3(0.97, 0.98, 1.05), vec3(1.05, 1.01, 0.94), s.g);
        diffuseColor.rgb *= mix(vec3(0.66, 0.72, 1.0), vec3(1.1, 1.05, 0.96), smoothstep(-0.75, 0.6, vUp)); }`); };
  mat.customProgramCacheKey = () => `figure${unit}|${power}`; if (mat.map) mat.map.anisotropy = 8; return mat;
}
const softShade = () => TX.shade || (TX.shade = (() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, 'rgba(8,8,34,1)'); g.addColorStop(.45, 'rgba(8,8,34,.62)'); g.addColorStop(1, 'rgba(8,8,34,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); })()); // the soft dark under anyone standing on the ground
const VISTA = {
  wheat: { range: ['#3c5cae', '#5674bd', '#7f97cc'], field: ['#b8952c', '#d3b040', '#8f9a3e', '#a87a28', '#6f8a3a'], tree: ['#2f5a3c', '#3f6e40', '#24473a'], line: '#1c2c66', roof: '#b2542e', wall: '#e8dcc0' },
  sunflowers: { range: ['#4d79b4', '#6f98c4', '#93b6cc'], field: ['#8fa63a', '#c8b83c', '#6f9440', '#d8c24a', '#a8883a'], tree: ['#2f6a3e', '#47803e', '#265240'], line: '#23477a', roof: '#c0603a', wall: '#f0e2b8' },
  almond: { range: ['#4f8fae', '#6fa9ba', '#97c4c6'], field: ['#7fb68a', '#a9cc8e', '#5f9f86', '#c4d696', '#8fb4a8'], tree: ['#3a7a66', '#4f8f70', '#2f6660'], line: '#28607a', roof: '#c47a5a', wall: '#f2ead2' },
  rhone: { range: ['#17286a', '#20357c', '#2c4690'], field: ['#1c3468', '#27457a', '#2f5478', '#3a4a6a', '#1f3a5e'], tree: ['#10244c', '#173256', '#0e1e42'], line: '#0a1438', roof: '#33305e', wall: '#3a4a86' },
  starry: { range: ['#1f3f92', '#2f57aa', '#4470bd'], field: ['#1f4468', '#2a5a70', '#366a74', '#234a78', '#3f7a78'], tree: ['#123250', '#1b4456', '#0f2644'], line: '#0c1a4a', roof: '#33406e', wall: '#4a62a0' },
  cafe: { range: ['#1f3486', '#2c4698', '#3d5aa8'], field: ['#26407e', '#31508a', '#3b5c86', '#2a3a72', '#46608c'], tree: ['#14264e', '#1c335a', '#101e44'], line: '#0c1640', roof: '#3a3868', wall: '#4a5a98' }
};
// Disposing a WebGL texture doesn't release its canvas backing store. Only
// register canvases made for this world, never shared atlas images or clones.
function worldTexture(texture) {
  texture.addEventListener('dispose', releaseCanvas);
  return texture;
}
function releaseCanvas(event) {
  const texture = event.target;
  texture.removeEventListener('dispose', releaseCanvas);
  texture.image.width = texture.image.height = 1;
}

function vistaTexture(id, fog, seed, night) {
  const V = VISTA[id], keep = rs; rs = seed; const Wd = isMobile ? 3072 : 4096, Ht = isMobile ? 300 : 400, cv = mkCanvas(Wd, Ht), c = cv.getContext('2d'), k = Ht / 400; c.lineCap = 'round';
  const haze = '#' + fog.getHexString(), mix2 = (hex, f) => { const a = hexRgb(hex), b = hexRgb(haze); return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * f).toString(16).padStart(2, '0')).join(''); };
  const wave = (sd, f, x) => { const a = x / Wd * TAU; return vnoise(Math.cos(a) * f + sd, Math.sin(a) * f + sd * 1.7) * .62 + vnoise(Math.cos(a) * f * 3.1 + sd * 2, Math.sin(a) * f * 3.1) * .28 + vnoise(Math.cos(a) * f * 9 + sd, Math.sin(a) * f * 9 + 4) * .1; };
  const wrap = (x, r, f) => { f(x); if (x < r) f(x + Wd); if (x > Wd - r) f(x - Wd); };
  const layers = [[150, 150, 2.6, V.range, .42, 0], [205, 105, 3.6, V.range, .2, 0], [262, 60, 4.6, V.field, .26, 1], [308, 42, 6.2, V.field, .1, 1]]; // base line, height of the crests, how busy, paints, haze, is it farmland
  layers.forEach(([base, amp, f, cols, hz, farm], li) => {
    const top = (x) => (base - (wave(seed % 97 + li * 11.3, f, x) - .32) * amp * 1.35) * k, tint = cols.map((q) => mix2(q, hz)); c.fillStyle = tint[0]; c.beginPath(); c.moveTo(0, Ht); for (let x = 0; x <= Wd; x += 8) c.lineTo(x, top(x)); c.lineTo(Wd, Ht); c.fill();
    const n = (isMobile ? 1700 : 3200) * (farm ? 1 : 1.25);
    for (let i = 0; i < n; i++) { const x = rnd() * Wd, y0 = top(x), dp = Math.pow(rnd(), 1.4), y = y0 + 4 * k + dp * (farm ? 78 : 120) * k, sl = Math.atan2(top(x + 14) - top(x - 14), 28);
      const cell = farm ? Math.floor((x + (y - y0) * 1.6) / (86 * k) + wave(li + 3, 5, x) * 5) : -1, col = farm ? tint[Math.abs((cell * 7 + li * 3) % tint.length)] : tint[Math.min(2, (rnd() * 3) | 0)], a = farm ? sl * .6 + ((cell * 13) % 5 - 2) * .13 : sl * (1 - dp * .5) + (x % 260 < 130 ? .5 : -.5) * (.35 + dp * .5) + rr(-.14, .14);
      wrap(x, 40, (X) => brush(c, X, y, a, rr(16, 40) * k, rr(3.2, 7) * k, jitter(col, 34))); }
    for (let x = 0; x < Wd; x += rr(16, 30)) if (rnd() < .82) { const X = x; c.globalAlpha = .75; brush(c, X, top(X) + 1.5, Math.atan2(top(X + 12) - top(X - 12), 24), rr(18, 34), rr(2, 3.6) * k, jitter(mix2(V.line, hz * .9), 16)); c.globalAlpha = 1; } // the dark contour he draws round every hill
    if (farm) for (let i = 0; i < (isMobile ? 46 : 70); i++) { const x = rnd() * Wd, y = top(x) + rr(6, 64) * k, z = (.5 + li * .22) * k;
      if (rnd() < .13) { const w0 = rr(13, 20) * z, h0 = rr(7, 10) * z; c.fillStyle = mix2(V.wall, Math.min(.8, hz + .3)); c.fillRect(x, y - h0, w0, h0); c.fillStyle = mix2(V.roof, hz * .8); c.beginPath(); c.moveTo(x - 3 * z, y - h0); c.lineTo(x + w0 * .5, y - h0 - 9 * z); c.lineTo(x + w0 + 3 * z, y - h0); c.fill(); if (night) { c.fillStyle = '#ffd36a'; c.fillRect(x + w0 * .4, y - h0 * .7, 3.4 * z, 4 * z); } c.strokeStyle = mix2(V.line, hz); c.lineWidth = 1.3; c.strokeRect(x, y - h0, w0, h0); }
      else if (rnd() < .3) { for (let q = 0; q < 9; q++) brush(c, x + rr(-3, 3) * z, y - q * 5.4 * z, -Math.PI / 2 + rr(-.2, .2), 14 * z, (8 - q * .7) * z, jitter(mix2(pick(V.tree), hz), 20)); }
      else for (let g = 0, gx = x; g < 5; g++, gx += rr(12, 20) * z) for (let q = 0; q < 8; q++) brush(c, gx + rr(-7, 7) * z, y - rr(1, 15) * z, rr(0, 3.1), 8 * z, 5 * z, jitter(mix2(pick(V.tree), hz), 30)); }
  });
  { const g = c.createLinearGradient(0, 330 * k, 0, Ht); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, haze); c.fillStyle = g; c.fillRect(0, 330 * k, Wd, Ht); }
  rs = keep; const tx = worldTexture(new THREE.CanvasTexture(cv)); tx.colorSpace = THREE.SRGBColorSpace; tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(2, 1); tx.anisotropy = 8; return tx;
}
const GROUND_TONES = { // what the brush was dipped in, over each ground's own colour: a light, a middle and a complementary shadow
  wheat: [[1.28, 1.12, .62], [1.02, .92, .72], [.72, .8, .62]], sunflowers: [[1.36, 1.2, .56], [.96, 1.02, .74], [.66, .86, .86]], almond: [[1.2, 1.14, .82], [.92, 1.02, .94], [.68, .9, 1.06]],
  rhone: [[1.5, 1.22, .72], [.86, 1.0, 1.06], [.62, .84, 1.18]], starry: [[1.12, 1.12, .84], [.96, 1.0, 1.0], [.78, .92, 1.14]], cafe: [[1.24, 1.08, .78], [.96, 1.0, 1.02], [.76, .88, 1.16]]
};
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
  const vs = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const mk = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, vertexShader: vs, fragmentShader, depthTest: false, depthWrite: false });
  // bloom: shrink the picture again and again keeping only what is brighter than white, then add the levels back up
  post.mDown = mk({ tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThr: { value: 0 } }, `
    uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThr; varying vec2 vUv;
    void main(){
      vec3 c = (texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb) * 0.25;
      if (uThr > 0.0) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(uThr, uThr * 2.2, m); c = min(c, vec3(12.0)); }
      gl_FragColor = vec4(c, 1.0);
    }`);
  post.mUp = mk({ tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } }, `
    uniform sampler2D tSrc; uniform sampler2D tAdd; uniform vec2 uTexel; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tSrc, vUv).rgb * 0.25;
      c += (texture2D(tSrc, vUv + uTexel * vec2(1.5, 0.0)).rgb + texture2D(tSrc, vUv - uTexel * vec2(1.5, 0.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.0, 1.5)).rgb + texture2D(tSrc, vUv - uTexel * vec2(0.0, 1.5)).rgb) * 0.1875;
      gl_FragColor = vec4(c * 0.72 + texture2D(tAdd, vUv).rgb, 1.0);
    }`);
  post.mat = mk({ tScene: { value: post.rt.texture }, tDepth: { value: post.rt.depthTexture }, tBloom: { value: post.up[0].texture }, tBrush: { value: bt }, uRes: { value: new THREE.Vector2(1, 1) }, uNear: { value: camera.near }, uFar: { value: camera.far }, uProj: { value: 1 }, uExposure: { value: .98 }, uBloom: { value: .27 }, uOutline: { value: .62 }, uAO: { value: .75 }, uSat: { value: 1.2 }, uVig: { value: .5 }, uDab: { value: 1 } }, `
    #define AO_N ${isMobile ? 6 : 10}
    uniform sampler2D tScene; uniform sampler2D tDepth; uniform sampler2D tBloom; uniform sampler2D tBrush;
    uniform vec2 uRes; uniform float uNear; uniform float uFar; uniform float uProj; uniform float uExposure; uniform float uBloom; uniform float uOutline; uniform float uAO; uniform float uSat; uniform float uVig; uniform float uDab;
    varying vec2 vUv;
    float viewZ(vec2 uv) { float d = texture2D(tDepth, uv).x; return 2.0 * uNear * uFar / (uFar + uNear - (2.0 * d - 1.0) * (uFar - uNear)); }
    vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
    void main(){
      float sc = max(uRes.y / 1080.0, 0.5);
      vec2 px = sc / uRes, uv = vUv;
      vec3 col = texture2D(tScene, uv).rgb;
      float zc = viewZ(uv), near = 1.0 - smoothstep(160.0, 420.0, zc);
      // shade gathered where surfaces meet
      float occ = 0.0, rad = uProj * 1.1 / zc;
      for (int i = 0; i < AO_N; i++) {
        float a = (float(i) + 0.5) * 6.2832 / float(AO_N), rr = rad * (0.35 + 0.65 * fract(float(i) * 0.618));
        float dz = zc - viewZ(uv + vec2(cos(a), sin(a) * uRes.x / uRes.y) * rr);
        occ += smoothstep(0.06, 0.7, dz) * (1.0 - smoothstep(1.6, 4.5, dz));
      }
      float lum0 = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col *= 1.0 - occ / float(AO_N) * uAO * near * (1.0 - smoothstep(0.8, 2.4, lum0));
      // contour lines in deep blue wherever depth breaks, wobbling like a loaded brush
      vec2 o = px * 1.05;
      float ic = 1.0 / zc, i1 = 1.0 / viewZ(uv + vec2(o.x, 0.0)), i2 = 1.0 / viewZ(uv - vec2(o.x, 0.0)), i3 = 1.0 / viewZ(uv + vec2(0.0, o.y)), i4 = 1.0 / viewZ(uv - vec2(0.0, o.y));
      float lap = abs(i1 + i2 - 2.0 * ic) + abs(i3 + i4 - 2.0 * ic), imax = max(max(max(i1, i2), max(i3, i4)), ic);
      float edge = smoothstep(0.012, 0.06, lap / max(imax, 1e-6)), nz = 1.0 / max(imax, 1e-6);
      edge *= mix(1.0, 0.4, smoothstep(50.0, 320.0, nz)) * (1.0 - smoothstep(380.0, 700.0, nz));
      col = mix(col, col * vec3(0.10, 0.14, 0.36) + vec3(0.004, 0.008, 0.03), edge * uOutline);
      col += texture2D(tBloom, vUv).rgb * uBloom;
      col *= uExposure;
      // filmic curve: half keeps the hue, half lets the hottest lamps burn through to yellow-white
      float m = max(col.r, max(col.g, col.b));
      col = mix(col * (aces(vec3(m)).r / max(m, 1e-5)), aces(col), 0.55);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = max(mix(vec3(l), col, uSat), 0.0);
      col += vec3(0.020, 0.030, 0.070) * pow(1.0 - smoothstep(0.0, 0.32, l), 2.0);                 // the darks are deep ultramarine, never dead black
      col = mix(col, col * vec3(1.04, 1.0, 0.94), smoothstep(0.55, 1.0, l));                  // and the lights lean warm
      vec2 vv = vUv - 0.5; col *= 1.0 - uVig * smoothstep(0.25, 0.85, dot(vv, vv) * 2.0);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }`);
  post.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post.mat); post.quad.frustumCulled = false; post.scene.add(post.quad);
  onResize();
}
function fsPass(mat, target) { post.quad.material = mat; renderer.setRenderTarget(target); renderer.render(post.scene, post.cam); }
function renderFrame() {
  if (!(post.on && post.mat)) { renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setRenderTarget(post.rt); renderer.render(scene, camera);
  let src = post.rt;
  for (let i = 0; i < BLOOM_N; i++) { const u = post.mDown.uniforms; u.tSrc.value = src.texture; u.uTexel.value.set(.5 / src.width, .5 / src.height); u.uThr.value = i === 0 ? 1.15 : 0; fsPass(post.mDown, post.down[i]); src = post.down[i]; }
  for (let i = BLOOM_N - 2; i >= 0; i--) { const u = post.mUp.uniforms, lower = i === BLOOM_N - 2 ? post.down[i + 1] : post.up[i + 1]; u.tSrc.value = lower.texture; u.tAdd.value = post.down[i].texture; u.uTexel.value.set(1 / lower.width, 1 / lower.height); fsPass(post.mUp, post.up[i]); }
  post.mat.uniforms.uProj.value = .5 / Math.tan(camera.fov * Math.PI / 360);
  fsPass(post.mat, null);
}

const TX = {};
// hand-painted impasto materials (a 2x2 sheet: stone wall, roof tiles, cobbles, grass), made seamless at load
const loadImg = (src) => { const r = { img: new Image(), ok: false }; r.p = new Promise((res) => { r.img.onload = () => { r.ok = true; res(true); }; r.img.onerror = () => res(false); }); r.img.src = src; return r; };
const atlas = { img: new Image(), ok: false };
atlas.p = new Promise((res) => { atlas.img.onload = () => { atlas.ok = true; res(true); }; atlas.img.onerror = () => res(false); });
atlas.img.src = 'assets/tex/impasto.jpg';
function atlasTile(im, qx, qy) {
  const h = im.naturalWidth / 2, pad = 6, sz = h - pad * 2, S = 512, A = mkCanvas(S, S), a = A.getContext('2d');
  a.drawImage(im, qx * h + pad, qy * h + pad, sz, sz, 0, 0, S, S);
  const out = mkCanvas(S, S), o = out.getContext('2d', { willReadFrequently: true });
  for (const [ox, oy] of [[-S / 2, -S / 2], [S / 2, -S / 2], [-S / 2, S / 2], [S / 2, S / 2]]) o.drawImage(A, ox, oy); // the tile shifted by half: its edges are now seamless
  for (const horiz of [true, false]) { // keep the original in the middle, fading out toward every edge
    const g = horiz ? a.createLinearGradient(0, 0, S, 0) : a.createLinearGradient(0, 0, 0, S);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.2, 'rgba(0,0,0,1)'); g.addColorStop(.8, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    a.globalCompositeOperation = 'destination-in'; a.fillStyle = g; a.fillRect(0, 0, S, S);
  }
  o.drawImage(A, 0, 0);
  const tx = texFrom(out, 1); tx.anisotropy = 8;
  // relief: thick paint is bright on its ridges and dark in its furrows, so brightness stands in for height
  const src = o.getImageData(0, 0, S, S).data, H = new Float32Array(S * S), nc = mkCanvas(S, S), nx = nc.getContext('2d'), nd = nx.createImageData(S, S);
  for (let k = 0; k < S * S; k++) H[k] = (src[k * 4] * .3 + src[k * 4 + 1] * .59 + src[k * 4 + 2] * .11) / 255;
  const at = (x, y) => H[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) + .5 * (at(x + 2, y) - at(x - 2, y)), dy = (at(x, y + 1) - at(x, y - 1)) + .5 * (at(x, y + 2) - at(x, y - 2)), k = (y * S + x) * 4, st = 3.2;
    const l = Math.hypot(dx * st, dy * st, 1); nd.data[k] = (-dx * st / l * .5 + .5) * 255; nd.data[k + 1] = (dy * st / l * .5 + .5) * 255; nd.data[k + 2] = (1 / l * .5 + .5) * 255; nd.data[k + 3] = 255;
  }
  nx.putImageData(nd, 0, 0);
  const nt = new THREE.CanvasTexture(nc); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.anisotropy = 8; nt.colorSpace = THREE.NoColorSpace;
  return [tx, nt];
}
// painted plants (3x2 sheets on magenta, keyed out here)
const sprImg = loadImg('assets/tex/sprites.jpg'), spr2Img = loadImg('assets/tex/sprites2.jpg');
const SPR = {}; // name -> { u0, v0, u1, v1, asp } in texture space
function buildPaintedAssets(only) { // only: the sheet that has just arrived
  try {
    const sheet = (rec, names, key) => { if (!rec.ok) return;
      const im = rec.img, Wd = im.naturalWidth, Hd = im.naturalHeight, cv = mkCanvas(Wd, Hd), c = cv.getContext('2d'); c.drawImage(im, 0, 0);
      const id = c.getImageData(0, 0, Wd, Hd), d = id.data;
      for (let k = 0; k < d.length; k += 4) {
        const r = d[k], g = d[k + 1], b = d[k + 2], mg = Math.min(r, b) - g, a = 1 - clamp((mg - 45) / 70, 0, 1);
        if (a < 1) { const sp = Math.max(0, mg) * (1 - a * .4); d[k] = Math.max(0, r - sp); d[k + 2] = Math.max(0, b - sp); }
        if (a <= 0) { d[k] = 30; d[k + 1] = 60; d[k + 2] = 45; }
        d[k + 3] = a * 255;
      }
      c.putImageData(id, 0, 0);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; TX[key] = tx;
      names.forEach((name, n) => {
        const cw = Wd / 3, ch = Hd / 2, cx = (n % 3) * cw, cy = Math.floor(n / 3) * ch; let x0 = cw, x1 = 0, y0 = ch, y1 = 0;
        for (let y = 0; y < ch; y += 2) for (let x = 0; x < cw; x += 2) if (d[((cy + y | 0) * Wd + (cx + x | 0)) * 4 + 3] > 128) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        SPR[name] = { tex: tx, u0: (cx + x0) / Wd, u1: (cx + x1) / Wd, v0: 1 - (cy + y1) / Hd, v1: 1 - (cy + y0) / Hd, asp: (x1 - x0) / Math.max(1, y1 - y0) };
      });
    };
    if (only === sprImg) sheet(sprImg, ['cypress', 'olive', 'lavender', 'rose', 'sunflower', 'hay'], 'sprites');
    if (only === spr2Img) sheet(spr2Img, ['wheat', 'sheaf', 'almondtree', 'blossom', 'boat', 'reeds'], 'sprites2');
  } catch (e) { /* fall back to the modelled stand-ins */ }
}
// two crossed upright cards showing one painted plant, standing on the ground
function spriteGeo(name, h, single) {
  const r = SPR[name], w = h * r.asp, parts = [];
  for (const ry of single ? [0] : [0, Math.PI / 2]) { const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, lerp(r.u0, r.u1, uv.getX(k)), lerp(r.v0, r.v1, uv.getY(k))); parts.push([g, M4(0, h / 2, 0, 0, ry, 0), [1, 1, 1]]); }
  return mergeGeos(parts);
}
function spriteField(G, name, h, list, tint = '#ffffff', single = false) { // list of [x, y, z, scale(, yaw)]
  if (!list.length || !SPR[name]) return;
  const mat = new THREE.MeshBasicMaterial({ map: SPR[name].tex, alphaTest: .5, side: THREE.DoubleSide, color: new THREE.Color(tint).multiplyScalar(.5) });
  const amp = name === 'cypress' ? .5 : name === 'boat' ? 0 : name === 'almondtree' || name === 'olive' ? .25 : name === 'wheat' || name === 'reeds' ? .24 : .16;
  const low = h < 5.5; // corn, flowers and bushes bow out of the way between the lens and the rider; trees standing there turn to air
  mat.onBeforeCompile = (sh) => { sh.uniforms.uTime = windUniform; sh.uniforms.uRider = riderUniform; sh.vertexShader = 'uniform float uTime; uniform vec3 uRider; varying float vClear;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]); float hy = clamp(position.y / ${(h || 1).toFixed(2)}, 0.0, 1.0);
      float sw = (sin(uTime * 1.1 + ip.x * 0.09 + ip.z * 0.07) * 0.7 + sin(uTime * 2.3 + ip.z * 0.2) * 0.3) * ${amp.toFixed(2)} * hy * hy;
      vec2 seg = uRider.xz - cameraPosition.xz; float sl = max(dot(seg, seg), 0.01), st = clamp(dot(ip.xz - cameraPosition.xz, seg) / sl, 0.0, 1.0);
      vec2 off = ip.xz - (cameraPosition.xz + seg * st); vClear = sl < 400.0 ? smoothstep(${low ? '0.9, 2.7' : '1.6, 3.4'}, length(off)) : 1.0;
      ${low ? 'transformed.y *= mix(0.3, 1.0, vClear); vClear = smoothstep(0.02, 0.45, vClear);' : ''}
      transformed.x += sw; transformed.z += sw * 0.5;`); sh.fragmentShader = 'varying float vClear;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n  { float dd = 1.0 / gl_FragCoord.w, ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (min(vClear, smoothstep(2.2, 4.4, dd)) < ign + 0.02) discard; } // nothing that grows fills the lens or hides him'); }; mat.customProgramCacheKey = () => 'plant' + name;
  const im = new THREE.InstancedMesh(spriteGeo(name, h, single), mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  list.forEach(([x, y, z, sc, yaw], k) => { m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(0, yaw ?? rr(0, TAU), 0)), new THREE.Vector3(sc, sc * rr(.9, 1.12), sc)); im.setMatrixAt(k, m); });
  G.add(im);
}
const atlas2 = loadImg('assets/tex/impasto2.jpg');
function buildAtlasTextures(only) {
  try {
    if (only === atlas && atlas.ok) { [TX.stone, TX.stoneN] = atlasTile(atlas.img, 0, 0); [TX.rooftile, TX.rooftileN] = atlasTile(atlas.img, 1, 0); [TX.cobble, TX.cobbleN] = atlasTile(atlas.img, 0, 1); [TX.grass, TX.grassN] = atlasTile(atlas.img, 1, 1); }
    if (only === atlas2 && atlas2.ok) { [TX.plaster2, TX.plaster2N] = atlasTile(atlas2.img, 0, 0); [TX.wood, TX.woodN] = atlasTile(atlas2.img, 1, 0); [TX.louvre, TX.louvreN] = atlasTile(atlas2.img, 0, 1); [TX.stripe, TX.stripeN] = atlasTile(atlas2.img, 1, 1); }
  } catch (e) { /* keep the procedural stand-ins */ }
}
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
  TX.paint = paintTile(512, 820, 911);
  TX.gleam = texFrom((() => { rs = 313; const cv = mkCanvas(128, 512), c = cv.getContext('2d'); c.lineCap = 'round'; // lamplight on moving water: short level strokes, close and bright under the lamp, scattering as they come nearer
    for (let k = 0; k < 150; k++) { const f = rnd(), y = 10 + f * 492, sp2 = 10 + f * 34; c.globalAlpha = (1 - f * .72) * rr(.5, 1); brush(c, 64 + rr(-sp2, sp2), y, rr(-.07, .07), rr(14, 40), rr(3.5, 8), pick(['#ffd564', '#ffe9a0', '#f6b03a', '#fff6d0'])); } return cv; })());
  TX.lamp = texFrom((() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'), g = c.createRadialGradient(32, 38, 3, 32, 34, 40); g.addColorStop(0, '#fffbe0'); g.addColorStop(.35, '#ffd874'); g.addColorStop(1, '#c86a14'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); c.fillStyle = '#17182c'; c.fillRect(0, 0, 64, 7); c.fillRect(0, 57, 64, 7); c.fillRect(0, 0, 6, 64); c.fillRect(58, 0, 6, 64); c.fillRect(30, 0, 4, 64); return cv; })()); // a street lamp's pane
  TX.detail = texFrom(strokeTile(['#e4e4e4', '#ffffff', '#cfcfcf', '#f4f4f4', '#bdbdbd'], 900, 256, -.3, .6, [16, 36], [5, 10], 77), 1);
  TX.wall = texFrom(strokeTile(['#e2d2a4', '#d6c290', '#efe0b8', '#c9b27c'], 500, 256, -Math.PI / 2, .3, [10, 22], [4, 7], 11), 1);
  TX.roof = texFrom(strokeTile(['#b8502e', '#c8643a', '#9a3e22', '#d47a4a'], 500, 256, 0, .3, [12, 26], [4, 8], 12), 1);
  TX.roofBlue = texFrom(strokeTile(['#34558f', '#3f66a6', '#2a4578', '#5a7fbf'], 500, 256, 0, .3, [12, 26], [4, 8], 13), 1);
  TX.cypress = texFrom(strokeTile(['#163a2a', '#1f4d33', '#2f6a3e', '#0f2a20', '#45804a'], 700, 256, -Math.PI / 2, .6, [14, 30], [4, 8], 14), 1);
  TX.bark = texFrom(strokeTile(['#4a3424', '#5c4030', '#3a281c', '#6a4a36'], 400, 128, -Math.PI / 2, .2, [10, 22], [3, 6], 15), 1);
  TX.gold = texFrom(strokeTile(['#d9a63a', '#f3d27a', '#b07a24', '#ffe9a0'], 500, 256, 0, 1.2, [10, 22], [4, 7], 16), 1);
  TX.window = texFrom((() => { rs = 61; const W2 = 128, H2 = 192, cv = mkCanvas(W2, H2), c = cv.getContext('2d'); c.lineCap = 'round';
    const g = c.createRadialGradient(W2 * .5, H2 * .42, 6, W2 * .5, H2 * .5, H2 * .7); g.addColorStop(0, '#fff3b8'); g.addColorStop(.45, '#ffcf5e'); g.addColorStop(1, '#e88a2a'); c.fillStyle = g; c.fillRect(0, 0, W2, H2);
    for (let k = 0; k < 120; k++) brush(c, rr(0, W2), rr(0, H2), rr(-.4, .4) + Math.PI / 2, rr(10, 26), rr(3, 6), `rgba(255,${200 + (rnd() * 50 | 0)},${90 + (rnd() * 80 | 0)},.22)`);
    for (const sx of [0, 1]) { c.fillStyle = 'rgba(255,246,222,.78)'; c.beginPath(); const x0 = sx ? W2 : 0, d = sx ? -1 : 1; c.moveTo(x0, 0); c.lineTo(x0 + d * 46, 0); c.quadraticCurveTo(x0 + d * 40, H2 * .5, x0 + d * 14, H2 * .78); c.lineTo(x0, H2 * .82); c.closePath(); c.fill(); c.strokeStyle = 'rgba(210,150,70,.5)'; c.lineWidth = 3; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x0 + d * k * 11, 2); c.quadraticCurveTo(x0 + d * k * 10, H2 * .4, x0 + d * k * 4, H2 * .76); c.stroke(); } }
    c.fillStyle = 'rgba(90,50,20,.75)'; c.fillRect(W2 * .4, H2 * .84, W2 * .2, H2 * .1); c.fillStyle = 'rgba(40,90,50,.8)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(W2 * .5 + rr(-14, 14), H2 * .8 + rr(-10, 2), 8, 5, rr(0, 3), 0, TAU); c.fill(); }
    return cv; })());
  TX.windowDark = texFrom((() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'); c.fillStyle = '#1b2550'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#0d1230'; c.lineWidth = 6; c.strokeRect(0, 0, 64, 64); c.beginPath(); c.moveTo(32, 0); c.lineTo(32, 64); c.moveTo(0, 32); c.lineTo(64, 32); c.stroke(); return cv; })());
  TX.facade = texFrom((() => { rs = 21; const cv = mkCanvas(256, 512), c = cv.getContext('2d'); c.lineCap = 'round'; c.fillStyle = '#3a4a8a'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 700; i++) brush(c, rr(0, 256), rr(0, 512), -Math.PI / 2 + rr(-.2, .2), rr(10, 20), rr(3, 6), jitter(pick(['#3a4a8a', '#46529a', '#2f3e7c', '#5a5a96']), 26)); for (let y = 40; y < 470; y += 80) for (let x = 30; x < 230; x += 70) { const lit = rnd() < .5; c.fillStyle = lit ? '#ffd95a' : '#1d2656'; c.fillRect(x, y, 36, 50); c.strokeStyle = '#141a3a'; c.lineWidth = 4; c.strokeRect(x, y, 36, 50); } return cv; })());
  TX.facadeYellow = texFrom((() => { rs = 22; const cv = mkCanvas(256, 512), c = cv.getContext('2d'); c.lineCap = 'round'; c.fillStyle = '#e8b440'; c.fillRect(0, 0, 256, 512); for (let i = 0; i < 700; i++) brush(c, rr(0, 256), rr(0, 512), -Math.PI / 2 + rr(-.2, .2), rr(10, 20), rr(3, 6), jitter(pick(['#e8b440', '#f2c85a', '#d49a2a', '#f6d870']), 26)); for (let y = 40; y < 380; y += 80) for (let x = 30; x < 230; x += 70) { c.fillStyle = '#ffeaa0'; c.fillRect(x, y, 36, 50); c.strokeStyle = '#8a5a14'; c.lineWidth = 4; c.strokeRect(x, y, 36, 50); } c.fillStyle = '#2a7a5a'; c.fillRect(0, 420, 256, 92); return cv; })());
  TX.plaster = texFrom(strokeTile(['#f2f0ea', '#e0ddd4', '#ffffff', '#cfccc6', '#e9e4d8'], 520, 256, -Math.PI / 2, .35, [12, 26], [5, 9], 41), 1);
  TX.tiles = texFrom((() => { const cv = strokeTile(['#f0e8e0', '#d6ccc4', '#ffffff', '#beb2a8', '#e4d6c8'], 520, 256, 0, .22, [12, 24], [5, 8], 42), c = cv.getContext('2d'); c.strokeStyle = 'rgba(40,30,40,.35)'; c.lineWidth = 3; for (let y = 16; y < 256; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); } return cv; })(), 1);
  TX.cobble = texFrom((() => { rs = 51; const S = 256, cv = mkCanvas(S, S), c = cv.getContext('2d'); c.fillStyle = '#343d68'; c.fillRect(0, 0, S, S); for (let i = 0; i < 170; i++) { const x = rnd() * S, y = rnd() * S, rx = rr(10, 18), ry = rr(7, 12), a = rr(-.5, .5), col = jitter(pick(['#8d97c2', '#a9a3c9', '#c9b98f', '#7f8fb8', '#b0a089', '#9aa7d0', '#6f7fb0', '#d6c8a0']), 28); for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { c.fillStyle = col; c.beginPath(); c.ellipse(x + ox, y + oy, rx, ry, a, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 2; c.beginPath(); c.ellipse(x + ox, y + oy - 1, rx * .7, ry * .6, a, Math.PI * 1.1, Math.PI * 1.8); c.stroke(); } } return cv; })(), 1);
  TX.dirt = texFrom((() => { rs = 57; const cv = mkCanvas(128, 256), c = cv.getContext('2d'); c.lineCap = 'round'; const g = c.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.16, 'rgba(236,228,214,.9)'); g.addColorStop(.5, 'rgba(255,250,240,1)'); g.addColorStop(.84, 'rgba(236,228,214,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 256); for (let i = 0; i < 260; i++) { const x = rr(18, 110); brush(c, x, rnd() * 256, Math.PI / 2 + rr(-.25, .25), rr(16, 40), rr(3, 7), jitter(pick(['#ffffff', '#e6d8c0', '#cdb894', '#f4ead8', '#bfa27a']), 30)); } for (let i = 0; i < 40; i++) brush(c, pick([rr(4, 20), rr(108, 124)]), rnd() * 256, Math.PI / 2 + rr(-.4, .4), rr(10, 24), rr(3, 6), jitter('#9ab86a', 40)); return cv; })()); TX.dirt.wrapT = THREE.RepeatWrapping;
  TX.water = texFrom(strokeTile(['#1c3270', '#24408a', '#2e4f9a', '#1a2e6a', '#3b5fa8'], 600, 256, 0, .15, [16, 34], [3, 6], 23), 8);
  TX.ring = texFrom((() => { rs = 31; const cv = mkCanvas(512, 64), c = cv.getContext('2d'); c.lineCap = 'round'; c.fillStyle = '#f2c84a'; c.fillRect(0, 0, 512, 64); for (let i = 0; i < 260; i++) brush(c, rr(0, 512), rr(0, 64), rr(-.2, .2), rr(18, 40), rr(4, 9), jitter(pick(['#ffe27a', '#fff6c4', '#9ec3ec', '#f2b43a', '#ffffff']), 30)); return cv; })());
}

const riderUniform = { value: new THREE.Vector3() }; // where he is, for the plants that part before him
// ------------------------------------------------------------------ painting images
const paintImgs = PAINTINGS.map((p) => {
  const rec = { img: new Image(), ok: false, p: null };
  rec.p = new Promise((res) => { rec.img.onload = () => { rec.ok = rec.done = true; res(true); }; rec.img.onerror = () => { rec.done = true; res(false); try { if (state === 'menu') buildLevels(); } catch (e) {} }; });
  // Refresh the first painting for browsers that cached a missing image in v119.
  const revision = p.id === 'starry' ? '?v=120' : '';
  let asked = false;
  rec.load = () => { if (asked) return rec.p; asked = true;
  rec.img.src = `assets/paintings/${p.id}.jpg${revision}`;
  return rec.p; };
  return rec;
});

// ------------------------------------------------------------------ world style (3D specifics per painting)
const STYLE = {
  starry: { night: true, fog: '#24407a', fogNear: 120, fogFar: 760, hemi: ['#8fb0ff', '#2a4a78', .55], sun: ['#c4d8ff', 3.4, [0.55, .7, 0.4]], hills: 16, ground: ['#1f3a4d', '#28505c', '#33656a', '#173040', '#3f7a74'], grass: ['#6aa59a', '#2f6b66', '#89c2a8', '#1f4d4a'], feature: 'village', houses: 10, crows: false },
  wheat: { night: false, fog: '#5d82b8', fogNear: 140, fogFar: 820, hemi: ['#d0e0ff', '#8a7030', 1.7], sun: ['#fff0c8', 1.4, [0.6, 1, 0.2]], hills: 12, ground: ['#c99a30', '#d9a62e', '#e8c04a', '#b9822a'], grass: ['#f2d468', '#e0b445', '#c98d22', '#f7e07a'], feature: 'wheat', houses: 10, crows: true },
  sunflowers: { night: false, fog: '#bfe0d0', fogNear: 160, fogFar: 900, hemi: ['#fff6d0', '#6a8a30', 1.8], sun: ['#fff4c0', 1.5, [0.3, 1, -0.4]], hills: 14, ground: ['#6d8f2a', '#86a634', '#5a7a22', '#a2b843'], grass: ['#c8d24a', '#8fb03a', '#5f7d22', '#e0d65a'], feature: 'sunflower', houses: 10, crows: false },
  rhone: { night: true, fog: '#1a2c62', fogNear: 110, fogFar: 700, hemi: ['#a9c0ff', '#46527c', 2.35], sun: ['#ffe2a0', 1.15, [-0.5, 1, 0.2]], hills: 9, ground: ['#2f5268', '#3f6a78', '#6e7a5e', '#27435f'], grass: ['#5f8f96', '#3f6a86', '#d9b04a', '#2f5268'], feature: 'river', houses: 10, crows: false },
  cafe: { night: true, fog: '#22307a', fogNear: 110, fogFar: 700, hemi: ['#b0c0ff', '#4a4a70', 1.9], sun: ['#ffe7a8', 1.0, [0.2, 1, 0.5]], hills: 6, ground: ['#4a5a9a', '#5b6cae', '#3b4a86', '#7a74a8'], grass: ['#8a96d0', '#5b6cae', '#e0b44a', '#3b4a86'], feature: 'cafe', houses: 10, crows: false },
  almond: { night: false, fog: '#9dd3cf', fogNear: 150, fogFar: 880, hemi: ['#f0fff8', '#6a9a80', 1.8], sun: ['#ffffff', 1.3, [0.3, 1, 0.3]], hills: 13, ground: ['#7fb59a', '#93c4a2', '#6aa088', '#a8d1aa'], grass: ['#d8f0d0', '#a8d1aa', '#5d8f78', '#ffffff'], feature: 'almond', houses: 10, crows: false }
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
  if (st.feature === 'village' || st.feature === 'cafe') { const far = smooth(190, 330, r); h = (fbm(x / 150 + 3, z / 150) - .5) * 8 * (.3 + far * .7) + (fbm(x / 70, z / 70) - .5) * 2 * st.hills * far * 1.5 + (vnoise(x / 22, z / 22) - .5) * 1.4 * far; }
  if (r > WORLD_R - 40) { const e = r - (WORLD_R - 40); h += Math.min(e * e * 0.03, 26) + (vnoise(x / 40, z / 40) - .5) * 10 * smooth(0, 60, e); }
  if (st.feature === 'river') { const d = Math.abs(z - riverZ(x)); if (d < 26) h = lerp(h, -3.2, 1 - smooth(10, 26, d)); }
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
  mat.customProgramCacheKey = () => 'wind' + amp.toFixed(2);
  return mat;
}

// ------------------------------------------------------------------ paint: every world starts as an underdrawing and is ridden into colour
// A coarse grid over the world records where colour has been laid down. The GPU reads it as a texture
// (every world material fades from grisaille to its real colour through it); the game reads it for progress.
const PAINT = { N: 192, SIZE: 800, R: 285, GOAL: .7, grid: null, inside: null, tex: null, dirty: false, total: 0, done: 0, gained: 0, complete: false, flood: { value: 1 }, alive: { value: 1 }, blooms: [] };
function initPaint() {
  const N = PAINT.N; PAINT.grid = new Uint8Array(N * N); PAINT.inside = new Uint8Array(N * N);
  const cell = PAINT.SIZE / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + .5) * cell - PAINT.SIZE / 2, z = (j + .5) * cell - PAINT.SIZE / 2; if (Math.hypot(x, z) < PAINT.R) { PAINT.inside[j * N + i] = 1; PAINT.total++; } }
  const tx = PAINT.tex = new THREE.DataTexture(PAINT.grid, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
}
function resetPaint(flood) { PAINT.grid.fill(0); PAINT.done = 0; PAINT.gained = 0; PAINT.complete = false; PAINT.blooms.length = 0; PAINT.flood.value = 1; PAINT.alive.value = 1; PAINT.dirty = true; }
function paintAt(x, z, r) {
  const N = PAINT.N, cell = PAINT.SIZE / N, g = PAINT.grid;
  const ci = (x + PAINT.SIZE / 2) / cell - .5, cj = (z + PAINT.SIZE / 2) / cell - .5, rc = r / cell;
  const i0 = Math.max(0, Math.floor(ci - rc)), i1 = Math.min(N - 1, Math.ceil(ci + rc)), j0 = Math.max(0, Math.floor(cj - rc)), j1 = Math.min(N - 1, Math.ceil(cj + rc));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const d = Math.hypot(i - ci, j - cj) / rc; if (d >= 1) continue;
    const v = Math.min(255, (1 - d) * 640) | 0, k = j * N + i;
    if (v > g[k]) { if (g[k] < 128 && v >= 128 && PAINT.inside[k]) { PAINT.done++; PAINT.gained++; } g[k] = v; PAINT.dirty = true; }
  }
}
function paintValue(x, z) { const N = PAINT.N, cell = PAINT.SIZE / N, i = Math.floor((x + PAINT.SIZE / 2) / cell), j = Math.floor((z + PAINT.SIZE / 2) / cell); return i < 0 || j < 0 || i >= N || j >= N ? 0 : Math.max(PAINT.grid[j * N + i] / 255, PAINT.flood.value); }
const paintProgress = () => PAINT.done / PAINT.total;
function bloom(x, z, R, dur = 2.2) { PAINT.blooms.push({ x, z, R, t: 0, dur }); }
function nearestUnpainted(x, z) { // coarse scan: where is the closest patch still in grey?
  const N = PAINT.N, cell = PAINT.SIZE / N; let best = null, bd = 1e9;
  for (let j = 2; j < N; j += 4) for (let i = 2; i < N; i += 4) { const k = j * N + i; if (!PAINT.inside[k] || PAINT.grid[k] >= 128) continue; const px = (i + .5) * cell - PAINT.SIZE / 2, pz = (j + .5) * cell - PAINT.SIZE / 2, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; best = [px, pz]; } }
  return best;
}
// ---- light that really falls on things. A top-down map of the world holds the warm light of every lamp, doorway
// and lit window; every surface reads it by where it stands, so walls, road, trees and the rider all glow as they
// pass a lamp. The bicycle lamp is a cone carried with the rider. Paint ridges catch the light: relief is taken
// from the brightness of the painted surface itself.
const LIGHT = { N: 256, SIZE: 800, acc: null, bytes: null, tex: null, lamp: { value: 2.1 }, relief: { value: 0 }, headPos: { value: new THREE.Vector3() }, headDir: { value: new THREE.Vector3(0, 0, 1) }, headPower: { value: 0 } };
function initLight() {
  LIGHT.acc = new Float32Array(LIGHT.N * LIGHT.N); LIGHT.bytes = new Uint8Array(LIGHT.N * LIGHT.N);
  const tx = LIGHT.tex = new THREE.DataTexture(LIGHT.bytes, LIGHT.N, LIGHT.N, THREE.RedFormat, THREE.UnsignedByteType); tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true;
}
function bakeLights(w) { // every fixed light of the world, plus every cottage that has been lit
  const N = LIGHT.N, cell = LIGHT.SIZE / N, a = LIGHT.acc; a.fill(0);
  const splat = (x, z, r, I) => {
    const ci = (x + LIGHT.SIZE / 2) / cell - .5, cj = (z + LIGHT.SIZE / 2) / cell - .5, rc = r / cell, n = Math.ceil(rc * 2.2);
    for (let j = Math.max(0, Math.floor(cj - n)); j <= Math.min(N - 1, Math.ceil(cj + n)); j++) for (let i = Math.max(0, Math.floor(ci - n)); i <= Math.min(N - 1, Math.ceil(ci + n)); i++) { const d2 = ((i - ci) * (i - ci) + (j - cj) * (j - cj)) / (rc * rc); a[j * N + i] += I * Math.exp(-d2 * 1.6); }
  };
  for (const l of w.lights) splat(l.x, l.z, l.r, l.I);
  for (const h of w.houses) if (h.lit) splat(h.lx ?? h.x, h.lz ?? h.z, 15, 1.15);
  for (let k = 0; k < a.length; k++) LIGHT.bytes[k] = Math.min(255, Math.sqrt(a[k] / 2.2) * 255);
  LIGHT.tex.needsUpdate = true;
}
function paintable(mat) {
  if (mat.userData.paint) return mat; mat.userData.paint = true;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '', rim = !!mat.userData.rim;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.tLight = { value: LIGHT.tex }; sh.uniforms.uLamp = LIGHT.lamp; sh.uniforms.uRelief = LIGHT.relief; sh.uniforms.uHeadPos = LIGHT.headPos; sh.uniforms.uHeadDir = LIGHT.headDir; sh.uniforms.uHeadPower = LIGHT.headPower;
    sh.vertexShader = 'varying vec3 vWp;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 pw = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        pw = instanceMatrix * pw;
      #endif
      vWp = (modelMatrix * pw).xyz; }`);
    sh.fragmentShader = 'varying vec3 vWp; uniform sampler2D tLight; uniform float uLamp; uniform float uRelief; uniform vec3 uHeadPos; uniform vec3 uHeadDir; uniform float uHeadPower;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', `
      { vec3 alb = diffuseColor.rgb;
        float L = texture2D(tLight, vWp.xz / 800.0 + 0.5).r; L = min(L * L * 2.2, 0.55) * (1.0 - smoothstep(4.0, 13.0, vWp.y));   // lamplight stays down in the street; roofs keep the moon's blue
        float hgt = dot(alb, vec3(0.34));
        float rel = clamp(dot(vec2(dFdx(hgt), dFdy(hgt)), vec2(-0.6, 0.8)) * uRelief, -1.0, 1.0);
        vec3 th = vWp - uHeadPos; float h2 = dot(th, th); vec3 dh = th * inversesqrt(h2 + 1e-3);
        float cone = smoothstep(0.62, 0.97, dot(dh, uHeadDir)); cone = cone * cone * uHeadPower / (1.0 + h2 * 0.012);
        vec3 warm = vec3(1.0, 0.56, 0.17);
        gl_FragColor.rgb = gl_FragColor.rgb * (1.0 + rel * 0.5) + alb * (warm * (L * uLamp) + vec3(1.0, 0.82, 0.58) * cone) * (1.0 + max(rel, 0.0) * 1.8);
        ${rim ? 'float rimv = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6); gl_FragColor.rgb += (alb * 0.6 + 0.08) * (vec3(0.45, 0.62, 1.0) + warm * L * 1.4) * rimv * 0.9;' : ''}
      }
      #include <tonemapping_fragment>`);
  };
  mat.customProgramCacheKey = () => `lit${rim ? 'R' : ''}|${prevKey}`;
  return mat;
}

// ---- small geometry builders with outward-facing winding
function triGeo(a, b, c, out) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c);
  let n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); let pts = [A, B, C];
  if (n.dot(new THREE.Vector3(...out)) < 0) { pts = [A, C, B]; n.negate(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap((p) => [p.x, p.y, p.z]), 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2));
  return g;
}
function quadGeo(a, b, c, d, out, ur = 1, vr = 1) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
  let n = B.clone().sub(A).cross(D.clone().sub(A)).normalize(); let P4 = [A, B, C, D], U = [[0, 0], [ur, 0], [ur, vr], [0, vr]];
  if (n.dot(new THREE.Vector3(...out)) < 0) { P4 = [A, D, C, B]; U = [U[0], U[3], U[2], U[1]]; n.negate(); }
  const idx = [0, 1, 2, 0, 2, 3], pos = [], nor = [], uv = [];
  for (const i of idx) { pos.push(P4[i].x, P4[i].y, P4[i].z); nor.push(n.x, n.y, n.z); uv.push(U[i][0], U[i][1]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

// ------------------------------------------------------------------ the Starry Night village
const WALLS = ['#f4ecd8', '#f0d2b4', '#ecc4b8', '#d8cce8', '#c4d0ec', '#f2e2a8', '#e8b8a0', '#e4e0d4', '#b8cce4', '#f0d8a0', '#dcc0d4'];
const ROOFS = ['#c8b8c8', '#b8a8c0', '#d0b0a8', '#9aa0d8', '#8890d0', '#c0a8b8', '#a8a0d8', '#d8c0b0', '#8088c8', '#b0a8d0'];
const FAC_TINT = ['#c9d0e6', '#d4d8e6', '#d8bcc0', '#d6b4cc', '#d8d2a8', '#b4bcec']; // side walls echo each painted front
const HS = 1.5; // house scale: the rider is tall, so doors and windows must be too
const DOORS = ['#ffffff', '#c8e8d8', '#ffc8b8', '#b8c8ff', '#f0e0b0'];
// A house built in the round: the front has real depth. Window panes sit back inside stone surrounds with sills,
// shutters stand off the wall on their hinges, doors are set into frames with a step, lanterns hang on brackets,
// flower boxes carry real plants. P is a set of part lists, one per material; Hw places the plants in the world.
function houseParts(o, P, H, Hw) {
  const { w, d, h, rh } = o, wc = hex3(o.wallC), rc = hex3(o.roofC), ov = .7, F = d / 2;
  const put = (list, g, m, c) => list.push([g, H ? (m ? H.clone().multiply(m) : H) : m, c]);
  const box = (list, sx, sy, sz, x, y, z, c, ry = 0, rx = 0) => put(list, new THREE.BoxGeometry(sx, sy, sz), M4(x, y, z, rx, ry, 0), c);
  const body = o.plaster && P.plaster ? P.plaster : P.walls;
  { const bg = new THREE.BoxGeometry(w, h + 3, d), uv = bg.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * w / 5, uv.getY(k) * (h + 3) / 5); put(body, bg, M4(0, h / 2 - 1.5, 0), wc); }
  for (const s of [1, -1]) put(body, triGeo([s * w / 2, h, -d / 2], [s * w / 2, h, d / 2], [s * w / 2, h + rh, 0], [s, 0, 0]), null, wc);
  const X = w / 2 + ov, Z = d / 2 + ov, ey = h - ov * rh / (d / 2);
  put(P.roofs, quadGeo([-X, ey, Z], [X, ey, Z], [X, h + rh, 0], [-X, h + rh, 0], [0, 1, 1], Math.max(1, Math.round(w / 5)), 1.5), null, rc);
  put(P.roofs, quadGeo([X, ey, -Z], [-X, ey, -Z], [-X, h + rh, 0], [X, h + rh, 0], [0, 1, -1], Math.max(1, Math.round(w / 5)), 1.5), null, rc);
  box(P.roofs, w + 1.5, .24, .34, 0, h + rh + .03, 0, rc.map((v) => v * .78));                          // ridge tiles
  if (o.chimney !== false) { box(P.walls, 1, 2.8, 1, w * (o.chx ?? .25), h + rh * .78, d * .14, hex3('#b08a78')); box(P.walls, 1.25, .22, 1.25, w * (o.chx ?? .25), h + rh * .78 + 1.45, d * .14, hex3('#8a6a5c')); }
  const dx = o.doorX ?? 0, wh = o.winH ?? 1.75, ww = o.winW ?? 1.15, lit = () => o.allLit || rnd() < .72;
  const rows = o.rows || (h > 7.4 ? [h * .3, h * .73] : [h * .56]), n = Math.max(2, Math.floor(w / 3.1));
  const flat = (x, y, z, ry) => put(P.wins, new THREE.PlaneGeometry(ww, wh), M4(x, y, z, 0, ry, 0), lit() ? [1, 1, 1] : [.2, .26, .5]);
  for (const y of rows) { for (let k = 0; k < n; k++) flat((k + .5) / n * w - w / 2, y, -F - .05, Math.PI); flat(w / 2 + .05, y, 0, Math.PI / 2); flat(-w / 2 - .05, y, 0, -Math.PI / 2); }
  if (o.simple) { // a plain front (the church)
    if (o.door !== false) put(P.walls, new THREE.PlaneGeometry(1.5, 2.7), M4(dx, 1.35, F + .05), hex3(o.doorC || '#3a2418'));
    for (const y of rows) for (let k = 0; k < n; k++) { const x = (k + .5) / n * w - w / 2; if (!(o.door !== false && y < 3.6 && Math.abs(x - dx) < 1.7)) flat(x, y, F + .05, 0); }
    return P;
  }
  const trim = hex3(o.trimC || '#d8d2c8'), dark = hex3('#2a2030'), foot = wc.map((v) => v * .6), shut = o.shutC ? hex3(o.shutC) : null, v = new THREE.Vector3();
  const plant = (x, y, z, kind, sc) => { v.set(x, y, z).applyMatrix4(Hw); P.flowers.push([v.x, v.y, v.z, sc, kind]); };
  box(P.walls, w + .18, .8, d + .18, 0, .4, 0, foot);                                               // stone footing
  if (rows.length > 1) box(P.plaster, w + .08, .16, .2, 0, h * .52, F + .05, trim);                 // string course between the floors
  box(P.wood, w + 1.2, .18, .16, 0, ey - .12, Z - .02, hex3('#5a3a28'));                              // fascia under the eave
  if (o.shop) { // shop front: two wide display windows, a long awning in the shop's colour, a doormat of light
    const sc = hex3(o.shop.color);
    for (const sd of [1, -1]) { const x = dx + sd * Math.min(2.9, w / 2 - 1.5), sw2 = Math.min(2.5, w / 2 - 2.2);
      put(P.wins, new THREE.PlaneGeometry(sw2, 2.2), M4(x, 1.95, F + .03), [1.25, 1.2, 1.1]);
      box(P.plaster, sw2 + .4, .2, .28, x, 3.15, F + .14, trim); box(P.plaster, sw2 + .5, .22, .42, x, .78, F + .2, trim); for (const q of [1, -1]) box(P.plaster, .2, 2.3, .28, x + q * (sw2 / 2 + .1), 1.95, F + .14, trim);
      box(P.wood, .07, 2.2, .06, x, 1.95, F + .08, dark); }
    box(P.awn, w - .5, .08, 1.5, 0, 3.72, F + .72, sc.map((v) => Math.min(1, v * 1.5 + .25)), 0, .4);
    box(P.wood, w - .3, .12, .12, 0, 4.06, F + .1, dark);
  }
  for (const y of rows) for (let k = 0; k < n; k++) {
    const x = (k + .5) / n * w - w / 2; if (y < 3.8 && (o.shop || Math.abs(x - dx) < 1.75)) continue;
    put(P.wins, new THREE.PlaneGeometry(ww, wh), M4(x, y, F + .03), lit() ? [1, 1, 1] : [.2, .26, .5]);   // the pane, set back
    box(P.plaster, ww + .4, .2, .26, x, y + wh / 2 + .1, F + .13, trim); box(P.plaster, ww + .62, .15, .4, x, y - wh / 2 - .075, F + .2, trim);
    for (const sd of [1, -1]) box(P.plaster, .2, wh, .26, x + sd * (ww / 2 + .1), y, F + .13, trim);
    box(P.wood, .07, wh, .06, x, y, F + .08, dark); box(P.wood, ww, .07, .06, x, y + wh * .12, F + .08, dark);
    if (shut) for (const sd of [1, -1]) box(P.shut, ww * .52, wh + .1, .08, x + sd * (ww / 2 + .24 + ww * .25), y, F + .13, shut, -sd * .2);
    if (rnd() < .4) { box(P.roofs, ww + .36, .3, .38, x, y - wh / 2 - .3, F + .25, hex3('#ffffff')); const kind = rnd() < .5 ? 'lavender' : 'rose'; for (const j of [-.36, 0, .36]) plant(x + j, y - wh / 2 - .2, F + .27, kind, rr(.8, 1.15)); }
  }
  // the door: a planked leaf set back in a stone frame, a worn step, a lantern on a bracket, sometimes an awning
  put(P.wood, new THREE.PlaneGeometry(1.5, 2.8), M4(dx, 1.4, F + .09), hex3(o.doorC || '#ffffff'));
  for (const sd of [1, -1]) box(P.plaster, .24, 3, .36, dx + sd * .87, 1.5, F + .18, trim);
  box(P.plaster, 2.02, .26, .4, dx, 3.02, F + .2, trim); box(P.walls, 2.2, .22, .8, dx, .11, F + .4, hex3('#b8b4c4'));
  const ls = rnd() < .5 ? 1 : -1, lx = clamp(dx + ls * 1.5, -w / 2 + .3, w / 2 - .3);
  box(P.wood, .07, .07, .5, lx, 3.3, F + .25, dark); box(P.wood, .34, .08, .34, lx, 3.27, F + .5, dark); box(P.lant, .26, .4, .26, lx, 3.03, F + .5, [1, 1, 1]);
  if (!o.shop && rnd() < .28 && P.awn) box(P.awn, 2.7, .08, 1.35, dx, 3.55, F + .66, hex3(pick(['#ffffff', '#ffd8c8', '#d8e8ff', '#ffe8b0'])), 0, .42);
  { const sd = rnd() < .5 ? 1 : -1, bx = clamp(dx + sd * rr(3.0, 3.8), -w / 2 + 1, w / 2 - 1), pick3 = rnd(), wc2 = hex3('#ffffff');
    if (!o.shop && Math.abs(bx - dx) > 2.4) {
      if (pick3 < .28) { box(P.wood, 1.7, .09, .5, bx, .62, F + .55, wc2); box(P.wood, 1.7, .5, .07, bx, .98, F + .34, wc2, 0, -.12); for (const q of [-.7, .7]) box(P.wood, .08, .62, .44, bx + q, .31, F + .55, wc2); }   // a bench
      else if (pick3 < .5) { put(P.wood, new THREE.CylinderGeometry(.4, .34, .95, 12), M4(bx, .48, F + .6), wc2); for (const y of [.2, .76]) put(P.walls, new THREE.TorusGeometry(.4, .03, 4, 14), M4(bx, y, F + .6, Math.PI / 2), hex3('#4a4a5a')); if (rnd() < .5) plant(bx, .95, F + .6, 'rose', 1.2); } // a barrel, sometimes planted
      else if (pick3 < .64) { box(P.wood, .8, .6, .7, bx, .3, F + .62, wc2, .2); box(P.wood, .6, .5, .55, bx + .1, .85, F + .6, wc2, -.3); }                                    // crates
    } }
  for (const sd of [1, -1]) if (rnd() < .7) { const px = clamp(dx + sd * rr(1.5, 2.2), -w / 2 + .5, w / 2 - .5); put(P.roofs, new THREE.CylinderGeometry(.34, .24, .55, 9), M4(px, .28, F + .62), hex3('#ffffff')); plant(px, .5, F + .62, rnd() < .65 ? 'lavender' : 'rose', rr(1.3, 1.8)); }
  return P;
}
const liveSigns = new Set(); // the signs in the current painting: repainted when the language changes
function shopSign(def) { // painted name-board and a round hanging sign with the shop's emblem
  const col = def.color || '#2f6fd0', band = mkCanvas(640, 128), c = band.getContext('2d');
  const paintBand = () => {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 640, 128);
  c.fillStyle = col; c.fillRect(0, 0, 640, 128); c.strokeStyle = '#f6dc8a'; c.lineWidth = 8; c.strokeRect(8, 8, 624, 112);
  rs = 91; c.lineCap = 'round'; for (let k = 0; k < 90; k++) brush(c, rr(12, 628), rr(12, 116), rr(-.3, .3), rr(20, 50), rr(4, 8), 'rgba(255,255,255,.07)');
  c.fillStyle = '#fff6da'; c.textAlign = 'center'; c.textBaseline = 'middle'; const nm = def.name[lang] || def.name.zh; let fs = 70; c.font = `700 ${fs}px "Songti SC", "Noto Serif SC", Georgia, serif`; while (c.measureText(nm).width > (def.rent ? 470 : 560) && fs > 30) { fs -= 4; c.font = `700 ${fs}px "Songti SC", "Noto Serif SC", Georgia, serif`; } c.fillText(nm, def.rent ? 290 : 320, 68);
  if (def.rent) { c.save(); c.translate(578, 64); c.fillStyle = '#b8302a'; c.beginPath(); c.arc(0, 0, 46, 0, TAU); c.fill(); c.strokeStyle = '#f6dc8a'; c.lineWidth = 4; c.stroke(); c.rotate(-.18); c.fillStyle = '#fff6da'; c.font = `700 ${lang === 'zh' ? 30 : 22}px "Songti SC", "Noto Serif SC", Georgia, serif`; c.fillText(lang === 'zh' ? '招租' : 'TO LET', 0, 2); c.restore(); }
  };
  paintBand();
  const ic = mkCanvas(128, 128), d = ic.getContext('2d'); d.fillStyle = '#fff6da'; d.fillRect(0, 0, 128, 128); d.strokeStyle = col; d.lineWidth = 10; d.strokeRect(5, 5, 118, 118); d.font = '76px serif'; d.textAlign = 'center'; d.textBaseline = 'middle'; d.fillText(def.icon || '★', 64, 70);
  const out = { band: texFrom(band), icon: texFrom(ic), repaint: () => { const keep = rs; paintBand(); rs = keep; out.band.needsUpdate = true; } }; // the brush strokes reseed the shared random stream: put it back so nothing else shifts
  liveSigns.add(out);
  if (def.img) { const im = new Image(); im.onload = () => { d.fillStyle = '#fff6da'; d.fillRect(0, 0, 128, 128); d.save(); d.beginPath(); d.roundRect(14, 14, 100, 100, 22); d.clip(); d.drawImage(im, 14, 14, 100, 100); d.restore(); d.strokeStyle = col; d.lineWidth = 10; d.strokeRect(5, 5, 118, 118); out.icon.needsUpdate = true; }; im.src = def.img; }
  return out;
}
function planVillage() {
  const lanes = [], mk = (n, f) => { const a = []; for (let k = 0; k <= n; k++) a.push(f(k / n)); return a; };
  const R0 = 40, PITCH = 31 / TAU, TURNS = 4.25, spiralR = (th) => R0 + PITCH * th;
  { const pts = []; let th = 0; while (th < TURNS * TAU) { const r = spiralR(th); pts.push([Math.cos(th) * r, Math.sin(th) * r]); th += 3.6 / r; } lanes.push(pts); }
  for (let k = 0; k < 6; k++) { const a0 = k / 6 * TAU + .5; lanes.push(mk(34, (q) => { const r = 30 + q * 148, a = a0 + Math.sin(q * 3 + k) * .1; return [Math.cos(a) * r, Math.sin(a) * r]; })); }
  const C = 2, ON = 320, occ = new Uint8Array(ON * ON);
  const oi = (x, z) => { const i = Math.floor((x + 320) / C), j = Math.floor((z + 320) / C); return i < 0 || j < 0 || i >= ON || j >= ON ? -1 : j * ON + i; };
  const occAt = (x, z) => { const k = oi(x, z); return k < 0 ? 0 : occ[k]; };
  const stamp = (x, z, r, v) => { const n = Math.ceil(r / C); for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) { if (Math.hypot(di * C, dj * C) > r) continue; const k = oi(x + di * C, z + dj * C); if (k >= 0 && occ[k] < v) occ[k] = v; } };
  for (const L of lanes) for (const [x, z] of L) stamp(x, z, 4.2, 1);
  stamp(0, 0, 33, 1);
  const church = { x: -4, z: 4, r: 19 }; church.yaw = -.6; // the church stands in the middle of the square the street winds out from
  stamp(church.x, church.z, 27, 2);
  const tree = { x: 150, z: -150 }; stamp(tree.x, tree.z, 12, 2);
  const houses = [];
  for (const L of lanes) for (const side of [1, -1]) {
    let dist = 0, next = rr(4, 14);
    for (let k = 1; k < L.length; k++) {
      const [x0, z0] = L[k - 1], [x1, z1] = L[k], seg = Math.hypot(x1 - x0, z1 - z0); dist += seg; if (dist < next) continue;
      const wd = rr(11, 19), dp = rr(8, 10.5), hh = rnd() < .55 ? rr(8.8, 10.8) : rr(5.6, 6.8);
      next = dist + wd + rr(.1, .7); // terraced: wall to wall, so the street is a canyon of lit fronts
      if (rnd() < .03) continue; // a rare gap: someone's garden
      const tx = (x1 - x0) / seg, tz = (z1 - z0) / seg, nx = -tz * side, nz = tx * side;
      const off = 4.7 + dp / 2 + rr(0, .5), x = x1 + nx * off, z = z1 + nz * off, r0 = Math.hypot(x, z);
      if (r0 < 36 || r0 > 196) continue;
      let bad = false;
      for (let a = -1; a <= 1 && !bad; a++) for (let b = -1; b <= 1; b++) if (occAt(x + tx * a * wd * .4 + nx * b * dp * .4, z + tz * a * wd * .4 + nz * b * dp * .4)) { bad = true; break; }
      if (bad) continue;
      for (const q of [-.34, 0, .34]) stamp(x + tx * q * wd, z + tz * q * wd, dp * .5, 2);
      houses.push({ li: lanes.indexOf(L), lk: k, x, z, yaw: Math.atan2(-nx, -nz), w: wd, d: dp, h: hh, plaster: rnd() < .55, rh: rr(2.6, 4.4), wallC: pick(WALLS), roofC: pick(ROOFS), doorC: pick(DOORS), shutC: rnd() < .85 ? pick(['#4f9a8a', '#5a7fd0', '#c85a48', '#6a9a5a', '#3a6ab8', '#8a78c8']) : null, doorX: rr(-1, 1) * (wd / HS / 2 - 1.9), chx: rr(-.3, .3), r: Math.max(wd, dp) * .52 });
    }
  }
  for (let k = 0, n = 0; k < 0 && n < 46; k++) {
    const r0 = rr(40, 215), a = rr(0, TAU), x = Math.cos(a) * r0, z = Math.sin(a) * r0, wd = rr(10, 15), dp = rr(8.5, 11), yaw = rr(0, TAU), tx = Math.cos(yaw), tz = -Math.sin(yaw), nx = Math.sin(yaw), nz = Math.cos(yaw);
    let bad = false;
    for (let i = -1; i <= 1 && !bad; i++) for (let j = -1; j <= 1; j++) if (occAt(x + tx * i * wd * .6 + nx * j * dp * .6, z + tz * i * wd * .6 + nz * j * dp * .6)) { bad = true; break; }
    if (bad) continue;
    stamp(x, z, Math.hypot(wd, dp) / 2 + 2.5, 2); n++;
    const fac = (rnd() * 6) | 0;
    houses.push({ x, z, yaw, w: wd, d: dp, h: clamp(wd / HS * rr(.86, 1.05), 5.6, 10), fac, nF: 1, rh: rr(2.6, 4.4), wallC: FAC_TINT[fac], roofC: pick(ROOFS), doorC: pick(DOORS), shutC: rnd() < .6 ? pick(['#2f6a5a', '#34558f', '#8a3a2a', '#3f6a3a']) : null, doorX: rr(-1, 1) * (wd / HS / 2 - 1.7), chx: rr(-.3, .3), r: Math.max(wd, dp) * .52, infill: true });
  }
  // cottages still waiting for their light: spread as far apart as possible
  const cand = houses.filter((h) => { const r = Math.hypot(h.x, h.z); return !h.infill && r > 50 && r < 190; }), light = [cand[(rnd() * cand.length) | 0]];
  while (light.length < 12 && light.length < cand.length) { let best = null, bd = -1; for (const h of cand) { if (light.includes(h)) continue; let md = 1e9; for (const l of light) md = Math.min(md, Math.hypot(h.x - l.x, h.z - l.z)); if (md > bd) { bd = md; best = h; } } light.push(best); }
  light.forEach((h) => { h.light = true; h.allLit = true; });
  SHOPS.forEach((def, sI) => { // one shop every so often along the long street, the first right by the start
    const want = 14 + sI * 24; let best = null, bd = 1e9;
    for (const h of houses) { if (h.li !== 0 || h.light || h.shop || h.w < 13.5) continue; const d = Math.abs(h.lk - want); if (d < bd) { bd = d; best = h; } }
    if (best) { best.shop = def; best.h = Math.max(best.h, 9.4); best.plaster = true; best.wallC = pick(['#f4ecd8', '#e4e0d4', '#f0d8a0']); best.doorX = 0; best.allLit = true; }
  });
  const orbs = [], lamps = [];
  lanes.forEach((L, li) => {
    for (let k = 2; k < L.length - 1; k += 4) { const [x, z] = L[k]; if (Math.hypot(x, z) > 36) orbs.push([x + rr(-1.4, 1.4), z + rr(-1.4, 1.4)]); }
    for (let k = 6 + li, sd = 1; k < L.length - 1; k += 13, sd = -sd) { const [x0, z0] = L[k - 1], [x1, z1] = L[k], seg = Math.hypot(x1 - x0, z1 - z0) || 1, x = x1 - (z1 - z0) / seg * 4.25 * sd, z = z1 + (x1 - x0) / seg * 4.25 * sd; if (Math.hypot(x, z) > 38) lamps.push({ x, z, k: 0 }); }
  });
  const blocked = (x, z, d) => occAt(x, z) > 0 || occAt(x + d * .35, z) > 0 || occAt(x - d * .35, z) > 0 || occAt(x, z + d * .35) > 0 || occAt(x, z - d * .35) > 0 || houses.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + d * .35) || Math.hypot(x - church.x, z - church.z) < church.r + d * .35;
  return { lanes, houses, light, orbs, lamps, church, tree, occAt, blocked, seats: [] };
}
// Café Terrace at Night (Arles, Place du Forum, 1888): not a winding village but a town square. An open cobbled place, the café's
// yellow wall and awning on one side with its terrace spilling out, tall three- and four-storey houses all round, and on the far side a street
// running off into the dark with a church tower at its end. Streets leave the square straight, and a boulevard rings the old town.
function planCafe() {
  const lanes = [], PX = 36, PZ = 30, RING = 186;
  const line = (pts, step = 3.6) => { const out = []; for (let k = 0; k < pts.length - 1; k++) { const [x0, z0] = pts[k], [x1, z1] = pts[k + 1], d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(d / step)); for (let j = 0; j < n; j++) out.push([lerp(x0, x1, j / n), lerp(z0, z1, j / n)]); } out.push(pts[pts.length - 1]); return out; };
  const arc = (a0, a1, r, step = 3.6) => { const out = [], n = Math.max(2, Math.round(Math.abs(a1 - a0) * r / step)); for (let j = 0; j <= n; j++) { const a = lerp(a0, a1, j / n); out.push([Math.cos(a) * r, Math.sin(a) * r]); } return out; };
  // the main street: up the square past the terrace, out by the north-east street (the one in the painting, running away to the right of the café),
  // then all the way round the boulevard. Shops line it, the demo ride follows it, and the ride begins on it.
  const ne = [[PX * .45, PZ - 4], [PX * .45, -PZ + 2], [PX * .62, -PZ - 14], [PX * .9, -90], [PX * 1.05, -140], [Math.cos(-1.35) * RING, Math.sin(-1.35) * RING]];
  { const a0 = -1.35; lanes.push(line(ne).concat(arc(a0, a0 + TAU * .97, RING).slice(1))); }
  lanes.push(line([[-PX + 2, 4], [-PX - 20, 8], [-100, 2], [-RING, 0]]));                     // west street
  lanes.push(line([[-6, PZ - 2], [-4, PZ + 30], [-14, 110], [-6, RING]]));                    // south street
  lanes.push(line([[PX - 2, 12], [PX + 30, 14], [110, 26], [Math.cos(.14) * RING, Math.sin(.14) * RING]])); // east street
  lanes.push(line([[-PX + 6, -PZ - 4], [-PX - 6, -80], [-70, -128], [Math.cos(-2.1) * RING, Math.sin(-2.1) * RING]])); // a lane behind the café
  // round the square, just in front of the house fronts
  lanes.push(line([[-PX - 1, -PZ + 14], [-PX - 1, PZ + 1], [PX + 1, PZ + 1], [PX + 1, -PZ - 1], [PX * .2, -PZ - 1]]));
  const C = 2, ON = 320, occ = new Uint8Array(ON * ON);
  const oi = (x, z) => { const i = Math.floor((x + 320) / C), j = Math.floor((z + 320) / C); return i < 0 || j < 0 || i >= ON || j >= ON ? -1 : j * ON + i; };
  const occAt = (x, z) => { const k = oi(x, z); return k < 0 ? 0 : occ[k]; };
  const stamp = (x, z, r, v) => { const n = Math.ceil(r / C); for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) { if (Math.hypot(di * C, dj * C) > r) continue; const k = oi(x + di * C, z + dj * C); if (k >= 0 && occ[k] < v) occ[k] = v; } };
  for (const L of lanes) for (const [x, z] of L) stamp(x, z, 4.2, 1);
  for (let x = -PX; x <= PX; x += 2) for (let z = -PZ; z <= PZ; z += 2) stamp(x, z, 2, 1);   // the square stays open
  // the café: its long yellow side on the north of the square, the terrace in front of it under the awning
  const cafe = { x: -PX * .45, z: -PZ - 8.5, w: 34, d: 14, yaw: 0, terrace: [-PX * .45, -PZ + 7] };
  stamp(cafe.x, cafe.z, 19, 2); for (let x = -34; x <= -2; x += 2) for (let z = -PZ; z <= -PZ + 15; z += 2) stamp(x, z, 2, 2);
  const church = { x: Math.cos(-1.35) * (RING + 34), z: Math.sin(-1.35) * (RING + 34), r: 8, yaw: 0, towerOnly: true }; stamp(church.x, church.z, 12, 2);
  const tree = { x: 210, z: 150 }; stamp(tree.x, tree.z, 12, 2);
  const houses = [];
  lanes.forEach((L, li) => { for (const side of [1, -1]) {
    let dist = 0, next = rr(3, 9);
    for (let k = 1; k < L.length; k++) {
      const [x0, z0] = L[k - 1], [x1, z1] = L[k], seg = Math.hypot(x1 - x0, z1 - z0); dist += seg; if (dist < next) continue;
      const wd = rr(10, 14.5), dp = rr(9, 11), storeys = rnd() < .45 ? 4 : 3, hh = storeys === 4 ? rr(14.4, 15.6) : rr(11, 12.2);
      next = dist + wd + rr(.05, .4);
      const tx = (x1 - x0) / seg, tz = (z1 - z0) / seg, nx = -tz * side, nz = tx * side;
      const off = 4.6 + dp / 2 + rr(0, .4), x = x1 + nx * off, z = z1 + nz * off, r0 = Math.hypot(x, z);
      if (r0 > 214) continue;
      let bad = false;
      for (let a = -1; a <= 1 && !bad; a++) for (let b = -1; b <= 1; b++) if (occAt(x + tx * a * wd * .4 + nx * b * dp * .4, z + tz * a * wd * .4 + nz * b * dp * .4)) { bad = true; break; }
      if (bad) continue;
      for (const q of [-.34, 0, .34]) stamp(x + tx * q * wd, z + tz * q * wd, dp * .5, 2);
      const rows = storeys === 4 ? [hh * .17, hh * .4, hh * .62, hh * .84] : [hh * .2, hh * .5, hh * .79];
      houses.push({ li, lk: k, sq: li === 5, x, z, yaw: Math.atan2(-nx, -nz), w: wd, d: dp, h: hh, rows, plaster: rnd() < .7, rh: rr(1.6, 2.6), wallC: pick(['#f0dca0', '#e8c890', '#d8cce0', '#b8c4e0', '#c8d0b0', '#e4d4b8', '#a8b4d8', '#e8bfa0']), roofC: pick(['#b07a6a', '#9a6a5a', '#8a6a7a', '#7a7aa8']), doorC: pick(DOORS), shutC: pick(['#3f7a5a', '#4a6aa8', '#2f5a8a', '#5a8a6a', '#6a5a9a']), doorX: rr(-1, 1) * (wd / HS / 2 - 1.9), chx: rr(-.3, .3), r: Math.max(wd, dp) * .52 });
    }
  } });
  const cand = houses.filter((h) => { const r = Math.hypot(h.x, h.z); return !h.sq && r > 60 && r < 200; }), light = [cand[(rnd() * cand.length) | 0]];
  while (light.length < 12 && light.length < cand.length) { let best = null, bd = -1; for (const h of cand) { if (light.includes(h)) continue; let md = 1e9; for (const l of light) md = Math.min(md, Math.hypot(h.x - l.x, h.z - l.z)); if (md > bd) { bd = md; best = h; } } light.push(best); }
  light.forEach((h) => { h.light = true; h.allLit = true; });
  { // shops: the fronts round the square first, then along the main street
    const free = (h) => !h.light && !h.shop && h.w >= 12;
    const sqFronts = houses.filter((h) => h.sq && free(h)).sort((a, b) => a.lk - b.lk);
    SHOPS.forEach((def, sI) => { let best = sqFronts.shift();
      if (!best) { const want = 40 + sI * 30; let bd = 1e9; for (const h of houses) { if (h.li !== 0 || !free(h)) continue; const d = Math.abs(h.lk - want); if (d < bd) { bd = d; best = h; } } }
      if (best) { best.shop = def; best.plaster = true; best.wallC = pick(['#f4ecd8', '#f0d8a0', '#e8d0a8']); best.doorX = 0; best.allLit = true; } });
  }
  const orbs = [], lamps = [];
  lanes.forEach((L, li) => {
    for (let k = 2; k < L.length - 1; k += 4) { const [x, z] = L[k]; if (Math.abs(x) > PX + 4 || Math.abs(z) > PZ + 4) orbs.push([x + rr(-1.4, 1.4), z + rr(-1.4, 1.4)]); }
    for (let k = 6 + li, sd = 1; k < L.length - 1; k += 11, sd = -sd) { const [x0, z0] = L[k - 1], [x1, z1] = L[k], seg = Math.hypot(x1 - x0, z1 - z0) || 1, x = x1 - (z1 - z0) / seg * 4.25 * sd, z = z1 + (x1 - x0) / seg * 4.25 * sd; if (Math.abs(x) > PX - 2 || Math.abs(z) > PZ - 2) lamps.push({ x, z, k: 0 }); }
  });
  for (const [x, z] of [[-6, 6], [14, -12], [22, 18], [-26, 22], [4, -22]]) orbs.push([x, z]); // a little starlight in the square itself
  const blocked = (x, z, d) => occAt(x, z) > 0 || occAt(x + d * .35, z) > 0 || occAt(x - d * .35, z) > 0 || occAt(x, z + d * .35) > 0 || occAt(x, z - d * .35) > 0 || houses.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + d * .35);
  const L0 = lanes[0], mid = L0[Math.round(ne.length > 0 ? 40 : 0)];
  const spots = { start: [L0[4][0] + 5, L0[4][1] - 3, 0], terrace: [cafe.terrace[0] + 15, cafe.terrace[1] + 8, 0], street: [mid[0] + 5, mid[1], 0], tower: [church.x - 6, church.z + 22, 0], square: [-20, 22, 0], sky: [0, -10, 70] };
  return { lanes, houses, light, orbs, lamps, church, tree, occAt, blocked, seats: [], plaza: { PX, PZ }, cafe, spots, portal: [18, 14] }; // the golden frame: in the open square, well clear of the terrace
}
// faces: eight expressions painted on one sheet (4 x 2). Each head wears a curved patch of it and can change expression.
const FACE = { smile: 0, grin: 1, laugh: 2, gasp: 3, blink: 4, talk: 5, content: 6, calm: 7 };
function faceSheet() {
  const C = 128, cv = mkCanvas(C * 4, C * 2), c = cv.getContext('2d'); c.lineCap = 'round'; c.lineJoin = 'round';
  const eye = (x, y, open, look = 0) => {
    if (open <= 0) { c.strokeStyle = '#2a1a14'; c.lineWidth = 5; c.beginPath(); if (open < 0) { c.moveTo(x - 11, y + 3); c.quadraticCurveTo(x, y - 9, x + 11, y + 3); } else { c.moveTo(x - 11, y); c.quadraticCurveTo(x, y + 6, x + 11, y); } c.stroke(); return; }
    c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(x, y, 11, 11 * open, 0, 0, TAU); c.fill(); c.strokeStyle = '#3a2418'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#3a2a5a'; c.beginPath(); c.arc(x + look, y + 1, 6.2 * Math.min(1, open + .15), 0, TAU); c.fill(); c.fillStyle = '#141018'; c.beginPath(); c.arc(x + look, y + 1, 3.2, 0, TAU); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x + look - 2.5, y - 2.5, 2.2, 0, TAU); c.fill();
    c.strokeStyle = '#2a1a14'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x - 12, y - 6 * open); c.quadraticCurveTo(x, y - 14 * open - 2, x + 12, y - 6 * open); c.stroke(); // upper lid
  };
  const brow = (x, y, tilt, lift) => { c.strokeStyle = '#4a2c1a'; c.lineWidth = 5.5; c.beginPath(); c.moveTo(x - 12, y - lift + tilt * 4); c.quadraticCurveTo(x, y - lift - 5, x + 12, y - lift - tilt * 4); c.stroke(); };
  const blush = (x, y) => { const g = c.createRadialGradient(x, y, 1, x, y, 15); g.addColorStop(0, 'rgba(240,110,100,.5)'); g.addColorStop(1, 'rgba(240,110,100,0)'); c.fillStyle = g; c.fillRect(x - 16, y - 16, 32, 32); };
  const draw = (i, f) => { c.save(); c.translate((i % 4) * C, Math.floor(i / 4) * C); blush(30, 78); blush(98, 78); c.strokeStyle = 'rgba(150,90,60,.55)'; c.lineWidth = 3; c.beginPath(); c.moveTo(61, 62); c.quadraticCurveTo(57, 74, 66, 76); c.stroke(); f(); c.restore(); };
  const mouth = (kind) => {
    c.strokeStyle = '#7a2a22'; c.lineWidth = 4.5;
    if (kind === 'smile') { c.beginPath(); c.moveTo(48, 92); c.quadraticCurveTo(64, 104, 80, 92); c.stroke(); }
    else if (kind === 'grin') { c.fillStyle = '#7a2a22'; c.beginPath(); c.moveTo(44, 89); c.quadraticCurveTo(64, 114, 84, 89); c.quadraticCurveTo(64, 96, 44, 89); c.fill(); c.fillStyle = '#fffaf0'; c.fillRect(54, 91, 20, 4); }
    else if (kind === 'laugh') { c.fillStyle = '#6a1e1e'; c.beginPath(); c.moveTo(44, 87); c.quadraticCurveTo(64, 122, 84, 87); c.closePath(); c.fill(); c.fillStyle = '#fffaf0'; c.fillRect(52, 88, 24, 5); c.fillStyle = '#e06a6a'; c.beginPath(); c.ellipse(64, 106, 9, 5, 0, 0, TAU); c.fill(); }
    else if (kind === 'o') { c.fillStyle = '#6a1e1e'; c.beginPath(); c.ellipse(64, 98, 8, 11, 0, 0, TAU); c.fill(); }
    else if (kind === 'talk') { c.fillStyle = '#6a1e1e'; c.beginPath(); c.ellipse(64, 96, 10, 6, 0, 0, TAU); c.fill(); c.fillStyle = '#fffaf0'; c.fillRect(57, 91, 14, 3); }
    else { c.beginPath(); c.moveTo(52, 95); c.quadraticCurveTo(64, 98, 76, 95); c.stroke(); }
  };
  draw(0, () => { brow(40, 34, .2, 0); brow(88, 34, -.2, 0); eye(40, 54, 1); eye(88, 54, 1); mouth('smile'); });
  draw(1, () => { brow(40, 32, .1, 4); brow(88, 32, -.1, 4); eye(40, 54, 1); eye(88, 54, 1); mouth('grin'); });
  draw(2, () => { brow(40, 32, .2, 5); brow(88, 32, -.2, 5); eye(40, 56, -1); eye(88, 56, -1); mouth('laugh'); });
  draw(3, () => { brow(40, 30, -.5, 8); brow(88, 30, .5, 8); eye(40, 54, 1.2); eye(88, 54, 1.2); mouth('o'); });
  draw(4, () => { brow(40, 36, .2, 0); brow(88, 36, -.2, 0); eye(40, 56, 0); eye(88, 56, 0); mouth('smile'); });
  draw(5, () => { brow(40, 33, .3, 2); brow(88, 33, -.1, 3); eye(40, 54, 1, 2); eye(88, 54, 1, 2); mouth('talk'); });
  draw(6, () => { brow(40, 36, .1, 0); brow(88, 36, -.1, 0); eye(40, 56, -1); eye(88, 56, -1); mouth('smile'); });
  draw(7, () => { brow(40, 35, -.1, 0); brow(88, 35, .1, 0); eye(40, 55, .8, -2); eye(88, 55, .8, -2); mouth('calm'); });
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
let faceMat = null, faceBase = null;
function addFace(g, start) { // a curved patch over the front of the head; setFace() slides it to another expression on the sheet
  if (!faceMat) { faceMat = paintable(new THREE.MeshLambertMaterial({ map: faceSheet(), transparent: true, alphaTest: .08, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); faceBase = new THREE.SphereGeometry(.1535, 14, 10, Math.PI / 2 - .92, 1.84, Math.PI * .27, Math.PI * .5); }
  const geo = faceBase.clone(), m = new THREE.Mesh(geo, faceMat); m.position.set(0, 1.66, .01); m.renderOrder = 1; g.add(m);
  const base = Float32Array.from(faceBase.attributes.uv.array), uv = geo.attributes.uv;
  const set = (i) => { if (set.cur === i) return; set.cur = i; const ox = (i % 4) / 4, oy = 1 - (Math.floor(i / 4) + 1) / 2; for (let k = 0; k < uv.count; k++) uv.setXY(k, ox + (1 - base[k * 2]) * .25, oy + base[k * 2 + 1] * .5); uv.needsUpdate = true; };
  set(start); return set;
}
// ------------------------------------------------------------------ townsfolk
// People of the town, built with the same care as the rider: proper limbs that swing, faces, hats, shawls, aprons,
// baskets. Strollers along the lanes, neighbours talking under the lamps, cats on the steps.
const NPC_S = 1.67; // a standing townsperson is as tall as Vincent seated on his bicycle (rider ≈ 3.2 units, NPC ≈ 3.2–3.9 with hats)
function npcParts(kind, vincent) {
  const body = [], skin = hex3(vincent ? '#f1c9a0' : pick(['#f1c9a0', '#e8b890', '#f4d2b0', '#d8a47c'])), add = (g, m, c, list = body) => list.push([g, m, c]);
  const hairC = hex3(vincent ? '#d2601c' : pick(['#4a3020', '#2a2018', '#a86a2a', '#7a2a1a', '#c8c0b8', '#8a5a2a']));
  const coat = vincent ? hex3('#3560c4') : hex3(pick(kind === 'woman' ? ['#b8473a', '#3f7a8a', '#c9a23a', '#6a4a8a', '#2f6a5a', '#d0806a', '#4a6ab8'] : ['#2f4a8a', '#6a4a30', '#3a5a4a', '#7a3a3a', '#44506a', '#8a6a3a', '#3a3a4a']));
  const dark = coat.map((v) => v * .62), light = coat.map((v) => Math.min(1, v * 1.25 + .05));
  // head: face with eyes, nose and brows
  add(new THREE.SphereGeometry(.15, 16, 12), M4(0, 1.66, .01), skin); add(new THREE.CylinderGeometry(.06, .07, .1, 8), M4(0, 1.5, 0), skin);
  add(new THREE.SphereGeometry(.022, 6, 5), M4(0, 1.648, .156), skin.map((v) => v * .96));
  for (const sx of [1, -1]) add(new THREE.SphereGeometry(.03, 6, 5), M4(sx * .148, 1.66, 0), skin);
  const arms = [[], []], legs = [[], []], fore = [[], []], shin = [[], []];
  if (kind === 'woman') {
    const sk = [[.0, 1.02], [.15, 1.02], [.2, .9], [.3, .6], [.4, .3], [.47, .06], [.44, .0]].map(([r, y]) => new THREE.Vector2(r, y));
    add(new THREE.LatheGeometry(sk, 18), null, coat);                                                   // bell skirt
    add(new THREE.CylinderGeometry(.455, .47, .07, 18, 1, true), M4(0, .16, 0), light);                  // band near the hem
    add(new THREE.CylinderGeometry(.22, .44, .9, 12, 1, true, -.55, 1.1), M4(0, .5, .012), hex3('#f2ece0')); // apron
    add(new THREE.CapsuleGeometry(.15, .26, 4, 12), M4(0, 1.22, 0), dark);                              // bodice
    add(new THREE.SphereGeometry(.21, 14, 10), M4(0, 1.36, -.01, 0, 0, 0, 1, .5), hex3(pick(['#f0e6d0', '#d8c8e8', '#f2d8b0', '#c8e0d8']))); // shawl
    add(new THREE.ConeGeometry(.16, .3, 4), M4(0, 1.2, -.13, .25, Math.PI / 4), hex3('#f0e6d0'));
    add(new THREE.SphereGeometry(.16, 14, 10), M4(0, 1.69, -.035), hairC); add(new THREE.SphereGeometry(.075, 8, 6), M4(0, 1.74, -.17), hairC);
    const r = rnd();
    if (r < .45) { add(new THREE.CylinderGeometry(.3, .33, .025, 18), M4(0, 1.8, 0, .12), hex3('#f0cf62')); add(new THREE.SphereGeometry(.14, 12, 8, 0, TAU, 0, Math.PI / 2), M4(0, 1.8, 0, .12, 0, 0, 1, .7), hex3('#f0cf62')); add(new THREE.CylinderGeometry(.143, .143, .04, 12), M4(0, 1.83, 0, .12), hex3(pick(['#b8473a', '#3f7a8a', '#6a4a8a']))); }
    else if (r < .75) add(new THREE.SphereGeometry(.17, 12, 8, 0, TAU, 0, Math.PI * .55), M4(0, 1.7, -.02, -.25), hex3('#f4f0e6'));  // white cap
    for (const s of [0, 1]) { const A = arms[s], F2 = fore[s]; add(new THREE.SphereGeometry(.09, 12, 10), M4(0, 0, 0), dark, A); add(new THREE.CapsuleGeometry(.054, .24, 4, 10), M4(0, -.17, 0), dark, A);            // puffed sleeve to the elbow
      add(new THREE.SphereGeometry(.05, 10, 8), M4(0, 0, 0), skin, F2); add(new THREE.CapsuleGeometry(.042, .22, 4, 10), M4(0, -.15, 0), skin, F2); add(new THREE.SphereGeometry(.052, 10, 8), M4(0, -.31, 0), skin, F2); } // bare forearm and hand
    if (rnd() < .6) { const A = fore[0]; add(new THREE.CylinderGeometry(.17, .13, .17, 10, 1, true), M4(.02, -.47, .04), hex3('#b07a32'), A); add(new THREE.TorusGeometry(.15, .015, 4, 10, Math.PI), M4(.02, -.39, .04), hex3('#8a5a22'), A); for (let k = 0; k < 5; k++) add(new THREE.SphereGeometry(.05, 6, 5), M4(.02 + rr(-.09, .09), -.39, .04 + rr(-.09, .09)), hex3(pick(['#e0502a', '#f2c230', '#ff8aa0', '#f4f0e6', '#6a9a3a'])), A); }
  } else {
    add(new THREE.CapsuleGeometry(.19, .4, 4, 12), M4(0, 1.2, 0, 0, 0, 0, 1, 1), coat);                   // jacket
    add(new THREE.SphereGeometry(.24, 12, 8), M4(0, 1.4, 0, 0, 0, 0, 1, .5), coat);                      // shoulders
    add(new THREE.CylinderGeometry(.2, .23, .26, 12), M4(0, .9, 0), dark);                               // jacket skirt
    add(new THREE.TorusGeometry(.085, .035, 5, 10), M4(0, 1.5, .02, Math.PI / 2), hex3(pick(['#c8442a', '#f2c230', '#f4f0e6', '#2fa08c'])));   // neckerchief
    for (let k = 0; k < 3; k++) add(new THREE.SphereGeometry(.016, 5, 4), M4(0, 1.36 - k * .13, .192), hex3('#e8d8a0'));                       // buttons
    add(new THREE.SphereGeometry(.158, 14, 10), M4(0, 1.69, -.03), hairC);
    if (vincent || rnd() < .55) { add(new THREE.SphereGeometry(.13, 10, 8, 0, TAU, Math.PI * .5, Math.PI * .5), M4(0, 1.64, .035), hairC); }
    const r = vincent ? .9 : rnd();
    if (vincent) { add(new THREE.BoxGeometry(.5, .4, .04), M4(0, 1.2, -.24, .1), hex3('#efe6d2')); for (const q of [-.12, 0, .12]) add(new THREE.CylinderGeometry(.018, .018, .8, 5), M4(q, 1.3, -.2, .1), hex3('#a8733a')); }
    if (r < .35) { add(new THREE.CylinderGeometry(.26, .26, .025, 16), M4(0, 1.8, 0), hex3('#2a2430')); add(new THREE.CylinderGeometry(.14, .155, .2, 12), M4(0, 1.9, 0), hex3('#2a2430')); add(new THREE.CylinderGeometry(.158, .158, .04, 12), M4(0, 1.83, 0), hex3('#6a4426')); }
    else if (r < .7) { add(new THREE.SphereGeometry(.17, 12, 8, 0, TAU, 0, Math.PI * .5), M4(0, 1.74, -.01, -.1, 0, 0, 1, .62), dark); add(new THREE.CylinderGeometry(.1, .12, .02, 10, 1, false, 0, Math.PI), M4(0, 1.75, .13, 0, -Math.PI / 2), dark); }
    else { add(new THREE.CylinderGeometry(.29, .31, .025, 16), M4(0, 1.8, 0, .08), hex3('#e8c860')); add(new THREE.SphereGeometry(.14, 12, 8, 0, TAU, 0, Math.PI / 2), M4(0, 1.8, 0, .08, 0, 0, 1, .75), hex3('#e8c860')); }
    const tr = hex3(pick(['#4a4438', '#3a3a4a', '#5a4a30', '#54463a']));
    for (const s of [0, 1]) { const A = arms[s], F2 = fore[s], L = legs[s], S2 = shin[s];
      add(new THREE.SphereGeometry(.095, 12, 10), M4(0, 0, 0), coat, A); add(new THREE.CapsuleGeometry(.062, .24, 4, 10), M4(0, -.17, 0), coat, A);                      // shoulder and upper sleeve
      add(new THREE.SphereGeometry(.064, 10, 8), M4(0, 0, 0), coat, F2); add(new THREE.CapsuleGeometry(.054, .22, 4, 10), M4(0, -.15, 0), coat, F2); add(new THREE.CylinderGeometry(.058, .058, .04, 10), M4(0, -.27, 0), hex3('#e8e2d2'), F2); add(new THREE.SphereGeometry(.056, 10, 8), M4(0, -.33, 0), skin, F2); // elbow, forearm, cuff, hand
      add(new THREE.SphereGeometry(.09, 12, 10), M4(0, 0, 0), tr, L); add(new THREE.CapsuleGeometry(.082, .26, 4, 10), M4(0, -.2, 0), tr, L);                                // hip and thigh
      add(new THREE.SphereGeometry(.075, 10, 8), M4(0, 0, 0), tr, S2); add(new THREE.CapsuleGeometry(.066, .26, 4, 10), M4(0, -.19, 0), tr, S2); add(new THREE.CapsuleGeometry(.062, .15, 4, 8), M4(0, -.4, .055, Math.PI / 2), hex3('#3a2418'), S2); } // knee, shin, boot
    if (!vincent && rnd() < .35) { const A = arms[1]; add(new THREE.CylinderGeometry(.035, .03, .7, 6), M4(.03, -.3, .2, 1.25), hex3('#d8a860'), A); } // a baguette under the arm
  }
  return { body: mergeGeos(body), arms: arms.map((a) => mergeGeos(a)), fore: fore.map((a) => mergeGeos(a)), legs: legs.map((l) => (l.length ? mergeGeos(l) : null)), shin: shin.map((l) => (l.length ? mergeGeos(l) : null)) };
}
// hang the limbs on a body: each is a shoulder/hip pivot carrying an elbow/knee pivot (.j), so they bend like limbs
function rigFigure(g, p, mat, kind) {
  const limb = (up, low, x, y, jy) => { const root = new THREE.Group(); root.position.set(x, y, 0); root.add(new THREE.Mesh(up, mat)); const j = new THREE.Group(); j.position.y = jy; j.add(new THREE.Mesh(low, mat)); root.add(j); root.j = j; g.add(root); return root; };
  const arms = p.arms.map((geo, s) => { const a = limb(geo, p.fore[s], (s ? -1 : 1) * (kind === 'woman' ? .215 : .262), 1.4, -.33); a.rotation.z = (s ? -1 : 1) * .07; return a; });
  const legs = p.legs[0] ? p.legs.map((geo, s) => limb(geo, p.shin[s], (s ? -1 : 1) * .1, .86, -.38)) : null;
  return { arms, legs };
}
// speech tags: small paper labels that float over a head for a moment
const bubbles = { pool: [], live: [] };
function bubble(n, text, dur = 2.2) {
  if (!text) return; const root = $('#bubbles'); if (!root) return;
  let b = bubbles.live.find((x) => x.n === n);
  if (!b) { if (bubbles.live.length >= 7) return; const el2 = bubbles.pool.pop() || root.appendChild(document.createElement('div')); el2.className = 'npc-bubble'; b = { n, el: el2 }; bubbles.live.push(b); }
  b.el.textContent = text; b.t = dur; b.el.style.display = 'block';
}
const bubV = new THREE.Vector3();
function updateBubbles(dt) {
  for (let i = bubbles.live.length - 1; i >= 0; i--) {
    const b = bubbles.live[i]; b.t -= dt;
    bubV.copy(b.n.g.position); bubV.y += 2.15 * b.n.g.scale.y; bubV.project(camera);
    const vis = b.t > 0 && bubV.z < 1 && Math.abs(bubV.x) < 1.05 && Math.abs(bubV.y) < 1.05 && state === 'play' && b.n.g.visible;
    if (b.t <= 0) { b.el.style.display = 'none'; bubbles.pool.push(b.el); bubbles.live.splice(i, 1); continue; }
    b.el.style.opacity = vis ? Math.min(1, b.t * 3) : 0;
    b.el.style.transform = `translate(-50%, -100%) translate(${((bubV.x * .5 + .5) * window.innerWidth).toFixed(1)}px, ${((-bubV.y * .5 + .5) * window.innerHeight).toFixed(1)}px)`;
  }
}
const WALL_GAP = 1.35; // how far the bike's middle stays from a house wall: the hat brim and handlebars must not sink into the plaster
const ROAD_LIFT = .19;
const roadY = (x, z) => height(x, z) + ROAD_LIFT;
// ---- sculpted townsfolk: low-poly figures (designed in the same style as Vincent, modelled with Hunyuan 3D, rigged by scripts/rider-model/skinnpc.mjs)
// take the place of the hand-built ones kind by kind as their models arrive. Everything the townsfolk do was written for the hand-built limbs
// (a shoulder or hip pivot with an elbow or knee pivot .j under it), so each bone is given the same handles: the behaviour code does not change.
// dyes: the same figure in other cloth. Only pixels in the model's own cloth hues (dyeFrom, degrees) are re-dyed [to hue, saturation ×, lightness ×]; faces, hands and trims stay as painted
const NPC_MODELS = { man: { url: 'assets/models/npc-man.glb?v=1', k: 1.75, legs: true, dyeFrom: [200, 290], dyes: [[24, .8, .8], [150, .7, .75], [345, .85, .8], [212, .55, 1.25]] },
  woman: { url: 'assets/models/npc-woman.glb?v=1', k: 1.75, legs: false, dyeFrom: [318, 14, .6], dyes: [[214, .85, .95], [168, .7, .85], [42, .95, 1.15], [272, .7, .9]] },
  farmer: { url: 'assets/models/npc-farmer.glb?v=1', k: 1.78, legs: true, dyeFrom: [200, 265], dyes: [[100, .55, .9], [8, .6, .85], [40, .35, 1.25], [180, .6, .8]] },
  kid: { url: 'assets/models/npc-kid.glb?v=1', k: 1.8, legs: false, dyeFrom: [34, 62, .62], dyes: [[212, .8, .9], [350, .8, .85], [140, .6, .8], [275, .55, .95]] } }; // the children: one girl in a pinafore and sabots, braids tied in red; her dress is re-dyed, apron and shawl stay. The farmer (straw hat, smock, sabots) works the fields and comes into town too; his smock is re-dyed, his hat and trousers stay
function dyeTexture(map, from, [toHue, sMul, lMul]) {
  const im = map.image, cv = mkCanvas(im.width, im.height), c = cv.getContext('2d'); c.drawImage(im, 0, 0); const id = c.getImageData(0, 0, cv.width, cv.height), d = id.data;
  for (let o = 0; o < d.length; o += 4) { const r = d[o] / 255, g = d[o + 1] / 255, b = d[o + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dl = mx - mn; if (dl < .04) continue;
    let h = mx === r ? ((g - b) / dl) % 6 : mx === g ? (b - r) / dl + 2 : (r - g) / dl + 4; h = (h * 60 + 360) % 360; if (from[0] <= from[1] ? (h < from[0] || h > from[1]) : (h < from[0] && h > from[1])) continue; if (from[2] && l > from[2]) continue; // from: [hue from, hue to (may wrap past 360), brightest lightness to dye]: skin is lighter than cloth
    const sat = dl / (1 - Math.abs(2 * l - 1) || 1), S = clamp(sat * sMul, 0, 1), L = clamp(l * lMul, 0, 1), C = (1 - Math.abs(2 * L - 1)) * S, hh = toHue / 60, X = C * (1 - Math.abs(hh % 2 - 1)), m = L - C / 2;
    const [r2, g2, b2] = hh < 1 ? [C, X, 0] : hh < 2 ? [X, C, 0] : hh < 3 ? [0, C, X] : hh < 4 ? [0, X, C] : hh < 5 ? [X, 0, C] : [C, 0, X]; d[o] = (r2 + m) * 255; d[o + 1] = (g2 + m) * 255; d[o + 2] = (b2 + m) * 255; }
  c.putImageData(id, 0, 0); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = map.colorSpace; tx.flipY = map.flipY; tx.wrapS = map.wrapS; tx.wrapT = map.wrapT; tx.anisotropy = 4; return tx;
}
const npcKit = {};
let npcReady = null, npcSettled = false; // settled: every figure has arrived or been given up
function loadNpcModels() {
  if (npcReady) return npcReady;
  npcReady = (async () => { try {
    const [{ GLTFLoader }, SU] = await Promise.all([import('./vendor/GLTFLoader.js'), import('./vendor/SkeletonUtils.js')]);
    await Promise.all(Object.entries(NPC_MODELS).map(async ([kind, M]) => { try {
      const gltf = await new GLTFLoader().loadAsync(M.url); let mesh = null; const names = new Set(); gltf.scene.traverse((o) => { if (o.isBone) names.add(o.name); if (o.isSkinnedMesh) mesh = o; });
      if (!mesh || !mesh.material.map || ['body', 'armL', 'foreL', 'armR', 'foreR'].some((n) => !names.has(n)) || (M.legs && ['thighL', 'shinL', 'thighR', 'shinR'].some((n) => !names.has(n)))) throw new Error('townsfolk model: mesh, texture or bones missing');
      const map = mesh.material.map, maps = [map].concat((isMobile ? M.dyes.slice(0, kind === 'man' || kind === 'woman' ? 2 : 1) : M.dyes).map((d) => dyeTexture(map, M.dyeFrom, d))), mats = maps.map((mp) => paintable(brushedFigure(Object.assign(new THREE.MeshLambertMaterial({ map: mp, emissive: '#ffffff', emissiveMap: mp, emissiveIntensity: .09 }), { userData: { rim: true } }), M.k, .8)));
      npcKit[kind] = { scene: gltf.scene, clone: SU.clone, mats, M };
    } catch (err) { console.warn('townsfolk model not loaded, keeping the hand-built figure:', kind, err); } }));
  } catch (err) { console.warn('townsfolk models not loaded', err); } npcSettled = true; })();
  return npcReady;
}
const NPC_DOWN = [new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -.62), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), .62)]; // the models stand with their arms held out: this hangs them at their sides
function npcFromModel(kind) {
  const kit = npcKit[kind], M = kit.M, g = new THREE.Group(), sc = kit.clone(kit.scene); sc.scale.setScalar(M.k); g.add(sc);
  const B = {}; sc.traverse((o) => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh) { o.material = kit.mats[(Math.random() * kit.mats.length) | 0]; o.userData.kit = true; } }); // his cloth is chosen outside the painting's own random stream, so the painting is laid out the same with or without the models
  const euler = (apply) => { const e = new THREE.Euler(); e._onChange(() => apply(e)); return e; };
  const arm = (s) => { const up = B[s ? 'armR' : 'armL'], lo = B[s ? 'foreR' : 'foreL'], rot = euler((e) => up.quaternion.setFromEuler(e).multiply(NPC_DOWN[s]));
    const hold = new THREE.Group(); hold.scale.setScalar(1 / M.k); hold.rotation.z = (s ? -1 : 1) * .545; lo.add(hold); // things put in a hand (a broom, a loaf) hang along the forearm at the size they were made
    const j = { rotation: euler((e) => lo.quaternion.setFromEuler(e)), add: (o) => hold.add(o) }; rot.z = (s ? -1 : 1) * .07; return { rotation: rot, j }; };
  const leg = (s) => { const up = B[s ? 'thighR' : 'thighL'], lo = B[s ? 'shinR' : 'shinL']; return { rotation: euler((e) => up.quaternion.setFromEuler(e)), j: { rotation: euler((e) => lo.quaternion.setFromEuler(e)) } }; };
  return { g, arms: [arm(0), arm(1)], legs: M.legs ? [leg(0), leg(1)] : null };
}
// ---- the carriage: a horse-drawn cab that keeps to the middle of the main street (designed in the same style, modelled with Hunyuan 3D, wheels cut out by
// scripts/rider-model/carprep.mjs so they turn). It drives the length of the street and back, waits for anyone in its way, and cannot be ridden through.
const CAR_MODEL = { url: 'assets/models/carriage.glb?v=2', wheelR: 1.176, wheelF: .864 };
let carKit = null, carReady = null;
function loadCarriage() {
  if (carReady) return carReady;
  carReady = (async () => { try {
    const { GLTFLoader } = await import('./vendor/GLTFLoader.js'); const gltf = await new GLTFLoader().loadAsync(CAR_MODEL.url);
    const N = {}; let map = null; gltf.scene.traverse((o) => { if (o.name) N[o.name] = o; if (o.isMesh && o.material.map) map = o.material.map; });
    if (!N.body || !N.wheelR || !N.wheelF || !map) throw new Error('carriage model: parts or texture missing');
    const mat = paintable(Object.assign(new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .09, side: THREE.DoubleSide }), { userData: { rim: true } }));
    gltf.scene.traverse((o) => { if (o.isMesh) { o.material = mat; o.userData.kit = true; } }); carKit = { scene: gltf.scene };
    // the legs were cut from the body as rigid pieces, so a swing opened a seam at the belly. Each leg is rebuilt here in its hip's own space with a weight per point
    // (none at the belly, full from the thigh down): legBend() then swings the leg by bending it, and the top edge never leaves the body.
    gltf.scene.updateMatrixWorld(true);
    for (const k of ['legHL', 'legHR', 'legFL', 'legFR']) { const nd = N[k]; let mesh = null; nd?.traverse((o) => { if (o.isMesh && !mesh) mesh = o; }); if (!mesh) continue;
      const rel = new THREE.Matrix4().copy(nd.matrixWorld).invert().multiply(mesh.matrixWorld), nm = new THREE.Matrix3().getNormalMatrix(rel), src = mesh.geometry, sp = src.attributes.position, sn = src.attributes.normal, n = sp.count, P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), wg = new Float32Array(n), v = new THREE.Vector3();
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(sp, i).applyMatrix4(rel); P3.set([v.x, v.y, v.z], i * 3); wg[i] = smooth(-.04, -.5, v.y); v.fromBufferAttribute(sn, i).applyMatrix3(nm).normalize(); N3.set([v.x, v.y, v.z], i * 3); }
      const geo = new THREE.BufferGeometry(); geo.setIndex(src.index); geo.setAttribute('uv', src.attributes.uv); geo.setAttribute('position', new THREE.BufferAttribute(P3.slice(), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); geo.userData = { rest: P3, wg, a: 0 }; geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.4;
      mesh.geometry = geo; nd.add(mesh); mesh.position.set(0, 0, 0); mesh.quaternion.identity(); mesh.scale.set(1, 1, 1); }
  } catch (err) { console.warn('carriage model not loaded: the street stays without it', err); } })();
  return carReady;
}
function legBend(nd, a) { // swing one leg about its hip by bending: each point turns by its own share of the angle
  const geo = nd?.children[0]?.geometry, u = geo?.userData; if (!u || !u.rest || Math.abs(u.a - a) < 1e-4) return; u.a = a; const R = u.rest, W8 = u.wg, pa = geo.attributes.position.array;
  for (let i = 0, j = 0; i < W8.length; i++, j += 3) { const t = a * W8[i], c = Math.cos(t), sn = Math.sin(t), y = R[j + 1], z = R[j + 2]; pa[j + 1] = y * c - z * sn; pa[j + 2] = y * sn + z * c; }
  geo.attributes.position.needsUpdate = true; }
function addCarriage(w, G, V) {
  if (!carKit || !V.lanes || !V.lanes[0] || V.lanes[0].length < 12) return;
  const L = V.lanes[0].slice(3, -2), cum = [0]; for (let k = 1; k < L.length; k++) cum.push(cum[k - 1] + Math.hypot(L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1])); const total = cum[cum.length - 1]; if (total < 60) return;
  const g = carKit.scene.clone(true), N = {}; g.traverse((o) => { if (o.name) N[o.name] = o; }); G.add(g);
  const at = (d) => { let k = 1; while (k < cum.length - 1 && cum[k] < d) k++; const e = (d - cum[k - 1]) / (cum[k] - cum[k - 1] || 1); return [lerp(L[k - 1][0], L[k][0], e), lerp(L[k - 1][1], L[k][1], e), L[k][0] - L[k - 1][0], L[k][1] - L[k - 1][1]]; };
  const c = { d: total * .35, dir: 1, sp: 0, turn: 0, yaw: 0, hit: [{ x: 0, z: 0, r: 2.3, dyn: true }, { x: 0, z: 0, r: 2.3, dyn: true }] }; w.colliders.push(...c.hit); w.carriage = c;
  w.anim.push((dt, tm) => {
    const [x, z, tx, tz] = at(c.d), want = Math.atan2(tx * c.dir, tz * c.dir);
    const dx = P.x - x, dz = P.z - z, ahead = dx * Math.sin(c.yaw) + dz * Math.cos(c.yaw), side = Math.abs(dx * Math.cos(c.yaw) - dz * Math.sin(c.yaw)), blocked = state === 'play' && ahead > 1 && ahead < 12 && side < 3.2 && P.y - height(P.x, P.z) < 6; // someone in the road: the horse waits
    if (c.turn > 0) { c.turn -= dt; c.sp = 0; } // at the end of the street it stands a moment, then comes back
    else { c.sp = lerp(c.sp, blocked ? 0 : 4.4, clamp(dt * (blocked ? 4 : 1.2), 0, 1)); c.d += c.dir * c.sp * dt; if (c.d > total - 1 || c.d < 1) { c.d = clamp(c.d, 1, total - 1); c.dir = -c.dir; c.turn = 2.2; } }
    let da = want - c.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); c.yaw += da * clamp(dt * (c.turn > 0 ? 1.8 : 3.5), 0, 1);
    const trot = c.sp / 4.4; g.position.set(x, roadY(x, z) + Math.abs(Math.sin(tm * 8.5)) * .05 * trot, z); g.rotation.set(Math.sin(tm * 8.5) * .008 * trot, c.yaw, Math.sin(tm * 4.25) * .006 * trot);
    N.wheelR.rotation.x += c.sp * dt / CAR_MODEL.wheelR; N.wheelF.rotation.x += c.sp * dt / CAR_MODEL.wheelF;
    c.gait = (c.gait || 0) + c.sp * dt * 2.9; const sw = Math.sin(c.gait) * .36 * Math.min(1, trot * 1.5); // a trot: the diagonal pairs swing together (hind left with fore right), and settle when it stops
    if (N.legHL) { legBend(N.legHL, sw); legBend(N.legFR, sw); legBend(N.legHR, -sw); legBend(N.legFL, -sw); }
    const s = Math.sin(c.yaw), co = Math.cos(c.yaw); c.hit[0].x = x + s * 2.2; c.hit[0].z = z + co * 2.2; c.hit[1].x = x - s * 2.2; c.hit[1].z = z - co * 2.2;
  });
}
// ---- a word with the townsfolk: on foot, step up to someone and they stop, turn to him and say three things — hello, something about the painting, and a tip
const TALK = { n: null, lines: [], i: 0, near: null };
function talkLines(n) {
  const pid = W.p.id, kind = n.mode === 'kid' || n.g.scale.y < NPC_S * .8 ? 'kid' : n.kind, T2 = T[lang], left = W.houses.filter((h) => !h.lit).length, [sg, st2] = secretsHere(pid), [lg, lt] = loreCount(pid);
  const tip = !left ? T2.talkTipDone : P.carry >= HOUSE_STARS ? T2.talkTipHouse(left) : st2 - sg > 0 && Math.random() < .5 ? T2.talkTipSecret(st2 - sg) : lt - lg > 0 && Math.random() < .4 ? T2.talkTipLore : T2.talkTipStar;
  return { kind, lines: [pick(T2.talkHi()[kind]), pick(T2.talkLore()[pid] || T2.talkLore().starry), tip] };
}
function startTalk(n) {
  if (!n || state !== 'play') return; const { kind, lines } = talkLines(n); TALK.n = n; TALK.lines = lines; TALK.i = 0; n.talking = true; P.speed = 0; input.act = false;
  $('#talkName').textContent = T[lang].talkName()[kind]; showTalkLine(); show($('#talk')); hide($('#talkPrompt')); AU.play('open');
}
function showTalkLine() { $('#talkText').textContent = TALK.lines[TALK.i]; $('#talkGo').textContent = TALK.i < TALK.lines.length - 1 ? t('talkNext') : t('talkBye'); if (TALK.n) { TALK.n.face = FACE.talk; TALK.n.expr = 2.4; } }
function nextTalk() { if (!TALK.n) return; TALK.i++; if (TALK.i >= TALK.lines.length) endTalk(); else { showTalkLine(); AU.play('orb'); } }
function endTalk() { if (TALK.n) { TALK.n.talking = false; TALK.n.face = FACE.grin; TALK.n.expr = 1.5; TALK.n.cool = 8; } TALK.n = null; hide($('#talk')); }
function updateTalkPrompt() { // who is close enough to talk to (on foot only)
  let best = null; if (state === 'play' && P.walk && !TALK.n && W && W.folk) { let bd = 3.4 * 3.4; for (const n of W.folk) { if (n.mode === 'dance' || n.mode === 'music' || n.mode === 'kid' || !n.g.visible || !n.g.parent?.visible) continue; const d2 = (n.g.position.x - P.x) ** 2 + (n.g.position.z - P.z) ** 2; if (d2 < bd) { bd = d2; best = n; } } }
  if (!$('#talkPrompt') || !$('#talk')) return; // an older page without the conversation pieces: no conversations
  if (best !== TALK.near) { TALK.near = best; const b = $('#talkPrompt'); if (best) { b.textContent = t('talkPrompt')(T[lang].talkWho()[best.g.scale.y < NPC_S * .8 ? 'kid' : best.kind]); show(b); } else hide(b); }
  if (TALK.n && (state !== 'play' || !P.walk)) endTalk();
}
$('#talkPrompt')?.addEventListener('click', () => startTalk(TALK.near));
$('#talk')?.addEventListener('click', nextTalk);
// The people of a painting. Their models may still be on their way when the painting opens: whoever was built by hand meanwhile is then exchanged for the sculpted figure, standing in the same place
// (the same random sequence is run again), so nothing has to wait for the download and the painting is laid out the same either way.
function buildTownsfolk(w, G, V) {
  const seed = rs, at = w.anim.length; let F = new THREE.Group(); G.add(F); peopleTown(w, F, V); if (npcSettled) return;
  const mine = w.anim.slice(at), wants = () => w.folk.reduce((a, n) => a + (n.want ? 1 : 0), 0), had = wants(); F.visible = false; const shown = setTimeout(() => { F.visible = true; }, 6000);
  loadNpcModels().then(() => { clearTimeout(shown); F.visible = true; if (W !== w || !Object.keys(npcKit).length || TALK.n || wants() !== had) return; // never in the middle of a conversation, nor once one of them has been given a light
    G.remove(F); disposeGroup(F); w.anim = w.anim.filter((f) => !mine.includes(f)); TALK.near = null; const keep = rs; rs = seed; F = new THREE.Group(); G.add(F); peopleTown(w, F, V); rs = keep; });
}
function peopleTown(w, G, V) {
  const mat = paintable(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), { userData: { rim: true } }));
  const folk = [], blobGeo = new THREE.CircleGeometry(.66, 18), blobMat = new THREE.MeshBasicMaterial({ map: softShade(), transparent: true, opacity: .6, depthWrite: false }); blobMat.userData.noLit = true;
  const make = (kind, child) => { const keep = rs; rs = (keep ^ 0x5bd1e995) >>> 0; const n = make0(kind, child); rs = keep; rnd(); return n; }; // each person is made on a side stream: the painting's own random sequence moves on by one step whether he is sculpted or hand-built
  const make0 = (kind, child) => {
    // which sculpted figure: out in the fields most men are farmers, in town one in four; chosen outside the painting's random stream like the cloth
    const mk = child ? 'kid' : kind === 'man' && npcKit.farmer && Math.random() < (V.workSpots ? .75 : .25) ? 'farmer' : kind;
    const model = !!npcKit[mk]; // the children are one sculpted girl in a pinafore, drawn at a child's size; without her model they stay hand-built
    let g, arms, legs;
    if (model) { ({ g, arms, legs } = npcFromModel(mk)); g.scale.setScalar(NPC_S * (child ? .62 : rr(.95, 1.05))); }
    else { g = new THREE.Group(); const p = npcParts(kind); g.add(new THREE.Mesh(p.body, mat)); g.scale.setScalar(NPC_S * (child ? .62 : rr(.95, 1.05))); ({ arms, legs } = rigFigure(g, p, mat, kind)); }
    const shd = new THREE.Mesh(blobGeo, blobMat); shd.rotation.x = -Math.PI / 2; shd.position.y = .03; g.add(shd);
    const mood = pick([FACE.smile, FACE.smile, FACE.calm, FACE.content, FACE.smile]), setFace = model ? Object.assign(() => {}, { cur: mood }) : addFace(g, mood); /* a sculpted face is painted on: it keeps its own smile */
    G.add(g); const r0 = rnd(), n = { g, arms, legs, model, setFace, mood, blink: rr(1, 5), expr: 0, ph: rr(0, TAU), kind, hop: 0, cool: rr(0, 4), say: rr(1, 6), temper: r0 < .28 ? 'warm' : r0 < .6 ? 'glance' : 'busy', idle: rr(6, 22) }; folk.push(n); return n; // only some are the greeting kind
  };
  const place = (n, x, z, yaw) => { n.g.position.set(x, roadY(x, z), z); n.yaw0 = yaw; n.g.rotation.y = yaw; };
  const nWalk = V.nWalk ?? (isMobile ? 10 : 26), nPair = V.nPair ?? (isMobile ? 3 : 8);
  for (let k = 0; k < nWalk; k++) { // strollers keep to the edge of the lane, each side for its own direction
    const li = rnd() < (V.mainShare ?? .7) ? 0 : 1 + ((rnd() * 6) | 0), L = V.lanes[li % V.lanes.length];
    Object.assign(make(rnd() < .5 ? 'woman' : 'man', rnd() < .14), { mode: 'walk', L, u: rr(4, L.length - 5), dir: rnd() < .5 ? 1 : -1, sp: rr(1.5, 2.4), meet: 0 });
  }
  { // a few of them are hoping for a little starlight of their own
    const ws = folk.filter((n) => n.mode === 'walk' && (V.wishAll || n.L === V.lanes[0])); for (let k = 0; k < Math.min(isMobile ? 3 : 6, ws.length); k++) { const n = ws[(k * 3) % ws.length]; if (n.want) continue; n.want = true;
      n.lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.orb, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, color: new THREE.Color(1.1, .9, .5) })); n.lamp.scale.set(.3, .3, 1); n.lamp.position.set(.32, 2.2, .1); n.g.add(n.lamp); } }
  for (let k = 0; k < nPair; k++) { // neighbours stopped for a word under a lamp
    const l = V.lamps[(rnd() * V.lamps.length) | 0]; if (!l || l.wall) continue; const a = rr(0, TAU), pair = [];
    for (const s of [1, -1]) { const n = make(rnd() < .5 ? 'woman' : 'man', false); n.mode = 'chat'; place(n, l.x + Math.cos(a) * .95 * s, l.z + Math.sin(a) * .95 * s, Math.atan2(-Math.cos(a) * s, -Math.sin(a) * s)); pair.push(n); }
    pair[0].mate = pair[1]; pair[1].mate = pair[0]; pair[0].lead = true;
  }
  // in the square: couples turning to a fiddler's tune, and children racing round the fountain
  const DC = V.square || [23, -15];
  for (let k = 0; k < (isMobile ? 1 : 2); k++) { const a = make('man', false), b = make('woman', false), c = [DC[0] + k * 5.5 - 2.5, DC[1] + k * 2.5]; a.mode = b.mode = 'dance'; a.c = b.c = c; a.off = 0; b.off = Math.PI; a.spin = b.spin = k ? -1 : 1; }
  { const m = make('man', false); m.mode = 'music'; place(m, DC[0] + 1, DC[1] - 5.5, 0); }
  for (let k = 0; k < (isMobile ? 2 : 3); k++) { const c = make(rnd() < .5 ? 'woman' : 'man', true); c.mode = 'kid'; c.off = k * 1.1; }
  // people sitting out the evening at the café tables and on the fountain's rim
  { const seats = V.seats.slice().sort(() => rnd() - .5).slice(0, isMobile ? 4 : 11); for (const st of seats) { const n = make(rnd() < .5 ? 'woman' : 'man', false); n.mode = 'sit'; place(n, st.x, st.z, st.yaw); const sc = n.g.scale.y; n.g.position.y = st.y - .82 * sc; n.sitY = n.g.position.y; n.temper = rnd() < .2 ? 'warm' : 'busy';
      if (n.legs && !n.model) { n.legs.forEach((l) => { l.visible = false; }); const tr = hex3(pick(['#4a4438', '#3a3a4a', '#5a4a30'])), parts = []; for (const sx of [1, -1]) { parts.push([new THREE.CapsuleGeometry(.085, .34, 3, 8), M4(sx * .1, .84, .24, Math.PI / 2), tr], [new THREE.CapsuleGeometry(.07, .36, 3, 8), M4(sx * .1, .58, .48), tr], [new THREE.CapsuleGeometry(.065, .16, 3, 8), M4(sx * .1, .34, .54, Math.PI / 2), hex3('#3a2418')]); } n.g.add(new THREE.Mesh(mergeGeos(parts), mat)); }
      n.g.children.forEach((c) => { if (c.geometry === blobGeo) c.visible = false; }); } }
  // and a few sweeping their own doorsteps
  { const broomGeo = mergeGeos([[new THREE.CylinderGeometry(.018, .018, 1.25, 5), M4(0, -.75, .25, .35), hex3('#a8733a')], [new THREE.CylinderGeometry(.05, .13, .22, 8), M4(0, -1.4, .49, .35), hex3('#b8904a')], [new THREE.CylinderGeometry(.055, .055, .04, 8), M4(0, -1.3, .455, .35), hex3('#5a3a22')]]);
    if (V.workSpots) for (const sp of V.workSpots) { const n = make(rnd() < .5 ? 'woman' : 'man', false); n.mode = 'sweep'; place(n, sp.x, sp.z, sp.yaw); const br = new THREE.Mesh(V.toolGeo || broomGeo, mat); br.position.y = .33; n.arms[0].j.add(br); n.temper = rnd() < .45 ? 'glance' : 'busy'; } // out in the fields, at work
    else for (let k = 0; k < (isMobile ? 2 : 6); k++) { const h = V.houses[(rnd() * V.houses.length) | 0]; if (h.shop || h.lx === undefined) continue; const n = make(rnd() < .6 ? 'woman' : 'man', false); n.mode = 'sweep'; place(n, h.lx + Math.cos(h.yaw) * 1.6, h.lz - Math.sin(h.yaw) * 1.6, h.yaw + rr(-.5, .5)); { const br = new THREE.Mesh(broomGeo, mat); br.position.y = .33; n.arms[0].j.add(br); } n.temper = rnd() < .3 ? 'glance' : 'busy'; } }
  // cats on the doorsteps
  { const parts = []; for (let k = 0; k < (isMobile ? 5 : 12); k++) { const h = V.houses[(rnd() * V.houses.length) | 0], H = M4(h.x, height(h.x, h.z) - .5, h.z, 0, h.yaw, 0, HS), c = hex3(pick(['#2a2430', '#d8843a', '#e8e0d0', '#6a6a72'])), at = (g, m) => parts.push([g, H.clone().multiply(M4(h.doorX + 1.1, .22, h.d / HS / 2 + .5, 0, rr(-.6, .6))).multiply(m), c]);
      at(new THREE.SphereGeometry(.2, 10, 8), M4(0, .16, 0, 0, 0, 0, 1, 1.25)); at(new THREE.SphereGeometry(.13, 10, 8), M4(0, .46, .1)); for (const sx of [1, -1]) at(new THREE.ConeGeometry(.05, .1, 4), M4(sx * .07, .6, .1)); at(new THREE.CapsuleGeometry(.03, .3, 3, 6), M4(.16, .1, -.14, 0, 0, 1.2)); }
    if (parts.length) G.add(new THREE.Mesh(mergeGeos(parts), mat)); }
  w.folk = folk;
  const face = (n, yaw, k) => { let da = yaw - n.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); n.g.rotation.y += da * k; };
  const wave = (n, tm, dt) => { // eased up over a third of a second, three easy sweeps, eased down; the body leans into it
    n.wv = Math.min(1, (n.wv || 0) + dt * 3); const e = n.wv * n.wv * (3 - 2 * n.wv), a = n.arms[1];
    a.rotation.x = lerp(a.rotation.x, -.25 * e, clamp(dt * 10, 0, 1)); a.rotation.z = -(1.95 + Math.sin(tm * 3.2 + n.ph) * .08) * e - .07 * (1 - e);
    n.g.rotation.z = lerp(n.g.rotation.z, -.05 * e, clamp(dt * 4, 0, 1));
  };
  const rest = (n, dt) => { if (n.wv > 0) { n.wv = Math.max(0, n.wv - dt * 2.2); const e = n.wv * n.wv * (3 - 2 * n.wv); n.arms[1].rotation.z = -1.95 * e - .07 * (1 - e); return true; } return false; };
  const joints = (n, tm) => {
    if (n.legs) for (const l of n.legs) l.j.rotation.x = l.visible === false ? 0 : Math.max(0, l.rotation.x) * 1.25 + Math.max(0, -l.rotation.x) * .12 + .06;
    for (let k = 0; k < 2; k++) { const a = n.arms[k]; a.j.rotation.x = -.22 - Math.max(0, -a.rotation.x) * .55; a.j.rotation.z = 0; }
    if (n.mode === 'sit') { n.arms[0].j.rotation.x = -1.25; n.arms[1].j.rotation.x = -1.1; if (n.model && n.legs) for (const l of n.legs) { l.rotation.x = -1.45; l.j.rotation.x = 1.5; } } // a sculpted sitter folds his own legs
    if (n.mode === 'sweep') { n.arms[0].j.rotation.x = -.75; n.arms[1].j.rotation.x = -.9; }
    if (n.mode === 'dance') { n.arms[0].j.rotation.x = n.arms[1].j.rotation.x = -.5; }
    if (n.mode === 'music') { n.arms[0].j.rotation.x = -1.7; n.arms[1].j.rotation.x = -1.2 + Math.sin(tm * 9) * .3; }
    if (n.wv > 0) { const e = n.wv * n.wv * (3 - 2 * n.wv), j = n.arms[1].j; j.rotation.x = -.35 * e; j.rotation.z = Math.sin(tm * 6.5 + n.ph) * .55 * e; } // the hand does the waving
  };
  let placed = false;
  w.anim.push((dt, tm) => {
    const met = placed; placed = true; // on their very first frame the strollers are still at the crossing, not yet on their own lane: nobody meets him then
    const playing = state === 'play' && G.visible, FX = V.fountain ? V.fountain[0] : 20, FZ = V.fountain ? V.fountain[1] : 18, KR = V.kidR ?? 5.4;
    for (const n of folk) {
      const gp = n.g.position, dx = P.x - gp.x, dz = P.z - gp.z, d2 = dx * dx + dz * dz, near = d2 < 120 && P.y - gp.y < 9, k3 = clamp(dt * 3, 0, 1), live = playing && met && n.g.visible; // only someone the player can see greets him or takes a star
      n.cool -= dt; n.hop = Math.max(0, n.hop - dt * 2.6); const hopY = Math.sin(n.hop * Math.PI) * .9;
      { // the face: a held expression if something just happened, otherwise the person's own mood, with blinks
        n.expr = Math.max(0, n.expr - dt); n.blink -= dt; if (n.blink < -.13) n.blink = rr(2, 6);
        const base = n.mode === 'dance' || n.mode === 'kid' ? FACE.laugh : n.mode === 'music' ? FACE.content : n.mood;
        n.setFace(n.expr > 0 ? n.face : n.blink < 0 && base !== FACE.laugh && base !== FACE.content ? FACE.blink : base);
      }
      if (n.talking) { let a2 = Math.atan2(dx, dz) - n.g.rotation.y; a2 = Math.atan2(Math.sin(a2), Math.cos(a2)); n.g.rotation.y += a2 * clamp(dt * 6, 0, 1); if (n.legs) { n.legs[0].rotation.x = lerp(n.legs[0].rotation.x, 0, k3); n.legs[1].rotation.x = lerp(n.legs[1].rotation.x, 0, k3); }
        n.arms[0].rotation.x = lerp(n.arms[0].rotation.x, -.15, k3); n.arms[1].rotation.x = -.45 + Math.sin(tm * 3.2 + n.ph) * .22; joints(n, tm); continue; } // a word with the painter: stand still, face him, talk with one hand
      // --- with the painter
      if (live && near && n.cool <= 0 && n.mode !== 'kid' && n.mode !== 'dance' && n.mode !== 'music' && (n.temper !== 'busy' || n.want || (d2 < 12 && P.speed > 15))) { n.cool = 14 + rr(0, 10);
        if (d2 < 12 && P.speed > 15) { n.hop = 1; n.face = FACE.gasp; n.expr = 1.6; bubble(n, pick(t('npcOops')()), 1.4); AU.play('jump'); }           // a near miss: they jump clear
        else if (n.want || n.temper === 'warm') { bubble(n, n.want ? t('npcWish') : pick(t('npcGreet')())); n.greetT = 2.1; n.face = n.want ? FACE.talk : FACE.grin; n.expr = 2.3; }
        else { n.lookT = 1.4; n.face = FACE.smile; n.expr = 1.4; } }                                                                       // most just glance up and carry on
      if (live && n.want && d2 < 30 && Math.abs(P.y - gp.y) < 6 && P.carry > 0) { // a gift of starlight: their own little lamp, and a happy jump
        n.want = false; P.carry--; score += 40; gifts++; n.hop = 1; n.cool = 6; n.face = FACE.laugh; n.expr = 3; n.mood = FACE.content; n.lamp.material.opacity = 1; bubble(n, pick(t('npcThanks')()), 2.6); AU.play('deliver', 3); burst(gp.x, gp.y + 3.4, gp.z, '#ffe27a', 16); updateHUD(); }
      if (n.lamp && !n.want) n.lamp.material.rotation = tm * 1.5;
      // --- with each other, and on their own
      if (n.mode === 'walk') {
        if (n.meet > 0) { n.meet -= dt; if (n.mate) { face(n, Math.atan2(n.mate.g.position.x - gp.x, n.mate.g.position.z - gp.z), clamp(dt * 6, 0, 1)); wave(n, tm, dt); } if (n.legs) n.legs.forEach((l) => { l.rotation.x = lerp(l.rotation.x, 0, clamp(dt * 6, 0, 1)); }); gp.y = roadY(gp.x, gp.z) + hopY; joints(n, tm); continue; }
        n.idle -= dt; if (n.idle <= 0) { n.idle = rr(14, 34); n.browse = rr(2.5, 5.5); } n.browse = Math.max(0, (n.browse || 0) - dt); n.lookT = Math.max(0, (n.lookT || 0) - dt);
        n.pace = lerp(n.pace ?? 1, (near && n.greetT > 0) || n.browse > 0 ? 0 : 1, clamp(dt * 3, 0, 1));
        n.u += n.dir * n.sp * n.pace * dt / 3.6; if (n.u > n.L.length - 3) { n.u = n.L.length - 3; n.dir = -1; } if (n.u < 2) { n.u = 2; n.dir = 1; }
        const i = Math.floor(n.u), f = n.u - i, a = n.L[i], b = n.L[i + 1], tx = (b[0] - a[0]), tz = (b[1] - a[1]), tl = Math.hypot(tx, tz) || 1, side = (V.side ?? 2.8) * n.dir;
        const x = lerp(a[0], b[0], f) - tz / tl * side, z = lerp(a[1], b[1], f) + tx / tl * side;
        n.ph += dt * n.sp * 2.3 * n.pace; const sw = Math.sin(n.ph) * n.pace;
        gp.set(x, roadY(x, z) + Math.abs(sw) * .035 * NPC_S + hopY, z); face(n, near && (n.greetT > 0 || n.lookT > 0) ? Math.atan2(dx, dz) : n.browse > 0 ? Math.atan2(-tz * n.dir, tx * n.dir) : Math.atan2(tx * n.dir, tz * n.dir), clamp(dt * (n.browse > 0 ? 2.5 : 5), 0, 1)); // browsing: turn to the house fronts
        if (n.legs) { n.legs[0].rotation.x = sw * .55; n.legs[1].rotation.x = -sw * .55; n.g.rotation.z = lerp(n.g.rotation.z, sw * .022, .2); } else n.g.rotation.z = sw * .035;
        n.g.rotation.x = .04 * n.pace;                                                                  // a slight lean into the stride
        n.arms[0].rotation.x = -sw * .42; if (near && n.greetT > 0) { n.greetT -= dt; wave(n, tm, dt); } else if (!rest(n, dt)) n.arms[1].rotation.x = sw * .42;
        n.meetCool = (n.meetCool || 0) - dt;
        if (n.meetCool <= 0) for (const o of folk) { if (o === n || o.mode !== 'walk' || o.L !== n.L || o.dir === n.dir || o.meet > 0 || (o.meetCool || 0) > 0) continue; const ex = o.g.position.x - gp.x, ez = o.g.position.z - gp.z; if (ex * ex + ez * ez < 42) { // two neighbours cross: they stop, turn and greet
          n.meet = o.meet = 1.9; n.mate = o; o.mate = n; n.meetCool = o.meetCool = 14; n.face = o.face = FACE.grin; n.expr = o.expr = 2; if (d2 < 3600 && playing) { bubble(n, pick(t('npcChat')()), 1.8); setTimeout(() => bubble(o, pick(t('npcChat')()), 1.6), 600); } break; } }
      } else if (n.mode === 'sit') { // settled in: a slow breath, a sip now and then, a glance if the mood takes them
        gp.y = n.sitY + Math.sin(tm * 1.1 + n.ph) * .01; n.lookT = Math.max(0, (n.lookT || 0) - dt);
        face(n, near && (n.greetT > 0 || n.lookT > 0) ? Math.atan2(dx, dz) : n.yaw0 + Math.sin(tm * .4 + n.ph) * .2, clamp(dt * 2, 0, 1));
        n.arms[0].rotation.x = -.9 - Math.max(0, Math.sin(tm * .45 + n.ph) - .82) * 5; if (near && n.greetT > 0) { n.greetT -= dt; wave(n, tm, dt); } else if (!rest(n, dt)) n.arms[1].rotation.x = -.7;
      } else if (n.mode === 'sweep') { // back and forth with the broom, stopping to straighten up
        const work = Math.sin(tm * .31 + n.ph) > -.5, sw = Math.sin(tm * 3.2 + n.ph); gp.y = roadY(gp.x, gp.z) + hopY; n.lookT = Math.max(0, (n.lookT || 0) - dt);
        face(n, n.lookT > 0 ? Math.atan2(dx, dz) : n.yaw0 + (work ? sw * .22 : 0), clamp(dt * 3, 0, 1));
        n.arms[0].rotation.x = work ? -.55 + sw * .35 : lerp(n.arms[0].rotation.x, -.2, k3); n.arms[1].rotation.x = work ? -.75 + sw * .3 : lerp(n.arms[1].rotation.x, -.2, k3); n.g.rotation.z = work ? sw * .03 : 0;
      } else if (n.mode === 'chat') {
        n.lookT = Math.max(0, (n.lookT || 0) - dt); face(n, near && (n.greetT > 0 || n.lookT > 0) ? Math.atan2(dx, dz) : n.yaw0 + Math.sin(tm * .7 + n.ph) * .18, k3); gp.y = roadY(gp.x, gp.z) + hopY; // deep in talk: they turn only if they mean to
        n.arms[0].rotation.x = -.5 - Math.max(0, Math.sin(tm * 1.7 + n.ph)) * .7; if (near && n.greetT > 0) { n.greetT -= dt; wave(n, tm, dt); } else if (!rest(n, dt)) n.arms[1].rotation.x = lerp(n.arms[1].rotation.x, 0, k3);
        n.g.rotation.z = Math.sin(tm * 2.2 + n.ph) * .025;
        if (n.lead) { n.say -= dt; if (n.say <= 0) { n.say = rr(3.5, 6.5); if (d2 < 3600 && playing) { n.turn = !n.turn; const sp = n.turn ? n : n.mate, li = n.turn ? n.mate : n; bubble(sp, pick(t('npcChat')()), 2); sp.face = FACE.talk; sp.expr = 1.8; li.face = rnd() < .5 ? FACE.laugh : FACE.grin; li.expr = 2.4; } } }
      } else if (n.mode === 'dance') { // hand in hand, turning about a point that itself drifts in a slow ring
        const a = tm * 1.5 * n.spin + n.off, cx = n.c[0] + Math.cos(tm * .35) * 1.2, cz = n.c[1] + Math.sin(tm * .35) * 1.2, x = cx + Math.cos(a) * 1.05, z = cz + Math.sin(a) * 1.05;
        gp.set(x, roadY(x, z) + Math.abs(Math.sin(tm * 6)) * .18 + hopY, z); n.g.rotation.y = Math.atan2(cx - x, cz - z); n.arms[0].rotation.x = n.arms[1].rotation.x = -1.35; n.arms[0].rotation.z = -.5; n.arms[1].rotation.z = .5;
        if (n.legs) { n.legs[0].rotation.x = Math.sin(tm * 6) * .5; n.legs[1].rotation.x = -Math.sin(tm * 6) * .5; } else n.g.rotation.z = Math.sin(tm * 6) * .06;
      } else if (n.mode === 'music') { // the fiddler: elbow sawing, foot tapping, notes rising
        n.arms[0].rotation.x = -1.5; n.arms[0].rotation.z = -.5; n.arms[1].rotation.x = -1.2 + Math.sin(tm * 9) * .35; n.g.rotation.z = Math.sin(tm * 3) * .05; gp.y = roadY(gp.x, gp.z) + hopY;
        if (n.legs) n.legs[0].rotation.x = Math.max(0, Math.sin(tm * 6)) * .3;
        n.say -= dt; if (n.say <= 0) { n.say = 1.6; if (d2 < 3600 && playing) bubble(n, pick(['♪', '♫', '♪ ♫']), 1.3); }
      } else if (n.mode === 'kid') { // round and round the fountain, the last one never quite catching up
        const a = tm * 1.25 + n.off, x = FX + Math.cos(a) * KR, z = FZ + Math.sin(a) * KR; n.ph += dt * 9; const sw = Math.sin(n.ph);
        gp.set(x, roadY(x, z) + Math.abs(sw) * .12, z); n.g.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
        if (n.legs) { n.legs[0].rotation.x = sw * .8; n.legs[1].rotation.x = -sw * .8; } n.arms[0].rotation.x = -sw * .9; n.arms[1].rotation.x = n.off === 0 ? sw * .9 : -1.5;
      }
      joints(n, tm);
    }
  });
}

// ------------------------------------------------------------------ the countryside paintings: paths, people, birds
// Dirt paths wander out from where the ride begins to every farmhouse (and the frame), the way the three paths cut
// through "Wheatfield with Crows"; the Rhône gets a riverside promenade. The paths carry the people, keep the crops
// off the way, and lead the eye to the houses that need lighting.
function planCountry(st, housePos, portalPos) {
  const lanes = [], clear = [];
  const spoke = (tx, tz, k) => {
    const d = Math.hypot(tx, tz), ux = tx / d, uz = tz / d, wob = rr(8, 16) * (k % 2 ? 1 : -1), pts = [];
    for (let s = 5; s <= d; s += 3.6) {
      const q = s / d, off = Math.sin(q * Math.PI) * wob + (vnoise(s / 30 + k * 7, k) - .5) * 6 * Math.sin(q * Math.PI), x = ux * s - uz * off, z = uz * s + ux * off;
      if (st.feature === 'river' && Math.abs(z - riverZ(x)) < 22) break;   // the path stops at the bank
      pts.push([x, z]);
    }
    if (pts.length > 7) lanes.push(pts);
  };
  housePos.forEach(([x, z], k) => { const d = Math.hypot(x, z); spoke(x * (d - 11) / d, z * (d - 11) / d, k); });
  { const [x, z] = portalPos, d = Math.hypot(x, z); spoke(x * (d - 6) / d, z * (d - 6) / d, 9); }
  if (st.feature === 'river') { const pts = []; for (let x = -230; x <= 230; x += 3.6) pts.push([x, riverZ(x) - 21]); lanes.unshift(pts); }   // the promenade the lovers walk
  // a clearing near the start for a little country fête: dancers, a fiddler, children round a haystack
  const gaps = lanes.map((L) => Math.atan2(L[Math.min(6, L.length - 1)][1], L[Math.min(6, L.length - 1)][0])).sort((a, b) => a - b);
  let best = 0, ga = 0; gaps.forEach((a, k) => { const b = k + 1 < gaps.length ? gaps[k + 1] : gaps[0] + TAU; if (b - a > best) { best = b - a; ga = (a + b) / 2; } });
  if (st.feature === 'river') ga = -Math.PI / 2;   // away from the water
  const square = [Math.cos(ga) * 30, Math.sin(ga) * 30], fountain = [Math.cos(ga + .45) * 44, Math.sin(ga + .45) * 44];
  clear.push([square[0], square[1], 9], [fountain[0], fountain[1], 8.5]);
  const near = (x, z, d) => {
    for (const [cx, cz, r] of clear) if (Math.hypot(x - cx, z - cz) < r + d * .3) return true;
    for (const L of lanes) for (let k = 0; k < L.length; k += 1) { const ex = L[k][0] - x, ez = L[k][1] - z; if (ex * ex + ez * ez < (d + 1.8) * (d + 1.8)) return true; }
    return false;
  };
  return { lanes, clear, near, square, fountain };
}
const CROW_BODY = (() => { const c = [.07, .075, .1], parts = [[new THREE.SphereGeometry(.2, 10, 8).scale(1, .85, 1.9), null, c], [new THREE.SphereGeometry(.13, 10, 8), M4(0, .08, .38), c], [new THREE.ConeGeometry(.045, .2, 6), M4(0, .06, .55, Math.PI / 2), [.03, .03, .04]], [new THREE.ConeGeometry(.13, .34, 4).scale(1, 1, .35), M4(0, .02, -.42, -Math.PI / 2), c]]; return mergeGeos(parts); })();
const CROW_WING = (() => { const sh = new THREE.Shape(); sh.moveTo(0, .12); sh.quadraticCurveTo(.5, .2, 1.05, -.02); sh.lineTo(.92, -.1); sh.lineTo(.8, -.06); sh.lineTo(.68, -.16); sh.lineTo(.55, -.1); sh.lineTo(.42, -.2); sh.quadraticCurveTo(.2, -.18, 0, -.16); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); return g; })();
function makeCrow(G, mat, s) { // a little 3D crow: body, and two wings that beat
  const g = new THREE.Group(), body = new THREE.Mesh(CROW_BODY, mat), wl = new THREE.Mesh(CROW_WING, mat), wr = new THREE.Mesh(CROW_WING, mat);
  wr.scale.x = -1; wl.position.y = wr.position.y = .1; g.add(body, wl, wr); g.scale.setScalar(s); G.add(g); return { g, wl, wr };
}
function flap(c, a) { c.wl.rotation.z = a; c.wr.rotation.z = -a; }
function buildCountryLife(w, G, st, C, farms) {
  // where people sit, chat and work, all along the paths
  const side = (L, k, d) => { const a = L[Math.max(0, k - 1)], b = L[Math.min(L.length - 1, k + 1)], sg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / sg, nz = (b[0] - a[0]) / sg; return [L[k][0] + nx * d, L[k][1] + nz * d, Math.atan2(-nx * Math.sign(d), -nz * Math.sign(d))]; };
  const lamps = [], seats = [], work = [], benchParts = [], wood = hex3('#8a5a32'), dark = hex3('#5a3a22');
  C.lanes.forEach((L, li) => {
    for (let n = 0; n < 2; n++) { const k = (rr(.2, .85) * L.length) | 0, [x, z] = side(L, k, 2.4 * (n ? 1 : -1)); lamps.push({ x, z }); }
    { const k = (rr(.3, .7) * L.length) | 0, sd = li % 2 ? 2.9 : -2.9, [x, z, yaw] = side(L, k, sd), y = height(x, z), H = M4(x, y, z, 0, yaw, 0);   // a bench by the way, facing the path
      for (const [g, m, c] of [[new THREE.BoxGeometry(2.4, .1, .55), M4(0, .9, 0), wood], [new THREE.BoxGeometry(2.4, .5, .08), M4(0, 1.25, -.26, -.12), wood], [new THREE.BoxGeometry(.1, .9, .5), M4(-1, .45, 0), dark], [new THREE.BoxGeometry(.1, .9, .5), M4(1, .45, 0), dark]]) benchParts.push([g, H.clone().multiply(m), c]);
      for (const sx of [-.55, .55]) seats.push({ x: x + Math.cos(yaw) * sx, z: z - Math.sin(yaw) * sx, y: y + .95, yaw });
      w.colliders.push({ x, z, r: 1.3 }); }
  });
  if (benchParts.length) G.add(new THREE.Mesh(mergeGeos(benchParts), paintable(new THREE.MeshLambertMaterial({ vertexColors: true }))));
  const nWork = st.night ? 0 : isMobile ? 4 : 9;
  for (let t = 0; t < nWork * 6 && work.length < nWork; t++) { const L = pick(C.lanes), k = (rr(.25, .95) * L.length) | 0, [x, z] = side(L, k, rr(5, 9) * (rnd() < .5 ? 1 : -1)); if (waterAt(x, z)) continue; work.push({ x, z, yaw: rr(0, TAU) }); }
  // the tool in hand: a scythe in the wheat, a hay rake everywhere else
  const hd = hex3('#a8733a'), mt = hex3('#c8ccd4');
  const toolGeo = st.feature === 'wheat'
    ? mergeGeos([[new THREE.CylinderGeometry(.02, .02, 1.6, 5), M4(0, -.8, .3, .35), hd], [new THREE.BoxGeometry(.9, .03, .1), M4(.35, -1.55, .6, .35, 0, -.25), mt]])
    : mergeGeos([[new THREE.CylinderGeometry(.02, .02, 1.6, 5), M4(0, -.8, .3, .35), hd], [new THREE.BoxGeometry(.6, .05, .05), M4(0, -1.55, .58, .35), hd], ...[-.25, -.12, 0, .12, .25].map((dx) => [new THREE.CylinderGeometry(.012, .012, .16, 4), M4(dx, -1.62, .62, .35), hd])]);
  // the fête's haystack, which the children chase each other round
  if (SPR.hay) { spriteField(G, 'hay', 5, [[C.fountain[0], height(C.fountain[0], C.fountain[1]) - .2, C.fountain[1], 1.1]]); w.colliders.push({ x: C.fountain[0], z: C.fountain[1], r: 2.4 }); }
  buildTownsfolk(w, G, { lanes: C.lanes, lamps, seats, houses: farms, square: C.square, fountain: C.fountain, kidR: 4.8, side: 1, mainShare: st.feature === 'river' ? .55 : .2, wishAll: true, workSpots: work, toolGeo, nWalk: isMobile ? 10 : 22, nPair: isMobile ? 3 : 6 });
  if (st.feature === 'wheat' || st.feature === 'sunflower') { // a cab on the longest field path, out to a farm and back (the café and the village have theirs on the main street)
    const lane = [...C.lanes].sort((a, b) => b.length - a.length)[0], V2 = { lanes: [lane] };
    if (carKit) addCarriage(w, G, V2); else loadCarriage().then(() => { if (W === w && !w.carriage) addCarriage(w, G, V2); }); }
}
// The crows of "Wheatfield with Crows": flocks feeding on the field that burst up as the bike comes near and settle
// again behind it, a few circling low over the paths, and every so often a great flock sweeping overhead.
function buildCrows(w, G, C) {
  const mat = new THREE.MeshBasicMaterial({ color: '#0d0e16', side: THREE.DoubleSide }); mat.userData.noLit = true;   // ink-black against any sky, as he painted them
  const lanes = C.lanes;
  for (let f = 0; f < (isMobile ? 6 : 11); f++) {   // feeding flocks, near the paths so the rider meets them
    const L = pick(lanes), k = (rr(.15, .95) * L.length) | 0, sd = rr(4, 12) * (rnd() < .5 ? 1 : -1), hx = L[k][0] + sd * .7, hz = L[k][1] + sd;
    for (let n = 0; n < 5 + ((rnd() * 4) | 0); n++) { const c = makeCrow(G, mat, rr(1.05, 1.3)), x = hx + rr(-4, 4), z = hz + rr(-4, 4); w.crows.push(Object.assign(c, { kind: 'ground', hx: x, hz: z, x, y: height(x, z), z, st: 'sit', t: rr(0, 3), yaw: rr(0, TAU), vx: 0, vy: 0, vz: 0, ph: rr(0, TAU) })); }
  }
  for (let f = 0; f < (isMobile ? 3 : 4); f++) {   // circling low over the paths: these can knock starlight from a flying rider
    const L = pick(lanes), k = (rr(.3, .9) * L.length) | 0, cx = L[k][0], cz = L[k][1], rad = rr(12, 24), alt = rr(8, 13);
    for (let n = 0; n < 6; n++) { const c = makeCrow(G, mat, rr(1.5, 1.8)); w.crows.push(Object.assign(c, { kind: 'orbit', cx, cz, rad: rad + rr(-3, 3), alt: alt + rr(-1, 2), ph: n / 6 * TAU + rr(0, .4), sp: rr(.35, .5) * (f % 2 ? 1 : -1), cool: 0 })); }
  }
  w.swoop = { t: 9, list: [] };
  for (let n = 0; n < (isMobile ? 12 : 24); n++) { const c = makeCrow(G, mat, rr(1.6, 2)); c.g.visible = false; w.swoop.list.push(Object.assign(c, { ox: rr(-14, 14), oy: rr(-3, 4), oz: rr(-10, 10), ph: rr(0, TAU) })); }
}
function stepCrows(dt, time, rx, ry, rz) {
  const W0 = W; let cawed = false;
  for (const c of W0.crows) {
    if (c.kind === 'ground') {
      c.t += dt; const dx = c.x - rx, dz = c.z - rz, d = Math.hypot(dx, dz);
      c.g.visible = d < 150;   // far-off flocks cost nothing
      if (c.st === 'sit') {
        const peck = Math.max(0, Math.sin(time * 5 + c.ph * 7)) > .7; c.g.position.set(c.x, height(c.x, c.z) + .02 + (Math.sin(time * 1.3 + c.ph) > .985 ? .25 : 0), c.z);
        c.g.rotation.set(peck ? .45 : 0, c.yaw, 0); flap(c, -.05);
        if (d < 22 && c.t > 1.5) { c.st = 'fly'; c.t = 0; c.y = height(c.x, c.z) + .1; const k = rr(8, 12) / (d || 1); c.vx = dx * k + rr(-3, 3); c.vz = dz * k + rr(-3, 3); c.vy = rr(6, 9); if (!cawed && state === 'play' && time - (W0.cawT || -9) > 1.4) { cawed = true; W0.cawT = time; AU.play('caw'); } }
      } else if (c.st === 'fly') {
        c.vy = lerp(c.vy, .6, clamp(dt * .8, 0, 1)); c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
        if (c.t > 4.5) { c.st = 'back'; c.t = 0; }
      } else { // circle round and drop back onto the field behind the rider
        const ex = c.hx - c.x, ez = c.hz - c.z, ed = Math.hypot(ex, ez) || 1, sp = 10; c.vx = lerp(c.vx, ex / ed * sp, clamp(dt * 1.2, 0, 1)); c.vz = lerp(c.vz, ez / ed * sp, clamp(dt * 1.2, 0, 1));
        const gy = height(c.x, c.z); c.vy = lerp(c.vy, clamp((gy + Math.min(10, ed * .35) - c.y) * 1.2, -5, 4), clamp(dt * 2, 0, 1)); c.x += c.vx * dt; c.z += c.vz * dt; c.y += c.vy * dt;
        if (ed < 1.2 || c.y < gy) { c.st = 'sit'; c.t = 0; c.x = c.hx; c.z = c.hz; c.yaw = Math.atan2(c.vx, c.vz); }
      }
      if (c.st !== 'sit') { c.g.position.set(c.x, c.y, c.z); c.g.rotation.set(-c.vy * .04, Math.atan2(c.vx, c.vz), 0); flap(c, Math.sin(time * 16 + c.ph) * .75); }
    } else if (c.kind === 'orbit') {
      c.ph += dt * c.sp; c.cool = Math.max(0, c.cool - dt);
      const x = c.cx + Math.cos(c.ph) * c.rad, z = c.cz + Math.sin(c.ph) * c.rad, y = Math.max(height(x, z), 0) + c.alt + Math.sin(time * 2 + c.ph * 3) * 1.2;
      c.g.position.set(x, y, z); c.g.rotation.set(0, Math.atan2(-Math.sin(c.ph) * c.sp, Math.cos(c.ph) * c.sp), -Math.sign(c.sp) * .3); flap(c, Math.sin(time * 9 + c.ph * 5) * .6);
      if (c.cool <= 0 && P.hitT <= 0 && Math.hypot(x - rx, y - ry, z - rz) < 2.4) {
        c.cool = 3; P.hitT = 1.5; const lost = Math.min(P.carry, 3); P.carry -= lost; streak = 0; AU.play('hit'); if (lost) toast(t('crow'), 1300); burst(x, y, z, '#202030', 14);
        try { navigator.vibrate && navigator.vibrate(50); } catch (e) {}
      }
    }
  }
  const S = W0.swoop; if (!S) return;
  S.t -= dt;
  if (S.t <= 0 && !S.on && state === 'play') { const a = P.yaw + Math.PI / 2 + rr(-.6, .6), fx = Math.sin(P.yaw), fz = Math.cos(P.yaw); S.on = true; S.u = -75; S.dx = Math.sin(a); S.dz = Math.cos(a); S.cx = rx + fx * 42; S.cz = rz + fz * 42; S.cy = ry + rr(9, 14); S.list.forEach((c) => { c.g.visible = true; }); AU.play('caw'); }
  if (S.on) {
    S.u += dt * 13;
    for (const c of S.list) { const u = S.u + c.oz, x = S.cx + S.dx * u - S.dz * c.ox, z = S.cz + S.dz * u + S.dx * c.ox, y = S.cy + c.oy + Math.sin(time * 1.5 + c.ph) * .8; c.g.position.set(x, y, z); c.g.rotation.set(0, Math.atan2(S.dx, S.dz), Math.sin(time * 1.1 + c.ph) * .2); flap(c, Math.sin(time * 11 + c.ph) * .7); }
    if (S.u > 90) { S.on = false; S.t = rr(22, 34); S.list.forEach((c) => { c.g.visible = false; }); }
  }
}
// small lives around the rider: butterflies over the sunny fields, blossom petals drifting in the almond orchard,
// fireflies over the Rhône at night. They stay within a few metres of the bike, so they cost little.
function buildAmbient(w, G, st) {
  const kind = st.feature === 'river' ? 'firefly' : st.night ? null : 'butterfly'; if (!kind && st.feature !== 'almond') return;
  if (kind === 'butterfly') {
    const cols = st.feature === 'wheat' ? ['#f4f0e6', '#f2c94a', '#ffffff'] : st.feature === 'almond' ? ['#ffffff', '#bfe4ff', '#f6d8e8'] : ['#f2c94a', '#ffffff', '#f08a3a'];
    const wing = texFrom((() => { const cv = mkCanvas(64, 64), c = cv.getContext('2d'); // one painted wing: a large lobe, a small one, dark veins and rim
      const lobe = (x, y, rx, ry, a) => { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 5; c.strokeStyle = '#2a2140'; c.stroke(); }; lobe(30, 20, 28, 14, -.5); lobe(22, 46, 19, 11, .55);
      c.lineWidth = 2; for (const [x, y] of [[52, 8], [56, 22], [38, 52], [24, 58]]) { c.beginPath(); c.moveTo(1, 32); c.lineTo(x, y); c.stroke(); } c.fillStyle = '#2a2140'; for (const [x, y] of [[44, 14], [30, 48]]) { c.beginPath(); c.arc(x, y, 3.4, 0, TAU); c.fill(); } return cv; })());
    const geo = new THREE.PlaneGeometry(.34, .36); geo.translate(.17, 0, 0); geo.rotateX(-Math.PI / 2);
    const bs = []; for (let n = 0; n < (isMobile ? 8 : 14); n++) { const mat = new THREE.MeshBasicMaterial({ map: wing, color: pick(cols), side: THREE.DoubleSide, alphaTest: .4 }); mat.userData.noLit = true; const g = new THREE.Group(), l = new THREE.Mesh(geo, mat), r = new THREE.Mesh(geo, mat); r.scale.x = -1; g.add(l, r); G.add(g); bs.push({ g, l, r, x: 0, z: 0, y: 0, a: rr(0, TAU), ph: rr(0, TAU), init: false }); }
    w.anim.push((dt, tm) => { for (const b of bs) {
      const dx = b.x - P.x, dz = b.z - P.z, cd = Math.hypot(b.x - camera.position.x, b.z - camera.position.z); if (!b.init || dx * dx + dz * dz > 34 * 34 || cd < 5) { // (never right in front of the lens)
        const a = P.yaw + rr(-1.2, 1.2), d = rr(8, 26); b.x = P.x + Math.sin(a) * d; b.z = P.z + Math.cos(a) * d; b.init = true; }
      b.a += Math.sin(tm * .7 + b.ph) * dt * 1.6; b.x += Math.sin(b.a) * dt * 1.6; b.z += Math.cos(b.a) * dt * 1.6;
      b.g.position.set(b.x, height(b.x, b.z) + 1.4 + Math.sin(tm * 2.2 + b.ph) * .5, b.z); b.g.rotation.y = b.a; const f = Math.sin(tm * 18 + b.ph) * 1.1; b.l.rotation.z = f; b.r.rotation.z = -f; } });
  }
  const drift = (n, map, size, col, add, step) => {   // a box of particles that follows the rider and wraps round
    const pos = new Float32Array(n * 3), base = []; for (let k = 0; k < n; k++) base.push([rr(-30, 30), rr(0, 14), rr(-30, 30), rr(0, TAU)]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ map, size, color: col, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true })); m.frustumCulled = false; G.add(m);
    w.anim.push((dt, tm) => { for (let k = 0; k < n; k++) { const b = base[k]; step(b, dt, tm); const wrap = (v, c) => c + ((((v - c + 30) % 60) + 60) % 60) - 30, x = wrap(b[0], P.x), z = wrap(b[2], P.z); pos[k * 3] = x; pos[k * 3 + 1] = height(x, z) + b[1]; pos[k * 3 + 2] = z; } g.attributes.position.needsUpdate = true; if (add) m.material.opacity = .55 + Math.sin(tm * 3) * .25; });
  };
  if (st.feature === 'almond') drift(isMobile ? 160 : 320, TX.blossom, .5, '#ffffff', false, (b, dt, tm) => { b[1] -= dt * .9; b[0] += dt * (1.2 + Math.sin(tm + b[3]) * .8); b[2] += dt * Math.cos(tm * .7 + b[3]) * .6; if (b[1] < 0) b[1] += 14; });
  if (kind === 'firefly') drift(isMobile ? 70 : 130, TX.orb, .55, new THREE.Color(1.6, 1.4, .6), true, (b, dt, tm) => { b[1] = 1 + (Math.sin(tm * .5 + b[3]) + 1) * 2.2; b[0] += Math.sin(tm * .8 + b[3] * 3) * dt * .8; b[2] += Math.cos(tm * .6 + b[3] * 2) * dt * .8; });
}

function ribbonGeo(L, width, lift) {
  const pos = [], nor = [], uv = []; let dist = 0;
  const pt = (k) => { const a = L[Math.max(0, k - 1)], b = L[Math.min(L.length - 1, k + 1)], seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / seg, nz = (b[0] - a[0]) / seg, [x, z] = L[k]; return [[x + nx * width / 2, z + nz * width / 2], [x - nx * width / 2, z - nz * width / 2]]; };
  for (let k = 0; k < L.length - 1; k++) {
    const [l0, r0] = pt(k), [l1, r1] = pt(k + 1), d0 = dist; dist += Math.hypot(L[k + 1][0] - L[k][0], L[k + 1][1] - L[k][1]);
    const V = [[l0, 0, d0], [r1, 1, dist], [r0, 1, d0], [l0, 0, d0], [l1, 0, dist], [r1, 1, dist]];
    for (const [[x, z], u, v] of V) { pos.push(x, height(x, z) + lift, z); nor.push(0, 1, 0); uv.push(u, v / width); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}
function townMats() { // the painted materials every house in every painting is built from
  const NS = (k) => new THREE.Vector2(k, k), lam = (map, nm, extra = {}) => new THREE.MeshLambertMaterial({ map, normalMap: nm || null, normalScale: NS(1.5), vertexColors: true, ...extra });
  const wallMat = lam(TX.stone || TX.plaster, TX.stoneN), roofMat = lam(TX.rooftile || TX.tiles, TX.rooftileN), plasterMat = lam(TX.plaster2 || TX.plaster, TX.plaster2N);
  const woodMat = lam(TX.wood || TX.bark || TX.plaster, TX.woodN), shutMat = lam(TX.louvre || TX.plaster, TX.louvreN), awnMat = lam(TX.stripe || TX.plaster, TX.stripeN, { side: THREE.DoubleSide });
  const winMat = new THREE.MeshBasicMaterial({ map: TX.window, vertexColors: true, color: new THREE.Color(2.0, 1.55, .85) }); winMat.userData.noLit = true;
  const lantMat = new THREE.MeshBasicMaterial({ map: TX.lamp, color: new THREE.Color(1.5, 1.3, 1.05) }); lantMat.userData.noLit = true;
  winMat.onBeforeCompile = (sh) => { sh.uniforms.uTime = windUniform; sh.vertexShader = 'varying vec3 vWw;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWw = (modelMatrix * vec4(transformed, 1.0)).xyz;'); sh.fragmentShader = 'uniform float uTime; varying vec3 vWw;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb *= 0.95 + 0.06 * sin(uTime * (0.8 + fract(vWw.x * 0.13) * 0.7) + vWw.z * 0.3); // a lamp-lit room is never perfectly steady'); }; winMat.customProgramCacheKey = () => 'windowBreath';
  return { wallMat, roofMat, plasterMat, woodMat, shutMat, awnMat, winMat, lantMat };
}
// where each piece of knowledge waits: a small gilded easel with a glowing page, or (with a height) a frame floating in the sky. spots: { name: [x, z, air height or 0] }
function placeLore(w, G, spots) {
  w.spots = spots; // named places: the list of where to go reads them
  const frameMat = new THREE.MeshLambertMaterial({ map: TX.gold, emissive: '#6a4a10' }), legMat = new THREE.MeshLambertMaterial({ color: '#5a3a22' });
  const page = (() => { const cv = mkCanvas(128, 128), c = cv.getContext('2d'); c.fillStyle = '#fff4d0'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#c9a23a'; c.font = '82px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('📖', 64, 70); return texFrom(cv); })();
  (w.p.lore || []).forEach((lo) => {
    const sp = spots[lo.at]; if (!sp) return; const [x, z, air] = sp, g = new THREE.Group(), y = air ? air : roadY(x, z);
    if (!air) { for (const [lx, rz] of [[-.45, .16], [.45, -.16], [0, 0]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.6, 5), legMat); l.position.set(lx, 1.2, lx === 0 ? -.4 : 0); l.rotation.set(lx === 0 ? -.3 : 0, 0, rz); g.add(l); } }
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, .1), frameMat); fr.position.y = air ? 0 : 2.3; g.add(fr);
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .9), new THREE.MeshBasicMaterial({ map: page, color: new THREE.Color(1.5, 1.4, 1.2) })); pg.userData.noLit = true; pg.position.set(0, fr.position.y, .06); g.add(pg);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 })); glow.scale.set(5, 5, 1); glow.position.y = fr.position.y; g.add(glow);
    if (air) g.scale.setScalar(3.2);
    g.position.set(x, y, z); g.userData.noPaint = true; G.add(g);
    if (!air) w.colliders.push({ x, z, r: .8 });
    w.lore.push({ lo, g, glow, x, y: y + (air ? 0 : 2.3), z, air, got: (loreGot()[w.p.id] || []).includes(lo.id) });
  });
  w.anim.push((dt, tm) => { for (const k of w.lore) { k.g.rotation.y = Math.atan2(P.x - k.x, P.z - k.z); k.glow.material.opacity = k.got ? .12 : .45 + Math.sin(tm * 2.4 + k.x) * .2; k.g.position.y = k.y - (k.air ? 0 : 2.3) + (k.air ? Math.sin(tm * 1.2) * 1.5 : 0); } });
}
// App / H5 slots out in the countryside: no shopping street here, so each painting has a few stalls in its own idiom by the paths.
// Each one opens exactly like a shop in town (ride up, step off, go in). Which shops appear rotates from painting to painting; one is always to let.
const STALL_STYLE = { // roof: 'roof' (a pitched cover) or 'parasol'; cover and trim colours; what stands beside it
  wheat: { roof: 'roof', cover: '#d8b860', trim: '#8a5a30', extra: 'sheaf' },
  sunflowers: { roof: 'parasol', cover: '#f6d23a', trim: '#ffffff', extra: 'crate' },
  rhone: { roof: 'roof', cover: '#2f4a8a', trim: '#d8b060', extra: 'lantern' },
  almond: { roof: 'parasol', cover: '#f6e8ec', trim: '#7ab0a0', extra: 'bench' }
};
function buildStalls(w, G, st, C) {
  const S = STALL_STYLE[w.p.id]; if (!S) return;
  const ci = Object.keys(STALL_STYLE).indexOf(w.p.id), apps = SHOPS.filter((d) => !d.rent && !d.builtin), lets = SHOPS.filter((d) => d.rent), k0 = ci * 3 + Math.floor(ci / 2); // 0, 3, 7, 10: no two fields show the same three
  const defs = [apps[k0 % apps.length], apps[(k0 + 1) % apps.length], apps[(k0 + 2) % apps.length], lets[ci % lets.length]].filter(Boolean);
  const lanes = [...C.lanes].sort((a, b) => b.length - a.length), M = townMats(), wood = [], cover = [], trim = [], glow = [];
  defs.forEach((def, i) => {
    const L = lanes[i % lanes.length], f = [.34, .5, .62, .44][i], k = (() => { let q = clamp(Math.round(f * (L.length - 1)), 2, L.length - 3); while (q < L.length - 3 && Math.hypot(...L[q]) < 34) q++; return q; })(); // never on top of the spot where the ride begins
    const [x0, z0] = L[k - 1], [x1, z1] = L[k + 1], sg = Math.hypot(x1 - x0, z1 - z0) || 1, sd = i % 2 ? 1 : -1, nx = -(z1 - z0) / sg * sd, nz = (x1 - x0) / sg * sd;
    const x = L[k][0] + nx * 8.5, z = L[k][1] + nz * 8.5, y = height(x, z), yaw = Math.atan2(-nx, -nz), H = M4(x, y, z, 0, yaw, 0);
    const at = (g, m, list, col = [1, 1, 1]) => list.push([g, H.clone().multiply(m), col]);
    at(new THREE.BoxGeometry(3.4, 1.25, 1.2), M4(0, .62, .5), wood, hex3('#a8733a'));                 // the counter
    at(new THREE.BoxGeometry(3.6, .12, 1.4), M4(0, 1.3, .5), wood, hex3(S.trim));                     // its top
    for (const sx of [-1.6, 1.6]) at(new THREE.CylinderGeometry(.08, .08, 3.4, 6), M4(sx, 1.7, -.2), wood, hex3('#6a4a2a'));
    at(new THREE.BoxGeometry(3.4, 2.2, .1), M4(0, 2.2, -.3), wood, hex3('#8a5a30'));                  // back board
    if (S.roof === 'roof') { at(new THREE.BoxGeometry(4.2, .14, 2.6), M4(0, 3.75, .45, -.28), cover, hex3(S.cover)); at(new THREE.BoxGeometry(4.2, .3, .06), M4(0, 3.38, 1.72), cover, hex3(S.trim)); }
    else { at(new THREE.ConeGeometry(3.1, 1.1, 14, 1, true), M4(0, 4.3, .3), cover, hex3(S.cover)); at(new THREE.CylinderGeometry(.06, .06, 4.3, 5), M4(0, 2.15, -.42), wood, hex3('#ffffff')); } // the parasol's pole stands behind the name board
    if (S.extra === 'sheaf' && TX.sprites2) spriteField(G, 'sheaf', 2.6, [[x + Math.cos(yaw) * 2.6, y - .1, z - Math.sin(yaw) * 2.6, 1]]);
    if (S.extra === 'crate') for (const ox of [-2.4, 2.4]) at(new THREE.BoxGeometry(.9, .7, .9), M4(ox, .35, 1), wood, hex3('#b08a52'));
    if (S.extra === 'lantern') for (const ox of [-1.9, 1.9]) { const p = new THREE.Vector3(ox, 3, 1.5).applyMatrix4(H); glow.push(p.x, p.y, p.z); }
    if (S.extra === 'bench') at(new THREE.BoxGeometry(2.4, .12, .6), M4(0, .7, 2.6), wood, hex3('#a8733a'));
    { // the name board along the top and the shop's emblem on the counter front
      const tx = shopSign(def), F = new THREE.Vector3();
      const band = new THREE.Mesh(new THREE.PlaneGeometry(3.3, .66), new THREE.MeshBasicMaterial({ map: tx.band, color: new THREE.Color(1.2, 1.15, 1.05) })); band.userData.noPaint = true; band.applyMatrix4(H.clone().multiply(M4(0, 2.62, -.22))); G.add(band);
      const em = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: tx.icon, color: new THREE.Color(1.2, 1.15, 1.05), transparent: true, alphaTest: .1 })); em.userData.noPaint = true; em.applyMatrix4(H.clone().multiply(M4(0, .7, 1.12))); G.add(em);
      const door = F.set(0, 0, 1.6).applyMatrix4(H).clone(), stand = new THREE.Vector3(0, 0, 4.2).applyMatrix4(H);
      w.shops.push({ def, door, stand, out: [Math.sin(yaw), Math.cos(yaw)], y }); w.lights.push({ x: stand.x, z: stand.z, r: 9, I: st.night ? .9 : .4 });
    }
    w.colliders.push({ x, z, r: 2.2 });
  });
  for (const [list, mat] of [[wood, M.woodMat], [cover, M.awnMat], [trim, M.woodMat]]) if (list.length) G.add(new THREE.Mesh(mergeGeos(list), mat));
  if (glow.length) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glow, 3)); G.add(new THREE.Points(gg, new THREE.PointsMaterial({ map: TX.glowY, size: 2.6, color: new THREE.Color(1.6, 1.1, .5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); }
}
// The countryside paintings get their own wonders: two star vortices, the knowledge frames, and two or three secret places drawn from the painting itself.
function buildCountryWonders(w, G, st, C, farms) {
  const won = won0(w), pid = w.p.id, M = townMats(), Pc = { walls: [], plaster: [], roofs: [], wood: [], shut: [], awn: [], wins: [], lant: [], flowers: [] };
  const byLen = [...C.lanes].sort((a, b) => b.length - a.length);
  const at = (L, f, side = 5.5) => { const k = clamp(Math.round(f * (L.length - 1)), 1, L.length - 2), [x0, z0] = L[k - 1], [x1, z1] = L[k + 1], sg = Math.hypot(x1 - x0, z1 - z0) || 1; return [L[k][0] - (z1 - z0) / sg * side, L[k][1] + (x1 - x0) / sg * side]; };
  const pastEnd = (L, d) => { const a = L[L.length - 4], b = L[L.length - 1], sg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [b[0] + (b[0] - a[0]) / sg * d, b[1] + (b[1] - a[1]) / sg * d]; };
  const away = (a, r) => [Math.cos(a) * r, Math.sin(a) * r];
  const sqA = Math.atan2(C.square[1], C.square[0]), gy = (x, z) => height(x, z);
  const f0 = farms[0], f0d = Math.hypot(f0.x, f0.z) || 1, f1 = farms[1] || farms[0];
  const spots = { start: [...at(C.lanes[0], .1), 0], square: [C.square[0] + 6, C.square[1] + 6, 0], farm: [f0.x * (f0d - 18) / f0d, f0.z * (f0d - 18) / f0d, 0], path: [...at(byLen[0], .72), 0], far: [...at(byLen[1] || byLen[0], .9), 0], field: [...away(sqA + 2.2, 120), 0], sky: [...away(sqA + 1, 60), 92] };
  addVortices(won, G, [[...away(sqA + 2.6, 150).slice(0, 1), 92, away(sqA + 2.6, 150)[1]], [away(sqA - 1.8, 160)[0], 106, away(sqA - 1.8, 160)[1]]]);
  const wood = hex3('#8a5a30'), H3 = (x, z, yaw, s2 = HS) => M4(x, gy(x, z) - .5, z, 0, yaw, 0, s2);
  if (pid === 'wheat') {
    { // where three paths meet, out in the wheat: a weathered signpost
      const [x, z] = away(sqA + Math.PI, 13), y = gy(x, z), parts = [[new THREE.CylinderGeometry(.2, .24, 5.2, 6), M4(x, y + 2.6, z), wood]];
      for (const [a, h2] of [[.3, 4.6], [2.4, 4.0], [4.3, 3.4]]) parts.push([new THREE.BoxGeometry(2.6, .55, .12), M4(x + Math.cos(a) * 1.25, y + h2, z - Math.sin(a) * 1.25, 0, a), hex3('#d8b880')]);
      addSecret(w, G, 'crossroads', x, y + 1, z, 7, parts, () => { if (W.swoop) W.swoop.t = 0; burst(x, y + 3, z, '#2a2a3a', 30); });
      w.colliders.push({ x, z, r: .6 }); spots.crossroads = [x + 4, z + 3, 0];
    }
    { // the church at Auvers, far over the fields, its roof the blue-violet of his painting of it
      const [x, z] = away(sqA + Math.PI, 262), yaw = Math.atan2(-x, -z), H = H3(x, z, yaw, 1.4);
      houseParts({ w: 20, d: 8.5, h: 7.5, rh: 4.6, wallC: '#cbbfa8', roofC: '#4a5a9a', door: false, chimney: false, simple: true, rows: [3.8], winH: 3.2, winW: 1.1, allLit: true }, Pc, H, H);
      Pc.walls.push([new THREE.BoxGeometry(5.6, 17, 5.6), H.clone().multiply(M4(-12.5, 7.5, 0)), hex3('#bdb19a')]);
      Pc.roofs.push([new THREE.ConeGeometry(4.4, 9, 4), H.clone().multiply(M4(-12.5, 20.5, 0, 0, Math.PI / 4, 0)), hex3('#3e4c8a')]);
      w.colliders.push({ x, z, r: 15 });
      const d = new THREE.Vector3(0, 0, 9).applyMatrix4(H); addSecret(w, G, 'auvers', d.x, gy(d.x, d.z) + 1, d.z, 9);
    }
  } else if (pid === 'sunflowers') {
    { // the giant sunflower: a stem you fly up beside, a face as wide as a cottage
      const [x, z] = away(sqA + 1.7, 96), y = gy(x, z), Hs = 30, face = Math.atan2(-x, -z), parts = [[new THREE.CylinderGeometry(.7, 1.1, Hs, 8), M4(x, y + Hs / 2, z), hex3('#4f7d32')]];
      for (const [hy, a] of [[8, .4], [13, 2.6], [19, 4.4], [24, 1.3]]) parts.push([new THREE.SphereGeometry(1, 10, 6).scale(3.6, .3, 1.5), M4(x + Math.cos(a) * 2.6, y + hy, z + Math.sin(a) * 2.6, 0, -a, .35), hex3('#5a8a34')]);
      const head = M4(x, y + Hs + 1, z, -.35, face, 0);
      parts.push([new THREE.SphereGeometry(4.6, 24, 12).scale(1, 1, .38), head.clone().multiply(M4(0, 0, .4)), hex3('#5a3212')], [new THREE.SphereGeometry(4.9, 20, 10).scale(1, 1, .3), head.clone().multiply(M4(0, 0, -.5)), hex3('#4f7d32')]);
      for (const [ring, n2, len, off, col] of [[0, 22, 3.6, 0, '#f4c21e'], [1, 18, 3.0, .5, '#e89a12']]) for (let k = 0; k < n2; k++) { const a = (k + off) / n2 * TAU, rr2 = 4.6 + len * .42; parts.push([new THREE.SphereGeometry(1, 10, 6).scale(len * .55, len * .2, .16), head.clone().multiply(M4(Math.cos(a) * rr2, Math.sin(a) * rr2, -.15 - ring * .25, 0, ring ? .25 : .12, a)), hex3(col)]); }
      w.colliders.push({ x, z, r: 1.6 });
      addSecret(w, G, 'giant', x, y + Hs + 4, z, 8, parts, () => { for (let k = 0; k < 6; k++) setTimeout(() => burst(x + rr(-6, 6), y + Hs + rr(0, 6), z + rr(-6, 6), '#ffd34a', 24), k * 180); });
      spots.giant = [x + 6, z + 5, 0];
    }
    { // the Yellow House: his house in Arles, yellow walls and green shutters
      const [x, z] = away(sqA - 2.3, 236), yaw = Math.atan2(-x, -z), H = H3(x, z, yaw);
      houseParts({ w: 11, d: 7, h: 7.6, rh: 2.2, wallC: '#f2c43a', roofC: '#c86a4a', doorC: '#3f8a4a', shutC: '#3f8a4a', plaster: true, allLit: true, doorX: 0, chx: .3 }, Pc, H, H);
      w.colliders.push({ x, z, r: 10, box: [Math.cos(yaw), Math.sin(yaw), 11 * HS / 2 + WALL_GAP, 7 * HS / 2 + WALL_GAP] });
      const d = new THREE.Vector3(0, 0, 7 / 2 + 2.4).applyMatrix4(H); addSecret(w, G, 'yellowhouse', d.x, gy(d.x, d.z) + 1, d.z, 7); spots.yellowhouse = [d.x + 6, d.z, 0];
    }
  } else if (pid === 'rhone') {
    const zr = (x) => riverZ(x);
    // the Plough over the river, as in the painting: seven stars to join in order
    addConstellation(won, G, [-46, 96, zr(-20) + 70], [[0, 0, 0], [7, 2, 0], [13, 1, 0], [19, -1, 0], [20, -7, 0], [28, -8, 0], [29, -2, 0]], 2.2, 'dipper');
    spots.dipper = [-10, zr(-10) + 58, 82];
    { // two boats drawn up at the bank, their lamps unlit until you come
      const x = 26, z = zr(26) - 12, lamps = [];
      if (TX.sprites2) spriteField(G, 'boat', 3.4, [[x - 3, gy(x - 3, z) - .1, z, 1.1, .5], [x + 4, gy(x + 4, z + 2) - .1, z + 2, 1, -.4]]);
      for (const [lx, lz] of [[x - 3, z], [x + 4, z + 2]]) { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); l.scale.set(4, 4, 1); l.position.set(lx, gy(lx, lz) + 2.2, lz); G.add(l); lamps.push(l); }
      const lampsOn = () => lamps.forEach((l) => { l.material.opacity = 1; w.lights.push({ x: l.position.x, z: l.position.z, r: 9, I: .8 }); });
      const s2 = addSecret(w, G, 'boats', x, gy(x, z) + 1, z, 7, null, () => { lampsOn(); bakeLights(w); });
      if (s2.got) lampsOn(); // (the world's light is baked once it is built)
      spots.bank = [x - 8, z - 6, 0]; spots.promenade = [...at(C.lanes[0], .62, -4.5), 0];
    }
    { const x = -70, z = zr(-70); addSecret(w, G, 'reflection', x, 1.2, z, 7, null, () => { for (let k = 0; k < 8; k++) setTimeout(() => burst(x + rr(-8, 8), -.8, z + rr(-5, 5), k % 2 ? '#ffe27a' : '#cfe3ff', 20), k * 140); }); }
  } else if (pid === 'almond') {
    { // a great almond branch across the sky, as close as the branches in the painting: fly along it to its tip
      const [x, z] = away(sqA + 2.0, 110), y = gy(x, z), dir = sqA + 2.0 + Math.PI, ux = Math.cos(dir), uz = Math.sin(dir);
      const pts = [[0, -2, 0], [1.5, 11, .4], [6.5, 26, -.6], [18, 40, .9], [33, 49, -.8], [48, 52, 1.4], [60, 49, 0]].map(([f, h2, s2]) => new THREE.Vector3(x + ux * f - uz * s2, y + h2, z + uz * f + ux * s2));
      const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(curve, 40, 1.6, 8);
      { const p2 = tube.attributes.position, c3 = new THREE.Vector3(); for (let k = 0; k < p2.count; k++) { const t2 = Math.floor(k / 9) / 40, cp = curve.getPoint(t2); c3.fromBufferAttribute(p2, k).sub(cp).multiplyScalar(1.75 - 1.5 * Math.pow(t2, .7)).add(cp); p2.setXYZ(k, c3.x, c3.y, c3.z); } tube.computeVertexNormals(); }
      const twigs = []; for (let k = 0; k < 9; k++) { const t2 = .25 + k * .08, cp = curve.getPoint(t2), a = rr(0, TAU), L = rr(5, 10), e = cp.clone().add(new THREE.Vector3(Math.cos(a) * L * .7, rr(1, 4), Math.sin(a) * L * .7)); twigs.push([new THREE.TubeGeometry(new THREE.LineCurve3(cp, e), 2, .32, 5), null, hex3('#7a8a6a')]); }
      { const uv = tube.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 9, uv.getY(k) * 2); }
      G.add(new THREE.Mesh(mergeGeos([[tube, null, [2.1, 2.2, 1.9]], ...twigs.map((q) => [q[0], null, [1.8, 1.9, 1.6]])]), paintable(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true, map: TX.bark || null, emissive: '#1c2a2c' }), { userData: { rim: true } }))));
      const bl = [], bc = [], c = new THREE.Color(); for (let k = 0; k < 420; k++) { const f = rr(.3, 1), tw = rnd() < .5, cp = curve.getPoint(f), sp3 = tw ? 6 : 2.2; bl.push(cp.x + rr(-sp3, sp3), cp.y + rr(-1.2, 3.2), cp.z + rr(-sp3, sp3)); c.set(pick(['#ffffff', '#fff3f0', '#ffe6ea', '#f6fff2'])); bc.push(c.r, c.g, c.b); }
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bl, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
      G.add(new THREE.Points(bg, new THREE.PointsMaterial({ map: TX.blossom, size: 2.1, vertexColors: true, alphaTest: .4, transparent: false })));
      w.colliders.push({ x, z, r: 1.6 });
      const tip = pts[pts.length - 1];
      addSecret(w, G, 'branch', tip.x, tip.y, tip.z, 8, null, () => { for (let k = 0; k < 10; k++) setTimeout(() => burst(tip.x + rr(-8, 8), tip.y + rr(-2, 6), tip.z + rr(-8, 8), k % 2 ? '#ffffff' : '#ffd8e4', 26), k * 150); });
      const mid = curve.getPoint(.55); spots.branch = [mid.x, mid.z, mid.y + 6];
    }
    { // a cradle under an almond tree beside a farmhouse, a blue blanket in it
      const fd = Math.hypot(f1.x, f1.z) || 1, x = f1.x * (fd - 16) / fd + 6, z = f1.z * (fd - 16) / fd, y = gy(x, z), yaw = Math.atan2(-x, -z);
      const R = M4(x, y, z, 0, yaw, 0, 1.4), q = (g, m, col) => [g, R.clone().multiply(m), hex3(col)];
      const parts = [q(new THREE.BoxGeometry(1.5, .7, 2.6), M4(0, .85, 0), '#b07a42'), q(new THREE.BoxGeometry(1.3, .3, 2.3), M4(0, 1.15, 0), '#3a6ab8'), q(new THREE.TorusGeometry(1.6, .09, 5, 16, 1.1), M4(.75, 1.7, 0, 0, Math.PI / 2, Math.PI / 2 + 1.1 / 2 + Math.PI), '#8a5a30'), q(new THREE.TorusGeometry(1.6, .09, 5, 16, 1.1), M4(-.75, 1.7, 0, 0, Math.PI / 2, Math.PI / 2 + 1.1 / 2 + Math.PI), '#8a5a30'), q(new THREE.BoxGeometry(1.6, 1.1, .12), M4(0, 1.35, -1.25), '#b07a42')];
      if (TX.sprites2) spriteField(G, 'almondtree', 11, [[x - 4, y - .2, z - 3, 1.1]]);
      addSecret(w, G, 'cradle', x, y + 1, z, 5.5, parts); w.colliders.push({ x, z, r: 1.6 }); spots.cradle = [x + 4, z + 4, 0];
    }
  }
  for (const [list, mat] of [[Pc.walls, M.wallMat], [Pc.plaster, M.plasterMat], [Pc.roofs, M.roofMat], [Pc.wood, M.woodMat], [Pc.shut, M.shutMat], [Pc.awn, M.awnMat], [Pc.wins, M.winMat], [Pc.lant, M.lantMat]]) if (list && list.length) G.add(new THREE.Mesh(mergeGeos(list), mat));
  placeLore(w, G, spots);
}
// the wonders a painting can hold (vortices, shooting stars, a constellation, secrets); a world gets the set on first use
function won0(w) { return w.won || (w.won = { vortex: [], meteors: [], stars: [], starNext: 0, secrets: [], bellT: 40, doves: [], meteorT: 14, ride: null }); }
// the café itself: a long yellow wall, a great sloping awning lit from beneath, the terrace boards, the gas lantern on its bracket
function buildCafe(w, G, V, P) {
  const c = V.cafe, y0 = height(c.x, c.z) - .5, H = M4(c.x, y0, c.z, 0, c.yaw, 0, HS), F = c.d / 2, front = c.z + F;
  houseParts({ w: c.w / HS, d: c.d / HS, h: 10.6, rh: 1.8, rows: [2.2, 5.6, 8.6], wallC: '#f4c43c', roofC: '#8a6a5a', doorC: '#2a4a8a', shutC: '#2f5a8a', plaster: true, allLit: true, doorX: -4, chx: .3 }, P, H, H);
  w.colliders.push({ x: c.x, z: c.z, r: 12, box: [1, 0, c.w / 2 + WALL_GAP, c.d / 2 + WALL_GAP] });
  const L = c.x - c.w / 2 + 1, R = c.x + c.w / 2 - 1, zOut = c.terrace[1] + 9, yIn = y0 + 9.6, yOut = y0 + 5.6;
  const glowMat = (col, em, k = 1) => { const m = new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: k, side: THREE.DoubleSide }); m.userData.noLit = true; return m; };
  { // the awning: one great slope out from the wall, and its scalloped valance
    const slope = quadGeo([L, yIn, front], [R, yIn, front], [R, yOut, zOut], [L, yOut, zOut], [0, 1, .3], 8, 2);
    const val = new THREE.PlaneGeometry(R - L, 1.3); val.translate((L + R) / 2, yOut - .65, zOut);
    const side = [quadGeo([L, yIn, front], [L, yOut, zOut], [L, yOut - 1.3, zOut], [L, yIn - .6, front], [-1, 0, 0], 2, 1), quadGeo([R, yOut, zOut], [R, yIn, front], [R, yIn - .6, front], [R, yOut - 1.3, zOut], [1, 0, 0], 2, 1)];
    const awTex = (() => { const cv = mkCanvas(256, 256), cx = cv.getContext('2d'); cx.fillStyle = '#f2b42c'; cx.fillRect(0, 0, 256, 256); cx.lineCap = 'round';
      for (let k = 0; k < 900; k++) { const x = rnd() * 256, y = rnd() * 256, l = rr(10, 34); cx.strokeStyle = pick(['#e8941c', '#ffd04a', '#f6c23a', '#d9801a', '#fff0a0', '#f0a828']); cx.globalAlpha = rr(.45, .9); cx.lineWidth = rr(3, 7); cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + rr(-4, 4), y + l / 2, x + rr(-6, 6), y + l); cx.stroke(); }
      const tx = texFrom(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx; })();
    const awM = new THREE.MeshLambertMaterial({ map: awTex, emissive: '#ffffff', emissiveMap: awTex, emissiveIntensity: .55, side: THREE.DoubleSide }); awM.userData.noLit = true;
    G.add(new THREE.Mesh(mergeGeos([[slope, null, [1, 1, 1]], [val, null, [1, 1, 1]], ...side.map((g) => [g, null, [1, 1, 1]])]), awM));
    const rods = []; for (let x = L + 3; x < R; x += 7) rods.push([new THREE.CylinderGeometry(.06, .06, Math.hypot(zOut - front, yIn - yOut), 5), M4(x, (yIn + yOut) / 2 - .2, (front + zOut) / 2, Math.atan2(zOut - front, yIn - yOut)), hex3('#3a2a18')]);
    G.add(new THREE.Mesh(mergeGeos(rods), new THREE.MeshLambertMaterial({ vertexColors: true })));
  }
  { // the terrace: warm boards under the awning, raised a step off the cobbles
    const fl = new THREE.BoxGeometry(R - L + 2, .3, zOut - front + 1); fl.translate((L + R) / 2, y0 + .62, (front + zOut) / 2);
    G.add(new THREE.Mesh(fl, glowMat('#e0a040', '#8a5414', .5)));
  }
  { // the gas lantern on its iron bracket, burning brighter than anything in the square
    const lx = R - 3, lz = zOut - 2.2, ly = yOut - 1.6;
    const parts = [[new THREE.BoxGeometry(.08, .08, 2.4), M4(lx, ly + 1.3, lz - 1.2), hex3('#2a2018')], [new THREE.BoxGeometry(.06, 1.2, .06), M4(lx, ly + .7, lz), hex3('#2a2018')]];
    G.add(new THREE.Mesh(mergeGeos(parts), new THREE.MeshLambertMaterial({ vertexColors: true })));
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.1, .9), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, .7) })); lamp.material.userData.noLit = true; lamp.position.set(lx, ly, lz); G.add(lamp);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .9 })); halo.scale.set(9, 9, 1); halo.position.copy(lamp.position); G.add(halo);
    c.lantern = [lx, ly, lz];
    addSecret(w, G, 'lantern', lx, ly - 1, lz, 3.6);
  }
  // the terrace itself, and the top of the tower at the end of the street
  addSecret(w, G, 'terrace', c.terrace[0], y0 + 1.5, c.terrace[1], 4.5);
  { const tt = won0(w).towerTop; if (tt) addSecret(w, G, 'tower', tt[0], tt[1] - 6, tt[2], 9); }
  addVortices(won0(w), G, [[-120, 96, 110], [140, 104, -60]]);
  // the light that makes the painting: a yellow pool over the terrace and out across the cobbles
  for (let x = L + 4; x < R; x += 8) w.lights.push({ x, z: (front + zOut) / 2, r: 15, I: 1.5 }, { x, z: zOut + 7, r: 13, I: .8 });
  // the tree that leans in at the right of the painting, and a second across the square
  if (TX.sprites) spriteField(G, 'olive', 12, [[V.plaza.PX - 3, height(V.plaza.PX - 3, -V.plaza.PZ + 5), -V.plaza.PZ + 5, 1.3], [-V.plaza.PX + 4, height(-V.plaza.PX + 4, V.plaza.PZ - 4), V.plaza.PZ - 4, 1.1]]);
}
function buildVillage(w, G, V, addCypresses) {
  const I = new THREE.Matrix4();
  const { wallMat, roofMat, plasterMat, woodMat, shutMat, awnMat, winMat, lantMat } = townMats();
  w.villageMats = { wallMat, roofMat };
  const P = { walls: [], plaster: [], roofs: [], wood: [], shut: [], awn: [], wins: [], lant: [], flowers: [] };
  const put0 = (list, g, m) => { if (list) list.push([g, m, [1, 1, 1]]); };
  for (const h of V.houses) {
    w.colliders.push({ x: h.x, z: h.z, r: h.r, box: [Math.cos(h.yaw), Math.sin(h.yaw), h.w / 2 + WALL_GAP, h.d / 2 + WALL_GAP] });
    const H = M4(h.x, height(h.x, h.z) - .5, h.z, 0, h.yaw, 0, HS);
    houseParts({ ...h, w: h.w / HS, d: h.d / HS }, h.light ? { ...P, wins: (h.winParts = []) } : P, H, H); // a cottage waiting for its light keeps its own panes
    if (h.shop) { // the name over the door, a little sign hung out over the street, and where to stop
      const F = h.d / HS / 2, w0 = h.w / HS, sw = Math.min(w0 - 1.4, 6.4), v = new THREE.Vector3(), tx = shopSign(h.shop);
      const fascia = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 5), new THREE.MeshBasicMaterial({ map: tx.band, color: new THREE.Color(1.25, 1.2, 1.1) })); fascia.userData.noPaint = true; fascia.applyMatrix4(H.clone().multiply(M4(0, 4.72, F + .1))); G.add(fascia);
      const hang = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.1, 1.1), [new THREE.MeshBasicMaterial({ map: tx.icon, color: new THREE.Color(1.2, 1.15, 1.05) }), new THREE.MeshBasicMaterial({ map: tx.icon, color: new THREE.Color(1.2, 1.15, 1.05) }), ...[0, 1, 2, 3].map(() => new THREE.MeshBasicMaterial({ color: '#3a2a18' }))]); hang.userData.noPaint = true; hang.applyMatrix4(H.clone().multiply(M4(w0 / 2 - .5, 5.5, F + .95))); G.add(hang);
      put0(P.wood, new THREE.BoxGeometry(.07, .07, 1.5), H.clone().multiply(M4(w0 / 2 - .5, 6.12, F + .75)));
      const door = v.set(0, 0, F + 1.2).applyMatrix4(H).clone(), stand = v.set(0, 0, F + 3.4).applyMatrix4(H).clone();
      w.shops.push({ def: h.shop, door, stand, out: [Math.sin(h.yaw), Math.cos(h.yaw)], y: height(h.x, h.z) }); w.lights.push({ x: stand.x, z: stand.z, r: 10, I: .9 });
    }
  }
  // the things that make a street feel lived in: warm light spilling from every door, lavender and roses along the verges
  {
    const lav = [], rose = [], v = new THREE.Vector3();
    for (const h of V.houses) {
      const H = M4(h.x, height(h.x, h.z) - .5, h.z, 0, h.yaw, 0, HS), d0 = h.d / HS, p = v.set(0, 3.2, d0 / 2 + 1.6).applyMatrix4(H);
      V.lamps.push({ x: p.x, z: p.z, y: p.y, k: 0, wall: true, house: h.light ? h : null }); h.lx = p.x; h.lz = p.z;
    }
    for (const L of V.lanes) for (let k = 1; k < L.length - 1; k++) for (const sd of [1, -1]) {
      if (rnd() > (isMobile ? .3 : .5)) continue;
      const [x0, z0] = L[k - 1], [x1, z1] = L[k + 1], seg = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / seg * sd, nz = (x1 - x0) / seg * sd, off = rr(4.4, 5.4), x = L[k][0] + nx * off, z = L[k][1] + nz * off;
      if (Math.hypot(x, z) < 38 || V.occAt(L[k][0] + nx * 7.5, L[k][1] + nz * 7.5) !== 0) continue;
      (rnd() < .22 ? rose : lav).push([x, height(x, z) - .1, z, rr(.8, 1.3)]);
    }
    if (TX.sprites) { spriteField(G, 'lavender', 2.1, lav); spriteField(G, 'rose', 2.7, rose); }
  }
  // the church: a long nave and a needle spire, the tallest thing in the valley
  {
    const c = V.church, y = height(c.x, c.z) - .4, CS = 1.3, H = M4(c.x, y, c.z, 0, c.yaw, 0, CS);
    if (c.towerOnly) { // the dark tower at the end of the street in the café painting
      P.walls.push([new THREE.BoxGeometry(7, 34, 7), H.clone().multiply(M4(0, 15, 0)), hex3('#3a3a6a')], [new THREE.BoxGeometry(7.6, .6, 7.6), H.clone().multiply(M4(0, 31, 0)), hex3('#2a2a52')], [new THREE.BoxGeometry(4.6, 6, 4.6), H.clone().multiply(M4(0, 35, 0)), hex3('#34345e')]);
      P.roofs.push([new THREE.ConeGeometry(3.6, 9, 4), H.clone().multiply(M4(0, 42.5, 0, 0, Math.PI / 4, 0)), hex3('#2a2a50')]);
      for (const [ry, ox, oz] of [[Math.PI / 2, 2.32, 0], [-Math.PI / 2, -2.32, 0], [0, 0, 2.32], [Math.PI, 0, -2.32]]) P.wins.push([new THREE.PlaneGeometry(1.4, 2.6), H.clone().multiply(M4(ox, 35, oz, 0, ry, 0)), [1, 1, 1]]);
      w.colliders.push({ x: c.x, z: c.z, r: 6.5 }); won0(w).towerTop = [c.x, y + 48 * CS, c.z];
    } else {
    houseParts({ w: 24, d: 11, h: 10, rh: 6.5, wallC: '#e8e2d6', roofC: '#a8a0e8', door: false, chimney: false, simple: true, rows: [5.4], winH: 4.2, winW: 1.3, allLit: true }, P, H, H);
    P.walls.push([new THREE.BoxGeometry(6.4, 24, 6.4), H.clone().multiply(M4(14.5, 10.5, 0)), hex3('#d2ccbc')]);
    P.roofs.push([new THREE.ConeGeometry(5, 24, 4), H.clone().multiply(M4(14.5, 34.5, 0, 0, Math.PI / 4, 0)), hex3('#8a96d8')]);
    P.walls.push([new THREE.PlaneGeometry(2.2, 3.8), H.clone().multiply(M4(17.76, 1.9, 0, 0, Math.PI / 2, 0)), hex3('#3a2418')]);
    for (const yb of [9.4, 15.2, 21.6]) P.walls.push([new THREE.BoxGeometry(6.9, .5, 6.9), H.clone().multiply(M4(14.5, yb, 0)), hex3('#9a94a8')]);
    P.wins.push([new THREE.CircleGeometry(1.5, 14), H.clone().multiply(M4(17.76, 12.2, 0, 0, Math.PI / 2, 0)), [1, 1, 1]]);
    P.wins.push([new THREE.PlaneGeometry(1.1, 2.6), H.clone().multiply(M4(17.76, 6.4, 0, 0, Math.PI / 2, 0)), [1, 1, 1]]);
    for (const [ry, ox, oz] of [[Math.PI / 2, 3.26, 0], [-Math.PI / 2, -3.26, 0], [0, 0, 3.26], [Math.PI, 0, -3.26]]) P.wins.push([new THREE.PlaneGeometry(1.5, 3), H.clone().multiply(M4(14.5 + ox, 18.5, oz, 0, ry, 0)), [1, 1, 1]]);
    w.colliders.push({ x: c.x, z: c.z, r: 11 }, { x: c.x + Math.cos(c.yaw) * 14.5 * CS, z: c.z - Math.sin(c.yaw) * 14.5 * CS, r: 5.6 }, { x: c.x - Math.cos(c.yaw) * 10 * CS, z: c.z + Math.sin(c.yaw) * 10 * CS, r: 8 });
    const star = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); star.scale.set(16, 16, 1);
    star.position.set(c.x + Math.cos(c.yaw) * 14.5 * CS, y + 48 * CS, c.z - Math.sin(c.yaw) * 14.5 * CS); G.add(star);
    w.anim.push((dt, tm) => { star.material.rotation = tm * .4; star.material.opacity = lerp(star.material.opacity, PAINT.complete ? 1 : 0, clamp(dt * 2, 0, 1)); });
    }
  }
  // lanes and the square
  {
    const mat = new THREE.MeshLambertMaterial({ map: TX.cobble, normalMap: TX.cobbleN || null, normalScale: new THREE.Vector2(1.6, 1.6), color: '#aab4dc', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const parts = V.lanes.map((L) => [ribbonGeo(L, 7.4, .16), null, [1, 1, 1]]);
    { const kerbs = []; for (const L of V.lanes) for (const sd of [1, -1]) { const K = L.map(([x, z], k) => { const a = L[Math.max(0, k - 1)], b = L[Math.min(L.length - 1, k + 1)], sg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x - (b[1] - a[1]) / sg * 3.92 * sd, z + (b[0] - a[0]) / sg * 3.92 * sd]; }).filter(([x, z]) => Math.hypot(x, z) > 37.5); if (K.length > 2) kerbs.push([ribbonGeo(K, .5, .3), null, [1, 1, 1]]); }
      G.add(new THREE.Mesh(mergeGeos(kerbs), new THREE.MeshLambertMaterial({ map: TX.stone || TX.plaster, normalMap: TX.stoneN || null, color: '#9aa2c8' }))); }
    const sq = V.plaza ? new THREE.PlaneGeometry(V.plaza.PX * 2 + 10, V.plaza.PZ * 2 + 10, 24, 20) : new THREE.CircleGeometry(36, 48, 0, TAU); sq.rotateX(-Math.PI / 2);
    const sp = sq.attributes.position, su = sq.attributes.uv; for (let k = 0; k < sp.count; k++) { const x = sp.getX(k), z = sp.getZ(k); sp.setY(k, height(x, z) + .2); su.setXY(k, x / 7.4, z / 7.4); }
    parts.push([sq, null, [1, 1, 1]]);
    G.add(new THREE.Mesh(mergeGeos(parts), mat));
    const wht = [1, 1, 1], put2 = (list, g, m, c) => list.push([g, m, c || wht]);
    if (!V.plaza) { // a well in the square
    const well = [[new THREE.CylinderGeometry(2.2, 2.4, 1.6, 12), M4(-22, height(-22, -16) + .8, -16), hex3('#b9b6c4')], [new THREE.BoxGeometry(.3, 3.4, .3), M4(-23.9, height(-22, -16) + 2.4, -16), hex3('#5a4030')], [new THREE.BoxGeometry(.3, 3.4, .3), M4(-20.1, height(-22, -16) + 2.4, -16), hex3('#5a4030')], [new THREE.ConeGeometry(3.2, 1.8, 4), M4(-22, height(-22, -16) + 4.9, -16, 0, Math.PI / 4, 0), hex3('#b5522f')]];
    G.add(new THREE.Mesh(mergeGeos(well), wallMat)); w.colliders.push({ x: -22, z: -16, r: 2.6 });
    { const fx = 20, fz = 18, fy = height(fx, fz); // fountain
      put2(P.walls, new THREE.CylinderGeometry(3.4, 3.6, .9, 20), M4(fx, fy + .45, fz), hex3('#c8c4d4')); put2(P.walls, new THREE.CylinderGeometry(.5, .7, 2.4, 10), M4(fx, fy + 1.6, fz), hex3('#d8d4e0')); put2(P.walls, new THREE.CylinderGeometry(1.5, .4, .4, 14), M4(fx, fy + 2.9, fz), hex3('#d8d4e0'));
      const wat = new THREE.Mesh(new THREE.CircleGeometry(3.1, 20), new THREE.MeshBasicMaterial({ map: TX.water, color: new THREE.Color(.9, 1.1, 1.6) })); wat.rotation.x = -Math.PI / 2; wat.position.set(fx, fy + .82, fz); G.add(wat);
      w.colliders.push({ x: fx, z: fz, r: 3.7 }); w.lights.push({ x: fx, z: fz, r: 9, I: .5 });
      for (const a of [.4, 2.3, 3.6, 5.2]) V.seats.push({ x: fx + Math.cos(a) * 3.5, z: fz + Math.sin(a) * 3.5, yaw: Math.atan2(Math.cos(a), Math.sin(a)), y: fy + .95 }); }
    }
    if (V.cafe) buildCafe(w, G, V, P);
    const tables = V.cafe ? [] : [...Array(7)].map((_, k) => { const a = 2.2 + k * .5, r = 26 + (k % 2) * 4.5; return [Math.cos(a) * r, Math.sin(a) * r]; });
    if (V.cafe) { const [tx0, tz0] = V.cafe.terrace; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) tables.push([tx0 - 13 + i * 8.4 + (j % 2) * 3, tz0 - 4.5 + j * 6]); }
    for (let k = 0; k < tables.length; k++) { // café tables
      const [x, z] = tables[k]; if (!V.cafe && V.occAt(x, z) > 1) continue; const y = height(x, z) + .2;
      put2(P.plaster, new THREE.CylinderGeometry(1.15, 1.15, .09, 18), M4(x, y + 1.72, z)); put2(P.wood, new THREE.CylinderGeometry(.09, .09, 1.7, 6), M4(x, y + .86, z)); put2(P.wood, new THREE.CylinderGeometry(.5, .6, .08, 10), M4(x, y + .04, z)); if (!V.cafe) put2(P.wood, new THREE.CylinderGeometry(.05, .05, 3.4, 5), M4(x, y + 3.4, z));
      if (!V.cafe) put2(P.awn, new THREE.ConeGeometry(3.1, 1.05, 12, 1, true), M4(x, y + 5.3, z), hex3(pick(['#ffd8c8', '#d8e8ff', '#ffe8b0', '#ffffff']))); // (under the café's own awning the tables need no parasols)
      for (const q of [0, 2.1, 4.2]) { const ca = q + k, cx = x + Math.cos(ca) * 2.05, cz = z + Math.sin(ca) * 2.05, fy2 = -ca + Math.PI / 2; V.seats.push({ x: cx, z: cz, yaw: Math.atan2(x - cx, z - cz), y: y + 1.08 });
        put2(P.wood, new THREE.BoxGeometry(.85, .09, .85), M4(cx, y + 1.04, cz, 0, fy2)); put2(P.wood, new THREE.BoxGeometry(.85, .95, .08), M4(cx + Math.cos(ca) * .42, y + 1.56, cz + Math.sin(ca) * .42, 0, fy2));
        for (const [lx, lz] of [[-.36, -.36], [.36, .36], [-.36, .36], [.36, -.36]]) put2(P.wood, new THREE.BoxGeometry(.07, 1.04, .07), M4(cx + lx, y + .52, cz + lz)); }
      w.colliders.push({ x, z, r: 2.9 }); w.lights.push({ x, z, r: 7, I: .5 });
      const cp = [x, y + 1.95, z]; (w.candles = w.candles || []).push(...cp);
    }
    if (w.candles) { const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(w.candles, 3)); G.add(new THREE.Points(cg, new THREE.PointsMaterial({ map: TX.glowY, size: .9, sizeAttenuation: true, color: new THREE.Color(1.8, 1.3, .6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); }
  }
  for (const [list, mat] of [[P.walls, wallMat], [P.plaster, plasterMat], [P.roofs, roofMat], [P.wood, woodMat], [P.shut, shutMat], [P.awn, awnMat], [P.wins, winMat], [P.lant, lantMat]]) if (list && list.length) G.add(new THREE.Mesh(mergeGeos(list), mat));
  if (TX.sprites) for (const kind of ['lavender', 'rose']) spriteField(G, kind, .95, P.flowers.filter((f) => f[4] === kind));
  // street lamps and doorways: their light goes into the world's light map; the lantern glass itself burns brighter than white
  {
    const poles = [], heads = [], gp = [];
    for (const l of V.lamps) {
      const y = height(l.x, l.z);
      if (l.wall) { if (!l.house) w.lights.push({ x: l.x, z: l.z, r: 8.5, I: .5 }); continue; }
      poles.push([new THREE.CylinderGeometry(.1, .16, 4.6, 5), M4(l.x, y + 2.3, l.z), hex3('#1a2040')]);
      heads.push([new THREE.BoxGeometry(.62, .78, .62), M4(l.x, y + 4.9, l.z), [1, 1, 1]]);
      gp.push(l.x, y + 4.9, l.z); w.lights.push({ x: l.x, z: l.z, r: 12, I: 1 }); // (no collider: a lamp post at the kerb must never stop the bicycle)
    }
    const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.0, 1.3, .5) }); headMat.userData.noLit = true;
    G.add(new THREE.Mesh(mergeGeos(poles), new THREE.MeshLambertMaterial({ vertexColors: true })), new THREE.Mesh(mergeGeos(heads), headMat));
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
    G.add(new THREE.Points(gg, new THREE.PointsMaterial({ map: TX.glowY, size: 3.4, sizeAttenuation: true, color: new THREE.Color(.9, .6, .28), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  }
  {
    const L = V.lanes[0], pos = [], col = [], c = new THREE.Color();
    for (let k = 9; k < L.length - 2; k += 7) {
      const [x0, z0] = L[k - 1], [x1, z1] = L[k + 1], seg = Math.hypot(x1 - x0, z1 - z0) || 1, nx = -(z1 - z0) / seg, nz = (x1 - x0) / seg, [x, z] = L[k], y = height(x, z) + 8.2;
      for (let j = 0; j <= 8; j++) { const q = j / 8 - .5; pos.push(x + nx * q * 9.4, y - (1 - 4 * q * q) * 1.1, z + nz * q * 9.4); c.set(pick(['#ffd27a', '#ffb060', '#ffe6b0', '#ff9a8a', '#bcd4ff'])); col.push(c.r * 2.2, c.g * 2.2, c.b * 2.2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    G.add(new THREE.Points(g, new THREE.PointsMaterial({ map: TX.glowW, size: .62, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  }
  buildTownsfolk(w, G, V);
  if (carKit) addCarriage(w, G, V); else loadCarriage().then(() => { if (W === w && !w.carriage) addCarriage(w, G, V); });
  if (w.p.id === 'starry') buildWonders(w, G, V);
  { // where each piece of knowledge waits
    const L0 = V.lanes[0], t = V.tree, last = L0[L0.length - 6], ex = last[0] * 1.08, ez = last[1] * 1.08, td = Math.hypot(t.x, t.z) || 1;
    placeLore(w, G, V.spots || { start: [L0[16][0], L0[16][1], 0], edge: [ex, ez, 0], church: [V.church.x + 10, V.church.z - 13, 0], cypress: [t.x - t.x / td * 12, t.z - t.z / td * 12, 0], venus: [t.x / td * 175, t.z / td * 175, 82], sky: [-60, 110, 120] });
  }
  // the great cypress and its kin, olive trees, haystacks, sunflowers, wheat: all painted plants standing in the field
  {
    const t = V.tree, m = new THREE.Matrix4(), col = new THREE.Color();
    const cyp = [[t.x, height(t.x, t.z) - 1.5, t.z, 2.3], [t.x + 7, height(t.x + 7, t.z + 5) - 1, t.z + 5, 2.1], [t.x - 6, height(t.x - 6, t.z + 6) - 1, t.z + 6, 1.5]], oli = [], hay = [], sun = [];
    cyp.forEach(([x, , z, sc]) => w.colliders.push({ x, z, r: 2 * sc }));
    const scatter = (list, n, r0, r1, d, smin, smax, col2, mask) => { let k = 0, tries = 0; while (k < n && tries++ < n * 14) { const r = rr(r0, r1), a = rr(0, TAU), x = Math.cos(a) * r, z = Math.sin(a) * r; if (V.blocked(x, z, d) || (mask && !mask(x, z))) continue; const sc = rr(smin, smax); list.push([x, height(x, z) - .25, z, sc]); if (col2) w.colliders.push({ x, z, r: col2 * sc }); k++; } };
    scatter(cyp, 34, 44, 300, 14, .8, 1.5, 1.6);
    scatter(oli, 70, 30, 300, 9, .8, 1.4, .7);
    scatter(hay, 14, 150, 300, 10, .8, 1.3, 2.4);
    scatter(sun, isMobile ? 160 : 320, 120, 310, 4, .8, 1.25, 0, (x, z) => vnoise(x / 48 + 70, z / 48) > .6);
    if (TX.sprites) { spriteField(G, 'cypress', 20, cyp, '#e6ecff'); spriteField(G, 'olive', 8.5, oli); spriteField(G, 'hay', 5.2, hay); spriteField(G, 'sunflower', 4.6, sun); }
    const WN = 0, wg = new THREE.PlaneGeometry(.8, 2.2); // (the painted sunflowers and lavender carry the fields now) wg.translate(0, 1.1, 0);
    const wheat = new THREE.InstancedMesh(wg, addWind(new THREE.MeshLambertMaterial({ map: TX.stroke, alphaTest: .45, side: THREE.DoubleSide }), .4), WN); let k = 0, tr = 0;
    while (k < WN && tr++ < WN * 8) { const r = 120 + Math.sqrt(rnd()) * 200, a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; if (vnoise(x / 55 + 20, z / 55) < .55 || V.blocked(x, z, 4)) continue; const s = rr(.8, 1.3); m.compose(new THREE.Vector3(x, height(x, z) - .1, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rr(0, TAU), rr(-.15, .15))), new THREE.Vector3(s, s, s)); wheat.setMatrixAt(k, m); wheat.setColorAt(k, col.set(pick(['#e6c95e', '#d2aa42', '#f2dc7a', '#b9963a', '#9fb46a']))); k++; }
    wheat.count = k; if (k) G.add(wheat);
  }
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
const SKY_LOW = { starry: '#526271', wheat: '#af9745', rhone: '#3f545b', almond: '#6b918f' }; // the colour each painted sky has at the horizon, for a world built before its picture has come: the air keeps one colour when the real sky appears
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
  return new THREE.Color(SKY_LOW[p.id] || p.pal.sky[p.pal.sky.length - 1]);
}

// ------------------------------------------------------------------ sky
// the sky gains its colour as the painting below comes alive, and once alive its strokes begin to drift
// The whorls of The Starry Night, in pixels of the 1100 x 871 canvas: x, y, radius, turn (+ anticlockwise).
const STARRY_WHIRLS = [[545, 280, 125, 1], [770, 410, 78, -1], [1000, 150, 92, .7], [390, 455, 72, .9], [120, 40, 46, 1.2], [255, 25, 32, -1.2], [380, 35, 42, 1.1], [455, 58, 34, -1.1], [670, 72, 50, 1], [258, 148, 44, -1], [775, 200, 50, 1], [355, 282, 32, -1.2], [140, 410, 42, 1.1], [50, 390, 28, -1]];
// each whorl turns: the paint flows round its centre (two offset samples cross-fade, so the strokes keep circling without ever winding up),
// and the stars at their hearts breathe. map(x, y) -> texture uv; ar = width/height of one uv unit; rs = pixels per uv unit vertically.
function whirlUniforms(map, ar, rs) {
  const list = STARRY_WHIRLS.map(([x, y, r, t]) => { const [u, v] = map(x / 1100, y / 871); return new THREE.Vector4(u, v, r / rs, t); });
  while (list.length < 16) list.push(new THREE.Vector4(-9, -9, .001, 0));
  return { uWh: { value: list }, uAr: { value: ar } };
}
function skyAlive(mat, whirls) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windUniform;
    if (whirls) Object.assign(sh.uniforms, whirls);
    sh.fragmentShader = 'uniform float uTime;\n' + (whirls ? 'uniform vec4 uWh[16]; uniform float uAr;\n' : '') + sh.fragmentShader.replace('#include <map_fragment>', `
      vec2 suv = vMapUv;
      suv += vec2(sin(suv.y * 9.0 + uTime * 0.22), cos(suv.x * 7.0 - uTime * 0.18)) * 0.006;                 // slow swell of the whole sky
      suv.x += uTime * 0.0012;                                                                                // and the heavens wheel, very slowly
      ${whirls ? `
      vec2 lu = vec2(fract(suv.x), suv.y), flow = vec2(0.0); float glow = 0.0;
      for (int i = 0; i < 16; i++) {
        vec4 w = uWh[i]; vec2 d = vec2((lu.x - w.x) * uAr, lu.y - w.y); float r = length(d) / w.z;
        float k = smoothstep(1.3, 0.0, r);
        flow += vec2(-d.y / uAr, d.x) * k * w.w;                                                              // tangent: the paint runs round the centre
        glow += smoothstep(0.55, 0.0, r) * (0.5 + 0.5 * sin(uTime * (1.3 + float(i) * 0.17) + float(i) * 2.1)) * step(w.z, 0.09);
      }
      float ph0 = fract(uTime * 0.09), ph1 = fract(uTime * 0.09 + 0.5), mixw = abs((0.5 - ph0) / 0.5), S = 0.55;
      vec4 c0 = texture2D(map, suv - flow * ph0 * S), c1 = texture2D(map, suv - flow * ph1 * S);
      vec4 sampledDiffuseColor = mix(c0, c1, mixw);
      sampledDiffuseColor.rgb *= 1.0 + glow * 0.28;` : `
      suv += vec2(sin(suv.y * 31.0 + uTime * 0.6 + suv.x * 8.0), cos(suv.x * 26.0 - uTime * 0.5 + suv.y * 6.0)) * 0.006;
      vec4 sampledDiffuseColor = texture2D(map, suv);`}
      float sl = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      sampledDiffuseColor.rgb *= 0.78 + 1.9 * smoothstep(0.42, 0.9, sl) * smoothstep(0.0, 0.25, sampledDiffuseColor.r - sampledDiffuseColor.b + 0.12);
      diffuseColor *= sampledDiffuseColor;`);
  };
  mat.customProgramCacheKey = () => 'skyAlive' + (whirls ? 'W' : '');
  return mat;
}
function proceduralSkyCanvas(p, seed) { const keepRs = rs; try { return proceduralSkyCanvas0(p, seed); } finally { rs = keepRs; } } // the stand-in sky draws on its own: the painting's layout must not depend on whether the real picture has arrived
function proceduralSkyCanvas0(p, seed) {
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
function buildSky(i, air = scene.fog.color) { // air: the colour of the horizon haze; pass it when the world is not on screen (in the atelier scene.fog is empty)
  const p = PAINTINGS[i], rec = paintImgs[i]; rec.load();
  const R = 1500, H = 1500;
  const geo = new THREE.SphereGeometry(R, 72, 30, 0, TAU, 0, Math.PI / 2 + .2);
  { const gp = geo.attributes.position, gu = geo.attributes.uv; for (let k = 0; k < gp.count; k++) gu.setY(k, (Math.asin(clamp(gp.getY(k) / R, -1, 1)) + .19) / .92); } // the painted band runs from below the horizon up; past its top edge it mirrors, so the whorls carry on to the zenith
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
    c.drawImage(tmp, 0, 0); tmp.width = tmp.height = 1;
    const tx = worldTexture(new THREE.CanvasTexture(cv)); tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.MirroredRepeatWrapping;
    const aspect = cv.width / cv.height, circ = TAU * R, panelW = H * aspect;
    const rep = Math.max(2, Math.round(circ / panelW));
    tx.repeat.set(rep, 1);
    tx.anisotropy = 4; tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter;
    const wh = p.id === 'starry' ? whirlUniforms((x, y) => [x < .86 ? x / .86 : (x - .86) / .86, 1 - y / (fy1 - fy0)], (.86 * 1100) / ((fy1 - fy0) * 871), (fy1 - fy0) * 871) : null; // the band shows 86% of the width, its last 14% faded onto the left edge
    mat = skyAlive(new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false, depthWrite: false }), wh);
  } else {
    const tx = worldTexture(texFrom(proceduralSkyCanvas(p, 500 + i * 13))); tx.wrapS = THREE.RepeatWrapping; tx.wrapT = THREE.MirroredRepeatWrapping; tx.repeat.set(3, 1);
    mat = skyAlive(new THREE.MeshBasicMaterial({ map: tx, side: THREE.BackSide, fog: false, depthWrite: false }));
  }
  const sky = new THREE.Mesh(geo, mat); sky.position.y = -40; sky.renderOrder = -10;
  const capCol = new THREE.Color(p.pal.sky[0]);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(R, 48), new THREE.MeshBasicMaterial({ color: capCol, side: THREE.DoubleSide, fog: false, depthWrite: false }));
  cap.rotation.x = Math.PI / 2; cap.position.y = H - 262; cap.renderOrder = -10; cap.visible = false;
  // horizon haze: blends the painted backdrop into the fogged far terrain so there is no seam
  const hz = mkCanvas(4, 128), hc2 = hz.getContext('2d'), hg = hc2.createLinearGradient(0, 0, 0, 128);
  hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(.55, 'rgba(255,255,255,.55)'); hg.addColorStop(.8, 'rgba(255,255,255,.95)'); hg.addColorStop(1, 'rgba(255,255,255,1)');
  hc2.fillStyle = hg; hc2.fillRect(0, 0, 4, 128);
  const hzt = new THREE.CanvasTexture(hz);
  const haze = new THREE.Mesh(new THREE.CylinderGeometry(R * .62, R * .62, 220, 48, 1, true), new THREE.MeshBasicMaterial({ map: hzt, color: air, transparent: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  haze.position.y = 40; haze.renderOrder = -6;
  // the zenith: a cap of the painting's own open sky (no cypress, no hills), laid over the top of the dome and faded in
  let zen = null;
  if (p.sky && rec.ok) {
    const im = rec.img, zc = mkCanvas(1024, 1024), zx = zc.getContext('2d'), sx0 = im.naturalWidth * .4, sw2 = im.naturalWidth * .56, sh2 = im.naturalHeight * .42;
    zx.drawImage(im, sx0, 0, sw2, sh2, 0, 0, 1024, 1024);
    const zt = worldTexture(new THREE.CanvasTexture(zc)); zt.colorSpace = THREE.SRGBColorSpace; zt.anisotropy = 4;
    const cg = new THREE.SphereGeometry(R * .985, 64, 12, 0, TAU, 0, Math.PI / 2 - .55), cp = cg.attributes.position, cu = cg.attributes.uv, al = new Float32Array(cp.count);
    for (let k = 0; k < cp.count; k++) { const x = cp.getX(k), y = cp.getY(k), z = cp.getZ(k), el = Math.asin(clamp(y / (R * .985), -1, 1)); cu.setXY(k, x / (R * 1.7) + .5, z / (R * 1.7) + .5); al[k] = smooth(.6, .82, el); }
    cg.setAttribute('alpha', new THREE.BufferAttribute(al, 1));
    const zm = skyAlive(new THREE.MeshBasicMaterial({ map: zt, side: THREE.BackSide, fog: false, depthWrite: false, transparent: true }), p.id === 'starry' ? whirlUniforms((x, y) => [(x - .4) / .56, 1 - y / .42], (.56 * 1100) / (.42 * 871), .42 * 871) : null);
    const pre = zm.onBeforeCompile; zm.onBeforeCompile = (sh) => { pre(sh); sh.vertexShader = 'attribute float alpha; varying float vA;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = alpha;'); sh.fragmentShader = 'varying float vA;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.a *= vA;'); };
    zm.customProgramCacheKey = () => 'skyZenith';
    zen = new THREE.Mesh(cg, zm); zen.position.y = -40; zen.renderOrder = -9;
  }
  const g = new THREE.Group(); g.add(sky, cap, haze); if (zen) g.add(zen); g.userData.parts = { sky, cap, haze, zen }; g.userData.haze = haze.material; g.userData.cap = cap.material; g.userData.capC = capCol.clone(); return g;
}

// He may ride in before the painting itself has come down the line: he starts under a stand-in sky, and the real one comes through it as soon as it is here
function skyArrives(w) {
  setRiderCanvas(w.i); if (!w.p.sky) return;
  const keep = rs, fresh = buildSky(w.i, w.fogC), old = w.sky.userData.parts.sky; rs = keep; const { sky: dome, cap, haze, zen } = fresh.userData.parts, come = zen ? [dome, zen] : [dome];
  for (const m of [cap, haze]) { fresh.remove(m); disposeGroup(m); }
  come.forEach((m) => { m.material.transparent = true; m.material.opacity = 0; m.userData.noPaint = true; w.sky.add(m); }); dome.renderOrder = -9.5; let t = 0;
  const step = (dt) => { t = Math.min(1, t + dt / 1.2); come.forEach((m) => { m.material.opacity = t * t * (3 - 2 * t); }); if (t >= 1) { w.sky.remove(old); disposeGroup(old); w.anim = w.anim.filter((f) => f !== step); } };
  w.anim.push(step);
}
// a picture hung in the world: shown now if it is here, otherwise put up when it comes
function hangPicture(w, i, put) { const rec = paintImgs[i], go = () => { const tx = new THREE.Texture(rec.img); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; put(tx); }; if (rec.ok) go(); else rec.p.then((ok) => { if (ok && W === w) go(); }); }

// ------------------------------------------------------------------ world builder
function disposeGroup(obj) {
  const shared = new Set(Object.values(TX)), resources = new Set();
  obj.traverse((o) => {
    if (o.userData.kit) { if (o.isSkinnedMesh) o.skeleton?.dispose(); return; }
    // Instanced attributes belong to the mesh, not its geometry.
    if (o.isInstancedMesh || o.isLight) o.dispose?.();
    if (o.geometry) resources.add(o.geometry);
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (m === faceMat || resources.has(m)) continue;
      for (const key in m) {
        const t = m[key];
        if (t?.isTexture && !shared.has(t)) resources.add(t);
      }
      resources.add(m);
    }
  });
  for (const resource of resources) resource.dispose();
}

function buildWorld(idx, night) {
  const i = idx % NZ, p = PAINTINGS[i], st = STYLE[p.id];
  seedN = 1000 + idx * 97; rs = 7000 + idx * 131;
  const w = { idx, i, p, st, lights: [], shops: [], lore: [], group: new THREE.Group(), colliders: [], houses: [], stars: null, starData: [], rings: [], crows: [], portal: null, anim: [] };
  W = w;
  const G = w.group;
  // lights & fog
  const fogC = new THREE.Color(st.fog).lerp(sampleSkyBottom(i), .7);
  scene.fog = new THREE.Fog(fogC, st.fogNear, st.fogFar);
  renderer.setClearColor(fogC);
  w.trailCol = st.night ? [.7, .85, 1] : [1, .86, .5];
  const hemi = new THREE.HemisphereLight(st.hemi[0], st.hemi[1], st.hemi[2]); G.add(hemi);
  const sun = new THREE.DirectionalLight(st.sun[0], st.sun[1]); sun.position.set(...st.sun[2]).multiplyScalar(100); G.add(sun);
  w.shadows = !isMobile && (st.feature === 'village' || st.feature === 'cafe');
  if (w.shadows) { sun.position.set(...st.sun[2]).normalize().multiplyScalar(420); sun.castShadow = true; const sh = sun.shadow; sh.mapSize.set(4096, 4096); sh.camera.left = sh.camera.bottom = -235; sh.camera.right = sh.camera.top = 235; sh.camera.near = 20; sh.camera.far = 900; sh.camera.updateProjectionMatrix(); sh.bias = -.0006; sh.normalBias = .5; sh.radius = 3; sh.autoUpdate = false; sh.needsUpdate = true; G.add(sun.target); }
  renderer.shadowMap.enabled = w.shadows;
  w.sky = buildSky(i); w.sky.traverse((o) => { o.userData.noPaint = true; }); G.add(w.sky);
  { // the Alpilles: ranges, fields and far farms painted all round, so the land has an end to ride towards
    const tex = vistaTexture(p.id, fogC, 4200 + i * 31, st.night), R = 640, H = 196, m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 96, 1, true), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .02, side: THREE.BackSide, fog: false, depthWrite: false }));
    m.position.y = 58; m.userData.noPaint = true; m.renderOrder = -4; w.sky.add(m); w.vista = m;
  }
  if (!paintImgs[i].ok) paintImgs[i].p.then((ok) => { if (ok && W === w) skyArrives(w); });
  w.fogC = fogC.clone(); w.fogGrey = new THREE.Color().setScalar((fogC.r * .3 + fogC.g * .59 + fogC.b * .11) * .75).lerp(new THREE.Color('#1c2030'), .3);

  // terrain
  const paintedGrass = (st.feature === 'village' || st.feature === 'cafe') && TX.grass;
  const SIZE = 1000, SEG = isMobile ? 120 : 160;
  const tg = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG); tg.rotateX(-Math.PI / 2);
  const pa = tg.attributes.position, cols = new Float32Array(pa.count * 3);
  const gc = st.ground.map((h) => new THREE.Color(h)), white = new THREE.Color(1, 1, 1);
  const tmpC = new THREE.Color();
  const parcels = ({ wheat: ['#f0c63c', '#d08a1e', '#b9c94e', '#6f9a3c', '#f6e08a', '#a85e22', '#e8b030'], sunflower: ['#6fae3c', '#a9cc48', '#ecc83a', '#3f8a3a', '#d6e05a', '#8f7fd0', '#c98a3a'], almond: ['#8fcfae', '#c8e8b8', '#5fb08c', '#e6e8a4', '#9fd8d0', '#eab8d4', '#b0a8e0'] }[st.feature] || null)?.map((h) => new THREE.Color(h));
  for (let k = 0; k < pa.count; k++) {
    const x = pa.getX(k), z = pa.getZ(k), y = height(x, z); pa.setY(k, y);
    const n = vnoise(x / 30 + 50, z / 30), c = gc[Math.floor(n * gc.length) % gc.length].clone().lerp(gc[(Math.floor(n * gc.length) + 1) % gc.length], (n * gc.length) % 1);
    let tintC = null, tintW = 0, dim = 1;
    if (parcels) { // the countryside is a patchwork of fields, each strip its own crop, as he painted the plain from above
      const u = x * .82 + z * .57 + (vnoise(x / 60, z / 60) - .5) * 26, v = -x * .57 + z * .82 + (vnoise(x / 60 + 7, z / 60) - .5) * 26, iu = Math.floor(u / 64), iv = Math.floor(v / 118), hsh = Math.abs(Math.sin(iu * 127.1 + iv * 311.7 + i * 17) * 43758.5453) % 1;
      const fu = u / 64 - iu, fv = v / 118 - iv, edge = Math.min(smooth(0, .1, Math.min(fu, 1 - fu)), smooth(0, .06, Math.min(fv, 1 - fv))), furrow = .93 + .07 * Math.sin(u * (1.1 + hsh));
      tintC = parcels[Math.floor(hsh * parcels.length) % parcels.length]; tintW = .8 * edge * smooth(18, 60, Math.hypot(x, z)); dim = lerp(.8, 1, edge) * furrow;
    }
    c.lerp(white, paintedGrass ? .5 : .45);
    if (tintC) { const mx = Math.max(tintC.r, tintC.g, tintC.b); c.lerp(tmpC.copy(tintC).multiplyScalar(1 / mx), tintW).multiplyScalar(dim); } // the strip's colour goes on after the whitening, or the ground texture drowns it
    const shade = 0.88 + vnoise(x / 9, z / 9) * 0.26;
    cols[k * 3] = c.r * shade * 1.25; cols[k * 3 + 1] = c.g * shade * 1.25; cols[k * 3 + 2] = c.b * shade * 1.25;
  }
  tg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); tg.computeVertexNormals();
  const gtex = paintedGrass ? TX.grass.clone() : worldTexture(texFrom(groundCanvas(st.ground.concat(st.grass.slice(0, 2)), 77 + i, st.night ? .9 : .5), 1)); gtex.needsUpdate = true; gtex.repeat.set(paintedGrass ? 34 : 9, paintedGrass ? 34 : 9); gtex.anisotropy = 8;
  const gmat = new THREE.MeshLambertMaterial({ map: gtex, vertexColors: true });
  if (paintedGrass && TX.grassN) { const gn = TX.grassN.clone(); gn.needsUpdate = true; gn.repeat.copy(gtex.repeat); gmat.normalMap = gn; gmat.normalScale = new THREE.Vector2(1.3, 1.3); }
  brushed(gmat, GROUND_TONES[p.id], 7, paintedGrass ? .55 : 1, paintedGrass ? 0 : 3.4);
  const terrain = new THREE.Mesh(tg, gmat);
  G.add(terrain);

  // water
  if (st.feature === 'river') {
    const wg = new THREE.PlaneGeometry(1000, 30, 200, 1); wg.rotateX(-Math.PI / 2);
    const wp = wg.attributes.position; for (let k = 0; k < wp.count; k++) { const x = wp.getX(k); wp.setZ(k, wp.getZ(k) + riverZ(x)); wp.setY(k, -1.4); }
    const wt = TX.water.clone(); wt.needsUpdate = true; wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(40, 1.5);
    const water = new THREE.Mesh(wg, brushed(new THREE.MeshBasicMaterial({ map: wt, color: '#a4c0ff' }), [[1.5, 1.4, .95], [.95, 1.05, 1.1], [.6, .8, 1.15]], 6, .9)); G.add(water);
    w.anim.push((dt) => { wt.offset.x += dt * 0.02; });
  }

  // places for houses (spread around center)
  const village = st.feature === 'village' ? planVillage() : st.feature === 'cafe' ? planCafe() : null; // the café painting is a town too, but a square, not a village
  const housePos = [];
  const nH = st.houses;
  const baseA = rr(0, TAU);
  if (village) village.light.forEach((h) => housePos.push([h.x, h.z]));
  else for (let k = 0; k < nH; k++) { // spread round the painting, never two farms on top of each other (min 55 apart)
    let a, r, x, z, tries = 0;
    do {
      a = baseA + k / nH * TAU + rr(-.22, .22); r = rr(110, 250); x = Math.cos(a) * r; z = Math.sin(a) * r;
      if (st.feature === 'river') { let t2 = 0; while (Math.abs(z - riverZ(x)) < 34 && t2++ < 20) { r = rr(90, 260); x = Math.cos(a) * r; z = Math.sin(a) * r; } }
    } while (tries++ < 40 && housePos.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 55));
    housePos.push([x, z]);
  }
  const portalA = baseA + Math.PI / nH; const portalPos = village ? (village.portal || [-16, -24]) : [Math.cos(portalA) * 60, Math.sin(portalA) * 60];
  const nearSpecial = (x, z, d) => (village && village.blocked(x, z, d)) || housePos.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < d) || Math.hypot(x, z) < (village ? 26 : 15) || Math.hypot(x - portalPos[0], z - portalPos[1]) < d;
  const country = village ? null : planCountry(st, housePos, portalPos); w.country = country;
  const offPath = (x, z, d) => !country || !country.near(x, z, d);
  if (country) { // the dirt paths, painted in each picture's own earth
    const earth = { wheat: '#b8583a', sunflower: '#c89a5a', river: '#8a7c62', almond: '#d8c9a0' }[st.feature] || '#b89a6a';
    const mat = new THREE.MeshLambertMaterial({ map: TX.dirt, color: earth, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }); brushed(mat, [[1.18, 1.1, .92], [1, .98, .96], [.76, .8, .96]], 5, .9);
    G.add(new THREE.Mesh(mergeGeos(country.lanes.map((L) => [ribbonGeo(L, 4.2, .3), null, [1, 1, 1]])), mat));   // lifted a little: the ground between path points may bulge
  }

  // ---- brush grass (instanced)
  {
    const N = village || TX.sprites2 ? 1 : isMobile ? 2600 : 4200;
    const geo = new THREE.PlaneGeometry(.45, 1.3); geo.translate(0, .65, 0);
    const mat = addWind(new THREE.MeshLambertMaterial({ map: TX.stroke, alphaTest: .45, side: THREE.DoubleSide }), .2);
    const im = new THREE.InstancedMesh(geo, mat, N); const m = new THREE.Matrix4(), c = new THREE.Color();
    for (let k = 0; k < N; k++) {
      const r = Math.sqrt(rnd()) * 300, a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (waterAt(x, z) || (village && village.occAt(x, z))) { m.makeScale(0, 0, 0); im.setMatrixAt(k, m); continue; }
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
  w.cypressGeo = cypressGeo;
  const addCypresses = (n, minR, maxR) => {
    const mat = addWind(new THREE.MeshLambertMaterial({ map: TX.cypress }), .02);
    const im = new THREE.InstancedMesh(cypressGeo, mat, n); const m = new THREE.Matrix4();
    for (let k = 0; k < n; k++) {
      let x, z, tries = 0; do { const r = rr(minR, maxR), a = rr(0, TAU); x = Math.cos(a) * r; z = Math.sin(a) * r; } while ((nearSpecial(x, z, 22) || waterAt(x, z) || !offPath(x, z, 5)) && tries++ < 30);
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
  if (village) buildVillage(w, G, village, addCypresses);
  const painted2 = !!TX.sprites2;
  if (st.feature === 'wheat' && !painted2) {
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
  if (st.feature === 'sunflower' && !painted2) {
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
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.12, .18, 5, 6), new THREE.MeshLambertMaterial({ color: '#1a2040' })); pole.position.set(x, y + 2.5, z);
    const headM = new THREE.MeshBasicMaterial({ map: TX.lamp, color: new THREE.Color(1.5, 1.3, 1.05) }); headM.userData.noLit = true;
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.34, .24, .74, 4, 1), headM); lamp.position.set(x, y + 5.3, z); const hood = new THREE.Mesh(new THREE.ConeGeometry(.46, .34, 4), pole.material); hood.position.set(x, y + 5.84, z); G.add(hood);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 })); glow.scale.set(4, 4, 1); glow.position.copy(lamp.position);
    G.add(pole, lamp, glow); w.lights.push({ x, z, r: 11, I: .9 });
    if (refl) { const s2 = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 17), new THREE.MeshBasicMaterial({ map: TX.gleam, color: new THREE.Color(1.7, 1.2, .46), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s2.rotation.x = -Math.PI / 2; s2.position.set(x, -1.3, refl); s2.userData.noPaint = true; G.add(s2); }
  };
  if (st.feature === 'river') {
    addCypresses(6, 160, 300); addFarVillage(30);
    for (let x = -300; x <= 300; x += 26) { const zc = riverZ(x); addLamp(x, zc - 17, zc - 6); if (Math.abs(x) % 52 === 0) addLamp(x + 13, zc + 17, zc + 6); }
  }
  if (st.feature === 'cafe' && !village) {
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
  if (st.feature === 'almond' && !painted2) {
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
    let n = 0, tries = 0; while (n < 26 && tries++ < 300) { const r = rr(30, 300), a = rr(0, TAU), x = Math.cos(a) * r, z = Math.sin(a) * r; if (nearSpecial(x, z, 16) || !offPath(x, z, 4)) continue; growTree(x, z); n++; }
    G.add(new THREE.Mesh(mergeGeos(branchParts), new THREE.MeshLambertMaterial({ map: TX.bark, color: '#8a6a5a' })));
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(blossomPts, 3));
    G.add(new THREE.Points(bg, new THREE.PointsMaterial({ map: TX.blossom, size: 1.1, sizeAttenuation: true, transparent: true, alphaTest: .35, depthWrite: true })));
  }

  if (painted2 && !village) { // every countryside painting dressed in painted plants
    const scat = (n, r0, r1, d, mask, smin = .8, smax = 1.3) => { const out = []; let tries = 0; while (out.length < n && tries++ < n * 12) { const r = Math.sqrt(rr(r0 * r0, r1 * r1)), a = rr(0, TAU), x = Math.cos(a) * r, z = Math.sin(a) * r; if (nearSpecial(x, z, d) || waterAt(x, z) || !offPath(x, z, 1.4) || (mask && !mask(x, z))) continue; out.push([x, height(x, z) - .25, z, rr(smin, smax)]); } return out; };
    const mob = isMobile ? .45 : 1;
    if (st.feature === 'wheat') { addCypresses(4, 150, 300); spriteField(G, 'wheat', 3.1, scat(2400 * mob, 14, 170, 7, (x, z) => vnoise(x / 40 + 9, z / 40) > .3).concat(scat(1300 * mob, 170, 330, 7, (x, z) => vnoise(x / 40 + 9, z / 40) > .36))); spriteField(G, 'sheaf', 3.4, scat(40, 30, 300, 9)); spriteField(G, 'reeds', 3.2, scat(160 * mob, 20, 330, 7, (x, z) => vnoise(x / 40 + 9, z / 40) <= .36)); }
    if (st.feature === 'sunflower') { addCypresses(5, 160, 300); spriteField(G, 'sunflower', 4.4, scat(2000 * mob, 14, 170, 6, (x, z) => vnoise(x / 35 + 3, z / 35) > .38).concat(scat(1100 * mob, 170, 320, 6, (x, z) => vnoise(x / 35 + 3, z / 35) > .42))); spriteField(G, 'hay', 5, scat(18, 60, 300, 10)); spriteField(G, 'wheat', 2.8, scat(400 * mob, 14, 320, 6, (x, z) => vnoise(x / 35 + 3, z / 35) <= .42)); }
    if (st.feature === 'almond') { const tr = scat(60, 26, 300, 14, null, .9, 1.5); spriteField(G, 'almondtree', 11, tr); tr.forEach(([x, , z, sc]) => w.colliders.push({ x, z, r: .8 * sc })); spriteField(G, 'blossom', 2.6, scat(700 * mob, 14, 180, 6).concat(scat(300 * mob, 180, 320, 6))); spriteField(G, 'almondtree', 7.5, scat(90 * mob, 40, 320, 10, null, .7, 1.1)); }
    if (st.feature === 'river') { const bank = []; for (let x = -300; x <= 300; x += 4) for (const sd of [1, -1]) if (rnd() < .6) { const z = riverZ(x) + sd * rr(15, 22); if (offPath(x, z, 1.4)) bank.push([x + rr(-1.5, 1.5), height(x, z) - .2, z, rr(.8, 1.3)]); } spriteField(G, 'reeds', 3, bank);
      const boats = []; for (let k = 0; k < 7; k++) { const x = rr(-260, 260), z = riverZ(x) + rr(-6, 6); boats.push([x, -1.75, z, rr(.9, 1.2), Math.atan2(Math.cos(x / 110) * 45 / 110, 1) + (rnd() < .5 ? 0 : Math.PI)]); } spriteField(G, 'boat', 2.2, boats, '#ffffff', true); }
    if (st.feature !== 'river' && st.feature !== 'cafe') { const rows = []; for (let gk = 0, tries = 0; gk < 9 * mob && tries < 120; tries++) { const r = rr(40, 230), a = rr(0, TAU), cx = Math.cos(a) * r, cz = Math.sin(a) * r; if (nearSpecial(cx, cz, 24)) continue; gk++; for (let ri = -3; ri <= 3; ri++) for (let j = -9; j <= 9; j++) { const x = cx + .82 * j * 2.3 - .57 * ri * 4.2 + rr(-.3, .3), z = cz + .57 * j * 2.3 + .82 * ri * 4.2 + rr(-.3, .3); if (nearSpecial(x, z, 7) || waterAt(x, z) || !offPath(x, z, 1.6)) continue; rows.push([x, height(x, z) - .25, z, rr(.85, 1.2)]); } } spriteField(G, 'lavender', 2.1, rows.concat(scat(120 * mob, 20, 300, 6))); } // lavender in planted rows, running with the field strips
  }
  // ---- the middle distance: olive groves in rows and lines of cypresses, as in the painted Provençal fields
  if (painted2 && !village) {
    const mob = isMobile ? .5 : 1, groves = { sunflower: 7, river: 6, almond: 5, wheat: 3 }[st.feature] || 0, oli = [];
    for (let gk = 0, tries = 0; gk < groves * mob && tries < 200; tries++) { // a grove: three to five rows of trees, planted in lines
      const r = rr(70, 280), a = rr(0, TAU), cx = Math.cos(a) * r, cz = Math.sin(a) * r, ang = rr(0, Math.PI), ux = Math.cos(ang), uz = Math.sin(ang); if (nearSpecial(cx, cz, 30) || waterAt(cx, cz) || !offPath(cx, cz, 12)) continue;
      const rows = 3 + ((rnd() * 3) | 0), cols = 4 + ((rnd() * 4) | 0); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const x = cx + ux * (j - cols / 2) * 7 - uz * (i - rows / 2) * 7 + rr(-1, 1), z = cz + uz * (j - cols / 2) * 7 + ux * (i - rows / 2) * 7 + rr(-1, 1); if (waterAt(x, z) || !offPath(x, z, 3) || nearSpecial(x, z, 9)) continue; oli.push([x, height(x, z) - .3, z, rr(.75, 1.05)]); w.colliders.push({ x, z, r: 1.1 }); }
      gk++; }
    if (oli.length && TX.sprites) spriteField(G, 'olive', 8.5, oli);
    if (st.feature === 'river' || st.feature === 'almond') addCypresses(isMobile ? 4 : 7, 110, 300);
  }
  // ---- a town on the horizon: rooftops, a spire or two and dark cypresses all round the rim; at night their windows are lit
  {
    const night = st.night, W2 = 4096, H2 = 256, cv = mkCanvas(W2, H2), lv = night ? mkCanvas(W2, H2) : null, c = cv.getContext('2d'), l = lv?.getContext('2d'), keep = rs; rs = 7311 + idx * 17;
    const wall = night ? ['#26306a', '#2d3778', '#343a80', '#222a5e'] : ['#8a93b8', '#9aa0c0', '#a99eb4', '#8f9ab6'], roof = night ? ['#2a2050', '#31265c', '#1f1a44'] : ['#b88c7a', '#a87e76', '#c09a84'], dark = night ? '#101634' : '#5e6a8e';
    for (let x0 = 0; x0 < W2;) { // clusters of houses with gaps of open country between
      const run = rr(260, 700), gap = rr(120, 420);
      for (let x = x0; x < x0 + run && x < W2 - 40;) { const w0 = rr(26, 64), h0 = rr(30, 70) * (rnd() < .12 ? 1.6 : 1), base = H2 - 18, top = base - h0;
        c.fillStyle = pick(wall); c.fillRect(x, top, w0, h0 + 18); c.fillStyle = pick(roof); c.beginPath(); c.moveTo(x - 3, top + 1); c.lineTo(x + w0 / 2, top - rr(10, 22)); c.lineTo(x + w0 + 3, top + 1); c.closePath(); c.fill();
        if (rnd() < .05) { c.fillStyle = dark; c.beginPath(); c.moveTo(x + w0 / 2 - 7, top); c.lineTo(x + w0 / 2, top - rr(60, 90)); c.lineTo(x + w0 / 2 + 7, top); c.fill(); } // a church spire
        for (let wy = top + 8; wy < base - 8; wy += 15) for (let wx = x + 5; wx < x + w0 - 8; wx += 12) if (rnd() < (night ? .5 : .3)) { if (night) { l.fillStyle = pick(['#ffd77a', '#ffe7a0', '#ffc860']); l.fillRect(wx, wy, 6, 8); } else { c.fillStyle = 'rgba(40,50,90,.45)'; c.fillRect(wx, wy, 5, 7); } }
        x += w0 + rr(-6, 10); }
      for (let k = 0; k < 4; k++) { const cx2 = x0 + run + rr(10, gap - 10), ch = rr(50, 110); c.fillStyle = dark; c.beginPath(); c.ellipse(cx2, H2 - 18 - ch / 2, rr(6, 10), ch / 2, 0, 0, TAU); c.fill(); } // cypresses in the gaps
      x0 += run + gap; }
    c.fillStyle = dark; c.fillRect(0, H2 - 20, W2, 20); rs = keep;
    const tex = worldTexture(new THREE.CanvasTexture(cv)); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.anisotropy = 4;
    const R = WORLD_R + 30, Hh = 64, geo = new THREE.CylinderGeometry(R, R, Hh, 96, 1, true);
    const sky = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: .4, side: THREE.BackSide, fog: false, depthWrite: true, color: night ? '#c8d0ff' : '#eef0ff', opacity: night ? .92 : .78 })); sky.position.y = 22 + Hh / 2 - 8; sky.userData.noPaint = true; sky.renderOrder = -1; G.add(sky); // above the rim of hills; the fog is painted into its colours rather than laid over
    if (night) { const lt = worldTexture(new THREE.CanvasTexture(lv)); lt.colorSpace = THREE.SRGBColorSpace; lt.wrapS = THREE.RepeatWrapping; const lights = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: lt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide, fog: false, opacity: .85 })); lights.position.copy(sky.position); lights.scale.setScalar(.998); lights.userData.noPaint = true; G.add(lights); }
  }
  // ---- big sky stars (halo sprites) for night paintings
  if (st.night) {
    const n = p.id === 'rhone' ? 7 : 9;
    for (let k = 0; k < n; k++) {
      const a = p.id === 'rhone' ? (-0.6 + k * 0.12) : rr(0, TAU), el = p.id === 'rhone' ? (0.35 + [0, .05, .02, .08, .14, .2, .22][k]) : rr(.25, .7);
      const d = 1100, s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: .9 }));
      s.position.set(Math.cos(a) * Math.cos(el) * d, Math.sin(el) * d, Math.sin(a) * Math.cos(el) * d);
      const sc = rr(70, 130); s.scale.set(sc, sc, 1); s.renderOrder = -5; G.add(s);
      const ph = rr(0, TAU); w.anim.push((dt, tm) => { s.material.rotation = tm * .15 + ph; s.material.opacity = (.75 + Math.sin(tm * 2 + ph) * .2) * (.2 + .8 * PAINT.alive.value); });
    }
  }

  // ---- houses
  const addLightHouse = (h) => {
    const g = new THREE.Group(); g.scale.setScalar(HS);
    const winMat = new THREE.MeshBasicMaterial({ map: TX.windowDark }); winMat.userData.noLit = true;
    G.add(new THREE.Mesh(mergeGeos(h.winParts), winMat));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.set(12, 9, 1); glow.position.y = h.h * .6; g.add(glow);
    const beacon = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 60), new THREE.MeshBasicMaterial({ map: TX.beam, color: '#ffe8a0', transparent: true, opacity: .4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beacon.position.y = 32 + h.h; g.add(beacon);
    const beacon2 = beacon.clone(); beacon2.rotation.y = Math.PI / 2; g.add(beacon2);
    const starY = h.h + h.rh + 5, star = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); star.scale.set(5, 5, 1); star.position.y = starY; g.add(star);
    g.position.set(h.x, height(h.x, h.z) - .5, h.z); g.rotation.y = h.yaw; G.add(g);
    w.houses.push({ x: h.x, z: h.z, lx: h.lx, lz: h.lz, lit: false, g, wins: [], winMat, glow, beacon: [beacon, beacon2], star, starY }); setHouseLit(w.houses[w.houses.length - 1], state === 'play' ? false : true);
  };
  if (village) village.light.forEach(addLightHouse);
  else { // the countryside paintings: farmhouses built the same way as the village's, each with its door lamp and flowers
    const M = townMats(), Pc = { walls: [], plaster: [], roofs: [], wood: [], shut: [], awn: [], wins: [], lant: [], flowers: [] }, farms = [];
    for (const [x, z] of housePos) {
      const yaw = Math.atan2(-x, -z), h = { x, z, yaw, w: rr(12, 16), d: rr(8.5, 10.5), h: rr(5.8, 7), rh: rr(3, 4.2), plaster: rnd() < .65, wallC: pick(WALLS), roofC: pick(ROOFS), doorC: pick(DOORS), shutC: pick(['#4f9a8a', '#5a7fd0', '#c85a48', '#6a9a5a', '#3a6ab8']), doorX: 0, chx: rr(-.3, .3) };
      h.r = Math.max(h.w, h.d) * .52; h.winParts = [];
      const H = M4(x, height(x, z) - .5, z, 0, yaw, 0, HS); houseParts({ ...h, w: h.w / HS, d: h.d / HS }, { ...Pc, wins: h.winParts }, H, H);
      const lp = new THREE.Vector3(0, 0, h.d / HS / 2 + 1.6).applyMatrix4(H); h.lx = lp.x; h.lz = lp.z; w.lights.push({ x: lp.x, z: lp.z, r: 8, I: .45 });
      w.colliders.push({ x, z, r: h.r, box: [Math.cos(yaw), Math.sin(yaw), h.w / 2 + WALL_GAP, h.d / 2 + WALL_GAP] });
      addLightHouse(h); farms.push(h);
    }
    for (const [list, mat] of [[Pc.walls, M.wallMat], [Pc.plaster, M.plasterMat], [Pc.roofs, M.roofMat], [Pc.wood, M.woodMat], [Pc.shut, M.shutMat], [Pc.awn, M.awnMat], [Pc.wins, M.winMat], [Pc.lant, M.lantMat]]) if (list && list.length) G.add(new THREE.Mesh(mergeGeos(list), mat));
    if (TX.sprites) for (const kind of ['lavender', 'rose']) spriteField(G, kind, .95, Pc.flowers.filter((f) => f[4] === kind));
    buildCountryLife(w, G, st, country, farms); buildAmbient(w, G, st);
    buildCountryWonders(w, G, st, country, farms); buildStalls(w, G, st, country);
  }

  // ---- starlight orbs (Points) & rings
  const sp = [];
  const addStar = (x, y, z) => { sp.push(x, y, z); w.starData.push({ x, y, z, by: y, alive: true, ph: rnd() * TAU }); };
  // village: starlight is strung along the lanes; elsewhere: trails from center toward each house
  if (village) village.orbs.forEach(([x, z]) => addStar(x, height(x, z) + 1.6, z));
  else for (const [hx, hz] of housePos) {
    const n = 7; for (let k = 1; k <= n; k++) { const tt = k / (n + 2), x = hx * tt + rr(-3, 3), z = hz * tt + rr(-3, 3); if (waterAt(x, z)) continue; addStar(x, height(x, z) + 1.6, z); }
  }
  // scattered clusters
  if (!village) for (let c = 0; c < 10; c++) { const r = rr(40, 300), a = rr(0, TAU), cx = Math.cos(a) * r, cz = Math.sin(a) * r; for (let k = 0; k < 5; k++) { const x = cx + Math.cos(k / 5 * TAU) * 4, z = cz + Math.sin(k / 5 * TAU) * 4; if (waterAt(x, z)) continue; addStar(x, height(x, z) + 1.6, z); } }
  // sky rings route: loop around the world at altitude
  const nR = 9, ringAlt = 34, ringR = 170;
  for (let k = 0; k < nR; k++) {
    const a = baseA + k / nR * TAU + .3, x = Math.cos(a) * ringR, z = Math.sin(a) * ringR, y = Math.max(height(x, z), 0) + ringAlt + Math.sin(k * 1.7) * 14;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6, .7, 8, 40), new THREE.MeshBasicMaterial({ map: TX.ring, color: '#ffffff' }));
    ring.position.set(x, y, z); ring.rotation.y = -a; ring.userData.noPaint = true; // ring plane faces tangent direction
    G.add(ring);
    const hal = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .5 })); hal.scale.set(18, 18, 1); hal.position.copy(ring.position); G.add(hal);
    w.rings.push({ mesh: ring, hal, x, y, z, a, done: false });
    // aerial stars between rings
    const a2 = a + TAU / nR / 2; for (let j = -1; j <= 1; j++) { const aa = a2 + j * .03; addStar(Math.cos(aa) * ringR, y + 4, Math.sin(aa) * ringR); }
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  w.stars = new THREE.Points(sg, new THREE.PointsMaterial({ map: TX.orb, size: 2.3, sizeAttenuation: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  G.add(w.stars);

  // ---- crows
  if (st.crows && country) buildCrows(w, G, country);

  // ---- portal (hidden until all lit)
  {
    const g = new THREE.Group();
    const nextI = (idx + 1) % NZ, rec = paintImgs[nextI];
    const fw = 14, fh = 10;
    const frameMat = new THREE.MeshLambertMaterial({ map: TX.gold, emissive: '#5a3a00' });
    for (const [bx, by, bw, bh] of [[0, fh + .9, fw + 3.6, 1.8], [0, -.9, fw + 3.6, 1.8], [-(fw / 2 + .9), fh / 2, 1.8, fh + 3.6], [(fw / 2 + .9), fh / 2, 1.8, fh + 3.6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 1.4), frameMat); b.position.set(bx, by, 0); g.add(b); }
    const pm = new THREE.MeshBasicMaterial({ map: rec.ok ? null : worldTexture(texFrom(proceduralSkyCanvas(PAINTINGS[nextI], 99))), side: THREE.DoubleSide, fog: false });
    hangPicture(w, nextI, (tx) => { pm.map?.dispose(); pm.map = tx; pm.needsUpdate = true; });
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), pm); pic.position.y = fh / 2; g.add(pic);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowW, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .6 })); glow.scale.set(40, 30, 1); glow.position.y = fh / 2; g.add(glow);
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(8, 200), new THREE.MeshBasicMaterial({ map: TX.beam, color: '#fff2c0', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 100; g.add(beam);
    const beam2 = beam.clone(); beam2.rotation.y = Math.PI / 2; g.add(beam2);
    const [px, pz] = portalPos; g.position.set(px, height(px, pz) + 1.2, pz); g.rotation.y = Math.atan2(px, pz); // face outward from center
    g.visible = false; g.scale.setScalar(.01); g.traverse((o) => { o.userData.noPaint = true; }); G.add(g);
    w.portal = { g, x: px, z: pz, open: false, nextI, pic };
  }

  // ---- ambient particles (petals / fireflies)
  {
    const N = 140, pos = new Float32Array(N * 3);
    for (let k = 0; k < N; k++) { pos[k * 3] = rr(-80, 80); pos[k * 3 + 1] = rr(0, 40); pos[k * 3 + 2] = rr(-80, 80); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const day = !st.night;
    const mat = new THREE.PointsMaterial({ map: p.id === 'almond' ? TX.blossom : day ? TX.petal : TX.glowY, size: p.id === 'almond' ? .5 : day ? .3 : .34, color: p.id === 'sunflowers' ? '#ffd040' : '#ffffff', transparent: true, depthWrite: false, blending: day ? THREE.NormalBlending : THREE.AdditiveBlending, opacity: day && p.id !== 'almond' ? .8 : 1 });
    const pts = new THREE.Points(g, mat); G.add(pts);
    w.ambient = { pts, pos, N, day };
  }
  // every surface of the world answers to the paint
  if (w.shadows) G.traverse((o) => { if (o.isMesh && !o.userData.noPaint && o.material && !o.material.transparent && !o.material.alphaTest && o.material.isMeshLambertMaterial && !o.material.userData.rim) { o.castShadow = !o.isInstancedMesh; o.receiveShadow = true; } }); // (people move, so they stay out of the one-off shadow drawing)
  G.traverse((o) => { if (o.userData.noPaint || o.isSprite || o.isPoints || !o.material) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.blending !== THREE.AdditiveBlending && !m.userData.noLit) paintable(m); }); });
  { // starlight that landed inside a wall, a church or a well can never be picked up: take it out, so the count, the compass and the refill only reckon with stars he can reach
    const sp2 = w.stars.geometry.attributes.position;
    w.starData.forEach((st2, k) => { if (st2.by - height(st2.x, st2.z) > 5) return;
      const stuck = w.colliders.some((c) => { if (c.dyn) return false; const dx = st2.x - c.x, dz = st2.z - c.z;
        if (c.box) { const [cs, sn, hw, hd] = c.box, lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; return Math.abs(lx) < hw - 2.2 && Math.abs(lz) < hd - 2.2; }
        return Math.hypot(dx, dz) < c.r + .9 - 2.2; });
      if (stuck) { st2.gone = true; st2.alive = false; sp2.setXYZ(k, 0, -999, 0); } });
  }
  bakeLights(w);
  w.map = buildMapCanvas(w, village); w.village = village;
  scene.add(G);
  return w;
}
// a little top-down picture of the finished world; the HUD reveals it where paint has landed
function drawMapLayer(c, w, V, S, R) { // the town from above at any size: S pixels across, showing x/z in [-R, R]
  const sc = S / (2 * R), X = (v) => (v + R) * sc, st = w.st, k = S / 128 * 300 / R;
  c.fillStyle = st.ground[1]; c.fillRect(0, 0, S, S);
  const blobs = Math.min(5000, Math.round(500 * (S / 128) ** 2 * (R / 300) ** -0.5));
  for (let i = 0; i < blobs; i++) { c.fillStyle = jitter(pick(st.ground.concat(st.grass)), 20); c.beginPath(); c.ellipse(rnd() * S, rnd() * S, rr(2, 7) * k, rr(1.5, 4) * k, rr(0, 3), 0, TAU); c.fill(); }
  if (V) {
    c.lineJoin = c.lineCap = 'round';
    for (const [col, wd] of [['rgba(20,24,60,.35)', 13], ['#c9c4e4', 10]]) { c.strokeStyle = col; c.lineWidth = wd * sc; for (const L of V.lanes) { c.beginPath(); L.forEach(([x, z], j) => (j ? c.lineTo(X(x), X(z)) : c.moveTo(X(x), X(z)))); c.stroke(); } }
    c.fillStyle = '#c9c4e4'; c.beginPath(); c.arc(X(0), X(0), 36 * sc, 0, TAU); c.fill();
    for (const h of V.houses) { c.save(); c.translate(X(h.x), X(h.z)); c.rotate(-h.yaw); const hw = h.w * sc * 1.2, hd = h.d * sc * 1.2; if (S > 200) { c.fillStyle = 'rgba(10,14,40,.35)'; c.fillRect(-hw / 2 + 1.5 * sc, -hd / 2 + 1.5 * sc, hw, hd); } c.fillStyle = h.roofC; c.fillRect(-hw / 2, -hd / 2, hw, hd); if (S > 200) { c.strokeStyle = 'rgba(20,16,30,.45)'; c.lineWidth = Math.max(1, .5 * sc); c.strokeRect(-hw / 2, -hd / 2, hw, hd); c.beginPath(); c.moveTo(-hw / 2, 0); c.lineTo(hw / 2, 0); c.stroke(); } c.restore(); }
    c.fillStyle = '#f2e6b0'; c.beginPath(); c.arc(X(V.church.x), X(V.church.z), 19 * sc, 0, TAU); c.fill();
  } else {
    if (w.country && w.country.lanes) { c.lineJoin = c.lineCap = 'round'; // the field paths, so the small map shows the way to each farm
      for (const [col, wd] of [['rgba(20,24,60,.3)', 8], ['rgba(236,222,180,.85)', 5]]) { c.strokeStyle = col; c.lineWidth = Math.max(1, wd * sc); for (const L of w.country.lanes) { const pts = L.pts || L; if (!pts.length || !Array.isArray(pts[0])) continue; c.beginPath(); pts.forEach(([x, z], j) => (j ? c.lineTo(X(x), X(z)) : c.moveTo(X(x), X(z)))); c.stroke(); } } }
    for (const h of w.houses) { c.fillStyle = '#c96a3c'; c.fillRect(X(h.x) - 12 * sc, X(h.z) - 12 * sc, 24 * sc, 24 * sc); }
  }
}
function buildMapCanvas(w, V) {
  const S = 128, cv = mkCanvas(S, S), c = cv.getContext('2d'); drawMapLayer(c, w, V, S, 300);
  return { S, data: c.getImageData(0, 0, S, S).data };
}
// ------------------------------------------------------------------ rider
function buildRider() {
  const g = new THREE.Group(), body = new THREE.Group();
  const toon = (c) => paintable(Object.assign(new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: .1 }), { userData: { rim: true } }));
  const ink = toon('#16203f');
  const wheel = (z) => { const wg = new THREE.Group(); const tire = new THREE.Mesh(new THREE.TorusGeometry(.63, .045, 6, 30), ink); wg.add(tire); const rim = new THREE.Mesh(new THREE.TorusGeometry(.57, .018, 4, 28), toon('#c9a55a')); wg.add(rim); const spokeM = toon('#d8d2c0'); for (let k = 0; k < 9; k++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, 1.14, 3), spokeM); s.rotation.z = k / 9 * Math.PI; wg.add(s); } const hub = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .1, 8), toon('#c9a55a')); hub.rotation.x = Math.PI / 2; wg.add(hub); wg.rotation.y = Math.PI / 2; wg.position.set(0, .62, z); return wg; };
  const wb = wheel(-.85), wf = wheel(.85); g.add(wb, wf);
  const red = toon('#c0392b');
  const bar = (a, b, r = .038, m = red) => { const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b); const len = va.distanceTo(vb); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), m); c.position.copy(va).add(vb).multiplyScalar(.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize()); return c; };
  const RH = [0, .62, -.85], FH = [0, .62, .85], C = [0, .55, 0], SE = [0, 1.3, -.35], HD = [0, 1.35, .65];
  g.add(bar(RH, C), bar(C, SE), bar(SE, RH), bar(SE, HD), bar(HD, C), bar(HD, FH), bar(HD, [0, 1.6, .55], .04, ink));
  const hb = bar([-.35, 1.6, .55], [.35, 1.6, .55], .035, ink); g.add(hb); g.userData.hb = hb; g.userData.bar = bar; g.userData.ink = ink; g.userData.toon = toon;
  const seat = new THREE.Mesh(new THREE.BoxGeometry(.22, .08, .4), ink); seat.position.set(0, 1.4, -.38); g.add(seat);
  // mudguards, a rack with his paint box, a lamp, sunflowers in the basket
  for (const z of [-.85, .85]) { const f = new THREE.Mesh(new THREE.TorusGeometry(.72, .035, 5, 18, Math.PI * .9), red); f.rotation.set(0, Math.PI / 2, 0); f.rotation.x = z < 0 ? -.2 : .5; f.position.set(0, .62, z); g.add(f); }
  { const wd = toon('#a8733a'); const rack = new THREE.Mesh(new THREE.BoxGeometry(.3, .04, .5), ink); rack.position.set(0, 1.12, -.98); g.add(rack);
    const pbox = new THREE.Mesh(new THREE.BoxGeometry(.34, .2, .44), wd); pbox.position.set(0, 1.24, -.98); g.add(pbox);
    ['#f2c230', '#2f6fd0', '#e0502a', '#3fa07a', '#f4f0e0'].forEach((c, k) => { const t = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .12, 6), toon(c)); t.rotation.z = Math.PI / 2; t.position.set(0, 1.37, -1.14 + k * .08); g.add(t); });
    const lampB = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, .14, 8), toon('#d8b040')); lampB.rotation.x = Math.PI / 2; lampB.position.set(0, 1.3, 1.02); g.add(lampB);
    const petal = toon('#f4c21e'), petal2 = toon('#e89a12'), seed = toon('#5a3212'), leafM = toon('#4f7d32');
    for (const [x, y, z, r, tilt] of [[-.12, 1.92, .98, .15, .5], [.11, 2.0, .9, .13, .35], [.02, 1.82, 1.1, .12, .75]]) { // sunflowers in the round: a domed seed head, two rings of petals, leaves on the stem
      const st = new THREE.Mesh(new THREE.CylinderGeometry(.013, .016, y - 1.45, 5), leafM); st.position.set(x, (y + 1.45) / 2, z); g.add(st);
      const fl = new THREE.Group(); fl.position.set(x, y, z); fl.rotation.set(-tilt, x * 2.2, 0); g.add(fl);
      const head = new THREE.Mesh(new THREE.SphereGeometry(r * .5, 14, 10), seed); head.scale.set(1, 1, .42); head.position.z = .012; fl.add(head);
      const back = new THREE.Mesh(new THREE.SphereGeometry(r * .56, 12, 8), leafM); back.scale.set(1, 1, .3); back.position.z = -.02; fl.add(back);
      for (const [ring, n, len, m, off] of [[0, 14, r * .62, petal, 0], [1, 12, r * .5, petal2, .22]]) for (let k = 0; k < n; k++) {
        const a = (k + off) / n * TAU, pt = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), m); pt.scale.set(len * .5, len * .17, .012 + ring * .004);
        pt.position.set(Math.cos(a) * (r * .5 + len * .42), Math.sin(a) * (r * .5 + len * .42), -.004 - ring * .006); pt.rotation.set(0, (ring ? .3 : .18), a); fl.add(pt); }
      for (const sd of [1, -1]) { const lf = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), leafM); lf.scale.set(.07, .025, .035); lf.position.set(x + sd * .06, 1.62, z); lf.rotation.z = sd * .5; g.add(lf); }
    } }
  { const ring = new THREE.Mesh(new THREE.TorusGeometry(.2, .025, 6, 22), toon('#b9975a')); ring.rotation.y = Math.PI / 2; ring.position.set(.07, .55, 0); g.add(ring);
    const chain = new THREE.Mesh(new THREE.TorusGeometry(.5, .012, 4, 24), toon('#3a3a48')); chain.scale.set(1, .28, 1); chain.rotation.y = Math.PI / 2; chain.position.set(.07, .6, -.43); g.add(chain);
    const cranks = new THREE.Group(); cranks.position.set(0, .55, 0); g.add(cranks); g.userData.cranks = cranks;
    for (const sd of [1, -1]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(.03, .26, .045), toon('#cfd6e8')); arm.position.set(sd * .12, sd * .12, 0); cranks.add(arm); const ped = new THREE.Mesh(new THREE.BoxGeometry(.13, .03, .07), ink); ped.position.set(sd * .18, sd * .25, 0); cranks.add(ped); } }
  // basket with glow
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(.32, .26, .3, 10, 1, true), new THREE.MeshToonMaterial({ color: '#b07a32', side: THREE.DoubleSide })); basket.position.set(0, 1.5, .95); g.add(basket);
  const bglow = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.orb, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); bglow.position.set(0, 1.62, .95); bglow.scale.set(0, 0, 1); g.add(bglow);
  // rider
  const swirlTex = (base, cols, seed, gold) => { // brush swirls on cloth: rings of short curved dabs round a few centres
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d'); c.fillStyle = base; c.fillRect(0, 0, 256, 256); c.lineCap = 'round';
    let q = seed; const rn = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let n = 0; n < 7; n++) { const cx = rn() * 256, cy = rn() * 256, tw = rn() * TAU;
      for (let r = 6; r < 66; r += 9) for (let a = 0; a < TAU; a += .62 + 4.2 / (r + 4)) { c.strokeStyle = gold && r < 30 ? gold[Math.floor(rn() * gold.length)] : cols[Math.floor(rn() * cols.length)]; c.globalAlpha = .6 + rn() * .4; c.lineWidth = 4.2 + rn() * 3.6; const a0 = a + tw + r * .05;
        for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { if (cx + ox < -70 || cx + ox > 326 || cy + oy < -70 || cy + oy > 326) continue; c.beginPath(); c.arc(cx + ox, cy + oy, r, a0, a0 + .42); c.stroke(); } } }
    const tx = texFrom(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx; };
  const cloth = (tx, em) => paintable(Object.assign(new THREE.MeshLambertMaterial({ map: tx, emissive: em, emissiveIntensity: .1, side: THREE.DoubleSide }), { userData: { rim: true } }));
  const nightTx = swirlTex('#2a37a6', ['#3f55cc', '#4d6ae0', '#222b8c', '#e2b94a', '#efd070', '#3448bc', '#e2b94a'], 7), paleTx = swirlTex('#8fa3dc', ['#b9c6ee', '#6f86cc', '#e6c96a', '#a3b4e6', '#dfe6f8'], 23);
  const night = cloth(nightTx, '#2a36a0'), pale = cloth(paleTx, '#3a4a90'); g.userData.swirlTex = swirlTex; g.userData.cloth = cloth;
  const coat = toon('#3448bc'), coatD = night, skin = toon('#f1c9a0'), straw = toon('#f0cf62');
  const cap = (r, len, m, x, y, z, rx = 0, rz = 0) => { const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 14), m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); body.add(c); return c; };
  { // the blue jacket: hips, waist, chest and shoulders in one turned form, leaning to the bars; its skirt falls over the saddle
    const prof = [[.0, -.5], [.2, -.5], [.275, -.44], [.262, -.3], [.228, -.12], [.236, .04], [.268, .2], [.262, .32], [.2, .41], [.11, .46], [.0, .47]].map(([r, y]) => new THREE.Vector2(r, y));
    const jk = new THREE.Mesh(new THREE.LatheGeometry(prof, 22), night); jk.scale.set(1.04, 1, .8); jk.position.set(0, 1.9, -.1); jk.rotation.x = .5; body.add(jk);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(.25, .37, .3, 20, 1, true), coatD); skirt.scale.set(1.08, 1, .9); skirt.position.set(0, 1.43, -.37); skirt.rotation.x = .5; body.add(skirt);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(.018, .7, .02), coatD); seam.position.set(0, 1.9, -.33); seam.rotation.x = .5; body.add(seam);
    for (const sx of [1, -1]) { const pad = new THREE.Mesh(new THREE.SphereGeometry(.125, 12, 10), coat); pad.scale.set(1.1, .8, 1); pad.position.set(sx * .27, 2.17, .1); body.add(pad); }   // shoulder caps the sleeves grow from
    const knot = new THREE.Mesh(new THREE.TorusGeometry(.13, .05, 6, 14), pale); knot.rotation.x = Math.PI / 2 - .35; knot.position.set(0, 2.29, .14); body.add(knot);            // the scarf wound once round his neck; its long end streams behind
  }
  { // on his back: tonight's canvas, strapped to a folded easel, brushes poking from the roll
    const kit = new THREE.Group(); kit.position.set(0, 1.98, -.42); kit.rotation.x = .5; body.add(kit);
    const wood = toon('#a8733a');
    const cv = new THREE.Mesh(new THREE.BoxGeometry(.66, .52, .035), toon('#efe6d2')); kit.add(cv);
    { const art = new THREE.Mesh(new THREE.PlaneGeometry(.58, .44), paintable(new THREE.MeshLambertMaterial({ color: '#efe6d2', emissive: '#ffffff', emissiveIntensity: .35 }))); art.position.z = -.02; art.rotation.y = Math.PI; art.visible = false; kit.add(art); g.userData.art = art; } // tonight's painting: set for each world in setRiderCanvas()
    for (const [x, y, w2, h2] of [[0, .28, .72, .05], [0, -.28, .72, .05], [.345, 0, .05, .6], [-.345, 0, .05, .6]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, .06), wood); f.position.set(x, y, 0); kit.add(f); }
    for (const [x, rz] of [[-.16, .1], [0, 0], [.16, -.1]]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 1.05, 5), wood); leg.position.set(x, .12, .05); leg.rotation.z = rz; kit.add(leg); }
    for (const sx of [1, -1]) { const strap = new THREE.Mesh(new THREE.BoxGeometry(.05, .62, .03), toon('#5a3a22')); strap.position.set(sx * .2, 0, .1); kit.add(strap); }
    for (let k = 0; k < 4; k++) { const br = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .34, 4), toon(pick(['#d8c090', '#b08a5a']))); br.position.set(-.3 + k * .04, .42, .02); br.rotation.z = .25 - k * .08; kit.add(br); const tip = new THREE.Mesh(new THREE.SphereGeometry(.026, 6, 5), toon(pick(['#f2c230', '#2f6fd0', '#e0502a', '#3fa07a']))); tip.position.set(-.3 + k * .04 - Math.sin(.25 - k * .08) * .18, .6, .02); kit.add(tip); }
  }
  const head = new THREE.Mesh(new THREE.SphereGeometry(.21, 16, 12), skin); head.position.set(0, 2.47, .22); body.add(head);
  for (const sx of [1, -1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(.024, 6, 5), toon('#1a2a4a')); eye.position.set(sx * .075, 2.5, .415); body.add(eye); const brow = new THREE.Mesh(new THREE.CapsuleGeometry(.014, .06, 2, 5), toon('#b8501a')); brow.rotation.z = Math.PI / 2 + sx * .2; brow.position.set(sx * .078, 2.545, .41); body.add(brow); }
  const ginger = toon('#d2601c');
  const hair = new THREE.Mesh(new THREE.SphereGeometry(.215, 16, 12), ginger); hair.scale.set(1.02, .98, .9); hair.position.set(0, 2.5, .1); body.add(hair);
  { const beard = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10, 0, TAU, Math.PI * .42, Math.PI * .58), ginger); beard.scale.set(.98, 1.05, .92); beard.position.set(0, 2.39, .225); body.add(beard);
    const mou = new THREE.Mesh(new THREE.CapsuleGeometry(.03, .14, 3, 6), ginger); mou.rotation.z = Math.PI / 2; mou.position.set(0, 2.43, .405); body.add(mou);
    for (const sx of [1, -1]) { const ear = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 6), skin); ear.position.set(sx * .205, 2.46, .2); body.add(ear); const burn = new THREE.Mesh(new THREE.SphereGeometry(.06, 8, 6), ginger); burn.scale.set(.6, 1.5, 1); burn.position.set(sx * .19, 2.4, .26); body.add(burn); }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), skin); nose.position.set(0, 2.47, .41); body.add(nose);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .16, 5), toon('#3a2418')); pipe.rotation.x = Math.PI / 2; pipe.position.set(.06, 2.4, .47); body.add(pipe); const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.03, .024, .06, 7), toon('#3a2418')); bowl.position.set(.06, 2.42, .55); body.add(bowl); }
  { const prof = [[0, .2], [.1, .215], [.175, .2], [.215, .15], [.232, .07], [.24, .012], [.3, .0], [.42, -.012], [.53, -.04], [.6, -.085], [.615, -.11], [.59, -.1], [.52, -.062], [.42, -.036], [.3, -.026], [.24, -.02]].map(([r, y]) => new THREE.Vector2(r, y));
    const hat = new THREE.Mesh(new THREE.LatheGeometry(prof, 30), straw); hat.position.set(0, 2.645, .17); hat.rotation.x = .1; hat.material.side = THREE.DoubleSide; body.add(hat);
    for (const [r, y, c] of [[.243, .045, '#2f4fae'], [.6, -.088, '#c9a23a'], [.43, -.016, '#dcb84a'], [.33, -.004, '#dcb84a']]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r > .5 ? .02 : c === '#2f4fae' ? .028 : .008, 5, 30), toon(c)); ring.rotation.x = Math.PI / 2 + .1; ring.position.set(0, 2.645 + y, .17 + y * .1); body.add(ring); } // band, bound edge, rows of plaiting
  }
  { const collar = new THREE.Mesh(new THREE.TorusGeometry(.14, .05, 6, 16), coatD); collar.rotation.x = Math.PI / 2 - .4; collar.position.set(0, 2.31, .1); body.add(collar);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(.262, .03, 6, 20), toon('#6a4426')); belt.scale.set(1.1, .86, 1); belt.rotation.x = Math.PI / 2 - .5; belt.position.set(0, 1.66, -.215); body.add(belt); }
  const limb = (p0, p1, r, m) => { const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), c = new THREE.Mesh(new THREE.CapsuleGeometry(r, a.distanceTo(b), 4, 10), m); c.position.copy(a).add(b).multiplyScalar(.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); body.add(c); return c; };
  for (const sx of [1, -1]) {
    const sh = [sx * .29, 2.14, .12], el = [sx * .4, 1.84, .3], hd = [sx * .34, 1.63, .55];
    limb(sh, el, .09, coat); limb(el, hd, .075, coat);                                    // upper arm, forearm
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(.092, 12, 10), coat); elbow.position.set(...el); body.add(elbow);
    const patch = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), toon('#8a5a34')); patch.scale.set(.5, 1, 1); patch.position.set(el[0] + sx * .05, el[1], el[2] - .03); body.add(patch);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(.082, .082, .07, 12), toon('#e8e2d2')); cuff.position.set(lerp(el[0], hd[0], .82), lerp(el[1], hd[1], .82), lerp(el[2], hd[2], .82)); cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(hd[0] - el[0], hd[1] - el[1], hd[2] - el[2]).normalize()); body.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), skin); hand.position.set(...hd); body.add(hand);
  }
  // cloth that flies: two long coat tails, the end of the scarf, the ribbons of the hat. Each is a strip of quads redrawn every frame in updateRider().
  const ribbons = [];
  const ribbon = (ax, ay, az, w0, w1, len, segs, mat, o = {}) => {
    const n = segs + 1, pos = new Float32Array(n * 6), uv = new Float32Array(n * 4), idx = [];
    for (let k = 0; k < n; k++) { const v = k / segs * (o.uv || 1); uv.set([0, v, o.uw || 1, v], k * 4); if (k < segs) { const a = k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(idx);
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.userData.cloth = true; body.add(m);
    ribbons.push({ mesh: m, geo, pos, n, segs, ax, ay, az, w0, w1, len, ph: o.ph || 0, side: o.side || 0, tilt: o.tilt || 0, droop: o.droop ?? 1, wave: o.wave ?? 1, tip: o.tip || 0, clear: o.clear || 0 });
  };
  for (const sx of [1, -1]) ribbon(sx * .15, 1.46, -.48, .36, .7, 1.7, 12, night, { side: sx * .5, tilt: -sx * .55, ph: sx > 0 ? 0 : 1.9, uv: 1.5, uw: .6, wave: 1.3, tip: .8, clear: .3 });   // coat tails
  ribbon(.06, 2.3, -.04, .18, .27, 2.0, 12, pale, { side: .25, tilt: .25, ph: .7, uv: 2, uw: .3, droop: .8, wave: 1.3, tip: .6 });                                // scarf
  { const band = toon('#2f4fae'); band.side = THREE.DoubleSide; for (const sx of [1, -1]) ribbon(sx * .04, 2.7, -.07, .1, .08, .8, 7, band, { side: sx * .45, tilt: sx * .35, ph: 2.6 + sx, droop: .7, wave: 1.4, tip: .5 }); } // hat ribbons
  // long and lean, as in the design: the whole upper body drawn a little taller and narrower about the saddle
  body.scale.set(.93, 1.07, .95); g.userData.bodyY = -1.45 * .07;
  { // a few caught stars ride above the sunflowers
    const sh5 = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + Math.PI / 2, r = k % 2 ? .42 : 1; k ? sh5.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh5.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const sg = new THREE.ShapeGeometry(sh5), sm = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.1, 1.0), side: THREE.DoubleSide }), stars = [];
    for (const [x, y, z, sz] of [[-.18, 2.18, 1.0, .095], [.16, 2.28, .9, .075], [.01, 2.42, 1.06, .06]]) { const st = new THREE.Mesh(sg, sm); st.position.set(x, y, z); st.scale.setScalar(sz); g.add(st);
      const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55 })); gl.position.set(x, y, z); gl.scale.set(sz * 6, sz * 6, 1); g.add(gl); stars.push({ st, gl, y, sz, ph: x * 9 }); }
    g.userData.stars = stars; }
  g.add(body);
  // legs (animated)
  const legs = [];
  for (const side of [1, -1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(.098, .42, 4, 10), toon(side > 0 ? '#c4861f' : '#a97018'));
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(.08, .42, 4, 10), toon(side > 0 ? '#c4861f' : '#a97018'));
    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(.075, .2, 3, 8), toon('#5a3418')); foot.geometry.rotateX(Math.PI / 2);
    const knee = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 10), thigh.material), hip = new THREE.Mesh(new THREE.SphereGeometry(.112, 12, 10), thigh.material); hip.position.set(side * .14, 1.45, -.3);
    g.add(thigh, shin, foot, knee, hip); legs.push({ thigh, shin, foot, knee, hip, side });
  }
  // scarf
  const scarf = []; for (let k = 0; k < 0; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.14 - k * .012, 8, 6), toon('#2fa08c')); s.scale.set(1, .45, 1.5); g.add(s); scarf.push(s); }
  // blob shadow
  const sh = new THREE.Mesh(new THREE.CircleGeometry(1.35, 24), new THREE.MeshBasicMaterial({ map: softShade(), transparent: true, opacity: .62, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2; scene.add(sh);
  // flight swirl trail
  const trailN = 48, trailPos = new Float32Array(trailN * 3), trailCol = new Float32Array(trailN * 3), trailAge = new Float32Array(trailN).fill(9);
  for (let k = 0; k < trailN; k++) trailPos[k * 3 + 1] = -999;
  const trailG = new THREE.BufferGeometry(); trailG.setAttribute('position', new THREE.BufferAttribute(trailPos, 3)); trailG.setAttribute('color', new THREE.BufferAttribute(trailCol, 3));
  const trail = new THREE.Points(trailG, new THREE.PointsMaterial({ map: TX.glowY, size: .34, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  trail.frustumCulled = false; scene.add(trail);
  // headlamp: a warm pool of light thrown on the road ahead
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .9 })); lamp.position.set(0, 1.25, 1.05); lamp.scale.set(.9, .9, 1); g.add(lamp);
  g.scale.setScalar(RIDER_SCALE);
  return { g, body, wb, wf, legs, scarf, ribbons, bglow, sh, trail, trailPos, trailCol, trailAge, trailN, trailI: 0 };
}

// ---- the sculpted Vincent. A modelled, skinned figure (made from the chosen character design) takes the place of the hand-built
// torso and legs as soon as it has loaded; until then, and if it never loads, the hand-built one rides. The bicycle, the pedalling
// and the flying cloth stay code-driven: his legs are bones that reach for the pedals every frame.
const RIDER_MODEL = { url: 'assets/models/vincent.glb?v=1', k: 1.7, hip: [0, 1.58, -.36], fist: [.173, .619, .231], ankle: [0, .115, -.07], grow: 1.13,
  sole: { L: [.10, .085, -.09], R: [.06, 0, -.07] } }; // measured: where each shoe's sole lands against its pedal on the sculpted bicycle (x out, y up, z forward), so both soles sit on the pedals
async function loadRiderModel(r) {
  try {
    const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(RIDER_MODEL.url);
    const B = {}; let mesh = null; gltf.scene.traverse((o) => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
    if (!mesh || ['body', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'].some((n) => !B[n])) throw new Error('rider model: mesh or bones missing');
    const map = mesh.material.map; if (!map || !map.image) throw new Error('rider model: colour texture missing');
    mesh.material = paintable(brushedFigure(Object.assign(new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .1 }), { userData: { rim: true } }), RIDER_MODEL.k, .85)); mesh.frustumCulled = false;
    const M = RIDER_MODEL, k = M.k, hip = B.body.position, holder = new THREE.Group();
    holder.scale.setScalar(k); holder.position.set(...M.hip); gltf.scene.position.copy(hip).negate(); holder.add(gltf.scene); // the holder pivots at his pelvis
    // the hand-built figure steps aside; only the flying cloth stays
    for (const c of r.body.children) if (!c.userData.cloth) c.visible = false;
    r.legs.forEach((l) => { l.thigh.visible = l.shin.visible = l.foot.visible = l.knee.visible = l.hip.visible = false; });
    r.body.scale.set(1, 1, 1); r.g.userData.bodyY = 0; r.body.add(holder);
    if (r.g.userData.art) r.g.userData.art.visible = false;
    { // handlebars swept back to where his fists are
      const g = r.g, bar = g.userData.bar, ink = g.userData.ink; g.userData.hb.visible = false;
      for (const sx of [1, -1]) { const grip = [M.hip[0] + (sx * M.fist[0] - hip.x) * k, M.hip[1] + (M.fist[1] - hip.y) * k, M.hip[2] + (M.fist[2] - hip.z) * k]; // exactly where each fist is
        const mid = [(M.hip[0] - hip.x * k) * .5 + sx * .22, 1.63, .52]; g.add(bar([0, 1.6, .55], mid, .03, ink), bar(mid, [grip[0], grip[1] - .02, grip[2] + .16], .03, ink), bar([grip[0], grip[1] - .02, grip[2] + .16], [grip[0], grip[1] - .02, grip[2] - .1], .036, ink)); } }
    { // the flying cloth must read as part of what he wears: same indigo and gold as the sculpted coat (colours measured on the model), two tails that start
      // edge to edge across the back hem and hang down before they stream; a scarf end and hat ribbons in the scarf's and the hat band's own blue
      const U = r.g.userData, [tl, tr, sc, hl, hr] = r.ribbons, set = (R, x, y, z, w0, w1, len, mat) => { R.ax = x; R.ay = y; R.az = z; R.w0 = w0; R.w1 = w1; R.len = len; R.mesh.material = mat; };
      const coatM = U.cloth(U.swirlTex('#2d2c6e', ['#34338a', '#272660', '#3b3b98', '#2a2968'], 11, ['#d9953a', '#c9802f', '#e6ab4a']), '#1c1c4a'), scarfM = U.cloth(U.swirlTex('#2a2a68', ['#32327c', '#252560', '#2e2e72'], 5), '#1a1a44');
      const bandM = U.toon('#333478'); bandM.side = THREE.DoubleSide;
      // the sculpted coat ends at his hips with its own hem: separate tails could only ever hang off the seat like an extra piece, so on this figure
      // they are left off and the movement is carried by the scarf and the hat ribbons, which really are loose ends
      for (const R of [tl, tr]) { R.mesh.visible = false; R.off = true; }
      set(sc, .13, 2.13, -.27, .13, .2, 1.3, scarfM); sc.side = .38; sc.wave = .9;
      set(hl, .04, 2.42, -.36, .06, .05, .45, bandM); set(hr, -.04, 2.42, -.36, .06, .05, .45, bandM); hl.wave = hr.wave = .9; }
    r.g.scale.setScalar(RIDER_SCALE * RIDER_MODEL.grow); // he is slighter than the hand-built rider on the same bicycle, so the pair is drawn a little larger to stand level with the townsfolk
    r.model = { holder, B, k };
    if (shopNow) riderOnBike(false);
  } catch (err) { console.warn('rider model not loaded, keeping the hand-built rider', err); }
}
const ikV = { hm: new THREE.Matrix4(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), e: new THREE.Vector3(), q1: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion(), m: new THREE.Matrix4(), X: new THREE.Vector3(1, 0, 0) };
const BIKE_CODE = { bb: [0, .55, 0], crank: .25, pedalX: .18 }; // the hand-built bicycle's bottom bracket and cranks
// ---- the sculpted bicycle (made with the rider, from the same design): frame with basket and sunflowers, two wheels and the crankset cut out
// as separate pieces that turn about their axles. Measurements are those printed by scripts/rider-model/bikeprep.mjs.
const BIKE_MODEL = { url: 'assets/models/bicycle.glb?v=4', bb: [0, .514, 0], crank: .247, pedalX: .224, rightPedalAngle: -1.158, saddle: [0, 1.494, -.295], grips: [0, 1.581, .467], basket: [0, 1.652, .868], flowersTop: 1.93 };
async function loadBikeModel(r) {
  try {
    const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
    const gltf = await new GLTFLoader().loadAsync(BIKE_MODEL.url);
    const N = {}; gltf.scene.traverse((o) => { if (o.name) N[o.name] = o; });
    if (['frame', 'wheelB', 'wheelF', 'crank'].some((n) => !N[n])) throw new Error('bicycle model: parts missing');
    let map = null; gltf.scene.traverse((o) => { if (o.isMesh && o.material.map) map = o.material.map; });
    if (!map || !map.image) throw new Error('bicycle model: colour texture missing');
    const mat = paintable(brushedFigure(Object.assign(new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .1, side: THREE.DoubleSide }), { userData: { rim: true } }), 1, .5));
    gltf.scene.traverse((o) => { if (o.isMesh) { o.material = mat; o.frustumCulled = false; } });
    // the hand-built bicycle (and the bars drawn out to his fists) steps aside; the rider, the glow over the basket, the caught stars and the lamp stay
    const keep = new Set([r.body, r.bglow, ...(r.g.userData.stars || []).flatMap((s) => [s.st, s.gl])]);
    for (const c of r.g.children) if (!keep.has(c) && !c.isSprite) c.visible = false;
    r.g.add(gltf.scene);
    const BM = BIKE_MODEL;
    r.bglow.position.set(BM.basket[0], BM.basket[1] - .05, BM.basket[2]);
    for (const [k, st] of (r.g.userData.stars || []).entries()) { st.y = BM.flowersTop + .08 + k * .1; st.st.position.z = st.gl.position.z = BM.basket[2] + (k - 1) * .09; }
    // seat him: pelvis just over the front half of the saddle, leaned forward until his fists close on the grips
    const { holder, B, k } = r.model, M = RIDER_MODEL, hipB = B.body.position;
    const fy = (M.fist[1] - hipB.y) * k, fz = (M.fist[2] - hipB.z) * k, hy = BM.saddle[1] + .06, gy = BM.grips[1] - hy;
    // his seat stays on the saddle (a little forward of its middle); he leans from the hips until his fists reach forward to the grips
    const hz = BM.saddle[2] + .12, Rf = Math.hypot(fy, fz), al = Math.atan2(fz, fy), d = BM.grips[2] - hz;
    const pitch = clamp(d >= Rf ? Math.PI / 2 - al : Math.asin(d / Rf) - al, 0, .6); void gy;
    holder.updateMatrix(); const before = holder.matrix.clone().invert(); // cloth hangs from his neck and hat: it moves with him
    holder.position.set(.07, hy, hz); holder.rotation.x = pitch; holder.updateMatrix(); // the sculpted figure's pelvis sits a little to one side of his fists: split the difference so he stays on the saddle and both hands are near the grips
    for (const R of r.ribbons) { const v = new THREE.Vector3(R.ax, R.ay, R.az).applyMatrix4(before).applyMatrix4(holder.matrix); R.ax = v.x; R.ay = v.y; R.az = v.z; }
    r.bike = { wB: N.wheelB, wF: N.wheelF, crank: N.crank }; r.bikeGeo = BM;
  } catch (err) { console.warn('bicycle model not loaded, keeping the hand-built bicycle', err); }
}
async function loadFigure(r) { await loadRiderModel(r); if (r.model) await loadBikeModel(r); } // the bicycle is only swapped under the sculpted rider: the hand-built pair stays a matched pair
// ---- on foot: the same Vincent, standing (modelled from the same design in an A-pose and given arms and legs), for getting off the bicycle and for walking into shops
const WALK_MODEL = { url: 'assets/models/vincent-walk.glb?v=3', k: 2.9, sole: .13 }; // k: standing as tall as the townsfolk (about 3.3 with his hat); sole: his boots stand on the paint, not in it
const WALK_S = WALK_MODEL.k / 1.92; // the walk was tuned at k 1.92: strides, speeds and the camera grow with him // sole: his boots stand on the paint, not in it
let walker = null, walkerLoading = null, walkerTries = 0;
const WALK_TWIST = [new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(.078, -.155, .02).normalize(), .45), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(-.068, -.155, .02).normalize(), -.45)];
function loadWalker() {
  if (walker) return Promise.resolve(walker); if (walkerLoading) return walkerLoading;
  walkerLoading = (async () => { try {
    const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
    // a slow line gets a minute; a request that never answers is given up, and the next try starts a fresh one (walkerLoading is cleared in the catch below)
    const gltf = await Promise.race([new GLTFLoader().loadAsync(WALK_MODEL.url + (walkerTries++ ? '&r=' + walkerTries : '')), new Promise((_, rej) => setTimeout(() => rej(new Error('walking model: timed out')), 60000))]);
    const B = {}; let mesh = null; gltf.scene.traverse((o) => { if (o.isBone) B[o.name] = o; if (o.isSkinnedMesh) mesh = o; });
    if (!mesh || ['body', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'armL', 'foreL', 'armR', 'foreR'].some((n) => !B[n])) throw new Error('walking model: mesh or bones missing');
    const map = mesh.material.map; if (!map || !map.image) throw new Error('walking model: colour texture missing');
    mesh.material = paintable(brushedFigure(Object.assign(new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .1 }), { userData: { rim: true } }), WALK_MODEL.k, .85)); mesh.frustumCulled = false;
    const g = new THREE.Group(); gltf.scene.scale.setScalar(WALK_MODEL.k); g.add(gltf.scene); g.visible = false; scene.add(g);
    walker = { g, B, ph: 0, amp: 0, bodyY: B.body.position.y }; poseWalker(walker, 0, 0); return walker;
  } catch (err) { console.warn('walking model not loaded', err); walkerLoading = null; return null; } })();
  return walkerLoading;
}
function walkGeo(w) { // his leg measured once, standing straight: hip, knee and ankle in his own frame (the stride and the IK work in these units)
  if (w.geo) return w.geo; const B = w.B, V = (o) => w.g.worldToLocal(o.getWorldPosition(new THREE.Vector3()));
  for (const n of ['thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR']) B[n].rotation.x = 0; B.body.position.y = w.bodyY; B.body.rotation.set(0, 0, 0); w.g.updateMatrixWorld(true);
  const leg = (s) => { const h = V(B['thigh' + s]), k = V(B['shin' + s]), f = V(B['foot' + s]); return { h, l1: Math.hypot(k.y - h.y, k.z - h.z), l2: Math.hypot(f.y - k.y, f.z - k.z), a1: Math.atan2(k.z - h.z, h.y - k.y), a2: Math.atan2(f.z - k.z, k.y - f.y), ank: f.y }; };
  const L = leg('L'), R = leg('R'); w.geo = { L, R, len: (L.l1 + L.l2 + R.l1 + R.l2) / 2, unit: w.g.worldToLocal(new THREE.Vector3(0, 1, 0).add(w.g.getWorldPosition(new THREE.Vector3()))).length() };
  return w.geo;
}
function walkStep(w, sp, dt, run = 0, dir = 1) { // how far one full cycle (two steps) carries him: longer strides as he speeds up, until his legs can reach no further, then quicker steps
  const g = walkGeo(w); w.run = run = lerp(w.run || 0, clamp((sp / g.len - 2.6) / 1.6, 0, 1), clamp(dt * 5, 0, 1)); // past a brisk walk he breaks into a jog, the way a person would, instead of stepping ever faster
  const reach = g.len * lerp(1.5, 3.1, run) / g.unit, Tc = lerp(1.12, .7, clamp(sp / (5 * WALK_S), 0, 1));
  w.S = Math.min(sp * Tc, reach); w.ph += dt * TAU * (w.S > 1e-3 ? sp / w.S : 1 / Tc) * dir; // the planted foot moves back exactly as fast as the ground goes by: it never slides
}
function poseWalker(w, ph, amp, run = 0, air = 0) { // a walk built the way a person walks: the planted foot stays put on the ground while the body passes over it, the knee
  // gives as it takes the weight, the hips ride lowest as the legs part, the swinging foot lifts, reaches and lands heel first, and each arm swings against its own leg
  const B = w.B, G = walkGeo(w), u = G.unit, S = (w.S ?? 2.2 / u) * u * Math.min(1, amp * 3), /* the stride the cadence was set for: the planted foot keeps pace even as he starts and stops */ duty = lerp(.6, .4, run), lift = (.2 + .25 * run) * amp, len = G.len * .985;
  const foot = (t) => { t = ((t % 1) + 1) % 1; // where this foot is, measured from under its hip, at cycle fraction t (0 = it lands)
    if (t < duty) { const e = t / duty; return { z: S * duty * (.5 - e), y: Math.max(0, e - .78) * .5 * S * .25, pitch: Math.max(0, e - .7) * 1.6 * amp, stance: 1 }; } // flat, then the heel peels up and he pushes off the toe
    const e = (t - duty) / (1 - duty), m = e * e * (3 - 2 * e); return { z: S * duty * (m - .5), y: Math.sin(Math.PI * e) * lift + (1 - e) * .06 * amp, pitch: lerp(.5, -.25, Math.min(1, e * 1.6)) * amp, stance: 0 }; };
  const t0 = ph / TAU, F = { L: foot(t0), R: foot(t0 + .5) };
  let drop = 0; for (const k of ['L', 'R']) { const f = F[k]; if (f.stance) drop = Math.max(drop, len - Math.sqrt(Math.max(0, len * len - f.z * f.z))); } // low enough that the planted leg reaches the ground
  drop += (.04 + .18 * run) * amp * len * .25; // a soft knee, softer at a run
  B.body.position.y = w.bodyY - drop / WALK_MODEL.k; // his bones are in model units, the figure is scaled up by k
  B.body.rotation.set((.03 + .12 * run) * amp, -(F.L.z - F.R.z) / (S || 1) * .14 * amp, 0);
  for (const k of ['L', 'R']) {
    const g = G[k], f = F[k], dz = f.z, dy = (g.ank + f.y) - (g.h.y - drop), d = Math.min(Math.hypot(dz, dy), (g.l1 + g.l2) * .999);
    const a = Math.atan2(dz, -dy), b1 = Math.acos(clamp((g.l1 * g.l1 + d * d - g.l2 * g.l2) / (2 * g.l1 * d), -1, 1)), kn = Math.PI - Math.acos(clamp((g.l1 * g.l1 + g.l2 * g.l2 - d * d) / (2 * g.l1 * g.l2), -1, 1));
    const a1 = a + b1, a2 = a1 - kn, th = g.a1 - a1, sh = (g.a2 - a2) - th; // the knee always bends forward
    B['thigh' + k].rotation.x = th; B['shin' + k].rotation.x = sh; B['foot' + k].rotation.x = f.pitch - th - sh;
  }
  const sw = (.38 + .5 * run) * amp, el = .22 + .6 * run * amp, aL = F.L.z / (S * duty * .5 || 1), aR = F.R.z / (S * duty * .5 || 1); // an arm goes back as its own leg goes forward
  B.armL.rotation.set(clamp(aL, -1, 1) * sw + .1, 0, -.6); B.armR.rotation.set(clamp(aR, -1, 1) * sw + .1, 0, .6);
  B.foreL.rotation.set(-el - Math.max(0, -aL) * .25 * amp, 0, -.05); B.foreR.rotation.set(-el - Math.max(0, -aR) * .25 * amp, 0, .05);
  B.foreL.quaternion.multiply(WALK_TWIST[0]); B.foreR.quaternion.multiply(WALK_TWIST[1]); // palms turned in to his trouser legs, not splayed backwards
  if (air > 0) { const a = air; // off the ground: knees up, arms out a little
    B.thighL.rotation.x = lerp(B.thighL.rotation.x, -.75, a); B.thighR.rotation.x = lerp(B.thighR.rotation.x, -.35, a); B.shinL.rotation.x = lerp(B.shinL.rotation.x, 1.15, a); B.shinR.rotation.x = lerp(B.shinR.rotation.x, .8, a);
    B.footL.rotation.x = lerp(B.footL.rotation.x, 0, a); B.footR.rotation.x = lerp(B.footR.rotation.x, 0, a);
    B.armL.rotation.set(lerp(B.armL.rotation.x, -.5, a), 0, lerp(-.6, -.25, a)); B.armR.rotation.set(lerp(B.armR.rotation.x, -.5, a), 0, lerp(.6, .25, a)); B.body.position.y = lerp(B.body.position.y, w.bodyY, a); }
}
function setWalk(on) { // off the bicycle and back on. The bicycle waits where he left it; getting back on brings it to him (it is his painting, after all)
  if (state !== 'play' || on === !!P.walk) return;
  if (on) { if (!P.onGround || P.flying) return; if (!walker) { const rid = rideId, wi = W; loadWalker().then((w) => { if (rid !== rideId || wi !== W || state !== 'play') return; if (w) setWalk(true); else toast(t('walkFail'), 1800); }); return; }
    P.walk = true; P.park = { x: P.x, y: P.y, z: P.z, yaw: P.yaw }; P.speed = 0; riderOnBike(false);
    const sx = Math.cos(P.yaw), sz = -Math.sin(P.yaw); P.x += sx * 1.5; P.z += sz * 1.5; walker.g.visible = true; walker.amp = 0; AU.play('jump'); }
  else { P.walk = false; P.speed = 0; walker.g.visible = false; riderOnBike(true); burst(P.x, P.y + 1.5, P.z, '#ffe27a', 12); AU.play('jump'); }
  $('#btnWalk')?.classList.toggle('on', !!P.walk); refreshWalkBtn();
}
function resetWalk() { P.walk = false; P.park = null; if (walker) walker.g.visible = false; if (rider) riderOnBike(true); $('#btnWalk')?.classList.remove('on'); refreshWalkBtn(); } // every new ride and every new painting starts on the bicycle
function refreshWalkBtn() { const b = $('#btnWalk'); if (b) b.textContent = t(P.walk ? 'walkOn' : 'walkOff');
  const a2 = $('#btnAct .a2'); if (a2) a2.textContent = P.walk ? t(hasKeys ? 'act2WalkKey' : 'act2Walk') : t(hasKeys ? 'act2Key' : 'act2'); } // on foot the big button is a plain jump
function updateWalker(dt) {
  if (!walker || !P.walk) return; const w = walker, sp = Math.abs(P.speed);
  w.amp = lerp(w.amp, clamp(sp / (1.6 * WALK_S), 0, 1), clamp(dt * 9, 0, 1)); const run = clamp((sp / WALK_S - 3.4) / 2, 0, 1); w.run = lerp(w.run || 0, run, clamp(dt * 5, 0, 1));
  walkStep(w, sp, dt, w.run || 0, Math.sign(P.speed || 1)); // one full cycle (two steps) for every stride of ground: the feet do not slide
  w.air = lerp(w.air || 0, P.onGround ? 0 : 1, clamp(dt * 12, 0, 1));
  poseWalker(w, w.ph, w.amp, w.run, w.air);
  w.lift = lerp(w.lift || 0, !P.onGround ? 0 : W.village ? ROAD_LIFT : W.country && W.country.near(P.x, P.z, 1.2) ? ROAD_LIFT + .08 : 0, clamp(dt * 8, 0, 1)); // streets and field paths lie a little above the ground
  w.g.position.set(P.x, P.y + w.lift + WALK_MODEL.sole, P.z); w.g.rotation.y = P.yaw;
}
function riderIK(r) { // two-bone reach for each leg: the ankle goes over its pedal, the knee points forward and a little out
  const { holder, B, k } = r.model, M = RIDER_MODEL, V = ikV;
  r.body.updateMatrix(); V.m.copy(r.body.matrix).invert(); holder.updateMatrix(); V.hm.copy(holder.matrix).invert(); const G = r.bikeGeo || BIKE_CODE;
  for (const [s, sx, ph] of [['L', 1, 0], ['R', -1, Math.PI]]) {
    const an = P.crank + ph, th = B['thigh' + s], sh = B['shin' + s], ft = B['foot' + s];
    // pedal in bicycle space -> body group -> model -> the body bone's space, then up and back from the ball of the foot to the ankle
    const sf = (r.bikeGeo && RIDER_MODEL.sole[s]) || [0, 0, 0], T = V.a.set(sx * G.pedalX + sf[0], G.bb[1] + Math.sin(an) * G.crank + sf[1], G.bb[2] + Math.cos(an) * G.crank + sf[2]).applyMatrix4(V.m).applyMatrix4(V.hm); // the pedal, in the space of his pelvis bone
    T.x += M.ankle[0]; T.y += M.ankle[1]; T.z += M.ankle[2];
    const H = th.position, d1 = sh.position, d2 = ft.position, l1 = d1.length(), l2 = d2.length();
    const D = V.b.copy(T).sub(H), d = clamp(D.length(), Math.abs(l1 - l2) + .01, l1 + l2 - .004), dir = D.normalize();
    const ca = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const pole = V.c.set(sx * .12, .2, 1), perp = pole.addScaledVector(dir, -pole.dot(dir)).normalize();
    const K = V.d.copy(dir).multiplyScalar(l1 * ca).addScaledVector(perp, l1 * sa), A = V.e.copy(dir).multiplyScalar(d);
    V.q1.setFromUnitVectors(V.a.copy(d1).normalize(), V.b.copy(K).normalize());
    V.q2.setFromUnitVectors(V.a.copy(d2).normalize(), A.sub(K).normalize());
    th.quaternion.copy(V.q1); sh.quaternion.copy(V.q1).invert().multiply(V.q2);
    ft.quaternion.copy(V.q2).invert().multiply(V.q3.setFromAxisAngle(V.X, Math.cos(an) * .2)); // the foot stays level, rocking a little with the stroke
  }
}

// ------------------------------------------------------------------ audio (procedural)
// The band: 26 notes played on real instruments (an upright piano, a violin, cellos and a harp), cut into one file by scripts/audio/band.py. For each: seconds per note, then [its true pitch, where it starts].
// Recordings: VSCO 2 Community Edition by Versilian Studios, CC0. Until the file has arrived, or if it never does, the synthesised instruments play the same score.
const BAND = { piano: [3.4, [[41.06, 0.1], [49.0, 3.62], [57.02, 7.14], [65.01, 10.66], [73.04, 14.18], [81.05, 17.7]]], violin: [3.7, [[60.22, 21.22], [64.07, 25.04], [69.02, 28.86], [71.99, 32.68], [76.05, 36.5], [79.03, 40.32], [84.01, 44.14]]], cello: [4.6, [[43.0, 47.96], [47.01, 52.68], [50.04, 57.4], [53.0, 62.12], [56.99, 66.84], [59.99, 71.56], [63.98, 76.28], [67.02, 81.0]]], harp: [3.0, [[47.97, 85.72], [54.91, 88.84], [61.88, 91.96], [68.89, 95.08], [78.93, 98.2]]] };
const AU = {
  bank: null, bankAt: 0, bankAsked: false, plays: 'piano',
  async band() { if (this.bankAsked) return; this.bankAsked = true;
    try { const q = await fetch('assets/audio/band.m4a?v=1'); if (!q.ok) throw new Error(q.status); const raw = await q.arrayBuffer(), buf = await new Promise((res, rej) => { const pr = this.ac.decodeAudioData(raw, res, rej); if (pr && pr.catch) pr.catch(rej); });
      const ch = buf.getChannelData(0), sr = buf.sampleRate; let k = 0; const end = Math.min(ch.length, sr * .5 | 0); while (k < end && Math.abs(ch[k]) < .03) k++; this.bankAt = k < end ? Math.max(-.02, k / sr - .104) : 0; // players differ in how much silence they leave before the first note: measured on the first piano stroke
      this.bank = buf; } catch (e) { console.warn('recorded instruments not loaded, playing the synthesised ones', e); } },
  note(who, m, when, dur, vol, dest, soft) { // one recorded note, taken from the nearest pitch and tuned to m; soft: seconds the bow takes to come in
    const ac = this.ac, [len, notes] = BAND[who]; let b = notes[0]; for (const n of notes) if (Math.abs(n[0] - m) < Math.abs(b[0] - m)) b = n; const rate = Math.pow(2, (m - b[0]) / 12), s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = this.bank; s.playbackRate.value = rate; const at = when + Math.random() * .012, up = soft || .003, v = vol * .68 * (.9 + Math.random() * .2), rel = soft ? Math.max(.16, soft) : .5, hold = Math.min(dur, len / rate - rel - .02), end = at + Math.max(up + .02, hold);
    g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(v, at + up); g.gain.setValueAtTime(v, end); g.gain.linearRampToValueAtTime(.0001, end + rel); s.connect(g); g.connect(dest || this.music); s.start(at, Math.max(0, b[1] + this.bankAt + (soft ? .05 : 0)), (end + rel - at) * rate + .05); },
  chime(m, when, dur, type, vol) { if (this.bank) this.note('harp', m, when, dur, vol * 11, this.sfxG); else this.tone(this.mt(m), when, dur, type, vol); }, // a small flourish: the harp once it is here
  ac: null, master: null, music: null, sfx: null, on: store.get('sound', true), next: 0, step: 0,
  init() { if (this.ac) { if (this.ac.state === 'suspended') this.ac.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; const ac = this.ac = new AC(); this.master = ac.createGain(); this.master.gain.value = this.on ? .9 : 0; this.master.connect(ac.destination); this.music = ac.createGain(); this.music.gain.value = .34; this.sfxG = ac.createGain(); this.sfxG.gain.value = .6;
    // a room for the music to sound in: a soft hall made from decaying noise, and a faint echo behind it
    const len = Math.ceil(ac.sampleRate * 2.6), ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const ch = ir.getChannelData(c); let lp = 0; for (let i = 0; i < len; i++) { const tt = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.55 - tt * .4); ch[i] = lp * Math.pow(1 - tt, 2.6) * (i < 400 ? i / 400 : 1); } }
    const hall = ac.createConvolver(); hall.buffer = ir; const wet = ac.createGain(); wet.gain.value = .5; hall.connect(wet); wet.connect(this.master); this.hall = hall;
    const d = ac.createDelay(1); d.delayTime.value = .36; const fb = ac.createGain(); fb.gain.value = .22; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800; const dg = ac.createGain(); dg.gain.value = .35; d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(dg); dg.connect(this.master);
    this.music.connect(this.master); this.music.connect(hall); this.music.connect(d); this.sfxG.connect(this.master); this.sfxG.connect(d); const sh = ac.createGain(); sh.gain.value = .3; this.sfxG.connect(sh); sh.connect(hall);
    // the air of the place: wind that rises with speed, the tyres on the road; crickets and birds are scheduled with the music
    const nb = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), nd = nb.getChannelData(0); { let l = 0; for (let i = 0; i < nd.length; i++) { l += ((Math.random() * 2 - 1) - l) * .2; nd[i] = l * 2.4; } }
    const loop = (type, f, q) => { const src = ac.createBufferSource(); src.buffer = nb; src.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = ac.createGain(); g.gain.value = 0; src.connect(fl); fl.connect(g); g.connect(this.master); src.start(); return { fl, g }; };
    this.wind = loop('bandpass', 500, .6); this.road = loop('lowpass', 170, .4);
    this.next = ac.currentTime + .1; this.band(); },
  setOn(v) { this.on = v; store.set('sound', v); if (this.master) this.master.gain.setTargetAtTime(v ? .9 : 0, this.ac.currentTime, .05); },
  tone(f, when, dur, type, vol, dest, slide) { const ac = this.ac, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); if (slide) o.frequency.exponentialRampToValueAtTime(slide, when + dur); g.gain.setValueAtTime(.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + .015); g.gain.exponentialRampToValueAtTime(.0001, when + dur); o.connect(g); g.connect(dest || this.sfxG); o.start(when); o.stop(when + dur + .05); },
  noise(when, dur, vol, freq) { const ac = this.ac, len = Math.ceil(ac.sampleRate * dur), b = ac.createBuffer(1, len, ac.sampleRate), ch = b.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len); const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; const g = ac.createGain(); g.gain.value = vol; s.connect(f); f.connect(g); g.connect(this.sfxG); s.start(when); },
  mt(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  play(name, k) {
    if (!this.ac || !this.on) return; const n = this.ac.currentTime;
    if (name === 'orb') { const m = 79 + [0, 2, 4, 7, 9, 12, 14, 16][(k | 0) % 8]; this.tone(this.mt(m), n, .3, 'sine', .16); this.tone(this.mt(m + 12), n + .02, .18, 'triangle', .04); }
    else if (name === 'jump') { this.tone(130, n, .12, 'sine', .14, null, 70); this.noise(n, .05, .09, 420); [0, .028, .052, .074].forEach((d, i) => this.noise(n + .03 + d, .012, .11 - i * .02, 3600)); this.tone(1900, n + .03, .02, 'square', .012); } // a hard push on the pedal: a thump, and the chain ratcheting round
    else if (name === 'caw') { [0, .2].forEach((d) => { this.tone(560, n + d, .16, 'sawtooth', .035, null, 360); this.noise(n + d, .14, .05, 1300); }); }   // two rough calls from the field
    else if (name === 'fly') { this.noise(n, .5, .18, 1600); this.tone(420, n, .4, 'sine', .06, null, 900); }
    else if (name === 'ring') { [0, 4, 7, 11, 14].forEach((s, i) => this.chime(76 + s, n + i * .04, .5, 'sine', .1)); }
    else if (name === 'deliver') { [0, 4, 7, 12, 16].forEach((s, i) => this.chime(67 + s + (k || 0), n + i * .08, .8, 'triangle', .11)); }
    else if (name === 'hit') { this.tone(160, n, .35, 'sawtooth', .12, null, 60); this.noise(n, .3, .35, 400); }
    else if (name === 'portal') { [0, 7, 12, 16, 19, 24].forEach((s, i) => this.chime(60 + s, n + i * .1, 1.6, 'triangle', .09)); }
    else if (name === 'complete') { [0, 4, 7, 12, 16, 19, 24, 28].forEach((st, i) => this.chime(60 + st, n + i * .11, 2.2, 'triangle', .1)); [0, 7, 16].forEach((st) => this.chime(48 + st, n + .9, 3, 'sine', .12)); }
    else if (name === 'bell') { const v = (k || 1) * .16; [[52, 3.2], [59, 2.6], [64, 2.2]].forEach(([m, d], i) => { this.tone(this.mt(m), n + i * .9, d, 'sine', v); this.tone(this.mt(m) * 2.76, n + i * .9, d * .5, 'sine', v * .25); this.tone(this.mt(m) * 5.4, n + i * .9, d * .25, 'sine', v * .1); }); }
    else if (name === 'vortex') { [0, 4, 7, 11, 14, 19, 23].forEach((st, i) => this.chime(64 + st, n + i * .07, .9, 'sine', .07)); this.noise(n, 1.2, .1, 1400); }
    else if (name === 'meteor') { this.tone(this.mt(88), n, .9, 'sine', .04, null, this.mt(76)); }
    else if (name === 'wish') { [0, 7, 12, 16, 19, 24].forEach((st, i) => this.chime(72 + st, n + i * .06, 1.4, 'triangle', .08)); }
    else if (name === 'secret') { [0, 3, 7, 10, 14].forEach((st, i) => this.chime(69 + st, n + i * .09, 1.1, 'sine', .09)); this.chime(45, n, 1.5, 'triangle', .06); }
    else if (name === 'open') { [0, 5, 9, 12].forEach((s, i) => this.chime(72 + s, n + i * .15, 1.2, 'sine', .12)); }
  },
  // instruments: a soft keyboard (a few decaying partials), a warm pad (two detuned saws behind a filter) and a singing voice with a little vibrato
  keys(m, when, dur, vol) { if (this.bank) { this.note(this.plays, m, when, Math.max(1.1, dur), vol * (this.plays === 'harp' ? 7 : 6)); return; } const f = this.mt(m); [[1, 1], [2, .32], [3, .1], [4.02, .04]].forEach(([h, a]) => this.tone(f * h, when, dur / (h * .5 + .5), 'sine', vol * a, this.music)); },
  pad(notes, when, dur, vol) { if (this.bank) { notes.slice(0, 3).forEach((m, i) => this.note('cello', m, when, dur * .96, vol * (i ? 13 : 20), null, Math.min(.7, dur * .2))); return; } const ac = this.ac, fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 850; const g = ac.createGain(); g.gain.setValueAtTime(.0001, when); g.gain.linearRampToValueAtTime(vol, when + dur * .35); g.gain.setValueAtTime(vol, when + dur * .7); g.gain.linearRampToValueAtTime(.0001, when + dur * 1.25); fl.connect(g); g.connect(this.music);
    for (const m of notes) for (const dt of [-7, 7]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = this.mt(m); o.detune.value = dt; o.connect(fl); o.start(when); o.stop(when + dur * 1.3); } },
  sing(m, when, dur, vol) { if (this.bank) { this.note('violin', m, when, dur, vol * 9.5, null, .07); return; } const ac = this.ac, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter(), lfo = ac.createOscillator(), lg = ac.createGain(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = this.mt(m); o2.frequency.value = this.mt(m) * 2; lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, when); lg.gain.linearRampToValueAtTime(this.mt(m) * .006, when + Math.min(dur, .5)); lfo.connect(lg); lg.connect(o.frequency); fl.type = 'lowpass'; fl.frequency.value = 2400;
    g.gain.setValueAtTime(.0001, when); g.gain.linearRampToValueAtTime(vol, when + .05); g.gain.setTargetAtTime(vol * .6, when + .08, dur * .4); g.gain.setTargetAtTime(.0001, when + dur, .12); const g2 = ac.createGain(); g2.gain.value = .25; o.connect(fl); o2.connect(g2); g2.connect(fl); fl.connect(g); g.connect(this.music); for (const n of [o, o2, lfo]) { n.start(when); n.stop(when + dur + .7); } },
  // each painting has its own tune: written once from its name (the same every visit), eight bars over its four chords, in its own key and at its own pace
  song(p) {
    if (this.songs?.[p.id]) return this.songs[p.id]; const cfg = { starry: [62, 76], wheat: [62, 80], sunflowers: [67, 100], rhone: [67, 70], cafe: [65, 94], almond: [62, 86] }[p.id] || [p.music[0], 84], tonic = cfg[0] % 12;
    let sd = 0; for (const ch of p.id) sd = (sd * 31 + ch.charCodeAt(0)) >>> 0; const rnd2 = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    const MAJ = [0, 2, 4, 5, 7, 9, 11], deg = (m) => { const pc = ((m - tonic) % 12 + 12) % 12; let k = MAJ.indexOf(pc); if (k < 0) k = MAJ.indexOf(pc - 1); return Math.max(0, k); }, note = (d) => 60 + tonic + Math.floor(d / 7) * 12 + MAJ[((d % 7) + 7) % 7];
    const chord = (root) => { const d0 = deg(root), base = note(d0) - 60 - tonic; return [0, 2, 4].map((k) => root + (note(d0 + k) - 60 - tonic - base)); };
    const RH = [[1, 0, 1, 0, 1, 1, 0, 0], [1, 0, 0, 1, 1, 0, 1, 0], [1, 1, 0, 1, 0, 0, 1, 0], [1, 0, 1, 1, 0, 1, 0, 0], [1, 0, 0, 0, 1, 0, 1, 1]];
    const bars = []; let d = 7 + deg(p.music[0]) + 2; const motif = [RH[(rnd2() * 5) | 0], RH[(rnd2() * 5) | 0]];
    for (let b = 0; b < 8; b++) { const root = p.music[b % p.music.length], cd = deg(root), tones = [cd, cd + 2, cd + 4, cd + 7, cd + 9], rh = b === 7 ? [1, 0, 0, 0, 0, 0, 0, 0] : b === 3 ? [1, 0, 1, 0, 1, 0, 0, 0] : motif[b % 2], bar = [];
      if (b === 4) d = bars[0][0][1]; // the second half begins as the first did, so the tune is remembered
      for (let k = 0; k < 8; k++) { if (!rh[k]) continue; if (k === 0) { let best = tones[0], bd = 99; for (const tn of tones) for (const oc of [0, 7]) { const c = tn + oc; if (Math.abs(c - d) < bd && c >= 7 && c <= 18) { bd = Math.abs(c - d); best = c; } } d = b === 7 ? 7 + (deg(p.music[0]) === 0 ? 7 : deg(p.music[0])) : best; } else { const stp = rnd2(); d += stp < .38 ? 1 : stp < .76 ? -1 : stp < .88 ? 2 : -2; d = clamp(d, 6, 19); }
        let ln = 1; while (k + ln < 8 && !rh[k + ln]) ln++; bar.push([k, d, ln, note(d) - 12]); }
      bars.push(bar); }
    return (this.songs ||= {})[p.id] = { bpm: cfg[1], bars, chord, swing: p.id === 'cafe' || p.id === 'sunflowers' ? .12 : 0 }; },
  hush() { if (!this.ac || !this.wind) return; const n = this.ac.currentTime; this.wind.g.gain.setTargetAtTime(0, n, .2); this.road.g.gain.setTargetAtTime(0, n, .1); }, // paused, in a shop or at the result card: the wind and the road fall silent
  tick(p, playing) {
    if (!this.ac) return; const ac = this.ac, n = ac.currentTime;
    { const w = typeof W !== 'undefined' && W, sp = playing && typeof P !== 'undefined' ? Math.abs(P.speed) : 0, air = playing && P && !P.onGround, on = this.on && playing; // the air and the road follow how he is moving
      this.wind.g.gain.setTargetAtTime(on ? .01 + sp * .0015 + (air ? .025 : 0) : this.on ? .008 : 0, n, .4); this.wind.fl.frequency.setTargetAtTime(380 + sp * 22 + (air ? 300 : 0), n, .4); this.road.g.gain.setTargetAtTime(on && !air && !P.walk ? Math.min(.055, sp * .0035) : 0, n, .12); this.road.fl.frequency.setTargetAtTime(w && (w.st.feature === 'village' || w.st.feature === 'cafe') ? 230 : 140, n, .3); }
    if (!this.on) return; const sg = this.song(p), spb = 60 / sg.bpm / 2;
    if (this.next < n - .3) this.next = n + .05; // after a pause or mute, don't replay missed notes
    while (this.next < n + .25) {
      const roots = p.music, barN = Math.floor(this.step / 8), root = roots[barN % roots.length], pos = this.step % 8, when = this.next + (pos % 2 ? sg.swing * spb : 0), ch = sg.chord(root), cyc = Math.floor(barN / 8) % 4;
      this.plays = { starry: 'harp', rhone: 'harp', almond: 'harp' }[p.id] || 'piano';
      if (pos === 0) { if (this.bank) this.note('piano', root - 24 < 34 ? root - 12 : root - 24, when, spb * 7, .5); else this.tone(this.mt(root - 24), when, spb * 7.5, 'sine', .17, this.music); this.pad([ch[0] - 12, ch[1], ch[2], ch[0] + 12], when, spb * 8, cyc === 0 ? .012 : .017); }
      if (cyc !== 0 || pos % 2 === 0) this.keys([ch[0], ch[1], ch[2], ch[0] + 12, ch[1] + 12][[0, 2, 1, 3, 2, 4, 3, 1][pos]], when, spb * 3.2, pos === 0 ? .07 : .045); // the keyboard: thinner in the opening pass
      if (cyc === 1 || cyc === 2) for (const [k, , ln, m] of sg.bars[barN % 8]) if (k === pos) this.sing(m + (cyc === 2 && barN % 8 >= 4 ? 12 : 0), when, spb * ln * .92, .055); // the tune, sung twice (the second time lifting an octave at the end), then resting
      if (cyc === 3 && playing && (pos === 3 || pos === 6) && Math.random() < .5) this.keys(ch[(Math.random() * 3) | 0] + 24, when, spb * 3, .035);
      if (playing && typeof W !== 'undefined' && W) { // small lives around him: crickets by night, a bird now and then by day
        if (W.st.night) { if (pos === 2 && Math.random() < .55) for (let k = 0; k < 3; k++) this.tone(4300 + Math.random() * 200, when + k * .055, .03, 'sine', .011, this.sfxG); }
        else if (pos === 5 && Math.random() < .16) { const f0 = 2400 + Math.random() * 1400; for (let k = 0, q = 2 + ((Math.random() * 3) | 0); k < q; k++) this.tone(f0 * (1 + k * .06), when + k * .11, .08, 'sine', .018, this.sfxG, f0 * (1.25 + Math.random() * .3)); } }
      this.next += spb; this.step++;
    }
  }
};

// Sound is on by default. Browsers only let a page make sound after the player touches it (WeChat lets it start as soon
// as its bridge is ready), so the first touch anywhere, or the WeChat bridge, starts the music.
// iPhone mutes Web Audio when the side switch is on silent; a looping silent <audio> element switches the page to
// "media playback", which the silent switch does not mute, so the music is heard without turning the ringer on.
const unmute = {
  el: null,
  wav() { const n = 4410, b = new ArrayBuffer(44 + n * 2), v = new DataView(b), w = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 44100, true); v.setUint32(28, 88200, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); },
  go() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {}
    AU.init();
    if (!this.el) { try { const a = this.el = document.createElement('audio'); a.src = this.wav(); a.loop = true; a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny'); a.preload = 'auto'; a.volume = 0.01; } catch (e) {} }
    if (this.el && this.el.paused) { const pr = this.el.play(); if (pr && pr.catch) pr.catch(() => {}); }
  }
};
const firstSound = () => { unmute.go(); if (AU.ac && AU.ac.state === 'running') ['pointerdown', 'touchend', 'keydown'].forEach((ev) => window.removeEventListener(ev, firstSound, true)); };
['pointerdown', 'touchend', 'keydown'].forEach((ev) => window.addEventListener(ev, firstSound, true));
const wxSound = () => { try { unmute.go(); if (window.WeixinJSBridge) window.WeixinJSBridge.invoke('getNetworkType', {}, () => unmute.go()); } catch (e) {} };
if (window.WeixinJSBridge) wxSound(); else document.addEventListener('WeixinJSBridgeReady', wxSound, false);
document.addEventListener('visibilitychange', () => { if (!unmute.el) return; if (document.hidden) unmute.el.pause(); else unmute.go(); }); // no silent track left playing in the background

// Phone browsers disagree about how tall "the screen" is (toolbars come and go, some don't know the newer CSS units),
// so the page measures the part the player can actually see and lays the menu out inside it.
const fitScreen = () => { const h = Math.round((window.visualViewport && window.visualViewport.height) || window.innerHeight); if (h > 200) document.documentElement.style.setProperty('--app-h', h + 'px'); };
fitScreen(); window.addEventListener('resize', fitScreen); window.addEventListener('orientationchange', () => setTimeout(fitScreen, 300));
if (window.visualViewport) window.visualViewport.addEventListener('resize', fitScreen);
setTimeout(fitScreen, 600); setTimeout(fitScreen, 2000);
// If the title still doesn't leave room for the painting strip (a short screen, or WeChat's enlarged text setting),
// the title is tightened step by step until the whole menu fits; the strip itself is never shrunk away.
const fitMenu = () => {
  const m = el_menu(); if (!m || m.classList.contains('hidden')) return;
  m.classList.remove('fit1', 'fit2', 'fit3');
  for (const c of ['fit1', 'fit2', 'fit3']) { if (m.scrollHeight <= m.clientHeight + 1) break; m.classList.add(c); }
};
const el_menu = () => document.getElementById('menu');
if (window.ResizeObserver) { const ro = new ResizeObserver(() => fitMenu()); ro.observe(el_menu()); ro.observe(el_menu().querySelector('.menu-body')); }
window.addEventListener('resize', () => setTimeout(fitMenu, 50));
if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMenu);
// WeChat on Android scales page text with its own font-size setting; keep the game at its designed size
const wxFont = () => { try { const B = window.WeixinJSBridge; B.invoke('setFontSizeCallback', { fontSize: 0 }); B.on('menu:setfont', () => B.invoke('setFontSizeCallback', { fontSize: 0 })); } catch (e) {} };
if (window.WeixinJSBridge) wxFont(); else document.addEventListener('WeixinJSBridgeReady', wxFont, false);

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
  if (FULL.ctx) { if (e.code === 'Escape' && !e.repeat) skipPay(); return; }
  if (e.repeat) return; input.keys[e.code] = true; // the full-version card takes the keys while it is open (Enter and Space still press its focused button)
  if (state === 'play' && TALK.n && (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter')) { e.preventDefault(); nextTalk(); return; } // a conversation takes the keys first: one press, one line
  if (state === 'play' && TALK.near && !TALK.n && (e.code === 'KeyE' || e.code === 'KeyR')) { e.preventDefault(); startTalk(TALK.near); return; }
  if (e.code === 'Space') { const tag = document.activeElement?.tagName; if (tag === 'BUTTON' || tag === 'A' || tag === 'INPUT') return; e.preventDefault(); if (state === 'menu') { if (!document.querySelector('.modal:not(.hidden)')) startGame(); } else actDown(); }
  if ((e.code === 'KeyE' || e.code === 'Enter') && state === 'play' && shopNear) { e.preventDefault(); enterShop(); }
  if (state === 'gallery') { const tag = document.activeElement?.tagName, onCtl = tag === 'BUTTON' || tag === 'A'; if (e.code === 'KeyE' || ((e.code === 'Enter' || e.code === 'Space') && !onCtl)) { e.preventDefault(); galleryAct(); } else if (e.code === 'Escape') leaveGallery(); return; } // a focused button keeps its own Enter
  if (e.code === 'KeyF' && state === 'play') { setWalk(!P.walk); return; }
  if (e.code === 'KeyM' && (state === 'play' || bigMap.open)) { bigMap.toggle(); return; }
  if (e.code === 'Escape' && bigMap.open) { bigMap.hide(); return; }
  if (state === 'finale') { if ((e.code === 'Space' || e.code === 'Enter') && !FIN.shown) skipFinale(); else if (e.code === 'Escape' && FIN.shown && !document.querySelector('.modal:not(.hidden)')) leaveFinale(false); return; }
  if (e.code === 'Escape' || e.code === 'KeyP') { if (state === 'shop') leaveShop(); else if (state === 'play') pauseGame(); else if (state === 'paused') resumeGame(); }
});
window.addEventListener('keyup', (e) => { input.keys[e.code] = false; if (e.code === 'Space') actUp(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());
window.addEventListener('blur', () => { input.keys = {}; input.steer = 0; input.throttle = 0; input.act = false; joyId = null; joyRest(); btnAct.classList.remove('on'); });
renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

function actDown() { if (state !== 'play') return; if (TALK.n) { nextTalk(); return; } input.act = true; input.actT = 0; if (P.onGround) { P.vy = P.walk ? 9.5 : 12; P.onGround = false; AU.play('jump'); } } // on foot he jumps too (no flying without the bicycle)
function actUp() { input.act = false; }

// ------------------------------------------------------------------ game state
let state = 'loading';
const RIDER_SCALE = 1.06; // seated on the bicycle his head sits a little below a standing townsperson's, as it would
const HOUSE_STARS = 5; // starlights it takes to light one cottage
const P = { x: 0, y: 0, z: 0, yaw: 0, speed: 0, vy: 0, onGround: true, flying: false, energy: .6, carry: 0, cap: 12, roll: 0, pitch: 0, crank: 0, wheel: 0, hitT: 0 };
let rider = null;
let gifts = 0;
let score = 0, delivered = 0, housesLit = 0, worldsCrossed = 0, streak = 0, newlyUnlocked = [], night = 1, worldIdx = 0, worldT = 0;
let transitioning = false, rideId = 0, swingT = 9;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

function placePlayerStart() {
  P.x = 0; P.z = 0; P.vy = 0; P.onGround = true; P.flying = false; P.speed = 0;
  const h = W.houses[0]; P.yaw = Math.atan2(h.x, h.z);
  if (W.st.feature === 'river') { P.x = -40; P.z = riverZ(-40) - 21; P.yaw = Math.PI / 2 - .25; }
  if (W.village) { const L = W.village.lanes[0], a = L[4], b = L[7]; P.x = a[0]; P.z = a[1]; P.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); } // begin where the long street leaves the square
  P.y = height(P.x, P.z);
  camPos.set(P.x - Math.sin(P.yaw) * 10, P.y + 5, P.z - Math.cos(P.yaw) * 10);
  camLook.set(P.x, P.y + 2, P.z);
}

function loadWorld(idx) {
  if (paid(idx)) { idx -= ((idx % NZ) + NZ) % NZ; worldIdx = idx; } // last guard: a painting of the full version never loads without it; the ride goes on from the free start
  if (W) { scene.remove(W.group); disposeGroup(W.group); renderer.renderLists.dispose(); }
  toastNext = null; liveSigns.clear(); resetWalk(); hide($('#goList')); if (TALK.n) endTalk(); TALK.near = null; hide($('#talkPrompt'));
  shopNear = null; setShopPrompt(null); $('#banner').classList.remove('show'); closeLore(); coach.hide(); hc.goal = null;
  buildWorld(idx); resetPaint(state !== 'play'); if (state === 'play') paintAt(0, 0, 13);
  if (!rider) { rider = buildRider(); scene.add(rider.g); loadFigure(rider); }
  setRiderCanvas(W.i);
  placePlayerStart();
  worldT = 0; streak = 0; lbVisit();
  updateHUD(true);
}

// ------------------------------------------------------------------ HUD / DOM
const el = { pct: $('#hPct'), mini: $('#miniMap'), hud: $('#hud'), score: $('#hScore'), world: $('#hWorld'), carry: $('#hCarry'), cap: $('#hCap'), lit: $('#hLit'), houses: $('#hHouses'), basket: $('#hBasket'), energy: $('#energy'), eFill: $('#eFill'), compass: $('#compass'), arrow: $('#cArrow'), cdist: $('#cDist'), toast: $('#toast'), intro: $('#intro'), menu: $('#menu'), over: $('#over'), pause: $('#pause'), how: $('#how'), gallery: $('#gallery'), detail: $('#detail'), loading: $('#loading'), flash: $('#flash') };
const hc = {};
const setT = (n, k, v) => { if (hc[k] !== v) { hc[k] = v; n.textContent = v; } };
function updateHUD(force) {
  if (force) document.body.classList.toggle('chal-on', !!CHAL); // the score shows on the ride only when there is a friend's to beat
  if (force) for (const k in hc) delete hc[k];
  setT(el.score, 's', String(Math.floor(score)));
  setT(el.world, 'w', `${t('night')(night)} · ${PAINTINGS[W.i].title[lang]}`);
  setT(el.carry, 'c', String(P.carry)); setT(el.cap, 'cap', String(P.cap));
  setT(el.lit, 'l', String(W.houses.filter((h) => h.lit).length)); setT(el.houses, 'h', String(W.houses.length));
  const full = P.carry >= P.cap; if (hc.full !== full) { hc.full = full; el.basket.classList.toggle('full', full); }
  setT(el.pct, 'p', String(paintPct()));
  { const [n, tt] = secretsHere(W.p.id), sg = `${n}/${tt}`; if (hc.sec !== sg) { hc.sec = sg; $('#hSec').textContent = sg; $('#hSecBox').classList.toggle('hidden', !tt); } }
  { const [n, tt] = loreCount(W.p.id); if (hc.lore !== `${n}/${tt}`) { hc.lore = `${n}/${tt}`; $('#hLore').textContent = hc.lore; $('#hLoreBox').classList.toggle('hidden', !tt); } }
  const ew = Math.round(P.energy * 100) + '%'; if (hc.e !== ew) { hc.e = ew; el.eFill.style.width = ew; }
  { const on = P.flying || P.energy < .995 && !P.onGround || (performance.now() < (hc.eT || 0)); if (P.flying) hc.eT = performance.now() + 2500; if (hc.eOn !== on) { hc.eOn = on; el.energy.classList.toggle('idle', !on); } } // the flight bar is there while it matters
}
const paintPct = () => (W && W.houses.length ? Math.round(W.houses.filter((h) => h.lit).length / W.houses.length * 100) : 0);
let miniT = 0;
function drawMarks(c, X, k, big) { // cottages, the golden frame, shops (big map only) and the rider, at any scale
  if (big) for (const sh of W.shops) { c.fillStyle = 'rgba(244,239,226,.9)'; c.strokeStyle = 'rgba(10,14,40,.6)'; c.lineWidth = .8 * k; c.fillRect(X(sh.stand.x) - 2.2 * k, X(sh.stand.z) - 2.2 * k, 4.4 * k, 4.4 * k); c.strokeRect(X(sh.stand.x) - 2.2 * k, X(sh.stand.z) - 2.2 * k, 4.4 * k, 4.4 * k); }
  for (const h of W.houses) {
    if (!h.lit) { c.fillStyle = '#ffd95a'; c.strokeStyle = '#3a2a08'; c.lineWidth = k; c.beginPath(); c.arc(X(h.x), X(h.z), 3.2 * k, 0, TAU); c.fill(); c.stroke(); }
    else if (big) { c.strokeStyle = 'rgba(255,217,90,.9)'; c.lineWidth = 1.2 * k; c.beginPath(); c.arc(X(h.x), X(h.z), 3 * k, 0, TAU); c.stroke(); }
  }
  if (W.portal.open) { c.fillStyle = '#fff'; c.fillRect(X(W.portal.x) - 4 * k, X(W.portal.z) - 3 * k, 8 * k, 6 * k); c.strokeStyle = '#d9a63a'; c.lineWidth = 2 * k; c.strokeRect(X(W.portal.x) - 4 * k, X(W.portal.z) - 3 * k, 8 * k, 6 * k); }
  c.save(); c.translate(X(P.x), X(P.z)); c.rotate(-P.yaw); c.scale(k, k); c.fillStyle = '#fff'; c.strokeStyle = '#101838'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 7); c.lineTo(4.5, -5); c.lineTo(0, -2.5); c.lineTo(-4.5, -5); c.closePath(); c.fill(); c.stroke(); c.restore();
}
// The small map rides with him: it turns so the way he faces is always up, a little window onto the painting around him.
// The town shows in colour wherever paint has landed and in grey where it has not (the reveal is rebuilt five times a second);
// the window itself is redrawn about twenty times a second: nearby starlight, dark cottages, the golden frame, a dotted way to the arrow's target.
const MINI = { VR: 96, base: null, grey: null, reveal: null, tmp: null, mask: null, maskImg: null, for: null, B: 768, t: 0 };
function miniBases() {
  if (MINI.for === W) return; const B = MINI.B;
  MINI.base = mkCanvas(B, B); drawMapLayer(MINI.base.getContext('2d'), W, W.village, B, 300);
  MINI.grey = mkCanvas(B, B); const gc = MINI.grey.getContext('2d'), im = MINI.base.getContext('2d').getImageData(0, 0, B, B), d = im.data;
  for (let o = 0; o < d.length; o += 4) { const l = (d[o] * .3 + d[o + 1] * .59 + d[o + 2] * .11) * .36 + 22; d[o] = l * .9; d[o + 1] = l * .95; d[o + 2] = l * 1.25; } // unpainted: a dim blue-grey night
  gc.putImageData(im, 0, 0);
  MINI.reveal = mkCanvas(B, B); MINI.tmp = mkCanvas(B, B);
  MINI.mask = mkCanvas(PAINT.N, PAINT.N); MINI.maskImg = MINI.mask.getContext('2d').createImageData(PAINT.N, PAINT.N); MINI.for = W;
}
function drawMini() { // every .2 s: grey town, coloured where painted
  if (!W || !W.map) return; miniBases();
  const N = PAINT.N, g = PAINT.grid, fl = PAINT.flood.value, md = MINI.maskImg.data;
  for (let k = 0; k < N * N; k++) md[k * 4 + 3] = Math.max(g[k] >= 128 ? 255 : 0, fl * 255);
  MINI.mask.getContext('2d').putImageData(MINI.maskImg, 0, 0);
  const B = MINI.B, px = (v) => (v + 300) / 600 * B, side = PAINT.SIZE / 600 * B;
  const t = MINI.tmp.getContext('2d'); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, B, B); t.drawImage(MINI.base, 0, 0);
  t.globalCompositeOperation = 'destination-in'; t.imageSmoothingEnabled = true; t.drawImage(MINI.mask, px(-PAINT.SIZE / 2), px(-PAINT.SIZE / 2), side, side); t.globalCompositeOperation = 'source-over';
  const r = MINI.reveal.getContext('2d'); r.drawImage(MINI.grey, 0, 0); r.drawImage(MINI.tmp, 0, 0);
  if (bigMap.open) bigMap.draw();
}
function drawLiveMini() {
  if (!W || !MINI.reveal || MINI.for !== W) return;
  const cv = el.mini, css = cv.clientWidth || 66, S = Math.round(css * Math.min(2, window.devicePixelRatio || 1));
  if (cv.width !== S) cv.width = cv.height = S;
  const c = cv.getContext('2d'), k = S / (2 * MINI.VR), ph = Math.PI + P.yaw, VR = MINI.VR;
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, S, S); c.fillStyle = '#121a36'; c.fillRect(0, 0, S, S);
  c.save(); c.translate(S / 2, S / 2); c.rotate(ph); c.scale(k, k); c.translate(-P.x, -P.z);
  c.imageSmoothingEnabled = true; c.drawImage(MINI.reveal, -300, -300, 600, 600);
  c.fillStyle = 'rgba(8,12,40,.32)'; c.fillRect(P.x - VR * 2, P.z - VR * 2, VR * 4, VR * 4); // a night wash so the map stays quiet under the gold marks
  const near = (x, z, m) => Math.abs(x - P.x) < VR * 1.5 + m && Math.abs(z - P.z) < VR * 1.5 + m, u = 1 / k; // u: one screen pixel in world units
  c.fillStyle = 'rgba(255,240,190,.85)';
  for (const st of W.starData) { if (!st.alive || st.by - height(st.x, st.z) > 5 || !near(st.x, st.z, 0)) continue; c.beginPath(); c.arc(st.x, st.z, 1.6 * u, 0, TAU); c.fill(); }
  const pulse = .5 + .5 * Math.sin(time * 4);
  for (const h of W.houses) { if (!near(h.x, h.z, 20)) continue;
    if (h.lit) { c.strokeStyle = 'rgba(255,217,90,.7)'; c.lineWidth = 1.2 * u; c.beginPath(); c.arc(h.x, h.z, 3.4 * u, 0, TAU); c.stroke(); continue; }
    c.fillStyle = `rgba(255,217,90,${.18 + .22 * pulse})`; c.beginPath(); c.arc(h.x, h.z, (6 + 3 * pulse) * u, 0, TAU); c.fill();
    c.fillStyle = '#ffd95a'; c.strokeStyle = '#3a2a08'; c.lineWidth = u; c.beginPath(); c.arc(h.x, h.z, 3.4 * u, 0, TAU); c.fill(); c.stroke(); }
  if (W.portal.open) { c.fillStyle = '#fff'; c.strokeStyle = '#d9a63a'; c.lineWidth = 1.6 * u; c.fillRect(W.portal.x - 4 * u, W.portal.z - 3 * u, 8 * u, 6 * u); c.strokeRect(W.portal.x - 4 * u, W.portal.z - 3 * u, 8 * u, 6 * u); }
  if (W.tgt) { // a dotted way from him towards the arrow's target, stopping at the window's edge
    const dx = W.tgt[0] - P.x, dz = W.tgt[1] - P.z, d = Math.hypot(dx, dz), L = Math.min(d, VR * 1.2);
    if (d > 6) { c.strokeStyle = 'rgba(255,226,140,.9)'; c.lineWidth = 1.6 * u; c.setLineDash([3 * u, 3.5 * u]); c.lineDashOffset = -time * 14 * u; c.beginPath(); c.moveTo(P.x + dx / d * 5 * u, P.z + dz / d * 5 * u); c.lineTo(P.x + dx / d * L, P.z + dz / d * L); c.stroke(); c.setLineDash([]); }
  }
  c.restore();
  // him, always in the middle and facing up; north on the rim
  c.save(); c.translate(S / 2, S / 2); const a = S / 132; c.scale(a, a); c.fillStyle = '#fff'; c.strokeStyle = '#101838'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(0, -8); c.lineTo(5.5, 6); c.lineTo(0, 3); c.lineTo(-5.5, 6); c.closePath(); c.fill(); c.stroke(); c.restore();
  { const nx = Math.sin(ph), ny = -Math.cos(ph), R = S / 2 - 9 * S / 132; c.font = `600 ${Math.round(10 * S / 132)}px Manrope, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(240,212,138,.95)'; c.fillText('N', S / 2 + nx * R, S / 2 + ny * R); }
  // soft edge: the window fades into the night rather than ending in a hard line
  c.globalCompositeOperation = 'destination-in'; const gr = c.createRadialGradient(S / 2, S / 2, S * .3, S / 2, S / 2, S * .5); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = gr; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'source-over';
}
// tap the small map to see it large; tap again (or anywhere, or M / Esc) to put it away. The ride keeps going.
const bigMap = {
  open: false, cv: $('#bigMapC'), base: null, baseFor: null, R: 300,
  draw() {
    if (!W) return; const r = this.cv.getBoundingClientRect(), B = Math.round(Math.max(240, r.width) * Math.min(2.5, window.devicePixelRatio || 1));
    if (this.cv.width !== B) this.cv.width = this.cv.height = B;
    if (this.baseFor !== W || this.base.width !== B) { // a sharp layer drawn at the size shown, framed on where there is something to see
      let R = 60; const grow = (x, z) => { R = Math.max(R, Math.abs(x) + 28, Math.abs(z) + 28); };
      for (const h of W.houses) grow(h.x, h.z); for (const sh of W.shops) grow(sh.stand.x, sh.stand.z); if (W.village) for (const L of W.village.lanes) for (const [x, z] of L) grow(x, z);
      this.R = Math.min(300, R); this.base = mkCanvas(B, B); drawMapLayer(this.base.getContext('2d'), W, W.village, B, this.R); this.baseFor = W;
    }
    const c = this.cv.getContext('2d'), R = this.R; c.drawImage(this.base, 0, 0);
    drawMarks(c, (v) => (Math.max(-R, Math.min(R, v)) + R) / (2 * R) * B, B / 240, true);
  },
  show() { if (state !== 'play' || !W) return; this.open = true; show($('#bigMap')); this.draw(); },
  hide() { this.open = false; hide($('#bigMap')); },
  toggle() { if (this.open) this.hide(); else this.show(); }
};
$('.easel').addEventListener('click', (e) => { e.stopPropagation(); bigMap.toggle(); });
$('#bigMap').addEventListener('click', () => bigMap.hide());
// paint that is still spreading, the score it earns, and how alive the sky and air have become
function updatePaint(dt) {
  for (let i = PAINT.blooms.length - 1; i >= 0; i--) { const b = PAINT.blooms[i]; b.t += dt; const e = clamp(b.t / b.dur, 0, 1); paintAt(b.x, b.z, b.R * (1 - (1 - e) * (1 - e)) + 2); if (e >= 1) PAINT.blooms.splice(i, 1); }
  if (PAINT.gained) { if (state === 'play') score += PAINT.gained * 1.5; PAINT.gained = 0; }
  if (PAINT.dirty) { PAINT.tex.needsUpdate = true; PAINT.dirty = false; }
  if (PAINT.complete) PAINT.flood.value = Math.min(1, PAINT.flood.value + dt / 2.6);
  const tgt = PAINT.flood.value >= 1 ? 1 : Math.pow(clamp(paintProgress() / PAINT.GOAL, 0, 1), 1.3) * .8;
  PAINT.alive.value = lerp(PAINT.alive.value, Math.max(tgt, PAINT.flood.value), clamp(dt * 1.5, 0, 1));
  if (W && W.fogC) { scene.fog.color.copy(W.fogGrey).lerp(W.fogC, PAINT.alive.value); renderer.setClearColor(scene.fog.color); const u = W.sky.userData; u.haze.color.copy(scene.fog.color); u.cap.color.copy(W.fogGrey).lerp(u.capC, PAINT.alive.value); }
  miniT += dt; if (miniT > .2 && state === 'play') { miniT = 0; drawMini(); }
  MINI.t += dt; if (MINI.t > .05 && (state === 'play' || state === 'shop')) { MINI.t = 0; drawLiveMini(); }
}
function completeWorld() {
  const bonus = Math.round(500 + Math.max(0, 360 - worldT) * 3);
  PAINT.complete = true; score += bonus;
  AU.play('complete'); banner(`${W.p.title[lang]} · +${bonus}`, t('alive')); wantFinale('paint'); FIN.got = bonus;
  try { navigator.vibrate && navigator.vibrate([40, 60, 40]); } catch (e) {}
  const rid = rideId, wi = W;
  for (let k = 0; k < 16; k++) setTimeout(() => { if (rid !== rideId || W !== wi) return; const a = P.yaw + rr(-1.1, 1.1), d = rr(14, 46); burst(P.x + Math.sin(a) * d, P.y + rr(9, 26), P.z + Math.cos(a) * d, k % 3 === 2 ? '#cfe3ff' : '#ffe27a', 30); }, k * 230); // fireworks in the sky ahead, where the rider is looking
  W.houses.forEach((h, k) => { if (!h.lit) setTimeout(() => { if (rid === rideId && W === wi) setHouseLit(h, true); }, 300 + k * 160); });
  openPortal();
}
let toastTimer = 0;
let toastUntil = 0, toastNext = null;
let toastKeep = false; // whether the message on screen is worth repeating after a title card
function toast(m, d, keep) { // one message at a time: a toast waits for the banner, and a coach line gives way to it and is asked again later
  const now = performance.now(); if (state === 'play' && bannerUntil - now > 250) { toastNext = [rideId, m, d, now]; return; }
  toastNext = null; toastKeep = !!keep; coach.giveWay(); toastUntil = now + (d || 1800); el.toast.textContent = m; el.toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.toast.classList.remove('show'), d || 1800); }
// null-safe: during a release an old cached index.html can meet the new script, so a new element may be missing
const show = (n) => n?.classList.remove('hidden'), hide = (n) => n?.classList.add('hidden');
const playUI = ['hud', 'energy'].map((k) => el[k]).concat([joyZone, joyBase, btnAct, $('#joyHint'), $('#btnWalk')]);
$('#btnWalk')?.addEventListener('click', (e) => { e.stopPropagation(); setWalk(!P.walk); if (e.detail) e.currentTarget.blur(); }); // after a mouse click the button lets go of the keyboard, so Space is jump again

// Keep the download prompt inside the web menu, out of the native shells and the ride.
const appBanner = $('#appBanner');
if (appBanner && !window.swirlstarNativeApp && /^https?:$/.test(location.protocol)) {
  const key = 'swirlstar-banner-dismissed';
  let dismissed = false;
  try { dismissed = sessionStorage.getItem(key) === '1'; } catch {}
  if (!dismissed) {
    show(appBanner); show($('#btnApp'));
    $('#dismissApp').addEventListener('click', () => {
      hide(appBanner);
      try { sessionStorage.setItem(key, '1'); } catch {}
      fitMenu();
    });
    if (/MicroMessenger/i.test(navigator.userAgent)) $('#btnApp').addEventListener('click', (event) => {
      event.preventDefault();
      show($('#appHint')); fitMenu();
    });
  }
}
function applyLang() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document.querySelectorAll('[data-i]').forEach((n) => { const v = T[lang][n.dataset.i]; if (typeof v === 'string') n.textContent = v; });
  $('#howList').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((i) => `<li><span class="ic">0${i}</span><span>${t('how' + i)}</span></li>`).join('');
  const lb = lang === 'zh' ? '中 / EN' : 'EN / 中'; $('#btnLang').textContent = lb; $('#btnPauseLang').textContent = lb;
  if (appBanner && !window.swirlstarNativeApp) $('#dismissApp').setAttribute('aria-label', t('dismissApp'));
  document.title = lang === 'zh' ? '星涡信使 · 骑进梵高的画' : 'Swirlstar Courier · Cycle into Van Gogh';
  $('.logo-zh').textContent = lang === 'zh' ? '星涡信使' : 'Swirlstar Courier'; $('.logo-en').textContent = lang === 'zh' ? 'Swirlstar Courier' : '星涡信使';
  if (hasKeys) $('#btnAct .a2').textContent = t('act2Key');
  if (shopNear && !$('#shopPrompt').classList.contains('hidden')) setShopPrompt(shopNear.def);
  liveSigns.forEach((sg) => sg.repaint()); // shop signs in the street follow the language too
  refreshWalkBtn(); if (GAL.g) { refreshGalleryCards(); GAL.near = null; }
  if (state === 'paused') fillPause();
  $('#coach').classList.remove('on'); $('#toast').classList.remove('show'); // a tip already on screen would stay in the old language: let it go
  refreshMenu(); buildGallery(); if (W) updateHUD(true); fitMenu(); fillFeedback();
}
function toggleLang() { lang = lang === 'zh' ? 'en' : 'zh'; store.set('lang', lang); applyLang(); refreshSound(); }
function refreshSound() { const s = t(AU.on ? 'soundOn' : 'soundOff'); $('#btnSound').textContent = s; $('#btnPauseSound').textContent = s; }
function toggleSound() { AU.init(); AU.setOn(!AU.on); refreshSound(); }
// ---- the website opens all paintings immediately. The iPhone App offers 星月夜 and 麦田群鸦 free,
// and one purchase opens the rest. Every entrance checks paid(), including loadWorld as a final guard.
// The App and the page talk through two names (see scripts/APP-IAP.md): the page asks with
//   webkit.messageHandlers.swirlstarStore.postMessage({ action: 'query' | 'buy' | 'restore' })
// and the App answers with window.swirlstarStoreUpdate({ full, price, status }) (it may also set window.swirlstarStoreState before the page loads).
const WEB_FREE_PLAY = true;
const FREE_N = 2;
const FULL = { on: false, price: '', busy: false, ctx: null, timer: 0, msg: '', back: null };
const inApp = () => !!window.swirlstarNativeApp;
const webFreePlay = () => WEB_FREE_PLAY && !inApp();
const storeBridge = () => (inApp() && window.webkit?.messageHandlers?.swirlstarStore) || null;
function paid(i) { return !webFreePlay() && ((i % NZ) + NZ) % NZ >= FREE_N && !FULL.on && !(inApp() && !storeBridge()); }
function canStartPainting(i, visited = store.get('unlocked', [])) {
  return webFreePlay() || i === 0 || FULL.on || visited.includes(PAINTINGS[i].id);
}
{ const s0 = window.swirlstarStoreState; if (inApp()) { FULL.on = typeof s0?.full === 'boolean' ? s0.full : !!store.get('fullApp', false); if (typeof s0?.price === 'string') FULL.price = s0.price.slice(0, 24); } } // inside the App the last answer is kept, so an offline start stays unlocked
window.swirlstarStoreUpdate = (s) => {
  if (!inApp() || !s || typeof s !== 'object') return; // only the App answers for purchases
  const was = FULL.on, st = s.status;
  // once granted, only an explicit 'revoked' (a refund or a revoked purchase) locks again: a late reply to an earlier query or restore
  // ('ready', 'nothing', 'failed'...) can arrive after a purchase has gone through and must not take it back
  if (typeof s.full === 'boolean' && (s.full || !FULL.on || st === 'revoked')) { FULL.on = s.full; store.set('fullApp', s.full); }
  if (typeof s.price === 'string' && s.price) FULL.price = s.price.slice(0, 24);
  if (st && st !== 'ready' && st !== 'revoked') { clearTimeout(FULL.timer); FULL.busy = st === 'purchasing' ? 'buy' : false; if (FULL.busy) FULL.timer = setTimeout(() => { FULL.busy = false; fillPay(); try { storeBridge()?.postMessage({ action: 'query' }); } catch (e) {} }, 120000); } // the purchase sheet is up; if no final answer comes, give the buttons back and ask again
  FULL.msg = st === 'failed' ? t('payFail') : st === 'pending' ? t('payPending') : st === 'nothing' && !FULL.on ? t('payNone') : '';
  if (FULL.msg && !FULL.ctx) toast(FULL.msg, 3000); // the card shows its own message; without it, a toast
  if (FULL.on !== was) { if (state === 'menu') buildLevels(); refreshGalleryCards(); }
  if (FULL.on && !was && FULL.ctx) { const c = FULL.ctx; closePay(); toast(t('payDone'), 2400, true); AU.play('portal'); c.onUnlock?.(); } else fillPay();
};
try { storeBridge()?.postMessage({ action: 'query' }); } catch (e) {} // a bridge that cannot be asked leaves the free paintings playable
function storeAsk(action) { // one request at a time: a purchase and a restore never overlap
  const b = storeBridge(); if (!b || FULL.busy) return; FULL.busy = action; FULL.msg = ''; fillPay();
  try { b.postMessage({ action }); } catch (e) { FULL.busy = false; FULL.msg = t('payFail'); fillPay(); return; }
  clearTimeout(FULL.timer); FULL.timer = setTimeout(() => { if (FULL.busy) { FULL.busy = false; fillPay(); } }, action === 'buy' ? 90000 : 30000); } // a store sheet left open too long gives the buttons back
function openPay(ctx) { // ctx: { from: 'portal' | 'menu' | 'gallery', next: painting index, onUnlock, onSkip }
  if (!$('#pay')) { ctx.onSkip?.(); return; } // an older cached page without the card: carry on as if declined
  FULL.ctx = ctx; FULL.msg = ''; FULL.back = document.activeElement; fillPay(); show($('#pay')); AU.play('open');
  for (const n of document.body.children) if (n.id !== 'pay' && n.tagName !== 'SCRIPT') { if (!n.inert) { n.inert = true; n.dataset.payInert = '1'; } } // nothing behind the card can be reached with Tab
  const first = [$('#payBuy'), $('#payApp'), $('#paySkip')].find((b) => b && !b.classList.contains('hidden')); first?.focus({ preventScroll: true }); // keyboard focus moves into the card, so Tab and Enter stay on it
}
function closePay() { FULL.ctx = null; hide($('#pay')); for (const n of document.querySelectorAll('[data-pay-inert]')) { n.inert = false; delete n.dataset.payInert; } const b = FULL.back; FULL.back = null; if (b && document.contains(b) && b.focus) b.focus({ preventScroll: true }); }
function skipPay() { const c = FULL.ctx; if (!c) return; closePay(); c.onSkip?.(); }
function fillPay() {
  const c = FULL.ctx, box = $('#pay'); if (!c || !box) return;
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), mainland = /^zh(-hans)?(-cn)?$/i.test(navigator.language || '');
  const app = !!storeBridge(), toApp = !inApp() && ios && !mainland, n = NZ - FREE_N;
  $('#payTitle').textContent = t('payTitle')(n);
  $('#payText').textContent = t('payText');
  const art = $('#payArt'); art.innerHTML = '';
  for (let i = FREE_N; i < NZ; i++) { const f = document.createElement('figure'); f.className = 'pay-fr' + (i === c.next ? ' on' : ''); const im = document.createElement('img'); im.src = paintSrc(i); im.alt = ''; f.appendChild(im); const cap = document.createElement('figcaption'); cap.textContent = PAINTINGS[i].title[lang]; f.appendChild(cap); art.appendChild(f); }
  const buy = $('#payBuy'), get = $('#payApp'), note = $('#payNote'), rs = $('#payRestore');
  buy.classList.toggle('hidden', !app); rs.classList.toggle('hidden', !app); get.classList.toggle('hidden', !toApp); note.classList.toggle('hidden', app || toApp);
  buy.disabled = rs.disabled = !!FULL.busy; buy.textContent = FULL.busy === 'buy' ? t('payBusy') : FULL.price ? t('payBuy') + ' · ' + FULL.price : t('payBuy');
  const msg = $('#payMsg'); if (msg) { msg.textContent = FULL.msg || ''; msg.classList.toggle('hidden', !FULL.msg); }
  get.textContent = t('payGetApp'); note.textContent = t('payWebSoon');
  $('#paySkip').textContent = c.from === 'portal' ? t('paySkipRide') : t('payLater');
}
$('#payBuy')?.addEventListener('click', () => storeAsk('buy'));
$('#payRestore')?.addEventListener('click', () => storeAsk('restore'));
$('#paySkip')?.addEventListener('click', skipPay);
function refreshMenu() { $('#mBest').textContent = store.get('best', 0); $('#mUnlocked').textContent = store.get('unlocked', []).length; showChallenge(); buildLevels(); showDaily(); showCollection(); }
// ---- today's errand: one painting and a number of cottages to light there, the same for everyone on the same day. Progress adds up over the day's rides;
// finishing it pays 300 once and keeps a run of days going. Nothing is sent anywhere: it lives in this browser.
const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
function daily() { const k = dayKey(); let d = store.get('daily', null); if (!d || d.k !== k) { const h = Math.imul(k, 2654435761) >>> 0; d = { k, i: h % NZ, n: 3 + (h >>> 9) % 3, got: 0, done: false }; store.set('daily', d); } return d; }
const dailyAt = (d) => { const i = paid(d.i) ? d.i % FREE_N : d.i; return canStartPainting(i) ? i : 0; }; // a painting he cannot enter yet gives way to a free one he can
function dailyFresh() { const d = daily(); try { const raw = JSON.parse(localStorage.getItem('swc3_daily')); if (raw && raw.k === d.k) { d.got = Math.max(d.got, raw.got | 0); d.done = d.done || !!raw.done; } } catch (e) {} return d; } // another tab may have got further today: its progress is read before anything is added or paid
const rawGet = (k, d) => { try { const v = localStorage.getItem('swc3_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }; // what is saved now, whichever tab saved it
let dailyMine = -1; // the ride that is carrying an unbanked 300
function dailyDays() { const s = rawGet('dailyRun', store.get('dailyRun', { n: 0, k: 0 })), y = new Date(); y.setDate(y.getDate() - 1); return s.k === dayKey() || s.k === dayKey(y) ? s.n : 0; }
function dailyHouse() { // a cottage has just been lit
  const d = dailyFresh(); if (d.done || !W || W.i !== dailyAt(d)) { store.set('daily', d); return; } d.got++;
  if (d.got >= d.n) { wantFinale('daily', true); d.done = true; const n = dailyDays() + 1; store.set('dailyRun', { n, k: d.k }); store.set('dailyOwe', 1); dailyMine = rideId; score += 300; bannerLater(t('dailyK'), t('dailyDone')(n)); AU.play('wish'); }
  store.set('daily', d); }
// the 300 is only safe once the ride's score is counted at its end. Until then it is owed (kept apart from the day's errand, so midnight does not lose it):
// a ride lost before its end (a reload, a closed App) leaves it owed and the next ride starts with it; only the ride carrying it can bank it.
function dailyOwed() { if (rawGet('dailyOwe', 0)) { score += 300; dailyMine = rideId; bannerLater(t('dailyK'), t('dailyBack')); } }
function dailyBank() { if (dailyMine === rideId && rawGet('dailyOwe', 0)) store.set('dailyOwe', 0); dailyMine = -1; }
function dailyHello(i) { const d = daily(); if (!d.done && i === dailyAt(d)) bannerLater(t('dailyK'), t('dailyGoal')(d.n - d.got)); }
function showDaily() { const b = $('#daily'); if (!b) return; const d = dailyFresh(), days = dailyDays();
  b.dataset.day = String(d.k);
  const art = PAINTINGS[dailyAt(d)].id;
  b.dataset.art = art;
  b.style.setProperty('--painting', 'url("assets/paintings/' + art + '.jpg")');
  b.style.setProperty('--progress', Math.min(100, d.got / d.n * 100) + '%');
   $('#dailyK').textContent = t('dailyK'); $('#dailyT').textContent = d.done ? t('dailyDoneLine') : t('dailyAsk')(PAINTINGS[dailyAt(d)].title[lang], d.n, d.got); const dd = $('#dailyDays'); dd.textContent = days > 1 ? t('dailyDays')(days) : ''; dd.classList.toggle('hidden', days < 2); b.classList.toggle('done', d.done); b.disabled = d.done; show(b); }
$('#daily')?.addEventListener('click', () => { const d = daily(); if (state === 'menu' && !d.done) startGame(dailyAt(d)); });
function showCollection() { const e = $('#mCol'); if (!e) return; const lg = loreGot(); let n = 0, tt = 0; for (const p of PAINTINGS) { tt += (p.lore || []).length; n += Math.min((lg[p.id] || []).length, (p.lore || []).length); } const st = Object.values(SECRETS).reduce((a, l) => a + l.length, 0), sg = secretsGot().length; e.textContent = ` · ${t('colLore')} ${n}/${tt} · ${t('colSecret')} ${Math.min(sg, st)}/${st}`; }

// ---- the leaderboard. Two kinds of race, both against the clock: lighting every cottage of a painting (a board per painting, this week and all time),
// and today's errand (everyone the same painting and number). Nothing is sent until the player joins; after that each finished race is sent with
// where each cottage was lit, so the server can tell a real ride from a made-up one. Only the first lap counts (later laps lay the cottages out anew).
const LB_A = { zh: ['金色的', '蓝色的', '安静的', '旋转的', '闪光的', '温柔的', '勇敢的', '远行的', '微笑的', '夜行的', '晨光里的', '麦田里的', '星夜里的', '河边的', '花开的', '风中的', '歌唱的', '迷路的', '慢悠悠的', '快乐的', '好奇的', '发光的', '早起的', '做梦的'],
  en: ['Golden', 'Blue', 'Quiet', 'Swirling', 'Shining', 'Gentle', 'Brave', 'Wandering', 'Smiling', 'Night', 'Dawn', 'Wheatfield', 'Starlit', 'Riverside', 'Blooming', 'Windblown', 'Singing', 'Lost', 'Unhurried', 'Happy', 'Curious', 'Glowing', 'Early', 'Dreaming'] };
const LB_B = { zh: ['向日葵', '星星', '乌鸦', '杏花', '柏树', '月亮', '信使', '画家', '邮差', '小船', '灯笼', '麦穗', '鸢尾', '咖啡', '风车', '云雀', '萤火虫', '画框', '画笔', '自行车', '小屋', '夜莺', '橄榄树', '旅人'],
  en: ['Sunflower', 'Star', 'Crow', 'Almond', 'Cypress', 'Moon', 'Courier', 'Painter', 'Postman', 'Boat', 'Lantern', 'Wheat', 'Iris', 'Café', 'Windmill', 'Lark', 'Firefly', 'Frame', 'Brush', 'Bicycle', 'Cottage', 'Nightingale', 'Olive', 'Traveller'] };
const LB_BASE = window.swirlstarApiBase || (/^(star\.wonderelian\.com|localhost|127\.0\.0\.1)$/.test(location.hostname) ? '/api/lb/' : null);
function rankTimeout() {
  if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(8000);
}
const LB = { token: rawGet('lbToken', null), name: store.get('lbName', null), tag: store.get('lbTag', null), visit: null, runs: [], last: null, view: null };
const lbName = (nm = LB.name, tag = LB.tag) => nm ? (lang === 'zh' ? LB_A.zh[nm[0]] + LB_B.zh[nm[1]] : `${LB_A.en[nm[0]]} ${LB_B.en[nm[1]]}`) + (tag ? ` #${tag}` : '') : '';
const lbTime = (ms) => {
  const ticks = Math.round(ms / 100);
  return Math.floor(ticks / 600) + ':' + ((ticks % 600) / 10).toFixed(1).padStart(4, '0');
};
const lbRandName = () => [(Math.random() * 24) | 0, (Math.random() * 24) | 0];
function lbVisit() { LB.visit = { rid: rideId, i: W.i, ok: worldIdx >= 0 && worldIdx < NZ, ev: [] }; } // called as each painting is entered
function lbLit(x, z) { // a cottage has just been lit at (x, z)
  const v = LB.visit; if (!LB_BASE || !v || v.rid !== rideId || v.i !== W.i || state !== 'play') return;
  if (W.houses.filter((h) => h.lit).length - 1 !== v.ev.length) v.ok = false; // cottages lit on an earlier visit came back with the painting: this visit is not a race
  v.ev.push([Math.round(worldT * 1000), Math.round(x * 10) / 10, Math.round(z * 10) / 10]); if (!v.ok) return;
  const d = daily(), p = W.p;
  if (W.i === d.i && dailyAt(d) === d.i && v.ev.length === d.n) lbDone({ board: 'daily', painting: p.id, day: d.k, n: d.n, events: v.ev.slice() });
  if (v.ev.length === W.houses.length) lbDone({ board: 'paint', painting: p.id, day: dayKey(), n: v.ev.length, events: v.ev.slice() });
}
const lbLabel = (r) => { const p = PAINTINGS.find((q) => q.id === r.painting); return r.board === 'daily' ? t('rankDailyOf')(p.title[lang], r.n) : t('rankWhole')(p.title[lang]); };
function lbDone(r) {
  r.ms = r.events[r.events.length - 1][0]; r.rid = rideId; LB.runs.push(r);
  if (LB.token) lbSend(r).then((res) => { if (state === 'finale' || (state === 'over' && r.rid === rideId - 1)) lbOverCard(); if (res && state === 'play' && rideId === r.rid && !FIN.want) bannerLater(t('rank'), `${lbLabel(r)} · ${t('rankTime')(lbTime(r.ms))} · ${lbRankLine(r, res)}`); });
  FIN.ran = r; const told = wantFinale(r.board === 'paint' ? 'paint' : 'daily'); if (!told && !LB.token) bannerLater(t('rankRuns'), `${lbLabel(r)} · ${t('rankTime')(lbTime(r.ms))}`); // the closing card shows the time and the way onto the board
}
const lbFresh = (k) => { const d = new Date(Math.floor(k / 10000), Math.floor(k / 100) % 100 - 1, k % 100), n = new Date(); n.setHours(0, 0, 0, 0); return Math.abs(Math.round((d - n) / 864e5)) <= 1; }; // the server takes a result only within a day of its date
function lbKeep(r, on) { // results waiting for the server survive a reload or a lost connection; sent again at the next start (only while the player is in, within the server's accepted day range)
  const k = (x) => `${x.board}|${x.painting}|${x.day}|${x.ms}`, q = rawGet('lbPending', []).filter((x) => k(x) !== k(r) && lbFresh(x.day));
  if (on && lbFresh(r.day)) q.push({ board: r.board, painting: r.painting, day: r.day, n: r.n, ms: r.ms, events: r.events }); store.set('lbPending', q.slice(-10)); }
async function lbRetry() { if (!LB_BASE || !rawGet('lbToken', null)) return; for (const r of rawGet('lbPending', []).filter((x) => lbFresh(x.day))) { if (!LB.runs.some((x) => x.board === r.board && x.painting === r.painting && x.day === r.day && x.ms === r.ms)) await lbSend({ ...r, rid: -1 }); } }
const lbRankLine = (r, res) => r.board === 'paint' && res.week ? (res.week.rank ? t('rankWeekGot')(res.week.rank, res.week.total) : '') : res.rank ? t('rankGot')(res.rank, res.total) : '';
async function lbSend(r) {
  LB.token = rawGet('lbToken', null); // another tab may have stopped sending
  if (!LB_BASE || !LB.token) return null;
  const sendingAs = LB.token;
  if (r.invalid || r.sending) return null; // already on its way: whichever button was tapped, one result is sent once
  r.sending = r.tried = true; lbKeep(r, true);
  try { const q = await fetch(LB_BASE + 'run', { signal: rankTimeout(), method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: 1, token: LB.token, name: LB.name, board: r.board, painting: r.painting, day: r.day, n: r.n, ms: r.ms, events: r.events }) });
    const j = await q.json().catch(() => null);
    if (sendingAs !== rawGet('lbToken', null)) return null;
    if (!q.ok || !j || !j.ok) {
      r.fail = true;
      // A rejected route cannot become valid by retrying. Keep timeouts, 429 and 5xx.
      if (q.status === 400 || q.status === 422) {
        r.invalid = true;
        lbKeep(r, false);
      }
      return null;
    }
    r.res = j; r.fail = false; LB.last = r; lbKeep(r, false); if (j.tag && j.tag !== LB.tag) { LB.tag = j.tag; store.set('lbTag', j.tag); } return j;
  } catch (e) { r.fail = true; return null; } finally { r.sending = false; } }
function lbJoin(rename) { // the name card: a name made of two words from the paintings, chosen from lists, so no one can be named anything unkind
  let nm = LB.name ? LB.name.slice() : lbRandName(); const box = $('#join');
  const draw = () => { $('#joinName').textContent = lbName(nm, LB.tag); $('#joinA').value = nm[0]; $('#joinB').value = nm[1]; };
  const fill = (sel, list, k) => { sel.innerHTML = ''; list[lang].forEach((w, i) => { const o = document.createElement('option'); o.value = i; o.textContent = w; sel.appendChild(o); }); sel.onchange = () => { nm[k] = +sel.value; draw(); }; };
  fill($('#joinA'), LB_A, 0); fill($('#joinB'), LB_B, 1); draw();
  $('#joinShuffle').onclick = () => { nm = lbRandName(); draw(); };
  $('#joinLater').onclick = () => hide(box);
  $('#joinGo').onclick = async () => {
    if (!LB.token) {
      try {
        const b = crypto.getRandomValues(new Uint8Array(16));
        const token = Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
        store.set('lbToken', token);
        if (rawGet('lbToken', null) !== token) throw new Error('storage unavailable');
        LB.token = token;
      } catch {
        $('#joinName').textContent = t('rankFail');
        return;
      }
    }
    LB.name = nm; store.set('lbName', nm); hide(box); lbOverCard(); // joined: the offer goes at once, so a second tap while the result is on its way cannot send it twice
    const board = $('#rank'), wasOpen = !board.classList.contains('hidden'); if (wasOpen) openRank(); const seq = LB.sequence;
    const send = lbShown().filter((r) => !r.res && !r.invalid && (!rename || r.tried)); for (const r of send) await lbSend(r); // only the results the card on screen lists: ones skipped earlier stay unsent, and a new name only sends again what was already on its way
    if (rename && !send.length && LB.last) await lbSend(LB.last); // a new name shows once something is sent under it
    lbOverCard();
    if (LB.token && LB.sequence === seq && (wasOpen ? !board.classList.contains('hidden') : state === 'over' || state === 'finale')) openRank(LB.runs[LB.runs.length - 1]); // unless the player has closed or turned the board meanwhile
  };
  show(box); }
function lbShown() { return LB.runs.filter((r) => state === 'finale' ? r.rid === rideId && r.painting === W.p.id : r.rid === rideId - 1 || r.rid === rideId); } // the results the closing card (this painting) or the result card (this ride) puts on screen: exactly these are sent on joining
function lbOverCard() { // the result card: this ride's races first, with the way onto the board, then their places once sent
  const fin = state === 'finale'; if (!fin && state !== 'over') return; const box = $(fin ? '#finRank' : '#oRank'), again = $(fin ? '#finGo' : '#btnAgain'); if (!box) return; // the closing card and the result card share it
  const runs = lbShown();
  again.classList.add('primary'); if (!LB_BASE || !runs.length) { hide(box); return; }
  const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
  const canJoin = !LB.token && runs.some((r) => !r.res && !r.invalid);
  box.innerHTML = ''; box.classList.toggle('open', canJoin); box.appendChild(make('div', 'or-k', t('rankRuns')));
  for (const r of runs) { const row = make('div', 'or-row', ''); row.append(make('span', '', lbLabel(r)), make('b', '', lbTime(r.ms)), make('em', '', r.res ? lbRankLine(r, r.res) : r.invalid ? t('rankInvalid') : r.fail && LB.token ? t('rankFail') : '')); box.appendChild(row); }
  const go = make('button', canJoin ? 'btn primary' : 'btn', t(canJoin ? 'rankJoinBig' : 'rankSee')); go.type = 'button'; go.onclick = () => { if (canJoin && !LB.token) lbJoin(false); else openRank(runs[runs.length - 1]); };
  box.appendChild(go); again.classList.toggle('primary', !canJoin); show(box); } // one gold button at a time: joining while it is on offer, riding again otherwise
async function openRank(focus) { // the board: today's errand, or one painting this week / all time
  if (!LB_BASE) return; LB.token = rawGet('lbToken', null); const box = $('#rank'); const d = daily();
  LB.view = focus ? { board: focus.board, painting: focus.painting, period: 'week' } : LB.view || { board: 'daily', painting: PAINTINGS[d.i].id, period: 'week' };
  if (LB.view.board === 'daily') LB.view.painting = PAINTINGS[d.i].id;
  box.dataset.art = LB.view.painting;
  box.style.setProperty('--painting', 'url("assets/paintings/' + LB.view.painting + '.jpg")');
  const v = LB.view, tabs = $('#rankTabs'); tabs.innerHTML = '';
  const tab = (label, on, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'rk-tab' + (on ? ' on' : ''); b.textContent = label; b.setAttribute('aria-pressed', String(on)); b.onclick = fn; tabs.appendChild(b); };
  tab(t('rankDaily'), v.board === 'daily', () => { LB.view = { board: 'daily', painting: PAINTINGS[d.i].id, period: 'week' }; openRank(); });
  PAINTINGS.forEach((p) => tab(p.title[lang], v.board === 'paint' && v.painting === p.id, () => { LB.view = { board: 'paint', painting: p.id, period: v.period }; openRank(); }));
  const per = $('#rankPeriod'); per.innerHTML = ''; if (v.board === 'paint') for (const k of ['week', 'all']) { const b = document.createElement('button'); b.type = 'button'; b.className = 'rk-per' + (v.period === k ? ' on' : ''); b.textContent = t(k === 'week' ? 'rankWeek' : 'rankAll'); b.onclick = () => { LB.view = { ...v, period: k }; openRank(); }; per.appendChild(b); }
  const pd = PAINTINGS.find((q) => q.id === v.painting); $('#rankHint').textContent = v.board === 'daily' ? t('rankDailyHint')(pd.title[lang], d.n) : t('rankHint');
  const list = $('#rankList'); list.innerHTML = ''; list.scrollTop = 0; const msg = (m) => { const e = document.createElement('p'); e.className = 'muted rk-msg'; e.textContent = m; list.appendChild(e); };
  const foot = $('#rankFoot'); foot.innerHTML = '';
  if (LB.token) { const me = document.createElement('span'); me.className = 'rk-mine'; me.textContent = lbName(); const rn = document.createElement('button'); rn.type = 'button'; rn.className = 'btn ghost'; rn.textContent = t('rankRename'); rn.onclick = () => lbJoin(true); const lv = document.createElement('button'); lv.type = 'button'; lv.className = 'btn ghost'; lv.textContent = t('rankLeave'); lv.onclick = () => { LB.runs.forEach((r) => { r.tried = r.fail = false; }); LB.token = LB.last = LB.tag = LB.name = null; store.set('lbTag', null); store.set('lbName', null); store.set('lbToken', null); store.set('lbPending', []); lbOverCard(); toast(t('rankLeft'), 2600); openRank(); }; foot.append(me, rn, lv); }
  else if (LB.runs.some((r) => !r.res && !r.invalid && (r.rid === rideId - 1 || r.rid === rideId))) { const j = document.createElement('button'); j.type = 'button'; j.className = 'btn primary'; j.textContent = t('rankJoinGo'); j.onclick = () => lbJoin(false); foot.append(j); }
  else { const p = document.createElement('p'); p.className = 'muted'; p.textContent = t('rankNoRuns'); foot.append(p); }
  show(box); msg(t('rankLoading')); const want = LB.sequence = (LB.sequence || 0) + 1;
  try { const q = new URLSearchParams({ board: v.board, painting: v.painting, period: v.period, day: v.board === 'daily' ? d.k : dayKey(), limit: 50 });
    const res = await fetch(LB_BASE + 'top?' + q, { signal: rankTimeout(), headers: LB.token ? { 'X-LB-Token': LB.token } : {} }); const j = await res.json(); if (LB.sequence !== want) return; list.innerHTML = '';
    if (!res.ok || !j.ok) throw new Error('board'); if (!j.rows.length) { msg(t('rankEmpty')); return; }
    const row = (r, mine) => { const e = document.createElement('div'); e.className = 'rk-row' + (mine ? ' me' : ''); const a = document.createElement('span'); a.className = 'rk-n'; a.textContent = r.rank; const b = document.createElement('span'); b.className = 'rk-name'; b.textContent = lbName(r.name, r.tag) + (mine ? ` · ${t('rankMe')}` : ''); const c = document.createElement('b'); c.textContent = lbTime(r.ms); e.append(a, b, c); list.appendChild(e); };
    for (const r of j.rows) row(r, j.me && r.player_id === j.me.player_id); if (j.me && !j.rows.some((r) => r.player_id === j.me.player_id)) { const g = document.createElement('div'); g.className = 'rk-gap'; g.textContent = '⋯'; list.appendChild(g); row(j.me, true); }
  } catch (e) { if (LB.sequence === want) { list.innerHTML = ''; msg(t('rankOff'));
    const retry = document.createElement('button');
    retry.className = 'btn rk-retry';
    retry.textContent = t('rankRetry');
    retry.onclick = () => openRank();
    list.appendChild(retry); } } }
$('#btnRank')?.addEventListener('click', () => openRank());
setTimeout(lbRetry, 4000);
// Refresh a menu left open overnight. Do not join a new race or interrupt a ride.
function refreshDay() {
  if (document.hidden || state !== 'menu' || $('#daily')?.dataset.day === String(dayKey())) return;
  showDaily();
  if (LB.view?.board === 'daily' && !$('#rank').classList.contains('hidden')) openRank();
}
document.addEventListener('visibilitychange', refreshDay);
setInterval(refreshDay, 30000);
if (!LB_BASE) hide($('#btnRank'));
function buildLevels() {
  const box = $('#levels'); if (!box) return; box.innerHTML = ''; const un = store.get('unlocked', []);
  PAINTINGS.forEach((p, i) => {
    const open = canStartPainting(i, un), b = document.createElement('button'); b.className = 'lv' + (open ? '' : ' locked'); b.type = 'button';
    const th = document.createElement('div'); th.className = 'lv-art'; const im = document.createElement('img'); im.src = paintSrc(i); im.alt = ''; im.loading = 'lazy'; th.appendChild(im); b.appendChild(th);
    const no = document.createElement('div'); no.className = 'lv-no'; no.textContent = String(i + 1).padStart(2, '0'); b.appendChild(no);
    const nm = document.createElement('div'); nm.className = 'lv-name'; nm.textContent = p.title[lang]; b.appendChild(nm);
    const meta = document.createElement('div'); meta.className = 'lv-meta'; const [n, tt] = loreCount(p.id);
    meta.textContent = open ? (tt ? `${p.year} · ${t('lvLore')} ${n}/${tt}` : p.year) : t('lvLocked'); b.appendChild(meta);
    if (!open) { const lk = document.createElement('div'); lk.className = 'lv-lock'; lk.innerHTML = LOCK_SVG; b.appendChild(lk); }
    b.setAttribute('aria-label', `${i + 1}. ${p.title[lang]}${open ? '' : ' · ' + t('lvLocked')}`);
    if (paid(i)) { b.classList.add('paid'); meta.textContent = ''; const tag = document.createElement('div'); tag.className = 'lv-full'; tag.textContent = t('lvFull'); b.appendChild(tag); }
    const go = () => { if (paid(i)) openPay({ from: 'menu', next: i, onUnlock: () => startGame(i) }); else if (open) startGame(i); else toast(t('lvHow'), 2200); }; b.addEventListener('pick', go); b.addEventListener('click', go);
    box.appendChild(b);
  });
  // the next painting, not made yet: a last card that opens where to tell the maker what to build (like noon)
  const b = document.createElement('button'); b.className = 'lv soon'; b.type = 'button';
  b.innerHTML = '<div class="lv-art"><span class="soon-sun"><i></i></span></div><div class="lv-no">07</div>';
  const nm = document.createElement('div'); nm.className = 'lv-name'; nm.textContent = t('soonCh'); b.appendChild(nm);
  const meta = document.createElement('div'); meta.className = 'lv-meta'; meta.textContent = t('soonMeta'); b.appendChild(meta);
  b.setAttribute('aria-label', `${t('soonCh')} · ${t('fbK')}`);
  const go = () => openContact(); b.addEventListener('pick', go); b.addEventListener('click', go);
  box.appendChild(b);
}
// Where players can reach the maker: the same list noon shows; the Chinese-only apps hide in English.
const FEEDBACK = [
  { label: 'wonderelian.com', href: 'https://wonderelian.com/' },
  { label: '小红书', href: 'https://xhslink.cn/m/3OF5qu7Peui', zh: true },
  { label: '抖音', href: 'https://v.douyin.com/d9L1thkye0Y/', zh: true },
  { label: 'X', href: 'https://x.com/yongyuan1' },
  { label: 'TikTok', href: 'https://www.tiktok.com/@wonderelian' },
];
function fillFeedback() {
  // the line breaks between its sentences, never inside one
  document.querySelectorAll('.fb-ask').forEach((n) => { n.innerHTML = ''; for (const x of t('fbAsk').match(/[^?？]+[?？]?/g) || []) { const sp = document.createElement('span'); sp.textContent = x.trim(); n.append(sp, ' '); } });
  document.querySelectorAll('.fb-links').forEach((box) => {
    box.innerHTML = '';
    for (const f of FEEDBACK) { if (f.zh && lang !== 'zh') continue; const a = document.createElement('a'); a.href = f.href; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = f.label; box.appendChild(a); }
  });
}
function openContact() { fillFeedback(); show($('#contact')); $('#contact .card-back').focus(); }
const LOCK_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="1"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
// The painting strip scrolls and taps through our own pointer handling: some phone browsers apply the page's
// "no touch scrolling" (needed for the game) to the strip as well, so native swiping and taps there are unreliable.
(() => {
  const box = $('#levels'); if (!box) return;
  let id = null, x0 = 0, s0 = 0, moved = false, vx = 0, lx = 0, lt = 0, glide = 0;
  box.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; cancelAnimationFrame(glide); id = e.pointerId; x0 = lx = e.clientX; lt = performance.now(); s0 = box.scrollLeft; moved = false; vx = 0; });
  box.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return; const dx = e.clientX - x0;
    if (!moved && Math.abs(dx) > 6) { moved = true; try { box.setPointerCapture(id); } catch (er) {} }
    if (moved) { box.scrollLeft = s0 - dx; const now = performance.now(); vx = (e.clientX - lx) / Math.max(1, now - lt); lx = e.clientX; lt = now; }
  });
  const end = (e) => {
    if (e.pointerId !== id) return; id = null;
    if (!moved) { const card = document.elementFromPoint(e.clientX, e.clientY)?.closest('.lv'); if (card && box.contains(card)) card.dispatchEvent(new CustomEvent('pick')); return; }
    let v = -vx * 16; const step = () => { if (Math.abs(v) < .4) return; box.scrollLeft += v; v *= .92; glide = requestAnimationFrame(step); }; step();
  };
  box.addEventListener('pointerup', end); box.addEventListener('pointercancel', (e) => { if (e.pointerId === id) id = null; });
  box.addEventListener('click', (e) => { if (e.detail !== 0) { e.preventDefault(); e.stopPropagation(); } }, true); // real taps go through 'pick'; keyboard Enter still clicks
  box.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { box.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
})();
const fallbackSrc = {};
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
function paintSrc(i) { if (state === 'loading' && i) return BLANK; /* the cards are laid out again as the menu opens: until then no painting but the first competes for the line */ paintImgs[i].load(); // the real painting once loaded, otherwise the game's own painterly stand-in
  if (paintImgs[i].ok || !paintImgs[i].done) return paintImgs[i].img.src;
  if (!fallbackSrc[i]) { const c = mkCanvas(320, 240); c.getContext('2d').drawImage(proceduralSkyCanvas(PAINTINGS[i], 3 + i), 0, 0, 320, 240); fallbackSrc[i] = c.toDataURL('image/jpeg', .8); }
  return fallbackSrc[i];
}
function buildGallery() {
  const grid = $('#galleryGrid'); grid.innerHTML = ''; const un = store.get('unlocked', []);
  PAINTINGS.forEach((p, i) => {
    const locked = !webFreePlay() && !un.includes(p.id);
    const item = document.createElement('button'); item.className = 'g-item' + (locked ? ' locked' : '');
    const th = document.createElement('div'); th.className = 'g-thumb';
    const img = document.createElement('img'); img.src = paintSrc(i); img.alt = p.title[lang]; img.loading = 'lazy'; th.appendChild(img);
    if (locked) { const l = document.createElement('div'); l.className = 'g-lock'; l.innerHTML = LOCK_SVG; th.appendChild(l); }
    item.appendChild(th);
    const nm = document.createElement('div'); nm.className = 'g-name'; nm.textContent = p.title[lang]; item.appendChild(nm);
    const yr = document.createElement('div'); yr.className = 'g-year'; yr.textContent = locked ? `${p.year} · ${t('lvLocked')}` : p.year; item.appendChild(yr);
    if (!locked) item.addEventListener('click', () => openDetail(i));
    grid.appendChild(item);
  });
}
function openDetail(i, all = false) { // all: the atelier shows every story, found or not
  const p = PAINTINGS[i]; $('#detailImg').src = paintSrc(i); $('#detailTitle').textContent = p.title[lang]; $('#detailMeta').textContent = `Vincent van Gogh · ${p.year} · ${p.place[lang]} · ${p.museum[lang]}`; $('#detailFact').textContent = p.fact[lang];
  const box = $('#detailLore'); box.innerHTML = '';
  if (p.lore) { const got = all ? p.lore.map((lo) => lo.id) : (loreGot()[p.id] || []); const h = document.createElement('div'); h.className = 'lore-head'; h.textContent = all ? t('loreKicker') : t('loreCount')(got.length, p.lore.length); box.appendChild(h);
    for (const lo of p.lore) { const row = document.createElement('div'); row.className = 'lore-row' + (got.includes(lo.id) ? '' : ' locked'); const b2 = document.createElement('b'); b2.textContent = got.includes(lo.id) ? lo.title[lang] : t('loreLocked'); row.appendChild(b2); if (got.includes(lo.id)) { const sp = document.createElement('span'); sp.textContent = lo.text[lang]; row.appendChild(sp); } box.appendChild(row); } }
  show(el.detail);
}
document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', (e) => { const sc = e.target.closest('.screen'); hide(sc); if (sc === el.gallery && state === 'shop' && shopPhase === 'open') show($('#shop')); if (sc === el.how && state === 'paused') show(el.pause); }));

let introT = 0;
function playIntro(i) {
  const p = PAINTINGS[i], rec = paintImgs[i];
  const img = $('#introImg'), cv = $('#introCanvas');
  if (rec.ok) { img.src = rec.img.src; img.style.display = ''; cv.style.display = 'none'; }
  else { img.style.display = 'none'; cv.style.display = ''; const c = proceduralSkyCanvas(p, 3); cv.width = 400; cv.height = 300; cv.getContext('2d').drawImage(c, 0, 0, 400, 300); }
  $('#introTitle').textContent = p.title[lang];
  $('#introYear').textContent = `Vincent van Gogh · ${p.year} · ${p.place[lang]}`;
  $('#introGoal').textContent = t('goal')(W.houses.length) + (p.lore ? ' · ' + t('loreGoal')(p.lore.length) : '');
  el.intro.classList.remove('run'); void el.intro.offsetWidth; el.intro.classList.add('run'); if (toastKeep && performance.now() < toastUntil - 300) toastNext = [rideId, el.toast.textContent, 2400, performance.now()]; /* a message just given (such as a purchase going through) is given again once the title card has gone */ document.body.classList.add('intro-on'); clearTimeout(introT); introT = setTimeout(() => document.body.classList.remove('intro-on'), 2500); // the picture has the screen to itself; the riding controls come in as it leaves
  const un = store.get('unlocked', []); if (!un.includes(p.id)) { un.push(p.id); store.set('unlocked', un); newlyUnlocked.push(p.title[lang]); }
  const rid = rideId, seen = store.get('tipSeen', []); // the painting's own tip waits until he knows the basics: never on a first ride, once per painting, and only after the title card has gone
  if (store.get('rides', 0) > 1 && !seen.includes(p.id)) setTimeout(() => { if (state === 'play' && rid === rideId && W && W.i === i) { toast(p.tip[lang], 3600); seen.push(p.id); store.set('tipSeen', seen); } }, 9000);
}

// ------------------------------------------------------------------ flow
// ------------------------------------------------------------------ challenges between friends (all in the link: no accounts, nothing personal)
// A shared link carries ?c=score.secrets.lore and a gift of starlight. Whoever opens it sees the friend's result,
// rides to beat it, and can send a challenge back.
const CHAL = (() => { try { const q = new URLSearchParams(location.search).get('c'); if (!q) return null; const parts = q.split('.'); if (parts.length !== 3 || !parts.every((v) => /^\d{1,6}$/.test(v))) return null; const [sc, se, lo] = parts.map((v) => parseInt(v, 10)); return { s: sc, se: Math.min(se, Object.values(SECRETS).flat().length), lo: Math.min(lo, 99), key: q, beaten: false }; } catch (e) { return null; } })();
function challengeLink(s) { const se = secretsGot().length, lo = Object.values(loreGot()).reduce((a, l) => a + l.length, 0); return `${location.origin}${location.pathname}?c=${Math.floor(s)}.${se}.${lo}`; }
function showChallenge() {
  const box = $('#chal'); if (!CHAL) { hide(box); return; }
  $('#chalText').textContent = t('chalText')(CHAL.s, CHAL.se); $('#btnStart').textContent = t('chalGo'); show(box);
}
// ------------------------------------------------------------------ coach: one short hint at the moment it is useful, each once a ride
const coach = {
  seen: new Set(), t: 0, still: 0, lastCarry: 0, flyAt: 0, el: null,
  reset(from) { this.seen.clear(); this.until = 0; this.t = 0; this.still = 0; this.lastCarry = 0; this.flyAt = 0; if (from > 0) this.seen.add('move'); },
  say(id, text, ms = 4200) { if (this.seen.has(id)) return false; if ((performance.now() < Math.max(this.until || 0, toastUntil, bannerUntil)) && id !== 'stuck') return false; /* one line at a time: the next waits and is asked again */ this.until = performance.now() + ms; this.now = id; this.seen.add(id); const e = $('#coach'); $('#coachT').textContent = text; if (id === 'move') $('#joyHint').style.opacity = 0; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); clearTimeout(this.timer); this.timer = setTimeout(() => e.classList.remove('on'), ms); return true; },
  giveWay() { if (performance.now() < (this.until || 0) && this.now !== 'stuck') { this.seen.delete(this.now); this.hide(); } },
  hide() { clearTimeout(this.timer); this.until = 0; $('#coach').classList.remove('on'); },
  update(dt) {
    if (state !== 'play' || transitioning) return;
    this.t += dt; const key = !isMobile;
    if (Math.abs(P.speed) > 2) { this.still = 0; $('#joyHint').style.opacity = 0; if (this.seen.has('move') && !this.seen.has('moved')) { this.seen.add('moved'); this.hide(); } } else this.still += dt;
    if (this.t > 3.2 && this.still > 2.6) this.say('move', t(key ? 'coachMoveKey' : 'coachMove'), 6000);
    if (P.carry >= HOUSE_STARS && !this.seen.has('star') && W.houses.some((h) => !h.lit)) this.say('star', t('coachStar'), 5200);
    this.lastCarry = P.carry;
    if (P.unstick > 0) this.say('stuck', t(key ? 'coachStuckKey' : 'coachStuck'), 4200);
    if (this.seen.has('star') && P.energy > .45 && !P.flying) { this.flyAt += dt; if (this.flyAt > 40) this.say('fly', t(key ? 'coachFlyKey' : 'coachFly'), 5200); }
    if (P.flying) this.seen.add('fly');
    if (this.t > 16 || this.seen.has('star')) for (const k of W.lore) if (!k.got && !k.air && k.lo.at !== 'sky' && (k.x - P.x) ** 2 + (k.z - P.z) ** 2 < 26 * 26) { this.say('lore', t('coachLore'), 4200); break; }
    if (shopNear) this.seen.add('shop'); else if (this.t > 20) for (const sh of W.shops) if ((sh.stand.x - P.x) ** 2 + (sh.stand.z - P.z) ** 2 < 24 * 24) { this.say('shop', t('coachShop'), 3600); break; }
  }
};
let rideFrom = 0; // the painting this ride started from, so 再骑一次 starts there again
async function startGame(from = 0) {
  from = Number.isInteger(from) && PAINTINGS[from] && !paid(from) && canStartPainting(from) ? from : 0; rideFrom = from;
  AU.init();
  hide(el.menu); hide(el.over); hide(el.pause); hide(el.how); hide(el.gallery);
  if (W && W.won) W.won.ride = null;
  score = 0; gifts = 0; delivered = 0; housesLit = 0; worldsCrossed = 0; newlyUnlocked = []; night = 1; worldIdx = from; streak = 0; worldT = 0; rideId++; coach.reset(from); dailyOwed(); dailyHello(from); store.set('rides', store.get('rides', 0) + 1);
  P.carry = 0; P.energy = .6; P.cap = 12; resetWalk(); setTimeout(loadWalker, 5000);
  loadWorld(from); // a fresh world each ride: townsfolk, constellation and gifts all start over (collected cards and secrets are kept)
  swingT = -2.4;
  resetPaint(false); paintAt(P.x, P.z, 13);
  W.houses.forEach((h) => setHouseLit(h, false));
  resetWorldItems();
  state = 'play'; playUI.forEach(show); joyRest(); $('#joyHint').style.opacity = store.get('rides', 0) <= 2 ? 1 : 0; // someone who has ridden before knows the stick
  playIntro(W.i); AU.play('portal');
  if (CHAL) { CHAL.beaten = false; const gk = 'gift_' + CHAL.key; if (!store.get(gk, false)) { store.set(gk, true); P.carry = 6; const rid = rideId; setTimeout(() => { if (rid === rideId) bannerLater(t('giftK'), t('giftT')); }, 5200); } }
}
function resetWorldItems() {
  const pa = W.stars.geometry.attributes.position;
  W.starData.forEach((s, k) => { s.alive = !s.gone; pa.setXYZ(k, s.x, s.gone ? -999 : s.by, s.z); }); pa.needsUpdate = true;
  W.rings.forEach((r) => { r.done = false; r.mesh.visible = true; r.hal.visible = true; });
  W.portal.open = false; W.portal.g.visible = false; W.portal.g.scale.setScalar(.01);
}
function pauseGame() { if (state !== 'play') return; state = 'paused'; fillPause(); show(el.pause); }
function fillPause() { if (!W || !$('#pauseK')) return; $('#pauseK').textContent = `${t('night')(night)} · ${W.p.title[lang]}`; $('#pScore').textContent = Math.floor(score); $('#pLit').textContent = `${W.houses.filter((h) => h.lit).length}/${W.houses.length}`; const [n, tot] = loreCount(W.p.id); $('#pLore').textContent = `${n}/${tot}`; const [sn, st] = secretsHere(W.p.id); if ($('#pSec')) $('#pSec').textContent = `${sn}/${st}`; } // the pause card says where he is and how the ride stands
function resumeGame() { if (state !== 'paused') return; state = 'play'; hide(el.pause); hide(el.how); clock.getDelta(); }
function finishRide() {
  endFinale(); state = 'over'; dailyBank(); rideId++; hide(el.pause); playUI.forEach(hide); el.toast.classList.remove('show'); coach.hide(); // a hint from the ride does not follow him to the result card
  const s = Math.floor(score), best = store.get('best', 0), nb = s > best; if (nb) store.set('best', s);
  $('#oScore').textContent = s; $('#oWorlds').textContent = worldsCrossed; $('#oDelivered').textContent = paintPct() + '%'; $('#oHouses').textContent = housesLit; $('#oBest').textContent = Math.max(s, best);
  $('#oNewBest').classList.toggle('hidden', !nb);
  $('#oUnlocks').innerHTML = newlyUnlocked.map((n) => `<span class="u">${t('unlockedNew')}${n}</span>`).join('');
  { const r = $('#oChal'); if (CHAL) { r.textContent = s > CHAL.s ? t('chalWin')(s - CHAL.s) : s === CHAL.s ? t('chalTie') : t('chalLose')(CHAL.s - s); show(r); } else hide(r); }
  $('#btnShare').textContent = t('chalSend');
  makeCard(s); show(el.over); buildGallery(); lbOverCard(); $('#over .card').scrollTop = 0;
}
function toMenu() { state = 'menu'; if (P.walk) { P.walk = false; if (walker) walker.g.visible = false; riderOnBike(true); } resetPaint(true); hide(el.over); hide(el.pause); playUI.forEach(hide); refreshMenu(); show(el.menu); fitMenu(); }
$('#btnStart').addEventListener('click', () => startGame(0));
$('#btnAgain').addEventListener('click', () => startGame(rideFrom));
$('#btnGallery').addEventListener('click', () => { buildGallery(); show(el.gallery); });
// the privacy policy is a separate page: offer it only from the menu, never mid-ride, where leaving would lose the ride
$('#btnHow').addEventListener('click', () => { el.how.classList.remove('in-ride'); show(el.how); });
$('#btnPauseHow').addEventListener('click', () => { hide(el.pause); el.how.classList.add('in-ride'); show(el.how); });
$('#btnLang').addEventListener('click', toggleLang); $('#btnPauseLang').addEventListener('click', toggleLang);
$('#btnSound').addEventListener('click', toggleSound); $('#btnPauseSound').addEventListener('click', toggleSound);
$('#btnPause').addEventListener('click', pauseGame);
$('#btnResume').addEventListener('click', resumeGame);
$('#btnFinish').addEventListener('click', finishRide);
$('#btnOverMenu').addEventListener('click', toMenu);
$('#finGo')?.addEventListener('click', () => leaveFinale(FIN.kind === 'paint')); $('#finStay')?.addEventListener('click', () => leaveFinale(false)); $('#finEnd')?.addEventListener('click', finishRide); window.addEventListener('pointerdown', skipFinale); // (on the window: the Mini Game sends its touches to the page, not to the canvas)
$('#btnShare').addEventListener('click', () => shareChallenge(Math.floor(score)));
$('#btnPauseShare').addEventListener('click', () => shareChallenge(Math.floor(score)));
async function shareChallenge(s) {
  const text = t('chalShare')(s, secretsGot().length), url = challengeLink(s);
  try { if (navigator.share) { const data = { title: '星涡信使 Swirlstar Courier', text, url }; if (cardFile && state === 'over' && navigator.canShare && navigator.canShare({ files: [cardFile] })) data.files = [cardFile]; await navigator.share(data); return; } } catch (e) { if (e && e.name === 'AbortError') return; } // cancelled: leave it; failed: copy instead
  try { await navigator.clipboard.writeText(text + ' ' + url); toast(t('copied'), 1800); } catch (e) { window.prompt(t('copyLink'), url); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); if (AU.ac) AU.ac.suspend(); } else if (AU.ac && AU.on) AU.ac.resume(); });

// the keepsake: a framed look back over the valley as you left it
let cardFile = null;
function makeCard(s) {
  const id = rideId, img = $('#oCard'), save = $('#oSave');
  cardFile = null;
  hide(img); hide(save);
  img.removeAttribute('src'); save.removeAttribute('href');
  // A return to the menu in this frame cancels the extra render and JPEG.
  requestAnimationFrame(() => {
    if (id === rideId && state === 'over') drawCard(s, img, save);
  });
}
function drawCard(s, img, save) {
  const keepP = camera.position.clone(), keepQ = camera.quaternion.clone();
  let cv;
  try {
    const d = Math.hypot(P.x, P.z), ux = d > 20 ? P.x / d : Math.sin(P.yaw + Math.PI), uz = d > 20 ? P.z / d : Math.cos(P.yaw + Math.PI), cr = Math.min(d + 62, 300);
    camera.position.set(ux * cr, 0, uz * cr); camera.position.y = Math.max(height(camera.position.x, camera.position.z), P.y) + 34; camera.lookAt(0, 20, 0);
    renderFrame();
    const src = renderer.domElement, Wc = 900, Hc = 1120;
    cv = mkCanvas(Wc, Hc);
    const c = cv.getContext('2d');
    const bg = c.createLinearGradient(0, 0, 0, Hc); bg.addColorStop(0, '#0a0e22'); bg.addColorStop(1, '#050816'); c.fillStyle = bg; c.fillRect(0, 0, Wc, Hc);
    const ix = 70, iy = 80, iw = 760, ih = 570, ar = iw / ih, sa = src.width / src.height;
    const sw = sa > ar ? src.height * ar : src.width, sh = sa > ar ? src.height : src.width / ar;
    c.drawImage(src, (src.width - sw) / 2, (src.height - sh) * .42, sw, sh, ix, iy, iw, ih);
    c.strokeStyle = 'rgba(240,212,138,.75)'; c.lineWidth = 1.5; c.strokeRect(ix - 14.5, iy - 14.5, iw + 29, ih + 29); // one gold hairline, like the game's panels
    const p = PAINTINGS[W.i]; c.textAlign = 'center';
    const spaced = (txt, x, y, sp) => { if ('letterSpacing' in c) { c.letterSpacing = sp + 'px'; c.fillText(txt, x + sp / 2, y); c.letterSpacing = '0px'; } else c.fillText(txt, x, y); };
    c.fillStyle = '#ffffff'; c.font = `${lang === 'zh' ? 300 : 500} 56px ${lang === 'zh' ? '"Noto Sans SC", "PingFang SC"' : '"Playfair Display", Georgia'}, sans-serif`; spaced(p.title[lang], Wc / 2, 778, lang === 'zh' ? 18 : 1);
    c.fillStyle = '#f0d48a'; c.font = 'italic 500 26px "Playfair Display", Georgia, serif'; c.fillText(`${t('cardBy')} · Vincent van Gogh, ${p.year}`, Wc / 2, 830);
    c.fillStyle = 'rgba(240,212,138,.7)'; c.fillRect(Wc / 2 - 24, 868, 48, 1.5);
    c.fillStyle = '#f4efe2'; c.font = '300 32px "Noto Sans SC", "PingFang SC", "Helvetica Neue", Arial, sans-serif'; spaced(t('cardLine')(paintPct(), W.houses.filter((h) => h.lit).length, s), Wc / 2, 930, 4);
    c.fillStyle = '#ffffff'; c.font = '300 28px "Noto Sans SC", "PingFang SC", sans-serif'; spaced('星涡信使', Wc / 2 - 120, 1020, 12);
    c.fillStyle = '#f0d48a'; c.font = 'italic 500 28px "Playfair Display", Georgia, serif'; c.fillText('Swirlstar Courier', Wc / 2 + 110, 1020);
    c.fillStyle = 'rgba(244,239,226,.5)'; c.font = '500 18px Manrope, "Helvetica Neue", Arial, sans-serif'; spaced(location.host + location.pathname.replace(/\/$/, ''), Wc / 2, 1064, 3);
    const url = cv.toDataURL('image/jpeg', .88); img.src = url; save.href = url; show(img); show(save);
    // Reuse the encoded picture instead of scheduling another JPEG per ride.
    if (navigator.canShare && url.startsWith('data:image/jpeg;base64,')) {
      const bytes = Uint8Array.from(atob(url.split(',')[1]), ch => ch.charCodeAt(0));
      cardFile = new File([bytes], 'swirlstar-courier.jpg', { type: 'image/jpeg' });
    }
  } catch (e) { hide(img); hide(save); }
  finally {
    camera.position.copy(keepP); camera.quaternion.copy(keepQ);
    if (cv) cv.width = cv.height = 1;
  }
}
// ------------------------------------------------------------------ shops: get off the bicycle and step inside
const SHOP_CONTACT_EMAIL = 'elian986888@gmail.com';
let shopNear = null, shopNow = null, shopPhase = '', shopT = 0, vincent = null, shopFrom = null, shopModel = false;
const SHOP_ROOM_RENT = 'assets/shops/room-rent.jpg'; // every unit to let shows the same empty room, waiting to be filled
function setShopContact(link, def) {
  if (!def || def.builtin) {
    link.removeAttribute('href');
    hide(link);
    return;
  }
  const subject = `${t('shopContactSubject')} · ${def.name[lang] || def.name.zh}`;
  link.textContent = `${t('shopContact')} · ${SHOP_CONTACT_EMAIL}`;
  link.href = `mailto:${SHOP_CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;
  show(link);
}
function setShopPrompt(def) {
  const prompt = $('#shopPrompt');
  if (def) {
    prompt.textContent = `${t('shopEnter')} · ${def.name[lang] || def.name.zh}`;
    const hook = def.hook && (def.hook[lang] || def.hook.zh); // the one line that makes a passer-by want to step in
    if (hook) { const sp = document.createElement('span'); sp.className = 'sp-door'; sp.textContent = hook; prompt.appendChild(sp); }
    show(prompt);
  } else {
    hide(prompt);
  }
}
function buildVincentOnFoot() {
  const mat = paintable(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), { userData: { rim: true } })), p = npcParts('man', true), g = new THREE.Group();
  g.add(new THREE.Mesh(p.body, mat)); g.scale.setScalar(NPC_S); // Vincent on foot: the same size as everyone else in town
  const { arms, legs } = rigFigure(g, p, mat, 'man');
  addFace(g, FACE.smile); g.visible = false; scene.add(g); return { g, arms, legs };
}
const riderArt = {};
function setRiderCanvas(i) { // the canvas on his back is always the painting he is riding through
  const art = rider && rider.g.userData.art, rec = paintImgs[i]; if (!art || !rec || !rec.ok) { if (art) art.visible = false; return; }
  if (!riderArt[i]) { const tx = new THREE.Texture(rec.img); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; riderArt[i] = tx; }
  art.material.map = art.material.emissiveMap = riderArt[i]; art.material.needsUpdate = true; art.visible = !rider.model;
}
function riderOnBike(on) { rider.body.visible = on; const legsOn = on && !rider.model; rider.legs.forEach((l) => { l.thigh.visible = l.shin.visible = l.foot.visible = l.knee.visible = l.hip.visible = legsOn; }); rider.scarf.forEach((sc) => { sc.visible = on; }); }
function enterShop() {
  if (!shopNear || state !== 'play') return;
  shopNow = shopNear; state = 'shop'; shopPhase = 'in'; shopT = 0; P.speed = 0; input.act = false; setShopPrompt(null);
  shopModel = !!walker; if (!shopModel) { if (!vincent) vincent = buildVincentOnFoot(); loadWalker(); } // the sculpted Vincent walks in once his model has arrived; until then the simple figure does
  shopFrom = P.walk ? [P.x, P.z] : [P.x + Math.cos(P.yaw) * 1.6, P.z - Math.sin(P.yaw) * 1.6]; if (walker) walker.sx = undefined; riderOnBike(false); (shopModel ? walker : vincent).g.visible = true; AU.play('jump');
}
function openShopPanel() {
  { const back = t(W.village ? 'shopBack' : 'shopBackPath'); $('#shopLeave').textContent = back; $('#shopBackTop span').textContent = back; $('#shopBackTop').setAttribute('aria-label', back); } // out in the fields there is no street to go back to
  const d = shopNow.def, body = $('#shopBody'), open = $('#shopOpen'), get = $('#shopGet'), ic = $('#shopIcon');
  ic.textContent = ''; if (d.img) { const im = document.createElement('img'); im.src = d.img; im.alt = ''; ic.appendChild(im); } else ic.textContent = d.icon || '★';
  ic.style.setProperty('--shop', d.color || '#2f6fd0');
  $('#shopName').textContent = d.name[lang] || d.name.zh; $('#shopTag').textContent = (d.tag && (d.tag[lang] || d.tag.zh)) || '';
  { const card = $('#shop .shop-card'), room = d.room || (d.rent && SHOP_ROOM_RENT); card.classList.toggle('room', !!room); card.classList.toggle('let', !!d.rent); if (room) card.style.setProperty('--room', `url("${room}")`); else card.style.removeProperty('--room'); } // the inside of the shop, painted
  setShopContact($('#shopAdContact'), d);
  body.innerHTML = ''; hide(open); hide(get); open.classList.remove('primary'); $('#shopLeave').classList.add('primary');
  { const loc = (o) => o && (o[lang] || o.zh), hook = loc(d.hook), why = loc(d.why) || [], pitch = $('#shopPitch'), ul = $('#shopWhy'), hk = $('#shopHook'); // why this one is worth a tap, in a line and three reasons
    if (pitch && ul && hk) { hk.textContent = hook || ''; ul.innerHTML = ''; for (const x of why) { const li = document.createElement('li'); li.textContent = x; ul.appendChild(li); } pitch.classList.toggle('hidden', !hook && !why.length); } // an older page without the pitch still opens the shop
    open.textContent = loc(d.cta) || t('shopOpen'); }
  const safeUrl = (u) => { try { const x = new URL(u, location.href); return /^https?:$/.test(x.protocol) ? x : null; } catch (e) { return null; } };
  const u = d.url ? safeUrl(d.url) : null;
  if (u) {
    u.searchParams.set('utm_source', 'swirlstar'); u.searchParams.set('utm_medium', 'in_game_shop');
    open.href = u.href; show(open); open.classList.add('primary'); $('#shopLeave').classList.remove('primary'); // the shop's own button leads; going back is the quiet one
    if (d.appStore) { get.href = `https://apps.apple.com/app/id${d.appStore}`; show(get); }
    if (window.swirlstarNativeApp) {
      const preview = document.createElement('div'); preview.className = 'shop-empty shop-preview';
      if (d.img) {
        const image = document.createElement('img'); image.src = d.img; image.alt = ''; preview.appendChild(image);
      } else {
        preview.textContent = d.icon || '★';
      }
      body.appendChild(preview);
    } else {
      const f = document.createElement('iframe'); f.src = u.href; f.title = d.name[lang] || d.name.zh;
      // A same-site iframe never receives same-origin access to the game's save.
      f.setAttribute('sandbox', 'allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox' + (u.origin !== location.origin ? ' allow-same-origin' : ''));
      f.setAttribute('allow', 'autoplay; clipboard-write'); f.setAttribute('loading', 'lazy');
      const wait = document.createElement('div'); wait.className = 'shop-wait'; wait.textContent = t('shopLoading'); body.appendChild(wait);
      f.addEventListener('load', () => wait.remove()); body.appendChild(f);
    }
  } else if (d.builtin === 'gallery') { // Vincent's atelier: every painting, in colour, with its story, whatever has been ridden
    const wrap = document.createElement('div'); wrap.className = 'atelier';
    const p = document.createElement('p'); p.className = 'atelier-note'; p.textContent = t('shopGallery'); wrap.appendChild(p);
    { const go = document.createElement('button'); go.type = 'button'; go.className = 'btn primary at-walk'; go.textContent = t('galleryWalk'); go.addEventListener('click', () => enterGallery('ride')); wrap.appendChild(go); } // the atelier's back room is Théo's gallery: walk in
    const grid = document.createElement('div'); grid.className = 'atelier-grid';
    PAINTINGS.forEach((pt, i) => {
      const it = document.createElement('button'); it.type = 'button'; it.className = 'at-item';
      const im = document.createElement('img'); im.src = paintSrc(i); im.alt = pt.title[lang]; im.loading = 'lazy'; it.appendChild(im);
      const tx = document.createElement('div'); tx.className = 'at-text';
      const h = document.createElement('div'); h.className = 'at-name'; h.textContent = pt.title[lang]; tx.appendChild(h);
      const m = document.createElement('div'); m.className = 'at-meta'; m.textContent = `${pt.year} · ${pt.place[lang]}`; tx.appendChild(m);
      const f = document.createElement('p'); f.className = 'at-fact'; f.textContent = pt.fact[lang]; tx.appendChild(f);
      it.appendChild(tx); it.addEventListener('click', () => openDetail(i, true)); grid.appendChild(it);
    });
    wrap.appendChild(grid); body.appendChild(wrap);
  } else {
    const card = document.createElement('div'); card.className = 'shop-empty' + (d.rent ? ' rent' : '');
    if (d.poster) { const im = document.createElement('img'); im.src = d.poster; im.alt = ''; card.appendChild(im); }
    if (d.rent) { const k = document.createElement('div'); k.className = 'rent-k'; k.textContent = t('rentK'); card.appendChild(k); const h = document.createElement('h3'); h.textContent = t('rentT'); card.appendChild(h); }
    const p = document.createElement('p'); p.textContent = d.rent ? t(W.village ? 'rentText' : 'rentTextPath') : t('shopEmpty'); card.appendChild(p);
    if (d.rent) { const ul = document.createElement('ul'); ul.className = 'rent-list'; for (const x of t('rentList')()) { const li = document.createElement('li'); li.textContent = x; ul.appendChild(li); } card.appendChild(ul); }
    body.appendChild(card);
  }
  show($('#shop'));
}
$('#shopBackTop').addEventListener('click', () => leaveShop());
function leaveShop() { if (state !== 'shop' || shopPhase !== 'open') return; if (walker) walker.sx = undefined; hide($('#shop')); $('#shopBody').innerHTML = ''; shopPhase = 'out'; shopT = 0; }
function updateShops(dt) {
  updateTalkPrompt();
  if (state === 'play') {
    let best = null, bd = 90; for (const sh of W.shops) { const d2 = (sh.stand.x - P.x) ** 2 + (sh.stand.z - P.z) ** 2; if (d2 < bd) { bd = d2; best = sh; } }
    if (!P.onGround || Math.abs(P.speed) > 12) best = null;
    if (best !== shopNear) { shopNear = best; setShopPrompt(best?.def); }
  } else if (state !== 'shop' && shopNear) { shopNear = null; setShopPrompt(null); }
  if (state !== 'shop') return;
  shopT += dt; const sh = shopNow, v = shopModel ? walker : vincent, dur = 1.5, walk = (a, b, e) => { const x = lerp(a[0], b[0], e), z = lerp(a[1], b[1], e), sw = Math.sin(shopT * 9); v.g.position.set(x, roadY(x, z) + (shopModel ? 0 : Math.abs(sw) * .06), z); v.g.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]); if (shopModel) { v.S = 1.7; if (v.sx !== undefined) v.sph = (v.sph || 0) + Math.hypot(x - v.sx, z - v.sz) / v.S * TAU; v.sx = x; v.sz = z; poseWalker(v, v.sph || 0, e > 0 && e < 1 ? 1 : 0); return; } /* steps follow the ground he actually covers, easing in and out with him */ v.legs[0].rotation.x = sw * .55; v.legs[1].rotation.x = -sw * .55; v.arms[0].rotation.x = -sw * .45; v.arms[1].rotation.x = sw * .45; for (const l of v.legs) l.j.rotation.x = Math.max(0, l.rotation.x) * 1.25 + .06; for (const a of v.arms) a.j.rotation.x = -.22 - Math.max(0, -a.rotation.x) * .55; };
  const door = [sh.door.x, sh.door.z];
  if (shopPhase === 'in') { walk(shopFrom, door, smooth(0, dur, shopT)); if (shopT >= dur) { shopPhase = 'open'; openShopPanel(); } }
  else if (shopPhase === 'open') { if (shopModel) { poseWalker(v, 0, 0); return; } v.legs[0].rotation.x = v.legs[1].rotation.x = 0; v.arms[0].rotation.x = v.arms[1].rotation.x = 0; for (const l of v.legs) l.j.rotation.x = .06; for (const a of v.arms) a.j.rotation.x = -.22; }
  else if (shopPhase === 'out') { walk(door, shopFrom, smooth(0, 1.2, shopT)); if (shopT >= 1.2) { v.g.visible = shopModel && !!P.walk; riderOnBike(!P.walk); if (P.walk) { P.x = shopFrom[0]; P.z = shopFrom[1]; } state = 'play'; shopNow = null; shopNear = null; clock.getDelta(); } }
}
$('#shopPrompt').addEventListener('click', enterShop);
$('#shopLeave').addEventListener('click', leaveShop);

// ------------------------------------------------------------------ wonders: things to find by wandering and flying
// Star vortices you can ride, shooting stars to fly through, a constellation to join up in the sky,
// the church bell and its doves, and four secret places. Built for the Starry Night village.
// vortices: spiral discs of golden sparks turning slowly in the sky; fly into one and it carries you round and up
function addVortices(won, G, list) {
  for (const [x, y, z] of list) {
    const N = isMobile ? 420 : 700, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
    for (let k = 0; k < N; k++) { const f = k / N, arm = k % 3, a = f * 9 + arm * TAU / 3 + rr(-.22, .22), r = 1.2 + f * 12.5 + rr(-.6, .6); pos[k * 3] = Math.cos(a) * r; pos[k * 3 + 1] = rr(-.5, .5) * (1 - f) * 2; pos[k * 3 + 2] = Math.sin(a) * r; c.set(pick(['#fff3b0', '#ffd34a', '#bcd8ff', '#ffffff'])).multiplyScalar(1.6 - f); col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: TX.glowW, size: 1.1, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .8 })); core.scale.set(10, 10, 1);
    const grp = new THREE.Group(); grp.add(pts, core); grp.position.set(x, y, z); grp.rotation.x = .35; G.add(grp);
    won.vortex.push({ grp, pts, x, y, z, cool: 0 });
  }
}
// a constellation: faint stars to touch in turn; the line between them draws itself, and its name (const_<name>) is announced when it closes
function addConstellation(won, G, base, shape, sc, name) {
  shape.forEach(([dx, dy, dz], k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .55, fog: false })); s.scale.set(6, 6, 1); s.position.set(base[0] + dx * sc, base[1] + dy * sc, base[2] + dz * sc); G.add(s); won.stars.push({ s, lit: false, k }); });
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(new Array(shape.length * 3).fill(0), 3)); lg.setDrawRange(0, 0);
  won.lines = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: new THREE.Color(2, 1.7, .9), transparent: true, opacity: .9 })); won.lines.frustumCulled = false; G.add(won.lines); won.constName = name;
}
// a secret place: whatever marks it (parts), a soft glow, and what happens when it is found
function addSecret(w, G, id, x, y, z, r, parts, onFind) {
  const won = won0(w);
  if (parts && parts.length) G.add(new THREE.Mesh(mergeGeos(parts), won.smat || (won.smat = paintable(Object.assign(new THREE.MeshLambertMaterial({ vertexColors: true }), { userData: { rim: true } })))));
  const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.glowY, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .35 })); gl.scale.set(4, 4, 1); gl.position.set(x, y + 1.2, z); G.add(gl);
  const s = { id, x, y, z, r, gl, got: secretsGot().includes(id), onFind }; won.secrets.push(s); return s;
}
function buildWonders(w, G, V) {
  const won = won0(w);
  addVortices(won, G, [[10, 78, -150], [150, 92, 70], [-145, 108, 40]]);
  // a constellation: five faint stars in the shape of a sunflower's stem and bloom
  addConstellation(won, G, [-40, 128, -60], [[0, 0, 0], [6, 9, 2], [3, 19, -2], [-6, 25, 1], [8, 27, 0]], 1.6, 'sunflower');
  // --- doves that live in the church tower
  { const c = V.church, CS = 1.3, top = height(c.x, c.z) - .4 + 34 * CS; won.towerTop = [c.x + Math.cos(c.yaw) * 14.5 * CS, top, c.z - Math.sin(c.yaw) * 14.5 * CS];
    const mat = new THREE.MeshBasicMaterial({ map: TX.crow, color: new THREE.Color(1.9, 1.9, 2.1), transparent: true, alphaTest: .3, side: THREE.DoubleSide }); mat.userData.noLit = true;
    for (let k = 0; k < 9; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .75), mat); m.visible = false; G.add(m); won.doves.push({ m, a: k / 9 * TAU, t: 0 }); } }
  // --- secrets: a nest of golden eggs atop the great cypress, the very tip of the spire, a black cat on a rooftop, Vincent's own easel out in the fields
  const mark = (id, x, y, z, r, parts) => addSecret(w, G, id, x, y, z, r, parts);
  { const t = V.tree, y = height(t.x, t.z) - 1.5 + 20 * 2.3 * .93, P2 = [[new THREE.TorusGeometry(.8, .3, 6, 14), M4(t.x, y, t.z, Math.PI / 2), hex3('#8a6a3a')], [new THREE.CircleGeometry(.75, 12), M4(t.x, y - .15, t.z, -Math.PI / 2), hex3('#5a4428')]];
    for (const [dx, dz] of [[-.25, 0], [.25, .1], [0, -.25]]) P2.push([new THREE.SphereGeometry(.22, 10, 8), M4(t.x + dx, y + .05, t.z + dz, 0, 0, 0, 1, 1.3), hex3('#ffd34a')]); mark('nest', t.x, y, t.z, 5, P2); }
  { const [x, y, z] = won.towerTop; mark('spire', x, y + 25, z, 7, null); }
  { const h = V.houses.filter((q) => q.li === 0 && !q.shop && !q.light && q.lk > 120).sort((a, b) => b.h - a.h)[0] || V.houses[0], H = M4(h.x, height(h.x, h.z) - .5, h.z, 0, h.yaw, 0, HS), yR = (h.h + h.rh) * HS - .5 + height(h.x, h.z), at = (g, m) => H.clone().multiply(M4(.6, h.h + h.rh + .16, 0, 0, .4)).multiply(m), cc = hex3('#1e1a26');
    const P2 = [[new THREE.SphereGeometry(.2, 10, 8), at(null, M4(0, .16, 0, 0, 0, 0, 1, 1.25)), cc], [new THREE.SphereGeometry(.13, 10, 8), at(null, M4(0, .44, .1)), cc], [new THREE.ConeGeometry(.05, .1, 4), at(null, M4(.07, .58, .1)), cc], [new THREE.ConeGeometry(.05, .1, 4), at(null, M4(-.07, .58, .1)), cc], [new THREE.CapsuleGeometry(.03, .34, 3, 6), at(null, M4(.12, .3, -.2, .6, 0, .3)), cc], [new THREE.SphereGeometry(.03, 6, 5), at(null, M4(.05, .47, .21)), hex3('#ffd84a')], [new THREE.SphereGeometry(.03, 6, 5), at(null, M4(-.05, .47, .21)), hex3('#ffd84a')]];
    const p0 = new THREE.Vector3(.6, h.h + h.rh + .4, 0).applyMatrix4(H); mark('roofcat', p0.x, yR + .4, p0.z, 5, P2); }
  { const a = Math.atan2(V.tree.z, V.tree.x) + Math.PI * .8, x = Math.cos(a) * 238, z = Math.sin(a) * 238, y = height(x, z), wood = hex3('#9a6a34'), P2 = [];
    for (const [lx, rz, lz] of [[-.5, .18, 0], [.5, -.18, 0], [0, 0, -.6]]) P2.push([new THREE.CylinderGeometry(.06, .06, 3.2, 5), M4(x + lx, y + 1.5, z + lz, lz ? -.3 : 0, 0, rz), wood]);
    P2.push([new THREE.BoxGeometry(2.0, 1.6, .1), M4(x, y + 2.3, z + .12, -.08), hex3('#efe6d2')], [new THREE.BoxGeometry(.9, .45, .7), M4(x + 1.6, y + .23, z + .8), wood], [new THREE.CylinderGeometry(.35, .35, .05, 12), M4(x - 1.3, y + .6, z + 1, 0, 0, .2), hex3('#c9a23a')]);
    mark('easel', x, y + .5, z, 6, P2);
    const si = PAINTINGS.findIndex((p) => p.id === 'sunflowers');
    if (si >= 0) hangPicture(W, si, (tx) => { const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.4), new THREE.MeshBasicMaterial({ map: tx, color: new THREE.Color(.8, .8, .8) })); pic.userData.noLit = pic.userData.noPaint = true; pic.position.set(x, y + 2.3, z + .18); pic.rotation.x = -.08; G.add(pic); });
    if (TX.sprites) { const fl = []; for (let k = 0; k < 22; k++) { const r = rr(3, 9), b = rr(0, TAU), fx = x + Math.cos(b) * r, fz = z + Math.sin(b) * r; fl.push([fx, height(fx, fz) - .2, fz, rr(.9, 1.3)]); } spriteField(G, 'sunflower', 4.6, fl); }
    won.easelAt = [x, z]; }
}
function discover(s) {
  if (s.got) return; s.got = true; const got = secretsGot(); if (!got.includes(s.id)) { got.push(s.id); store.set('secrets', got); }
  score += 50; AU.play('secret'); burst(s.x, s.y + 1, s.z, '#ffe27a', 28);
  const [n, tt] = secretsHere(W.p.id); banner(`${t('secretFound')} ${n}/${tt}`, t('secret_' + s.id)); if (s.onFind) s.onFind(); updateHUD(true);
}
let bannerT = 0, bannerUntil = 0;
const bannerQ = [];
function bannerLater(kicker, text) { bannerQ.push([rideId, kicker, text]); } // shown by update() once the banner on screen has finished
function bannerPump() { if (document.body.classList.contains('intro-on')) return; if (toastNext && !bannerQ.length && performance.now() > bannerUntil) { const [r, m, d, at] = toastNext; toastNext = null; if (r === rideId && performance.now() - at < 5500) toast(m, d); }
  while (bannerQ.length && bannerQ[0][0] !== rideId) bannerQ.shift(); if (bannerQ.length && state === 'play' && performance.now() > bannerUntil) { const [, k, x] = bannerQ.shift(); banner(k, x); } }
function banner(kicker, text) { bannerUntil = performance.now() + 4800; $('#bannerK').textContent = kicker; $('#bannerT').textContent = text; const b = $('#banner'); b.classList.remove('show', 'hidden'); void b.offsetWidth; b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('show'), 4600); }
function updateWonders(dt, tm) {
  const won = W.won; if (!won) return; const playing = state === 'play';
  // vortices turn; fly into one and it carries you round and up
  for (const v of won.vortex) { v.grp.rotation.y += dt * .5; v.cool = Math.max(0, v.cool - dt);
    if (playing && !won.ride && !P.walk && v.cool <= 0 && Math.hypot(P.x - v.x, P.y - v.y, P.z - v.z) < 11) { won.ride = { v, t: 0, a: Math.atan2(P.z - v.z, P.x - v.x) }; v.cool = 8; AU.play('vortex'); toast(t('vortexRide'), 2000); } }
  if (won.ride && playing) { const r = won.ride, v = r.v; r.t += dt; const e = r.t / 3.2, rad = lerp(10, 4, e); r.a += dt * (2.2 + e * 3);
    P.x = v.x + Math.cos(r.a) * rad; P.z = v.z + Math.sin(r.a) * rad; P.y = v.y - 4 + e * 34; P.yaw = Math.atan2(-Math.sin(r.a), Math.cos(r.a)) + Math.PI; P.vy = 6; P.flying = true; P.onGround = false; P.energy = 1; P.speed = 26; P.roll = -.6;
    if (tm % .05 < dt) burst(P.x, P.y + 1, P.z, '#ffe27a', 2);
    if (r.t >= 3.2) { won.ride = null; score += 60; P.yaw = Math.atan2(P.x - v.x, P.z - v.z); toast(t('vortexOut') + ' +60', 1400); } }
  // shooting stars (night skies only)
  won.meteorT -= dt;
  if (won.meteorT <= 0 && W.st.night) { won.meteorT = rr(22, 38); const a = rr(0, TAU), b = a + Math.PI + rr(-.6, .6), r0 = 260, h0 = rr(85, 125), from = [Math.cos(a) * r0, h0 + 30, Math.sin(a) * r0], to = [Math.cos(b) * r0, h0 - 20, Math.sin(b) * r0];
    const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: TX.halo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); head.scale.set(7, 7, 1); W.group.add(head);
    won.meteors.push({ from, to, t: 0, dur: 7, head, trail: [], wished: false }); if (playing) { AU.play('meteor'); const told = store.get('meteorTold', 0); if (told < 2 && worldT > 45) { toast(t('meteorSeen'), 2200); store.set('meteorTold', told + 1); } } }
  for (let i = won.meteors.length - 1; i >= 0; i--) { const m = won.meteors[i]; m.t += dt; const e = Math.min(1, m.t / m.dur), x = lerp(m.from[0], m.to[0], e), y = lerp(m.from[1], m.to[1], e), z = lerp(m.from[2], m.to[2], e);
    m.head.position.set(x, y, z); m.head.material.opacity = e < 1 ? 1 : 0; if (m.t % .12 < dt && e < 1) { m.trail.push([x, y, z, m.t]); burst(x, y, z, '#fff3b0', 3); }
    if (playing && !m.wished) for (const [tx, ty, tz, t0] of m.trail) if (m.t - t0 < 4 && Math.hypot(P.x - tx, P.y - ty, P.z - tz) < 9) { m.wished = true; score += 80; P.energy = 1; AU.play('wish'); burst(P.x, P.y + 2, P.z, '#ffe27a', 30); banner(t('wishK'), pick(t('wishes')())); break; }
    if (m.t > m.dur + 4) { W.group.remove(m.head); m.head.material.dispose(); won.meteors.splice(i, 1); } }
  // the constellation
  for (const s of won.stars) { s.s.material.opacity = s.lit ? 1 : .35 + Math.sin(tm * 3 + s.k) * .2; s.s.material.rotation = tm * .3; }
  { const nx = won.stars[won.starNext]; if (playing && nx && Math.hypot(P.x - nx.s.position.x, P.y - nx.s.position.y, P.z - nx.s.position.z) < 7) {
      nx.lit = true; won.starNext++; AU.play('orb', 6 + won.starNext); burst(nx.s.position.x, nx.s.position.y, nx.s.position.z, '#fff3b0', 14);
      const pa = won.lines.geometry.attributes.position; won.stars.forEach((s, k) => pa.setXYZ(k, s.s.position.x, s.s.position.y, s.s.position.z)); pa.needsUpdate = true; won.lines.geometry.setDrawRange(0, won.starNext);
      if (won.starNext === won.stars.length) { score += 120; AU.play('complete'); banner(t('constK'), t('const_' + won.constName)); } } }
  // the bell, and the doves it sends up
  won.bellT -= dt; if (won.bellT <= 0 && won.towerTop) { won.bellT = 95; const d = Math.hypot(P.x - won.towerTop[0], P.z - won.towerTop[2]); if (playing) AU.play('bell', clamp(1 - d / 260, .25, 1)); won.doves.forEach((dv) => { dv.t = 0.01; dv.m.visible = true; }); }
  for (const dv of won.doves) { if (dv.t <= 0) continue; dv.t += dt; const e = dv.t, a = dv.a + e * .8, r = 2 + e * 5, [tx, ty, tz] = won.towerTop;
    dv.m.position.set(tx + Math.cos(a) * r, ty + 6 + e * 3 + Math.sin(e * 3 + dv.a) * 2, tz + Math.sin(a) * r); dv.m.rotation.y = -a; dv.m.scale.y = .7 + Math.abs(Math.sin(tm * 12 + dv.a)) * .6;
    if (e > 9) { dv.t = 0; dv.m.visible = false; } }
  // secrets
  for (const s of won.secrets) { s.gl.material.opacity = s.got ? .1 : .3 + Math.sin(tm * 2 + s.x) * .15; if (playing && !s.got && Math.hypot(P.x - s.x, (P.y + 1) - s.y, P.z - s.z) < s.r) discover(s); }
}

// ------------------------------------------------------------------ lore: what the painting has to teach, found inside it
const loreGot = () => store.get('lore', {});
function loreCount(pid) { const p = PAINTINGS.find((q) => q.id === pid), g = loreGot()[pid] || []; return [g.length, (p && p.lore ? p.lore.length : 0)]; }
function loreCrop(i, crop) { // the part of the real canvas the card talks about
  const rec = paintImgs[i]; if (!rec.ok || !crop) return paintSrc(i);
  try { const im = rec.img, [x0, y0, x1, y1] = crop, sw = im.naturalWidth * (x1 - x0), sh = im.naturalHeight * (y1 - y0), sc = Math.min(1, 520 / Math.max(sw, sh)), cv = mkCanvas(Math.round(sw * sc), Math.round(sh * sc)); cv.getContext('2d').drawImage(im, im.naturalWidth * x0, im.naturalHeight * y0, sw, sh, 0, 0, cv.width, cv.height); return cv.toDataURL('image/jpeg', .86); } catch (e) { return paintSrc(i); }
}
let loreTimer = 0;
function showLore(k) { // the card slides in beside the road and the ride goes on; the full story waits in the album
  const pid = W.p.id, got = loreGot(), list = got[pid] || [];
  if (!list.includes(k.lo.id)) { list.push(k.lo.id); got[pid] = list; store.set('lore', got); score += 30; }
  k.got = true; AU.play('open');
  const [n, total] = loreCount(pid), card = $('#loreToast');
  $('#ltImg').src = loreCrop(W.i, k.lo.crop); $('#ltKicker').textContent = `${t('loreKicker')} · ${n} / ${total}`;
  $('#ltTitle').textContent = k.lo.title[lang]; $('#ltText').textContent = k.lo.text[lang];
  card.classList.remove('on'); void card.offsetWidth; card.classList.add('on');
  clearTimeout(loreTimer); loreTimer = setTimeout(closeLore, 11000); updateHUD(true);
}
function closeLore() { clearTimeout(loreTimer); $('#loreToast').classList.remove('on'); }
$('#loreToast').addEventListener('click', closeLore);
function updateLore() {
  if (state !== 'play' || !W.lore.length) return;
  for (const k of W.lore) { if (k.got) continue;
    const d2 = (k.x - P.x) ** 2 + (k.z - P.z) ** 2;
    if (k.lo.at === 'sky' ? P.y - height(P.x, P.z) > 70 : k.air ? d2 + (k.y - P.y) ** 2 < 15 * 15 : d2 < 5.5 * 5.5) { showLore(k); break; } }
}
function setHouseLit(h, lit) {
  if (state === 'paused') setTimeout(fillPause, 0);
  h.lit = lit; h.winMat.map = lit ? TX.window : TX.windowDark; h.winMat.color.setRGB(lit ? 2.6 : 1, lit ? 2.0 : 1, lit ? 1.1 : 1); h.winMat.needsUpdate = true;
  if (h.facMat) { h.facMat.color.set(lit ? '#c8cee8' : '#56628e'); h.facMat.emissiveIntensity = lit ? 1 : 0; }
  if (W && W.houses.includes(h)) bakeLights(W); // a sleeping house is its own painting gone cold and blue
  h.glow.material.opacity = lit ? .16 : 0; h.beacon.forEach((b) => b.visible = !lit); h.star.visible = !lit;
}

function enterPortal() {
  if (transitioning) return; transitioning = true;
  AU.play('portal'); toast(t('portalIn'), 1200);
  el.flash.classList.add('on');
  const rid = rideId;
  const go = () => {
    if (rid !== rideId || state === 'over' || state === 'menu') { el.flash.classList.remove('on'); transitioning = false; return; }
    if (state === 'paused') { setTimeout(go, 200); return; } // the switch waits for the ride to resume
    if (RIDE_WORLDS.rid !== rideId) { RIDE_WORLDS.rid = rideId; RIDE_WORLDS.by = {}; RIDE_WORLDS.paid = new Set(); } if (!RIDE_WORLDS.paid.has(worldIdx)) { RIDE_WORLDS.paid.add(worldIdx); score += 200 + Math.max(0, 240 - worldT) * 2; } // the frame pays once per painting per ride
    saveRideWorld(); // the painting left behind keeps its evening, should he come back to it through the atelier
    const cross = (to) => { worldIdx = to; worldsCrossed++; if (worldIdx % NZ === 0) night++; loadWorld(worldIdx); restoreRideWorld(); P.energy = Math.max(P.energy, .5); playIntro(W.i); };
    const next = worldIdx + 1;
    el.flash.classList.remove('on'); transitioning = false;
    if (paid(next)) { // the next painting belongs to the full version: offer it here, at the open frame; declined, the ride carries on into the next night's 星月夜
      state = 'pay'; P.speed = 0;
      const back = (to) => { if (rid !== rideId || state !== 'pay') return; state = 'play'; clock.getDelta(); flashEl(); cross(to); };
      openPay({ from: 'portal', next: next % NZ, onUnlock: () => back(next), onSkip: () => { back(next + NZ - (next % NZ)); toast(t('payBackFree')(night), 2600); } });
      return;
    }
    cross(next);
  };
  setTimeout(go, 450);
}

// ------------------------------------------------------------------ update
const clock = new THREE.Clock();
let time = 0;
const fwd = new THREE.Vector3();
function update(dt) {
  time += dt; windUniform.value = time;
  if (state === 'gallery') { updateGallery3D(dt); return; }
  if (!W) return;
  W.anim.forEach((f) => f(dt, time));
  if (state === 'finale') { updatePaint(dt); updateShops(dt); updateRider(dt); updateCamera(dt); clearView(); updateBubbles(dt); updateAmbient(dt); return; } // the closing shot: the world lives on, he keeps his place and his momentum
  const playing = state === 'play' && !transitioning;
  worldT += playing ? dt : 0;

  // input
  let steer = input.steer, thr = input.throttle;
  const k = input.keys;
  if (k.KeyA || k.ArrowLeft) steer = -1; if (k.KeyD || k.ArrowRight) steer = 1;
  if (k.KeyW || k.ArrowUp) thr = 1; if (k.KeyS || k.ArrowDown) thr = -1;
  if (!playing || TALK.n) { steer = 0; thr = 0; }

  // speed
  const cruise = P.flying ? 20 : 13;
  const airborne = P.flying || !P.onGround;
  P.unstick = Math.max(0, (P.unstick || 0) - dt);
  const target = P.walk ? (thr > 0 ? (1.8 + thr * 3.6) * WALK_S : thr < -.25 ? thr * 1.8 * WALK_S : 0) : airborne ? Math.max(0, thr >= 0 ? cruise + thr * 12 : cruise * (1 + thr * 1.1)) : P.unstick > 0 ? -6.5 : thr > 0 ? 9 + thr * 15 : thr < -.25 ? thr * 7 : 0; // pull back / S: roll backwards (on foot: a stroll)
  P.speed = lerp(P.speed, target, clamp(dt * (P.walk ? 7 : P.unstick > 0 ? 6 : thr < 0 ? 3.2 : thr > 0 || airborne ? 1.5 : .8), 0, 1));
  if (state === 'shop') P.speed = 0;
  if (waterAt(P.x, P.z) && P.onGround) P.speed = Math.min(P.speed, 7);
  P.yaw -= P.walk ? steer * dt * 2.3 : steer * dt * (1.6 + (P.flying ? .2 : 0)) * clamp(P.speed / 10, .5, 1.3);
  const inSquare = W.village && W.village.plaza && Math.abs(P.x) < W.village.plaza.PX + 2 && Math.abs(P.z) < W.village.plaza.PZ + 2; // an open square has no lane to keep to
  if (playing && W.village && !inSquare && !P.walk && P.onGround && Math.abs(steer) < .15 && P.speed > 2) {
    let bd = 64, bt = null;
    for (const L of W.village.lanes) for (let i = 1; i < L.length - 1; i += 2) { const dx = L[i][0] - P.x, dz = L[i][1] - P.z, d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; bt = [L[i + 1][0] - L[i - 1][0], L[i + 1][1] - L[i - 1][1], dx, dz]; } }
    if (bt) {
      let [tx, tz, ox, oz] = bt; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; if (tx * Math.sin(P.yaw) + tz * Math.cos(P.yaw) < 0) { tx = -tx; tz = -tz; }
      let da = Math.atan2(tx + ox * .09, tz + oz * .09) - P.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); // along the lane, drifting back to its middle
      if (Math.abs(da) < 1.1) P.yaw += da * clamp(dt * 2.6, 0, 1);
    }
  }

  // flight
  if (input.act && playing && !P.walk) { input.actT += dt; if (!P.onGround && P.energy > 0.02) { if (!P.flying) { P.flying = true; AU.play('fly'); } } else if (!P.onGround && P.energy <= 0.02 && input.actT < .1) toast(t('noEnergy'), 1200); }
  if (P.flying && (!input.act || P.energy <= 0)) P.flying = false;

  const ground = height(P.x, P.z);
  if (P.flying) {
    P.energy = Math.max(0, P.energy - dt * .085);
    const climb = thr * 14 + 3.5;
    P.vy = lerp(P.vy, climb, clamp(dt * 3, 0, 1));
  } else if (!P.onGround) {
    P.vy -= 30 * dt;
    if (input.act && !P.walk && P.vy < 0) P.vy = Math.max(P.vy, -6); // gentle glide while holding
  }
  fwd.set(Math.sin(P.yaw), 0, Math.cos(P.yaw));
  let nx = P.x + fwd.x * P.speed * dt, nz = P.z + fwd.z * P.speed * dt;
  // colliders (ground level only)
  if (P.y - height(nx, nz) < 8) for (const c of W.colliders) { const dx = nx - c.x, dz = nz - c.z, d = Math.hypot(dx, dz), rr0 = c.r + .9;
    if (c.box) { // houses are walls, not circles: push out through the nearest face so lanes stay clear
      const [cs, sn, hw, hd] = c.box; if (d > hw + hd) continue;
      const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, px = hw - Math.abs(lx), pz = hd - Math.abs(lz); if (px <= 0 || pz <= 0) continue;
      let ox = 0, oz = 0; if (px < pz) ox = Math.sign(lx) * px; else oz = Math.sign(lz) * pz;
      nx += ox * cs + oz * sn; nz += -ox * sn + oz * cs; P.speed *= .985;
      let tx = ox !== 0 ? sn : cs, tz = ox !== 0 ? cs : -sn; if (tx * fwd.x + tz * fwd.z < 0) { tx = -tx; tz = -tz; }
      let da = Math.atan2(tx, tz) - P.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); P.yaw += da * clamp(dt * 5, 0, 1);
      continue;
    } if (d < rr0 && d > 0.001) { nx = c.x + dx / d * rr0; nz = c.z + dz / d * rr0; P.speed *= .97; const side = fwd.x * dz - fwd.z * dx; if (fwd.x * dx + fwd.z * dz < 0) P.yaw += (side > 0 ? -1 : 1) * dt * 1.6; } } // head-on: ease the wheel round the obstacle
  // world boundary
  const rr1 = Math.hypot(nx, nz); if (rr1 > WORLD_R) { nx *= WORLD_R / rr1; nz *= WORLD_R / rr1; P.yaw += dt * 2.2 * Math.sign(Math.sin(P.yaw - Math.atan2(nx, nz)) || 1); }
  { // pedalling but going nowhere: count it, then back out and swing the wheel toward the street
    const moved = Math.hypot(nx - P.x, nz - P.z), want = Math.abs(P.speed) * dt;
    P.stuckT = playing && P.onGround && thr > .3 && P.unstick <= 0 && want > .02 && moved < want * .3 ? (P.stuckT || 0) + dt : Math.max(0, (P.stuckT || 0) - dt * 2);
    if (P.stuckT > .5) { P.stuckT = 0; P.unstick = .75; }
    // jammed between two houses the bike is shoved from wall to wall, so every frame "moves" yet it gets nowhere: judge by ground covered in 1.2 s
    const J = P.jam || (P.jam = { t: 0, x: nx, z: nz });
    if (!playing || !P.onGround || thr <= .3 || P.unstick > 0) { J.t = 0; J.x = nx; J.z = nz; }
    else { J.t += dt; if (J.t > 1.2) { if (Math.hypot(nx - J.x, nz - J.z) < 1.4) P.unstick = 1.1; J.t = 0; J.x = nx; J.z = nz; } }
    if (P.unstick > 0 && W.village) { let bd = 1e9, ty = P.yaw; for (const L of W.village.lanes) for (let i = 1; i < L.length - 1; i += 2) { const dx = L[i][0] - P.x, dz = L[i][1] - P.z, d2 = dx * dx + dz * dz; if (d2 < bd) { bd = d2; let tx = L[i + 1][0] - L[i - 1][0], tz = L[i + 1][1] - L[i - 1][1]; if (tx * Math.sin(P.yaw) + tz * Math.cos(P.yaw) < 0) { tx = -tx; tz = -tz; } ty = Math.atan2(tx + dx * .25, tz + dz * .25); } }
      let da = ty - P.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); P.yaw += clamp(da, -1, 1) * dt * 3.2; }
  }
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

  if ((state === 'menu' || state === 'over') && W.village) {
    const L = W.village.lanes[0]; let u = (W.demoU ?? 30) + dt * 2.6; const wrap = u > L.length - 14; if (wrap) u = 30; W.demoU = u;
    const i = Math.floor(u), f = u - i, a = L[i], b = L[i + 1], c = L[i + 2];
    P.x = lerp(a[0], b[0], f); P.z = lerp(a[1], b[1], f); P.yaw = Math.atan2(lerp(b[0] - a[0], c[0] - b[0], f), lerp(b[1] - a[1], c[1] - b[1], f)); P.y = height(P.x, P.z); P.onGround = true; P.flying = false; P.vy = 0; P.speed = 9.4; P.roll = lerp(P.roll, .12, clamp(dt * 2, 0, 1));
    if (wrap) { camPos.set(P.x - Math.sin(P.yaw) * 7, P.y + 2.4, P.z - Math.cos(P.yaw) * 7); camLook.set(P.x, P.y + 3, P.z); }
  }
  bannerPump();
  if (playing) { gameplay(dt); finaleStep(dt); updateLore(); coach.update(dt); if (CHAL && !CHAL.beaten && Math.floor(score) > CHAL.s) { CHAL.beaten = true; AU.play('wish'); bannerLater(t('chalK'), t('chalBeat')); } }
  if (state === 'play' || state === 'menu') updateWonders(dt, time);
  updatePaint(dt);
  updateShops(dt);
  updateRider(dt);
  updateCamera(dt); clearView();
  updateBubbles(dt);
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
  if (P.carry < HOUSE_STARS && time - (W.reseedT || 0) > 2) { // never leave him short of a cottage's worth with nothing left to pick up
    W.reseedT = time;
    const ground = (s) => s.by - height(s.x, s.z) < 5;
    if (W.houses.some((h) => !h.lit) && P.carry + W.starData.filter((s) => s.alive && ground(s)).length < HOUSE_STARS) {
      W.starData.forEach((s, k) => { if (!s.alive && !s.gone && ground(s)) { s.alive = true; pa.setXYZ(k, s.x, s.by, s.z); burst(s.x, s.by, s.z, '#ffe27a', 3); } });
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
  for (const h of W.houses) {
    h.star.material.rotation = time; h.star.position.y = (h.starY ?? 14) + Math.sin(time * 2) * .6;
    if (h.lit) continue;
    const d = Math.hypot(h.x - rx, h.z - rz);
    if (d < 13 && P.y - height(rx, rz) < 20) {
      if (P.carry >= HOUSE_STARS) {
        const n = HOUSE_STARS; P.carry -= n; streak++;
        const pts = Math.round(n * 20 * (1 + (streak - 1) * .25)); score += pts; delivered += n; W.litHere = (W.litHere || 0) + 1; housesLit++; dailyHouse();
        setHouseLit(h, true); lbLit(rx, rz); AU.play('deliver', Math.min(streak, 7));
        toast(`${t('lit')} +${pts}${streak > 1 ? ` · ${t('streak')} ×${streak}` : ''}`, 1500);
        if (!PAINT.complete && W.houses.every((hh) => hh.lit)) completeWorld();
        for (let j = 0; j < Math.min(n, 14); j++) flyers.push({ sx: rx, sy: ry + .5, sz: rz, tx: h.x, ty: height(h.x, h.z) + 4, tz: h.z, t: -j * .05 });
      } else if (!h.warnT || time - h.warnT > 8) { h.warnT = time; toast(t('needStar')(HOUSE_STARS - P.carry), 1800); }
    }
  }
  // crows
  stepCrows(dt, time, rx, ry, rz);
  // portal
  const po = W.portal;
  if (po.open) {
    po.g.scale.setScalar(lerp(po.g.scale.x, 1, clamp(dt * 2, 0, 1)));
    const lx = rx - po.x, lz = rz - po.z, ly = ry - po.g.position.y;
    if (W.portalArmed === false && Math.hypot(lx, lz) > 14) W.portalArmed = true; // a frame that was already open when he arrived waits until he has stepped away from it
    if (Math.hypot(lx, lz) < 8 && ly > -2 && ly < 13 && W.portalArmed !== false) enterPortal();
  }
  // flyers
  for (let j = flyers.length - 1; j >= 0; j--) { const f = flyers[j]; f.t += dt; if (f.t > .7) { flyers.splice(j, 1); continue; } }
  // compass
  updateCompass();
  updateHUD();
}
const flyers = [];
// ------------------------------------------------------------------ the closing shot: when a painting is wholly lit (or the day's errand is done) the camera leaves him and rises
// until the whole picture is in view, each lit cottage answers in turn, and a small card says how it went and where to go next.
const FIN = { want: '', wait: 0, kind: '', t: 0, dur: 0, shown: false, got: 0 };
function wantFinale(kind, paid) { if (state !== 'play' || !$('#fin')) return; /* (an older cached page has no closing card: the ride simply goes on) */ if (paid) FIN.paid = true; else if (kind === 'daily' && FIN.want !== 'daily' && FIN.seen === LB.visit) return false; /* one card for the errand on each visit: the race that ends later is told in a line */ if (kind === 'paint') FIN.ms = worldT * 1000; if (FIN.want === 'paint' && FIN.rid === rideId && FIN.w === W) return true; FIN.want = kind; FIN.wait = 1.5; FIN.rid = rideId; FIN.w = W; return true; }
function finaleStep(dt) { // asked every frame of the ride: starts once the last cottage has had its moment, and never in the middle of a talk, a whirl or the map
  if (!FIN.want) return; if (FIN.rid !== rideId || FIN.w !== W) { FIN.want = ''; return; }
  FIN.wait -= dt; if (FIN.wait <= 0 && !TALK.n && !(W.won && W.won.ride) && !bigMap.open) startFinale(FIN.want);
}
function startFinale(kind) {
  state = 'finale'; FIN.want = ''; FIN.kind = kind; FIN.t = 0; FIN.shown = false; FIN.rung = 0;
  FIN.dur = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? .1 : kind === 'paint' ? 6.4 : 4.4;
  input.act = false; input.steer = 0; input.throttle = 0; joyId = null; joyRest(); btnAct.classList.remove('on'); // he himself is held where he is, in the air too (see update), and rides on from there
  playUI.forEach(hide); hide($('#goList')); el.toast.classList.remove('show'); $('#banner').classList.remove('show'); bannerQ.length = 0; toastNext = null; coach.hide(); closeLore(); document.body.classList.add('finale');
  const hs = W.houses.filter((h) => h.lit); let cx = 0, cz = 0; for (const h of hs) { cx += h.x / hs.length; cz += h.z / hs.length; }
  if (kind !== 'paint') { cx = (cx + P.x) / 2; cz = (cz + P.z) / 2; }
  FIN.hs = hs.slice().sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)); FIN.c = [cx, height(cx, cz), cz];
  FIN.R = clamp(Math.max(...hs.map((h) => Math.hypot(h.x - cx, h.z - cz))), 55, kind === 'paint' ? 190 : 110);
  FIN.a = Math.hypot(P.x - cx, P.z - cz) > 12 ? Math.atan2(P.x - cx, P.z - cz) : P.yaw + Math.PI; FIN.from = camPos.clone(); FIN.look = camLook.clone(); finaleFit();
}
const finaleFov = () => window.innerHeight > window.innerWidth ? 92 : 56;
function finaleAim(cam, a, es, up) { // where the lens stands at one moment of the shot (es: how far out, up: how far up) and where it looks
  const D = Math.min((FIN.R * 1.12 + 26) * FIN.far, WORLD_R - 30), x = FIN.c[0] + Math.sin(a) * D, z = FIN.c[2] + Math.cos(a) * D, y = Math.max(FIN.c[1] + (FIN.R * .5 + 22) * FIN.far, height(x, z) + 16);
  cam.position.set(lerp(FIN.from.x, x, es * es), lerp(FIN.from.y, y, up), lerp(FIN.from.z, z, es * es)); // up first, then out over the roofs
  cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + 2.5);
  FIN.at.set(lerp(FIN.look.x, FIN.c[0], es), lerp(FIN.look.y, FIN.c[1] + FIN.R * .16, es), lerp(FIN.look.z, FIN.c[2], es)); cam.lookAt(FIN.at); if (window.innerWidth > window.innerHeight) cam.rotateY(-.17 * es); else cam.rotateX(-.13 * es); // the picture keeps clear of the card
}
function finaleFit() { // far enough back that every cottage he lit is in the frame, whatever the shape of the screen
  const cam = new THREE.PerspectiveCamera(finaleFov(), window.innerWidth / window.innerHeight, .1, 3000), v = new THREE.Vector3(); FIN.at = new THREE.Vector3();
  const fits = (sw) => { finaleAim(cam, FIN.a + sw, 1, 1); cam.updateMatrixWorld(); return FIN.hs.every((h) => { v.set(h.x, height(h.x, h.z) + 5, h.z).project(cam); return v.z < 1 && Math.abs(v.x) < .93 && v.y < .8 && v.y > -.93; }); };
  FIN.swing = .5; for (FIN.far = 1; FIN.far < 4.6; FIN.far += .1) { const sw = [.5, .2, .8, -.2, 1.1, -.5, 1.4, -.8, 1.7, -1.1, -1.4].find(fits); if (sw !== undefined) { FIN.swing = sw; break; } } // the side from which the picture fits closest
}
function finaleCamera(dt) {
  FIN.t += dt; const e = clamp(FIN.t / FIN.dur, 0, 1), es = e * e * (3 - 2 * e), up = 1 - Math.pow(1 - e, 2.4), drift = Math.min(.06, Math.max(0, FIN.t - FIN.dur) * .012);
  finaleAim(camera, FIN.a + FIN.swing * es + drift, es, up); camLook.copy(FIN.at);
  if (scene.fog) { const k = lerp(1, 1 + (FIN.far - 1) * 1.6, es); scene.fog.near = W.st.fogNear * k; scene.fog.far = W.st.fogFar * k; } // seen from so far up, the air clears: the colours stay as strong as on the ground
  const f = finaleFov(); if (Math.abs(camera.fov - f) > .05) { camera.fov = lerp(camera.fov, f, clamp(dt * 1.5, 0, 1)); camera.updateProjectionMatrix(); }
  W.sky.position.x = camera.position.x; W.sky.position.z = camera.position.z;
  const step = Math.min(.34, (FIN.dur - 1.6) / Math.max(1, FIN.hs.length)); // the lights answer one after another, nearest first
  while (FIN.dur > 1 && FIN.rung < FIN.hs.length && FIN.t > .9 + FIN.rung * step) { const h = FIN.hs[FIN.rung]; h.beacon.forEach((b) => { b.visible = true; b.material.opacity = .85; }); h.glow.material.opacity = .6; burst(h.x, height(h.x, h.z) + 9, h.z, '#ffe27a', 12); AU.play('orb', FIN.rung); FIN.rung++; }
  if (!FIN.shown && FIN.t > FIN.dur - .7) finaleCard();
}
function finaleCard() {
  FIN.shown = true; const paint = FIN.kind === 'paint', next = PAINTINGS[(worldIdx + 1) % NZ];
  $('#finK').textContent = W.p.title[lang]; $('#finT').textContent = paint ? t('finPaint') : FIN.paid ? t('finDaily') : t('finRun')(FIN.ran?.n || daily().n); FIN.seen = LB.visit;
  $('#finS').textContent = paint ? t('finPaintS')(W.houses.length, W.litHere === W.houses.length ? lbTime(Math.round(FIN.ms)) : '', FIN.got) /* no time for a painting finished over several visits: the clock only knows the last one */ : FIN.paid ? t('finDailyS')(Math.max(1, dailyDays()), true) : t('rankTime')(lbTime(FIN.ran?.ms || worldT * 1000)); FIN.paid = false; // the 300 is announced once, by the cottage that earned it
  $('#finGo').textContent = paint ? t('finNext')(next.title[lang]) : t('finOn'); $('#finStay').textContent = t('finStay'); $('#finStay').classList.toggle('hidden', !paint); $('#finEnd').textContent = t('finEnd');
  lbOverCard(); show($('#fin')); $('#fin .fin-card').scrollTop = 0;
}
function endFinale() { if (FIN.hs && scene.fog && W) { scene.fog.near = W.st.fogNear; scene.fog.far = W.st.fogFar; } FIN.want = ''; FIN.w = null; FIN.paid = false; hide($('#fin')); document.body.classList.remove('finale'); if (!FIN.hs) return; FIN.hs.forEach((h) => { h.beacon.forEach((b) => { b.visible = !h.lit; b.material.opacity = .4; }); h.glow.material.opacity = h.lit ? .16 : 0; }); FIN.hs = null; }
function leaveFinale(go) { // back to the ride where he stopped, or straight on through the golden frame
  if (state !== 'finale') return; endFinale(); state = 'play'; clock.getDelta(); playUI.forEach(show); joyRest(); updateHUD(true);
  if (go) { enterPortal(); return; } flashEl(); swingT = 9; camPos.set(P.x - Math.sin(P.yaw) * 7, P.y + 3, P.z - Math.cos(P.yaw) * 7); camLook.set(P.x, P.y + 3, P.z);
}
function skipFinale() { if (state !== 'finale' || FIN.shown || FIN.t >= FIN.dur) return; FIN.t = FIN.dur; while (FIN.rung < FIN.hs.length) FIN.hs[FIN.rung++].beacon.forEach((b) => { b.visible = true; b.material.opacity = .85; }); } // a tap on the picture goes straight to the end of the shot
function openPortal() {
  const po = W.portal; po.open = true; po.g.visible = true; AU.play('open');
  const rid = rideId, wi = W;
  setTimeout(() => { if (state === 'play' && rid === rideId && W === wi && !transitioning) toast(t('allLit'), 3200); }, 5000);
}
// ---- where to go: each painting's named places, the nearest dark cottage and (once open) the golden frame. Pick one and the arrow points there until he arrives.
const GO_PLACES = { starry: [['church', 'goChurch', '✝'], ['cypress', 'goCypress', '❦']], wheat: [['crossroads', 'goCross', '✣'], ['farm', 'goFarm', '⌂']], sunflowers: [['yellowhouse', 'goYellow', '⌂'], ['giant', 'goGiant', '✿']],
  rhone: [['bank', 'goBank', '≈'], ['promenade', 'goPromenade', '☾']], cafe: [['terrace', 'goTerrace', '☕'], ['tower', 'goTower', '♜'], ['street', 'goStreet', '↟']], almond: [['branch', 'goBranch', '❀'], ['farm', 'goFarm', '⌂']] };
function goList() {
  if (!W) return []; const list = [], sp = W.spots || {};
  if (W.portal.open) list.push({ id: 'portal', name: t('goPortal'), kind: t('goKindPortal'), ic: '▣', x: W.portal.x, z: W.portal.z });
  { let bd = 1e9, h0 = null; for (const h of W.houses) if (!h.lit) { const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < bd) { bd = d; h0 = h; } } if (h0) list.push({ id: 'house', name: t('goHouse'), kind: t('goKindHouse')(W.houses.filter((h) => !h.lit).length), ic: '⌂', x: h0.x, z: h0.z, live: true }); }
  for (const [key, label, ic] of GO_PLACES[W.p.id] || []) if (sp[key]) list.push({ id: key, name: t(label), kind: t('goKindPlace'), ic, x: sp[key][0], z: sp[key][1] });
  const at = W.shops.find((q) => q.def.builtin === 'gallery'); if (at) list.push({ id: 'atelier', name: at.def.name[lang] || at.def.name.zh, kind: t('goKindAtelier'), ic: '▦', x: at.stand.x, z: at.stand.z });
  return list;
}
function setGo(item) { W.go = item ? { id: item.id, x: item.x, z: item.z, name: item.name, live: item.live } : null; hc.goal = null; hide($('#goList')); if (item) { AU.play('orb'); toast(t('goSet')(item.name), 1500); } }
function drawGoList() {
  const box = $('#goItems'); if (!box) return; box.innerHTML = '';
  for (const it of goList()) { const d = Math.round(Math.hypot(it.x - P.x, it.z - P.z)), ang = Math.atan2(it.x - P.x, it.z - P.z) - P.yaw, b = document.createElement('button'); b.type = 'button'; b.className = 'go-item' + (W.go && W.go.id === it.id ? ' on' : '');
    b.innerHTML = `<span class="go-ic"></span><span class="go-t"><b></b><small></small></span><span class="go-d"><i style="transform:rotate(${(-ang * 180 / Math.PI).toFixed(0)}deg)">↑</i>${d} m</span>`;
    b.querySelector('.go-ic').textContent = it.ic; b.querySelector('b').textContent = it.name; b.querySelector('small').textContent = it.kind; b.addEventListener('click', (e) => { e.stopPropagation(); setGo(it); }); box.appendChild(b); }
  if (W.go) { const c = document.createElement('button'); c.type = 'button'; c.className = 'go-clear'; c.textContent = t('goAuto'); c.addEventListener('click', (e) => { e.stopPropagation(); setGo(null); }); box.appendChild(c); }
}
$('#btnGo')?.addEventListener('click', (e) => { e.stopPropagation(); const l = $('#goList'); if (l.classList.contains('hidden')) { drawGoList(); show(l); } else hide(l); });
$('#goList')?.addEventListener('click', () => hide($('#goList')));
function updateCompass() {
  let tx, tz, portal = false;
  if (W.go) { // a place he chose: the arrow goes there until he arrives (a dark cottage he chose follows the nearest one still dark)
    if (W.go.live) { const h0 = W.houses.filter((h) => !h.lit).sort((a, b2) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b2.x - P.x, b2.z - P.z))[0]; if (h0) { W.go.x = h0.x; W.go.z = h0.z; } else W.go = null; }
    if (W.go && Math.hypot(W.go.x - P.x, W.go.z - P.z) < (W.go.live ? 12 : 11)) { toast(t('goHere')(W.go.name), 1800); AU.play('secret'); W.go = null; hc.goal = null; }
  }
  if (W.go) { tx = W.go.x; tz = W.go.z; }
  else if (W.portal.open) { tx = W.portal.x; tz = W.portal.z; portal = true; }
  else if (W.houses.some((h) => !h.lit)) {
    const groundStar = (st) => st.alive && st.by - height(st.x, st.z) < 5;
    if (P.carry >= HOUSE_STARS || !W.starData.some(groundStar)) { let bd = 1e9; for (const h of W.houses) if (!h.lit) { const d = Math.hypot(h.x - P.x, h.z - P.z); if (d < bd) { bd = d; tx = h.x; tz = h.z; } } }
    else { let bd = 1e9; for (const st of W.starData) if (groundStar(st)) { const d = Math.hypot(st.x - P.x, st.z - P.z); if (d < bd) { bd = d; tx = st.x; tz = st.z; } } }
  }
  W.tgt = tx === undefined ? null : [tx, tz];
  { const left = W.houses.filter((h) => !h.lit).length, g = W.go ? t('goTo')(W.go.name) : portal ? t('goalPortal') : !left ? '' : P.carry >= P.cap ? t('goalFull') : P.carry >= HOUSE_STARS ? t('goalHouse')(left) : P.carry > 0 ? t('goalMore')(HOUSE_STARS - P.carry) : t('goalStar');
    if (hc.goal !== g) { hc.goal = g; const e = $('#goalLine'); e.textContent = g; e.classList.toggle('portal', portal); e.classList.remove('pulse'); void e.offsetWidth; if (g) e.classList.add('pulse'); } }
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
  burstPts = new THREE.Points(g, new THREE.PointsMaterial({ map: TX.glowY, size: .5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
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
  riderUniform.value.set(P.x, P.y, P.z);
  const r = rider; if (!r) return;
  r.lift = lerp(r.lift || 0, W && W.village && P.onGround ? ROAD_LIFT : 0, .2);
  if (P.walk && P.park) { r.g.position.set(P.park.x, P.park.y + r.lift, P.park.z); r.g.rotation.set(0, P.park.yaw, .1); r.g.visible = true; if (state !== 'shop') updateWalker(dt); return; } // the bicycle waits, leaning a little, where he got off
  r.g.position.set(P.x, P.y + r.lift, P.z);
  r.g.rotation.set(0, 0, 0); r.g.rotation.order = 'YXZ';
  r.g.rotation.y = P.yaw; r.g.rotation.x = P.pitch; r.g.rotation.z = P.roll;
  r.g.visible = !(P.hitT > 0 && Math.floor(time * 14) % 2 === 0);
  r.wb.rotation.x = P.wheel; r.wf.rotation.x = P.wheel;
  r.wb.children.forEach(() => {}); // noop
  r.wf.rotation.set(P.wheel, Math.PI / 2 - (input.steer || 0) * .3 * 0, 0);
  r.wb.rotation.set(P.wheel, Math.PI / 2, 0);
  if (r.g.userData.cranks) r.g.userData.cranks.rotation.x = -P.crank + Math.PI / 2;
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
    place(L.thigh, hip, knee); place(L.shin, knee, ped); L.foot.position.copy(ped); L.knee.position.copy(knee);
  }
  { // the body rides the pedal stroke: a small rise and sway with each push, shoulders turning into the bend
    const work = clamp(Math.abs(P.speed) / 14, 0, 1) * (P.onGround ? 1 : .3), st = clamp(input.steer || (input.keys.KeyA || input.keys.ArrowLeft ? -1 : input.keys.KeyD || input.keys.ArrowRight ? 1 : 0), -1, 1);
    const sway = r.model ? .4 : 1; // the sculpted rider holds real handlebars, so he rocks less
    r.body.position.y = (r.g.userData.bodyY || 0) + Math.abs(Math.sin(P.crank)) * .028 * work * sway; r.body.rotation.z = Math.sin(P.crank) * .035 * work * sway; r.body.rotation.y = lerp(r.body.rotation.y, -st * .16, .12);
    r.body.rotation.x = lerp(r.body.rotation.x, .05 * work + (P.flying ? -.12 : 0), .08);
  }
  // scarf
  r.scarf.forEach((s, k) => { s.position.set(Math.sin(time * 9 - k * .8) * .06 * k, 2.2 - k * .02 + Math.sin(time * 12 - k) * .05 * k, -.15 - k * .22 - (P.speed / 25) * k * .05); s.rotation.y = Math.sin(time * 8 - k) * .3; });
  if (r.model) riderIK(r);
  if (r.bike) { r.bike.wB.rotation.x = r.bike.wF.rotation.x = P.wheel; r.bike.crank.rotation.x = BIKE_MODEL.rightPedalAngle - P.crank - Math.PI; } // the right pedal is the one at P.crank + PI
  stepRibbons(r, dt);
  const faced = Math.sin(P.yaw) * (camera.position.x - P.x) + Math.cos(P.yaw) * (camera.position.z - P.z) > 1; // seen from the front, the stars over the basket would sit right on his face: they come down among the flowers and dim
  if (r.g.userData.stars) for (const s of r.g.userData.stars) { s.st.scale.setScalar(s.sz * (faced ? .5 : 1)); s.gl.material.opacity = faced ? .12 : .55; const y = s.y - (faced ? .3 : 0) + Math.sin(time * 2.2 + s.ph) * .03; s.st.position.y = y; s.gl.position.y = y; s.st.rotation.set(0, Math.sin(time * 1.3 + s.ph) * .6, Math.sin(time * .9 + s.ph) * .25); }
  // basket glow
  const bs = P.carry > 0 ? .8 + Math.min(P.carry, 12) * .12 : 0; r.bglow.scale.set(bs, bs, 1);
  // shadow
  const gy = height(P.x, P.z); r.sh.position.set(P.x, gy + ROAD_LIFT + .05, P.z); const hgt = P.y - gy; const ss = clamp(1 - hgt / 40, .2, 1); r.sh.scale.setScalar(ss * RIDER_SCALE); r.sh.material.opacity = .3 * ss;
  LIGHT.headPos.value.set(P.x + Math.sin(P.yaw) * 1.4, P.y + 2.3, P.z + Math.cos(P.yaw) * 1.4); LIGHT.headDir.value.set(Math.sin(P.yaw), -.34, Math.cos(P.yaw)).normalize(); LIGHT.headPower.value = 2.6;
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

// Coat tails, scarf and hat ribbons: at rest they hang; with speed they lift and stream out behind, rippling, and swing wide in a turn.
function stepRibbons(r, dt) {
  const tgt = clamp(Math.abs(P.speed) / 15, 0, 1) * (P.onGround ? 1 : 1.1);
  r.flow = lerp(r.flow ?? 0, state === 'menu' || state === 'over' ? .62 : tgt, clamp(dt * 2.5, 0, 1));
  r.swing = lerp(r.swing ?? 0, -P.roll * 2.2, clamp(dt * 3, 0, 1));
  const f = r.flow, sp = 1.5 + f * 1.6; // heavy cloth: about one slow roll a second at full speed, never a flutter
  r.clothPh = (r.clothPh || 0) + dt * sp; const ph0 = r.clothPh; // the wave runs on its own clock, so speeding up changes its pace smoothly instead of jumping
  for (const R of r.ribbons) {
    if (R.off) continue;
    for (let k = 0; k < R.n; k++) {
      const t = k / R.segs, L = R.len * t * (.72 + .28 * f), amp = t * R.len * R.wave * (.025 + .085 * f); // at rest the cloth gathers a little shorter
      const cz = R.az - L * (.22 + .78 * f) * (1 - (R.sag ?? .16) * .5);
      const cy = R.ay - L * ((1 - f) * (.9 - (R.sag ?? .16)) * R.droop + (R.sag ?? .16)) - Math.sin(t * Math.PI) * R.len * .07 * f + Math.sin(ph0 - t * 3.4 + R.ph) * amp;
      let cx = R.ax + R.side * L * (.1 + .32 * f) + Math.sign(R.side) * (1 - f) * Math.min(t * 3, 1) * R.w1 * .3 + Math.sin(ph0 * .73 - t * 2.6 + R.ph * 1.7) * amp * .7 + r.swing * t * t * R.len;
      if (R.clear) { const lim = R.clear * Math.min(t * 4, 1) * (1 - .5 * f); cx = R.side > 0 ? Math.max(cx, lim) : Math.min(cx, -lim); } // coat tails stay each on its own side of the back wheel
      const w = lerp(R.w0, R.w1, Math.sin(Math.min(t * 1.3, 1) * Math.PI / 2)) * (1 - smooth(.62, 1, t) * R.tip) * .5, tw = R.tilt + Math.sin(ph0 * .6 - t * 2.2 + R.ph) * .4 * t, dx = Math.cos(tw) * w, dy = Math.sin(tw) * w;
      const q = R.pos, i = k * 6; q[i] = cx - dx; q[i + 1] = cy - dy; q[i + 2] = cz; q[i + 3] = cx + dx; q[i + 4] = cy + dy; q[i + 5] = cz;
    }
    R.geo.attributes.position.needsUpdate = true; R.geo.computeVertexNormals();
  }
}

// How far the camera may sit from him along (dx, dz) before a wall, a tree or anything else solid comes between them. Houses are boxes,
// the rest are circles; whatever he is already standing inside (hugging a wall) is ignored. Never closer than 2.2 so he is not swallowed.
function camClear(px, pz, dx, dz, want) {
  const L = Math.hypot(dx, dz); if (L < 1e-4) return want; const ux = dx / L, uz = dz / L; let best = want;
  for (const c of W.colliders) {
    if (c.dyn) continue; const ox = px - c.x, oz = pz - c.z;
    if (c.box) { const [cs, sn, hw, hd] = c.box; if (Math.abs(ox) + Math.abs(oz) > (hw + hd) * 1.5 + want) continue;
      const lx = ox * cs - oz * sn, lz = ox * sn + oz * cs, vx = ux * cs - uz * sn, vz = ux * sn + uz * cs, ex = hw + .3, ez = hd + .3;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) continue;
      let t0 = 0, t1 = best, miss = false;
      for (const [o, v, e] of [[lx, vx, ex], [lz, vz, ez]]) { if (Math.abs(v) < 1e-6) { if (Math.abs(o) > e) miss = true; continue; } let a = (-e - o) / v, b = (e - o) / v; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
      if (!miss && t0 < t1) best = Math.min(best, t0 - .25);
    } else { if (c.r < .8 || c.r > 9) continue; const R = c.r + .3, b = ox * ux + oz * uz, cc = ox * ox + oz * oz - R * R; if (cc < 0 || b > 0) continue; const disc = b * b - cc; if (disc < 0) continue; const t = -b - Math.sqrt(disc); if (t < best) best = Math.min(best, t - .2); }
  }
  return Math.max(2.2, best);
}

function clearView() { // anyone between the lens and the rider steps out of the picture for that moment
  if (!W || !W.folk) return; const cx = camera.position.x, cz = camera.position.z, dx = P.x - cx, dz = P.z - cz, L2 = dx * dx + dz * dz || 1, on = state === 'play' && L2 < 400 && !TALK.n;
  for (const n of W.folk) { const p = n.g.position, k = clamp(((p.x - cx) * dx + (p.z - cz) * dz) / L2, 0, 1), d = Math.hypot(p.x - cx - dx * k, p.z - cz - dz * k), hide1 = on && (Math.hypot(p.x - cx, p.z - cz) < 3.4 || (k < .86 && d < 1.15)); if (hide1) { if (n.g.visible) { n.g.visible = false; n.aside = true; } } else if (n.aside) { n.g.visible = true; n.aside = false; } }
}
function updateCamera(dt) {
  if (state === 'finale') { finaleCamera(dt); return; }
  const fl = !P.onGround;
  const portrait = window.innerHeight > window.innerWidth;
  const back = (W && W.won && W.won.ride ? 17 : P.walk ? 5.4 : P.flying ? 9.5 : 6.2 + P.speed * .03) * (portrait ? 1.08 : 1), up = P.walk ? 3.1 : P.flying ? 3.8 : 2.5;
  if (window.__camOv) { const o = window.__camOv; camera.position.set(o[0], o[1], o[2]); camera.lookAt(o[3], o[4], o[5]); if (W) { W.sky.position.x = o[0]; W.sky.position.z = o[2]; } return; } // inspection camera for checking the art up close
  if (state === 'shop' && shopNow) {
    const sh = shopNow, k2 = clamp(dt * 2.5, 0, 1);
    camPos.lerp(tmpV.set(sh.stand.x + sh.out[0] * 1.6 + sh.out[1] * 5.2, sh.y + 2.7, sh.stand.z + sh.out[1] * 1.6 - sh.out[0] * 5.2), k2); camLook.lerp(tmpV.set(sh.door.x, sh.y + 3.1, sh.door.z), k2);
    camera.position.copy(camPos); camera.lookAt(camLook); W.sky.position.x = P.x; W.sky.position.z = P.z; return;
  }
  if (state === 'menu' && W) { // the title shot: he rides in the open part of the frame (to the right on a wide screen, below the title on a tall one) under a wide sky
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = fz, rz = -fx /* (rx, rz) points to his left */, side = portrait ? .6 : 3.3, bk = portrait ? 9.5 : 7.4; let tx = P.x - fx * bk + rx * side, tz = P.z - fz * bk + rz * side;
    const ok = camClear(P.x, P.z, tx - P.x, tz - P.z, Math.hypot(tx - P.x, tz - P.z)), dd = Math.hypot(tx - P.x, tz - P.z); tx = P.x + (tx - P.x) * ok / dd; tz = P.z + (tz - P.z) * ok / dd;
    const far = Math.hypot(camPos.x - tx, camPos.z - tz) > 14, k = far ? 1 : clamp(dt * 2.2, 0, 1); camPos.x = lerp(camPos.x, tx, k); camPos.z = lerp(camPos.z, tz, k); camPos.y = lerp(camPos.y, Math.max(P.y + (portrait ? 2.1 : 1.7), height(tx, tz) + 1.2), k); // coming from elsewhere, the shot is cut to, never flown to through the houses
    { const ex = camPos.x - P.x, ez = camPos.z - P.z, ed = Math.hypot(ex, ez), eo = ed > .01 ? camClear(P.x, P.z, ex, ez, ed) : ed; if (eo < ed) { camPos.x = P.x + ex * eo / ed; camPos.z = P.z + ez * eo / ed; } if (far) camLook.set(P.x + fx * 8 + rx * (portrait ? 0 : 2), P.y + (portrait ? .9 : 4.4), P.z + fz * 8 + rz * (portrait ? 0 : 2)); }
    camLook.lerp(tmpV.set(P.x + fx * 8 + rx * (portrait ? 0 : 2), P.y + (portrait ? .9 : 4.4), P.z + fz * 8 + rz * (portrait ? 0 : 2)), clamp(dt * 3, 0, 1)); camera.position.copy(camPos); camera.lookAt(camLook);
    { const f = portrait ? 76 : 56; if (Math.abs(camera.fov - f) > .05) { camera.fov = f; camera.updateProjectionMatrix(); } } W.sky.position.x = P.x; W.sky.position.z = P.z; return; }
  swingT += dt; const sw = swingT < 3 ? (1 - smooth(0, 3, swingT)) * Math.PI * .94 : 0, cy = P.yaw + sw, bk0 = back * (1 - .28 * Math.sin(Math.min(sw, Math.PI)));
  let tx = P.x - Math.sin(cy) * bk0, tz = P.z - Math.cos(cy) * bk0;
  if (sw > .01) { if (W) { const ok = camClear(P.x, P.z, tx - P.x, tz - P.z, bk0); if (ok < bk0) { tx = P.x + (tx - P.x) * ok / bk0; tz = P.z + (tz - P.z) * ok / bk0; } } camPos.set(tx, Math.max(P.y + 2.2, height(tx, tz) + 1.4), tz); camLook.set(P.x, P.y + 2.6, P.z); camera.position.copy(camPos); camera.lookAt(camLook); if (W) { W.sky.position.x = P.x; W.sky.position.z = P.z; } return; }
  let bk = bk0; if (W && P.y - height(P.x, P.z) < 14) { bk = camClear(P.x, P.z, tx - P.x, tz - P.z, bk0); if (bk < bk0) { tx = P.x + (tx - P.x) * bk / bk0; tz = P.z + (tz - P.z) * bk / bk0; } }
  let ty = P.y + up - (P.flying ? P.pitch * 6 : 0) + (bk0 - bk) * .3; // pulled in by a wall, the camera rises a little so he stays in view
  ty = Math.max(ty, height(tx, tz) + 1.5);
  const k = clamp(dt * (fl ? 3.5 : 9), 0, 1);
  camPos.x = lerp(camPos.x, tx, k); camPos.z = lerp(camPos.z, tz, k); camPos.y = lerp(camPos.y, ty, clamp(dt * 3, 0, 1));
  if (W && P.y - height(P.x, P.z) < 14) { const dx = camPos.x - P.x, dz = camPos.z - P.z, d = Math.hypot(dx, dz); if (d > .01) { const ok = camClear(P.x, P.z, dx, dz, d); if (ok < d) { camPos.x = P.x + dx * ok / d; camPos.z = P.z + dz * ok / d; } } } // the eased camera never cuts a corner through a wall
  camLook.lerp(tmpV.set(P.x + Math.sin(P.yaw) * 7, P.y + (P.walk ? 3.2 : P.flying ? 2.3 : 3.5), P.z + Math.cos(P.yaw) * 7), clamp(dt * 6, 0, 1));
  camera.position.copy(camPos); camera.lookAt(camLook);
  { const base = window.innerHeight > window.innerWidth ? 74 : 58, f = base + clamp(Math.abs(P.speed) / 24, 0, 1) * (P.flying ? 6 : 4); if (Math.abs(camera.fov - f) > .05) { camera.fov = lerp(camera.fov, f, clamp(dt * 2.2, 0, 1)); camera.updateProjectionMatrix(); }
    camera.rotateZ(-P.roll * .09); }
  if (W) { W.sky.position.x = P.x; W.sky.position.z = P.z; }
}

// ------------------------------------------------------------------ loop + adaptive quality
// Quality steps down only when that really buys smoothness. Each step is a trial: if the next window is not clearly
// smoother, the device is simply capped (30 Hz screens, phones in low-power mode) and the picture is put back for good.
// Resolution goes first: bloom and the other passes cost per pixel too, so if fewer pixels buy nothing, switching them off would not either.
const QUALITY = { acc: 0, n: 0, skip: 1.5, base: 0, undo: null, done: false, step: 0 };
function setPixelRatio(v) { pixelRatio = v; renderer.setPixelRatio(v); onResize(); }
function qualityStep() { // returns how to undo it, or null when nothing is left to give up
  const Q = QUALITY, pr = pixelRatio, po = post.on;
  while (Q.step < 3) {
    const k = Q.step++;
    if (k === 0 && pr > 1.05) { setPixelRatio(Math.max(1, pr * .75)); return () => setPixelRatio(pr); }
    if (k === 1 && pr > .85) { setPixelRatio(.8); return () => setPixelRatio(pr); }
    if (k === 2 && po) { post.on = false; return () => { post.on = po; }; }
  }
  return null;
}
function watchQuality(raw) {
  const Q = QUALITY; if (Q.done) return;
  Q.long = raw > .25 ? (Q.long || 0) + 1 : 0;
  if (state !== 'play' || transitioning || (Q.long > 0 && Q.long < 4)) { Q.acc = 0; Q.n = 0; Q.skip = 1.5; return; } // loading hitches and pauses say nothing about speed; a run of long frames does
  raw = Math.min(raw, .5);
  if (Q.skip > 0) { Q.skip -= raw; return; }
  Q.acc += raw; Q.n++;
  if (Q.acc < 2.5) return;
  const avg = Q.acc / Q.n; Q.acc = 0; Q.n = 0; Q.skip = .6;
  if (Q.undo) { // judge the last step
    if (avg > Q.base * .88) { Q.undo(); Q.undo = null; Q.done = true; return; }
    Q.undo = null;
  }
  if (avg > 1 / 38) { Q.base = avg; Q.undo = qualityStep(); if (!Q.undo) Q.done = true; }
}

// ------------------------------------------------------------------ Théo's gallery: a room to walk through, the paintings hung in gilt frames; step up to one and walk into it
// (Theo van Gogh, his brother, was an art dealer. The room borrows the palette of "The Bedroom": lilac walls, red-brown boards.)
const GAL = { g: null, on: false, x: 0, z: 0, yaw: 0, speed: 0, spots: [], near: null, L: 50, Wd: 16, H: 8.5, fog: null, cards: [] };
function galleryCard(i, locked) { // the little label under each frame, in the current language
  const p = PAINTINGS[i], cv = mkCanvas(512, 160), c = cv.getContext('2d'); c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, 512, 160); c.strokeStyle = '#b98634'; c.lineWidth = 6; c.strokeRect(5, 5, 502, 150);
  c.fillStyle = '#1b1c3a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 ${lang === 'zh' ? 54 : 44}px "Songti SC", "Noto Serif SC", "Playfair Display", Georgia, serif`; let nm = p.title[lang]; while (c.measureText(nm).width > 470) { c.font = c.font.replace(/(\d+)px/, (m, n) => (n - 4) + 'px'); } c.fillText(nm, 256, 62);
  const [n, tot] = loreCount(p.id); c.fillStyle = '#8a5a12'; c.font = 'italic 500 34px "Playfair Display", Georgia, serif'; c.fillText(locked ? `${p.year} · ${t('galLockedShort')}` : `${p.year} · ${t('loreKicker')} ${n}/${tot}`, 256, 118);
  return cv;
}
function buildGallery3D() {
  const keep = rs, g = new THREE.Group(), L = GAL.L, Wd = GAL.Wd, H = GAL.H, basic = (map, extra = {}) => new THREE.MeshBasicMaterial({ map, ...extra });
  const planks = (() => { rs = 4411; const cv = mkCanvas(512, 512), c = cv.getContext('2d'); c.fillStyle = '#8a4a2a'; c.fillRect(0, 0, 512, 512); c.lineCap = 'round';
    for (let k = 0; k < 900; k++) brush(c, rr(0, 512), rr(0, 512), rr(-.06, .06) + Math.PI / 2, rr(40, 120), rr(5, 11), pick(['#9a5632', '#7a3f24', '#a8663a', '#6b3520', '#b5723f', '#8f4c2c']));
    c.strokeStyle = 'rgba(40,18,8,.55)'; c.lineWidth = 3; for (let x = 0; x <= 512; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 512); c.stroke(); } const t = texFrom(cv, 1); t.repeat.set(Wd / 8, L / 8); return t; })();
  const plaster = (rep) => { rs = 5527; const cv = mkCanvas(512, 512), c = cv.getContext('2d'); c.fillStyle = '#9fb0d8'; c.fillRect(0, 0, 512, 512); c.lineCap = 'round';
    for (let k = 0; k < 1100; k++) brush(c, rr(0, 512), rr(0, 512), rr(-.5, .5), rr(18, 46), rr(5, 10), pick(['#aebde2', '#8fa2cf', '#b9c6e8', '#8698c6', '#a6b4dc', '#96a8d4']));
    const gr = c.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, 'rgba(20,20,60,.28)'); gr.addColorStop(.35, 'rgba(20,20,60,0)'); gr.addColorStop(.72, 'rgba(20,20,60,0)'); gr.addColorStop(.74, 'rgba(30,60,70,.55)'); gr.addColorStop(1, 'rgba(22,48,58,.7)'); c.fillStyle = gr; c.fillRect(0, 0, 512, 512); // shade under the ceiling, a darker dado below
    c.fillStyle = '#3a2416'; c.fillRect(0, 372, 512, 7); c.fillRect(0, 498, 512, 14); const t = texFrom(cv, 1); t.repeat.set(rep, 1); return t; };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(Wd, L), basic(planks)); floor.rotation.x = -Math.PI / 2; g.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(Wd, L), new THREE.MeshBasicMaterial({ color: '#d9cfae' })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  const wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, H), basic(plaster(w / 9))); m.position.set(x, H / 2, z); m.rotation.y = ry; g.add(m); };
  wall(L, -Wd / 2, 0, Math.PI / 2); wall(L, Wd / 2, 0, -Math.PI / 2); wall(Wd, 0, L / 2, Math.PI); wall(Wd, 0, -L / 2, 0);
  const gold = basic(TX.gold), dark = new THREE.MeshBasicMaterial({ color: '#2a1a10' }), glowT = (() => { const cv = mkCanvas(128, 128), c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(255,236,170,.55)'); gr.addColorStop(1, 'rgba(255,236,170,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return texFrom(cv); })();
  GAL.spots = []; GAL.cards = [];
  const hang = (i, x, z, ry) => { // one painting: a pool of light on the wall, the canvas, four gilt bars, a card below
    const rec = paintImgs[i], asp = rec.ok ? rec.img.naturalWidth / rec.img.naturalHeight : 1.26, ph = asp > 1.1 ? 3.5 : 4.3, pw = Math.min(5.6, ph * asp), hgt = pw / asp, o = new THREE.Group(); o.position.set(x, 4.25, z); o.rotation.y = ry;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(pw * 2.3, hgt * 2.4), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false })); gl.position.z = .02; o.add(gl);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(pw, hgt), new THREE.MeshBasicMaterial({ map: galleryArtTex(i), color: '#ffffff' })); art.position.z = .14; art.userData.real = rec.ok; o.add(art);
    const fw = .34; for (const [bx, by, bw, bh] of [[0, hgt / 2 + fw / 2, pw + fw * 2, fw], [0, -hgt / 2 - fw / 2, pw + fw * 2, fw], [-pw / 2 - fw / 2, 0, fw, hgt], [pw / 2 + fw / 2, 0, fw, hgt]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .3), gold); b.position.set(bx, by, .15); o.add(b); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(pw + fw * 2 + .16, hgt + fw * 2 + .16), dark); back.position.z = .05; o.add(back);
    const card = new THREE.Mesh(new THREE.PlaneGeometry(2.3, .72), new THREE.MeshBasicMaterial({ map: texFrom(galleryCard(i, false)) })); card.position.set(0, -hgt / 2 - fw - .75, .08); o.add(card);
    g.add(o); const nx = Math.sin(ry), nz = Math.cos(ry); GAL.spots.push({ i, x: x + nx * 2.6, z: z + nz * 2.6, face: Math.atan2(-nx, -nz), art, card }); };
  const zs = [-L / 2 + 13, -L / 2 + 25, -L / 2 + 37];
  [0, 2, 4].forEach((i, k) => hang(i, -Wd / 2 + .02, zs[k], Math.PI / 2)); [1, 3, 5].forEach((i, k) => hang(i, Wd / 2 - .02, zs[k], -Math.PI / 2));
  { // the far wall: an empty gilt frame for the paintings still to come
    const o = new THREE.Group(); o.position.set(0, 4.3, L / 2 - .02); o.rotation.y = Math.PI; const pw = 4.6, hgt = 3.6, fw = .34;
    const cv = mkCanvas(256, 200), c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 0, 200); gr.addColorStop(0, '#0d1a45'); gr.addColorStop(1, '#2a3a74'); c.fillStyle = gr; c.fillRect(0, 0, 256, 200); const sg = c.createRadialGradient(128, 110, 4, 128, 110, 70); sg.addColorStop(0, '#ffe9a0'); sg.addColorStop(.25, '#f0c860'); sg.addColorStop(1, 'rgba(240,200,96,0)'); c.fillStyle = sg; c.fillRect(0, 0, 256, 200);
    const art = new THREE.Mesh(new THREE.PlaneGeometry(pw, hgt), basic(texFrom(cv))); art.position.z = .14; o.add(art);
    for (const [bx, by, bw, bh] of [[0, hgt / 2 + fw / 2, pw + fw * 2, fw], [0, -hgt / 2 - fw / 2, pw + fw * 2, fw], [-pw / 2 - fw / 2, 0, fw, hgt], [pw / 2 + fw / 2, 0, fw, hgt]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .3), gold); b.position.set(bx, by, .15); o.add(b); } g.add(o); }
  { // the way out: a door with the evening behind it; two benches down the middle of the room
    const door = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5.6), new THREE.MeshBasicMaterial({ color: '#ffd98a' })); door.position.set(0, 2.8, -L / 2 + .03); g.add(door);
    for (const [bx, by, bw, bh] of [[0, 5.75, 3.9, .34], [-1.78, 2.8, .34, 5.6], [1.78, 2.8, .34, 5.6]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, .3), new THREE.MeshBasicMaterial({ color: '#7fa08a' })); b.position.set(bx, by, -L / 2 + .15); g.add(b); }
    const woodT = texFrom(strokeTile(['#c79a3e', '#b5862f', '#d8ad55', '#a87726', '#e0bb66'], 260, 128, 0, .12, [18, 40], [4, 8], 77), 1), woodDT = texFrom(strokeTile(['#6a4420', '#7a5228', '#5a3818', '#86602e'], 260, 128, 0, .12, [18, 40], [4, 8], 78), 1);
    const wood = new THREE.MeshBasicMaterial({ map: woodT }), woodD = new THREE.MeshBasicMaterial({ map: woodDT });
    for (let bz = -L / 2 + 5; bz < L / 2; bz += 8) { const beam = new THREE.Mesh(new THREE.BoxGeometry(Wd, .45, .6), woodD); beam.position.set(0, H - .22, bz); g.add(beam); } // beams across the ceiling
    const lampT = (() => { const cv = mkCanvas(128, 128), c = cv.getContext('2d'), gr = c.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,244,200,1)'); gr.addColorStop(.18, 'rgba(255,224,140,.75)'); gr.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, 128, 128); return texFrom(cv); })();
    for (let bz = -L / 2 + 9; bz < L / 2; bz += 12) { const rod = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.5, .08), woodD); rod.position.set(0, H - .95, bz); g.add(rod); // a hanging lamp between the beams
      const bulb = new THREE.Sprite(new THREE.SpriteMaterial({ map: lampT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); bulb.scale.set(3.4, 3.4, 1); bulb.position.set(0, H - 1.8, bz); g.add(bulb);
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: lampT, transparent: true, depthWrite: false, opacity: .28, blending: THREE.AdditiveBlending })); pool.rotation.x = -Math.PI / 2; pool.position.set(0, .03, bz); g.add(pool); }
    { const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, L - 14), new THREE.MeshBasicMaterial({ map: texFrom(strokeTile(['#3a4f9a', '#2f437f', '#4459a6', '#28386c', '#35488c'], 420, 256, 1.2, 1.4, [10, 26], [4, 7], 79), 1) })); rug.material.map.repeat.set(1, 6); rug.rotation.x = -Math.PI / 2; rug.position.set(0, .02, 1); g.add(rug); } // a long blue runner down the room
    for (const bz of [-L / 2 + 19, -L / 2 + 31]) { const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, .22, 4.4), wood); seat.position.set(0, 1.0, bz); g.add(seat); for (const lz of [-1.9, 1.9]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, .22), woodD); leg.position.set(0, .5, bz + lz); g.add(leg); } } }
  g.add(new THREE.HemisphereLight('#fff2d6', '#8a6a58', 1.5)); // for Vincent himself: the room is painted, he is lit
  g.traverse((o) => { o.userData.noPaint = true; }); g.visible = false; scene.add(g); GAL.g = g; rs = keep;
}
// visitors in Théo's gallery: a few townsfolk who stroll along their own wall, stop before a painting a while, sometimes point,
// glance at Vincent when he comes close, and wait for him rather than walk through him
function buildGalleryFolk() {
  const rr = (a, b) => a + Math.random() * (b - a); // off the painting's own random stream, like the townsfolk's cloth
  const kinds = ['woman', 'man', 'farmer', 'kid', 'woman'].filter((k) => npcKit[k]).slice(0, isMobile ? 3 : 5); if (!kinds.length) return false;
  const plain = new Map(), blobGeo = new THREE.CircleGeometry(.66, 18), blobMat = new THREE.MeshBasicMaterial({ map: softShade(), transparent: true, opacity: .6, depthWrite: false });
  GAL.folk = kinds.map((k, j) => {
    const { g, arms, legs } = npcFromModel(k), child = k === 'kid'; g.scale.setScalar(NPC_S * (child ? .62 : .95 + j * .025));
    g.traverse((o) => { if (o.isSkinnedMesh) { const mp = o.material.map; if (!plain.has(mp)) plain.set(mp, new THREE.MeshLambertMaterial({ map: mp, emissive: '#ffffff', emissiveMap: mp, emissiveIntensity: .22 })); o.material = plain.get(mp); } o.userData.noPaint = true; }); // the room is not painted in: they wear their colours from the start
    const shd = new THREE.Mesh(blobGeo, blobMat); shd.rotation.x = -Math.PI / 2; shd.position.y = .03 / g.scale.y; g.add(shd);
    const side = j % 2 ? 1 : -1, spots = GAL.spots.filter((q) => Math.sign(q.x) === side), at = spots[j % spots.length], off = (j < 2 ? 1 : -1) * rr(1, 1.5);
    const n = { g, arms, legs, side, spots, at, off, x: side * (GAL.Wd / 2 - 3.4), z: at.z + off, mode: 'look', t: rr(3, 12), ph: rr(0, TAU), point: 0, pace: 0, glance: 0 };
    g.position.set(n.x, 0, n.z); g.rotation.y = side * Math.PI / 2; GAL.g.add(g); return n; });
  return true;
}
function updateGalleryFolk(dt, tm) {
  const rr = (a, b) => a + Math.random() * (b - a), rnd = Math.random, pick = (a) => a[(Math.random() * a.length) | 0];
  if (!GAL.folk) return;
  for (const n of GAL.folk) {
    const dx = GAL.x - n.x, dz = GAL.z - n.z, dv = Math.hypot(dx, dz); n.t -= dt;
    let want = n.side * Math.PI / 2; // facing their wall
    if (n.mode === 'look') {
      n.pace = lerp(n.pace, 0, clamp(dt * 5, 0, 1));
      if (n.t <= 0) { const others = n.spots.filter((q) => q !== n.at); n.at = pick(others.length ? others : n.spots); const taken = GAL.folk.filter((o) => o !== n && o.at === n.at).map((o) => Math.sign(o.off)); n.off = (taken.includes(1) ? -1 : taken.includes(-1) ? 1 : rnd() < .5 ? 1 : -1) * rr(1, 1.5); if (taken.length > 1) n.at = n.at === others[0] ? others[1] || n.at : others[0] || n.at; n.mode = 'walk'; } // two to a painting at most, one each side
      else if (n.point <= 0 && rnd() < dt / 9) n.point = 2.2; // something in the picture catches their eye: they point it out
      if (dv < 2.6) n.glance = Math.min(1, n.glance + dt * 2); else n.glance = Math.max(0, n.glance - dt);
      if (n.glance > .3) want = Math.atan2(dx, dz) * .55 + want * .45;
    } else { // walking along the wall to the next painting; Vincent in the way: wait for him
      const tz = n.at.z + n.off, gz = tz - n.z, dir = Math.sign(gz), blocked = (dv < 2 && Math.sign(dz) === dir && Math.abs(dx) < 1.4) || GAL.folk.some((o, oi) => o !== n && o.side === n.side && Math.sign(o.z - n.z) === dir && Math.abs(o.z - n.z) < 1.1 && (o.mode === 'look' || oi < GAL.folk.indexOf(n)));
      n.wait = blocked ? (n.wait || 0) + dt : 0; if (n.wait > 2.5) { n.wait = 0; n.mode = 'look'; n.t = rr(4, 8); continue; } // someone is in the way for long: stop and look from here instead
      n.pace = lerp(n.pace, blocked ? 0 : 1, clamp(dt * 4, 0, 1)); n.z += dir * Math.min(Math.abs(gz), 1.9 * n.pace * dt); want = dir > 0 ? 0 : Math.PI;
      if (Math.abs(gz) < .05) { n.mode = 'look'; n.t = rr(7, 16); }
    }
    let da = want - n.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); n.g.rotation.y += da * clamp(dt * 4, 0, 1);
    n.ph += dt * 4.6 * n.pace; const sw = Math.sin(n.ph) * n.pace, idle = Math.sin(tm * 1.3 + n.ph) * (1 - n.pace);
    n.g.position.set(n.x, Math.abs(sw) * .035 * NPC_S, n.z); n.g.rotation.z = n.legs ? sw * .022 + idle * .012 : sw * .035 + idle * .015;
    if (n.legs) { n.legs[0].rotation.x = sw * .55; n.legs[1].rotation.x = -sw * .55; }
    n.arms[0].rotation.x = -sw * .42 + (1 - n.pace) * .12; // at rest the hands come together in front, the way people stand before a picture
    if (n.point > 0) { n.point -= dt; const e = Math.min(1, n.point * 2, (2.2 - n.point) * 3); n.arms[1].rotation.x = -1.25 * e; } else n.arms[1].rotation.x = sw * .42 + (1 - n.pace) * .12;
  }
}
function galleryArtTex(i) { // the painting itself, or the game's own painterly stand-in while the real one has not arrived
  const rec = paintImgs[i], tx = rec.ok ? new THREE.Texture(rec.img) : texFrom(proceduralSkyCanvas(PAINTINGS[i], 3 + i)); tx.colorSpace = THREE.SRGBColorSpace; tx.needsUpdate = true; return tx; }
function refreshGalleryCards() { if (!GAL.g) return; GAL.near = null; /* the prompt before him is worked out again with the new locks */ const un = store.get('unlocked', []); for (const sp of GAL.spots) {
    if (!sp.art.userData.real && paintImgs[sp.i].ok) { sp.art.material.map?.dispose(); sp.art.material.map = galleryArtTex(sp.i); sp.art.material.needsUpdate = true; sp.art.userData.real = true; } /* a painting that arrived late takes its place in the frame */ const locked = !canStartPainting(sp.i, un); sp.locked = locked; sp.paid = paid(sp.i); sp.art.material.color.set(locked ? '#56566a' : '#ffffff'); sp.card.material.map.dispose(); sp.card.material.map = texFrom(galleryCard(sp.i, locked)); sp.card.material.needsUpdate = true; } }
async function enterGallery(from) {
  from = from === 'ride' ? 'ride' : 'menu'; if (state !== (from === 'ride' ? 'shop' : 'menu') || GAL.busy) return; GAL.busy = true; AU.init(); const btn = $('#btnGalleryWalk'); if (btn) { btn.textContent = t('galLoading'); btn.classList.add('busy'); }
  const w = await loadWalker(); if (w) await Promise.race([Promise.all(paintImgs.map((r) => r.p)), new Promise((r) => setTimeout(r, 6000))]);
  GAL.busy = false; if (btn) { btn.textContent = t('galleryWalk'); btn.classList.remove('busy'); }
  if (!w) { toast(t('galFail'), 2400); return; } // the loader gave up (it has its own time limit): the next press starts a fresh download
  if (from === 'menu' ? (state !== 'menu' || document.querySelector('.modal:not(.hidden)')) : (state !== 'shop' || shopPhase !== 'open')) return; // he did something else while waiting: do not walk off behind it
  hide($('#goList')); GAL.from = from; if (from === 'ride') { hide($('#shop')); $('#shopBody').innerHTML = ''; shopPhase = ''; if (walker) walker.g.visible = false; if (vincent) vincent.g.visible = false; playUI.forEach(hide); }
  if (!GAL.g) buildGallery3D(); if (GAL.folk && GAL.folk.length < ['woman', 'man', 'farmer', 'kid', 'woman'].filter((k) => npcKit[k]).slice(0, isMobile ? 3 : 5).length) { for (const n of GAL.folk) GAL.g.remove(n.g); GAL.folk = null; } if (!GAL.folk) buildGalleryFolk(); // models that arrived late join the room refreshGalleryCards();
  state = 'gallery'; GAL.on = true; if (GAL.from === 'menu') hide(el.menu); GAL.x = 0; GAL.z = -GAL.L / 2 + 4; GAL.yaw = 0; GAL.speed = 0; GAL.near = null;
  if (W) W.group.visible = false; if (rider) { rider.g.visible = false; if (rider.sh) rider.sh.visible = false; }
  GAL.fog = scene.fog; scene.fog = null; renderer.setClearColor('#120e18'); GAL.g.visible = true; w.g.visible = true; w.amp = 0;
  [joyZone, joyBase, $('#galBack'), $('#galTitle')].forEach(show); joyRest(); camPos.set(0, 3, GAL.z - 5); camLook.set(0, 2.4, GAL.z);
  coach.say('gal', t('galHint'), 5200);
}
function leaveGallery(to) { // to: undefined = back to the menu, a number = into that painting
  if (state !== 'gallery') return; GAL.on = false; GAL.g.visible = false; if (walker) walker.g.visible = false; scene.fog = GAL.fog; if (W) W.group.visible = true; if (rider) { rider.g.visible = true; if (rider.sh) rider.sh.visible = true; }
  [joyZone, joyBase, $('#galBack'), $('#galTitle'), $('#galPrompt')].forEach(hide); GAL.near = null; coach.hide(); input.steer = 0; input.throttle = 0;
  if (GAL.from === 'ride') { // back out through the atelier into the same ride: to where he left the bicycle, or on into another painting
    state = 'play'; shopNow = null; shopNear = null; playUI.forEach(show); joyRest(); if (walker) walker.g.visible = !!P.walk; riderOnBike(!P.walk); clock.getDelta();
    if (to !== undefined && to !== W.i) { flashEl(); saveRideWorld(); worldIdx = worldIdx - (worldIdx % NZ) + to; worldsCrossed++; loadWorld(worldIdx); restoreRideWorld(); playIntro(W.i); }
    return; }
  state = 'menu'; if (to === undefined) { toMenu(); return; }
  flashEl(); startGame(to);
}
// a painting left through the atelier keeps its evening: the cottages he lit stay lit and the starlight he took stays taken, for the rest of this ride
const RIDE_WORLDS = { rid: -1, by: {}, paid: new Set() };
function saveRideWorld() { if (!W) return; if (RIDE_WORLDS.rid !== rideId) { RIDE_WORLDS.rid = rideId; RIDE_WORLDS.by = {}; RIDE_WORLDS.paid = new Set(); } RIDE_WORLDS.by[worldIdx] = { lit: W.houses.map((h) => h.lit), stars: W.starData.map((st) => st.alive), rings: W.rings.map((r) => r.done), constNext: W.won ? W.won.starNext : 0, portal: !!W.portal.open }; } // what this evening has already given: lit cottages, starlight taken, rings flown through, stars of the constellation joined
function restoreRideWorld() { const sv = RIDE_WORLDS.rid === rideId && RIDE_WORLDS.by[worldIdx]; if (!sv) return; const pa = W.stars.geometry.attributes.position;
  W.houses.forEach((h, k) => { if (sv.lit[k]) setHouseLit(h, true); }); W.starData.forEach((st, k) => { if (sv.stars[k] === false && !st.gone) { st.alive = false; pa.setXYZ(k, 0, -999, 0); } }); pa.needsUpdate = true;
  (sv.rings || []).forEach((d, k) => { const r = W.rings[k]; if (d && r) { r.done = true; r.hal.visible = false; } });
  if (W.won && sv.constNext) { const won = W.won; won.starNext = Math.min(sv.constNext, won.stars.length); won.stars.forEach((st, k) => { st.lit = k < won.starNext; }); if (won.lines) { const la = won.lines.geometry.attributes.position; won.stars.forEach((st, k) => la.setXYZ(k, st.s.position.x, st.s.position.y, st.s.position.z)); la.needsUpdate = true; won.lines.geometry.setDrawRange(0, won.starNext); } }
  if (W.houses.length && W.houses.every((h) => h.lit)) { PAINT.complete = true; openPortal(); W.portalArmed = false; } updateHUD(true); }
function flashEl() { const f = el.flash; if (!f) return; f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 520); } // the same warm flash as riding through a golden frame
function galleryAct() { const sp = GAL.near; if (!sp || state !== 'gallery' || FULL.ctx) return; if (sp.paid) { openPay({ from: 'gallery', next: sp.i, onUnlock: () => { refreshGalleryCards(); if (state === 'gallery') { AU.play('portal'); leaveGallery(sp.i); } } }); return; } if (sp.locked) { toast(t('galLocked')(PAINTINGS[sp.i - 1].title[lang]), 2200); return; } AU.play('portal'); leaveGallery(sp.i); }
function updateGallery3D(dt) {
  const w = walker; if (!w) return; let steer = input.steer, thr = input.throttle; const k = input.keys;
  if (k.KeyA || k.ArrowLeft) steer = -1; if (k.KeyD || k.ArrowRight) steer = 1; if (k.KeyW || k.ArrowUp) thr = 1; if (k.KeyS || k.ArrowDown) thr = -1;
  const target = thr > 0 ? (1.8 + thr * 3.2) * WALK_S : thr < -.25 ? thr * 1.8 * WALK_S : 0; GAL.speed = lerp(GAL.speed, target, clamp(dt * 7, 0, 1)); GAL.yaw -= steer * dt * 2.3;
  const hx = GAL.Wd / 2 - 1.1, hz = GAL.L / 2 - 1.1; GAL.x = clamp(GAL.x + Math.sin(GAL.yaw) * GAL.speed * dt, -hx, hx); GAL.z = clamp(GAL.z + Math.cos(GAL.yaw) * GAL.speed * dt, -hz, hz);
  for (const bz of [-GAL.L / 2 + 19, -GAL.L / 2 + 31]) if (Math.abs(GAL.x) < 1.35 && Math.abs(GAL.z - bz) < 2.8) GAL.x = Math.sign(GAL.x || 1) * 1.35; // round the benches
  for (const n of GAL.folk || []) { const ex = GAL.x - n.x, ez = GAL.z - n.z, d = Math.hypot(ex, ez), r = .85; if (d < r && d > 1e-4) { GAL.x = n.x + ex / d * r; GAL.z = n.z + ez / d * r; } } // round the visitors, never through them
  updateGalleryFolk(dt, clock.elapsedTime);
  const sp = Math.abs(GAL.speed); w.amp = lerp(w.amp, clamp(sp / (1.6 * WALK_S), 0, 1), clamp(dt * 9, 0, 1)); w.run = lerp(w.run || 0, clamp((sp / WALK_S - 3.4) / 2, 0, 1), clamp(dt * 5, 0, 1)); walkStep(w, sp, dt, w.run || 0, Math.sign(GAL.speed || 1));
  poseWalker(w, w.ph, w.amp, w.run, 0); w.g.position.set(GAL.x, WALK_MODEL.sole, GAL.z); w.g.rotation.y = GAL.yaw;
  // camera: behind him, kept inside the room
  const portrait = window.innerHeight > window.innerWidth, back = portrait ? 6.4 : 5.8, cx = clamp(GAL.x - Math.sin(GAL.yaw) * back, -GAL.Wd / 2 + .6, GAL.Wd / 2 - .6), cz = clamp(GAL.z - Math.cos(GAL.yaw) * back, -GAL.L / 2 + .6, GAL.L / 2 - .6), kk = clamp(dt * 6, 0, 1);
  camPos.x = lerp(camPos.x, cx, kk); camPos.z = lerp(camPos.z, cz, kk); camPos.y = lerp(camPos.y, 3.9, kk); camLook.lerp(tmpV.set(GAL.x + Math.sin(GAL.yaw) * 5, 3.4, GAL.z + Math.cos(GAL.yaw) * 5), clamp(dt * 6, 0, 1)); camera.position.copy(camPos); camera.lookAt(camLook);
  { const f = portrait ? 74 : 58; if (Math.abs(camera.fov - f) > .05) { camera.fov = f; camera.updateProjectionMatrix(); } }
  // which painting is he standing before? the door at the near end leads out
  let near = null, bd = 3.4 * 3.4; for (const s of GAL.spots) { const d2 = (s.x - GAL.x) ** 2 + (s.z - GAL.z) ** 2; if (d2 < bd) { bd = d2; near = s; } }
  if (near !== GAL.near) { GAL.near = near; const b = $('#galPrompt'); if (near) { b.textContent = near.paid ? t('galPaid')(PAINTINGS[near.i].title[lang]) : near.locked ? t('galLocked')(PAINTINGS[near.i - 1].title[lang]) : t('galEnter')(PAINTINGS[near.i].title[lang]); b.classList.toggle('locked', !!(near.locked || near.paid)); show(b); } else hide(b); }
  GAL.t = (GAL.t || 0) + dt; if (GAL.t > 1) { GAL.t = 0; if (GAL.spots.some((q) => !q.art.userData.real && paintImgs[q.i].ok)) refreshGalleryCards(); }
  if (GAL.z < -GAL.L / 2 + 1.6 && Math.abs(GAL.x) < 1.6 && thr < -.2) leaveGallery();
}
$('#btnGalleryWalk')?.addEventListener('click', () => enterGallery('menu'));
$('#galBack')?.addEventListener('click', () => leaveGallery());
$('#galPrompt')?.addEventListener('click', galleryAct);

function loop() {
  const raw = clock.getDelta(), dt = Math.min(raw, .05);
  if (state !== 'paused' && state !== 'loading') update(dt);
  renderFrame();
  if (W && (state === 'play' || state === 'menu' || state === 'gallery' || state === 'finale')) AU.tick(W.p, state === 'play'); else AU.hush();
  if (bigMap.open && state !== 'play') bigMap.hide();
  watchQuality(raw);
  requestAnimationFrame(loop);
}

// ------------------------------------------------------------------ boot
let bootDeadline = 0;
async function boot() {
  applyLang(); refreshSound(); paintImgs[0].load(); // only what the menu shows is fetched first: figures, carriage and the other paintings follow once it is up
  buildSharedTextures(); initPaint(); initLight(); initPost(); initBurst(); initFlyers(); // everything that needs no picture is made while the pictures are still on their way, and each sheet is worked up as it lands
  { // the loading line fills as the painted textures arrive; a slow connection gets time to finish rather than a half-painted world
    let closed = false; const work = (rec, build) => rec.p.then(() => { if (!closed) build(rec); }); // a sheet that lands after the menu is left out for good: the maps are laid out with the sheets we have, and must come out the same all session
    const sheets = [work(atlas, buildAtlasTextures), work(atlas2, buildAtlasTextures), work(sprImg, buildPaintedAssets), work(spr2Img, buildPaintedAssets)], parts = [...sheets, paintImgs[0].p], bar = document.querySelector('#loading .spin'); let got = 0;
    let last = performance.now(); const t0 = last;
    parts.forEach((q) => q.then(() => { got++; last = performance.now(); if (bar) bar.style.setProperty('--p', (got / parts.length * 100).toFixed(0) + '%'); }));
    let iv; const stalled = new Promise((r) => { iv = setInterval(() => { const now = performance.now(); if (now - last > 7000 || now - t0 > 25000) r(); }, 250); }); // one request that never answers must not hold the menu back
    await Promise.race([Promise.all(sheets), stalled]); closed = true; clearInterval(iv);
    bootDeadline = t0 + 25000;
  }
  await Promise.race([paintImgs[0].p, new Promise((r) => setTimeout(r, clamp(bootDeadline - performance.now(), 0, 4000)))]);
  loadWorld(0);
  state = 'menu'; buildLevels(); hide(el.loading); show(el.menu); fitMenu();
  clock.getDelta(); loop();
  // preload remaining paintings quietly
  const figures = loadNpcModels(); figures.then(() => { loadCarriage(); return Promise.all(paintImgs.map((r) => r.load())); }).then(() => buildGallery());
}
boot().catch((err) => { console.error(err); try { fatal(err); } catch (e) { /* the 2D link is now showing */ } });
window.__swc = { THREE, AU, FIN, dailyHouse, daily, LB, lbDone, lbLit, paintable, renderer, scene, P, post, PAINT, input, pct: () => paintPct(), get time() { return worldT; }, camera, completeWorld, finishRide, get state() { return state; }, get W() { return W; }, get rider() { return rider; }, get gal() { return GAL; }, get walker() { return walker; }, poseWalker, startGame, enterPortal, loadWorld: (i) => { worldIdx = i; loadWorld(i); playIntro(W.i); }, get score() { return score; }, get audio() { return { ctx: AU.ac && AU.ac.state, on: AU.on, silentTrack: unmute.el ? !unmute.el.paused : null }; } };
