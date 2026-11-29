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
    lore: [
      { id: 'double', at: 'start', crop: [0, 0, 1, 1],
        title: { zh: "双倍宽的画布", en: "A canvas twice as wide" },
        text: { zh: "宽约 103 厘米、高约 50 厘米，像两张方画拼在一起。梵高在奥维尔用这种窄长的画布画麦田，让整片原野像全景一样铺开。", en: "It is about 103 cm wide and 50 cm high, nearly two squares side by side. In Auvers he used this long format for a group of wheatfield landscapes, letting the land spread out like a panorama." } },
      { id: 'lastweeks', at: 'square', crop: [0, 0.25, 0.5, 0.8],
        title: { zh: "最后的夏天", en: "His last summer" },
        text: { zh: "1890 年 7 月，梵高在巴黎北边的奥维尔小镇画下它，几周后便离世了。很多人以为这是他的绝笔，但研究者认为他之后还画过别的画。", en: "He painted it in July 1890 in Auvers, a village north of Paris, a few weeks before his death. It is often called his last painting, but scholars believe he made other works after it." } },
      { id: 'letter', at: 'sky', crop: [0, 0, 0.6, 0.45],
        title: { zh: "信里的麦田", en: "The wheatfields in his letters" },
        text: { zh: "他写信告诉弟弟提奥，画下了“动荡天空下的大片麦田”，既想表达悲伤和极度的孤独，也想画出乡间让人健康、给人力量的一面。", en: "In a letter to his brother Theo he described painting \"vast fields of wheat under troubled skies\", trying to express sadness and extreme loneliness, yet also what he found healthy and fortifying in the countryside." } },
      { id: 'paths', at: 'crossroads', crop: [0.28, 0.5, 0.75, 1],
        title: { zh: "三条路", en: "Three paths" },
        text: { zh: "画里有三条土路，左右两条伸出画外，中间那条钻进麦田就不见了。有人说这代表迷茫，也有人觉得，乡间小路本来就这样。", en: "Three dirt tracks run through the painting: two leave the picture at the sides, and the middle one fades into the wheat. Some read it as uncertainty; others see simply a country track." } },
      { id: 'crows', at: 'field', crop: [0.55, 0.15, 1, 0.55],
        title: { zh: "几笔就是乌鸦", en: "A crow in a few strokes" },
        text: { zh: "画里的乌鸦没有半点细节，只是几道深色的“V”字笔触。凑近看是一团颜料，退后几步，就变成一群飞着的黑鸟。", en: "The crows have no detail at all, just a few dark V-shaped strokes. Up close they are paint; step back and they become a flock in flight." } }
    ],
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
    lore: [
      { id: 'chrome', at: 'start', crop: [0, 0, 0.4, 0.35],
        title: { zh: "新发明的黄色", en: "A new yellow" },
        text: { zh: "画里大片的黄叫铬黄，是十九世纪才普及的新颜料，又亮又便宜。不过科学家发现，晒了一百多年后，有些铬黄会慢慢变暗发褐。", en: "The sweep of yellow is chrome yellow, a bright, cheap pigment new in the 19th century. Scientists have found that some chrome yellows slowly darken and brown after more than a century of light." } },
      { id: 'gauguin', at: 'yellowhouse', crop: [0.2, 0, 0.85, 0.45],
        title: { zh: "等高更来", en: "Waiting for Gauguin" },
        text: { zh: "1888 年，梵高在阿尔勒租下“黄房子”，盼着好友高更来同住。他画向日葵，正是为了装饰留给高更的卧室。", en: "In 1888 Van Gogh rented the Yellow House in Arles, hoping his friend the painter Gauguin would come to live and work with him. He painted sunflowers to decorate the bedroom kept for Gauguin." } },
      { id: 'seven', at: 'square', crop: [0.25, 0.4, 0.75, 0.75],
        title: { zh: "一共七幅", en: "Seven vases" },
        text: { zh: "梵高画过七幅瓶插向日葵：1888 年 8 月画了四幅，第二年 1 月又照着画了三幅。可惜一幅在 1945 年日本的空袭中烧毁，如今只剩六幅。", en: "He painted seven vases of sunflowers: four in August 1888 and three repetitions in January 1889. One burned in an air raid in Japan in 1945; six survive." } },
      { id: 'signature', at: 'giant', crop: [0.3, 0.72, 0.72, 0.92],
        title: { zh: "签在花瓶上", en: "Signed on the vase" },
        text: { zh: "梵高签名只写“Vincent”，很多画干脆不签。可在这幅画里，他把名字直接签在花瓶上，像瓶身自带的花纹。", en: "Van Gogh signed only with his first name, \"Vincent\", and left many paintings unsigned. Here he wrote it on the vase, as if it were part of the pottery." } },
      { id: 'lifecycle', at: 'path', crop: [0.1, 0.55, 0.45, 0.85],
        title: { zh: "从盛开到结籽", en: "From bloom to seed" },
        text: { zh: "这瓶向日葵没全开着：有的花瓣舒展，有的已经垂头，有的只剩结满籽的花盘。一瓶花，就装下了向日葵的一生。", en: "Not every flower here is in full bloom: some open wide, some droop, some are only seed heads. One vase holds a sunflower's whole life." } }
    ],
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
    lore: [
      { id: 'gaslight', at: 'start', crop: [0, 0.38, 0.7, 0.62],
        title: { zh: "蓝色的城，黄色的灯", en: "A blue town, yellow lamps" },
        text: { zh: "梵高在信里这样写这幅画：城是蓝紫色的，煤气灯是黄色的，水里的倒影是红金色，一直沉进青铜般的绿里。", en: "In a letter he described it: the town is blue and violet, the gas lamps are yellow, and the reflections are russet gold, sinking down to bronze green." } },
      { id: 'dipper', at: 'dipper', crop: [0.2, 0, 0.75, 0.35],
        title: { zh: "北斗七星", en: "The Plough" },
        text: { zh: "河上的天空里，七颗星排成一把勺子，那是大熊座的北斗七星。抬头找找，按顺序把它们连起来。", en: "Above the river seven stars form a ladle: the Plough, or Big Dipper, in the Great Bear. Look up, and join them in order." } },
      { id: 'atnight', at: 'bank', crop: [0.33, 0.45, 0.66, 0.78],
        title: { zh: "在夜里写生", en: "Painted at night" },
        text: { zh: "这幅画是梵高夜里站在河边当场画的。他说过，夜晚的颜色往往比白天还要丰富。", en: "He painted it on the spot, at night, beside the river. He wrote that the night often seemed to him even more richly coloured than the day." } },
      { id: 'couple', at: 'promenade', crop: [0.66, 0.72, 0.86, 1],
        title: { zh: "河边的一对", en: "The couple by the river" },
        text: { zh: "画面右下角，一对恋人正沿河散步。浩瀚的星空下只有这两个小小的身影，整片夜色一下子暖了起来。", en: "In the bottom right corner a couple strolls along the bank. Under the vast sky they are the only people, and they make the night feel warm." } },
      { id: 'salon', at: 'far', crop: [0.55, 0, 1, 0.5],
        title: { zh: "挂进巴黎的展览", en: "Shown in Paris" },
        text: { zh: "它画于 1888 年 9 月，九个月后梵高才在圣雷米画出《星月夜》。1889 年，它挂进了巴黎的独立艺术家沙龙，是他生前少有的公开展出的作品。", en: "He painted it in September 1888; The Starry Night came nine months later, in Saint-Rémy. In 1889 it hung in Paris at the Salon des Indépendants, one of the few times his work was shown in his lifetime." } }
    ],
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
    lore: [
      { id: 'noblack', at: 'start', crop: [0.4, 0, 1, 0.4],
        title: { zh: "没有一点黑色", en: "Not a touch of black" },
        text: { zh: "梵高写信向妹妹得意地说：这幅夜景没用一点黑色，全靠美丽的蓝、紫和绿。", en: "He wrote proudly to his sister that it was a night painting without any black in it, only beautiful blue, violet and green." } },
      { id: 'place', at: 'square', crop: [0, 0.2, 0.6, 0.8],
        title: { zh: "真实的广场", en: "A real square" },
        text: { zh: "这家咖啡馆就在法国阿尔勒的论坛广场。一百多年过去，那里还开着咖啡馆，外墙也刷成了画里的黄色。", en: "The café stands on the Place du Forum in Arles. More than a century later it is still a café, its walls painted the yellow of the picture." } },
      { id: 'firstnight', at: 'sky', crop: [0.45, 0, 0.95, 0.35],
        title: { zh: "第一次画星空", en: "His first starry sky" },
        text: { zh: "这是梵高头一回在画里画上星空。不久后他又画了罗纳河上的星夜，第二年才画出《星月夜》。", en: "This was the first painting in which Van Gogh put a starry sky. Soon after he painted the starry night over the Rhône, and the next year The Starry Night." } },
      { id: 'onsite', at: 'terrace', crop: [0.15, 0.5, 0.65, 0.85],
        title: { zh: "在街上画到深夜", en: "Painted in the street at night" },
        text: { zh: "他把画架支在广场上，夜里就对着咖啡馆写生。他在信里说，夜里当场作画让他觉得特别有意思。", en: "He set up his easel in the square and painted the café there at night. He wrote that painting the night right on the spot amused him enormously." } },
      { id: 'unsigned', at: 'tower', crop: [0.55, 0.15, 0.9, 0.6],
        title: { zh: "没有签名", en: "No signature" },
        text: { zh: "这幅画上没有签名。能确定出自梵高之手，是因为他在好几封信里都提起过它。", en: "The painting is unsigned. We know it is his because he wrote about it in several of his letters." } }
    ],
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
    lore: [
      { id: 'nephew', at: 'cradle', crop: [0.15, 0.15, 0.7, 0.65],
        title: { zh: "送给新生儿的画", en: "A painting for a newborn" },
        text: { zh: "1890 年 1 月，弟弟提奥的儿子出生，取名文森特，和伯伯同名。梵高画了这幅杏花送去祝福，挂在宝宝父母的床头。", en: "In January 1890 his brother Theo's son was born and named Vincent, after his uncle. Van Gogh painted these blossoms as a gift, to hang above the parents' bed." } },
      { id: 'japan', at: 'path', crop: [0, 0.4, 0.6, 1],
        title: { zh: "学日本版画", en: "Learning from Japanese prints" },
        text: { zh: "粗粗的轮廓线、平涂的颜色，还有枝条衬着整片蓝天——这些都来自梵高着迷收藏的日本浮世绘版画。", en: "The bold outlines, the flat colour and the branches against a plain sky all come from the Japanese woodblock prints he loved and collected." } },
      { id: 'spring', at: 'start', crop: [0.3, 0, 0.75, 0.35],
        title: { zh: "最早开的花", en: "The first blossom" },
        text: { zh: "在普罗旺斯，杏树二月就早早开花，是春天最早的报信者，象征新生和希望。", en: "In Provence almond trees flower as early as February, among the first heralds of spring and a sign of new life and hope." } },
      { id: 'museum', at: 'far', crop: [0.5, 0.1, 1, 0.5],
        title: { zh: "那个孩子后来", en: "What became of the baby" },
        text: { zh: "收下这幅画的孩子长大成了工程师，一生守护伯伯的画作，推动建成了阿姆斯特丹的梵高博物馆，这幅画如今就挂在馆里。", en: "The boy became an engineer who spent his life caring for his uncle's work and helped found the Van Gogh Museum in Amsterdam, where this painting hangs today." } },
      { id: 'favourite', at: 'branch', crop: [0.1, 0.5, 0.6, 0.95],
        title: { zh: "最用心的一幅", en: "His most patient work" },
        text: { zh: "梵高在信里说，这幅杏花也许是他画得最好、最耐心的作品，画的时候心情平静，下笔也更有把握。", en: "He wrote that it was perhaps the best, most patiently worked thing he had done, painted calmly and with a surer touch." } }
    ],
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
