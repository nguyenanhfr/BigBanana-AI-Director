# 九宫格分镜与官方定妆包语义纠偏任务计划

## 目标

把“官方定妆包”和“九宫格分镜”的产品语义重新拆清楚：官方定妆包负责身份一致性，九宫格分镜负责当前镜头的动作、场景、构图和阶段推进。

核心结论：

> 官方定妆包是 identity authority，不是 storyboard renderer。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本次需要独立 OpenSpec change：`openspec/changes/storyboard-official-pack-semantic-correction/`。
- 本次需要独立 `docs/plans/storyboard-official-pack-semantic-correction/` 记录。
- 本轮只整理问题、偏差、方案和验收，不进入产品代码实现。
- 进入实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## 问题

当前九宫格描述和九宫格图片存在语义断裂：

- panel 描述由 `actionSummary`、`cameraMovement`、场景和角色身份生成。
- 但有 approved official pack 时，图片默认走 canvas asset-lock 合成。
- canvas 合成只把从 official pack 抽出的同一个角色资产放进每个格子。
- panel 描述中的湿石、木桥、探出、踮脚、前爪试探、后缩和对岸观察没有被真实渲染。

## 偏差

### 偏差 1：把 identity authority 误当 renderer

官方定妆包应该约束角色不能漂移；当前却直接成为图像像素来源。

### 偏差 2：把分镜图降级成角色贴纸排版

九宫格分镜应表达镜头推进；当前图像主要表达“同一个角色在不同格子里的位置”。

### 偏差 3：把保真成功误认为分镜成功

角色像官方，不等于分镜成立。一个正式 storyboard 同时需要身份、动作、场景、构图。

### 偏差 4：把视频输入风险后移

如果这种占位九宫格被用作视频首帧或 storyboard-grid 输入，视频模型会继承一个没有动作/场景推进的起点。

## 推荐方案

默认方案：`official pack as identity reference, image model as storyboard renderer`。

具体做法：

1. 正式九宫格默认走模型图像生成路径。
2. official pack 作为高优先级 reference pack 和 prompt guardrail。
3. panel descriptions 必须真实参与图像生成。
4. storyboard canvas asset-lock 合成作为被推翻的旧方案清除，不新增 placeholder / diagnostic / fallback 产品入口。
5. 正式 runner 和产品路径一致：真实验收 artifact 必须来自模型渲染 storyboard。

## 可行性调研重点

新方案不能只在真实出图失败后再复盘，进入产品代码实现前必须先排查以下关键技术点：

1. **模型请求是否真实带上参考图**
   - 验证 `generateNineGridImage()` 到 `generateImage()` 的链路是否传递 `referenceImages`、`negativePrompt`、`aspectRatio` 和 `referencePackType`。
   - 确认当前 active image model/provider 是否支持多参考图；如果不支持，先记录 blocker 或缩小 reference set。

2. **reference 预算是否支撑身份和场景同时成立**
   - official pack 多图不能吃满 5 张预算后挤掉湿石、木桥、道具或动作资产。
   - 推荐 storyboard-specific selection：1-2 张 official identity anchor + scene anchor + approved action asset（如有）+ 关键 prop（如有）。

3. **prompt 是否同时约束身份和分镜语义**
   - official identity 是不可漂移硬约束，但不能把 action、scene、camera 降级成可忽略项。
   - request builder 必须包含 panel descriptions、scene/action anchors、identity guardrail 和 negative prompt。

4. **验收 runner 是否与产品路径一致**
   - 正式 acceptance runner 不能默认 `asset-lock` storyboard mode。
   - runner 必须复用产品同一套 request builder、reference selection、prompt assembly 和 provider config。

5. **实施前可行性结论**
   - 先输出 `ready` / `blocked` / `needs smaller scope`。
   - 只有当 identity reference、scene/action anchors、panel descriptions 能同时进入模型请求时，才进入默认 model renderer 的产品实现。

## 不做什么

- 不删除 official pack。
- 不新增 `Motion Contract`、`Interaction Pack` 或动作资产准备台。
- 不新增 fallback / diagnostic storyboard UI 或开关。
- 不把 prompt-only 或 source scan 当作真实产品验收。
- 本文档阶段不修改产品代码。

## 成功标准

- 九宫格正式图像能表达当前镜头动作阶段、场景锚点、构图变化。
- 小兽仍保持官方定妆特征。
- default official pack shot 不再自动短路到 canvas asset-lock renderer。
- storyboard asset-lock canvas 路径从产品代码和正式 runner 中清除。
- feasibility investigation 已证明 reference、prompt 和 provider payload 路径可承载新方案。
- 真实 artifact 有人工 verdict。

## 失败标准

- 继续默认把 official pack 抽出的同一角色贴进九宫格并保存为正式分镜。
- 只加强 prompt，但没有改变默认短路路径。
- 图像只保持角色身份，不体现当前镜头动作和场景。
- 把旧 canvas 路径包装成 fallback / diagnostic 新产品入口。
- 没有先证明 provider payload 和 reference 预算可行，就直接切默认路径。

## 验收方式

工程验收：

- `node --test tests/stageDirectorCharacterConsistency.test.ts`
- `npm run check:utf8`
- `npm run build`

产品验收：

- 用“小兽从覆苔湿石后探出，踮脚走向半旧木桥前缘”的镜头重新生成九宫格。
- 检查 9 格是否有动作阶段差异。
- 检查是否出现湿石、木桥、桥面、对岸方向等场景锚点。
- 检查小兽是否保持官方定妆特征。
- 记录 artifact path/hash、provider/model、source asset ids、manual verdict。

## Implementation Gate

当前阶段：`implementation / verification complete`。

本次最小边界：

- 修正 official pack storyboard 默认渲染路径。
- 修正 storyboard reference selection、prompt priority 和 runner parity。
- 清除正式 storyboard canvas asset-lock 产品/runner 路径。
- 运行真实 artifact 验收并记录人工 verdict。

本次不会做：

- 不删除 official pack。
- 不新增 motion contract 或 action asset 准备台。
- 不运行视频验收。

用户已明确允许当前 phase 改代码。

## 阶段

### 阶段 1：文档和规格

状态：complete

- [x] 创建 OpenSpec proposal。
- [x] 创建设计文档。
- [x] 创建 phased tasks。
- [x] 创建 stage-contract spec delta。
- [x] 创建 docs/plans 记录。

### 阶段 2：默认渲染路径纠偏

状态：complete

- [x] 先做 feasibility investigation：provider payload、reference 预算、prompt 优先级、runner parity。
- [x] 输出 `needs smaller scope` 结论，并完成最小准备项。
- [x] 写 failing test：official pack locked shot 默认正式九宫格不走 canvas asset-lock。
- [x] 调整 `handleConfirmNineGridPanels()` 默认分支。
- [x] 确保 official pack 仍作为 identity reference 注入。
- [x] 运行 targeted tests。

### 阶段 3：清除 storyboard canvas 旧路径

状态：complete

- [x] 删除产品代码中的 storyboard asset-lock 调用和 import。
- [x] 删除正式 acceptance runner 中的 storyboard asset-lock pass 路径。
- [x] 删除或改写巩固 placeholder/canvas storyboard 的测试。
- [x] 如果 shared service 同时承载 keyframe，只做 storyboard 维度最小拆分。

### 阶段 4：真实 artifact 验收

状态：blocked / reference transport invalid

- [x] 用小兽 official pack 重新生成九宫格并人工复核旧 artifact。
- [x] 修正旧 artifact verdict：`fail`，分类 `identity drift + storyboard semantics missing + artifact contamination`，不能作为贴图、定妆展示或 storyboard 证据。
- [x] 用产品等价 runner 重跑深层修复验收。
- [x] 记录 `artifacts-deep-fix-v6`：request builder、generation audit、runner 和产品路径一致，但 scene/prop signed references 已过期，provider 只能收到 1/5 reference。
- [x] 记录下一步：刷新或重新上传 scene/prop references 后重跑；在 references 可传输前不记录 storyboard pass。

### 阶段 5：最终验证与归档

状态：complete

- [x] targeted tests。
- [x] `npm run check:utf8`。
- [x] `npm run build`。
- [x] 更新 progress。

## 2026-05-07 后续优化计划：Provider Request 可观测性与单格修复

### 背景

用户在真实九宫/六宫验收中确认：角色定妆本身可以通过，但分镜图仍有大量 panel 不符合镜头语义。最新审计显示，官方定妆 source 已发送，但造型九宫 `char_1:turnaround` 被 `reference-budget-exceeded` 丢弃；多个 prop reference 进入 provider request 并抢占参考图预算。

最初本节只固化后续方案，不进入产品代码实现；2026-05-07 用户后续已明确授权进入最小实现。本节中 Task 6 / Task 7 的 partial 状态反映当前已完成的代码落地，剩余 UI 编辑器、prompt compression 回传、panel relevance 和 repair 仍需后续 Implementation Gate。

### 目标

- 让用户能清楚看到最终发给 Xima AI 的 provider request 形态。
- 避免“有官方定妆”被误读为“造型九宫已发送”。
- 保证关键身份参考优先于非必要道具进入 reference budget。
- 明确“真实角色九宫 sent”只能降低身份漂移风险，不能替代分镜语义验收。
- 支持只修失败 panel，而不是整组重跑九宫/六宫。
- 为后续和官方 API 对比提供稳定 manifest 字段。

### 非目标

- 不在本轮修改 `components/`、`services/`、`scripts/` 或测试。
- 不调用真实图片生成。
- 不把当前九宫结果改判为 pass。
- 不用 prompt-only 方案替代 provider request 可观测性。
- 不新增与视频生成相关的能力。

### 成功标准

- 文档清楚记录当前 Xima 图片 request 链路、真实 body shape、不会独立发送的字段和参考图丢弃点。
- 后续实现任务能按 `task -> verify` 方式推进。
- 用户能拿 provider request manifest 与官方 API 文档或抓包结果逐项对比。
- 后续实现前仍保留 Implementation Gate，不因已有方案自动改代码。

### 失败标准

- 继续只看 `identityReference: sent`，但不知道造型九宫是否真实进入 provider request。
- 继续让多个 pending-review prop 默认挤掉关键身份参考。
- 继续把 `角色一致性已通过` 当成 `分镜语义已通过`。
- 把 `real character turnaround sent` 直接当成 storyboard visual pass。
- 继续要求用户为单格失败整组重跑。

### 后续任务

#### Task 6：Provider Request Manifest

状态：partial

- [x] 在图片生成审计里记录 sanitized provider request。
  - verify: focused `node:test` 断言 Gemini route manifest 包含 endpoint、apiFormat、model、`parts.length`、inlineData digest/mime/sourceAssetId、aspectRatio。
- [ ] 记录 prompt 是否经过 deterministic compaction 或 LLM compression。
  - verify: 测试覆盖 prompt 超长时 manifest 标记 compaction source，不泄漏完整 data URL。
- [x] 区分 selected reference audit 和 final HTTP body audit。
  - verify: 测试证明 dropped reference 不会出现在 provider body image parts 中。

#### Task 7：Reference Budget Policy

状态：partial

- [x] 调整 storyboard official lock 下的参考图优先级：造型九宫或 official pack main 优先于非必要 prop。
  - verify: targeted test 覆盖 `char_1:turnaround` 或 official turnaround sheet 被选中，pending-review props 不得挤掉关键身份参考。
- [x] 建立角色特异的 shape identity guard：从 approved reference / turnaround / identity profile 中提取该角色不可漂移的轮廓、身体比例、体态和标志性结构，不写死为小兽球型。
  - verify: prompt/request test 覆盖 per-character shape guardrail；小兽 fixture 生成 `低矮球型 / 圆角团子 / squat plush blob` guard，其他角色 fixture 生成各自的 body-shape guard；manual verdict schema 覆盖 `fail_identity_body_shape_drift`。
- [x] 将自动生成的 `identityShapeGuard` 作为初稿，而不是不可修改的最终事实。
  - verify: service/schema test 覆盖 guard 字段包含 `source: auto-generated`、`status: pending-review`、`version`、`derivedFromAssetIds`。
- [x] 支持用户审阅、编辑、重新生成和回滚 `identityShapeGuard` 的 schema/service 基础能力。
  - verify: state/schema test 覆盖用户编辑后 guard 变为 `source: user-reviewed` 或 `source: user-edited`，生成请求优先使用用户确认版本，并可回滚到旧版本。
- [x] 每次 storyboard request 锁定并记录本次使用的 guard version。
  - verify: provider request manifest / generation audit 覆盖 `identityShapeGuardVersion`、`identityShapeGuardSource` 和摘要，不只记录最新角色状态。
- [x] 将真实角色造型九宫标记为 critical identity reference；如果官方定妆状态依赖它但它未进入 provider request，生成前审计必须 warning 或 blocked。
  - verify: 测试覆盖 `real-character-turnaround-dropped` 时不能显示为完整身份锚点。
- [ ] 检查角色文字描述与真实造型九宫是否冲突；冲突时优先使用上传图/已验收九宫，旧 visualPrompt 降级为辅助描述或进入待修复提示。
  - verify: 测试覆盖 stale visualPrompt 不得覆盖 approved turnaround identity。
- [ ] 给 prop reference 增加 panel relevance 规则：只有当前 panel 描述明确需要时才进入预算。
  - verify: 测试覆盖无道具动作的室内眨眼镜头不会默认发送 3 个 prop reference。
- [x] 当关键身份参考被丢弃时，将审计状态提升为 warning 或 blocked。
  - verify: 测试覆盖 `critical-identity-reference-dropped` constraint。

#### Task 7A：Turnaround Sent Acceptance Matrix

状态：partial research evidence captured

- [x] 先按用户要求执行 research-only direct Xima API 最小矩阵，不改产品代码。
  - verify: `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-direct-xima-gemini-flash-turnaround-matrix/run-results.json` 记录模型、引用、结果和失败原因。
- [x] 记录 `turnaround + scene` 成功样本。
  - verify: `gemini-31-flash-turnaround-scene-v1` 生成 artifact，并有 `request-manifest.json` 与 `manual-verdict.json`。
- [x] 记录多参考图 / props 风险。
  - verify: `turnaround + scene + required props` run 记录 5 分钟 timeout；Seedream route 记录当前 group `model_not_found`。
- [x] 执行 body-shape lock 最小矩阵，验证球型身体硬约束是否能压住拉长问题。
  - verify: `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-body-shape-lock-matrix/manual-verdict.json` 记录 `bodylock-grid-turnaround-scene-v1`、`bodylock-grid-turnaround-only-v1`、`bodylock-single-panel-turnaround-scene-v1` 的人工 verdict。
- [x] 执行产品正式 runner 真实模型验收，验证 critical identity references、`identityShapeGuard` 和 provider request manifest 不只存在于测试。
  - verify: `docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2/report.md` 记录 Gemini endpoint、5 个 input image digest、storyboard output hash；`01-shot-1-generation-audit.json` 记录 `identityShapeGuard` version 1 和 `criticalIdentity: true` 的 official source / turnaround sheet；`manual-verdict.json` 记录用户人工 verdict 为 `fail_identity_body_shape_drift`。
- [ ] 补完整真实角色九宫 sent 后的 A/B 验证矩阵：source only、turnaround only、source+turnaround、source+turnaround+scene、source+turnaround+scene+required prop、source+turnaround+scene+all props、single-panel generation。
  - verify: matrix doc/manifest 记录每个 run 的 selected references、provider body digest、model、prompt length 和 manual verdict。
- [ ] 每个 run 单独验收 identity、panel action、camera/shot size、scene/prop relevance、layout/no-text。
  - verify: manual verdict schema 不允许只用 `identity pass` 代表 storyboard pass。
- [ ] 如果 turnaround sent 仍然出现大面积 panel semantics fail，默认推进 selected-panel repair 或 panel-first generation，而不是继续堆整图 prompt。
  - verify: progress 记录转向条件和失败证据。
- [ ] 强化小兽 `identityShapeGuard` 的 body-shape 约束，明确禁止球型直立化。
  - verify: guard version test / acceptance fixture 覆盖低高比、贴地低重心、无独立躯干、侧背视仍保持圆球团子 silhouette；真实验收 manual verdict 不允许“接近但直立”的结果通过。
- [x] 基于原始 `/Users/zzh/Desktop/xiaoshou.png` 提炼小兽 body geometry，并重跑真实模型。
  - verify: `tests/stageDirectorCharacterConsistency.test.ts` 覆盖正面横向更宽、侧背仍圆球、禁止球型直立化；`tests/characterCastingAcceptanceFixture.test.ts` 覆盖 runner anchor 包含 `front silhouette is wider than tall` 和 `never verticalize the spherical body`；`artifacts-product-real-acceptance-2026-05-08-guard-v3` 记录真实模型重跑 artifact 和 provider request evidence。

#### Task 8：UI 验收状态拆分

状态：pending

- [ ] 将 `角色一致性`、`关键身份参考已发送`、`分镜语义验收` 拆成不同状态。
  - verify: source/behavior test 覆盖角色 pass 但 panel semantics pending 的显示状态。
- [ ] 在生成前审计面板展示：official source sent、turnaround sent、props sent count、critical identity dropped。
  - verify: component/source test 覆盖审计字段渲染。
- [ ] 在角色定妆/分镜生成前展示 `identityShapeGuard` 摘要，并允许用户编辑关键形体约束、must preserve 和 must avoid。
  - verify: component/state test 覆盖 auto-generated guard 展示、用户编辑、保存版本、取消编辑和回滚。
- [ ] 当 guard 未被用户审阅时，UI 应明确显示为 `auto-generated / pending review`；用户确认后显示 `user-reviewed`。
  - verify: component test 覆盖 guard review 状态不与 storyboard semantic approval 混淆。

#### Task 9：Selected Panel Repair

状态：pending

- [ ] 支持生成后选择失败 panel 单独处理：重生成、按指令改写后重生成、或保留原图并标记人工通过/不通过。
  - verify: UI state test 覆盖选中 panel 后只构造单 panel request。
- [ ] 单格 repair request 只发送角色关键参考、必要 scene 和当前 panel 必需 prop。
  - verify: focused service test 覆盖 repair reference budget。
- [ ] 回填单格到原九宫/六宫，并记录 repair audit history。
  - verify: image grid state test 覆盖只替换目标 panel，不改其他 panel metadata。
- [ ] 单格处理后重新计算整组验收状态：全部 panel 通过才允许整组 `storyboard semantics approved`。
  - verify: 测试覆盖部分 panel repaired 后整组状态从 `partial` 到 `approved` 的状态流转。
- [ ] 单格处理必须保留原 panel 图、repair 图、prompt、provider request digest 和人工 verdict，便于回滚和复盘。
  - verify: manifest/schema test 覆盖 repair history 不丢失原始 artifact。
- [ ] 如果用户在 repair 或人工验收中指出身份/形体漂移，应允许把反馈追加到该角色的 `identityShapeGuard`，形成新版本供后续生成复用。
  - verify: repair flow test 覆盖用户反馈生成 guard patch，保存新 version，后续 request 使用新版本但历史 artifact 仍引用旧版本。

#### Task 10：Panel-First Generation Long-Term Path

状态：pending

- [ ] 设计单 panel 逐张生成、程序拼接九宫/六宫的长期路径。
  - verify: design doc 或 OpenSpec change 明确数据结构、artifact、audit 和验收流程。
- [ ] 布局由代码拼接，模型只负责单张 keyframe。
  - verify: 后续实现测试覆盖 grid geometry 不依赖模型输出。

### Implementation Gate Reset

当前阶段：`implementation / verification complete for Task 6 + Task 7 partial`。

本次已获用户授权并完成的最小边界：

- critical turnaround / official turnaround sheet 优先进入 storyboard reference budget。
- `identityShapeGuard` schema/service/request/audit 基础闭环。
- sanitized provider request manifest 与审计面板展示。

本次未完成且后续仍需重新确认：

- 可视化 guard 编辑器。
- prompt compression 最终来源回传。
- prop panel relevance。
- selected-panel repair / panel-first generation。

后续进入上述剩余代码实现前必须重新输出并等待用户确认：

- 当前阶段是什么。
- 本次要实现的最小边界是什么。
- 本次不会做什么。
- 会修改哪些文件或模块。
- 成功标准、失败标准和验证命令是什么。
- 用户是否明确允许现在改代码。
