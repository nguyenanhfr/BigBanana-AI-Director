# Character Identity Shape Guard Lifecycle Plan

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本轮已从方案进入实现，用户已明确允许改代码。
- 本轮需要持续验收记录，使用 `docs/plans/character-identity-shape-guard-lifecycle/`。
- 本轮不做 selected-panel repair、panel-first generation、全局任务中心或 provider 专用 identity metadata 字段。

## Implementation Boundary

- 角色侧用户概念收敛为 `角色定妆`。
- official pack generation busy UX 升级为高权重任务状态。
- official pack approval 后创建角色级 `identityShapeGuard` draft。
- storyboard / keyframe / video prompt 共用角色级 guard formatter。
- video / storyboard audit 记录 guard version/source/status，并对 pending-review guard 提醒。
- 真实生成验收必须写入 artifact/report；未完成人工视觉 verdict 前不得标 complete/pass。

## Tasks

- [x] UI 文案收敛到 `角色定妆` -> verify: `tests/characterCastingOfficialPack.test.ts`
- [x] 定妆生成 busy UX 和 unsafe controls lock -> verify: `tests/characterCastingOfficialPack.test.ts`
- [x] official pack approval 创建 `identityShapeGuard` draft -> verify: `tests/stageDirectorCharacterConsistency.test.ts`
- [x] shared guard formatter 覆盖 storyboard/keyframe/video -> verify: `tests/stageDirectorCharacterConsistency.test.ts`
- [x] audit / provider manifest 记录 guard metadata 和 pending-review warning -> verify: `tests/generationAuditService.test.ts`
- [x] 工程验证 -> verify: targeted `node --test`, `npm run check:utf8`, `npm run build`
- [x] 真实生成 runner 写入 artifact -> verify: `artifacts-real-acceptance-2026-05-08-guard-lifecycle-v1/`
- [ ] 人工视觉 verdict -> verify: 更新 `manual-verdict.json` 或 report/progress；当前保持 `pending-review`

