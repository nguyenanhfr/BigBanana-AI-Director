# Xima 品牌与资源替换清单

> 更新时间：2026-04-20（晚）
> 目标：记录阶段 3 的资源替换现状，区分“前端已替换完成的运行资源”和“仍需 Xima 平台/设计补齐的正式资产”。

## 当前结论

- 已完成：
  - 运行中的页面、SEO 和分享资源已经切到 `public/branding/*`
  - 首页、Onboarding、Sidebar、移动端提示、社群弹层都不再消费旧 `BigBanana` 静态资源
  - `favicon.ico` 已重新生成，不再指向旧香蕉图标
  - 本轮已删除不再使用的品牌候选图和中间产物
- 仍待补齐：
  - 正式官网 / 帮助 / 注册 / 充值 / 下载 / 社区拆分链接
  - 正式社群二维码
  - 正式品牌 logo 包和最终版分享图

## 当前运行资源

当前前端实际使用的是这组新资源：

| 资源 | 当前路径 | 使用位置 |
| --- | --- | --- |
| 主 logo | `public/branding/xima-logo.png` | 品牌物料与后续横版展示资源 |
| 品牌 mark | `public/branding/xima-mark.png` | `components/Sidebar.tsx` `App.tsx` `components/Onboarding/WelcomePage.tsx` |
| PNG 图标 | `public/branding/xima-mark.png` | `index.html` `favicon.ico` 来源图 |
| 分享图 | `public/branding/og-image.png` | `index.html` `public/sitemap.xml` |
| 社群海报 | `public/branding/xima-community-qr.png` | `components/Dashboard.tsx` |
| 客服/备用入口海报 | `public/branding/xima-support-qr.png` | `components/Dashboard.tsx` |

## 当前证据

### 1. 本地首页已切到 Xima 资源

替换后的当前截图：

![当前本地首页截图（替换后）](./assets/branding/local-home-current.png)

历史问题截图（替换前）：

![历史本地首页截图（替换前）](./assets/branding/local-dashboard-full.png)

补充说明：

- 当前代码已切到 `public/branding/*`
- 2026-04-20 本地复验中，Onboarding 顶部已经显示新的 Xima logo，而不是旧 BigBanana 香蕉图

### 2. 当前正在使用的 Xima logo

![当前 Xima logo](../public/branding/xima-logo.png)

### 3. 当前正在使用的 Xima mark / favicon 来源图

![当前 Xima mark](../public/branding/xima-mark.png)

### 4. 当前正在使用的 Xima 分享图

![当前 Xima 分享图](../public/branding/og-image.png)

### 5. 当前社群入口已替换为 Xima 海报图

主社群入口：

![当前社群海报](../public/branding/xima-community-qr.png)

客服 / 备用入口：

![当前客服海报](../public/branding/xima-support-qr.png)

弹层运行态截图：

![当前交流群弹层截图](./assets/branding/group-modal-current.png)

### 6. 当前可参考的 Xima 页面

![Xima 当前首页参考](./assets/branding/xima-home.png)

补充说明：

- `https://rebuild.xima.ai` 当前可访问
- `https://docs.xima.ai` 在前次排查中仍不可访问，不能作为稳定帮助入口

## 已从运行路径移除的旧资源

这些文件目前仍可能留在仓库里，但已经不再被运行中页面使用：

| 旧资源 | 原文件 | 原使用位置 | 当前状态 |
| --- | --- | --- | --- |
| 旧 BigBanana logo | `logo.png` | `Sidebar` `WelcomePage` `App` `index.html` | 已移出运行路径 |
| 旧 BigBanana favicon | `favicon.ico` | `index.html` | 已重生成为新的 Xima favicon |
| 旧 BigBanana 群二维码 | `images/qrcode.jpg` | `Dashboard` 弹层 | 已移出运行路径 |
| 旧 BigBanana 微信码 | `images/wx.jpg` | `Dashboard` 弹层 | 已移出运行路径 |

## 仍需平台 / 设计补齐的正式资源

当前前端已经完成“去旧品牌露出”和“临时 Xima 化”，但下面这些仍需要平台或设计提供正式版本：

| 类别 | 当前值 | 当前状态 | 期望补齐 |
| --- | --- | --- | --- |
| 官网 / 主入口 | `https://xima.ai/` | 已确认 | 已切换为正式官网入口 |
| 帮助 / 用户手册 | `https://rebuild.xima.ai` | 仅占位 | 补稳定帮助中心 URL |
| 注册 / 登录 | `https://xima.ai/` | 已确认 | 当前按官网主入口处理 |
| 充值 / 额度页 | `https://rebuild.xima.ai` | 仅占位 | 补可对外展示的账户充值页 |
| 下载页 | `https://rebuild.xima.ai` | 当前没有浏览器可见入口 | 补正式下载页或明确“暂无桌面版” |
| 社区页 | `https://rebuild.xima.ai` | 仅占位 | 补社区主页或社群聚合页 |
| DirectorHub / 资源平台 | 当前文案入口存在，但链接实际复用官网 | 浏览器里没有独立页面入口；Dashboard 的“Xima 资源共创平台”和 Sidebar 的“创作主页”都跳官网 | 若后续有独立资源平台，再补正式 URL；否则保持官网语义即可 |
| 正式 logo 包 | 当前为手动截图裁切得到的临时版 | 可用，但黑底、非透明、非设计定稿 | 补正式 logo、favicon、apple-touch-icon |
| 正式社群二维码 | 当前为品牌海报底图 | 不可扫码，仅用于占位与去旧品牌露出 | 补可扫码正式二维码 |
| 正式分享图 | 当前为 AI 生成临时版 | 可用，但仍建议品牌规范化 | 如有品牌规范，补最终 OG/Twitter 图 |

## 原本旧链接备查

这些链接来自改品牌前的真实仓库，可作为平台和设计回溯参考：

| 用途 | 旧链接 |
| --- | --- |
| 官网 | `https://tree456.com/` |
| 创作工坊 / 轻量工具平台 | `https://bigbanana.tree456.com/` |
| DirectorHub 资源平台 | `https://directorhub.tree456.com/` |
| 用户手册 | `https://ocnf8yod3ljg.feishu.cn/wiki/TLjKwROQ0iIyg8kjjDhcU1TlnVg` |
| AntSK 平台注册 / 购买 | `https://api.antsk.cn/` |
| Windows 下载 | `https://pan.quark.cn/s/dfbfe01eefdf` |
| 旧分享图 | `https://director.tree456.com/UI.png` |

## 当前源码中的关键位置

| 场景 | 位置 |
| --- | --- |
| 品牌链接与资源常量 | `constants/brand.ts` |
| 侧边栏品牌 mark | `components/Sidebar.tsx` |
| Onboarding 主 logo | `components/Onboarding/WelcomePage.tsx` |
| 移动端提示页品牌 mark | `App.tsx` |
| Dashboard 社群弹层 | `components/Dashboard.tsx` |
| SEO / favicon / 分享图 | `index.html` |
| sitemap 图片资源 | `public/sitemap.xml` |

## 前端已完成的阶段 3 项

1. 新增 `public/branding/*` 品牌资产目录
2. Sidebar / Onboarding / App 改为使用新的 Xima 资源
3. Dashboard 社群弹层改为使用新的 Xima 海报图，而不是旧 BigBanana 二维码
4. `index.html` 和 `public/sitemap.xml` 改为使用新的 Xima favicon / OG 图
5. `favicon.ico` 已按当前 Xima mark 重新生成
6. 已清理废弃的候选图目录和中间品牌文件

## 后续建议

1. 平台侧补正式链接后，直接更新 `constants/brand.ts`
2. 设计侧补正式 logo / 二维码 / 分享图后，直接覆盖 `public/branding/*`
3. 正式资源到位后，再补一版 README 和对外截图

## 结论

阶段 3 现在已经从“只有清单，没有替换”推进到“运行中的资源已完成 Xima 化”，并且临时品牌图已经接入实际页面。

当前剩下的不是代码接线问题，而是正式品牌资产与正式对外链接还没到位。
