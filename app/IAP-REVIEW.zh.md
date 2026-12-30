# 星涡信使梵高之旅 · 完整版内购送审

| 项目 | 填写内容 |
| --- | --- |
| 首个正式内购版本 | iOS 1.2（Build 13） |
| 商品 ID | `com.wonderelian.swirlstarcourier.fullversion` |
| 类型 | 非消耗型（Non-Consumable） |
| 参考名称 | Full Version |
| 基准国家或地区、价格 | 美国，US$2.99，其他地区由 Apple 自动换算 |
| 中文显示名 | 完整版 |
| 中文商品描述 | 一次买断，解锁其余画作及日后新增的画作。 |
| 英文显示名 | Full Version |
| 英文商品描述 | Unlock all current and future paintings. |
| 内置网页 | H5 v117，`gh-pages` 发布提交 `1f3fc4cdf0ba7eea089b2756c14dd24671f1a3d6` |

## App Store 描述补充

**简体中文**　星月夜和麦田群鸦可免费游玩。一次买断完整版，即可解锁其余画作和日后新增的画作。

**English**　Play The Starry Night and Wheatfield with Crows for free. A one-time Full Version purchase unlocks all other paintings and any added in the future.

## App Review 审核备注

> On the main menu, tap the third painting, Sunflowers, to open the Full Version card. Tap Unlock All to purchase through Apple In-App Purchase, or Restore Purchases to restore an existing purchase. The same card is available in the gallery and at the open frame after Wheatfield with Crows. The Starry Night and Wheatfield with Crows remain free. App Review and sandbox users can access the purchase flow. Users whose first production App Store download was before build 13 already have full access.

## 首次送审记录（已上架，新电脑开发无需重复提交）

1. 在 App Store Connect 打开[星涡信使梵高之旅](https://appstoreconnect.apple.com/apps/6840831511/distribution)，进入「变现 → App 内购买项目」，创建表中的非消耗型商品。设置美国区 US$2.99、对应销售地区和两种语言的本地化内容。
2. 在该商品的审核信息里上传 `IAP-review-iPhone.jpg`，填写审核备注。也可用 `IAP-review-iPhone-Duo.jpg`。按上表补充 App Store 描述。
3. 上传签名的 1.2（Build 13），在沙盒 Apple 账号下验证商品加载、购买和恢复。从主菜单第三幅画打开购买卡片，先关闭一次系统购买窗口，确认无错误提示且可再次购买。
4. 在同一个审核提交中选中 1.2（Build 13）和首个内购商品，发布选项选「审核通过后自动发布」。核对两个项目后一起提交。

Apple 帮助：[创建非消耗型内购](https://developer.apple.com/help/app-store-connect/manage-in-app-purchases/create-consumable-or-non-consumable-in-app-purchases)、[沙盒验证](https://developer.apple.com/help/app-review/before-submitting-for-review/configure-in-app-purchases/)、[提交首个内购](https://developer.apple.com/help/app-store-connect/manage-submissions-to-app-review/submit-an-in-app-purchase)。

## 本地验证

在 Xcode 使用共享方案 `VanGoghCourier`。本地运行使用 `FullVersion.storekit`，测试目标 `VanGoghCourierTests` 使用同一份配置和真实包内网页。测试报告包含原生内购状态以及页面解锁、续玩和恢复的结果。沙盒与生产区分开，Build 13 之前的正式获取记录通过模拟签名交易字段验证。

本地 StoreKit 已通过购买、恢复、退款、家长审批、离线缓存和老用户迁移测试。取消购买的按钮状态以页面回调验证，真机沙盒仍需实测系统购买窗口的取消流程。

## H5 联调记录

- v116 在加载期间已绘制菜单。若这时收到完整版权益，游戏可以进画，但菜单上的锁标签可能残留。iOS 壳在收到首屏就绪消息后发送权益，离线缓存仍在脚本启动前注入。
- iPhone Duo 外屏的非对称安全区会推偏 420 px 宽的购买卡片。iOS 壳将卡片限制在安全区内的可用宽度。后续维护 H5 时可用同样的约束。
