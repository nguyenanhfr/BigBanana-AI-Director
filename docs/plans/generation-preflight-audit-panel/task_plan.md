# Audit Productization And Coverage Implementation Plan

## Goal

把现有 `generation-preflight-audit-panel` 从九宫格图片/视频的工程审计面板，整理并演进为覆盖 `剧本与故事`、`角色与场景`、`导演工作台`、`成片与导出` 四阶段的创作者可理解 Audit 能力。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 已读取 `docs/stacks/frontend-web.md`。
- 本计划继续使用 OpenSpec change：`openspec/changes/generation-preflight-audit-panel/`。
- 本计划继续使用 docs/plans 目录：`docs/plans/generation-preflight-audit-panel/`。
- 当前阶段：`change documentation / implementation planning`。
- 当前不进入产品代码实现。
- 本 change 的实现不得顺手优化主流程 prompt 能力或拼接方式；Audit 只能解释已有请求。
- 后续每个 implementation phase 开始前，必须重新通过 Implementation Gate 并等待用户明确允许改代码。

## Current Baseline

已经存在：

- `services/generationAuditService.ts`
  - video audit builder
  - storyboard image audit builder
  - prepared request boundary
  - compact audit summary
  - sanitizer
- `components/StageDirector/GenerationAuditPanel.tsx`
- `VideoGenerator` audit 入口
- `NineGridPreview` audit 入口
- video / storyboard image artifact metadata summary
- manifest support for generation audit summaries

当前缺口：

- Audit UI 仍偏工程字段。
- Audit 存在被当成 gate 的旧语义。
- prompt 没有按“用户可修改 / 项目配置 / 系统固定 / 自动追加 / 实际发送”拆解。
- keyframe 没有完整 audit builder / UI / metadata 闭环。
- `剧本与故事` 阶段没有 pipeline audit。
- `角色与场景` 阶段没有 asset audit。
- 配音、导出和文本辅助没有轻量记录。

## Success Criteria

- 非工程用户能在 Audit 首屏看懂：能否继续生成、风险是什么、下一步改哪里。
- Audit warning 不额外阻断主生成流程。
- Audit 改动不改变主流程 prompt 模板、拼接顺序、negative prompt、reference routing、model/provider options 或 fallback 语义。
- Audit UI 使用 compact indicator + on-demand drawer，不在主流程铺满审计内容。
- Settings 能关闭主流程中的非必要 Audit 提示，同时保留后台 audit records / manifest / artifact metadata。
- 最终 provider prompt 能按来源和可控性拆解。
- 角色/场景/道具图、角色定妆、关键帧、九宫图、视频都有可追溯 summary。
- 剧本解析、视觉提示词补全、分镜生成能留下 pipeline summary。
- manifest/report 能显示跨阶段 audit summary，且能指出缺失覆盖。
- 所有 copy/export summary 不包含 API key、headers、完整 base64 或 secrets。

## Failure Criteria

- Audit 继续只显示工程字段，真人无法判断如何处理风险。
- prompt-only reference 被显示成 hard lock。
- Audit warning 额外禁用生成按钮。
- 每个辅助 AI 动作旁都出现显眼 Audit 入口，导致 Audit 喧宾夺主。
- Settings 关闭 Audit 后把 metadata / manifest / artifact review 的审计记录也关掉。
- 以 Audit 为名修改了主流程 prompt wording、约束强度、reference priority、provider options 或 fallback 行为。
- 内部系统规则被误标为 provider-level `system prompt`。
- 关键帧、角色资产或剧本结构化结果仍无法追踪来源。
- manifest 对缺失 audit 的产物静默视为 pass。

## Expected File Ownership

### Existing Files Likely Modified

- `services/generationAuditService.ts`
  - 扩展 audit target、readiness、prompt sections、provider prompt summary。
  - 新增 keyframe / asset / pipeline / lightweight record builders。
- `types.ts`
  - 如 audit summary 需要跨模块稳定保存，增加或扩展 metadata 类型。
- `components/StageDirector/GenerationAuditPanel.tsx`
  - 产品化 UI：readiness、prompt 来源拆解、建议动作、高级详情。
- `components/StageDirector/VideoGenerator.tsx`
  - 移除 Audit 自己参与 disabled 的产品语义。
  - 使用 Settings 控制 compact audit indicator 可见性。
- `components/StageDirector/NineGridPreview.tsx`
  - 调整入口文案和展示。
- `components/StageDirector/index.tsx`
  - keyframe prepared request / audit builder 接入。
  - 轻量文本记录接入：动作建议、prompt 优化、九宫 panel 生成/翻译/改写。
- `components/StageAssets/index.tsx`
  - character / scene / prop image audit。
  - casting upload / turnaround / official pack source audit。
- `components/StageScript/index.tsx`
  - script pipeline audit summary。
  - continuation/rewrite lightweight records。
- `components/Dashboard.tsx`
  - 系统设置 modal 已存在，适合作为 `显示生成审计提示` 总开关入口。
- `components/ModelConfig/GlobalSettings.tsx`
  - 如果团队决定把开关放入模型配置页，可作为备选；默认不推荐把产品 UI 偏好混进 API Key 设置。
- `services/stageContractAcceptanceManifestService.ts`
  - manifest/report 汇总跨阶段 audit records。
- `tests/generationAuditService.test.ts`
- `tests/stageDirectorCharacterConsistency.test.ts`
- `tests/stageContractAcceptanceManifestService.test.ts`
- 新增 StageScript / StageAssets targeted tests。

### New Files To Consider

- `services/pipelineAuditService.ts`
  - 如果 `generationAuditService.ts` 变得过大，将 script/asset/lightweight summary 拆到独立纯函数服务。
- `tests/pipelineAuditService.test.ts`
  - 覆盖 pipeline summary、prompt source summary、sanitization。
- `services/userPreferencesService.ts`
  - 如果现有设置没有合适持久化位置，新增轻量 localStorage preference service。
  - 保存 `showGenerationAuditHints`，默认 `true`。
  - 只控制 UI 可见性，不控制 audit summary 写入。
- `tests/userPreferencesService.test.ts`
  - 覆盖默认值、读写、坏数据 fallback，以及关闭后不影响 audit metadata 的调用方约束。

是否拆文件应在 Implementation Gate 中根据当前 `generationAuditService.ts` 体量决定；默认先保持小步，不做大重构。

## Implementation Phases

### Phase 1: Product Correction UI

目标：先把现有九宫格图片和视频 Audit 改成人能看懂，并保证 Audit 不喧宾夺主，不改生成链路。

- [x] `GenerationAuditPanel` 顶部改为 readiness：`可生成` / `有风险，仍可生成` / `缺少必要输入`。
  - verify: source scan 不再默认展示 `READY / WARNINGS / BLOCKED` 作为主结论。
- [x] 把主流程露出改为 compact indicator。
  - verify: 九宫格和视频主按钮附近只出现轻量 `生成前检查` / 风险图标 / 一行摘要，不常驻展开 prompt/reference/JSON；生成后产物和资产来源不再复用该文案。
- [x] 每个风险显示“为什么重要”和“如何处理”。
  - verify: source scan contains next-action copy for prompt-only / dropped / ignored route.
- [x] provider field、sourceAssetId、完整 JSON 默认放入高级详情。
  - verify: source scan shows progressive disclosure.
- [x] 增加 Settings 总开关 `显示生成审计提示`。
  - verify: 默认开启；关闭后隐藏主流程 Audit badge、tooltip、drawer 入口和非阻断 inline warning。
- [x] Settings 关闭不影响后台记录。
  - verify: audit metadata / manifest summary 仍写入；主流程必要错误仍可见。
- [x] `VideoGenerator` 不再由 Audit warning 额外禁用生成。
  - verify: targeted source scan confirms disabled depends on true generation prerequisites, not audit warning count.
- [x] 确认本 phase 不修改 request builder、prompt builder、reference routing、model/provider options。
  - verify: `git diff -- components/StageDirector services` 中没有主流程 prompt / provider payload 行为变更。
- [x] 运行：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts`
  - `npm run build`

### Phase 2: Prompt Source Breakdown

目标：让用户看懂最终 prompt 从哪里来、自己能改哪里；不改变最终 prompt。

- [x] 扩展 audit 类型：`readiness`、`promptSections`、`providerPromptSummary`。
  - verify: `tests/generationAuditService.test.ts`
- [x] video audit 生成 prompt sections。
  - verify: test covers user-editable action/camera/panels, auto-appended official lock, provider user message.
- [x] storyboard image audit 生成 prompt sections。
  - verify: test covers panel description, layout/no-text rule, negative prompt, final provider prompt.
- [x] UI 展示 prompt source summary。
  - verify: source scan contains `用户可修改`、`项目配置`、`系统固定规则`、`自动追加约束`、`实际发送`.
- [x] 验证 prompt section 是 observation-only。
  - verify: tests assert prompt sections are derived from existing final prompt/provider payload and do not change payload text, reference order, model id, aspect ratio, duration, provider options, or fallback route.
- [x] 运行：
  - `node --test tests/generationAuditService.test.ts`
  - `npm run build`

### Phase 3: Keyframe Full Audit

目标：补齐关键帧生成和定妆重修的完整 Audit 闭环。

- [x] 新增 keyframe audit builder。
- [x] 新增 keyframe prepared request。
- [x] `handleGenerateKeyframe()` 消费 prepared payload。
- [x] keyframe 产物写入 `contractPolicy.generationAudit`。
- [x] keyframe UI 增加 audit 入口。
- [x] 覆盖 repairMode、continuity reference、official identity lock、negative prompt、referencePackType。
- [x] 运行：
  - `node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts`
  - `npm run build`

### Phase 4: StageAssets Full Audit

目标：补齐 `角色与场景` 阶段影响官方保真的资产来源审计。

- [x] character / scene / prop image 生成使用 asset audit builder。
- [x] character / scene / prop 产物写入 compact audit summary。
- [x] casting upload / casting config 记录 source audit summary。
- [x] character turnaround panel 生成记录轻量 prompt source。
- [x] character turnaround image 生成记录 full asset audit 或 source-derived audit。
- [x] official pack review 记录 provenance：source image、turnaround image、canonical prompt、checklist、version、reviewStatus。
- [x] library reuse 记录来源版本、复用字段、下游影响。
- [x] 运行：
  - 新增 targeted StageAssets tests
  - `npm run build`

### Phase 5: StageScript Pipeline Audit

目标：补齐 `剧本与故事` 阶段的结构化 pipeline 可追踪性。

- [x] script structure summary：raw script hash/length、language、model、结构化数量。
- [x] visual enrichment summary：visualStyle、artDirection、prompt counts、reuse/onlyMissing。
- [x] shot list summary：targetDuration、shot count、reuseUnchangedScenes、qualityCheck。
- [x] continuation/rewrite/segment rewrite 记录 operation、instruction、source/result length、truncation、model。
- [x] visual style inference 记录 image digest、model、style prompt、confidence。
- [x] UI 增加 pipeline summary 入口或状态区。
- [x] 运行：
  - 新增 targeted StageScript tests
  - `npm run build`

### Phase 6: Lightweight Records And Manifest

目标：让非视觉产物和导出也能被追踪。

- [x] AI action suggestion / prompt optimization / nine-grid translation / panel rewrite 记录轻量 prompt source。
- [x] dubbing 记录 text digest/length、mode、language、voice/model、outputFormat。
- [x] manifest/report 汇总 script、asset、keyframe、storyboard、video、audio、export audit records。
- [x] manifest 显示缺失 audit 覆盖，不静默 pass。
- [x] 运行：
  - `node --test tests/stageContractAcceptanceManifestService.test.ts`
  - `npm run build`

### Phase 7: Final Verification And Archive

- [x] 运行所有新增/相关 targeted tests。
- [x] 运行 `npm run check:utf8`。
- [x] 运行 `npm run build`。
- [x] 更新 `docs/plans/generation-preflight-audit-panel/progress.md`。
- [x] 如未跑真实 provider，明确说明“只验证链路，不验证真实生成质量”。

## Implementation Gate Template

进入任何 phase 前必须输出：

```text
当前阶段：
本次最小实现边界：
本次不会做：
预计修改文件：
成功标准：
失败标准：
验证命令：
是否允许现在改代码：
```

用户未明确允许前，只能继续做方案、文档、计划或验收口径整理。

任何 phase 的 `本次不会做` 都必须包含：不优化主流程 prompt 能力，不调整 prompt 拼接方式，不改变 reference routing、model/provider options 或 fallback 行为。确需调整时另开 change。
