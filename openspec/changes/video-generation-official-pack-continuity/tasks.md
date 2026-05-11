# Change Tasks: video-generation-official-pack-continuity

## Verification Rules

- `source scan`、`node:test`、`npm run check:utf8`、`npm run build` 只能证明工程路径，不能单独证明视频产品验收通过。
- 真实视频验收必须使用 product-equivalent path 或明确记录 blocked。
- product-equivalent runner 可以是 CLI，但必须复用产品同一套 service、asset routing、prompt assembly、provider/model config 和 manifest 写入逻辑。
- 如果真实 provider / model / credentials / quota 不可用，验收只能记录 `blocked`，不能写成 `pass`。
- 人工验收必须查看真实 video / storyboard / keyframe artifacts 后记录 `pass` / `fail` / `blocked`。

## Implementation Gate Rules

本 change 不允许直接进入产品代码实现。每个 phase 开工前必须确认：

- [ ] 用户明确授权当前 phase 改代码。
- [ ] 当前 phase 的最小边界、非目标、预计修改文件和验证命令已列清。
- [ ] 当前 phase 不借机实现后续 phase。
- [ ] 如果需要新增未列出的文件，先更新 `design.md` 的 Phase File Ownership。

| Phase | Tasks | Depends on | Phase verify summary |
| --- | --- | --- | --- |
| A | Task 1 | 用户确认 OpenSpec 新迭代 | 新 change 目录完整，旧 blocker 口径被明确纠偏 |
| B | Task 2 | Phase A | UI 和 handler 不再因缺动作资产阻塞 video 主生成 |
| C | Task 3 | Phase B | 已完成缺动作资产 policy 清理和 prompt guardrail；仍需去除 prompt-only 硬锁 UI 表达，身份锚点改为已验收九格/首帧三态 |
| D | Task 4 | Phase B-C | runner 和 blocked report 已完成；真实 video pass 未完成 |
| E | Task 6 | Task 4 blocked/fail 结论 | approved 九格/首帧身份锚点闭环已实现；真实 video artifact 验收结果为 fail |

## Task 1: OpenSpec And Plan Alignment

- [x] 创建 `openspec/changes/video-generation-official-pack-continuity/proposal.md` -> verify: proposal explains why this is a new iteration and how it supersedes old video blocker behavior
- [x] 创建 `openspec/changes/video-generation-official-pack-continuity/design.md` -> verify: design records no new visible layer, optional action assets, prompt strategy, UI strategy and file ownership
- [x] 创建 `openspec/changes/video-generation-official-pack-continuity/tasks.md` -> verify: tasks are phase-gated and each item has verify intent
- [x] 创建 `openspec/changes/video-generation-official-pack-continuity/specs/stage-contract/spec.md` -> verify: spec delta requires missing action assets to avoid creating a video preparation layer
- [x] 更新 `docs/plans/video-generation-official-pack-continuity/` 进度记录 -> verify: progress links this OpenSpec change

## Task 2: Remove Action Asset Video Blocker

- [x] `ShotWorkbench` 不再把 `missingActionAssetLabels` 加入 `workflowBlockingReasons` -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`
- [x] `ShotWorkbench` 不显示缺动作资产风险或补齐提示 -> verify: targeted test asserts missing-action copy is absent
- [x] `VideoGenerator` 主按钮不再因 `missingActionAssetLabels` 禁用 -> verify: targeted test asserts `hasMissingActionAssets` is not part of `canGenerate`
- [x] `VideoGenerator` 删除或替换 `先补齐动作资产` 主流程文案 -> verify: targeted test asserts missing-action copy is absent
- [x] `StageDirector.handleGenerateVideo()` 不再因 `missingOfficialActionReasons` 提前 return -> verify: targeted test asserts no `return showAlert("请先补齐动作资产")` video guard

## Task 3: Strengthen Prompt And Contract Policy

- [x] 确认视频调用仍只传 `videoPrompt`、`startImage`、可选 `endImage` -> verify: existing source path remains `generateVideo(videoPrompt, routedFrames.startImage, routedFrames.endImage, ...)`
- [x] 已有 video prompt guardrail 保留身份特征、动作冲突时降低动作复杂度 -> verify: `tests/stageDirectorCharacterConsistency.test.ts`
- [x] 将 video prompt 从“官方定妆包最高优先级”改为“已验收九格/首帧最高优先级”，避免把 prompt-only 角色包当作 provider 身份锚点 -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`
- [x] 强化九宫格视频 prompt：只作为 sequential full-screen shot plan，不生成 split-screen / collage / picture-in-picture -> verify: existing `ensureNineGridVideoPromptGuardrails` path remains active
- [x] `contractPolicy` 不记录 missing action risk、`blockedReason`、fallback detail 或用户可见下一步 -> verify: `node --test tests/stageContractService.test.ts tests/stageDirectorCharacterConsistency.test.ts`
- [x] 去除视频阶段“官方定妆包已启用”硬锁文案，改为身份锚点三态 -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`
- [x] 预览/编辑视频提示词路径同步使用新 guardrail -> verify: preview path applies official casting prompt guardrail before opening edit modal
- [x] 将现有 `official casting` / `官方定妆包` 视频文案改成产品定义语言：角色资产已进入九格/首帧，视频消费真实发送的视觉锚点，而不是声称角色包已直接传入 provider -> verify: source scan and targeted tests no longer assert `官方定妆包已启用`
- [x] 视频预检提醒只展示 `warning`，自动生成 prompt 的 `info` 级 lint 只保留在 audit，不作为用户主提醒或阻断 -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`

## Task 4: Product-Equivalent Acceptance

- [x] 记录已有视频 artifact 失败结论：小兽身份完全漂移 -> verify: `docs/plans/video-generation-official-pack-continuity/progress.md`
- [x] 建立 product-equivalent video acceptance runner，缺已验收九格/首帧时只记录 `blocked` -> verify: `node --test tests/stageContractAcceptanceManifestService.test.ts`
- [x] 运行 video acceptance runner 并记录当前 blocked 结果：本地没有已人工验收通过的九格/首帧可作为 sent identity anchor -> verify: `docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance-blocked-v1/manifest.json`
- [x] 使用小兽已验收九格或首帧跑真实视频验收，缺 provider/model/quota 时记录 `blocked` -> verify: `artifacts-video-acceptance-v3/report.md` records provider/model and verdict
- [x] 记录真实 video artifact path/hash、start/end image 来源、identity anchor status、source asset ids -> verify: manifest/report contains these fields without large base64 payloads
- [x] 人工 verdict：检查小兽是否保持官方定妆特征 -> verify: `manualVerdict: fail` with identity-drift reasons
- [ ] 同步旧 `stage-contract-product-solution` 剩余 pending-review 项的去向 -> verify: this plan records which old verdicts are closed, superseded, or still pending
- [ ] 重审视频身份锚点策略，避免继续只依赖 prompt guardrail -> verify: design/progress records provider capability boundary and revised acceptance gate

## Task 5: Engineering Verification Only

- [x] 运行 targeted tests -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`, `node --test tests/stageContractService.test.ts`, `node --test tests/stageContractAcceptanceManifestService.test.ts`
- [x] 运行 UTF-8 检查 -> verify: `npm run check:utf8`
- [x] 运行构建 -> verify: `npm run build`
- [x] 完成前更新 `docs/plans/video-generation-official-pack-continuity/progress.md` -> verify: records command outputs and acceptance status

说明：Task 5 只证明工程检查通过，不代表 video 产品方案完成。只要 Task 4 仍没有真实 `pass` artifact，整个 video continuity change 不能标记为 done。

## Task 6: Core Identity Anchor Gate And Real Acceptance

- [x] 梳理最核心问题、默认方案和真实验收标准 -> verify: `docs/plans/video-generation-official-pack-continuity/core-problem-and-real-acceptance-plan.md`
- [x] 九格分镜生成完成后默认保持 `pending-review`，人工确认后才能写入 `nineGrid.contractPolicy.reviewStatus = 'approved'` -> verify: targeted tests assert completed storyboard is not auto-approved and manual approval can become video anchor
- [x] 首帧生成后默认保持 non-approved，人工确认后才能写入 `startKeyframe.contractPolicy.reviewStatus = 'approved'` -> verify: targeted tests assert generated frames do not auto-create approved anchors and manual approval can become video anchor
- [ ] 上传、复制、裁剪得到的首帧默认保持 non-approved -> verify: targeted tests cover copied/uploaded/cropped frame paths
- [x] 使用 approved 九格整图或 approved 首帧作为视频输入时，视频 identity status 才能显示 `sent-reviewed-frame` -> verify: targeted tests assert prompt-only remains prompt-only and approved visual anchor becomes sent-reviewed-frame
- [ ] 刷新或重传 scene / prop references，重跑 product-equivalent storyboard acceptance，拿到人工 pass 的九格或记录 blocked/fail -> verify: storyboard manifest/report records provider/model/artifact/verdict
- [x] 使用 approved 九格或首帧重跑 product-equivalent video acceptance -> verify: video manifest/report records `identityReference = sent`, start-frame path/hash, output artifact path/hash and manual verdict
- [x] 如果真实视频仍身份漂移，保持 `fail` 并记录原因，不把 prompt guardrail、source scan、unit test 或 build 写成 pass -> verify: progress/report records fail reason and next action
