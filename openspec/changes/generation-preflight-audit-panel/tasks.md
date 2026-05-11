# Change Tasks: generation-preflight-audit-panel

## Verification Rules

- Audit 只证明输入、约束和风险可见，不证明真实生成结果通过。
- Audit 不新增生成主流程阻断；主按钮 disabled 只能来自真实技术前置条件。
- Audit 不修改主流程 prompt 模板、拼接顺序、negative prompt、reference routing、model/provider options 或 fallback 语义。
- UI 不得把 `prompt-only`、`candidate-only` 或内部系统规则描述成 hard lock。
- UI 只能用 compact indicator + on-demand drawer 承载 Audit，不得把每个辅助动作都变成显眼审计入口。
- Settings 的 Audit 显示开关只隐藏主流程非必要提示，不关闭后台 summary / manifest / artifact metadata。
- prompt 审计必须按来源和可控性拆分，不能伪造 provider-level `system prompt`。
- provider 能力未知时必须显示 `unknown / must verify`，不得伪造支持。
- 任何完整 Audit 都必须来自和真实 provider payload 同源的 prepared request。
- copy / manifest / summary 不得保存 API key、headers、完整 base64 payload 或 secrets。
- 所有实现 phase 开工前必须通过 Implementation Gate。

## Current Baseline

2026-04-28 首轮实现已经完成：

- `services/generationAuditService.ts`
  - `buildVideoAuditSnapshot()`
  - `buildStoryboardImageAuditSnapshot()`
  - `prepareVideoGenerationRequest()`
  - `prepareStoryboardImageGenerationRequest()`
  - `buildGenerationAuditSummary()`
  - sanitizer
- `components/StageDirector/GenerationAuditPanel.tsx`
- `VideoGenerator` audit 入口
- `NineGridPreview` audit 入口
- video / storyboard image compact audit summary 写入产物 metadata / manifest

2026-05-09 产品复盘后确认这些还不够：

- UI 仍偏工程字段，不够人类可审计。
- Audit 语义不能额外阻断生成。
- prompt 需要来源拆解。
- 覆盖范围需要扩展到 `剧本与故事`、`角色与场景`、关键帧、配音和导出。

## Implementation Gate Rules

后续任何实现 phase 进入产品代码前，必须先输出并等待用户确认：

- 当前 phase。
- 本次最小实现边界。
- 本次不会做什么。
- 预计修改文件或模块。
- 成功标准、失败标准和验证命令。
- 用户是否允许现在改代码。

## Phase Plan

| Phase | Scope | Depends on | Verify Summary |
| --- | --- | --- | --- |
| 0 | 文档重整和完整 change 对齐 | 用户要求整理 design | OpenSpec + docs/plans 对齐，UTF-8 通过 |
| 1 | Audit 产品纠偏 UI + Settings 开关 | Phase 0 + 实现授权 | 九宫/视频 Audit 不再像工程 debug；不额外 disabled 生成；不改 request builder；主流程 Audit UI 可关闭 |
| 2 | Prompt 来源拆解模型 | Phase 1 | prompt sections 可解释用户可改、系统固定、自动追加、实际发送；provider payload 语义不变 |
| 3 | Keyframe 完整 Audit | Phase 2 | 关键帧生成/重修有 snapshot、入口、metadata summary |
| 4 | StageAssets 完整 Audit | Phase 2 | 角色/场景/道具图、角色定妆九宫、official pack 有 audit summary |
| 5 | StageScript Pipeline Audit | Phase 2 | 剧本解析、视觉提示词补全、分镜生成有 pipeline audit summary |
| 6 | 轻量文本与参数记录 | Phase 5 | 续写/改写/动作建议/翻译/配音/导出有轻量记录 |
| 7 | Manifest 和最终验收 | Phase 3-6 | report 汇总四阶段 audit，targeted tests + build 通过 |

## Phase 0: Documentation Alignment

- [x] 更新 `openspec/changes/generation-preflight-audit-panel/proposal.md`，把 change 从“九宫/视频审计面板”升级为“全流程 Audit 产品化与覆盖”。
- [x] 更新 `openspec/changes/generation-preflight-audit-panel/design.md`，补充 Audit 非 gate、prompt 来源拆解、当前覆盖矩阵、四阶段入口规划。
- [x] 更新 `openspec/changes/generation-preflight-audit-panel/specs/stage-contract/spec.md`，补充新需求。
- [x] 更新 `docs/plans/generation-preflight-audit-panel/task_plan.md`，形成后续 implementation handoff。
- [x] 更新 `docs/plans/generation-preflight-audit-panel/findings.md` 和 `progress.md`，记录现状与本次整理结论。
- [x] 验证：`npm run check:utf8`。

## Phase 1: Product Correction UI

- [x] 修改 `components/StageDirector/GenerationAuditPanel.tsx`，把顶部状态翻译为 `可生成` / `有风险，仍可生成` / `缺少必要输入`。
- [x] 将主流程入口改成 compact indicator：生成动作前显示 `生成前检查` / 风险图标，生成后和资产来源场景显示对应记录入口。
- [x] 增加 Settings 全局开关 `显示生成审计提示`，关闭后隐藏主流程 Audit badge、tooltip、drawer 入口和非阻断 warning。
- [x] 确认 Settings 关闭不影响后台 audit summary、artifact metadata、manifest/report，也不隐藏主流程必要错误。
- [x] 修改 `components/StageDirector/VideoGenerator.tsx`，移除 Audit 自己参与 `disabled` 的语义，只保留主流程真实技术条件。
- [x] 修改 `components/StageDirector/NineGridPreview.tsx`，入口文案按场景区分为“生成前检查”和“生成记录”。
- [x] 测试：更新 `tests/stageDirectorCharacterConsistency.test.ts` source scan，确认没有把 Audit warning 当成生成阻断。
- [x] 测试：覆盖 Settings 开关只影响 UI 可见性，不影响 prepared request、audit metadata 或 manifest summary。
- [x] 验证：source scan 确认本 phase 不修改 prompt builder、reference routing、model/provider options。
- [x] 验证：`node --test tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts`。

## Phase 2: Prompt Source Breakdown

- [x] 扩展 `services/generationAuditService.ts` 类型：
  - `GenerationAuditReadiness`
  - `GenerationAuditPromptControlType`
  - `GenerationAuditPromptSection`
  - `GenerationAuditProviderPromptSummary`
- [x] 为 video audit 生成 prompt sections：
  - 用户可修改：`shot.actionSummary`、`shot.cameraMovement`、`shot.nineGrid.panels`、手动 `shot.interval.videoPrompt`
  - 项目配置：language、visualStyle、model、duration、aspectRatio
  - 系统固定规则：video template、identity consistency、provider routing rule
  - 自动追加约束：official casting lock、identityShapeGuard、nine-grid guardrail、prompt compression note
  - 实际发送：provider user message / image parts summary
- [x] 为 storyboard image audit 生成 prompt sections：
  - 用户可修改：panel descriptions
  - 项目配置：visualStyle、aspectRatio、referencePackType
  - 系统固定规则：layout instruction、no-text constraint
  - 自动追加约束：official casting storyboard lock、negative prompt
  - 实际发送：image request prompt / negative prompt / reference images
- [x] 更新 `GenerationAuditPanel`，默认展示 prompt 来源摘要，完整 prompt 仍在高级详情。
- [x] 测试：新增/扩展 `tests/generationAuditService.test.ts`，覆盖 prompt sections 和 provider role fact。
- [x] 测试：确认 prompt sections 只解释现有 final prompt / provider payload，不改变生成 payload 内容、顺序或 options。
- [x] 验证：`node --test tests/generationAuditService.test.ts`。

## Phase 3: Keyframe Full Audit

- [x] 在 `services/generationAuditService.ts` 新增 `buildKeyframeAuditSnapshot()` 和 `prepareKeyframeGenerationRequest()`。
- [x] 在 `components/StageDirector/index.tsx` 的 `handleGenerateKeyframe()` 使用 prepared request。
- [x] 在 keyframe UI 增加“生成前检查”入口。
- [x] keyframe metadata 写入 `contractPolicy.generationAudit`、`auditSnapshotId`、`requestFingerprint`。
- [x] 覆盖 start/end、repairMode、continuity reference、official identity lock、negative prompt、referencePackType。
- [x] 测试：新增 keyframe audit targeted tests，更新 source scan。
- [x] 验证：`node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts`。

## Phase 4: StageAssets Full Audit

- [x] 新增 asset image audit builder，覆盖 character / scene / prop image generation。
- [x] `components/StageAssets/index.tsx` 中的 `handleGenerateAsset()` 使用 asset prepared request。
- [x] `handleGeneratePropAsset()` 使用 asset prepared request。
- [x] 角色标准图上传解析记录 casting source audit summary：
  - upload metadata assessment
  - model
  - canonical prompt
  - generated official pack candidate source
- [x] 角色定妆九宫：
  - `generateCharacterTurnaroundPanels()` 记录轻量 prompt 来源。
  - `generateCharacterTurnaroundImage()` / source-derived path 记录完整 asset audit 或 source-derived audit。
- [x] official pack review 记录来源 summary：source image、turnaround image、checklist、reviewStatus、version。
- [x] 测试：新增 StageAssets source scan / service tests，覆盖 character/scene/prop prompt source、referencePackType、metadata summary。
- [x] 验证：`node --test <targeted asset audit tests>` + `npm run build`。

## Phase 5: StageScript Pipeline Audit

- [x] 新增 pipeline audit 类型，记录 input summary、model、config、output diff。
- [x] `components/StageScript/index.tsx` 的 `handleAnalyze()` 为三步写 summary：
  - structure：raw script hash/length、language、model、characters/scenes/props/storyParagraphs count
  - visuals：visualStyle、artDirection、prompt counts、onlyMissing/reuse state
  - shots：targetDuration、shot count、reuseUnchangedScenes、quality check state
- [x] 剧本续写/改写/选段改写记录轻量 prompt source 和 change summary。
- [x] 风格图推断记录 image digest、model、style prompt、confidence。
- [x] UI 提供 pipeline summary 入口，不使用重型 generation audit 面板。
- [x] 测试：新增 StageScript source scan / pipeline audit pure function tests。
- [x] 验证：`node --test <targeted script audit tests>` + `npm run build`。

## Phase 6: Lightweight Text And Parameter Records

- [x] AI 动作建议、prompt 优化、九宫翻译、九宫改写记录轻量 prompt source。
- [x] 配音记录参数摘要：text digest/length、mode、language、voice/model、outputFormat。
- [x] 导出 / manifest 汇总前面产物 audit summary。
- [x] 测试：manifest report 包含跨阶段 audit summary 数量和关键字段，且不含 base64/secrets。
- [x] 验证：`node --test tests/stageContractAcceptanceManifestService.test.ts`。

## Phase 7: Final Verification

- [x] 运行 targeted tests：
  - `node --test tests/generationAuditService.test.ts`
  - `node --test tests/stageDirectorCharacterConsistency.test.ts`
  - `node --test tests/stageContractAcceptanceManifestService.test.ts`
  - 以及新增 StageScript / StageAssets targeted tests
- [x] 运行 `npm run check:utf8`。
- [x] 运行 `npm run build`。
- [x] 更新 `docs/plans/generation-preflight-audit-panel/progress.md`。
- [x] 明确真实 provider 生成验收是否执行；如果未执行，不能声明真实画面质量通过。
