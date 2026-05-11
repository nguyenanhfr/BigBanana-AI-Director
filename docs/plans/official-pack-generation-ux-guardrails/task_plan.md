# 官方定妆生成 UX Guardrails 任务计划

## 目标

迁移并单独推进旧主任务遗漏的 UX 问题：官方定妆包生成/验收时，右上角小 loading 提示太弱，不如其他页面的 `生成任务进行中 / 切换页面将导致数据丢失` 提示明显，容易让用户误判页面无响应或在生成中误点验收。

## 来源

- [manual-review issues plan](/Users/zzh/work/project/xima/BigBanana-AI-Director/docs/plans/character-casting-offset-acceptance/2026-04-27-manual-review-issues-plan.md)
- [character casting progress](/Users/zzh/work/project/xima/BigBanana-AI-Director/docs/plans/character-casting-offset-acceptance/progress.md)

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 这是官方定妆包生成/验收 UI 行为变更，已创建独立 OpenSpec change：`openspec/changes/official-pack-generation-ux-guardrails/`。
- 本轮只做迁移和规格记录，不改产品代码。

## 成功标准

- 生成官方定妆包时首屏有高权重状态横幅。
- 生成中禁用 checklist 通过/失败/全部通过和修正按钮。
- 生成中关闭/切换页面有明确保护或禁用提示。
- 长耗时生成不会看起来像页面卡死。
- 后续实现有 targeted tests、UTF-8、build 和浏览器手动验收。

## 阶段

### 阶段 0：迁移遗漏项

状态：complete

任务：

- [x] 确认旧主任务已经记录该问题。
- [x] 创建 `openspec/changes/official-pack-generation-ux-guardrails/`。
- [x] 创建本 `docs/plans/official-pack-generation-ux-guardrails/` 记录。

### 阶段 1：实现前 Implementation Gate

状态：pending

任务：

- [ ] 明确用户允许改代码。
- [ ] 最小边界限定为 `CastingPackReviewModal` busy UX。
- [ ] 明确不修改 video generation、StageDirector、runner、model routing。
- [ ] 确认预计修改文件和验证命令。

### 阶段 2：Modal busy UX

状态：pending

任务：

- [ ] 增加高权重 busy banner。
- [ ] 增加图组 busy overlay。
- [ ] 禁用生成中不安全控件。
- [ ] 关闭/取消/页面切换给出一致保护。
- [ ] 长耗时提示。

### 阶段 3：验证

状态：pending

任务：

- [ ] `node --test tests/characterCastingOfficialPack.test.ts`
- [ ] `npm run check:utf8`
- [ ] `npm run build`
- [ ] 浏览器手动验收并记录结果。
