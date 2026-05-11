# 视频生成官方定妆连续性进度

## 2026-04-28

### 会话恢复

- 根据用户要求，从被中断的任务继续：把“视频生成不新增层级、按现有导演工作台定义解决角色不漂移”整理为独立新任务。
- 已读取：
  - `docs/governance/workflow.md`
  - `docs/governance/coding-workflow.md`
  - `openspec/changes/stage-contract-product-solution/proposal.md`
  - `openspec/changes/stage-contract-product-solution/design.md`
  - `openspec/changes/stage-contract-product-solution/tasks.md`
  - `openspec/changes/stage-contract-product-solution/specs/stage-contract/spec.md`
  - `docs/plans/character-casting-offset-acceptance/task_plan.md`
  - `docs/plans/character-casting-offset-acceptance/progress.md`
  - `docs/plans/character-casting-offset-acceptance/findings.md`

### 已完成

- 确认本轮只做计划整理，不进入产品代码实现。
- 检查当前代码中的 video action asset blocker：
  - `components/StageDirector/index.tsx`
  - `components/StageDirector/VideoGenerator.tsx`
  - `components/StageDirector/ShotWorkbench.tsx`
  - `tests/stageDirectorCharacterConsistency.test.ts`
- 新增独立计划目录：
  - `docs/plans/video-generation-official-pack-continuity/task_plan.md`
  - `docs/plans/video-generation-official-pack-continuity/findings.md`
  - `docs/plans/video-generation-official-pack-continuity/progress.md`
- 根据用户纠正，补充新的 OpenSpec change，而不是只用 `docs/plans`：
  - `openspec/changes/video-generation-official-pack-continuity/proposal.md`
  - `openspec/changes/video-generation-official-pack-continuity/design.md`
  - `openspec/changes/video-generation-official-pack-continuity/tasks.md`
  - `openspec/changes/video-generation-official-pack-continuity/specs/stage-contract/spec.md`
- 根据用户追问，补迁移旧主任务中遗漏的官方定妆生成 UX 问题；该问题不属于 video continuity scope，已拆成独立 change：
  - `openspec/changes/official-pack-generation-ux-guardrails/`
  - `docs/plans/official-pack-generation-ux-guardrails/`

### 初始计划结论

- 新任务要纠偏的最小产品断点是：缺动作资产不应阻塞视频生成；视频阶段也不应把角色包 prompt-only 约束包装成“官方定妆包已启用”的硬锁。
- 旧 `stage-contract-product-solution` 中的人工 verdict 债务继续保留，但必须按新口径重新推进 video artifact 验收。
- OpenSpec 口径已作为新迭代独立落盘。该结论已被后续 Phase B/C 实施更新取代：动作资产 blocker 已解除，剩余重点转为视频身份锚点三态和真实 artifact 验收。

### 验证

- `npm run check:utf8`：通过，UTF-8 guardrail checked 512 files。
- 本轮未运行 `npm run build`，因为尚未修改产品代码；如后续进入实现阶段必须运行。

### 实施阶段 Phase B/C

- 根据用户要求进入实施阶段，已按 Implementation Gate 执行最小代码边界。
- 已修改：
  - `components/StageDirector/ShotWorkbench.tsx`
  - `components/StageDirector/VideoGenerator.tsx`
  - `components/StageDirector/index.tsx`
  - `services/stageContractService.ts`
  - `types.ts`
  - `tests/stageDirectorCharacterConsistency.test.ts`
  - `tests/stageContractService.test.ts`
- 行为变化：
  - `ShotWorkbench` 不再把缺动作资产加入 `workflowBlockingReasons`。
  - `VideoGenerator` 主生成按钮不再因为缺动作资产禁用。
  - `StageDirector.handleGenerateVideo()` 不再因缺 official action asset 提前 `return showAlert(...)`。
  - 2026-04-28 后续口径更新：缺动作资产也不再作为用户可见“非阻塞风险”、toast 或 video `riskNotes` 输出，避免形成额外动作资产准备层级。
  - 后续口径更新：视频阶段不再强调“官方定妆包最高优先级”，应改为“已验收九格/首帧是最高优先级身份锚点”。
  - 预览/编辑视频提示词路径同步应用 official casting guardrail。

### 实施验证

- `node --test tests/stageDirectorCharacterConsistency.test.ts`：通过，23 tests。
- `node --test tests/stageContractService.test.ts`：通过，7 tests。
- `node --test tests/stageContractAcceptanceManifestService.test.ts`：通过，8 tests。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 519 files。
- `npm run build`：通过；Vite 输出现有 chunk size warning，未阻塞构建。

### 剩余

- 真实 video artifact 验收仍未执行，Phase 5 保持 pending。
- 仍需在真实验收前确认 start frame / storyboard grid 是否确实包含已通过验收的官方角色，不把纯文字 prompt 当作产品验收通过。

### 视频 artifact 失败纠偏

- 用户提供了此前 video 测试截图，人工视觉结论为 `fail: identity drift`。
- 失败现象：
  - 原始官方小兽是薄荷绿色圆滚毛绒体型、绿色大眼、粉色脸颊/脚掌、头花和金色耳环。
  - 生成视频中角色变成棕色四足动物，带长角/山羊或猫科化外形，主体身份完全变样。
  - 这不是轻微漂移，而是官方角色身份失败。
- 对前一轮工程结论的修正：
  - `node:test`、`npm run check:utf8` 和 `npm run build` 只能说明 gate / policy 代码路径通过。
  - 它们不能证明“官方定妆视频连续性”成功。
  - 本轮“解除动作资产 blocker + prompt guardrail”没有带来可接受视频结果，产品优化结果应记录为 0。
- 源码核对：
  - `components/StageDirector/index.tsx` 的视频调用仍是 `generateVideo(videoPrompt, routedFrames.startImage, routedFrames.endImage, selectedModel, aspectRatio, duration)`。
  - `services/ai/videoService.ts` 当前只接收起始帧和可选尾帧，没有独立角色资产 reference pack 输入。
  - `buildVideoOfficialCastingPrompt()` 的角色约束属于 prompt guidance，不能当作稳定身份锁。
- 纠偏结论：
  - 保持产品语义不变只是底线，不是成功标准。
  - 视频 acceptance 必须以真实 artifact 身份保真为准。
  - 当前 video path 在官方定妆角色上应视为失败路径，不能显示为通过或接近完成。
  - 下一步不能继续堆 prompt；必须重新定义视频身份锚点策略：角色资产先落到已验收九格/首帧，视频只消费这些真实视觉输入。

### 文档验收

- 已重新对照当前文档与 `35351fc` 已提交实现。
- 已完成并可视为当前事实：
  - `VideoGenerator` 主生成按钮不再因缺动作资产禁用。
  - `ShotWorkbench` 不再显示缺动作资产风险、补齐提示或额外动作资产层级。
  - `StageDirector.handleGenerateVideo()` 不再因缺 official action asset 提前返回。
  - `contractPolicy` 不再把 missing action asset 写成 video `risk` / `note` / `fallback detail`。
- 文档已纠正：
  - “当前只做计划、后续从 Phase B 开始”的旧描述已标为初始计划结论，不再代表当前状态。
  - `non-blocking risk` 旧表述已被替换为“不阻塞、不展示、不记录为 video risk / fallback detail”。
  - 已明确动作资产缺失路径不再作为用户可见下一步；动作质量只在真实 artifact 人工验收中判断。
- 仍未完成：
  - 真实 video artifact 尚未按新口径重跑验收，Phase 5 仍为 pending。

### Phase C 身份锚点实现

- 根据用户确认进入实现阶段，已执行剩余 Phase C 最小边界。
- 已修改：
  - `components/StageDirector/VideoGenerator.tsx`
  - `components/StageDirector/index.tsx`
  - `tests/stageDirectorCharacterConsistency.test.ts`
- 行为变化：
  - 视频面板不再显示“官方定妆包已启用（需审计）”。
  - 视频面板改为身份锚点三态：已发送已验收九格/首帧、仅 prompt 约束、缺失。
  - video prompt 不再写“官方定妆包作为最高优先级身份参考”；只有已验收九格或首帧实际作为视频输入时，才写为最高优先级视觉身份参考。
  - prompt-only 情况记录为 `Video identity anchor is prompt-only and requires manual review.`，不再包装成 provider sent reference。
- 验证：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts`：通过，28 tests。
- 剩余：
  - 真实 video artifact 尚未按新口径重跑验收，Phase 5 仍为 pending。

### Phase D Runner And Blocked Acceptance

- 已新增 product-equivalent video acceptance runner：
  - `scripts/accept-video-generation-continuity.mjs`
- runner 复用产品路径：
  - `components/StageDirector/utils.ts` 的 `buildVideoPrompt()` 和 `buildVideoIdentityAnchorPrompt()`
  - `services/ai/videoService.ts` 的 `generateVideo()`
  - `services/generationAuditService.ts` 的 `prepareVideoGenerationRequest()`
  - `services/stageContractAcceptanceManifestService.ts` 的 manifest/report writer
- runner 规则：
  - 没有 `sent-reviewed-frame` 身份锚点时，不调用 provider，不生成假视频。
  - 只有传入已人工验收通过的九格或首帧，并使用 `--identity-anchor-status sent-reviewed-frame`，才进入真实视频生成。
  - 生成成功后只写 `pending-review`，不能自动写 `pass`。
- 已运行：
  - `node scripts/accept-video-generation-continuity.mjs --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-blocked-v1`
- 当前验收结论：
  - `manualVerdict = blocked`
  - blocked reason：`Video acceptance requires a reviewed storyboard grid or start frame before generation.`
  - Manifest：`docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-blocked-v1/manifest.json`
  - Report：`docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-blocked-v1/report.md`
- 解释：
  - 本地已有可找到的 model-rendered storyboard manifest 仍是 `fail`，不能作为 video sent identity anchor。
  - 用户截图中的九格看起来可用，但当前仓库没有对应的已验收 artifact path/hash；因此不能用截图口头结论替代 runner 输入。
  - 下一步需要把已验收九格或首帧落盘为 artifact，再用 runner 的 `--start-frame <path> --identity-anchor-status sent-reviewed-frame` 重跑真实视频。

### Legacy Video Policy Display Cleanup

- 用户反馈视频面板仍显示 `Missing approved action assets for video: 小兽: walk`，且顶部 `READY` 与 `EXPERIMENTAL / 需人工验收` 并存，导致无法判断下一步。
- 根因：
  - 当前新生成路径已不再写 missing action asset risk。
  - 但旧视频产物的 `interval.contractPolicy` 仍保存旧 `blockedReason` 和 `riskNotes`，`VideoGenerator` 之前直接原样渲染这些字段。
- 已修复：
  - `VideoGenerator` 对旧 `Missing approved action assets for video` risk note 做显示层过滤。
  - `VideoGenerator` 对旧 `Official casting video path is prompt-only/repair guidance...` blocked reason 映射为当前中文身份锚点说明。
  - `VideoGenerator` 对重复的 prompt-only audit notes 去重/隐藏，由“身份锚点：仅 prompt 约束”卡片承接。
  - 顶部状态不再在需人工验收或 experimental policy 下显示 `READY`，改为 `需人工验收` 或 `EXPERIMENTAL`。
- 验证：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts`：通过，29 tests。

### Video Preflight Reminder Cleanup

- 用户反馈视频生成弹出 `视频预检提醒：Prompt has repeated punctuation symbols.`，且该 prompt 是产品自动生成，不是手动编辑。
- 根因：
  - `services/promptLintService.ts` 正确把 repeated punctuation 标为 `info`，服务层 `canProceed` 不会因此失败。
  - `components/StageDirector/index.tsx` 之前把所有非 `error` issue 都弹成生成提醒，导致 `info` 被包装成用户需要处理的问题。
  - `VideoGenerator` 还把 prompt-only / experimental 复核状态计入 `生成前审计` 提醒，造成“看起来被阻止”的状态混乱。
- 已修复：
  - 关键帧和视频生成入口的阻断弹窗只展示 `error`。
  - 非阻断 toast 只展示 `warning`，`info` 级自动 prompt lint 仅保留在 audit 数据中。
  - `VideoGenerator.auditWarningCount` 不再因为 `canRepairWithCasting` 增加提醒数；只保留真实输入能力提醒，例如 end frame 被模型忽略。
- 验证：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts`：通过，30 tests。

### Video Regenerate Click Feedback

- 用户反馈已有视频下点击 `重新生成视频` 没有反应。
- 根因：
  - Chrome accessibility 中按钮本身不是 disabled，可点击。
  - 但 `VideoGenerator` 点击后直接调用父级 async `handleGenerateVideo()`，本地没有 pending 状态。
  - 父级会先执行 prompt 组装、可能的 prompt 压缩和 preflight，然后才把 `interval.status` 写成 `generating`；这段异步准备期间 UI 没有任何反馈，表现为点击无反应。
- 已修复：
  - `VideoGenerator` 为主生成和实验性重修增加本地提交态。
  - 点击后立即显示 `准备生成中...` / `准备重修中...`，并禁用重复点击。
  - 父级进入真实 `generating` 后继续显示原生成进度文案。
- 验证：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts`：通过，30 tests。

### Video Regenerate Button Visual State

- 用户继续反馈 `重新生成视频` 看起来无法点击。
- 本地 Chrome accessibility 检查显示按钮不是 disabled，但已有视频时按钮使用灰色 secondary 样式，视觉上像禁用。
- 已修复：
  - `重新生成视频` 与 `开始生成视频` 统一使用主按钮样式。
  - 只有真实不可用或提交中才降低透明度并显示不可点击光标。
  - 增加 `type="button"`、`aria-busy` 和 title，明确这是会替换当前视频的重新生成动作。

### Video Regenerate Runtime Fix

- 用户继续反馈点击后没有反应，前两轮只处理了表层反馈，没有跑穿父级真实生成链路。
- 根因：
  - `handleGenerateVideo()` 在 `prepareVideoGenerationRequest()` 的 audit payload 中引用 `videoAssetBundle.selectedReferences`。
  - 但 `videoAssetBundle` 没有在 `handleGenerateVideo()` 内定义，只存在于其他 helper / policy builder 的局部作用域。
  - 该 `ReferenceError` 发生在现有 `try { generateVideo(...) }` 之前，所以不会显示错误弹窗，也不会把视频状态写成 `generating`，最终表现为点击没有反应。
- 已修复：
  - 在 `handleGenerateVideo()` 内、构造 `preparedVideoRequest` 前显式创建 `const videoAssetBundle = buildShotAssetBundle(shot, project.scriptData, 5);`。
  - 增加 source test 锁定该变量必须在视频生成请求准备前定义。

### Core Problem Reset And Real Acceptance Plan

- 用户指出：`video-generation-official-pack-continuity` plan 里的 task 状态让人误以为 video 升级已经完成，但现在又说关键方案没实现，这是状态口径错误。
- 已纠正：
  - `Task 5: Final Verification` 改为 `Engineering Verification Only`，明确只代表 targeted tests / UTF-8 / build 通过，不代表产品验收完成。
  - 新增 `Task 6: Core Identity Anchor Gate And Real Acceptance`，把真正未完成的身份锚点闭环单独列出。
  - `docs/plans/video-generation-official-pack-continuity/task_plan.md` 新增阶段 6，状态为 `planned / not started`。
  - 新增核心方案文档：`docs/plans/video-generation-official-pack-continuity/core-problem-and-real-acceptance-plan.md`。
- 核心问题重新表述：
  - 视频 provider payload 当前只消费 `prompt`、`startImage` 和可选 `endImage`。
  - 官方定妆包没有作为独立角色 reference pack 传给 video provider。
  - 只有人工验收通过并写入 `contractPolicy.reviewStatus = 'approved'` 的九格或首帧，才允许作为 `sent-reviewed-frame` 身份锚点。
  - 当前本地没有可作为 video sent identity anchor 的已验收九格/首帧；已有 video acceptance 是 `blocked`，已有失败截图是 `fail: identity drift`。
- 默认方案：
  - 不新增用户可见流程层级。
  - 在现有九格分镜和首帧/关键帧中补人工验收入口。
  - approved 九格或首帧进入 video payload 后，才显示和记录 `sent-reviewed-frame`。
  - product-equivalent video runner 必须使用 approved visual anchor 生成真实 artifact，并由人工记录 `pass` / `fail` / `blocked`。

### Task 6 Implementation And Real Acceptance

- 用户要求“试试方案，修复完，做真实验收”，本轮进入最小产品实现和真实 provider 验收。
- 已修改：
  - `types.ts`
  - `services/stageContractService.ts`
  - `services/generationAuditService.ts`
  - `components/StageDirector/index.tsx`
  - `components/StageDirector/KeyframeEditor.tsx`
  - `components/StageDirector/NineGridPreview.tsx`
  - `components/StageDirector/ShotWorkbench.tsx`
  - `scripts/accept-video-generation-continuity.mjs`
  - `tests/generationAuditService.test.ts`
  - `tests/stageContractService.test.ts`
  - `tests/stageDirectorCharacterConsistency.test.ts`
  - `tests/stageContractAcceptanceManifestService.test.ts`
- 行为变化：
  - 九格分镜和首帧/关键帧新增人工通过入口：只有人工通过后才写入 `contractPolicy.reviewStatus = 'approved'`。
  - 视频生成读取 approved 九格或首帧后，才进入 `sent-reviewed-frame` 口径。
  - `generationAuditService` 现在可以把 approved storyboard/keyframe start frame 作为 provider sent visual anchor 记录；`identityReference` 不再被官方定妆 prompt-only 候选引用覆盖。
  - acceptance runner 的 Node 环境补了 `Image` / `document.createElement('canvas')` resize shim，真实 runner 继续走产品 `generateVideo()`，不绕过 provider。
- 工程验证：
  - `node --test tests/generationAuditService.test.ts tests/stageContractService.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/stageContractAcceptanceManifestService.test.ts`：通过，56 tests。
  - `npm run check:utf8`：通过，UTF-8 guardrail checked 607 files。
  - `npm run build`：通过；Vite 仍有现有 chunk size warning，未阻塞构建。
- 真实验收输入：
  - approved start frame：`docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/01-shot-1-start-keyframe.png`
  - provider/model：`antsk/xima-doubao-seedance-2-0-260128`
  - runner：`node scripts/accept-video-generation-continuity.mjs --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-v3 --start-frame docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/01-shot-1-start-keyframe.png --identity-anchor-status sent-reviewed-frame`
- 真实验收输出：
  - video artifact：`docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-v3/01-shot-1-video.mp4`
  - report：`docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-v3/report.md`
  - manifest：`docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-v3/manifest.json`
  - extracted review frames：`docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-v3/review-frames/thumbs/`
  - audit：`identityReference = sent`，`frameRoute = start only`，`status = ready`
  - manual verdict：`fail`
- 人工失败原因：
  - 真实视频把 Xiaoshou 生成成白色、有角、长耳生物。
  - 缺失 approved anchor 中的薄荷绿色圆滚毛绒体型、绿色大眼、雏菊、金色耳环、粉色爪垫/脸颊和三角脸纹。
  - 因此 Task 6 工程闭环已实现，但产品验收未通过，不能标记 video continuity 完成。

### Video API Reference Payload Research Design

- 根据用户要求，先通过脚本产物做 `video` API 调研设计，不继续盲试 provider。
- 已定位对应任务进度：
  - `docs/plans/video-generation-official-pack-continuity/task_plan.md`
  - `docs/plans/video-generation-official-pack-continuity/progress.md`
  - `docs/plans/video-generation-official-pack-continuity/findings.md`
  - `docs/plans/video-generation-official-pack-continuity/core-problem-and-real-acceptance-plan.md`
- 已梳理已有 research artifacts：
  - `artifacts-video-api-research/singular-only-v1`
  - `artifacts-video-api-research/array-only-v1`
  - `artifacts-video-api-research/mixed-character-lock-v1`
  - `artifacts-video-api-research/mixed-character-lock-v2`
  - `artifacts-video-api-research/singular-static-v1`
- 当前脚本调研结论：
  - `array-only-v1` 说明 endpoint 至少接受 `input_reference[]` 多图数组，并且视觉抽帧比 start-only 更接近官方小兽。
  - `mixed-character-lock-v2` 请求成功不代表 `character_reference[]` / `subject_reference[]` / `identity_lock` 被 provider 使用，不能作为产品协议依据。
  - 下一步应先做已有视频抽帧人工 review，再按单变量矩阵验证 `input_reference[]`，不应同时混改 prompt、动作复杂度、model 和未知字段。
- 已新增调研设计文档：
  - `docs/plans/video-generation-official-pack-continuity/video-api-reference-research-plan.md`

### Video API Reference Payload Research Result

- 已按 `video-api-reference-research-plan.md` 推进到研究验收结果。
- 2026-04-29 用户复核纠偏：
  - 之前把 `array-only-low-motion-v1` 写成 `pass-for-research` 仍然过宽。
  - 用户确认该 MP4 依然有问题，不能叫解决角色偏移。
  - 新验收标准是达到九宫格分镜图的角色稳定度：视频抽帧应保持同一个薄荷绿色圆滚小兽、同样脸部和配件，不只是“更可能不漂”。
  - 因此本研究结果从 `research-pass` 降级为 `research-insufficient / fail-for-product`。
- R0 归档已完成：
  - `docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research/research-review.md`
  - `singular-only-v1` verdict: `partial`
  - `array-only-v1` verdict: `partial / insufficient-for-target`
  - `mixed-character-lock-v1` verdict: `blocked`
  - `mixed-character-lock-v2` verdict: `fail-for-migration`
  - `singular-static-v1` verdict: `not-reviewed`
- R2 确认实验已完成：
  - run id: `array-only-low-motion-v1`
  - task id: `task_JhRH95THkhZZCWJpZweAFlaov1KL5Ajk`
  - payload: repeated `input_reference[]`，顺序为 approved start frame、official source、turnaround sheet
  - prompt: low-motion official identity preservation
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research/array-only-low-motion-v1/01-research-video.mp4`
  - artifact sha256: `4e7068a568c93ade4448175bcc285c2486ec81b1b88530bddb63aabad1a8c393`
  - review frames: `docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research/array-only-low-motion-v1/review-frames/thumbs/`
  - verdict: `fail-for-product / insufficient-for-target`
- 候选 API 参数已落盘，但不得作为产品修复迁移：
  - `docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research/recommended-video-api-params.json`
  - `docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research/product-migration-params.md`
- 仅保留为下一轮实验线索：
  - `model = doubao-seedance-2-0-260128`
  - `seconds = 5`
  - `size = 1280x720`
  - `input_reference[] = approved storyboard/start frame`
  - `input_reference[] = approved official pack source`
  - `input_reference[] = approved official pack turnaround sheet`
  - prompt 使用低动作复杂度；身份保真优先，动作冲突时降低动作。
- 不建议迁移：
  - `character_reference[]`
  - `subject_reference[]`
  - `reference_pack_type`
  - `preserve_subject`
  - `identity_lock`
- 迁移边界：
  - 当前不是 research pass，也不是产品代码完成。
  - 当前不得进入产品迁移，因为真实 MP4 未达到分镜图效果。
  - 下一步必须重新寻找视频方案，直到真实视频抽帧达到九宫格分镜图的角色稳定度。
- 验证：
  - `node -e "JSON.parse(...recommended-video-api-params.json); JSON.parse(...review-frame-manifest.json)"`：通过。
  - `npm run check:utf8`：通过，UTF-8 guardrail checked 640 files。
  - `git diff --check`：通过。

### Quality-first Video Continuity Research Redesign

- 用户确认：
  - 当前目标不是“更可能不漂”，而是生成的视频必须达到九宫格分镜图里的角色稳定效果。
  - 在主流程不变的情况下，可以增加参数、优化 prompt、尝试不同模型/provider 或大胆迭代生成策略。
  - 先把方案落到文档，再推进脚本和真实调研。
- 已新增质量优先调研方案：
  - `docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design.md`
- 新方案明确：
  - 九宫格分镜图级别的角色稳定度是唯一 `pass` 标准。
  - `array-only-low-motion-v1` 和 repeated `input_reference[]` 只保留为下一轮实验线索，不得作为产品修复迁移。
  - 调研脚本应升级为 target pack + matrix runner + frame extraction + manual verdict gate。
  - 允许 research-only 尝试参数、prompt、参考图组合、模型/provider、短视频分段、极静态镜头等策略。
  - 没有真实视频 artifact 人工 `pass` 前，不进入产品实现 gate。
- 当前状态：
  - 文档方案已落地。
  - `video-quality-research-matrix.json` 已创建。
  - research-only matrix runner 已实现：`scripts/research-video-continuity-matrix.mjs`。
  - 抽帧 helper 已实现：`scripts/extract-video-review-frames.mjs`。
  - 人工 verdict helper 已实现：`scripts/write-video-research-verdict.mjs`。
  - 尚未调用真实 provider 运行新矩阵。
- 初版矩阵包含：
  - `storyboard-whole-start-only-v1`
  - `startframe-plus-pack-array-v1`
  - `storyboard-plus-pack-array-v1`
  - `storyboard-plus-pack-veo-v1`
  - `startframe-plus-pack-seedance15-v1`
- 脚本边界：
  - dry-run 只解析矩阵和校验输入，不调用 provider。
  - matrix runner 真实运行时逐个 run 调用现有 `research-video-reference-payload.mjs`。
  - 抽帧脚本依赖 `ffmpeg` / `ffprobe`；缺失时写 blocked manifest，不伪造 review frames。
  - verdict 脚本要求非 blocked verdict 必须已有 review frames。
- 文档验证：
  - `node -e "JSON.parse(...video-quality-research-matrix.json)"`：通过。
  - `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix.json --dry-run`：通过，5 runs，缺失文件 0。
  - `node scripts/extract-video-review-frames.mjs --help`：通过。
  - `node scripts/write-video-research-verdict.mjs --help`：通过。
  - `node --check scripts/research-video-continuity-matrix.mjs && node --check scripts/extract-video-review-frames.mjs && node --check scripts/write-video-research-verdict.mjs`：通过。
  - `npm run check:utf8`：通过，UTF-8 guardrail checked 645 files。
  - `git diff --check`：通过。

### Quality-first Real Provider Runs V1

- 已按真实 provider 跑完 v1 矩阵：
  - matrix: `docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix.json`
  - output: `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1/`
  - results: `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1/matrix-run-results.json`
- 真实 provider 结果：
  - `storyboard-whole-start-only-v1`：completed，已生成 MP4、review frames、contact sheet、manual verdict，verdict: `fail`
  - `startframe-plus-pack-array-v1`：completed，已生成 MP4、review frames、contact sheet、manual verdict，verdict: `fail`
  - `storyboard-plus-pack-array-v1`：completed，已生成 MP4、review frames、contact sheet、manual verdict，verdict: `fail`
  - `storyboard-plus-pack-veo-v1`：create failed，provider gateway 返回 `model_not_found` / `No available channel for model veo_3_1-fast under group default`，verdict: `blocked`
  - `startframe-plus-pack-seedance15-v1`：create failed，provider gateway 返回 `model_not_found` / `No available channel for model doubao-seedance-1-5-pro under group default`，verdict: `blocked`
- 关键纠偏：
  - v1 矩阵实际使用的是旧蓝底 `artifacts-keyframe-acceptance-env-v3` storyboard/start frame，不是用户截图中的最终森林溪流木桥九宫格。
  - 因此 v1 不能作为最终目标验收；它只能证明真实 provider 调用、产物归档、抽帧和人工 verdict 流程已经跑通。
  - 当前仍然没有任何可进入产品迁移 gate 的 video `pass`。
- 已新增 research tooling：
  - `scripts/build-video-target-pack.mjs`：从最终九宫格构建 `target-pack-v1` 和 panel crops。
  - `scripts/create-video-review-contact-sheet.mjs`：从 review frames 生成 contact sheet。
- 已新增最终目标 v2 矩阵：
  - `docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-final-target-v2.json`
  - v2 强制引用 `artifacts-video-quality-research/target-pack-v1/target-storyboard.png` 和 `target-panel-*.png`，避免继续误用旧素材。
- 已按真实 gateway 查询 `/v1/models`：
  - 返回 26 个模型。
  - video-like 可用名称包括 `doubao-seedance-2-0-260128`、`doubao-seedance-2-0-fast`、`doubao-seedance-1-5-pro-251215`、`llm/doubao-seedance-2-0-260128` 等。
  - v1 中失败的 `doubao-seedance-1-5-pro` 是不可用 alias；v2 已改用 provider 返回的 `doubao-seedance-1-5-pro-251215`。
  - 当前 gateway list 未看到 `veo_3_1-fast` 或 `sora-2`，不再把它们放入默认 v2 矩阵。
- 已新增 v1 研究汇总：
  - `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1/research-summary.md`
- 下一步：
  - 必须先拿到或导出用户确认的最终森林溪流木桥九宫格图片，运行 `scripts/build-video-target-pack.mjs`。
  - 然后再跑 `video-quality-research-matrix-final-target-v2.json` 到 `runs-v2`。
  - 在 `runs-v2` 真实视频人工 `pass` 前，不进入产品代码迁移。

## 2026-05-03

### Video Continuity V3 Tripath Execution Tasks

- 用户提供了两份 v3 升级文档：
  - `/Users/zzh/Downloads/video-continuity-quality-first-research-design-v3.md`
  - `/Users/zzh/Downloads/video-continuity-keyframe-pivot-plan-v3.md`
- 已读取项目 workflow / coding workflow，并使用 `writing-plans` skill 辅助整理执行任务；项目 workflow 优先，计划落点仍为 `docs/plans/video-generation-official-pack-continuity/`。
- 已新增执行任务文档：
  - `docs/plans/video-generation-official-pack-continuity/video-continuity-v3-execution-tasks.md`
- v3 决策变化：
  - W 路径：Seedance 2.0 九宫格分镜驱动，验证多镜头叙事连贯。
  - Y 路径：Seedream + Seedance 首尾帧，验证单镜头身份硬保真。
  - X 路径：全能参考三档对照，用于定位 v1 失败机制 H1/H2/H3/H4。
  - 旧 `artifacts-video-quality-research/runs-v3` 不再作为下一步验收对象，归档为入口 C 失败证据。
- 已标记旧人工阅读版文档下一步过期：
  - `video-continuity-readable-decision-design.md`
  - `video-continuity-quality-first-research-design.md`
- 当前只完成执行任务整理，没有改产品代码、没有调用真实 provider。
- Product Gate 仍为 closed：三条路径尚未在该角色上完成真实验证。

验证：

- `npm run check:utf8`：通过，UTF-8 guardrail checked 778 files。
- `git diff --check`：通过。

### Video Continuity V3 Phase Alpha Doc Completion

- 已将两份 v3 source docs 纳入项目目录：
  - `docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design-v3.md`
  - `docs/plans/video-generation-official-pack-continuity/video-continuity-keyframe-pivot-plan-v3.md`
- 已创建 Phase alpha-doc 四份矩阵 JSON：
  - `docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json`
  - `docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json`
  - `docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json`
  - `docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json`
- 四份矩阵只定义 research-only 输入、模型候选、阻断规则、输出路径和人工验收要求；当前没有改产品代码、没有改脚本、没有调用真实 provider。
- 当前 provider 前置状态：
  - Xima `/v1/models` 已能列出 `Apiflow/doubao-seedance-2-0-260128`、`doubao-seedance-1-5-pro-251215`、`doubao-seedream-4-5-251128`、`doubao-seedream-5-0-260128`。
  - v3 plan 中“直接 Seedance 官方 API key / 额度 / endpoint”仍必须在 Phase alpha-run 前重新确认。
- Product Gate 仍为 closed：Phase alpha-doc 完成不代表 W/Y/X 任一路径已通过真实视频验收。

验证：

- `node -e "for (const f of [...]) JSON.parse(require('fs').readFileSync(f,'utf8')); console.log('ok')"`：通过。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 784 files。
- `git diff --check`：通过。

### Video Continuity V3 Phase Alpha Impl Dry-run Slice

- 已重新通过 Implementation Gate，用户明确允许按最小边界改代码和脚本。
- 本轮只实现 research-only dry-run 和 targeted tests，没有改产品 UI、产品视频链路或真实 provider 调用。
- 已扩展 `scripts/research-video-continuity-matrix.mjs`：
  - 支持 v3 `imageInputs`、`entry`、`role`、`requiresVerdict` 和 `useAtSyntax`。
  - dry-run 输出 `rolesSent`、`providerEcho.rolesAccepted = not-verified-dry-run`、`validationChecks`、`blockedReasons`。
  - W/Y 会在缺 Layer B 产物或 verdict 时 blocked；X naive/tagged/single 可在现有 target pack 下 dry-run ready。
- 已扩展 `scripts/write-video-research-verdict.mjs`：
  - 支持 `--layer A|B-W|B-Y|C`。
  - Layer A/B-W/B-Y 分别写入 `layer-A-verdict.json`、`layer-B-W-verdict.json`、`layer-B-Y-verdict.json`。
  - Layer C 保持写入 `manual-verdict.json`，且非 blocked 仍要求 review frames 和 contact sheet。
- 已新增 targeted tests：
  - `tests/researchVideoContinuityMatrixTripath.test.mjs`
  - `tests/writeVideoResearchVerdictLayer.test.mjs`
- 当前 Phase alpha-impl 仍未实现 Layer A/B 生成脚本、W boundary frame extraction 或真实 Phase alpha-run。
- Product Gate 仍为 closed：本轮只证明脚本能安全 dry-run 和 blocked，不证明任何视频路径通过。

验证：

- `node --test tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，5 tests。
- `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/runs --dry-run`：通过，6 runs，provider calls disabled。
- `node scripts/write-video-research-verdict.mjs --help`：通过，输出包含 `--layer A|B-W|B-Y|C`。
- `node --check scripts/research-video-continuity-matrix.mjs && node --check scripts/write-video-research-verdict.mjs`：通过。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 786 files。
- `git diff --check`：通过。

### Video Continuity V3 Alpha Impl Full Script Coverage

- 用户明确要求后续不再询问，按 `Video Continuity V3 Tripath Research Implementation Plan` 持续推进，并在过程中更新文档。
- 已补齐 Phase alpha-impl 剩余 research-only 脚本：
  - `scripts/research-image-utils.mjs`
  - `scripts/research-build-character-asset-pack.mjs`
  - `scripts/research-build-storyboard-grid.mjs`
  - `scripts/research-build-keyframe-pair.mjs`
  - `scripts/create-keyframe-pair-contact-sheet.mjs`
  - `scripts/extract-multi-shot-boundary-frames.mjs`
- 已新增 targeted tests：
  - `tests/researchBuildAlphaArtifacts.test.mjs`
- 当前 dry-run 事实：
  - Layer A 六个 character asset requests 均为 `ready`，source/reference files 存在。
  - Layer B-W/B-Y 均因缺 `layer-A-verdict.json` 和 Layer A 资产而 blocked；这是预期 gate，不调用 provider。
  - W boundary frame extractor 可规划 9-shot 边界与标准 review times；真实 W 视频尚不存在。
- 说明：
  - 脚本支持 `--allow-provider-calls` 作为 Phase alpha-run 的显式执行开关。
  - 真实 image/video 产物只能进入 `generated_pending_human_review` 或 `blocked/failed`；不会自动写 `pass`。

验证：

- `node --test tests/researchBuildAlphaArtifacts.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，9 tests。
- `node scripts/research-build-character-asset-pack.mjs --matrix docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/character-asset-pack-v1 --dry-run`：通过，6 runs ready。
- `node scripts/research-build-storyboard-grid.mjs --matrix docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/storyboard-grid-v1 --dry-run`：通过，blocked on missing Layer A verdict/assets。
- `node scripts/research-build-keyframe-pair.mjs --matrix docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/keyframe-pairs --dry-run`：通过，blocked on missing Layer A verdict/assets。
- `node --check` 覆盖全部新增/修改 research scripts：通过。

### Video Continuity V3 Phase Alpha Run Result

- 已按用户授权进入 Phase alpha-run，使用 `.env` 中 Xima key 执行可跑项。
- Layer A primary：
  - command: `node scripts/research-build-character-asset-pack.mjs --matrix docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/character-asset-pack-v1 --allow-provider-calls`
  - 结果：6 张资产均生成，状态为 `generated_pending_human_review`。
  - 人工视觉 verdict：`fail`。
  - fail reason：`asset-pose-peek.png` 变成带角长耳动物，`asset-pose-rest.png` 变成人类，其余部分资产也有猫化漂移，不能作为共享 Layer A pack。
- Layer A fallback：
  - 使用 `doubao-seedream-5-0-260128` 生成到 `character-asset-pack-v1-fallback-seedream50/`。
  - 结果：6 个请求均 `HTTP 403`。
  - verdict：`blocked`。
- Layer B-W / B-Y：
  - 已执行真实 run 命令并按 gate 写入 blocked artifact。
  - block reason：Layer A verdict is not pass: fail。
- Layer C：
  - W：blocked，缺 Layer B-W grid 和 verdict。
  - Y panel01 / panel05：blocked，缺 Layer B-Y keyframe pair 和 verdict。
  - X naive / tagged：blocked，当前已验证 Apiflow JSON video route 不能发送多张 `imageInputs` 或保留 per-image role / `@图N` assignment；脚本阻止静默降级。
  - X single：对 `Apiflow/doubao-seedance-2-0-260128` `/v1/videos` 创建任务重试两次，均 `HTTP 502`，未拿到 task id。
- W boundary extractor：
  - 已为 W run 写入 `multi-shot-boundary-frame-manifest.json`，状态为 `blocked`，因为没有 W video artifact。
- 已创建 Phase alpha summary：
  - `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/research-summary-v3.md`

结论：

- Phase alpha stopped。
- Product Gate 仍为 closed。
- 不进入 Phase beta。
- 当前最大 blocker 不是产品代码，而是 Layer A 角色资产生成和 provider/protocol 可用性。

最终验证：

- `node --test tests/researchBuildAlphaArtifacts.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，10 tests。
- `node --check` 覆盖全部新增/修改 research scripts：通过。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 839 files。
- `git diff --check`：通过。
- `npm run build`：通过；Vite 仍有既有 chunk size warning，未阻塞构建。

### Video Continuity V3 Alpha-prime Matrix Gate

- 用户确认可以继续后，进入 `alpha-prime` research-only 最小实现。
- Implementation Gate：
  - 当前阶段：`Phase alpha-prime research planning/impl`。
  - 最小边界：新增独立 alpha-prime matrix 和 dry-run 断言。
  - 不做：不改产品代码、不调用真实 provider、不把 `target-pack-v1` 标为 pass、不进入 Phase beta。
  - 预计修改：`docs/plans/video-generation-official-pack-continuity/` 文档与 matrix、`tests/` targeted test。
  - 成功标准：dry-run 明确 blocked by `targetPackBaseline` verdict，测试通过，文档状态一致。
  - 失败标准：任何 W/Y/X 路径绕过 baseline verdict 或引用 failed generated Layer A。
- 已按 TDD 增加并验证测试：
  - 新增 `tests/researchVideoContinuityAlphaPrime.test.mjs`。
  - RED：测试先因缺 `video-quality-research-matrix-v3-alpha-prime.json` 失败。
  - GREEN：新增 matrix 后测试通过。
- 已新增 `video-quality-research-matrix-v3-alpha-prime.json`：
  - `phase = alpha-prime`。
  - `productGate.status = closed`。
  - `providerPolicy.realProviderCallsAllowed = false`。
  - 所有 W/Y/X 候选都要求 `requiresVerdict = targetPackBaseline`。
  - 只引用 `target-pack-v1` 资产，不引用 `character-asset-pack-v1` failed Layer A。
- 当前 alpha-prime 状态：
  - matrix 已定义。
  - baseline verdict 仍缺失。
  - dry-run 全部 blocked，这是预期 gate。
  - 下一步仍是人工/显式写入 `targetPackBaseline` verdict，或者继续确认 provider route；不能直接跑 provider。

验证：

- `node --test tests/researchVideoContinuityAlphaPrime.test.mjs`：通过，2 tests。
- `node --test tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchBuildAlphaArtifacts.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，12 tests。
- `node --check` 覆盖全部新增/修改 research scripts：通过。
- `node -e` 解析 alpha-prime / tripath / Layer A / Layer B-W / Layer B-Y matrix：通过，输出 `ok`。
- `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-current-dry-run --dry-run`：通过；3 runs 全部 blocked by missing `targetPackBaseline` verdict，provider calls disabled。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 841 files。
- `git diff --check`：通过。
- `npm run build`：通过；Vite 仍有既有 chunk size warning，未阻塞构建。

### Video Continuity V3 Target-pack Baseline Verdict

- 已执行 alpha-prime 下一步：复核 `target-pack-v1` 并写入 `targetPackBaseline` verdict。
- 视觉复核输入：
  - `target-storyboard.png`：`ecf0e22136ab8a6ba20e42a8fa317c2e5472c988e8556dedc5e1d8aa87f88e04`
  - `target-panel-01.png`：`5e9ba84a8ea4c6e0cad404edeb14aeddd45a1cc18899d17314ad2b402b6ef932`
  - `official-turnaround.png`：`8d3a48ef6b64e6f961a64252bfe57e7b729bde0d6fb187738bce1157d180089f`
- Verdict：
  - path: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/target-pack-baseline-verdict.json`
  - verdict: `pass`
  - scope: limited alpha-prime input baseline only
  - explicit non-goals: not video pass, not W storyboard pass, not Phase beta permission, not product migration permission
- 关键限制：
  - `target-storyboard.png` 中有一格没有清晰可见小兽。
  - 因此 W 路径即使后续真实生成，也必须按视频抽帧独立人工验收，不能继承 baseline pass。
- 当前 alpha-prime dry-run：
  - `alpha-prime-W-target-storyboard-seedance20-v1`: `ready`
  - `alpha-prime-Y-panel01-static-same-frame-v1`: `ready`
  - `alpha-prime-X-panel01-single-route-probe-v1`: `ready`
  - `providerCallsDisabled = true`
- Product Gate 仍为 `closed`。
- 下一步仍不是 Phase beta；下一步是确认是否允许真实 provider route probe，以及优先跑哪个 alpha-prime candidate。

验证：

- `node --test tests/researchVideoContinuityAlphaPrime.test.mjs`：通过，3 tests。
- `node --test tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchBuildAlphaArtifacts.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，13 tests。
- `node --check` 覆盖全部新增/修改 research scripts：通过。
- `node -e "JSON.parse(require('fs').readFileSync('docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/target-pack-baseline-verdict.json','utf8')); console.log('ok')"`：通过。
- `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-current-dry-run --dry-run`：通过；3 runs ready，provider calls disabled。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 842 files。
- `git diff --check`：通过。
- `npm run build`：通过；Vite 仍有既有 chunk size warning，未阻塞构建。

### Video Continuity V3 Alpha-prime X Single Provider Probe

- 已执行 alpha-prime 最小真实 provider route probe：

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-probe-v1 \
  --run-id alpha-prime-X-panel01-single-route-probe-v1 \
  --allow-provider-calls
```

- 前置 dry-run：
  - `targetPackBaseline = pass`
  - one `first_frame` input
  - missing files: 0
  - status: `ready`
- 真实 provider 结果：
  - run: `alpha-prime-X-panel01-single-route-probe-v1`
  - model: `Apiflow/doubao-seedance-2-0-260128`
  - endpoint: `/v1/videos`
  - result: `failed`
  - reason: `Create failed: HTTP 502`
  - no task id
  - no video artifact
- 已写入 Layer C manual verdict：
  - `artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-probe-v1/alpha-prime-X-panel01-single-route-probe-v1/manual-verdict.json`
  - verdict: `blocked`
  - reason: provider route availability blocker, not visual continuity verdict
- 当前结论：
  - alpha-prime baseline gate 已解除。
  - Apiflow single-frame video route 仍不可用。
  - 不能进入 Phase beta。
  - 不能把 X single dry-run ready 误读为 provider route pass。

验证：

- `node scripts/write-video-research-verdict.mjs --layer C ... --verdict blocked`：通过，写入 `manual-verdict.json`。
- `node --test tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchBuildAlphaArtifacts.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，13 tests。
- `node --check` 覆盖全部新增/修改 research scripts：通过。
- `node -e` 解析 X/Y provider probe verdicts 和 Y `create-response.json`：通过，输出 `ok`。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 854 files。
- `git diff --check`：通过。
- `npm run build`：通过；Vite 仍有既有 chunk size warning，未阻塞构建。
- `node --test tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchBuildAlphaArtifacts.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，13 tests。
- `node --check` 覆盖全部新增/修改 research scripts：通过。
- `node -e` 解析 `target-pack-baseline-verdict.json`、X single `manual-verdict.json` 和 `matrix-run-results.json`：通过，输出 `ok`。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 849 files。
- `git diff --check`：通过。
- `npm run build`：通过；Vite 仍有既有 chunk size warning，未阻塞构建。

### Video Continuity V3 Alpha-prime Y First-last Provider Probe

- 已执行 alpha-prime 非 Apiflow route probe：

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-probe-v1 \
  --run-id alpha-prime-Y-panel01-static-same-frame-v1 \
  --allow-provider-calls
```

- 前置 dry-run：
  - `targetPackBaseline = pass`
  - `first_frame` / `last_frame` roles present
  - missing files: 0
  - status: `ready`
- 真实 provider 结果：
  - run: `alpha-prime-Y-panel01-static-same-frame-v1`
  - model: `doubao-seedance-1-5-pro-251215`
  - endpoint: `/v1/videos`
  - result: `failed`
  - reason: `Create failed: HTTP 503`
  - provider error: `model_not_found / No available channel for model doubao-seedance-1-5-pro-251215 under group default`
  - no task id
  - no video artifact
- 已写入 Layer C manual verdict：
  - `artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-probe-v1/alpha-prime-Y-panel01-static-same-frame-v1/manual-verdict.json`
  - verdict: `blocked`
  - reason: provider/model availability blocker, not visual continuity verdict
- 当前结论：
  - alpha-prime X single blocked at `HTTP 502`.
  - alpha-prime Y first/last blocked at `HTTP 503 model_not_found`.
  - 仍无法验证 first/last roles 是否被 provider 接收。
  - 当时不应继续跑 W；下一步应先重新发现可用 video route/model。后续渠道恢复后，已单独重测 X single 与 W storyboard，并按真实 artifact 写入 fail verdict。

验证：

- `node scripts/write-video-research-verdict.mjs --layer C ... --verdict blocked`：通过，写入 `manual-verdict.json`。

### Video Continuity V3 Progress Recheck And Alpha-prime Boundary

- 已按项目 workflow 复核当前任务进展：
  - Phase alpha 已停止，不能进入 Phase beta。
  - Product Gate 仍为 `closed`。
  - 当前最大 blocker 仍是 Layer A 角色资产生成失败，以及 provider/protocol 可用性不足。
- 已复核 `target-pack-v1`：
  - `target-storyboard.png` 与 `official-turnaround.png` 仍可作为比 generated Layer A 更可靠的身份基线候选。
  - 但 `target-manifest.json` 仍是 `sourceReviewStatus = pending-review`，不能静默当作 Layer A `pass`。
- 本轮继续推进的边界：
  - 不改产品代码。
  - 不调用真实 provider。
  - 不把 failed generated Layer A 资产复用为 W/Y 输入。
  - 不进入 Phase beta。
- 已更新执行口径：
  - `video-continuity-v3-execution-tasks.md` 的 Current Next Action 已从过期的 alpha-impl gate 改为 alpha-prime planning。
  - `task_plan.md` 阶段 9 状态改为 `Phase alpha stopped / product gate closed`，并新增 alpha-prime 待办。
  - `findings.md` 记录 target-pack baseline 候选与不得复用 failed Layer A 的风险。

验证：

- `node --test tests/researchBuildAlphaArtifacts.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs`：通过，10 tests。
- `node --check` 覆盖全部新增/修改 research scripts：通过。
- `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/runs-current-dry-run --dry-run`：通过；W/Y blocked，X dry-run ready 但真实 route 仍有 protocol/provider blocker。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 839 files。
- `git diff --check`：通过。
- `npm run build`：通过；Vite 仍有既有 chunk size warning，未阻塞构建。

### Video Continuity V3 Alpha-prime Route Rediscovery And Fast Probe

- 已重新发现当前 Xima video model list：
  - endpoint: `https://rebuild.xima.ai/v1/models`
  - status: `200`
  - total models: `18`
  - video-like models:
    - `Apiflow/doubao-seedance-2-0-260128`
    - `Apiflow/doubao-seedance-2-0-fast-260128`
  - discovery artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/provider-route-discovery-v1.json`
- 已按 TDD 将 fast route probe 加入 alpha-prime matrix：
  - test first: `tests/researchVideoContinuityAlphaPrime.test.mjs` 先因 run count `3 !== 4` 失败。
  - matrix update: 新增 `alpha-prime-X-panel01-single-fast-route-probe-v1`，模型为 `Apiflow/doubao-seedance-2-0-fast-260128`。
  - green: targeted test 通过。
- 已执行 fast route provider probe：

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-probe-v2 \
  --run-id alpha-prime-X-panel01-single-fast-route-probe-v1 \
  --allow-provider-calls
```

- 真实 provider 结果：
  - run: `alpha-prime-X-panel01-single-fast-route-probe-v1`
  - model: `Apiflow/doubao-seedance-2-0-fast-260128`
  - endpoint: `/v1/videos`
  - result: `failed`
  - reason: `Create failed: HTTP 502`
  - no task id
  - no video artifact
- 已写入 Layer C manual verdict：
  - `artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-probe-v2/alpha-prime-X-panel01-single-fast-route-probe-v1/manual-verdict.json`
  - verdict: `blocked`
  - reason: provider route availability blocker, not visual continuity verdict
- 当前结论：
  - `/v1/models` 中 provider-listed fast model 也不能证明 `/v1/videos` 可用。
  - 当前 Xima route discovery 没有找到可创建任务的 video route/model。
  - Product Gate 仍为 `closed`；不进入 Phase beta，不继续跑 W。

### Video Continuity V3 Alpha-prime Provider Retest After Channel Recovery

- 用户说明此前渠道已恢复后，本轮按同一 alpha-prime matrix 重测截图中的两个模型。
- 已重新确认 `/v1/models`：
  - status: `200`
  - total models: `18`
  - video-like models:
    - `Apiflow/doubao-seedance-2-0-260128`
    - `Apiflow/doubao-seedance-2-0-fast-260128`
- regular retest：
  - command: `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-retest-2026-05-04-v1 --run-id alpha-prime-X-panel01-single-route-probe-v1 --allow-provider-calls`
  - model: `Apiflow/doubao-seedance-2-0-260128`
  - task id: `task_PW7cIASBBCsg4ReOPKVkCmitOOmf7qUV`
  - final status: `completed`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-retest-2026-05-04-v1/alpha-prime-X-panel01-single-route-probe-v1/01-research-video.mp4`
  - artifact sha256: `1807f89237f431a3052727790bec399f65dd15182564fe61f26f31e28308f767`
  - verdict: `fail`
  - fail reason: output does not preserve Xiaoshou or the forest stream bridge target panel; contact sheet shows an unrelated tabletop/mechanical object scene.
- fast retest：
  - command: `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-retest-2026-05-04-v1 --run-id alpha-prime-X-panel01-single-fast-route-probe-v1 --allow-provider-calls`
  - model: `Apiflow/doubao-seedance-2-0-fast-260128`
  - task id: `task_rGFrtOpooW1nXKf6yyIGUwCpp7ClxqVe`
  - final status: `completed`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-retest-2026-05-04-v1/alpha-prime-X-panel01-single-fast-route-probe-v1/01-research-video.mp4`
  - artifact sha256: `8046b05bae5f8b16a70d7f5a7e2f6b00e86d0ba471c0cd4f4ee68977db7d21ea`
  - verdict: `fail`
  - fail reason: output redesigns Xiaoshou into a white rabbit in an indoor room, losing the target character and scene.
- 已生成：
  - review frames for both runs
  - `contact-sheet.png` for both runs
  - Layer C `manual-verdict.json` for both runs
  - `artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-retest-2026-05-04-v1/retest-summary.md`
- 当前结论：
  - 两个 Apiflow Seedance 2.0 route 已恢复到可创建任务、可完成视频。
  - 单帧 X path 对当前 Xiaoshou target pack 仍不可靠，两个真实 artifacts 均为视觉失败。
  - Product Gate 仍为 `closed`；不能进入 Phase beta，也不能迁移产品代码。

### Video Continuity V3 Alpha-prime W Storyboard Retest

- 已执行 W 九宫格路径：

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-retest-2026-05-06-v1 \
  --run-id alpha-prime-W-target-storyboard-seedance20-v1 \
  --allow-provider-calls
```

- Provider result：
  - run: `alpha-prime-W-target-storyboard-seedance20-v1`
  - model: `Apiflow/doubao-seedance-2-0-260128`
  - entry: `storyboard_sequence`
  - input: `target-storyboard.png`
  - requested seconds: `15`
  - task id: `task_aaOOBWm54LejRi1sL3ftqq5W2NlKpxze`
  - final status: `completed`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-retest-2026-05-06-v1/alpha-prime-W-target-storyboard-seedance20-v1/01-research-video.mp4`
  - artifact sha256: `67c50166f0d23665625455d259a6bb74c01bb6493b032d22470f7810d79a0d92`
- 抽帧说明：
  - 默认 extractor 因 macOS `mdls` 读取该 MP4 duration 为 `(null)` 失败。
  - 已直接解析 MP4 `mvhd/mdhd`，实际时长约 `5.06s`。
  - 已用 `avconvert + qlmanage` 按实际时长生成 standard review frames 和 W boundary frames。
  - standard contact sheet: `contact-sheet.png`
  - boundary contact sheet: `boundary-contact-sheet.png`
- Manual verdict：
  - verdict: `fail`
  - correction: 初始 `partial` 判断过宽；人工复核确认角色已经变了，不再是同一个已批准 Xiaoshou，因此直接判定失败。
  - additional failures: 请求 `15s` 但实际约 `5.06s`；boundary frames 只有少量重复构图，没有按九宫格形成 9 个连续镜头。
  - summary: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-retest-2026-05-06-v1/retest-summary.md`
- 当前结论：
  - W route 不再 blocked，但真实 artifact 仍失败。
  - Phase beta 仍不允许。
  - Product Gate 仍为 `closed`，不能迁移产品代码。

### Video Continuity V3 Alpha-prime W Storyboard Fast Retest

- 已补齐当前第二个 provider-listed Apiflow model 的 W 九宫格对照：

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-fast-retest-2026-05-06-v1 \
  --run-id alpha-prime-W-target-storyboard-seedance20-fast-v1 \
  --allow-provider-calls
```

- Provider result：
  - run: `alpha-prime-W-target-storyboard-seedance20-fast-v1`
  - model: `Apiflow/doubao-seedance-2-0-fast-260128`
  - entry: `storyboard_sequence`
  - input: `target-storyboard.png`
  - requested seconds: `15`
  - task id: `task_NcYNr2JyLM0YTOIAFoyRZMAJmv8zbDJh`
  - final status: `completed`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-fast-retest-2026-05-06-v1/alpha-prime-W-target-storyboard-seedance20-fast-v1/01-research-video.mp4`
  - artifact sha256: `d1a2e927ff27d55481d55e4029fe2f62c8261ab51225d5b1440febaf3a0f7c1a`
- 抽帧说明：
  - 重新确认 `/v1/models` 仍只列出 `Apiflow/doubao-seedance-2-0-260128` 和 `Apiflow/doubao-seedance-2-0-fast-260128` 两个 video-like model。
  - 本轮给 `extract-video-review-frames.mjs` 增加 `--duration` override，用于处理 macOS `mdls` 无法读取 provider MP4 duration 的情况。
  - 已直接解析 MP4 `mvhd`，实际时长约 `5.062s`。
  - 已用 `avconvert + qlmanage` 按实际时长生成 standard review frames 和 W boundary frames。
  - standard contact sheet: `contact-sheet.png`
  - boundary contact sheet: `boundary-contact-sheet.png`
- Manual verdict：
  - verdict: `fail`
  - reason: 比 regular W 更接近目标色系和森林溪流场景，但 Xiaoshou 被重设计成正坐的通用毛绒娃娃，脸、身体比例和奶油色肚皮都偏离 approved storyboard identity。
  - additional failures: 请求 `15s` 但实际约 `5.062s`；boundary frames 只有少量重复构图，没有按九宫格形成 9 个连续镜头。
  - summary: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-fast-retest-2026-05-06-v1/retest-summary.md`
- 当前结论：
  - 当前两个 Apiflow W storyboard route 都是 `fail`。
  - 继续堆同一路径 prompt 不是默认下一步；下一步应转为确认 first/last 或 multi-reference video route 是否存在。
  - Phase beta 仍不允许。
  - Product Gate 仍为 `closed`，不能迁移产品代码。

### Video Continuity V3 Alpha-prime Y First/Last Apiflow Fast Retest

- 根据用户要求推进首尾帧方式，验收口径调整为：视频里的 Xiaoshou 必须达到九格分镜中同一个角色的程度；任何身份重设计都直接失败。
- 本轮选择 `target-panel-08.png` -> `target-panel-09.png`：
  - 两张都来自 `target-pack-v1` 九格分镜。
  - 场景都是森林溪流/桥附近的苔藓石头。
  - 动作复杂度低：从探头到趴下休息，适合测试身份保持。
- 已新增 explicit Apiflow first/last JSON probe：
  - matrix run: `alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1`
  - provider payload: `apiflow_first_last_json`
  - request fields: `first_frame` and `last_frame`
  - 这不是单张 `input_reference` fallback。

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-first-last-apiflow-fast-2026-05-06-v1 \
  --run-id alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1 \
  --allow-provider-calls
```

- Provider result：
  - run: `alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1`
  - model: `Apiflow/doubao-seedance-2-0-fast-260128`
  - entry: `first_last_frame`
  - provider payload: `apiflow_first_last_json`
  - requested seconds: `5`
  - task id: `task_RQjRCSXMvtUtc88yzsbnACebRYErMdXE`
  - final status: `completed`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-first-last-apiflow-fast-2026-05-06-v1/alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1/01-research-video.mp4`
  - artifact sha256: `6249d2bc1d57c3d232de8f5acd736bab0eff2744c7de7b3f82d1f31c3d1626bd`
  - actual duration from MP4 `mvhd`: about `5.062s`
- Review artifacts：
  - review frames: `review-frames/review-frame-manifest.json`
  - contact sheet: `contact-sheet.png`
  - summary: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-first-last-apiflow-fast-2026-05-06-v1/retest-summary.md`
- Manual verdict：
  - verdict: `fail`
  - correction: 初始 `partial` 判断过宽；用户复核确认该结果完全不可用，不是同一个角色。
  - reason: 场景/色彩改善不影响验收结论；角色身份已被重设计，脸部结构和身体比例不符合 approved nine-grid role，首末帧构图也不严格贴合 panel 08/09。
- 当前结论：
  - Y first/last 已从旧的 `model_not_found` blocker 推进到真实 artifact，但真实 artifact 仍失败。
  - 成功创建 first/last route 只能证明 gateway 接收请求体，不能证明模型能保持角色身份。
  - Product Gate 仍为 `closed`，Phase beta 仍不允许，不能迁移产品代码。

### Video Continuity V3 Result Recovery Strategy V4 And Same-frame Litmus

- 已新增拿结果策略文档：
  - `docs/plans/video-generation-official-pack-continuity/video-continuity-result-recovery-strategy-v4.md`
- 新策略核心：
  - 不再用“更接近”判断进展。
  - 先跑 same-frame first/last identity litmus。
  - 如果同一张首尾帧都保不住同一个 Xiaoshou，当前 Apiflow Seedance route 就不应继续 prompt stacking。
  - 默认下一步改为验证有明确 identity lock 的真实视频 provider route。
- 已新增并执行 same-frame run：

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1 \
  --run-id alpha-prime-Y-panel08-same-frame-apiflow-fast-v1 \
  --allow-provider-calls
```

- Provider result：
  - run: `alpha-prime-Y-panel08-same-frame-apiflow-fast-v1`
  - model: `Apiflow/doubao-seedance-2-0-fast-260128`
  - entry: `first_last_frame`
  - provider payload: `apiflow_first_last_json`
  - first frame: `target-panel-08.png`
  - last frame: `target-panel-08.png`
  - first/last sha256: `c4e10a5f9293d804d90272b0434d527511124a4aa8439eeef4cbbe482a322296`
  - requested seconds: `5`
  - task id: `task_reCH5IBF6gyQjzhFiB1QNqNLEwnTBC7T`
  - final status: `completed`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1/alpha-prime-Y-panel08-same-frame-apiflow-fast-v1/01-research-video.mp4`
  - artifact sha256: `82c84fb9e9aada1d48b7b8af5f63d99251978e94639656d1179bf79f45b394c2`
  - actual duration from MP4 `mvhd`: about `5.062s`
- Review artifacts：
  - review frames: `review-frames/review-frame-manifest.json`
  - contact sheet: `contact-sheet.png`
  - summary: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1/retest-summary.md`
- Manual verdict：
  - verdict: `fail`
  - reason: 同一张 `target-panel-08.png` 作为首尾帧、几乎零动作要求下，模型仍把 Xiaoshou 重画成另一个猫化/通用毛绒角色，脸、身体比例、姿态和构图都变化。
- 当前结论：
  - 当前 Apiflow Seedance first/last route 在零动作压力下也不能保住 approved nine-grid Xiaoshou identity。
  - Product Gate 仍为 `closed`，Phase beta 仍不允许。
  - 默认不再继续在该 route 上堆 prompt；下一步应验证新的真实视频 provider identity-lock route。

### Deterministic 2D Panel08 Proof (Rejected Later)

- 根据 same-frame litmus 失败结论，已停止继续在当前 Apiflow Seedance route 上 prompt stacking，并执行 deterministic pixel-reuse proof。
- 新增 research-only 脚本：
  - `scripts/research-build-deterministic-2d-video.mjs`
- 本轮 dry-run：
  - input: `target-panel-08.png`
  - input sha256: `c4e10a5f9293d804d90272b0434d527511124a4aa8439eeef4cbbe482a322296`
  - method: `deterministic-whole-frame-pixel-reuse`
  - constraints: no AI provider call, no character redraw, no segmentation, no inpainting.
- 真实渲染：
  - run: `deterministic-2d-panel08-v1`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/deterministic-2d-panel08-v1/deterministic-2d-panel08-v1.mp4`
  - artifact sha256: `57d0776551e1ee538492942727403c9639e281fc660f4e01209af9a03d3f0ed0`
  - contact sheet: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/deterministic-2d-panel08-v1/contact-sheet.png`
  - retest summary: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/deterministic-2d-panel08-v1/retest-summary.md`
- Manual verdict：
  - verdict: `pass`
  - scope: deterministic pixel-reuse identity proof only.
  - reason: review frames preserve approved panel08 Xiaoshou pixels across the 5s video.
- 修复：
  - 首次渲染失败于 `Invalid recorder data URL`，原因是 browser MediaRecorder 返回 `data:video/mp4;codecs=avc1;base64,...`，旧正则没有接受 media type 参数。
  - 已将 data URL parser 调整为接受带参数的 data URL。
- 后续纠偏：
  - 该方向已被用户否决，因为它没有调用视频模型，偏离真实视频生成目标。
  - 不再把它作为“不换角色”的有效路线或产品 fallback。
  - Product Gate 继续关闭，后续只推进真实 video model / provider route。
- 验证：
  - `node --test tests/researchDeterministic2dVideo.test.mjs tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs tests/researchBuildAlphaArtifacts.test.mjs`：通过，15 tests。
  - `node --check scripts/research-build-deterministic-2d-video.mjs`：通过。
  - `node --check scripts/research-video-continuity-matrix.mjs`：通过。
  - `node --check scripts/extract-video-review-frames.mjs`：通过。
  - `node --check scripts/write-video-research-verdict.mjs`：通过。
  - JSON parse：matrix、artifact manifest、manual verdict、review-frame manifest 通过。
  - `npm run check:utf8`：通过，954 files checked。
  - `git diff --check`：通过。
  - `npm run build`：通过，仍只有既有 chunk size warning。

### User Correction: Deterministic 2D Rejected As Out-of-scope

- 用户明确纠偏：deterministic 2D 没有调用视频模型，偏离目标，不能作为有效尝试。
- 已接受该纠偏：
  - 不再把 `deterministic-2d-panel08-v1.mp4` 当成目标路线进展。
  - 不再推进 canvas / pixel-reuse / pseudo-video 方向。
  - 不把 deterministic scoped `pass` 计入 W/Y/X 或 Phase beta 入口。
- 已移除 abandoned research code：
  - deleted: `scripts/research-build-deterministic-2d-video.mjs`
  - deleted: `tests/researchDeterministic2dVideo.test.mjs`
- 当前唯一有效目标：
  - 必须是真实 video model / provider route 生成的视频。
  - 必须保住 approved nine-grid Xiaoshou identity。
  - 任何没有调用视频模型的像素复用产物都不算有效方向。
- 下一步方向：
  - 不继续 Apiflow Seedance same-route prompt stacking。
  - 只调研新的真实视频 provider identity-lock route，或能明确发送角色参考并经真实 artifact 验证通过的 video route。

### Seedance Official Docs And Volc Gateway Same-frame Probe

- 按用户要求派发只读子 agent 调研官方 Seedance 文档，主线程继续 research-only 视频实验。
- 官方文档结论：
  - Seedance 2.0 官方推荐调用不是当前本地 gateway `/v1/videos` 简化接口。
  - 官方 REST create endpoint 是视频生成任务 create API。
  - 官方 REST query endpoint 是视频生成任务 query API。
  - SDK 口径是 `content_generation.tasks.create(...)` 和 `content_generation.tasks.get(...)`。
  - 首尾帧应放在 `content[]` 中，图片项使用 `type: "image_url"`、`image_url.url`，并分别标记 `role: "first_frame"` / `role: "last_frame"`。
  - 官方确认的 continuity 相关请求字段包括 `duration`、`resolution`、`ratio`、`seed`、`camera_fixed`、`watermark`、`callback_url`、`return_last_frame`；`fps` 作为请求字段未确认。
- 本地凭据状态：
  - `.env` 有 `ANTSK_API_KEY` / `XIMA_API_KEY`，可跑当前 gateway route。
  - 本轮没有可用的 Seedance 官方 API key，因此不能真实调用官方任务 API。
- 本轮仍先执行当前 `volc-official-route` gateway same-frame probe，用于验证当前可用 route 是否能保住角色：
  - run: `volc-official-Y-panel08-same-frame-seedance20-v1`
  - route: `https://api.antsk.cn/v1/videos`
  - model request: `doubao-seedance-2-0`
  - provider returned model: `doubao-seedance-2-0-260128`
  - provider payload: `gateway_first_last_form`
  - first frame: `target-panel-08.png`
  - last frame: `target-panel-08.png`
  - first/last sha256: `c4e10a5f9293d804d90272b0434d527511124a4aa8439eeef4cbbe482a322296`
  - task id: `task_4ODIDhkogS2Fk8EFPDxAlg2HkrL4TefT`
  - final status: `completed`
  - artifact: `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3-volc-official-route/volc-official-Y-panel08-same-frame-seedance20-v1/01-research-video.mp4`
  - artifact sha256: `3ffd89fda4ddd27926d467f0824ed2bb2400cbc0644c55a0b03a500d5e125471`
  - contact sheet: `docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3-volc-official-route/volc-official-Y-panel08-same-frame-seedance20-v1/contact-sheet.png`
  - manual verdict: `fail`
- 视觉结论：
  - 输出保留了森林溪流氛围，但把 approved panel08 的 Xiaoshou 重设计成正坐的通用浅蓝/白色毛绒猫化角色。
  - 原图的躲在石头后露头构图、脸部结构、身体比例、雏菊、金耳环和精确 approved silhouette 均丢失。
  - 这不是可接受的小幅漂移；即使同一张图作为 `first_frame` 和 `last_frame`，当前 gateway route 仍不能保住角色。
- 当前结论：
  - 当前 `/v1/videos` gateway route 创建成功不能当成 Seedance 官方任务 API 通过。
  - 当前 `gateway_first_last_form` same-frame 结果为视觉失败，Product Gate 继续 `closed`。
  - 下一步若继续 Seedance 官方路线，应新增独立 Seedance official research-only runner，并在具备官方 API key 后按官方 `contents/generations/tasks` payload 实测；不得继续把 `/v1/videos` 包装成官方 Seedance 2.0 route。

## 2026-05-07

### Product Fix Plan V5 Consolidated

- 新增方案文档：`docs/plans/video-generation-official-pack-continuity/video-role-drift-product-fix-plan-v5.md`。
- 本方案合并两条证据：
  - 历史 video 角色偏移的根因是产品/gateway/adaptor 没有把首帧、尾帧、九宫格语义稳定传成 Seedance official `content[].role`。
  - 最新 `rebuild.xima.ai` spec 已支持 `/v1/videos` `content[]` roles；`xima/doubao-seedance-2-0-260128` 和 `xima/doubao-seedance-2-0-fast-260128` 已能从 `/v1/models` 看到，fast model 最小 create 请求已成功创建 task。
- 方案结论：
  - 产品主修复应以 Seedance 2.0 `keyframes first/last` role path 为默认路线。
  - `storyboard-grid` 应转为 `reference_image` role path，但在完成 `xima/...` 视觉验收前保持 gated / experimental。
  - 产品实现不能继续把 `input_reference`、普通 FormData 图片或 prompt-only official pack 当作角色锁定。
  - product-equivalent runner 必须复用产品 payload builder，并记录真实 `content[].role`。
- 当前阶段：方案整理完成，Product Gate 仍关闭。
- 后续进入实现前仍需用户明确允许改产品代码。

### Doubao Seedance 2.0 Capability Card Bugfix

- 用户反馈：视频生成模型能力卡里 `Xima Doubao Seedance 2.0` 的 `首尾帧支持` 显示为 `OFF`，但当前 Xima Seedance 2.0 spec 已支持 first/last role。
- Root cause：
  - `components/StageDirector/utils.ts` 的 `resolveVideoModelRouting()` 把所有 `doubao-seedance-*` 都标成 `supportsEndFrame: false`。
  - 同时未规范处理 `xima/doubao-seedance-*` 和 `Apiflow/doubao-seedance-*` provider prefix。
- 修复：
  - `xima/doubao-seedance-2-0-*`、`Apiflow/doubao-seedance-2-0-*`、legacy `xima-doubao-seedance-2-0-*` 和 plain `doubao-seedance-2-0-*` 现在都会归一为 Doubao Task official-role model。
  - Seedance 2.0 route 的 `supportsEndFrame` 改为 `true`。
  - `storyboard-grid` mode 仍会忽略尾帧，保持“九宫格 reference”和“首尾帧”互斥。
  - `qualityAssessmentService` 的重复尾帧能力判断已同步，质量评估不再把 Seedance 2.0 当作不支持尾帧的模型。
- 新增测试：
  - `tests/videoModelRouting.test.ts`
- 注意：
  - 本修复只影响能力卡、预检 warning 和产品端是否保留 end frame。
  - 真正把请求 body 升级为 Seedance official `content[].role` 仍属于 V5 Phase 1 payload implementation。

### Product Fix Plan V5 Implementation And Blocked Live Acceptance

- 用户明确允许进入实现和验收；本轮已按 V5 将产品视频路径升级为 role-aware Seedance request。
- 代码实现：
  - `services/ai/videoService.ts`
    - 新增 `buildSeedanceOfficialVideoPayload()`。
    - Seedance 2.0 official-role model 使用 `/v1/videos` JSON `content[]` payload。
    - `keyframes` 生成 `role: "first_frame"` 和 optional `role: "last_frame"`。
    - `storyboard-grid` 生成 `role: "reference_image"`。
    - 严格拒绝 first/last mode 与 `reference_image` mode 混用。
    - `generateVideo()` 保持旧参数兼容，并新增 options/references 形态。
  - `components/StageDirector/index.tsx`
    - 产品生成路径显式传 `references`，不再只依赖 `startImage` / `endImage` 的隐式语义。
    - `storyboard-grid` mode 转为 `reference_image`，不再伪装为 first frame。
  - `services/generationAuditService.ts`
    - `providerPayloadSummary.imageFields` 现在记录真实 provider role 字段：
      - `content[1].role:first_frame`
      - `content[2].role:last_frame`
      - `content[1].role:reference_image`
    - `identityReference = "sent"` 只在 approved visual anchor 实际进入 role payload 时成立。
  - `services/stageContractAcceptanceManifestService.ts`
    - 新增 sanitized `providerRequest` 记录 endpoint、request body、input image digests 和 output hash。
    - data URL、signed URL、API key、bearer token 等不会写入 manifest/report。
  - `scripts/accept-video-generation-continuity.mjs`
    - product-equivalent runner 复用 `buildSeedanceOfficialVideoPayload()`。
    - 支持 `--video-input-mode keyframes|storyboard-grid`。
    - blocked path 也记录 provider request、audit summary 和 source assets。
  - `types/model.ts` / `services/modelConfigService.ts`
    - 默认请求模型切到 `xima/doubao-seedance-2-0-260128`。
    - 增加 fast route `xima/doubao-seedance-2-0-fast-260128`。
    - legacy id `xima-doubao-seedance-2-0-260128` 继续作为兼容 model id，`apiModel` 指向 `xima/...`。
- 新增/更新测试：
  - `tests/videoServiceSeedancePayload.test.ts`
  - `tests/generationAuditService.test.ts`
  - `tests/stageContractAcceptanceManifestService.test.ts`
  - `tests/stageDirectorCharacterConsistency.test.ts`
  - `tests/ximaDefaultMediaModels.test.ts`
- 验证已通过：
  - `node --test tests/videoServiceSeedancePayload.test.ts tests/videoModelRouting.test.ts tests/ximaDefaultMediaModels.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts`
  - `npm run check:utf8`
  - `npm run build`
- Live acceptance attempted under:
  - `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/`
- Required V5 live runs all reached provider create and were recorded as `blocked` because `POST https://rebuild.xima.ai/v1/videos` returned HTTP 403:
  - `xima-fast-same-frame-panel08`: blocked; manifest records `first_frame` + `last_frame`.
  - `xima-fast-panel08-to09`: blocked; manifest records `first_frame` + `last_frame`.
  - `xima-pro-panel08-to09`: blocked; manifest records `first_frame` + `last_frame`.
  - `xima-pro-storyboard-reference`: blocked; manifest records `reference_image`.
- Secret hygiene check:
  - `rg "data:image|sk-|Bearer|X-Amz|Signature|secret|apiKey|token" docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5` returned no matches.
- Current acceptance status:
  - Code path / request contract: `pass`.
  - Product-equivalent live visual acceptance: `blocked` by provider HTTP 403.
  - Product Gate remains closed for visual continuity; no MP4/contact sheet/manual visual pass was produced in this run.

### Product Fix Plan V5 Live Acceptance After Quota Refresh

- 用户反馈 Xima 额度已更新后，重新执行 V5 真实 provider 验收。
- 先用 `/v1/models` 和最小 create probe 确认：
  - `XIMA_API_KEY` 可认证并能列出 `xima/doubao-seedance-2-0-260128` 和 `xima/doubao-seedance-2-0-fast-260128`。
  - 之前 `HTTP 403` 的具体 provider body 为 `pre_consume_token_quota_failed`，不是 key 全量失效。
- 本轮真实生成命令使用 product-equivalent runner：
  - `node scripts/accept-video-generation-continuity.mjs --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-fast-same-frame-panel08 --start-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png --end-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png --identity-anchor-status sent-reviewed-frame --model xima-doubao-seedance-2-0-fast-260128 --duration 5 --video-input-mode keyframes`
  - `node scripts/accept-video-generation-continuity.mjs --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-fast-panel08-to09 --start-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png --end-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-09.png --identity-anchor-status sent-reviewed-frame --model xima-doubao-seedance-2-0-fast-260128 --duration 5 --video-input-mode keyframes`
  - `node scripts/accept-video-generation-continuity.mjs --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-pro-panel08-to09 --start-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png --end-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-09.png --identity-anchor-status sent-reviewed-frame --model xima-doubao-seedance-2-0-260128 --duration 5 --video-input-mode keyframes`
  - `node scripts/accept-video-generation-continuity.mjs --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-pro-storyboard-reference --start-frame docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-storyboard.png --identity-anchor-status sent-reviewed-frame --model xima-doubao-seedance-2-0-260128 --duration 15 --video-input-mode storyboard-grid`
- 四组 provider task 均创建成功、生成完成并下载 MP4：
  - `xima-fast-same-frame-panel08`: `pass`
    - evidence: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-fast-same-frame-panel08/01-shot-1-video.mp4`
    - contact sheet: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-fast-same-frame-panel08/review-frames/contact-sheet.png`
    - manual result: 同一 `target-panel-08.png` 作为 first/last 时，小兽身份、构图、材质和场景保持稳定，无可见字幕或 UI 叠字。
  - `xima-fast-panel08-to09`: `pass`
    - evidence: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-fast-panel08-to09/01-shot-1-video.mp4`
    - contact sheet: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-fast-panel08-to09/review-frames/contact-sheet.png`
    - manual result: 首段接近 panel08，尾段接近 panel09 的趴睡姿态；小兽保持薄荷绿色圆滚、猫耳、毛绒质感，没有重设计成其他动物。
  - `xima-pro-panel08-to09`: `pass`
    - evidence: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-pro-panel08-to09/01-shot-1-video.mp4`
    - contact sheet: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-pro-panel08-to09/review-frames/contact-sheet.png`
    - manual result: 默认 pro model 的 first/last role payload 保持小兽身份并完成 panel08 到 panel09 的连续过渡。
  - `xima-pro-storyboard-reference`: `pass`
    - evidence: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-pro-storyboard-reference/01-shot-1-video.mp4`
    - contact sheet: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5/xima-pro-storyboard-reference/review-frames/contact-sheet.png`
    - manual result: 输出不是九宫格拼贴；动作从石头/森林场景推进到木桥方向，小兽身份未漂移。首帧有石头遮挡，但不构成身份重设计。
- Manifest / request evidence:
  - 四个 `manifest.json` 均已更新为 `manualVerdict: pass`。
  - keyframes runs 记录 `content[1].role:first_frame` 和 `content[2].role:last_frame`。
  - storyboard reference run 记录 `content[1].role:reference_image`。
  - 每个 run 均附带 `manual-verdict.md`、`review-frame-manifest.json` 和 `contact-sheet.png` artifact。
- 验证：
  - manifest 检查脚本确认 4/4 run 为 `pass`，roles、MP4、review frames 和 contact sheet 均存在。
  - `node --test tests/videoServiceSeedancePayload.test.ts tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts`
  - `npm run check:utf8`
  - `rg "data:image|sk-|Bearer|X-Amz|Signature|secret|apiKey|token" docs/plans/video-generation-official-pack-continuity/artifacts-seedance-product-fix-v5` returned no matches.
- Current acceptance status:
  - Code path / request contract: `pass`.
  - Product-equivalent live visual acceptance for V5 fixture: `pass`.
  - Keyframes product path can be accepted for this fixture.
  - Storyboard-grid reference path passed this fixture, but should remain behind the existing gate until broader multi-shot coverage is reviewed.

### Storyboard-Grid Nine-Reference Engineering Acceptance

- 用户确认继续“下一步”后，本轮进入最小工程验收，不消耗真实生成额度。
- 新增 focused acceptance test:
  - `tests/stageDirectorStoryboardGridVideoAcceptance.test.ts`
- 已确认导出项目真实结构：
  - `/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json`
  - `shots` 不在根级；真实路径为 `stores.episodes[0].shots`。
- 小兽 script / storyboard guard 验收：
  - 导出剧本和 shot 摘要中的 `尾巴`、`胸脯`、`身体重心`、`脚尖悬着`、`抬脚` 等会被保护性 rewrite。
  - 既有分镜 fixture 中的 `both hands on its hips`、`one foot`、`walk toward` 会先被 role-to-storyboard acceptance 判为不可直接通过，再被 rewrite 成球形毛绒角色安全动作表达。
  - rewrite 后的 fixture 可回到 `approved`，证明“拦住/改写”路径可复现。
- 九宫视频输入验收：
  - `components/StageDirector/utils.ts` 新增可测试的 `resolveStoryboardGridVideoReferences()` / `resolveStoryboardGridVideoAuditReferences()`。
  - `components/StageDirector/index.tsx` 改为通过该 builder 获取九宫视频 `references`。
  - storyboard-grid 视频请求生成 9 个有序 `reference_image`，source asset id 为 `ng-shot-1:panel-1` 到 `ng-shot-1:panel-9`。
  - audit 记录 `frameRoute = storyboard nine references`、`identityReference = sent`。
  - payload 不写 `startImage` / `endImage`，Seedance `content[]` 中没有 `first_frame` / `last_frame`，因此不再依赖“整图复制到首帧”。
- 验证通过：
  - `node --test tests/stageDirectorStoryboardGridVideoAcceptance.test.ts tests/stageDirectorRoleToStoryboardAcceptance.test.ts tests/generationAuditService.test.ts tests/videoServiceSeedancePayload.test.ts tests/stageDirectorCharacterConsistency.test.ts`
  - `npm run check:utf8`
  - `npm run build`
- 当前结论：
  - 工程路径 / 生成前审计：`pass`。
  - 真实视频视觉验收：本轮未执行，仍必须用真实 artifact 和人工 verdict 单独记录，不能把工程 pass 写成视频视觉 pass。

### Video Provider 502 Error Presentation

- 用户反馈刚生成视频后弹窗展示了整段 Cloudflare HTML，这不是产品应有表现。
- 根因判断：
  - 失败不是九宫锚点、提示词或内容安全校验失败。
  - 上游 `rebuild.xima.ai` 经 Cloudflare 返回 5xx HTML，截图中可见 `cloudflare-status: Working`、`host-status: error-source` 和 `errorcode_502`。
  - 原产品链路把 provider `Error.message` 直接用于弹窗和视频失败状态，导致 HTML 泄漏到用户界面。
- 已修复：
  - 新增 provider HTML / Cloudflare 5xx 错误摘要，产品只展示“视频服务网关异常 / 源站服务返回异常”等用户可读文案。
  - 视频失败时将归一化后的失败原因写入 `interval.contractPolicy.blockedReason`，并把 provider 摘要写入 `riskNotes`，供后续排查。
  - 视频面板对失败状态显示“生成失败 / 查看失败原因”，不再与待验收状态混淆。
- 验证：
  - `node --test tests/errorMessageService.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/qualityAssessmentService.test.ts tests/promptLintService.test.ts tests/stageDirectorRoleToStoryboardAcceptance.test.ts`：通过，54 tests。
  - `npm run check:utf8`：通过，628 files checked。
  - `npm run build`：通过；仅保留既有 Vite chunk size warning。

### Storyboard-Grid Nine-Reference Payload Budget

- 用户判断九宫 submit 阶段失败主因候选是图片 payload 过大，本轮按该方向收敛，不做 `first_frame + last_frame` 或关键帧 fallback。
- 根因证据：
  - 原始 9 panel fixture 总图片 payload 为 `3,330,282` chars。
  - 先前成功的 first/last path 约 `0.71M` chars，九宫路径至少约 `4.7x`。
  - provider 后台错误发生在 submit：`context deadline exceeded`，符合请求体过大或下游接收/转发过慢。
- 已修复：
  - 修复 plain-text provider error body 读取，避免 `response.json()` 失败后二次 `response.text()` 触发 `Body is unusable`。
  - `generateVideo()` 的 Seedance official-role 路径在 submit 前执行九宫 `reference_image` payload budget 检查。
  - 九宫 9 reference 默认保持 9 张，不静默降成 5 张，也不 fallback 到 keyframes。
  - 浏览器产品路径会把超预算九宫 panel 压到 `512px` 长边、JPEG quality `0.82` 后再提交。
  - 压缩后仍超过预算时，直接阻止提交并提示“九宫参考图片过大，请压缩后重试”。
  - audit `providerPayloadSummary.imageFields[]` 记录每张图片 `payloadChars`，并记录 `totalImagePayloadChars`。
  - runner manifest 记录 `providerRequest.imagePayload.totalImagePayloadChars` 和每张 `inputImageDigests[].payloadChars`。
- 预算参数：
  - `maxTotalPayloadChars = 1,500,000`
  - `maxImagePayloadChars = 220,000`
- Runner 验证：
  - 原始 9 panel run：
    - output: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-nine-ref-budget-guard-2026-05-08/manifest.json`
    - result: `blocked`
    - reason: `total=3330282 chars, maxTotal=1500000 chars, maxPerImage=220000 chars`
    - provider 未被调用。
  - 512px JPEG 9 panel smoke：
    - compressed panels: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-nine-ref-compressed-smoke-2026-05-08/panels-512-jpeg/`
    - total image payload: `488,419` chars。
    - provider task created and completed; MP4 downloaded。
    - evidence: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-nine-ref-compressed-smoke-2026-05-08/01-shot-1-video.mp4`
    - manifest: `docs/plans/video-generation-official-pack-continuity/artifacts-seedance-nine-ref-compressed-smoke-2026-05-08/manifest.json`
    - verdict: `pending-review`，本轮只证明 submit/generation path 可走通，不把视觉质量写成 pass。
- 验证：
  - `node --test tests/videoServiceSeedancePayload.test.ts tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/stageDirectorStoryboardGridVideoAcceptance.test.ts tests/stageDirectorRoleToStoryboardAcceptance.test.ts tests/errorMessageService.test.ts tests/qualityAssessmentService.test.ts tests/promptLintService.test.ts`：通过，81 tests。
  - `npm run check:utf8`：通过，632 files checked。
  - `npm run build`：通过；仅保留既有 Vite chunk size warning。
  - `rg "data:image|sk-|Bearer|X-Amz|Signature|secret|apiKey|token" docs/plans/video-generation-official-pack-continuity/artifacts-seedance-nine-ref-compressed-smoke-2026-05-08 docs/plans/video-generation-official-pack-continuity/artifacts-seedance-nine-ref-budget-guard-2026-05-08`：无命中。
