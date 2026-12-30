const definitions = [
  ['atelier', '🎨', '#2f6fd0', '文森特画室', "Vincent’s Atelier", '翻开画册，看看每幅画背后的故事。', 'Open the album to find the story behind each painting.'],
  ['books', '📚', '#c8553a', '长街书店', 'Long Street Books', '木架上排着旧游记和蓝封皮的画册。', 'Travel journals and blue albums line the wooden shelves.'],
  ['flowers', '🌻', '#3f7a6a', '向日葵花店', 'Sunflower Florist', '新剪的向日葵在窗前晾着。', 'Freshly cut sunflowers rest by the window.'],
  ['bicycles', '🚲', '#6a4a8a', '自行车铺', 'Bicycle Workshop', '墙上挂着轮圈，修车师傅正在调车铃。', 'Wheel rims hang on the wall as the mechanic tunes a bell.'],
  ['cafe', '☕', '#c9a23a', '夜间咖啡馆', 'Café de Nuit', '灯光照着桌子，铜壶里传来轻轻的水声。', 'Lamplight covers the tables, and a copper kettle quietly simmers.'],
  ['post', '✉', '#8a6a3a', '阿尔邮局', 'Arles Post Office', '柜台上摆着几封写给远方朋友的信。', 'Letters to distant friends wait on the counter.'],
  ['paper', '✎', '#c8553a', '纸笔铺', 'Paper and Pencil', '抽屉里是木炭笔、信纸和一卷素描纸。', 'Charcoal pencils, stationery, and sketching paper fill the drawers.'],
  ['lanterns', '✦', '#2f6a8a', '灯笼工坊', 'Lantern Workshop', '蓝玻璃灯罩把暖光映在木地板上。', 'Blue glass shades throw warm light onto the wooden floor.'],
  ['bakery', '🥖', '#d0704a', '阿尔面包房', 'Arles Bakery', '面包师把新出炉的长棍放在窗边。', 'The baker sets fresh loaves beside the window.']
];

module.exports = definitions.map(([id, icon, color, zh, en, tagZh, tagEn]) => ({
  id, icon, color,
  name: { zh, en },
  tag: { zh: tagZh, en: tagEn },
  ...(id === 'atelier' ? { builtin: 'gallery' } : {}),
  stall: id === 'cafe' || id === 'bakery'
}));
