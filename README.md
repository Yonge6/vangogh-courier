# 星涡信使 · Swirlstar Courier

骑车穿进梵高的名画，收集星光，点亮每一扇窗。手机优先的网页小游戏，支持中文 / English 切换。

A mobile-first browser game: ride a bicycle into six paintings by Vincent van Gogh, gather starlight and deliver it to cottages.

**Play:** https://yonge6.github.io/vangogh-courier/

## 玩法 How to play
- 点击屏幕跳跃，空中再点二段跳，跳起后按住滑翔。Tap to jump, tap again to double jump, hold to glide.
- 收集星光，骑过小屋自动送达；连续送达有倍数，风车 ×2。Deliver starlight to cottages, build streaks; windmills double points.
- 避开石头、草垛、低飞乌鸦和断崖。Avoid rocks, hay bales, low crows and cliffs.
- 每 2 公里进入下一幅名画，并在画册里解锁它的故事。Every 2 km you enter the next painting and unlock its story.

## 画作 Paintings
《星月夜》《麦田群鸦》《向日葵》《罗纳河上的星夜》《夜晚露天咖啡座》《盛开的杏花》。
All six are public-domain works by Vincent van Gogh; images are fetched from Wikimedia Commons at deploy time (see `scripts/fetch_paintings.py`). Everything else (code, in-game art, music) is original.

## 本地运行 Run locally
```
python3 -m http.server 8000
```
Without the downloaded images the game uses its own painterly fallback art.
