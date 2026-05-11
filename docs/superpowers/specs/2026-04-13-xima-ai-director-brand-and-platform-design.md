# Xima AI Director Brand And Platform Design

## 1. 背景

当前项目是 `BigBanana AI Director`，默认接入 `https://api.antsk.cn/`，并在前端界面、账户中心、README、SEO 与导流内容中大量使用 `BigBanana` / `AntSK` 品牌与链接。

本次二次开发目标不是重做创作引擎，也不是改变核心工作流，而是在 **不动核心 Director 能力与主 UI 结构** 的前提下，把项目改造成 `Xima AI Director` 版本。

---

## 2. 目标

### 2.1 产品目标

将项目默认呈现与默认联结对象统一切换为：

- 产品名：`Xima AI Director`
- 默认 AI 平台：`https://rebuild.xima.ai/`

### 2.2 工程目标

在不改动核心 AI 业务主链路的前提下，完成以下替换：

- 默认 endpoint 切换到 Xima
- `/account` 完整保留，但品牌与联结平台切换到 Xima
- onboarding、Model Config、Dashboard、README、SEO、对外导流内容统一改为 Xima
- 保留对其他兼容 `new-api` 站点的接入兼容能力；若当前前端缺少显式切换入口，则补一个最小可用入口

---

## 3. 非目标

本轮不包含以下事项：

- 不重写 `services/ai/*` 主调用协议
- 不改 Script / Assets / Director / Export 的核心工作流
- 不改 Director 核心生成能力
- 不改主要 UI 结构与交互布局
- 不把产品重构成只允许连接 Xima 的单站系统

---

## 4. 需求边界

### 4.1 必须满足

- 默认平台为 `https://rebuild.xima.ai/`
- 默认品牌为 `Xima AI Director`
- `/account` 功能完整保留
- 其他 `new-api` 站点兼容能力保留
- 不再保留 `AntSK` / `BigBanana` 的对外导流内容

### 4.2 允许暂存

- 若 Xima 的某些图片、链接、二维码、下载资源尚未给齐，可先列入待补清单
- 缺失资源不回退到旧品牌

---

## 5. 方案对比

### 方案 A：最小替换

只改默认 endpoint 和少量可见文案。

优点：

- 改动最小
- 风险最低

缺点：

- 品牌残留多
- `/account`、README、SEO、资源位容易出现旧品牌痕迹

### 方案 B：品牌与接入层完整替换

保留核心工作流和 Director 结构，只替换品牌层、默认平台层、账户中心与对外导流内容。

优点：

- 最符合本轮目标
- 风险可控
- 可快速交付 Xima 版本

缺点：

- 需要系统清点链接、文案与静态资源

### 方案 C：平台抽象先行

先抽象出完整多品牌、多平台配置层，再接入 Xima。

优点：

- 长期维护最干净

缺点：

- 本轮改造成本偏高
- 容易超出“不动核心 UI/业务”的边界

### 推荐方案

采用 **方案 B**，但实现时吸收部分方案 C 思路：

- 做 Xima 的完整替换
- 同时尽量把品牌信息与默认平台信息集中管理
- 不继续增加新的散落硬编码

---

## 6. 总体设计

本次改造拆成两层：

### 6.1 品牌配置层

负责 `Xima AI Director` 在前端如何呈现。

涵盖：

- 应用名
- 平台名
- 标题和说明文案
- 官网、帮助、注册链接
- logo / favicon / OG 图 / 二维码
- Dashboard / onboarding / account-center / README / SEO 文案

### 6.2 默认平台配置层

负责系统默认连接哪个 `new-api` 平台。

涵盖：

- 默认 endpoint = `https://rebuild.xima.ai/`
- 默认平台显示名 = `Xima`
- onboarding、Model Config、`/account` 的默认站点语义
- 保留兼容其他 `new-api` 站点的能力；如果需要，补一个最小切换入口

---

## 7. 当前站点配置统一策略

当前系统中，站点 / endpoint / API Key 相关入口至少存在于：

- onboarding
- Model Config / Global Settings
- `/account` 的 new-api 控制台

如果分别维护默认值，容易造成站点漂移。因此需要统一为单一真相源。

### 7.1 当前代码现状

当前 clone 版代码并没有完成 endpoint 真相源统一，实际是拆开的：

- `services/newApiService.ts`
  - 维护 `DEFAULT_NEW_API_ENDPOINT`
  - 维护 `bigbanana_new_api_endpoint`
  - 维护 `bigbanana_new_api_session`
- `App.tsx` / `services/modelRegistry.ts`
  - 通过 `antsk_api_key` 与 `globalApiKey` 维护主流程默认 API Key
- onboarding
  - 当前只配置 API Key，不配置 base URL
- `/account`
  - 当前读取 `newApiService` 的 endpoint，但没有现成的显式切换 UI

### 7.2 目标收口方案

实施时建议显式增加一个“平台配置统一”子任务，把当前拆开的 endpoint / API Key 语义收口。

推荐方向：

- endpoint 统一收口到同一套共享配置
- `newApiService` 继续负责 session 和账户接口包装
- App / onboarding / `/account` / Model Config 统一消费共享配置

这里的重点不是“一定要沿用现有 `modelRegistry` 设计”，而是 **必须形成单一真相源**，避免 endpoint、session、API Key 分散漂移。

### 7.3 `newApiService` 定位

`services/newApiService.ts` 继续作为调用包装层：

- 读取当前 endpoint
- 管理 session
- 调用 new-api 账户能力

但不应该再与主创作流程形成平行且互不感知的另一套平台默认值。

### 7.4 行为要求

- 首次进入默认连接 Xima
- `/account` 默认也是 Xima
- 切换 endpoint 后，账户中心和 AI 调用一起指向新的当前站点
- 切换 endpoint 时清理旧 session，避免跨站残留

---

## 8. 品牌替换设计

### 8.1 品牌信息集中化

建议增加品牌集中配置模块，例如：

- `constants/brand.ts`
- `constants/platform.ts`

建议集中维护：

- `APP_NAME`
- `PLATFORM_NAME`
- `COMPANY_NAME`
- `OFFICIAL_WEBSITE_URL`
- `HELP_URL`
- `SIGNUP_URL`
- `TOPUP_URL`
- `DOWNLOAD_URL`
- `COMMUNITY_URL`
- `SEO_TITLE`
- `SEO_DESCRIPTION`

### 8.2 页面消费方式

以下入口优先从集中配置取值，而不是写死字符串：

- `index.html`
- `index.tsx`
- `App.tsx`
- `components/Dashboard.tsx`
- `components/Sidebar.tsx`
- `components/Onboarding/*`
- `components/ModelConfig/*`
- `components/ModelManagerTab.tsx`
- `components/NewApiConsole.tsx`
- `services/ai/apiCore.ts`
- `services/adapters/chatAdapter.ts`
- `README.md`

### 8.3 缺失资源策略

- 有 Xima 对应资源时直接替换
- 暂缺资源时列入待补清单
- 不保留旧品牌导流内容

---

## 9. `/account` 账户中心设计

### 9.1 功能定位

`/account` 是项目内置的 `new-api` 账户中心页面，不是外链，也不是单独产品。

本轮改造后，它的定位应为：

`Xima AI Director 内置的 Xima 平台账户中心`

### 9.2 功能要求

完整保留以下能力：

- 登录 / 注册 / 2FA
- 账户总览
- 充值 / 兑换码 / 订阅
- Token 管理
- 使用日志
- 任务日志
- 一键设为当前站点默认 API Key

### 9.3 设计原则

- 页面品牌改成 Xima
- 默认联结 Xima
- 保留当前站点切换后的兼容行为
- 页面不成为新的平台配置真相源，只消费共享站点配置

### 9.4 现状差异说明

当前 clone 版代码中：

- `/account` 默认读取 `newApiService` 的 endpoint
- 页面里没有现成的 endpoint 切换 UI
- 如果要满足“默认 Xima，但保留其他 new-api 站点兼容能力”，实现上需要补一个最小站点切换入口

建议入口位置二选一：

- `/account` 顶部
- Model Config / Global Settings

不建议把切换入口放进 onboarding 首屏，避免新用户路径复杂化。

### 9.5 文案策略

- 页面主叙事默认围绕 Xima
- 当用户手动切换站点后，用“当前连接站点”一类文案兜底
- 避免在所有动态语义位置死写 Xima，防止切站后文案错误

---

## 10. 改造范围分层

### 10.1 必须替换

- 默认平台接入
- onboarding
- Model Config
- `/account`
- Dashboard 对外入口
- Sidebar / MobileWarning / console banner
- `apiCore` / `chatAdapter` / 旧错误提示中的平台名
- README
- SEO / title / meta / OG
- 所有 `AntSK` / `BigBanana` 导流内容

### 10.2 建议纳入

- 英文 / 日文 README
- 静态品牌图
- favicon
- 社群二维码
- 分享图

### 10.3 暂不改动

- `services/ai/scriptService.ts`
- `services/ai/visualService.ts`
- `services/ai/videoService.ts`
- `services/ai/shotService.ts`
- `StageScript`
- `StageAssets`
- `StageDirector`
- `StageExport`
- `types.ts` 主模型
- `storageService.ts` 主存储结构

---

## 11. 实施阶段

### 阶段 1：默认平台切换

目标：

先让整个系统默认接入 Xima。

涉及：

- `services/modelRegistry.ts`
- `services/newApiService.ts`
- `App.tsx`
- `.env.example`
- onboarding / Model Config 默认站点展示
- 必要时增加一个最小 endpoint 切换入口

### 阶段 2：品牌文本替换

目标：

把可见品牌从 `BigBanana / AntSK` 替换为 `Xima AI Director / Xima`。

涉及：

- `index.html`
- `index.tsx`
- `App.tsx`
- `components/Dashboard.tsx`
- `components/Sidebar.tsx`
- `components/Onboarding/*`
- `components/ModelConfig/*`
- `components/ModelManagerTab.tsx`
- `components/NewApiConsole.tsx`
- `services/ai/apiCore.ts`
- `services/adapters/chatAdapter.ts`
- `README.md`

### 阶段 3：外链与资源替换

目标：

替换官网、帮助、注册、社群、二维码、logo、下载资源。

### 阶段 4：一致性收口

目标：

- 品牌与默认平台配置集中化
- 清理散落硬编码
- 更新工程文档

---

## 12. 风险分析

### 12.1 主要风险

- 默认 endpoint 在不同入口不一致
- `/account` 与主 AI 调用串站
- 多站点兼容能力被误伤，或没有显式入口
- 品牌替换不彻底
- 外链与二维码替换不完整

### 12.2 高风险区域

- `App.tsx`
- `services/modelRegistry.ts`
- `services/newApiService.ts`
- `components/NewApiConsole.tsx`
- `components/Onboarding/*`
- `components/ModelConfig/*`
- `components/ModelManagerTab.tsx`
- `components/Sidebar.tsx`
- `index.html`
- `README.md`

---

## 13. 回归检查点

### 13.1 平台默认值

- 默认 endpoint 为 `https://rebuild.xima.ai/`
- onboarding 默认站点为 Xima
- `/account` 默认请求 Xima
- Model Config 默认站点为 Xima

### 13.2 联结一致性

- `/account` 设置当前站点默认 API Key 后，主流程可直接使用
- 切换 endpoint 后，旧 session 被清理
- AI 调用和账户中心始终使用同一个当前站点

### 13.3 多站点兼容

- 用户可切换其他兼容 `new-api` 站点，或者至少存在一个明确、最小的切换入口
- 切站后 `/account` 与主调用仍然可用

### 13.4 品牌一致性

- 页面标题、README、SEO、onboarding、Dashboard、`/account` 不再出现旧品牌导流内容

### 13.5 核心能力不受影响

- Script / Assets / Director / Export 主流程保持可用
- Director 核心能力不受品牌替换影响

---

## 14. 验收标准

### 必须通过

- 产品默认呈现为 `Xima AI Director`
- 默认平台为 `https://rebuild.xima.ai/`
- `/account` 完整可用，并默认联结 Xima
- 其他 `new-api` 站点兼容能力保留，且有明确的切换方案
- 不再保留旧品牌导流内容
- 不影响核心创作链路

### 可后补

- 个别 Xima 资源尚未交付，但必须有明确待补清单

---

## 15. 待补资源清单机制

建议在实施时维护单独清单，至少覆盖：

- 官网 URL
- 注册 / 登录 URL
- 帮助文档 URL
- 充值页 URL
- 社群二维码
- logo
- favicon
- 分享图
- 下载链接
- 公司展示名

原则：

- 缺失则列清单
- 不回退旧品牌

---

## 16. 推荐读码与实施顺序

先读：

1. `App.tsx`
2. `services/modelRegistry.ts`
3. `services/newApiService.ts`
4. `components/NewApiConsole.tsx`
5. `components/Onboarding/*`
6. `components/ModelConfig/*`
7. `components/Dashboard.tsx`
8. `index.html`
9. `README.md`

建议实施顺序：

1. 先改默认平台
2. 再改品牌文本
3. 再改 `/account`
4. 再替换资源与外链
5. 最后做收口整理

---

## 17. 结论

本次改造本质上是：

**在保持核心创作引擎稳定的前提下，完成 BigBanana -> Xima 的品牌和默认平台替换。**

最优路径不是大重构，而是：

- 收口默认平台配置
- 集中品牌信息
- 替换账户中心与对外导流内容
- 保留兼容多站点能力
- 不触碰核心 AI 工作流主干

这条路径能以较低风险交付一个可继续迭代的 `Xima AI Director` 版本。
