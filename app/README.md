# 星涡信使 · iOS

用 Xcode 打开 `VanGoghCourier.xcodeproj`，在 Signing & Capabilities 选择开发团队，即可运行到 iPhone、iPad 或模拟器。桌面图标位于 `VanGoghCourier/Assets.xcassets/AppIcon.appiconset/AppIcon.png`，使用 1024 × 1024 的无透明 PNG。

启动画面在 `VanGoghCourier/LaunchScreen.storyboard` 配置，插画位于 `LaunchArtwork.imageset`。WebKit 准备好首屏后，原生启动画面淡出。

当前基线为上架版 1.2（Build 13）。请完整克隆仓库，浅克隆可先运行 `git fetch --unshallow origin`。构建脚本从主线提交 `3d25b87b4d1facfcbe82ba66271dc308876e370d` 读取 H5 v117、Three.js、模型和材质，六幅画取自 `app/Paintings`。无需拉取 `gh-pages`。App 通过 WebKit 从包内加载游戏，联网店铺和外部链接使用各自的 HTTPS 地址。

修改根目录 H5 不会自动更新 iOS 包。若要升级，先核对新网页对 `swirlstarStore` 的支持，再更新 `copy-web-game.sh` 中的提交号并运行 `VanGoghCourierTests`。当前网页版六关免费，直接替换会影响 iOS 购买入口。

包内页面使用固定的 `swirlstar://localhost` 地址。App 内的 `swc3_` 存档保存在 WebKit 持久化数据目录，和 Safari 的网站存档各自独立。切到后台时，壳将场景状态同步给游戏现有的 `visibilitychange` 监听器。返回游戏后，点「继续」恢复骑行。

提交前在仓库根目录运行 `node scripts/check.mjs`。Debug 构建可用 `--verify-game` 启动参数检查主菜单、WebGL、模型、画作、本地存储和第一局。检查会使用临时存储，并把结果写到控制台。

完整版内购的商品设置、审核文案与沙盒验证步骤见 [内购送审交接](IAP-REVIEW.zh.md)。
