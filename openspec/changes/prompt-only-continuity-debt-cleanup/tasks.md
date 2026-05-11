# Change Tasks: prompt-only-continuity-debt-cleanup

## Verification Rules

- source scan、unit test、UTF-8 和 build 只能证明工程 guardrails，不能证明视频或 storyboard 产品 pass。
- prompt-only 不能作为 official identity anchor。
- task completed / provider completed 不能作为 product pass。
- experimental repair 不能覆盖 official accepted artifact。
- storyboard canvas / placeholder evidence 不能作为正式 storyboard renderer 或 pass path。

## Implementation Gate Rules

本 change 已按用户“执行 task plan”进入实现阶段。后续新增实现 phase 仍需重新确认：

- [x] 用户明确授权当前 phase 改代码。
- [x] 当前 phase 的最小边界、非目标、预计修改文件和验证命令已列清。
- [x] 当前 phase 不借机重写 V5 role payload、storyboard renderer 或 action asset 策略。
- [x] 如果需要新增未列出的文件，先更新 `design.md` 的 File Ownership。

| Phase | Tasks | Depends on | Verify Summary |
| --- | --- | --- | --- |
| A | Task 1 | 当前 re-check | 新 change 和 docs/plans 完整，债务从 V5 主线拆出 |
| B | Task 2 | Phase A + 用户允许实现 | 创作者工作流不再出现 prompt-only repair 用户可见入口 |
| C | Task 3 | Phase B | audit / policy 不再把 placeholder 或 prompt-only 误表达为 official pass |
| D | Task 4 | Phase B-C | copy / tests 防止旧硬锁文案、action blocker、storyboard canvas pass 复活 |
| E | Task 5 | Phase D | 验证和进度记录完成 |

## Task 1: Document Prompt-only Debt

- [x] 创建 OpenSpec proposal -> verify: proposal lists bad product functions caused by prompt-first direction
- [x] 创建 design -> verify: design separates already-corrected items from residual debt
- [x] 创建 tasks -> verify: tasks are phase-gated and forbid immediate product code changes
- [x] 创建 stage-contract spec delta -> verify: spec forbids prompt-only identity lock claims
- [x] 创建 docs/plans 记录 -> verify: plan / findings / progress exist

## Task 2: Remove User-visible Experimental Video Repair

- [x] 从创作者视频工作流删除 `实验性定妆重修视频` 用户可见入口，不迁移到高级/实验区 -> verify: `tests/stageDirectorCharacterConsistency.test.ts` confirms `VideoGenerator` source no longer contains the user-facing action label
- [x] 如保留内部调试/acceptance-only repair helper，确保没有产品 UI 入口且不能被普通用户触发 -> verify: no video repair handler / prop wiring remains in `StageDirector` or `ShotWorkbench`
- [x] repair output 不覆盖 accepted official video artifact -> verify: video repair product path removed, so no user-triggered repair output can overwrite official accepted video
- [x] repair path 生成后保持 `experimental` 或 `pending-review` -> verify: prompt-only normal generation still records `experimental`; removed user-visible video repair no longer creates outputs

## Task 3: Clean Audit And Policy Semantics

- [x] 排查 `generationAuditService` 的 `placeholder-canvas` renderer 是否只服务历史兼容 -> verify: source scan found no formal product/runner need
- [x] 如果不需要历史兼容，移除或收窄 `placeholder-canvas` 正式 renderer 类型 -> verify: `node --test tests/generationAuditService.test.ts`
- [x] 如果需要历史兼容，确保 UI/report 显示为 historical / fallback evidence，不是 formal renderer -> verify: formal renderer type removed; historical manifest text remains outside generation audit renderer
- [x] prompt-only explanation 不写入会被 UI 当作 hard blocker 或 pass reason 的字段 -> verify: `StageDirector` source test asserts no prompt-only blockedReason branch
- [x] audit summary 区分 `sent` / `prompt-only` / `not sent`，且 prompt-only 不显示为 provider role payload -> verify: `tests/generationAuditService.test.ts`

## Task 4: Regression Guardrails

- [x] source scan 防止 `官方定妆包已启用` / `身份硬锁` 作为 video pass 文案复活 -> verify: targeted source test
- [x] 缺动作资产不重新进入 video blocker / disabled reason -> verify: `tests/stageDirectorCharacterConsistency.test.ts`
- [x] storyboard formal path 不重新引入 asset-lock / placeholder-canvas pass route -> verify: source test
- [x] `按官方定妆包重修` 相关 keyframe / nine-grid 文案统一带实验或需复核语义 -> verify: targeted source test
- [x] video pass 仍要求 MP4、review frames、contact sheet、manifest 和 manual verdict -> verify: acceptance manifest tests

## Task 5: Verification And Progress

- [x] 运行 targeted tests -> verify: list exact test files in `docs/plans/prompt-only-continuity-debt-cleanup/progress.md`
- [x] 运行 `npm run check:utf8` -> verify: command output recorded
- [x] 运行 `npm run build` -> verify: command output recorded
- [x] 更新 progress -> verify: records completed cleanup, skipped scope and remaining debt
