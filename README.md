# 星涡信使 · Swirlstar Courier

骑着自行车，走进梵高的画。

你是背着画架的梵高。在《星月夜》的小镇里收集星光、点亮黑窗小屋，穿过金色画框进入下一幅名画。一路上可以乘着星涡飞上天、追流星许愿、把星星连成星座，找到藏在画里的知识卡和秘密地点；镇上的人各有生活，有人会和你打招呼，有人想要一颗星光。

Cycle into the paintings of Van Gogh. Ride as Vincent, easel on his back, through a living Starry Night village: gather starlight, light the dark cottages, then ride through a golden frame into the next painting. Ride the star vortices, wish on shooting stars, find the stories hidden in each painting and the secret places only explorers reach.

**Play:** https://yonge6.github.io/vangogh-courier/

## 多端开发

请用 `git clone https://github.com/Yonge6/vangogh-courier.git` 完整克隆，保留构建所需的历史提交。

- **H5** 在仓库根目录开发，入口为 `index.html` 和 `game3d.js`。运行 `node scripts/check.mjs` 检查。
- **[iOS 封装](app/README.md)** 用 Xcode 打开 `app/VanGoghCourier.xcodeproj`。1.2（Build 13）固定使用含内购入口的 H5 v117，不随根目录 H5 自动更新。
- **[微信小游戏](minigame/README.md)** 进入 `minigame`，运行 `npm ci && npm test && npm run build`，用微信开发者工具导入 `.build`。复现 1.0.5 候选版用 `npm run build:105`。

## 玩法 How to play
- 左手拖动摇杆骑行：上推加速，下拉刹车、倒车；电脑用 WASD 或方向键。
- 右下按钮点一下跳起，按住就能飞；电脑用空格。
- 收集金色星光，每攒够 5 颗，骑到黑窗小屋旁点亮一间（每幅画至少 10 间）；全部点亮后穿过金色画框去下一幅画。
- 找画里的小画框读这幅画的故事（收进画册），还有四处秘密地点。
- 飞进星涡、追流星、把高空的星星连成星座。
- 骑到店门口可以下车逛逛；骑完把成绩发给朋友发起挑战。

## 画作 Paintings
《星月夜》《麦田群鸦》《向日葵》《罗纳河上的星夜》《夜晚露天咖啡座》《盛开的杏花》。
All six are public-domain works by Vincent van Gogh; the images are fetched from Wikimedia Commons at deploy time (`scripts/fetch_paintings.py`). The painted textures and plants in `assets/tex/` were made for this game; code and music are original. The rider (`assets/models/vincent.glb`) is our own character design, modelled with Tencent Hunyuan 3D and rigged by `scripts/rider-model/`. Three.js is bundled under its MIT licence (`vendor/three.LICENSE`).

## 店铺与广告位 Shops
长街上的店铺在 `shops.js` 里配置：改名字、图标、颜色，把 `url` 填成你的 H5 链接就能在游戏里打开；`poster` 可以放一张海报图。
Shops on the long street are listed in `shops.js`: set a name, icon, colour and an H5 `url` to open inside the game.

## 本地运行 Run locally
```
python3 scripts/fetch_paintings.py   # 下载画作图片（需要 pillow）
python3 -m http.server 8000
node scripts/check.mjs               # 静态检查：中英文案、画作数据、文件引用、分享数字
```

## 线上地址

- 正式地址：https://star.wonderelian.com （阿里云服务器，国内打开更快）
- 备用地址：https://yonge6.github.io/vangogh-courier/ （推送 main 后自动更新）

更新正式地址：推送 main、等 GitHub Actions 把网站发布到 gh-pages 后，在阿里云轻量服务器「命令助手」里执行
`curl -fsSL https://codeload.github.com/Yonge6/vangogh-courier/tar.gz/main | tar xzO --wildcards '*/deploy/server-deploy.sh' > /tmp/star-deploy.sh; bash /tmp/star-deploy.sh <gh-pages 的提交号>`。
