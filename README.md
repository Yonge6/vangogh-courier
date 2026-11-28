# 星涡信使 · Swirlstar Courier

骑车、飞翔，穿进梵高的名画：收集星光，点亮每一间小屋，再穿过金色画框进入下一幅。手机优先的 3D 网页小游戏，竖屏横屏都能玩，支持中文 / English 切换。

A mobile-first 3D browser game: ride and fly through six paintings by Vincent van Gogh, gather starlight and light up every cottage.

**Play:** https://yonge6.github.io/vangogh-courier/ （旧版 2D 在 `/classic/`）

## 玩法 How to play
- 左手拖动摇杆转向，上推加速、下拉减速；电脑用 WASD 或方向键。Drag the left stick to steer and change speed (WASD / arrows on desktop).
- 右下大按钮点一下跳，按住飞（消耗飞行能量）；电脑用空格。Tap the big button to jump, hold it to fly (Space on desktop).
- 收集金色星光，骑到黑窗小屋旁自动点亮；连续点亮加分更多。Collect starlight and ride up to dark cottages to light them; streaks score more.
- 飞过天上的金色光环回满能量；麦田里的乌鸦会撞掉星光。Golden rings refill energy; crows in the wheat knock starlight loose.
- 点亮全部小屋后，穿过金色画框进入下一幅画，并在画册里解锁它的故事。Light every cottage, then ride through the golden frame into the next painting and unlock its story.

## 画作 Paintings
《星月夜》《麦田群鸦》《向日葵》《罗纳河上的星夜》《夜晚露天咖啡座》《盛开的杏花》。
All six are public-domain works by Vincent van Gogh; images are fetched from Wikimedia Commons at deploy time (see `scripts/fetch_paintings.py`). Everything else (code, in-game art, music) is original.

## 本地运行 Run locally
```
python3 scripts/fetch_paintings.py   # 下载画作图片（需要 pillow）
python3 -m http.server 8000
node scripts/check.mjs               # 静态检查：中英文案、画作数据、文件引用
```
Without the downloaded images the game uses its own painterly fallback art.
