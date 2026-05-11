# Video Role Drift Product Fix Plan V5

Date: 2026-05-07

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本文是 `docs/plans/video-generation-official-pack-continuity/` 下的新产品修复方案，汇总旧 video 角色偏移问题和最新 Seedance / Xima API 验证结果。
- 当前阶段：`product design / implementation planning`。
- 本轮只整理方案文档；不修改 `components/`、`services/`、`types.ts`、runner 或测试代码。
- 进入产品代码实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## Goal

彻底解决产品层面的 video 角色偏移问题。

这里的“彻底解决”不是承诺模型每次随机生成都绝不漂移，而是把产品责任闭环补完整：

- 产品请求必须真实承载 `first_frame`、`last_frame`、`reference_image` 等视频角色语义。
- 产品路径、验收 runner、audit、manifest 必须记录同一套 provider payload 事实。
- 如果上游模型生成后仍漂移，产品必须判为 `fail` 或 `pending-review`，不能把任务成功、接口成功、prompt-only 或普通参考图误判为官方保真通过。
- 不再允许角色语义在 gateway、adaptor、产品 payload 或验收记录之间悄悄丢失。

## Latest Verified Facts

### 1. 历史失败不是单纯 prompt 问题

旧 Xima `/v1/videos` 路径里，产品和 research runner 主要发送的是：

```json
{
  "prompt": "<prompt>",
  "first_frame": "<image>",
  "last_frame": "<image>",
  "input_reference": "<image>"
}
```

历史 `new-api` 的 `/v1/videos` contract 和 Doubao adaptor 没有把这些字段稳定映射成官方 Seedance `content[].role`：

- `first_frame` / `last_frame` 曾在 `TaskSubmitReq` 层没有正式承接。
- `input_reference` 即使被接收，也没有明确转成 `role: "reference_image"`。
- adaptor DTO 有 `ContentItem.Role`，但业务映射曾只从 `Images` 生成无 role 的普通 `image_url`。
- `metadata.content` 只能算暗道，不是正式产品 contract。

结论：旧视频角色偏移的主要根因是“产品想表达角色锚点，但请求协议没有把角色锚点语义送到上游”，不是单靠强化 prompt 可以解决。

证据入口：

- `docs/plans/seedance-official-video-continuity/gateway-vs-official-api-root-cause.md`
- `docs/plans/video-generation-official-pack-continuity/video-continuity-result-recovery-strategy-v4.md`
- `docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research/research-review.md`

### 2. Apiflow native Seedance endpoint 支持官方首尾帧语义

直接调用 Apiflow native Seedance endpoint，按官方风格发送：

```json
{
  "content": [
    { "type": "text", "text": "<prompt>" },
    { "type": "image_url", "image_url": { "url": "<panel08>" }, "role": "first_frame" },
    { "type": "image_url", "image_url": { "url": "<panel09>" }, "role": "last_frame" }
  ],
  "duration": 5,
  "ratio": "adaptive",
  "resolution": "720p"
}
```

结果：

- task `succeeded`
- MP4 已下载
- manual verdict: `pass_protocol`
- 首帧接近 `target-panel-08.png`
- 尾段接近 `target-panel-09.png`
- Xiaoshou 身份没有被重设计

证据目录：

- `docs/plans/seedance-official-video-continuity/artifacts/apiflow-official-role-probe-2026-05-06/`

### 3. `rebuild.xima.ai` 新 spec 已支持官方 role contract

`/Users/zzh/work/project/xima/new-api/docs/seedance-videos-api-spec.md` 已把 Xima `/v1/videos` 对外 contract 更新为：

- 推荐 `content[]` 承载官方 multimodal roles。
- 支持 `role: "first_frame"`。
- 支持 `role: "last_frame"`。
- 支持 `role: "reference_image"`。
- 顶层 `first_frame`、`last_frame`、`input_reference` 只是 convenience alias。
- 明确禁止混用 first/last mode 和 reference image mode。

已完成的 rebuild proof run：

- endpoint: `POST https://rebuild.xima.ai/v1/videos`
- request shape: `content[]` + `role: "first_frame"` / `role: "last_frame"`
- model: `Apiflow/doubao-seedance-2-0-fast-260128`
- task: `task_jGpZ8sCPvDBqQZiFQ7W19hV8NAIPiCJJ`
- artifact: `docs/plans/seedance-official-video-continuity/artifacts/xima-rebuild-seedance-spec-probe-2026-05-07/content-first-last-apiflow-fast-duration4-video.mp4`
- manual verdict: `pass_protocol`

最新模型配置复测：

- `GET https://rebuild.xima.ai/v1/models` 已返回：
  - `xima/doubao-seedance-2-0-260128`
  - `xima/doubao-seedance-2-0-fast-260128`
- 使用 `xima/doubao-seedance-2-0-fast-260128` 做最小 text-to-video create 已返回 HTTP 200，并创建 task `task_KVNV3K2w0TuxDmLikfF9P4kYxNGIPtkh`。

注意：最新 `xima/...` 复测确认了模型可见和创建链路可用，但还没有完成一条 `xima/...` model name 下的首尾帧视觉 proof。产品切默认前必须补这一条。

### 4. Product capability card bug fixed

2026-05-07 发现并修复一个产品层 UI 能力识别 bug：

- 现象：StageDirector 视频生成能力卡中，`Xima Doubao Seedance 2.0` 显示 `首帧支持 = ON`，但 `首尾帧支持 = OFF`。
- 根因：`components/StageDirector/utils.ts` 的 `resolveVideoModelRouting()` 将所有 `doubao-seedance-*` 统一标为 `supportsEndFrame: false`，且未规范识别 `xima/doubao-seedance-*` / `Apiflow/doubao-seedance-*` 前缀。
- 修复：Seedance 2.0 official-role models 现在标记 `supportsEndFrame = true`；legacy Seedance 1.5 compatible route 仍保持 start-only。
- 同步修复：`services/qualityAssessmentService.ts` 的重复 capability 判断也已同步，避免质量评估继续显示“不支持尾帧插值”或给错误补偿分。
- 验证：新增 `tests/videoModelRouting.test.ts` 覆盖 `xima/doubao-seedance-2-0-260128`、`xima/doubao-seedance-2-0-fast-260128`、legacy `xima-doubao-seedance-2-0-260128`、`Apiflow/doubao-seedance-2-0-fast-260128` 和 plain `doubao-seedance-2-0-260128`。

边界：这只修复 capability display / routing，不等于产品视频请求已经发送 official `content[].role`。role-aware payload 仍按下方 Phase 1-4 实施和验收。

## Product Problem Reframed

产品当前已经做了一部分身份锚点治理：

- `Shot.videoInputMode` 区分 `keyframes` / `storyboard-grid`。
- `contractPolicy.reviewStatus` 能表达 `pending-review` / `approved` / `experimental`。
- `resolveVideoIdentityAnchorStatus()` 能区分 `sent-reviewed-frame` / `prompt-only` / `missing`。
- `generationAuditService` 会记录 `identityReference`、`frameRoute`、`providerPayloadSummary.imageFields`。

但这些还没有真正解决 Seedance 角色偏移，因为视频 provider payload 仍以旧函数形态为核心：

```ts
generateVideo(prompt, startImage, endImage, model, aspectRatio, duration)
```

当前风险：

- `services/ai/videoService.ts` 对 `/v1/videos` 仍有 FormData / `input_reference` / start-only 路径。
- Apiflow JSON 分支曾主动忽略 end frame。
- Volcengine task path 只把图片作为普通 `image_url`，没有 `role`。
- `components/StageDirector/utils.ts` 当前把 `doubao-seedance-*` 路由视为不支持 end frame。
- `storyboard-grid` 模式在产品语义上容易把整张九宫格当作 start frame，而不是 `reference_image`。
- audit 记录的是 `startImageBase64` / `endImageBase64` 这类产品内字段，不足以证明上游收到 `content[].role`。

因此，产品层修复不能停在“gateway 已修”，必须把产品请求合同也升级为 role-aware video request。

## Default Decision

默认方案：把 Seedance 2.0 视频产品路径升级为 official-role-first 的 `/v1/videos` JSON payload。

推荐默认模型：

```text
xima/doubao-seedance-2-0-260128
```

低成本/快速验证模型：

```text
xima/doubao-seedance-2-0-fast-260128
```

不再把 `Apiflow/...` alias 作为产品默认模型名。它可以保留为历史兼容或 research route，但产品默认应使用 rebuild 当前公开的 `xima/...` model names。

## Product Semantics

### Mode A: keyframes first/last

适用：

- 单镜头从 start keyframe 过渡到 end keyframe。
- 需要“首帧像起点，尾帧像终点”。
- 这是当前最有证据支持的产品主路径。

Seedance payload：

```json
{
  "model": "xima/doubao-seedance-2-0-260128",
  "content": [
    { "type": "text", "text": "<videoPrompt>" },
    { "type": "image_url", "image_url": { "url": "<approvedStartFrame>" }, "role": "first_frame" },
    { "type": "image_url", "image_url": { "url": "<approvedEndFrame>" }, "role": "last_frame" }
  ],
  "duration": 5,
  "ratio": "16:9",
  "resolution": "720p",
  "watermark": false,
  "return_last_frame": true
}
```

规则：

- `first_frame` 必须有图片。
- `last_frame` 只有在 end keyframe 存在且模型 capability 支持时发送。
- 如果 start frame 或 end frame 未人工验收，仍可生成实验视频，但 `contractPolicy.reviewStatus` 必须是 `experimental` 或 `pending-review`，不能自动 pass。
- 如果 selected model 是 Seedance 2.0 official-role model，不能再把 end frame 静默忽略。

### Mode B: storyboard grid reference

适用：

- 用户明确选择 `storyboard-grid`。
- 想让模型参考 3x3 temporal storyboard，而不是严格首尾帧。

Seedance payload：

```json
{
  "model": "xima/doubao-seedance-2-0-260128",
  "content": [
    { "type": "text", "text": "<storyboardVideoPrompt>" },
    { "type": "image_url", "image_url": { "url": "<approvedStoryboardGrid>" }, "role": "reference_image" }
  ],
  "duration": 15,
  "ratio": "adaptive",
  "resolution": "720p",
  "watermark": false
}
```

规则：

- `storyboard-grid` mode 不和 `first_frame` / `last_frame` 混用。
- 九宫格必须是已验收 `contractPolicy.reviewStatus = "approved"` 的 artifact，才能作为官方身份锚点。
- 九宫格 prompt 必须明确阅读顺序、镜头边界和“不要输出九宫格拼贴”。
- 当前九宫格 reference path 还缺少 `xima/...` 完整视觉 proof；实现时应先以 gated / experimental 方式上线，直到真实 artifact manual verdict 为 `pass`。

### Mode C: fallback / unsupported model

适用：

- 用户选择 Sora、Veo、旧 Doubao 1.5 或未知 video model。
- 模型不支持 Seedance official roles。

规则：

- 保留现有 start-only 或 provider-specific 行为。
- 明确标记为 `experimental` 或 `prompt-only`。
- UI/audit 必须提示“当前模型没有发送 official Seedance role payload”。
- 这条路径不能作为解决 Xiaoshou 角色偏移的官方验收路径。

## Implementation Plan

## Execution Slices

后续如果用户明确允许“完全推进方案”，按下面 slices 逐段实现和验收。每个 slice 都必须独立通过 verify 后再进入下一段；不得把 live artifact 成功、接口 create 成功或 build 成功误写成产品视频连续性 pass。

### Slice 1: Seedance official-role payload builder

目标：

- 新增可测试的 Seedance official-role request builder。
- 先解决“产品能否构造正确 `content[]` roles”的纯函数问题，不先改 UI 流程。

建议文件：

- Modify: `services/ai/videoService.ts`
- Modify if shared types are needed: `types.ts`
- Test: `tests/videoServiceSeedancePayload.test.ts`

验收：

- keyframes mode 构造 `content[].role = "first_frame"`。
- end keyframe 存在时构造 `content[].role = "last_frame"`。
- storyboard-grid mode 构造 `content[].role = "reference_image"`。
- first/last mode 与 `reference_image` mode 混用会被拒绝。
- request body 不再把 Seedance 2.0 主路径降级为 `input_reference`。

Verify:

```bash
node --test tests/videoServiceSeedancePayload.test.ts tests/videoModelRouting.test.ts
npm run check:utf8
```

### Slice 2: `generateVideo` uses official-role JSON for Seedance 2.0

目标：

- 保持旧 `generateVideo(prompt, startImage, endImage, model, aspectRatio, duration)` 调用兼容。
- 对 Seedance 2.0 official-role models，实际 `POST /v1/videos` 改为 `application/json` + official `content[]` roles。

建议文件：

- Modify: `services/ai/videoService.ts`
- Test: `tests/videoServiceSeedancePayload.test.ts`
- Test: `tests/ximaDefaultMediaModels.test.ts`

验收：

- Seedance 2.0 keyframes route 不再忽略 end frame。
- Seedance 2.0 route 不再用旧 Apiflow JSON start-only 分支。
- Sora、Veo、Seedance 1.5 旧兼容路径不被误改。
- provider contract error 不 silent fallback 到 prompt-only。

Verify:

```bash
node --test tests/videoServiceSeedancePayload.test.ts tests/ximaDefaultMediaModels.test.ts
npm run check:utf8
npm run build
```

### Slice 3: StageDirector passes explicit video role references

目标：

- StageDirector 不再只传 `startImage` / `endImage` 的隐式语义。
- `keyframes` 转为 `first_frame` / `last_frame`。
- `storyboard-grid` 转为 `reference_image`。

建议文件：

- Modify: `components/StageDirector/index.tsx`
- Modify: `components/StageDirector/utils.ts`
- Modify if visible copy changes: `components/StageDirector/VideoGenerator.tsx`
- Test: `tests/stageDirectorCharacterConsistency.test.ts`

验收：

- `keyframes` mode 保留 end frame。
- `storyboard-grid` mode 仍忽略 end frame，保持和 first/last 互斥。
- 未 approved 的 grid/keyframe 只能生成 experimental 或 pending-review video，不自动 pass。
- UI 能力卡和生成前提示与实际 route 一致。

Verify:

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts tests/videoModelRouting.test.ts
npm run check:utf8
```

### Slice 4: audit and manifest record true provider roles

目标：

- audit / acceptance manifest 记录真实上游 role 字段，而不是只记录 `startImageBase64`。
- product-equivalent runner 复用产品 payload builder。

建议文件：

- Modify: `services/generationAuditService.ts`
- Modify: `services/stageContractAcceptanceManifestService.ts`
- Modify: `scripts/accept-video-generation-continuity.mjs`
- Test: `tests/generationAuditService.test.ts`
- Test: `tests/stageContractAcceptanceManifestService.test.ts`

验收：

- audit image fields 能看到：
  - `content[1].role:first_frame`
  - `content[2].role:last_frame`
  - 或 `content[1].role:reference_image`
- `identityReference = "sent"` 只在 approved visual anchor 实际进入 role payload 时成立。
- sanitized manifest 不包含 API key、bearer token、signed media URL。

Verify:

```bash
node --test tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts
npm run check:utf8
```

### Slice 5: `xima/...` live acceptance

目标：

- 用产品等价路径生成真实 MP4、抽帧、contact sheet 和 manual verdict。
- 不把 task success 当作 visual pass。

Required live runs:

1. `xima-fast-same-frame-panel08`
2. `xima-fast-panel08-to09`
3. `xima-pro-panel08-to09`
4. `xima-pro-storyboard-reference`

输出目录：

```text
docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/
```

每个 run 必须落盘：

- sanitized request manifest
- create response
- status snapshots
- final status
- MP4
- review frames
- contact sheet
- manual verdict

验收：

- same-frame 和 panel08-to09 至少拿到 manual `pass_protocol` 或更严格 `pass`，才允许把 keyframes path 作为产品修复通过。
- storyboard reference 若 `fail` 或 `partial`，保持 gated / experimental，不阻塞 keyframes path。
- quota、timeout、model unavailable 记为 `blocked`，不记为 visual fail。

### Slice 6: rollout decision and default model

目标：

- 根据 Slice 5 结果决定是否切默认模型到 `xima/doubao-seedance-2-0-260128`。
- 如果 live proof 不足，只保留 gated route，不声明产品视频连续性完成。

建议文件：

- Modify: `types/model.ts`
- Modify if needed: `components/ModelConfig/index.tsx`
- Modify: `docs/plans/video-generation-official-pack-continuity/progress.md`

验收：

- 默认模型只在 live proof 通过后切换。
- old `Apiflow/...` alias 若保留，必须标记为 legacy/research 或 backward-compatible。
- final docs 写清楚 pass / fail / blocked 边界。

Verify:

```bash
node --test tests/modelIdUtils.test.ts tests/ximaDefaultMediaModels.test.ts tests/stageDirectorCharacterConsistency.test.ts
npm run check:utf8
npm run build
```

### Phase 0: capability and spec gate

**Files:**

- Modify: `types/model.ts`
- Modify: `services/modelRegistry.ts`
- Modify if model alias logic is centralized there: `services/modelIdUtils.ts`
- Modify: `components/StageDirector/utils.ts`
- Test: `tests/modelIdUtils.test.ts`
- Test: `tests/stageDirectorCharacterConsistency.test.ts`

Tasks:

- [ ] 将 `xima/doubao-seedance-2-0-260128` 加为产品默认 Seedance 2.0 model name。
- [ ] 增加 `xima/doubao-seedance-2-0-fast-260128` 作为 fast route。
- [ ] 保留旧 `xima-doubao-seedance-2-0-260128` id 的兼容映射，但 `apiModel` 切到 `xima/...`。
- [x] 在 `resolveVideoModelRouting()` 中识别 `xima/doubao-seedance-*`、`Apiflow/doubao-seedance-*` 和 legacy `xima-doubao-seedance-*`。
- [x] 对 Seedance 2.0 official-role model 标记 `supportsStartFrame = true`、`supportsEndFrame = true`、`prefersNineGridStoryboard = true`。
- [ ] 对非 official-role model 不提升 capability，避免误发 role payload。

Verify:

```bash
node --test tests/modelIdUtils.test.ts tests/stageDirectorCharacterConsistency.test.ts
```

### Phase 1: role-aware video request contract

**Files:**

- Modify: `types.ts`
- Modify: `services/ai/videoService.ts`
- Modify after reachability check, or mark legacy: `services/adapters/videoAdapter.ts`
- Test: `tests/stageDirectorCharacterConsistency.test.ts`
- Test: `tests/videoServiceSeedancePayload.test.ts`

Tasks:

- [ ] 新增内部 request type，例如 `VideoReferenceInput`：

```ts
type VideoReferenceRole = 'first_frame' | 'last_frame' | 'reference_image';

interface VideoReferenceInput {
  role: VideoReferenceRole;
  image: string;
  sourceAssetId: string;
  reviewStatus?: string;
}
```

- [ ] 将 `generateVideo()` 保持 backward compatible，同时增加 options 形态：

```ts
generateVideo(prompt, {
  model,
  aspectRatio,
  duration,
  references,
  resolution,
  returnLastFrame,
})
```

- [ ] 在 `services/ai/videoService.ts` 增加 `buildSeedanceOfficialVideoPayload()`。
- [ ] Seedance official-role route 只发送 `application/json`，不走 FormData。
- [ ] keyframes mode 生成 `first_frame` / optional `last_frame`。
- [ ] storyboard-grid mode 生成 `reference_image`。
- [ ] 严格禁止在同一个 Seedance request 中混用 first/last 和 `reference_image`。
- [ ] 删除或降级旧 Apiflow JSON 分支里“只发送 start frame、忽略 end frame”的 Seedance 2.0 行为。

Verify:

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

新增断言：

- Seedance 2.0 keyframes request body 包含 `content[].role = "first_frame"`。
- end keyframe 存在时包含 `content[].role = "last_frame"`。
- storyboard-grid request body 只包含 `role = "reference_image"`。
- `input_reference` / `input_reference[]` 不再作为 Seedance 2.0 产品主路径。

### Phase 2: StageDirector product routing

**Files:**

- Modify: `components/StageDirector/index.tsx`
- Modify: `components/StageDirector/VideoGenerator.tsx`
- Modify: `components/StageDirector/utils.ts`
- Test: `tests/stageDirectorCharacterConsistency.test.ts`
- Test: `tests/generationAuditService.test.ts`

Tasks:

- [ ] `keyframes` 模式下，把 approved start/end keyframe 转成 role-aware references。
- [ ] `storyboard-grid` 模式下，把 approved grid 转成 `reference_image`，不要再伪装为 first frame。
- [ ] 如果 grid 或 keyframe 未 approved，允许实验生成，但合同状态必须保持 `experimental` / `pending-review`。
- [ ] 视频生成完成后仍必须是人工复核状态，不自动 `approved`。
- [ ] UI 文案从“已发送首帧”升级为“已发送 Seedance role payload”，展示 `first_frame` / `last_frame` / `reference_image`。

Verify:

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts
```

### Phase 3: audit and manifest truthfulness

**Files:**

- Modify: `services/generationAuditService.ts`
- Modify: `services/stageContractAcceptanceManifestService.ts`
- Modify: `scripts/accept-video-generation-continuity.mjs`
- Test: `tests/generationAuditService.test.ts`
- Test: `tests/stageContractAcceptanceManifestService.test.ts`

Tasks:

- [ ] `providerPayloadSummary.imageFields` 记录真实上游字段：
  - `content[1].role:first_frame`
  - `content[2].role:last_frame`
  - `content[1].role:reference_image`
- [ ] `identityReference = "sent"` 只能在 approved visual anchor 被实际放进 role payload 时成立。
- [ ] manifest 保存 sanitized request body、model、endpoint、duration、ratio、resolution、input image digests、output hash。
- [ ] 所有 signed URL 和 API key 必须脱敏。
- [ ] product-equivalent runner 必须复用同一个 payload builder，不维护独立 prompt 或独立 provider body。

Verify:

```bash
node --test tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts
npm run check:utf8
```

### Phase 4: xima official-role live acceptance

**Files:**

- Modify: `scripts/accept-video-generation-continuity.mjs`
- Output: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/`
- Record: `docs/plans/video-generation-official-pack-continuity/progress.md`

Required live runs:

1. `xima-fast-same-frame-panel08`
   - model: `xima/doubao-seedance-2-0-fast-260128`
   - mode: `keyframes`
   - `first_frame = target-panel-08.png`
   - `last_frame = target-panel-08.png`
   - pass: same Xiaoshou identity preserved.

2. `xima-fast-panel08-to09`
   - model: `xima/doubao-seedance-2-0-fast-260128`
   - mode: `keyframes`
   - `first_frame = target-panel-08.png`
   - `last_frame = target-panel-09.png`
   - pass: first/last frame semantics and identity preserved.

3. `xima-pro-panel08-to09`
   - model: `xima/doubao-seedance-2-0-260128`
   - mode: `keyframes`
   - same first/last input
   - pass: validates default product model, not only fast route.

4. `xima-pro-storyboard-reference`
   - model: `xima/doubao-seedance-2-0-260128`
   - mode: `storyboard-grid`
   - `reference_image = target-storyboard.png`
   - pass: no collage output, respects 3x3 temporal plan, Xiaoshou identity does not drift.
   - if fail or partial: keep storyboard-grid mode experimental; do not block keyframes path.

Each run must output:

- sanitized request manifest
- create response
- status snapshots
- final status
- MP4
- review frames
- contact sheet
- manual verdict

Pass cannot be inferred from task completion. Pass requires visual manual verdict.

### Phase 5: rollout and fallback

**Files:**

- Modify: `types/model.ts`
- Modify: `services/ai/videoService.ts`
- Modify: `components/StageDirector/index.tsx`
- Modify: `components/ModelConfig/index.tsx` only if model UI labels need adjustment
- Modify: docs after verification

Tasks:

- [ ] Default video model points to `xima/doubao-seedance-2-0-260128`.
- [ ] Fast model remains selectable for cheaper retries.
- [ ] Old Apiflow alias remains backward-compatible but marked legacy/research if still present.
- [ ] If role payload create fails with validation error, show a provider contract error and do not silently retry via prompt-only.
- [ ] If provider is unavailable or quota insufficient, mark `blocked`, not `fail`.
- [ ] If video artifact drifts, mark `fail` and leave source keyframes/grid available for retry.

Verify:

```bash
node --test tests/modelIdUtils.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts
npm run check:utf8
npm run build
```

## Acceptance Standard

Implementation is accepted only if all of the following are true:

- Product request body for Seedance 2.0 contains official `content[]` roles.
- Product audit records the actual role payload, not just `startImageBase64`.
- Keyframes path no longer ignores end frame for Seedance 2.0 official-role models.
- Storyboard-grid path does not mix `reference_image` with first/last mode.
- Product-equivalent live runner uses the same payload builder as the UI path.
- At least same-frame and panel08-to09 live runs on `xima/...` produce MP4 artifacts with manual `pass_protocol` or stricter `pass`.
- No API key, bearer token, signed media URL, or provider secret is written to docs or manifests.

Product video continuity is accepted only if:

- sampled frames preserve Xiaoshou identity across the clip;
- first and last frame semantics are visually respected in keyframes mode;
- manual verdict is `pass`;
- docs record model, endpoint, payload roles, input hashes, output hash and verdict.

## Failure Standard

Treat these as failures:

- Request succeeds but manifest cannot prove `content[].role` was sent.
- Product still uses `input_reference` as the Seedance 2.0 main path.
- End frame exists but Seedance 2.0 route ignores it.
- Storyboard grid is sent as first frame when the selected mode is storyboard reference.
- Output video changes Xiaoshou into another species, mascot, body proportion, face structure or color identity.
- Any result is labeled pass without MP4, sampled frames and manual verdict.

Treat these as blocked, not visual failures:

- quota insufficient;
- provider task timeout;
- signed input URL expired before provider execution;
- model not available for current API key;
- provider rejects documented payload despite valid product request body.

## Non-Goals

- Do not migrate `character_reference[]`, `subject_reference[]`, `reference_pack_type`, `preserve_subject` or `identity_lock` without provider documentation and visual proof.
- Do not use `metadata.content` as a hidden passthrough contract.
- Do not mark prompt-only official pack constraints as video identity lock.
- Do not introduce a new user-visible workflow layer for motion/action assets.
- Do not use deterministic 2D animation as acceptance for a video model route.

## Open Verification Items

- Need one completed `xima/doubao-seedance-2-0-fast-260128` first/last visual run. Current latest `xima/...` result only proves model listing and minimal task creation.
- Need one completed `xima/doubao-seedance-2-0-260128` first/last visual run before making it the default official role route.
- Need a stricter storyboard-grid `reference_image` run before treating storyboard mode as solved.
- Need decide whether product defaults to 5s, while low-cost live probes may use 4s when quota requires it.

## Recommendation

Default recommendation：先实现 Seedance 2.0 keyframes first/last role path，把它作为产品主修复；storyboard-grid `reference_image` 路径同步设计但 gated，上线前必须单独拿到视觉 pass。

原因：

- 首尾帧 official role path 已经在 Apiflow native 和 Xima rebuild spec probe 中通过协议与视觉初验。
- 角色偏移的主要历史根因是 role 语义丢失，first/last role path 正面修复这个根因。
- 九宫格 reference path 的语义已在 spec 中有承载方式，但视觉验收还不够，不应阻塞更确定的 keyframes 修复。
