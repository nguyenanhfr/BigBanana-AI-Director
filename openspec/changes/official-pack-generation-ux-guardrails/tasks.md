# Change Tasks: official-pack-generation-ux-guardrails

## Verification Rules

- `source scan` 只能作为补充，不能替代 UI 行为验收。
- 生成中状态必须在 UI 首屏可见，不只写入 console、manifest 或小型 inline label。
- 生成中不能允许用户误点验收通过。
- 页面切换/关闭保护需要与现有生成任务提示保持一致。

## Implementation Gate Rules

本 change 现在处于 spec / plan 阶段。进入代码实现前必须再次确认：

- [ ] 用户明确允许改代码。
- [ ] 本次最小边界是官方定妆包 modal 的 busy UX。
- [ ] 本次不修改 video generation、StageDirector、runner 和 model routing。
- [ ] 预计修改文件和验证命令已列清。

## Task 1: Migrate Carry-Over Issue

- [x] 从旧主任务确认 issue 来源 -> verify: `docs/plans/character-casting-offset-acceptance/2026-04-27-manual-review-issues-plan.md` 已记录 Issue 1
- [x] 创建独立 OpenSpec change -> verify: `openspec/changes/official-pack-generation-ux-guardrails/`
- [x] 创建对应 `docs/plans` 记录 -> verify: `docs/plans/official-pack-generation-ux-guardrails/`

## Task 2: Busy State Banner And Overlay

- [ ] 在 `CastingPackReviewModal` 中增加高权重 busy banner -> verify: targeted test asserts `正在生成官方定妆包`
- [ ] banner 展示步骤和验收限制 -> verify: targeted test asserts `上传图解析 -> 定妆包生成 -> 等待人工验收` and `生成期间无法通过验收`
- [ ] 定妆包图组区域增加 busy overlay -> verify: source or component test asserts overlay is rendered when `isBusy`

## Task 3: Disable Unsafe Controls While Busy

- [ ] `通过` / `失败` 按钮在 `isBusy` 时 disabled -> verify: targeted test/source scan covers disabled branch
- [ ] `全部通过` 在 `isBusy` 时 disabled -> verify: targeted test/source scan covers disabled branch
- [ ] `重新生成整包`、`只修正脸部`、`只修正体型/轮廓` 在 `isBusy` 时 disabled -> verify: targeted test/source scan covers disabled branch
- [ ] candidate selection 在 `isBusy` 时 disabled -> verify: targeted test/source scan covers disabled branch
- [ ] `确认并锁定官方定妆包` 保持 busy disabled -> verify: existing behavior remains covered

## Task 4: Navigation And Close Guardrails

- [ ] close/cancel button 在 `isBusy` 时提供明确 title 或确认提示 -> verify: targeted test/source scan asserts `生成任务进行中，关闭将导致状态丢失`
- [ ] 如需要，向上层暴露官方定妆生成 busy 状态，用于 Sidebar navigation lock -> verify: stage switch is disabled or warns while pack generation is busy
- [ ] 与 Sidebar 现有文案保持一致：`生成任务进行中` / `切换页面将导致数据丢失` -> verify: source test checks shared or matching copy

## Task 5: Long Running Hint

- [ ] 生成超过阈值时显示长耗时提示，或明确记录暂缓原因 -> verify: test or progress record covers long-running hint decision

## Task 6: Verification

- [ ] 运行 targeted tests -> verify: `node --test tests/characterCastingOfficialPack.test.ts`
- [ ] 运行 UTF-8 检查 -> verify: `npm run check:utf8`
- [ ] 运行构建 -> verify: `npm run build`
- [ ] 浏览器手动验收 -> verify: `progress.md` 记录截图/路径和结论
