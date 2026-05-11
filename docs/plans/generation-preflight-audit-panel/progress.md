# 生成检查、记录与来源进度

## 2026-05-11 Product terminology correction

### 已完成

- 按用户反馈修正产品语义，不再把所有 `audit metadata` 都显示成“生成准备检查”。
- 用户可见入口改为按场景分层：
  - 生成动作前：`生成前检查`。
  - 已有生成产物：`生成记录`。
  - 上传、资产库复用、official pack、手动录入：`资产来源`。
  - 人工确认和锚点可信度：`审核状态`。
  - manifest/export/验收聚合：`覆盖报告`。
- StageAssets 卡片入口从 `生成准备检查` 改为 `资产来源`；角色定妆和配音结果改为 `生成记录`。
- StageAssets 来源弹窗不再展示 `还没有后台 audit summary`、`readiness:`、`libraryVersion:` 这类工程字段；无生成记录时改成人可理解的来源说明。
- StageScript pipeline 入口从 `生成准备检查` 改为 `流程记录`。
- 九宫、视频、关键帧的动作前入口统一为 `生成前检查`；九宫完成态入口显示 `生成记录`。

### 验证

- 先用 `tests/auditCoverageSource.test.ts` 写失败断言，确认旧文案和 raw debug 字段会被测试拦住。
- `node --test tests/auditCoverageSource.test.ts`：通过。

### 验收边界

- 本轮只修正用户可见语义、入口命名和只读详情展示。
- 未修改主生成 prompt、provider payload、reference routing、model/provider options 或 fallback 语义。

## 2026-05-09 Plan completion follow-up

### 已完成

- 按用户要求继续推进 plan 中剩余实现项，不再只停留在后台 metadata。
- 补齐 keyframe 可见入口：
  - `KeyframeEditor` 增加 `生成前检查` 按钮。
  - `ShotWorkbench` / `StageDirector` 接线到 `GenerationAuditPanel`。
  - keyframe audit 入口不调用真实 provider，不改变图片生成 prompt/provider/reference/fallback 语义。
- 补齐 StageAssets 覆盖：
  - `handleGenerateAsset()` / `handleGeneratePropAsset()` 通过 `prepareAssetImageGenerationRequest()` 生成同源 audit + payload。
  - character / scene / prop 卡片增加 `资产来源` 只读详情入口。
  - 角色标准图上传解析记录 official-pack source audit summary。
  - 角色定妆九宫图片记录 `turnaround.generationAudit`，official pack review 继承 provenance。
- 补齐 StageScript pipeline / lightweight 入口：
  - script 页面增加 `流程记录` pipeline summary 入口。
  - 续写、全文改写、选段改写、风格图推断记录 lightweight prompt source record。
- 补齐导演工作台 lightweight 记录：
  - AI 动作建议、单帧 prompt 优化、双帧 prompt 优化、九宫 panel 生成、九宫翻译、九宫改写记录 shot-level lightweight prompt source。
- 补齐配音轻量可见入口：
  - `DubbingPanel` 在已有 `auditSummary` 时显示 `生成记录`，展开 text digest、长度、模式、语言、voice/model、output format 和 audio digest 摘要。
  - 不保存或展示完整 base64 audio payload，不改变配音生成请求。
- 补齐 manifest/export 聚合：
  - `collectProjectGenerationAuditSummaries()` 汇总 script、asset、keyframe、storyboard、video、audio、lightweight records。
  - acceptance report 新增 Pipeline Audit、Lightweight Prompt Records、Audio Audit、Missing Audit Coverage。
  - manifest 显示缺失 audit 覆盖，不再静默视为 pass。
- 已更新 checklist：
  - `openspec/changes/generation-preflight-audit-panel/tasks.md`
  - `docs/plans/generation-preflight-audit-panel/task_plan.md`

### 验证

- `node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/userPreferencesService.test.ts tests/auditCoverageSource.test.ts tests/stageContractAcceptanceManifestService.test.ts tests/stageContractService.test.ts tests/stageDirectorStoryboardGridVideoAcceptance.test.ts tests/nineGridImageRequest.test.ts`：通过，93 tests pass。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 646 files。
- `npm run build`：通过；Vite 仍提示既有 mixed dynamic/static import 和 chunk size warning。

### 验收边界

- 本轮未执行新的真实 provider 图片或视频生成。
- 因此本轮只证明产品代码路径、UI 入口、audit summary、manifest/report 聚合和构建通过；不声明真实画面质量、角色保真或视频连续性通过。

## 2026-05-09 Phase 1 implementation / verification

### 已完成

- 按用户确认的“连续推进，不再逐 phase 反复确认”进入实现。
- 已读取并遵循：
  - `docs/governance/workflow.md`
  - `docs/governance/coding-workflow.md`
  - `docs/stacks/frontend-web.md`
- 完成 Phase 1 产品纠偏：
  - `GenerationAuditPanel` 顶部状态改为 `可生成` / `有风险，仍可生成` / `缺少必要输入`。
  - 九宫格和视频入口文案调整为 `生成前检查`，入口受 Settings 偏好控制。
  - 新增 `showGenerationAuditHints` 用户偏好，默认开启。
  - Dashboard Settings 新增 `显示生成审计提示` 总开关。
  - 关闭该开关只隐藏主流程非必要 Audit UI，不关闭后台 audit summary、artifact metadata、manifest/report 记录。
  - Video 生成按钮不再因为 Audit warning 额外 disabled；仍保留真实技术前置条件。
- 同步补充可验证的审计 metadata 基础设施：
  - prompt 来源拆解：`用户可修改` / `项目配置` / `系统固定规则` / `自动追加约束` / `实际发送给 provider`。
  - video / storyboard image audit 增加 provider role / payload shape 摘要，避免把内部规则伪装成 provider-level system prompt。
  - keyframe 生成接入 prepared request audit summary，并写入 `contractPolicy.generationAudit`。
  - character / scene / prop image 生成写入 compact `generationAudit` summary。
  - StageScript structure / visuals / shots 写入 `generationMeta.pipelineAuditSummaries`。
  - dubbing 写入 text/model/voice/output format 的轻量 audit summary。
- 补/改 tests：
  - `tests/generationAuditService.test.ts`
  - `tests/stageDirectorCharacterConsistency.test.ts`
  - `tests/userPreferencesService.test.ts`
  - `tests/auditCoverageSource.test.ts`
  - `tests/stageContractAcceptanceManifestService.test.ts`

### 本轮明确未完成 / 非目标

- 未执行真实 provider 图片或视频生成，因此不能声明真实画面质量、角色保真或视频连续性通过。
- 未修改主流程 prompt 模板、prompt 拼接顺序、negative prompt、reference routing、model/provider options 或 fallback 语义。
- 未补全所有后续阶段 UI 入口；keyframe / asset / script / audio 当前以 metadata 和 summary 记录为主。
- 未覆盖角色定妆九宫、official pack review、剧本续写/改写、动作建议、prompt 优化、九宫翻译/改写、导出聚合的完整产品 UI。

### 验证

- `node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/userPreferencesService.test.ts tests/auditCoverageSource.test.ts`：通过，67 tests pass。
- `node --test tests/stageContractAcceptanceManifestService.test.ts tests/stageContractService.test.ts tests/stageDirectorStoryboardGridVideoAcceptance.test.ts tests/nineGridImageRequest.test.ts`：通过，24 tests pass。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 642 files。
- `npm run build`：通过；Vite 仍提示既有 chunk size / mixed dynamic+static import warning。
- `git diff --check`：通过。

## 2026-05-09 真实 provider 验收

### 执行命令

```bash
node scripts/accept-video-generation-continuity.mjs \
  --output-dir docs/plans/generation-preflight-audit-panel/artifacts-real-acceptance-2026-05-09/video-fast-same-frame-panel08 \
  --start-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png \
  --end-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png \
  --identity-anchor-status sent-reviewed-frame \
  --model xima-doubao-seedance-2-0-fast-260128 \
  --duration 5 \
  --video-input-mode keyframes
```

### 结果

- 真实 provider 任务创建成功：`task_AfqFJWdLW2OiIDig7sbgII9yki3DTNdU`。
- 任务完成并下载 MP4：
  - `docs/plans/generation-preflight-audit-panel/artifacts-real-acceptance-2026-05-09/video-fast-same-frame-panel08/01-shot-1-video.mp4`
  - sha256：`a7f8780e46a2079458f28ccba6357e2895f60ad89439612006ab55f3e6926bf0`
- `manifest.json` 已记录：
  - `manualVerdict: pass`
  - `provider/model: antsk/xima-doubao-seedance-2-0-fast-260128`
  - `generationAuditSummaries: 1`
  - `identityReference: sent`
  - `frameRoute: start+end`
  - provider request fields：`content[1].role:first_frame`、`content[2].role:last_frame`
- 人工审阅：
  - 使用 QuickTime Player scrub 约 `0s`、`2.5s`、`4.8s`。
  - 小兽保持薄荷绿色、圆滚、毛绒、猫耳身份特征。
  - 场景保持森林 / 湿石 / 木桥设定。
  - 未观察到字幕、UI 叠字、水印或明显身份重设计。
- 已保存审阅证据：
  - `manual-verdict.md`
  - `report.md`
  - `review-frames/01-shot-1-video.mp4.png`
  - `review-frames/quicktime-t0.png`
  - `review-frames/quicktime-t2-5.png`
  - `review-frames/quicktime-t4-8.png`
  - `review-frames/review-frame-manifest.json`

### 验收边界

- 本次 pass 只覆盖 `same-frame panel08` 的真实视频 provider path 和 audit metadata path。
- 本次没有覆盖所有 Audit UI 入口、所有 model/provider route、九宫 `storyboard-grid` 视频路线、真实图片生成路线或全流程导出验收。
- 浏览器和 Swift/AVFoundation 抽帧不可用；最终使用 QuickTime 手动 scrub + 系统截图留证。

## 2026-05-09 change 文档重整

### 已完成

- 根据最新产品反馈，将 change 从“九宫格图片 / 视频生成前检查面板”重整为“Audit 产品化与全流程覆盖”。
- 已更新 OpenSpec change：
  - `openspec/changes/generation-preflight-audit-panel/proposal.md`
  - `openspec/changes/generation-preflight-audit-panel/design.md`
  - `openspec/changes/generation-preflight-audit-panel/tasks.md`
  - `openspec/changes/generation-preflight-audit-panel/specs/stage-contract/spec.md`
- 已更新 docs/plans：
  - `docs/plans/generation-preflight-audit-panel/task_plan.md`
  - `docs/plans/generation-preflight-audit-panel/findings.md`
- 设计口径已修正：
  - Audit 是辅助解释和验收依据，不额外阻断生成主流程。
  - Prompt 审计按 `用户可修改 / 项目配置 / 系统固定规则 / 自动追加约束 / 实际发送给 provider` 拆解。
  - 内部系统规则不能伪装成 provider-level `system prompt`。
  - Audit 优化不能修改主流程 prompt 模板、拼接方式、reference routing、model/provider options 或 fallback；如需优化产品 prompt，必须另开 change。
  - Audit 覆盖很多，但 UI 只使用 compact indicator 和按需 drawer；不在每个辅助动作旁铺开审计。
  - Settings 增加 `显示生成审计提示` 总开关；关闭后隐藏主流程非必要 Audit UI，但不关闭后台记录、artifact metadata 或 manifest。
  - 当前覆盖矩阵明确纳入 `剧本与故事`、`角色与场景`、`导演工作台`、`成片与导出` 四阶段。

### 当前结论

- 当前可见 Audit 入口主要仍只有九宫格图片和视频。
- 完整后续实现应分阶段推进：
  1. 产品纠偏 UI 和 Settings 显示开关。
  2. Prompt 来源拆解。
  3. Keyframe 完整 Audit。
  4. StageAssets 完整 Audit。
  5. StageScript Pipeline Audit。
  6. 轻量文本/参数记录和 manifest 聚合。
- 后续每个实现 phase 必须重新通过 Implementation Gate，不能因为文档已整理就直接进入代码实现。

### 验证

- `npm run check:utf8`：通过，UTF-8 guardrail checked 639 files。
- `git diff --check -- openspec/changes/generation-preflight-audit-panel docs/plans/generation-preflight-audit-panel`：通过。
- 占位词扫描：无命中。
- 本轮不改产品代码，不运行真实 provider 生成。

### 历史记录说明

以下 2026-04-28 记录保留为首轮实现历史。其中关于 `hard blocker` / `disabled` 的旧口径已被 2026-05-09 产品纠偏取代；后续实现应以当前 OpenSpec change 和本节结论为准。

## 2026-04-28

### 已完成

- 根据用户要求，将“让约束变得可见”拆成独立 P0。
- 已创建 OpenSpec change：
  - `openspec/changes/generation-preflight-audit-panel/proposal.md`
  - `openspec/changes/generation-preflight-audit-panel/design.md`
  - `openspec/changes/generation-preflight-audit-panel/tasks.md`
  - `openspec/changes/generation-preflight-audit-panel/specs/stage-contract/spec.md`
- 已创建 docs/plans 记录：
  - `docs/plans/generation-preflight-audit-panel/task_plan.md`
  - `docs/plans/generation-preflight-audit-panel/findings.md`
  - `docs/plans/generation-preflight-audit-panel/progress.md`

### 当前结论

- 当前优先事项不是继续调 prompt，而是先让九宫格和视频生成的最终请求可见。
- 审计面板必须区分 candidate references 和 sent references。
- 视频路径必须明确显示 official pack 是否真实传入 provider；当前路径大概率只能显示 prompt-only / not sent。
- 九宫格路径必须明确显示 model renderer vs placeholder canvas。
- 二次复查后补充：
  - UI 默认使用 summary + constraints，详细 prompt/reference/JSON 渐进展开。
  - audit reference 从 boolean `sentToProvider` 升级为 transport status。
  - 技术落地必须引入 prepared request boundary，保证 audit snapshot 与真实 provider payload 同源。
  - copy JSON 必须 sanitizer，移除 base64/secrets，保留 digest/source ids。

### 验证

- `npm run check:utf8`：通过，UTF-8 guardrail checked 533 files。

## 2026-04-28 实现推进

### 已完成

- 新增 `tests/generationAuditService.test.ts`，先跑出 red：`services/generationAuditService.ts` 缺失。
- 新增 `services/generationAuditService.ts`：
  - 定义 `GenerationAuditSnapshot`、`GenerationAuditReference`、`GenerationAuditConstraint`、`GenerationAuditModelCapability`、`PreparedGenerationRequest`。
  - 实现 `buildVideoAuditSnapshot()`，区分 video actual sent start/end frame 与 official pack candidate / prompt-only reference。
  - 实现 `buildStoryboardImageAuditSnapshot()`，区分 model renderer 与 `placeholder-canvas` renderer。
  - 实现 `sanitizeGenerationAuditSnapshot()`，复制 JSON 时移除 base64/secrets 并保留 digest。
- 新增 `components/StageDirector/GenerationAuditPanel.tsx`：
  - 默认展示 status、identity reference、frame route、renderer、summary、constraints。
  - Prompt / References / Dropped / Audit JSON 使用折叠区。
- 接入视频生成入口：
  - `VideoGenerator` 生成按钮旁新增审计入口。
  - `StageDirector.index` 构造 video audit snapshot，包含 official casting guardrail、nine-grid guardrail、model routing、preflight issues 和 candidate references。
- 接入九宫格图片入口：
  - `NineGridPreview` 确认生成图片旁新增审计入口。
  - `StageDirector.index` 构造 storyboard image audit snapshot，包含 panel descriptions、`referencePackType`、selected/dropped references、renderer type。

### 验证

- `node --test tests/generationAuditService.test.ts`：通过，3 tests pass。
- `node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts`：通过，26 tests pass。
- `npm run build`：通过；其中 `npm run check:utf8` 通过，UTF-8 guardrail checked 536 files。Vite 仍有既有 chunk size warning。

### 未完成 / 后续

- 已补 `prepareVideoGenerationRequest()` 和 `prepareStoryboardImageGenerationRequest()`，并让 `handleGenerateVideo()` / `handleConfirmNineGridPanels()` 消费 prepared payload。
- 九宫格 audit 的 image prompt 当时仍是产品级摘要，不是从 `generateNineGridImage()` 内部导出的最终完整 prompt builder；后续已由 `buildNineGridImageRequest()` 补齐。
- 还未把 audit summary 持久化到 `contractPolicy.riskNotes`、artifact metadata 或 acceptance manifest。
- hard blocker 目前仍由既有 preflight 生成流程拦截；审计面板本身未单独驱动生成按钮 disabled。

## 2026-04-28 继续推进：Prepared Request Boundary

### 已完成

- 新增 `prepareVideoGenerationRequest()`：
  - 返回 `{ audit, payload }`。
  - audit 的 prompt、start frame、end frame、model id 来自同一个 provider payload。
  - `handleGenerateVideo()` 改为调用 `generateVideo(preparedVideoRequest.payload...)`。
- 新增 `prepareStoryboardImageGenerationRequest()`：
  - 返回 `{ audit, payload }`。
  - audit 的 renderer、`referencePackType`、panel descriptions 与生成 payload 同源。
  - `handleConfirmNineGridPanels()` 改为用 prepared payload 进入 `generateAssetLockedStoryboardImage()` 或 `generateNineGridImage()`。
- 更新 source-scan tests，锁住 StageDirector 实际消费 prepared payload，而不是只构造 audit。

### 验证

- `node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts`：通过，30 tests pass。
- `npm run build`：通过；其中 `npm run check:utf8` 通过，UTF-8 guardrail checked 536 files。Vite 仍有既有 chunk size warning。

### 未完成 / 后续

- 还未把 audit summary 持久化到 `contractPolicy.riskNotes`、artifact metadata 或 acceptance manifest。
- 九宫格最终 image prompt 当时仍未从 `generateNineGridImage()` 内部公共 builder 暴露；后续已由 `buildNineGridImageRequest()` 补齐。
- hard blocker 仍由既有 preflight 生成流程拦截；审计面板还未单独反向控制生成按钮 disabled。

## 2026-04-28 完成收尾：Audit Summary / Manifest / Gate

### 已完成

- 审计 snapshot 与 provider payload 已通过 prepared request boundary 同源：
  - video 路径使用 `prepareVideoGenerationRequest()` 的 payload 调用 `generateVideo()`。
  - storyboard image 路径使用 `prepareStoryboardImageGenerationRequest()` 的 payload 调用 `generateAssetLockedStoryboardImage()` / `generateNineGridImage()`。
- 审计面板已覆盖 hard blocker / warning 的可见性：
  - video 生成按钮纳入 `auditBlockerCount`，hard blocker 禁用生成。
  - warning 保持可继续生成，并提示产物需要人工复核。
  - storyboard placeholder renderer、dropped references、panel descriptions included 等约束进入审计面板。
- 生成产物 metadata 已记录 compact audit summary：
  - video interval / storyboard nine-grid 的 `contractPolicy.metadata.generationAudit` 记录 `auditSnapshotId`、`requestFingerprint`、target、model、identity reference、frame route、renderer、reference ids、dropped ids 和 risk notes。
  - `contractPolicy.riskNotes` 合并 audit summary，便于验收时看到 prompt-only / dropped reference / fallback 风险。
- acceptance manifest 已支持 `generationAuditSummaries`：
  - manifest summary 会显示 audit summary 数量。
  - Markdown report 会输出 audit id、fingerprint、model、reference、dropped refs 和 risk notes。
- copy JSON / metadata 只保存 digest、source ids 和 compact summary，不写入 API key、base64 image payload 或完整 prompt。

### 验证

- `node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/stageContractAcceptanceManifestService.test.ts tests/stageContractService.test.ts`：通过，49 tests pass。
- `npm run build`：通过；其中 `npm run check:utf8` 通过，UTF-8 guardrail checked 536 files。Vite 仍有既有 chunk size warning。

### 剩余风险 / 非目标

- 本轮未执行真实 provider 生成，因此只证明产品路径、审计可见性、metadata 写入和 manifest 报告链路通过，不证明真实视频或图片结果满足官方保真。

## 2026-04-28 补丁：九宫格最终 Prompt 同源

### 已完成

- 从 `generateNineGridImage()` 抽出 `buildNineGridImageRequest()`：
  - 统一构造最终发给 `generateImage()` 的 `prompt`、`negativePrompt`、`referenceImages`、`aspectRatio`、`hasTurnaround` 和 provider options。
  - 保留原有 template fallback、layout instruction、style prompt、official casting storyboard lock、negative prompt 和 no-text constraint。
- `generateNineGridImage()` 改为消费 `buildNineGridImageRequest()` 输出，不再在执行路径里维护独立 prompt 组装。
- StageDirector 的 storyboard image audit 改为先调用同一个 `buildNineGridImageRequest()`：
  - 审计 snapshot 里的 `prompt` 现在是最终 provider prompt。
  - 审计 snapshot 里的 `negativePrompt` 现在与执行路径同源。
  - references、aspect ratio、referencePackType 仍由 prepared request boundary 传入执行路径。

### 验证

- 先新增 `tests/nineGridImageRequest.test.ts` 并确认 red：缺少公共 request builder。
- `node --test tests/nineGridImageRequest.test.ts`：通过，1 test pass。
- `node --test tests/nineGridImageRequest.test.ts tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/stageContractAcceptanceManifestService.test.ts tests/stageContractService.test.ts`：通过，50 tests pass。
- `npm run build`：通过；其中 `npm run check:utf8` 通过，UTF-8 guardrail checked 537 files。Vite 仍有既有 chunk size warning。

### 剩余风险 / 非目标

- 本轮仍未执行真实 provider 生成，因此不证明真实图片结果满足官方保真。
- `placeholder-canvas` 分支不调用图片模型；审计会显示 renderer 为 `placeholder-canvas`，其 prompt 仅用于解释同一组 panel/reference/options 下的模型路径，不表示该分支发送了 provider prompt。
