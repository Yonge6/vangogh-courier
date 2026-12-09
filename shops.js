// 街上的店铺。每一项就是长街上的一间店：招牌、遮阳篷、橱窗，骑到门口可以下车进店。
// 换成别的品牌或 App：改 name / tag / img（店招图标）/ color，把 url 填成 H5 链接；appStore 填 App Store 的 id 会多一个下载按钮。
// rent: true 的店是招租位，店里显示一张招租卡。
// room 是店里的画（梵高风格的店内场景，中间留一面空墙放内容），招租位统一用 assets/shops/room-rent.jpg。
// hook / why / cta 是推荐语：hook 是门口一眼读完的一句（中文 20 字内），why 是进店后的三条理由，cta 是按钮。
// 写法：站在玩家这边，写“他什么时候用得上、用了得到什么”，不写功能清单；数字只当证据，放在理由里。
// （长度、条数由 scripts/check.mjs 检查；“站在玩家这边”机器判断不了，只能靠这条规则。）
// 外部店铺在隔离的小窗里打开，读不到游戏的存档。
// Shops on the long street: name / tag / img (sign icon) / color, an H5 `url` to open inside the game, `appStore` id for a
// download button, `rent: true` for an empty unit to let.
window.SHOPS = [
  { id: 'atelier', icon: '🎨', color: '#2f6fd0', builtin: 'gallery',
    name: { zh: '文森特画室', en: "Vincent's Atelier" }, tag: { zh: '翻开画册，看看每幅画背后的故事', en: 'Open the album: the story behind each painting' } },
  { id: 'noonfall', img: 'assets/shops/noonfall.png', color: '#c8553a', room: 'assets/shops/room-noonfall.jpg', url: 'https://noon.wonderelian.com/',
    name: { zh: 'NOONFALL 正午', en: 'NOONFALL' }, tag: { zh: '转动太阳，走进影子：一款安静的光影解谜游戏', en: 'Move the sun, walk the shadows: a quiet puzzle game' },
    hook: { zh: '喜欢这份安静？试试另一款光影游戏', en: 'Love the calm? Try another game made of light' },
    why: { zh: ['不用下载，点开就玩，睡前玩几座小岛正好', '拖一下太阳，影子就变成路，一看就会', '和这里一样安静好看，适合一个人慢慢玩'], en: ['No download: tap and play, a few isles before bed', 'Drag the sun and the shadows become paths. You get it at once', 'As quiet and lovely as this ride, made to play alone and slowly'] },
    cta: { zh: '现在就玩', en: 'Play now' },
  },
  { id: 'yixiu', img: 'assets/shops/yixiu.jpg', color: '#3f7a6a', room: 'assets/shops/room-yixiu.jpg', url: 'https://yixiu.wonderelian.com/', appStore: 1461182261,
    name: { zh: '一休冥想', en: 'Yixiu' }, tag: { zh: '自然声与呼吸，助眠和静心', en: 'Nature sounds and breathing for sleep and calm' },
    hook: { zh: '睡不着的夜里，让雨声替你关掉脑子里的声音', en: 'Can’t sleep? Let the rain quiet the noise in your head' },
    why: { zh: ['睡不着时放段雨声，定好时间，到点它自己停', '要专心时戴上耳机，隔开办公室和宿舍的吵', '打开就听，不用注册，没有广告吵醒你'], en: ['Can’t sleep? Play the rain and set a timer; it stops on its own', 'Need to focus? Put on headphones and shut out the office or dorm', 'Just press play: no sign-up, no ads to jolt you awake'] },
    cta: { zh: '今晚试试雨声', en: 'Try the rain tonight' },
  },
  { id: 'buer', img: 'assets/shops/buer.jpg', color: '#6a4a8a', room: 'assets/shops/room-buer.jpg', url: 'https://buer.wonderelian.com/',
    name: { zh: '不二见己', en: 'Buer Within' }, tag: { zh: '和 AI 聊一聊，看清下一步', en: 'Talk it out with AI, and find your next step' },
    hook: { zh: '最近有点迷茫？说出来，会清楚一点', en: 'Feeling a bit lost? Saying it out loud helps' },
    why: { zh: ['纠结工作、感情或下一步时，豆豆龙陪你理清', '整理出一份你自己的说明书，纠结时翻出来看', '它不评判对错，只陪你慢慢想清楚'], en: ['Torn about work, love or what’s next? Doudou helps you untangle it', 'Get a guide to yourself to reread whenever you’re stuck', 'No judging, no right or wrong: it just helps you think it through'] },
    cta: { zh: '找豆豆龙聊聊', en: 'Talk to Doudou' },
  },
  { id: 'cafe', icon: '☕', color: '#c9a23a', rent: true,
    name: { zh: '夜间咖啡馆', en: 'Café de Nuit' }, tag: { zh: '旺铺招租 · 长街最亮的一间', en: 'To let · the brightest shop on the street' } },
  { id: 'wendao', img: 'assets/shops/wendao.jpg', color: '#8a6a3a', room: 'assets/shops/room-wendao.jpg', url: 'https://wendao.wonderelian.com/', appStore: 6796945428,
    name: { zh: '三慢问道', en: 'Wendao' }, tag: { zh: '慢读《道德经》，随时问 AI', en: 'Read the Tao Te Ching, and ask AI as you go' },
    hook: { zh: '心里乱的时候，读一章两千年前的老子', en: 'When your mind won’t settle, read a page of Laozi' },
    why: { zh: ['工作、选择、关系的烦心事，读一章找找答案', '看不懂古文也不怕：有拼音、白话和漫画', '读到想不通的句子，直接问 AI，像有老师在旁'], en: ['Worried about work, choices or people? Look for an answer in one chapter', 'No classical Chinese needed: pinyin, plain words and comics', 'Stuck on a line? Ask AI, like having a teacher beside you'] },
    cta: { zh: '免费读一章', en: 'Read a chapter free' },
  },
  { id: 'xiazi', img: 'assets/shops/xiazi.jpg', color: '#c8553a', room: 'assets/shops/room-xiazi.jpg', url: 'https://xiazishuo.com/',
    name: { zh: '虾子曰 · 昨日世界', en: 'Xiazi Says' }, tag: { zh: '昨天的全球热点，一张张双语图解', en: "Yesterday's news as bilingual visual stories" },
    hook: { zh: '没空刷新闻？喝杯咖啡的工夫，看懂昨天', en: 'No time for the news? Catch up on yesterday over coffee' },
    why: { zh: ['不用刷一堆 App，每天早上 9 张图就够', '跳出自己的信息圈，看看世界别处在发生什么', '中英双语，顺手练英语，和朋友聊天也有话题'], en: ['No endless scrolling: nine pictures every morning is enough', 'Step outside your own bubble and see what’s happening elsewhere', 'Bilingual, so you practise as you read, and never run out of things to talk about'] },
    cta: { zh: '看今天这一期', en: 'See today’s edition' },
  },
  { id: 'atlas', img: 'assets/shops/atlas.jpg', color: '#2f6a8a', room: 'assets/shops/room-atlas.jpg', url: 'https://style-atlas.wonderelian.com/', appStore: 6787447019,
    name: { zh: '艺术风格图鉴', en: 'Style Atlas' }, tag: { zh: '探索并对比艺术与设计风格', en: 'Explore and compare art and design styles' },
    hook: { zh: '喜欢梵高，却说不出好在哪？这里教你看懂', en: 'Love Van Gogh but can’t say why? Learn to see it' },
    why: { zh: ['下次逛美术馆，能看出门道，不只会说“好看”', '做设计、拍照、布置房间，知道喜欢的风格叫什么', '20 篇完整指南免费读，中英双语'], en: ['Next time at a museum, see what’s going on, not just “nice”', 'Designing, shooting or decorating? Put a name to the style you love', '20 complete guides, free, in English and Chinese'] },
    cta: { zh: '翻开图鉴', en: 'Open the atlas' },
  },
  { id: 'bakery', icon: '🥖', color: '#d0704a', rent: true,
    name: { zh: '阿尔面包房', en: 'Arles Bakery' }, tag: { zh: '旺铺招租 · 等一个好品牌入驻', en: 'To let · waiting for a good brand' } }
];
