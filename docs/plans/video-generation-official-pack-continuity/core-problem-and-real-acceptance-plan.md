# 视频身份锚点核心问题与真实验收方案

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本文是 `docs/plans/video-generation-official-pack-continuity/` 下的核心纠偏方案，不进入产品代码实现。
- 当前阶段是 `core problem clarification / acceptance planning`。
- 本阶段允许修改文档；不修改 `components/`、`services/`、`types.ts` 或 runner 代码。
- 后续进入实现前，必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## 状态纠偏

之前 `video-generation-official-pack-continuity` 的 task 状态把两类事情混在了一起：

1. 工程纠偏：解除缺动作资产 blocker、改 UI 文案、加 prompt guardrail、加 audit、加 runner。
2. 产品闭环：视频阶段真实消费已验收九格或首帧，并通过真实 video artifact 人工验收。

当前真实状态：

- 工程纠偏：已完成。
- 核心身份锚点闭环：未完成。
- 真实视频验收：`blocked / failed`，不是 `pass`。
- 不能再把 `node:test`、`npm run check:utf8` 或 `npm run build` 通过当作 video 方案完成。

## 最核心问题

视频阶段真正需要解决的问题不是“prompt 还不够强”，而是：

> 角色资产没有以 provider 可验证的视觉输入进入视频生成。当前视频 provider payload 只消费 `prompt`、`startImage` 和可选 `endImage`；官方定妆包多数只是 prompt-only 约束。没有一个已人工验收通过、并实际发送给 provider 的九格或首帧，就不能声称视频有身份锚点。

### 证据链

- 视频请求路径仍是 `generateVideo(prompt, startImage, endImage, model, aspectRatio, duration)`。
- `services/ai/videoService.ts` 只把 `startImage` 和可选 `endImage` 转成 provider image input，没有独立角色包 reference pack 参数。
- `resolveVideoIdentityAnchorStatus()` 只有在九格或首帧 `contractPolicy.reviewStatus === 'approved'` 时才返回 `sent-reviewed-frame`。
- 将九格整图或裁剪面板设为首帧的现有路径只创建 `completed` keyframe，不等于 `approved`。
- 已有真实记录：
  - 旧 video artifact 人工结论是 `fail: identity drift`，小兽变成棕色、有角、四足动物。
  - `artifacts-model-storyboard-env-v5` 生成了 storyboard，但人工结论是 `fail`。
  - `artifacts-deep-fix-v6` 因 scene / prop reference 传输失败记录为 `blocked`。
  - `artifacts-video-acceptance-blocked-v1` 因没有 `sent-reviewed-frame` 输入记录为 `blocked`。

## 产品原则

- 不新增用户可见的 `Motion Contract`、`Interaction Pack` 或动作资产准备层级。
- 不再要求用户先补齐 `walk` 等动作资产才能生成视频。
- 不再把“官方定妆包已启用”作为视频硬锁表达。
- 官方角色资产必须先落到已验收九格或首帧中，再由视频阶段消费这些真实视觉输入。
- 视频可以在 prompt-only 情况下作为实验结果生成，但不能作为官方保真验收通过。
- 真实验收必须看真实 artifacts。没有 artifact、没有 provider/model、没有 source asset ids、没有人工 verdict，就没有 pass。

## 默认方案

默认选择：增加 `Video Identity Anchor Gate`，但不新增用户流程层级。

这个 gate 不是新工作台，而是现有 `网格分镜` 和 `首帧/关键帧` 的验收状态升级：

1. 九格或首帧生成后默认 `pending-review`。
2. 用户人工确认“角色身份、动作、场景和道具符合标准”后，才能写入 `contractPolicy.reviewStatus = 'approved'`。
3. 只有 approved 的九格或首帧被视频 payload 作为 `startImage` 发送时，视频身份状态才是 `sent-reviewed-frame`。
4. 如果没有 approved 九格或首帧，视频仍可生成，但只能标记为 `prompt-only / experimental / pending-review`，不能进入官方验收 pass。

## 最小实现边界

后续实现只做以下最小闭环：

- 给九格分镜和首帧补人工验收入口。
- 将人工验收结果写入现有 `contractPolicy`，不新增独立大型状态系统。
- 视频阶段只读取现有 `contractPolicy` 判断 `sent-reviewed-frame`。
- 真实验收 runner 只接受已验收九格或首帧作为 `--start-frame`。
- 所有真实验收结果写入 `docs/plans/video-generation-official-pack-continuity/`。

本轮不做：

- 不改视频 provider 协议，除非后续确认 provider 明确支持多参考图。
- 不承诺 prompt-only 可以稳定保真。
- 不把 source-derived pack、mock、source scan 或 unit test 记录为真实 pass。
- 不把失败视频修图式回拉包装成官方通过。

## 实施计划

### Task A: 纠正计划状态

**文件：**

- Modify: `docs/plans/video-generation-official-pack-continuity/task_plan.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/progress.md`
- Modify: `openspec/changes/video-generation-official-pack-continuity/tasks.md`

步骤：

- [x] 明确 Phase 2-4 是 engineering correction complete。
- [x] 明确 Phase 5 是 `blocked / failed`。
- [x] 明确 `Final Verification` 只代表工程验证，不代表产品验收完成。
- [x] 新增本文作为核心问题和真实验收方案入口。

验证：

```bash
npm run check:utf8
```

预期：

- UTF-8 检查通过。
- 文档中不再出现“所有 video 升级任务已完成”这类结论。

### Task B: 九格分镜人工验收锚点

**文件：**

- Modify: `components/StageDirector/NineGridPreview.tsx`
- Modify: `components/StageDirector/index.tsx`
- Modify: `tests/stageDirectorCharacterConsistency.test.ts`

目标：

- 九格图片生成完成后仍是 `pending-review`。
- 在现有九格预览中提供“通过为视频身份锚点”的人工确认动作。
- 确认后写入 `nineGrid.contractPolicy.reviewStatus = 'approved'`。
- `sourceAssetIds` 至少记录 storyboard 自身、approved official pack、scene / prop references 的 review status。
- 如果 generation audit 有 `identityReference !== 'sent'`、reference transport blocked、或 storyboard artifact fail，不允许写入 approved。

验收命令：

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

必须新增或更新的断言：

- completed 九格不会自动 approved。
- 人工确认后的九格可以成为 `sent-reviewed-frame` 来源。
- 没有 imageUrl 或 generation audit 风险为 blocked 时不能批准。

### Task C: 首帧人工验收锚点

**文件：**

- Modify: `components/StageDirector/KeyframeEditor.tsx`
- Modify: `components/StageDirector/index.tsx`
- Modify: `tests/stageDirectorCharacterConsistency.test.ts`

目标：

- 生成、上传、复制、从九格裁剪得到的首帧默认不是 approved。
- 用户人工确认后，才写入 `startKeyframe.contractPolicy.reviewStatus = 'approved'`。
- 使用九格整图作为视频首帧时，如果九格本身已 approved，可以继承为 storyboard-grid anchor。
- 从九格裁剪单个面板作为首帧时，不自动继承 approved，必须单独人工验收，因为裁剪后已经不是完整九格 artifact。

验收命令：

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

必须新增或更新的断言：

- `createKeyframe(..., 'completed')` 不等于 approved。
- copy/upload/select panel 路径不会自动制造 approved。
- approved start frame 使视频 identity status 进入 `sent-reviewed-frame`。

### Task D: 视频生成状态与 contract policy 对齐

**文件：**

- Modify: `components/StageDirector/VideoGenerator.tsx`
- Modify: `components/StageDirector/index.tsx`
- Modify: `tests/stageDirectorCharacterConsistency.test.ts`
- Modify: `tests/generationAuditService.test.ts`

目标：

- 视频面板必须显示真实状态：
  - `sent-reviewed-frame`：provider 会收到已验收九格或首帧。
  - `prompt-only`：只有角色包 prompt 约束。
  - `missing`：没有任何可用身份锚点。
- 视频生成完成后默认 `pending-review`。
- 如果 identity status 是 `prompt-only`，视频 contract policy 保持 `experimental` 或明确 risk，不能显示为 pass。
- generation audit summary 必须记录 `frameRoute`、`identityReference`、`providerPayloadSummary.imageFields`。

验收命令：

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts
```

必须新增或更新的断言：

- prompt-only 官方角色包不会出现在 provider `imageFields`。
- start frame 被发送时 audit 记录 `video:start-frame`。
- end frame 被模型路由忽略时，不影响 start frame 作为身份锚点。

### Task E: Product-equivalent storyboard anchor acceptance

**文件：**

- Modify only if needed: `scripts/accept-character-casting-storyboard.mjs`
- Output: `docs/plans/storyboard-official-pack-semantic-correction/artifacts-video-anchor-v1/`
- Record: `docs/plans/video-generation-official-pack-continuity/progress.md`

目标：

- 刷新或重传过期 scene / prop references。
- 使用产品等价路径生成九格。
- 人工验收九格是否同时满足：
  - 小兽身份不漂移。
  - 面板有动作推进，不是定妆展示图。
  - 场景和道具锚点未丢失。
  - 无文字、水印、UI、logo。
- 只有人工 verdict 为 `pass` 的九格才能作为 video start frame。

建议命令：

```bash
node scripts/accept-character-casting-storyboard.mjs \
  --output-dir docs/plans/storyboard-official-pack-semantic-correction/artifacts-video-anchor-v1 \
  --panel-count 9 \
  --pack-verdict pass \
  --pack-review-note "source-derived official pack accepted only for video identity-anchor acceptance"
```

预期：

- 如果 reference 传输失败，记录 `blocked`，不调用 video runner。
- 如果 artifact 漂移，记录 `fail`，不调用 video runner。
- 只有九格人工 pass，才进入 Task F。

### Task F: Product-equivalent video acceptance

**文件：**

- Use: `scripts/accept-video-generation-continuity.mjs`
- Output: `docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-v2/`
- Record: `docs/plans/video-generation-official-pack-continuity/progress.md`

目标：

- 使用 Task E 的 approved 九格或 Task C 的 approved 首帧作为 `--start-frame`。
- 使用真实 provider/model 生成视频。
- 写入 video artifact path/hash、provider/model、source asset ids、identity anchor status、generation audit summary。
- 人工 verdict 只能是 `pass`、`fail` 或 `blocked`。

命令模板：

```bash
node scripts/accept-video-generation-continuity.mjs \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-v2 \
  --start-frame <approved-storyboard-or-start-frame-path> \
  --identity-anchor-status sent-reviewed-frame
```

pass 标准：

- 视频中的小兽保持薄荷绿色圆滚毛绒体型。
- 保留绿色大眼、奶油白脸盘、粉色脸颊/脚掌、绿色三角脸纹、白色额花、金色耳环。
- 不变成棕色、有角、四足动物、普通猫、狗、熊、直立吉祥物或人形角色。
- 动作可以简化，但不能为了动作重设计角色。
- 视频 artifact、manifest、report 都落盘，且人工 verdict 为 `pass`。

fail 标准：

- 角色身份漂移。
- 首帧或九格中已经漂移，但仍被拿来生成视频。
- 视频把九格渲染成 split-screen grid、collage、window layout 或 picture-in-picture，而不是连续视频。
- 场景/道具被替换到无法解释。
- 出现文字、水印、UI、logo。

blocked 标准：

- 没有 approved 九格或 approved 首帧。
- provider/model/API key/quota 不可用。
- reference 传输失败。
- runner 无法写出 artifact path/hash。

## 真实验收记录要求

每次真实验收必须在 `progress.md` 或独立 report 中记录：

- provider
- model
- command
- input start frame path
- input start frame sha256
- identity anchor status
- source asset ids
- output artifact path
- output artifact sha256
- generation audit summary
- manual verdict
- fail / blocked reason
- next action

禁止记录为 pass 的情况：

- 只有测试通过。
- 只有 build 通过。
- 只有 source scan。
- 只有截图口头判断，没有 artifact path/hash。
- 使用 mock provider。
- 使用 prompt-only 身份约束。

## 完成定义

本方案完成必须同时满足：

1. 九格或首帧可以被人工批准为 video identity anchor。
2. 视频阶段能明确显示并记录 `sent-reviewed-frame`。
3. product-equivalent video runner 使用 approved visual anchor 生成真实 artifact。
4. 人工检查真实视频后记录 `pass`。
5. `openspec/changes/video-generation-official-pack-continuity/tasks.md` 不再把工程验证完成误写成产品完成。

如果第 4 点失败，状态必须保持 `fail`。如果缺输入或外部依赖，状态必须保持 `blocked`。
