// Six paintings by Vincent van Gogh (1853–1890). All are in the public domain.
// Images are fetched from Wikimedia Commons at build time into assets/paintings/<id>.jpg.
// If an image is missing the game falls back to its own hand-made painterly art.
window.PAINTINGS = [
  {
    id: 'starry',
    title: { zh: '星月夜', en: 'The Starry Night' },
    year: '1889', place: { zh: '圣雷米', en: 'Saint-Rémy-de-Provence' },
    museum: { zh: '纽约现代艺术博物馆', en: 'Museum of Modern Art, New York' },
    fact: {
      zh: '1889 年 6 月，梵高住在圣雷米的疗养院里，凭记忆画下了窗外黎明前的景色。他加进了一座想象中的村庄和一棵火焰般的柏树，天空里的漩涡像在流动。他自己在信里说这幅画是一次“失败的尝试”，如今它却是世界上最有名的画之一。',
      en: 'In June 1889, staying at the asylum in Saint-Rémy, Van Gogh painted the view before dawn from memory, adding an imagined village and a flame-like cypress. He called it a failed attempt in a letter; today it is one of the most famous paintings in the world.'
    },
    tip: { zh: '飞过天上的金色光环，飞行能量直接加满。', en: 'Fly through golden rings in the sky to refill flight energy.' },
    sky: [0, 0, 1, 0.66],
    // things to learn inside the painting: each one waits at its place in the 3D village (at), with the part of the canvas it is about (crop: x0, y0, x1, y1)
    lore: [
      { id: 'impasto', at: 'start', crop: [0.40, 0.18, 0.66, 0.46],
        title: { zh: '厚厚的颜料', en: 'Thick paint' },
        text: { zh: '梵高常把很厚的颜料直接堆上画布，一笔一笔留下凸起的痕迹，这种画法叫“厚涂”。站在原画前，能看到颜料的起伏和刷子的方向。', en: 'Van Gogh often laid paint on thickly, so each stroke stands up from the canvas. This is called impasto: up close you can see the ridges and the direction of every brushstroke.' } },
      { id: 'window', at: 'edge', crop: [0.34, 0.62, 1.0, 1.0],
        title: { zh: '窗外的风景', en: 'The view from a window' },
        text: { zh: '1889 年，梵高住在法国圣雷米的一家疗养院。画里的山丘和天空来自他房间朝东的窗外，山下这座小村庄则是他凭想象加进去的。', en: 'In 1889 Van Gogh was living in an asylum in Saint-Rémy, France. The hills and sky come from the view east of his bedroom window; the little village below is one he added from imagination.' } },
      { id: 'steeple', at: 'church', crop: [0.46, 0.50, 0.66, 0.92],
        title: { zh: '尖尖的教堂', en: 'The pointed steeple' },
        text: { zh: '村子中间这座细高的尖塔，常被认为更像梵高家乡荷兰的教堂，而不太像普罗旺斯当地的样子。很多人觉得，他把对家乡的记忆悄悄画进了这里。', en: 'The tall, thin steeple is often said to look more like a church in Van Gogh’s native Netherlands than one from Provence. Many think he painted a memory of home into this French village.' } },
      { id: 'cypress', at: 'cypress', crop: [0.02, 0.10, 0.36, 1.0],
        title: { zh: '火焰般的柏树', en: 'The flame-like cypress' },
        text: { zh: '画面左边这棵柏树离我们最近，像一团向上燃烧的火焰。在欧洲，柏树常种在墓地旁；梵高却很喜欢它，在信里说柏树的线条和比例美得像埃及方尖碑。', en: 'The cypress on the left is the closest thing to us, rising like a dark flame. In Europe cypresses often grow beside cemeteries, yet Van Gogh loved them and wrote that their lines and proportions were as beautiful as an Egyptian obelisk.' } },
      { id: 'venus', at: 'venus', crop: [0.22, 0.30, 0.46, 0.62],
        title: { zh: '最亮的那颗星', en: 'The brightest star' },
        text: { zh: '柏树旁那颗最亮的星，一般认为是金星，也叫晨星。梵高在给弟弟提奥的信里写过：日出前，他从窗口望见了晨星，看起来非常大。', en: 'The brightest star beside the cypress is usually taken to be Venus, the morning star. In a letter to his brother Theo, Van Gogh wrote that before sunrise he saw the morning star from his window, looking very big.' } },
      { id: 'swirl', at: 'sky', crop: [0.28, 0.0, 0.76, 0.46],
        title: { zh: '翻滚的天空', en: 'A sky in motion' },
        text: { zh: '天空中翻滚的旋涡是这幅画最有名的地方。有科学家研究发现，这些笔触明暗变化的规律，和真实流体中湍流的统计规律非常相似。', en: 'The rolling whirls are the most famous part of the painting. Scientists have found that the way light and dark change across these strokes follows patterns strikingly close to the statistics of real turbulence in fluids.' } }
    ],
    // procedural palette
    pal: {
      sky: ['#0a1840', '#13286a', '#1f4296', '#3666b5', '#5b8ccc', '#8fb6e0'],
      accent: ['#f4e27a', '#fff6c4', '#c9e0f5', '#7fa8de'],
      far: ['#1b2f5a', '#24406e', '#2f5480', '#16264a'],
      ground: ['#1f3a4d', '#28505c', '#33656a', '#173040', '#3f7a74'],
      top: '#6aa59a', tuft: ['#7fbfa8', '#2f6b66'],
      mid: 'village'
    },
    music: [62, 57, 59, 55]
  },
  {
    id: 'wheat',
    title: { zh: '麦田群鸦', en: 'Wheatfield with Crows' },
    year: '1890', place: { zh: '奥维尔', en: 'Auvers-sur-Oise' },
    museum: { zh: '阿姆斯特丹梵高博物馆', en: 'Van Gogh Museum, Amsterdam' },
    fact: {
      zh: '1890 年 7 月画于奥维尔，是他生命最后几周的作品之一。翻滚的暗蓝天空下，三条小路伸进金色麦浪，一群黑鸦低低掠过。他在信中写道，想在这些画里表达“悲伤与极度的孤独”，也想表达乡村的健康与力量。',
      en: 'Painted in July 1890 in Auvers, in the last weeks of his life. Three paths run into the golden wheat under a stormy blue sky as crows sweep low. He wrote that he wanted to express sadness and extreme loneliness, but also the health and strength of the countryside.'
    },
    tip: { zh: '麦田低空乌鸦会撞掉星光，飞高一点就能躲开。', en: 'Low crows over wheat knock starlight loose—fly higher to dodge.' },
    sky: [0, 0, 1, 0.5],
    pal: {
      sky: ['#0c1a45', '#152c6b', '#1d3c86', '#2a55a0', '#3d6db8', '#5d8ac6'],
      accent: ['#9ec3ec', '#e8f0ff', '#3a63b8', '#ffffff'],
      far: ['#2a4a2a', '#3d6b3a', '#2f5531', '#5c7a2e'],
      ground: ['#d9a62e', '#e8c04a', '#b9822a', '#f0d670', '#c9922c'],
      top: '#f6dc6a', tuft: ['#f7e07a', '#c98d22'],
      mid: 'wheat'
    },
    music: [62, 64, 57, 59]
  },
  {
    id: 'sunflowers',
    title: { zh: '向日葵', en: 'Sunflowers' },
    year: '1888', place: { zh: '阿尔勒', en: 'Arles' },
    museum: { zh: '伦敦国家美术馆', en: 'National Gallery, London' },
    fact: {
      zh: '1888 年 8 月，梵高在阿尔勒一口气画了四幅向日葵，想用它们装饰“黄房子”里留给好友高更的房间。他几乎只用黄色画黄色，这在当时很大胆，因为新发明的铬黄颜料让这种明亮成为可能。',
      en: 'In August 1888 in Arles he painted four sunflower canvases to decorate the room in the Yellow House he had prepared for his friend Gauguin. Painting yellow on yellow was bold, made possible by newly invented chrome yellow pigments.'
    },
    tip: { zh: '顺着小路骑过去收星光，篮子最多装 12 颗。', en: 'Ride along the path to gather starlight; basket holds up to 12.' },
    sky: null,
    pal: {
      sky: ['#2d6f8a', '#3f8aa0', '#5aa6b3', '#86c2c0', '#b7dcc8', '#e8eec0'],
      accent: ['#fff4b0', '#ffe26a', '#f6c94a', '#ffffff'],
      far: ['#5f8f3a', '#4f7d32', '#7aa045', '#3d6a2c'],
      ground: ['#6d8f2a', '#86a634', '#5a7a22', '#a2b843', '#4c6a1e'],
      top: '#c8d24a', tuft: ['#f2c230', '#5f7d22'],
      mid: 'sunflower'
    },
    music: [67, 64, 60, 62]
  },
  {
    id: 'rhone',
    title: { zh: '罗纳河上的星夜', en: 'Starry Night Over the Rhône' },
    year: '1888', place: { zh: '阿尔勒', en: 'Arles' },
    museum: { zh: '巴黎奥赛博物馆', en: "Musée d'Orsay, Paris" },
    fact: {
      zh: '1888 年 9 月，梵高在阿尔勒的罗纳河边架起画架，借着煤气路灯在夜里作画。北斗七星挂在天上，岸边的灯光在河面拉出长长的金色倒影，前景还有一对散步的恋人。这幅画比《星月夜》早了一年。',
      en: 'In September 1888 he set up his easel by the Rhône in Arles and painted at night by gaslight. The Big Dipper hangs in the sky, the shore lights stretch golden reflections across the water, and a couple strolls in the foreground. It came a year before The Starry Night.'
    },
    tip: { zh: '河水会让车变慢，按住右下大按钮飞过去。', en: 'Water slows your bike—hold the big button to fly across.' },
    sky: [0, 0, 1, 0.62],
    pal: {
      sky: ['#071233', '#0d1e4d', '#152d66', '#1f3f7e', '#2a5291', '#3b67a3'],
      accent: ['#ffe27a', '#fff3c0', '#f2b84a', '#ffffff'],
      far: ['#14254f', '#1c3263', '#233d70', '#0f1c3c'],
      ground: ['#3b3f6b', '#4a4f82', '#2c3058', '#585e95', '#6b5c7a'],
      top: '#8a8fc0', tuft: ['#f2c24a', '#2c3058'],
      mid: 'river'
    },
    music: [57, 60, 62, 55]
  },
  {
    id: 'cafe',
    title: { zh: '夜晚露天咖啡座', en: 'Café Terrace at Night' },
    year: '1888', place: { zh: '阿尔勒', en: 'Arles' },
    museum: { zh: '奥特洛克勒勒-米勒博物馆', en: 'Kröller-Müller Museum, Otterlo' },
    fact: {
      zh: '这是梵高第一幅用星空作背景的画。他写信给妹妹说：“夜晚比白天更有生机，色彩更丰富。”整幅画里没有一点黑色，只有蓝、紫和绿，咖啡座的黄色灯光照亮了石板路。',
      en: 'His first painting with a starry sky. He wrote to his sister that the night is more alive and richly colored than the day. There is no black in it at all, only blue, violet and green, with the café\'s yellow light spilling over the cobbles.'
    },
    tip: { zh: '连续点亮小屋，每次连送多加四分之一分数。', en: 'Light cottages in a row: each streak adds a quarter more points.' },
    sky: null,
    pal: {
      sky: ['#0a1a4a', '#12286a', '#1b3a8a', '#24489c', '#2e56a8', '#3a63b0'],
      accent: ['#fff4b8', '#ffffff', '#ffe082', '#cfe0ff'],
      far: ['#2a2f6a', '#363a7a', '#1f2458', '#44407e'],
      ground: ['#4a5a9a', '#5b6cae', '#3b4a86', '#7a74a8', '#e0b44a'],
      top: '#f0c85a', tuft: ['#f7d76a', '#3b4a86'],
      mid: 'cafe'
    },
    music: [65, 62, 60, 57]
  },
  {
    id: 'almond',
    title: { zh: '盛开的杏花', en: 'Almond Blossom' },
    year: '1890', place: { zh: '圣雷米', en: 'Saint-Rémy-de-Provence' },
    museum: { zh: '阿姆斯特丹梵高博物馆', en: 'Van Gogh Museum, Amsterdam' },
    fact: {
      zh: '1890 年初，梵高得知弟弟提奥的儿子出生了，孩子也取名文森特。他画下早春开花的杏树枝作为贺礼，象征新生命。大块平涂的蓝绿色天空和清晰的轮廓，来自他钟爱的日本浮世绘。',
      en: 'In early 1890 he learned that his brother Theo had a son, also named Vincent. He painted blossoming almond branches as a gift, a symbol of new life. The flat turquoise sky and crisp outlines come from the Japanese prints he loved.'
    },
    tip: { zh: '穿过花树时撞到树干会减速，注意绕开。', en: 'Hitting a tree trunk slows you down—weave around them.' },
    sky: [0, 0, 1, 1],
    pal: {
      sky: ['#3f8f9c', '#4f9fab', '#62b0b8', '#7cc2c4', '#9dd3cf', '#bfe3dc'],
      accent: ['#ffffff', '#f6eef0', '#f3c9d2', '#e8f4f0'],
      far: ['#6d9a7a', '#5b8a6c', '#82ad88', '#4c7a60'],
      ground: ['#7fb59a', '#93c4a2', '#6aa088', '#a8d1aa', '#5d8f78'],
      top: '#d8f0d0', tuft: ['#ffffff', '#5d8f78'],
      mid: 'almond'
    },
    music: [64, 69, 67, 62]
  }
];
