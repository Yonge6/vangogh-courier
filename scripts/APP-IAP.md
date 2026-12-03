# App 内购交接说明（给 Codex）

网页部分（解锁卡片、各入口的锁、和 App 的对接）已经在本仓库做好。App 这边要做的是：用苹果内购卖「完整版」，把购买结果告诉网页。**不要改网页文件**（`game3d.js`、`index.html`、`style.css` 等）；需要网页配合的地方，写下来交回给 Claude。

## 1. 商品和规则

- 只有一个商品：**完整版**，一次买断（Non-Consumable），价格 **US$2.99**（App Store Connect 里选对应价格档，各地区由苹果换算）。
- 商品 ID 建议：`<Bundle ID>.fullversion`。
- 免费：前两幅画（星月夜、麦田群鸦）。完整版解锁其余全部画，**包括以后新增的画**。商品描述里可以这么写，但不要承诺具体的数量或日期。
- **老用户免费**：在本次内购版本发布之前就装过 App 的人，视为已拥有完整版。用 StoreKit 2 的 `AppTransaction.shared` 读 `originalAppVersion`；iOS 上这个值是**构建号**（CFBundleVersion），要和「第一个带内购的版本的构建号」比较，小于它的就算老用户。
  - **只在 `AppTransaction.environment == .production` 时做这个比较。** 沙盒、Xcode 和 App 审核环境里 `originalAppVersion` 固定是 `1.0`，按构建号比较会把审核员也判成老用户、看不到购买入口，审核会被拒。非正式环境一律按新用户处理，老用户迁移单独用 StoreKit 测试配置验证。
  - 拿不到 AppTransaction 时（离线），用上次缓存的结果。
- 只能用苹果内购，App 里不能出现任何引导去网页付款的链接或文字。

## 2. 和网页的对接约定（网页已按这个实现）

App 必须继续注入现有的 `window.swirlstarNativeApp`（网页靠它判断自己在 App 里）。在此基础上新增：

**① 网页 → App**：注册 WKScriptMessageHandler，名字叫 `swirlstarStore`。网页会发：

```js
webkit.messageHandlers.swirlstarStore.postMessage({ action: 'query' })   // 页面加载时：请回报当前状态
webkit.messageHandlers.swirlstarStore.postMessage({ action: 'buy' })     // 玩家点「解锁全部」
webkit.messageHandlers.swirlstarStore.postMessage({ action: 'restore' }) // 玩家点「恢复购买」
```

**② App → 网页**：调用 `window.swirlstarStoreUpdate({...})`（用 `evaluateJavaScript`），参数：

| 字段 | 类型 | 说明 |
|---|---|---|
| `full` | 布尔 | 是否拥有完整版（买过、恢复成功或老用户都是 `true`）。每次回话都带上。 |
| `price` | 字符串 | 本地化价格，直接用 StoreKit 的 `product.displayPrice`（例如 `US$2.99`、`¥22.00`）。取不到就不传。 |
| `status` | 字符串 | 见下表。 |

`status` 取值：

| 值 | 什么时候发 | 网页的反应 |
|---|---|---|
| `ready` | 回复 `query`，或状态有变化但不是由某次操作引起 | 只更新锁和价格；**`ready` 只能解锁，不能重新上锁**（防止迟到的查询回包撤销刚完成的购买） |
| `revoked` | 退款或购买被撤销，同时 `full: false` | 重新上锁（唯一能重新上锁的状态） |
| `purchasing` | 购买窗口已经弹出 | 按钮变成「正在连接 App Store…」并禁用 |
| `purchased` | 购买成功并已 `finish()`，同时 `full: true` | 关卡片、提示已解锁、继续进刚才要去的画 |
| `restored` | 恢复成功，同时 `full: true` | 同上 |
| `nothing` | 恢复后没找到购买记录（`full: false`） | 提示「没有找到可以恢复的购买记录」 |
| `cancelled` | 玩家在苹果窗口里取消 | 按钮恢复，不提示 |
| `pending` | 家长审批等待中（Ask to Buy） | 提示等待确认；以后通过了再发一次 `full: true` 的 `ready` 或 `purchased` |
| `failed` | 其他错误 | 提示稍后再试 |

**③ 启动时预先告知（建议）**：用 `WKUserScript`（`atDocumentStart`）在页面脚本之前设好
`window.swirlstarStoreState = { full: <缓存的结果>, price: '<缓存的价格>' }`，这样离线或刚启动时，买过的人也不会先看到锁。拿到 StoreKit 的确切结果后，再发一次 `swirlstarStoreUpdate`。

**④ 其他要求**
- 监听 `Transaction.updates`：退款或撤销（`revocationDate` 不为空）时发 `{ full: false, status: 'revoked' }`；在别的设备上买了也要能同步过来（发 `{ full: true, status: 'ready' }`）。
- 购买窗口弹出后 120 秒还没有最终回话，网页会恢复按钮并重新发 `query`，App 照常回报即可。
- `restore` 用 `AppStore.sync()`，然后检查 `Transaction.currentEntitlements`。
- 网页做了兼容：**没有注册 `swirlstarStore` 的旧版 App 会全部开放**。所以网页可以先上线，不会锁住还没更新的 App 用户。新版 App 一旦注册了 `swirlstarStore`，就必须能正确回报 `full`，否则老用户会被锁住。

## 3. 网页内容从哪来

- 如果 App 加载的是线上网站（star.wonderelian.com），网页上线后自动生效，不用重新打包网页。
- 如果 App 内置了一份网页，请从 `gh-pages` 分支的最新提交重新打包（需要包含 `?v=116` 或更新的 `index.html`）。

## 4. 测试清单（交付前都要跑一遍）

用 StoreKit Configuration 文件和沙盒账号测试：

1. 新装用户：第 3 到 6 幅画上锁；菜单、画廊、骑完麦田群鸦的金色画框处都会弹出解锁卡片；按钮上显示本地化价格。
2. 购买成功：卡片关闭，在画框处购买的直接进入向日葵；重启 App 后仍然解锁；飞行模式下启动也仍然解锁。
3. 取消购买：按钮恢复，不提示错误。
4. 恢复购买：删除 App 重装后点「恢复购买」能解锁；没买过的账号恢复时提示没找到记录。
5. Ask to Buy：显示等待确认；批准后自动解锁。
6. 退款（StoreKit 测试里撤销交易）：发 `revoked`，重新上锁。
7. 老用户：用旧构建号模拟（或在 StoreKit 测试里设置 `originalAppVersion`），确认直接是完整版，不弹卡片。
8. 网页自测入口：在 Safari Web Inspector 控制台里调用 `swirlstarStoreUpdate({ full: true, status: 'ready' })`，应该立刻全部解锁（只在 App 里有效）。

## 5. 上架前

- 在 App Store Connect 建好这个内购商品（价格、显示名「完整版 / Full Version」、描述、审核截图用解锁卡片的截图），和新版本一起提交审核。建商品、填价格、提交审核需要账号所有者操作，Codex 准备好材料和步骤，交给用户点。
- App 描述里写明：前两幅画免费，完整版一次买断，解锁其余画作和以后新增的画。
- 隐私说明不受影响：内购不收集新的个人数据。

## 6. 验收标准

上面 8 项测试都通过；网页文件没有改动；交回说明写清楚商品 ID、第一个带内购版本的构建号，以及 App 加载的是线上网页还是内置网页。
