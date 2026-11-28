// 街上的店铺。每一项就是长街上的一间店：招牌、遮阳篷、橱窗，骑到门口可以下车进店。
// 想换成你自己的品牌或 App：改 name / tag / icon / color，把 url 填成你的 H5 链接即可（留空则显示一张介绍卡）。
// poster 可填一张图片地址，会显示在店内介绍卡上，当作广告位。
// 外部店铺页面在隔离环境里打开，读不到游戏的存档；只有内置的 2D 版（builtin: 'classic'）例外。
// Shops on the long street. Edit name / tag / icon / color and put your H5 link in `url` (empty = an info card).
window.SHOPS = [
  { id: 'atelier', icon: '🎨', color: '#2f6fd0', builtin: 'gallery',
    name: { zh: '文森特画室', en: "Vincent's Atelier" }, tag: { zh: '翻开画册，看看每幅画背后的故事', en: 'Open the album: the story behind each painting' } },
  { id: 'arcade', icon: '🕹️', color: '#c8553a', url: 'classic/', builtin: 'classic',
    name: { zh: '星涡游乐铺', en: 'Swirlstar Arcade' }, tag: { zh: '店里有一台老游戏机：经典 2D 版', en: 'An old cabinet inside: the classic 2D version' } },
  { id: 'slot1', icon: '☕', color: '#c9a23a', url: '', poster: '',
    name: { zh: '夜间咖啡馆', en: 'Café de Nuit' }, tag: { zh: '品牌位 · 这间店等一个好品牌入驻', en: 'Brand space · waiting for a good tenant' } },
  { id: 'slot2', icon: '📱', color: '#3fa07a', url: '', poster: '',
    name: { zh: '你的 App 小店', en: 'Your App Shop' }, tag: { zh: '把你的 App 链接填进 shops.js，就能在这里直接打开', en: 'Put your app link in shops.js to open it right here' } },
  { id: 'slot3', icon: '🌻', color: '#8a5ac8', url: '', poster: '',
    name: { zh: '向日葵花店', en: 'Sunflower Florist' }, tag: { zh: '广告位 · 可放品牌海报和链接', en: 'Ad space · poster and link' } },
  { id: 'slot4', icon: '🥖', color: '#d0704a', url: '', poster: '',
    name: { zh: '阿尔面包房', en: 'Arles Bakery' }, tag: { zh: '广告位 · 可放品牌海报和链接', en: 'Ad space · poster and link' } }
];
