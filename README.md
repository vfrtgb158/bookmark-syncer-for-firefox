# Bookmark Syncer for Firefox

Firefox 版书签同步扩展：把书签栏备份/同步到 GitHub Gist 或 Gitee Gist，无需自建服务端。

它是 [Hisheng / bookmark-syncer](https://github.com/Hishengs/bookmark-syncer)（Edge/Chrome 版）的 Firefox 移植版，**与 Edge 版共用同一份 Gist 数据**，可以做到 Firefox ⇄ Edge 双向同步书签栏。

## 为什么做这个插件

原插件只发布在 Edge/Chrome 商店，工作中同时需要用 Edge 和 Firefox，但原作者并没有做Firefox版的插件，之前无奈一直用用另外一个插件。而我不希望为了同步书签，额外引入一个云端账号或第三方同步服务——手头已经有 Edge 上在用的 Bookmark Syncer，书签就躺在 GitHub Gist 里，功能比较简单，原仓库数年没有更新了，左右也等不到原作者开发Firefox版插件。

于是就把它移植到 Firefox，Firefox的书签格式跟Edge版有很大的不同，本项目目标是三点：

1. **数据不用搬家**：继续用同一份 Gist，Firefox 和 Edge 各同步各的，并以Edge版为主，兼容原插件；
2. **不依赖服务端**：Gist 只是文本存储，token 存本地，隐私不外泄；
3. **行为对齐**：界面（菜单、文案、图标、绿色主题）与原插件保持一致，换浏览器不用重新学习。

## 功能

- **同步书签到本地**：从 Gist 拉取书签树，与本地书签栏做增量对齐
- **同步书签到远端**：把本地书签栏上传到 Gist（覆盖远端）
- **清空本地书签**：清空书签栏下的所有条目
- **设置**：选择存储服务（GitHub / Gitee）、填写 Access Token、切换界面语言
- **帮助/收藏**：跳转本项目仓库
- 中英双语界面，默认跟随浏览器，也可在设置里手动指定

同步范围与原插件一致：只处理**书签栏**，「书签菜单 / 其他书签 / 移动设备书签」不参与同步。

## 与原插件的不同

| 方面       | 原插件（Edge/Chrome）                  | 本移植版（Firefox）                                                                                                                                                              |
| -------- | --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 书签 API   | `chrome.*` 回调式                    | `browser.*` Promise 式                                                                                                                                                      |
| 书签栏定位    | 取根节点 `children[0]`                | Firefox 根节点 `children[0]` 是「书签菜单」，改为按 guid `toolbar_____`（Chromium 为 `1`）定位                                                                                                |
| 上传格式     | 直接上传浏览器原生书签树                      | 上传前规范化为 Chromium 同构结构：根 `id: "0"`、书签栏排第一且 `id: "1"`、去掉 Firefox 专有的 `type`、丢弃分隔符。否则 Edge 端会报 `Invalid bookmark` 或读到错的书签夹                                                    |
| 确认/提示    | `window.confirm` / `window.alert` | Firefox 的 popup 不支持这些对话框，改为页面内确认弹窗 + 底部 toast；popup 已关闭时改发系统通知                                                                                                             |
| 同步执行位置   | 在 popup 页面里执行                     | 移到后台脚本执行。popup 关闭不会中断，避免只写入半份数据造成重复                                                                                                                                        |
| 同步策略     | 每次清空书签栏后整树重建                      | **增量同步**：与Edge支持快速写入内存的方式不同，Firefox仅支持将书签一条一条地写入sqlite，量大速度就非常慢，实测110条同步时间需要8-11秒，因此采用增量同步，按「目录标题 / 书签 URL+标题」比对，只创建缺失、更新标题、删除多余，并用 `bookmarks.move` 把顺序对齐到远端；内容变化小时更新瞬间完成 |
| Gitee 鉴权 | `Authorization` 头                 | Gitee 只支持 query 传参，改为 `?access_token=`（原写法在 Gitee 上不生效）                                                                                                                    |
| 大文件读取    | `raw_url` 被拼上 API 前缀，导致 URL 错误    | 直接 `fetch(raw_url)`，Gist 内容超限被截断时可正常下载                                                                                                                                     |
| 界面语言     | 跟随浏览器                             | 跟随浏览器，或手动切换中文/English                                                                                                                                                      |
| 其他       | 打包了未使用的 axios                     | 移除无用依赖；权限收敛为 `bookmarks` / `storage` / `notifications`                                                                                                                     |

## 安装

### 正式版
直接到扩展商店安装或下载本项目到本地后安装

### 开发版
1. 打开 Firefox，地址栏输入 `about:debugging#/runtime/this-firefox`
2. 点击「临时载入附加组件」，选择本目录下的 `manifest.json`
3. 点击工具栏的 Bookmark Syncer 图标 → 「设置」，填写 Access Token 后保存


## 获取 Access Token

**GitHub**：访问 <https://github.com/settings/tokens> → Generate new token，勾选 `gist` 权限，复制形如 `ghp_xxxx` 的 token。

**Gitee**：访问 <https://gitee.com/personal_access_tokens> 生成，勾选 `gists` 相关权限。

首次同步时，扩展会自动在对应服务上查找或创建一个描述为 `my gist for bookmark sync` 的私有 Gist，文件名为 `bookmark`。

## 使用建议

- 首次同步（本地书签栏为空）需要逐条创建，耗时取决于书签数量；之后都是增量，通常几十毫秒。
- 「同步书签到本地」只影响书签栏，不会动其他书签目录。
- 换浏览器或重装时，先在**有数据的一侧**点「同步书签到远端」，再到另一侧点「同步书签到本地」。

## 权限说明

| 权限                                                                                      | 用途                                 |
| --------------------------------------------------------------------------------------- | ---------------------------------- |
| `bookmarks`                                                                             | 读写书签栏                              |
| `storage`                                                                               | 保存配置与 Gist 缓存（`storage.sync`，可跨设备） |
| `notifications`                                                                         | popup 关闭时反馈同步结果                    |
| `https://api.github.com/*`、`https://gist.githubusercontent.com/*`、`https://gitee.com/*` | 读写 Gist                            |

## 数据与隐私

本扩展没有自建服务端，也不做任何统计或数据上报。为满足 AMO 对 MV3 扩展的要求，`manifest.json` 中声明了：

```json
"data_collection_permissions": {
  "required": ["bookmarksInfo", "authenticationInfo"]
}
```

对应的事实是：

- **书签数据**（`bookmarksInfo`）：只有当你点击「同步书签到远端」时，书签栏内容才会被上传到你自己的 GitHub / Gitee Gist（私有 Gist）；
- **鉴权信息**（`authenticationInfo`）：你填写的 Access Token 保存在浏览器本地（`storage.sync`，用于跨设备同步配置），仅用于调用你选择的 Gist 服务；
- 除上述之外，扩展不会读取、收集或传输任何其他数据。

## 已知限制

- WebExtension 没有批量写书签的接口（`bookmarks.create` 只接受单个对象，也没有 `import()`），只能逐条调用，单条约 10ms 是 Firefox 自身事务成本。
- 同一目录下若存在「标题和 URL 完全相同」的重复条目，匹配采用先到先得，两条之间的相对顺序可能互换（内容与条数不受影响）。
- 分隔符（separator）不跨端保留，因为 Chromium 书签 API 无法表达。
- 书签添加时间不参与同步。

## 来源与致谢

本项目是 [Hisheng / bookmark-syncer](https://github.com/Hishengs/bookmark-syncer) 的 Firefox 移植版本：

- 界面布局、菜单文案、图标资源（`icon/`、`assets/img/`）、Gist 读写思路与 i18n 词条均来自原项目；
- 原作者：**Hisheng**（<https://github.com/Hishengs>），原项目同样以 MIT 协议开源；
- 感谢原作者的这份小而好用的工具——没有它就没有这个移植版。

如果这个 Firefox 版对你有用，也请去原仓库给原作者点个 ⭐。

## License

[MIT](./LICENSE)
