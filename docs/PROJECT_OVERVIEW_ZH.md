# Xima AI Director Engineering Overview

## 1. 文档目的

这份文档面向后续要对 `Xima AI Director` 做二次开发的工程师。

它不是产品宣传文档，而是工程视角的项目基线，重点回答这些问题：

- 这个项目实际是怎么运行起来的
- 核心代码和状态分别放在哪
- 哪些模块是主干，哪些是兼容层
- 当前构建、测试、部署链路是什么状态
- 后续改造应该从哪里下手，哪里风险最高

如果你只读一份文档来进入这个仓库，建议先读这份，再按文末“推荐阅读顺序”进入源码。

---

## 2. 一句话结论

这是一个 **前端主导、本地优先存储、通过外部模型 API 完成 AI 生成** 的 AI 漫剧生产工作台。

当前对外品牌和默认接入已经切到：

- 品牌：`Xima AI Director`
- 默认平台：`https://rebuild.xima.ai`

当前仓库协作还有一条明确约束：

- 默认只允许向用户自己的 fork 仓库 `zeromill33/BigBanana-AI-Director` 推送分支
- 不得向上游仓库 `GitXarmoron/BigBanana-AI-Director` 推送代码或创建 PR
- 如需对上游仓库执行推送或 PR 操作，必须由用户单独明确授权

需要注意，仓库里仍保留少量兼容性 legacy 命名，例如：

- IndexedDB 名称：`BigBananaDB`
- localStorage key：`antsk_api_key`、`bigbanana_new_api_endpoint`
- 内置 provider id：`antsk`

这些名称是兼容层，不应再被理解为当前产品品牌或默认平台。

它的工程形态不是“前后端分离业务系统”，而更接近：

`React/Vite 单页应用 + 浏览器本地数据库 + 媒体/API 代理 + 多模型编排`

核心业务闭环是：

`Project -> Series -> Episode -> Script -> Assets -> Director -> Export`

---

## 3. 当前运行形态

### 3.1 开发态

- 启动命令：`npm install` / `npm run dev`
- Dev Server：Vite
- 默认端口：`3000`
- 实测结果：本机 `3000` 被占用时，Vite 自动切换到 `3001`
- Dev 模式已内置两个代理能力：
  - `/api/media-proxy`
  - `/api/new-api`

这意味着本地开发时，不一定需要先起 Docker，也不需要额外本地后端服务。

### 3.2 生产态

- 前端产物：`vite build` 生成 `dist/`
- Web 容器：`nginx`
- 额外容器：
  - `media-proxy`
  - `new-api-proxy`
- Docker 编排：`docker-compose.yaml`
- 对外默认端口：`3005`
- 当前默认测试服部署入口：`npm run deploy:newapiT`
- 部署脚本说明：[`docs/newapiT部署说明.md`](./newapiT部署说明.md)

### 3.3 实测验证

本地已完成的真实验证：

- `npm install` 成功
- `npm run build` 成功
- `npm run dev -- --host 0.0.0.0` 成功
- `curl http://127.0.0.1:3001` 返回 `200 OK`

---

## 4. 顶层目录地图

### 4.1 主目录职责

- `App.tsx`：应用主路由与工作区编排
- `index.tsx`：前端入口，注入 Router / Theme / Alert
- `components/`：页面与业务组件
- `services/`：核心业务逻辑、AI 编排、存储、导出
- `server/`：两个轻量代理服务
- `contexts/`：项目级状态上下文
- `hooks/`：导入导出等复用逻辑
- `types.ts`：核心业务数据结构
- `types/model.ts`：模型注册与能力定义
- `docs/`：历史功能说明与设计文档
- `scripts/`：工程脚本，目前主要是 UTF-8 检查

### 4.2 现阶段最值得优先看的文件

按“先抓主干，再看细节”的原则，优先级如下：

1. `App.tsx`
2. `contexts/ProjectContext.tsx`
3. `types.ts`
4. `services/storageService.ts`
5. `services/ai/index.ts`
6. `services/modelRegistry.ts`
7. `components/StageScript/index.tsx`
8. `components/StageAssets/index.tsx`
9. `components/StageDirector/index.tsx`
10. `components/StageExport/index.tsx`

---

## 5. 路由与页面骨架

主路由在 `App.tsx`：

- `/` -> `Dashboard`
- `/project/:projectId` -> `ProjectOverview`
- `/project/:projectId/characters` -> `CharacterLibraryPage`
- `/project/:projectId/episode/:episodeId` -> `EpisodeWorkspace`
- `/account` -> `NewApiConsole`

### 5.1 页面职责

- `Dashboard`
  - 项目列表
  - 全局资产库入口
  - 全局备份导入导出
  - 系统设置入口

- `ProjectOverview`
  - 单项目的季 / 集管理
  - 项目级导出
  - 项目资产库入口

- `EpisodeWorkspace`
  - 真正的创作工作区
  - 通过 `Episode.stage` 切换五个主阶段

### 5.2 工作区阶段

`Episode.stage` 支持：

- `script`
- `assets`
- `director`
- `export`
- `prompts`

也就是说，**业务主状态不是页面 URL 决定，而是 `Episode` 记录里的 `stage` 字段决定**。

---

## 6. 核心业务对象

核心类型在 `types.ts`，理解这些对象比先看 UI 更重要。

### 6.1 三层容器结构

- `SeriesProject`
  - 项目级容器
  - 持有公共设定、角色库、场景库、道具库

- `Series`
  - 季 / 剧集容器

- `Episode`
  - 真正的工作单元
  - 当前代码里 `ProjectState = Episode`

### 6.2 Episode 是最关键的聚合根

`Episode` 持有：

- `rawScript`
- `scriptData`
- `shots`
- `renderLogs`
- `characterRefs / sceneRefs / propRefs`
- `promptTemplateOverrides`
- `scriptGenerationCheckpoint`
- `stage`

换句话说，**你在单集里看到的大多数创作状态，都落在 `Episode` 上**。

### 6.3 ScriptData 与 Shot

`ScriptData` 代表剧本结构化结果：

- 标题、题材、logline
- 角色、场景、道具
- 段落与场景映射
- 风格与生成元信息

`Shot` 代表导演阶段的镜头单元：

- `actionSummary`
- `dialogue`
- `cameraMovement`
- `shotSize`
- `characters`
- `props`
- `keyframes`
- `interval`
- `nineGrid`
- `dubbing`
- `qualityAssessment`

这两个对象基本定义了“从剧本到镜头到成片”的主流程。

---

## 7. 存储架构

这个项目最大的工程特征之一，是 **没有传统业务后端数据库**。

### 7.1 IndexedDB

`services/storageService.ts` 使用数据库 `BigBananaDB`，当前版本 `DB_VERSION = 3`。

主要 object stores：

- `projects`
- `assetLibrary`
- `seriesProjects`
- `series`
- `episodes`

注意：

- 新架构主用 `seriesProjects / series / episodes`
- `projects` 看起来是历史兼容层，仍然保留了旧接口

### 7.2 localStorage

`localStorage` 用于轻量配置与状态：

- onboarding 完成状态
- 主题
- 模型注册中心状态：`bigbanana_model_registry`
- 全局 API Key：`antsk_api_key`
- new-api endpoint：`bigbanana_new_api_endpoint`
- new-api session：`bigbanana_new_api_session`
- 其他模型 / UI 配置

### 7.3 OPFS

`services/videoStorageService.ts` 使用 OPFS 存视频，避免大体积 base64 长期压在 IndexedDB 里。

典型策略：

- 旧数据 / 临时数据可能还是 data URL
- 进入持久化链路时尝试转为 `opfs://video/...`
- 导出时再 materialize 回可下载内容

### 7.4 存储上的工程含义

- 这是一个“浏览器本地工作台”，不是多人协作 SaaS
- 数据迁移和兼容逻辑非常重要
- 改动 `types.ts` 或 `storageService.ts` 时，需要同时考虑历史数据兼容

---

## 8. ProjectContext 是应用主状态中枢

`contexts/ProjectContext.tsx` 是页面层最关键的状态协调器。

它负责：

- 加载项目、季、集
- 更新项目资产库
- 更新当前集
- 创建 / 删除季与集
- 资产同步

### 8.1 它不是全局 store，但承担了 store 的职责

当前项目没有引入 Redux / Zustand。

`ProjectContext` 实际承担了：

- 页面级共享状态
- DB 持久化入口协调
- 资产库与 Episode 之间的同步桥梁

### 8.2 资产同步机制

项目级资产库与 Episode 内嵌数据之间，不是单纯引用关系，而是：

- `Episode.scriptData.characters/scenes/props` 保存一份副本
- 再通过 `libraryId + libraryVersion + refs` 建立同步关系

相关逻辑主要在：

- `services/characterSyncService.ts`
- `App.tsx` 中的 `AssetSyncBanner`
- `ProjectContext.tsx` 的同步方法

这部分是二开高风险区：

- 你修改资产结构时，必须同时检查项目库、副本、版本同步三层

---

## 9. AI 能力分层

### 9.1 外部入口

UI 层应优先通过：

- `services/aiService.ts`

它是 facade，只负责统一导出，不承载核心逻辑。

### 9.2 核心 AI 目录

`services/ai/` 是真正的 AI 业务中枢：

- `apiCore.ts`
  - API Key 解析
  - base URL 解析
  - 模型选择
  - 重试
  - 超时
  - 流式输出
  - JSON 修复解析

- `scriptService.ts`
  - 剧本结构化
  - 视觉增强
  - Shot 列表生成
  - 续写 / 改写

- `visualService.ts`
  - 美术指导文档
  - 角色 / 场景 / 道具提示词
  - 图像生成
  - 角色九宫格

- `shotService.ts`
  - 关键帧优化
  - 动作建议
  - 子镜头拆分
  - 九宫格 panel 生成与修订

- `videoService.ts`
  - 视频生成
  - 同步 / 异步模型兼容
  - 下载与结果转换

- `audioService.ts`
  - 配音

### 9.3 AI 主调用链

通常模式是：

`UI -> aiService facade -> ai/*Service -> apiCore -> provider/model -> remote API`

### 9.4 日志

渲染与生成日志通过：

- `services/renderLogService.ts`

写入 `Episode.renderLogs`，并在导出阶段查看。

---

## 10. 模型与 endpoint 配置体系

这里是当前仓库最需要特别注意的地方之一。

### 10.1 当前主体系：`modelRegistry`

当前主流程已经大量使用：

- `services/modelRegistry.ts`
- `types/model.ts`

职责：

- 内置 provider / model 定义
- active model 管理
- endpoint 与 API Key 关联
- 历史模型迁移
- 兼容别名处理

### 10.2 旧体系：`modelConfigService`

仓库里仍保留：

- `services/modelConfigService.ts`
- `services/modelService.ts`

它们明显是更早期的一套模型配置封装。

### 10.3 工程判断

当前代码是 **新旧体系并存，且平台配置并未完全收口**。

二开时建议：

- 新功能优先接 `modelRegistry`
- 修改旧体系前，先确认是否仍有页面直接依赖
- 不要默认这两套配置是完全等价的

### 10.4 当前 endpoint / API Key 现状

这份 clone 下来的代码里，并不存在一个已经收口完成的“当前 endpoint 共享逻辑”。实际情况是拆开的：

- `services/newApiService.ts`
  - 自己维护默认 endpoint
  - 自己维护 `bigbanana_new_api_endpoint`
  - 自己维护 `bigbanana_new_api_session`
- `App.tsx` / `services/modelRegistry.ts`
  - 通过 `antsk_api_key` 与全局 API key 驱动主流程
- onboarding
  - 当前只配置 API Key，不配置 endpoint
- `/account`
  - 当前读取 `newApiService` 的 endpoint，但没有现成的 endpoint 切换 UI

这意味着：

- endpoint 和 API Key 语义目前是分散的
- `/account` 与主创作流程之间的“同站一致性”需要在二开时显式收口
- 之前把它理解成“已统一到 modelRegistry”是不准确的

---

## 11. 五个业务阶段的代码职责

### 11.1 StageScript

目录：`components/StageScript/`

职责：

- 输入原始故事
- 设定风格、语言、目标时长、模型
- 生成结构化剧本与分镜
- 改写 / 续写脚本

备注：

- 这个模块已经做过组件拆分，但主文件仍然很大
- 强依赖 `services/ai/scriptService.ts`

### 11.2 StageAssets

目录：`components/StageAssets/`

职责：

- 角色、场景、道具的提示词与图片生成
- 上传参考图
- 管理角色变体与九宫格转面图
- 资产沉淀回项目资产库

备注：

- 当前全仓库最大的业务组件之一
- 角色 / 场景 / 道具在这里共用大量交互模式

### 11.3 StageDirector

目录：`components/StageDirector/`

职责：

- 管理镜头
- 生成首帧 / 尾帧
- 生成视频
- 进行九宫格预览
- 生成动作建议
- 配音

备注：

- 这是创作链最复杂的模块
- 同时依赖 prompt、image、video、audio、多种状态机

### 11.4 StageExport

目录：`components/StageExport/`

职责：

- 预览已完成片段
- 合成 master video
- 下载 source assets / 分段 ZIP
- 展示渲染日志

### 11.5 StagePrompts

目录：`components/StagePrompts/`

职责：

- 汇总所有 prompt
- 编辑 prompt
- 管理模板覆盖

这个模块的意义不只是“查看提示词”，它本质上是当前系统里很重要的“人机协作纠偏层”。

---

## 12. Prompt Template 体系

`services/promptTemplateService.ts` 是二开必须理解的另一个核心文件。

它维护了：

- storyboard prompt template
- keyframe prompt template
- nine-grid prompt template
- video prompt template

并支持：

- 默认模板
- 用户 override
- fallback
- 模板渲染

工程上意味着：

- 很多“模型效果问题”未必应该直接去改业务逻辑
- 更适合先判断是否应该改模板层

如果你后续改的是“生成结果质量、语言风格、约束语义”，优先看这里，而不是先改 UI。

---

## 13. 代理层与网络边界

### 13.1 media-proxy

文件：

- `server/mediaProxyServer.mjs`
- `services/mediaFetchService.ts`

职责：

- 解决第三方签名媒体地址的 CORS 问题
- 按 allowlist 拉取远端媒体

默认限制：

- 允许 host 后缀：`volces.com`
- 默认协议：`https`

### 13.2 new-api-proxy

文件：

- `server/newApiProxyCore.mjs`
- `server/newApiProxyServer.mjs`
- `services/newApiService.ts`

职责：

- new-api 登录 / 会话代理
- Cookie 与本地 session 管理
- Token、账单、日志、任务接口代理

### 13.3 工程判断

这两个代理都不是“业务后端”，而是：

- 安全边界
- CORS 与会话兼容层

所以你如果想在这里新增复杂业务逻辑，要非常谨慎，否则会把当前“本地优先”的应用形态改坏。

---

## 14. 导出与备份能力

### 14.1 媒体导出

`services/exportService.ts` 负责：

- 拼接 master video
- ZIP 导出分段视频与素材
- 解析 data URL / OPFS / remote URL

### 14.2 备份导入导出

`hooks/useBackupTransfer.ts` + `storageService.ts` 提供：

- 全局备份
- 项目备份
- 导入合并

这意味着：

- 项目具备“纯前端数据迁移”的可操作能力
- 你做结构变更时，最好顺手考虑导入导出兼容性

---

## 15. 工程质量现状

### 15.1 构建

当前构建是可用的：

- `npm run build` 通过

### 15.2 编码守卫

`scripts/check-utf8.mjs` 会在 build 前执行：

- 检查非法 UTF-8
- 检查 BOM
- 检查可疑私有 Unicode 字符

这说明仓库对编码污染比较敏感。

### 15.3 测试

仓库里有 `tests/`，但目前 `package.json` 没有正式 `test` script。

实测：

- `node --test tests/*.test.ts` 失败

失败原因不是业务断言失败，而是测试运行环境没有正确处理 ESM / TypeScript / 扩展名解析，例如：

- `services/modelRegistry.js` 不存在
- `types/model` 在 Node 原生执行下无法直接解析

结论：

- 当前测试体系不稳定，不能当成可靠回归网
- 后续二开如果涉及核心逻辑，建议优先补可执行的测试入口

### 15.4 文件复杂度热点

当前最大文件 / 模块热点包括：

- `services/ai/scriptService.ts`
- `components/StageAssets/index.tsx`
- `components/StageDirector/index.tsx`
- `components/StageScript/index.tsx`
- `services/ai/visualService.ts`
- `services/promptTemplateService.ts`
- `services/modelRegistry.ts`
- `services/ai/apiCore.ts`

这几个文件基本就是当前系统的复杂度集中区。

---

## 16. 已知兼容层与历史包袱

从代码里已经能看到几类历史兼容逻辑：

- `storageService.ts` 仍保留旧 `projects` 兼容接口
- `migrationService.ts` 承担旧数据迁移
- `modelRegistry.ts` 里有大量模型别名、废弃模型、active model 迁移逻辑
- `modelConfigService.ts` / `modelService.ts` 与 `modelRegistry.ts` 并存
- `apiCore.ts` 里保留 runtime fallback API key
- `shotService.ts` 中还保留单帧优化旧接口兼容说明

这说明当前仓库不是从零设计的干净新系统，而是经历过数轮迭代和重构。

工程上建议：

- 不要假设某个模块“看起来没被用到”就一定能删
- 涉及模型、存储、导入导出时，先全文检索再重构

---

## 17. 二次开发的高风险区域

### 17.1 存储结构变更

风险原因：

- IndexedDB schema
- 迁移逻辑
- import/export payload
- asset sync refs

### 17.2 模型配置与 endpoint

风险原因：

- 新旧两套配置体系并存
- API Key 与 endpoint 当前来自不同位置
- `/account` 当前没有现成的 endpoint 切换 UI
- 某些模型要求专属 provider key

### 17.3 Director 阶段

风险原因：

- 状态多
- 链路长
- 依赖图像 / 视频 / prompt / 质量检查 / 配音多个子系统

### 17.4 Prompt Template

风险原因：

- 业务效果与模板强耦合
- 改模板可能影响多个阶段

### 17.5 导出

风险原因：

- 浏览器能力依赖较强
- OPFS / Blob / MediaRecorder / Canvas 拼接链路复杂

---

## 18. 推荐改造策略

如果接下来要做二次修改，我建议按下面顺序进入，而不是直接改页面：

### 18.1 先判定改动层级

- 只是 UI 展示调整
- 业务状态结构调整
- Prompt / 模型策略调整
- 存储结构调整
- 构建 / 部署 / 代理调整

不同层级会落到完全不同的入口文件。

### 18.2 优先做“小切口、可验证”改动

推荐顺序：

1. 先改某个单独 Stage 的局部交互
2. 再改 service 层逻辑
3. 最后才动存储模型和跨阶段共享结构

### 18.3 新功能尽量接现有主干

优先复用这些骨架：

- `ProjectContext`
- `storageService`
- `aiService` / `services/ai/*`
- `modelRegistry`
- `promptTemplateService`

不要轻易再引入一套平行状态流，否则很容易让系统进入“三套配置并存”的状态。

---

## 19. 推荐阅读顺序

如果你准备正式开始改这个仓库，建议按这个顺序过代码：

1. `docs/PROJECT_OVERVIEW_ZH.md`
2. `App.tsx`
3. `types.ts`
4. `contexts/ProjectContext.tsx`
5. `services/storageService.ts`
6. `services/modelRegistry.ts`
7. `services/ai/index.ts`
8. `services/ai/apiCore.ts`
9. `services/ai/scriptService.ts`
10. `services/ai/visualService.ts`
11. `services/ai/videoService.ts`
12. `components/StageScript/index.tsx`
13. `components/StageAssets/index.tsx`
14. `components/StageDirector/index.tsx`
15. `components/StageExport/index.tsx`
16. `services/promptTemplateService.ts`

---

## 20. 结论

这个项目的优势是：

- 业务闭环完整
- 本地优先，便于快速迭代
- 模型编排能力集中
- 阶段化工作流清晰

它的工程挑战是：

- 历史兼容层较多
- 核心大文件偏多
- 测试体系薄弱
- 配置体系存在迁移中的双轨状态

因此，后续二开的最佳策略不是“大改重写”，而是：

- 先确认改动落点
- 尽量沿现有主干扩展
- 每次只穿透一层复杂度
- 对存储、模型配置、导出链路保持保守

这会比直接大规模重构更稳，也更容易持续交付。
