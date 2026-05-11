# Change Proposal: official-pack-generation-ux-guardrails

## Why

官方定妆包生成/验收是角色资产进入后续分镜、关键帧和视频主链路前的关键门禁。旧主任务已经记录过一个未完成 UX 问题：生成官方定妆包时，状态提示只出现在弹窗右上角，视觉权重太低，不如其他页面的“生成任务进行中 / 切换页面将导致数据丢失”提示明显。

这会造成两个问题：

- 用户容易误判为页面无响应或生成已经结束。
- 用户可能在生成中点击 `通过`、`失败`、`全部通过`、修正按钮或切换页面，导致验收状态和生成结果不一致。

因此需要把官方定妆生成过程升级为明确的任务状态体验，并与现有导航锁定提示保持一致。

## Scope

本 change 包含：

1. `CastingPackReviewModal` 在 `isBusy` 时显示高权重生成状态横幅。
2. 生成中对图组区域显示 busy overlay，避免用户误判当前图像是最终产物。
3. 生成中禁用 checklist 的 `通过` / `失败` / `全部通过` 控件。
4. 生成中禁用 `重新生成整包`、`只修正脸部`、`只修正体型/轮廓` 等会改变任务状态的按钮。
5. 生成中关闭/取消/页面切换提示与现有 Sidebar 导航锁定体验保持一致。
6. 超过长耗时阈值时显示“仍在生成，请勿关闭页面；完成后会自动刷新”一类提示。

## Non-Goals

本 change 不包含：

1. 引入全局任务中心或后台任务队列。
2. 改变官方定妆包生成模型、prompt 或资产策略。
3. 改变 official pack 的通过标准。
4. 修复 storyboard / keyframe / video 漂移。
5. 修改视频生成 action asset gate。

## Relation To Existing Work

来源记录：

- `docs/plans/character-casting-offset-acceptance/2026-04-27-manual-review-issues-plan.md`
- `docs/plans/character-casting-offset-acceptance/progress.md`

该问题是 `character-casting-official-pack` 和 `stage-contract-product-solution` 后续验收中暴露出的 UI guardrail 缺口。它不是 `video-generation-official-pack-continuity` 的实现范围，但应作为旧主任务未完成 todo 单独迁出。

## Expected Impact

完成后：

- 官方定妆包生成中，用户首屏能明确看到当前正在执行关键任务。
- 用户不会在生成中误点验收通过或局部修正。
- 页面切换/关闭风险与其他生成任务一致。
- 官方定妆验收状态不会因为弱提示和误操作变得不可信。

## Verification Intent

本 change 至少需要验证：

- `CastingPackReviewModal` 在 `isBusy` 时包含高权重 busy banner 文案。
- `isBusy` 时 checklist 操作按钮禁用。
- `isBusy` 时修正/重新生成按钮禁用。
- `isBusy` 时关闭、取消、导航切换有明确保护或禁用提示。
- UI 说明生成中不能验收，完成后再检查图像。
- targeted `node:test`、`npm run check:utf8`、`npm run build` 通过。
- 浏览器手动验收：生成中弹窗首屏状态明显，用户无法误点 `全部通过`。
