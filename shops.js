// 街上的店铺。每一项就是长街上的一间店：招牌、遮阳篷、橱窗，骑到门口可以下车进店。
// 换成别的品牌或 App：改 name / tag / img（店招图标）/ color，把 url 填成 H5 链接；appStore 填 App Store 的 id 会多一个下载按钮。
// rent: true 的店是招租位，店里显示一张招租卡。
// 外部店铺在隔离的小窗里打开，读不到游戏的存档。
// Shops on the long street: name / tag / img (sign icon) / color, an H5 `url` to open inside the game, `appStore` id for a
// download button, `rent: true` for an empty unit to let.
window.SHOPS = [
  { id: 'atelier', icon: '🎨', color: '#2f6fd0', builtin: 'gallery',
    name: { zh: '文森特画室', en: "Vincent's Atelier" }, tag: { zh: '翻开画册，看看每幅画背后的故事', en: 'Open the album: the story behind each painting' } },
  { id: 'noonfall', img: 'assets/shops/noonfall.png', color: '#c8553a', url: 'https://noon.wonderelian.com/',
    name: { zh: 'NOONFALL 正午', en: 'NOONFALL' }, tag: { zh: '转动太阳，走进影子：一款安静的光影解谜游戏', en: 'Move the sun, walk the shadows: a quiet puzzle game' } },
  { id: 'yixiu', img: 'assets/shops/yixiu.jpg', color: '#3f7a6a', url: 'https://yixiu.wonderelian.com/', appStore: 1461182261,
    name: { zh: '一休冥想', en: 'Yixiu' }, tag: { zh: '自然声与呼吸，助眠和静心', en: 'Nature sounds and breathing for sleep and calm' } },
  { id: 'buer', img: 'assets/shops/buer.jpg', color: '#6a4a8a', url: 'https://buer.wonderelian.com/',
    name: { zh: '不二见己', en: 'Buer Within' }, tag: { zh: '和 AI 聊一聊，看清下一步', en: 'Talk it out with AI, and find your next step' } },
  { id: 'cafe', icon: '☕', color: '#c9a23a', rent: true,
    name: { zh: '夜间咖啡馆', en: 'Café de Nuit' }, tag: { zh: '旺铺招租 · 长街最亮的一间', en: 'To let · the brightest shop on the street' } },
  { id: 'wendao', img: 'assets/shops/wendao.jpg', color: '#8a6a3a', url: 'https://wendao.wonderelian.com/', appStore: 6796945428,
    name: { zh: '三慢问道', en: 'Wendao' }, tag: { zh: '慢读《道德经》，随时问 AI', en: 'Read the Tao Te Ching, and ask AI as you go' } },
  { id: 'xiazi', img: 'assets/shops/xiazi.jpg', color: '#c8553a', url: 'https://xiazishuo.com/',
    name: { zh: '虾子曰 · 昨日世界', en: 'Xiazi Says' }, tag: { zh: '昨天的全球热点，一张张双语图解', en: "Yesterday's news as bilingual visual stories" } },
  { id: 'atlas', img: 'assets/shops/atlas.jpg', color: '#2f6a8a', url: 'https://style-atlas.wonderelian.com/', appStore: 6787447019,
    name: { zh: '艺术风格图鉴', en: 'Style Atlas' }, tag: { zh: '探索并对比艺术与设计风格', en: 'Explore and compare art and design styles' } },
  { id: 'bakery', icon: '🥖', color: '#d0704a', rent: true,
    name: { zh: '阿尔面包房', en: 'Arles Bakery' }, tag: { zh: '旺铺招租 · 等一个好品牌入驻', en: 'To let · waiting for a good brand' } }
];
