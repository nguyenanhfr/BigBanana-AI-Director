# Tasks: character-turnaround-official-lock

## 1. Spec / Plan

- [x] 明确目标、非目标、边界和验收标准 -> verify: `proposal.md` 与 `design.md` 覆盖 Why / Scope / Non-Goals / Acceptance Criteria。
- [x] 创建独立计划目录，不继续追加旧 `findings.md` -> verify: `docs/plans/character-turnaround-official-lock/task_plan.md` 存在。

## 2. Turnaround Review State

- [x] 定位 A 历史方案中让九宫图片达标的生成因素 -> verify: `docs/plans/character-turnaround-official-lock/progress.md` 记录 prompt / reference / route / aspect ratio / model 参数差异。
- [x] 明确 A 方案需要清理的错误状态写入点 -> verify: source scan 列出直接写入 `officialPack` 或 approved lock 的历史路径。
- [x] 将 A 中有效九宫生成能力迁移到造型九宫格生成入口 -> verify: 产品 UI 生成 `character.turnaround.imageUrl` 使用该能力，而不是直接写入 official pack。
- [x] 为 `character.turnaround` 增加 review 语义或等价字段 -> verify: type test / source scan 能区分 generated 与 approved。
- [x] 未通过 review 的造型九宫格不能包装 official pack -> verify: targeted `node:test` 覆盖 rejected / pending 状态。

## 3. Product UI Flow

- [x] 官方锁定入口只包装 approved turnaround -> verify: source scan 不出现产品 UI 默认调用 `character-pack-generation`。
- [x] 造型九宫格验收 checklist 阻止 pending / fail 锁定 -> verify: UI source scan 或 component-level test 覆盖按钮禁用条件。
- [x] UI 文案区分“造型九宫格已生成”和“官方定妆包已锁定” -> verify: source scan 覆盖两个状态文案。

## 4. StageDirector Integration

- [x] StageDirector 只消费 approved official pack -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`。
- [x] 未 approved 的角色继续显示风险提示，不显示官方锁定 -> verify: targeted `node:test` 覆盖 unapproved pack。

## 5. Visual Acceptance

- [x] 用迁移后的 B 路径重新生成小兽造型九宫格并做人工验收 -> verify: `docs/plans/character-turnaround-official-lock/progress.md` 记录 v1 model-redraw fail、v2 source-derived pass 与 image path。
- [ ] approved turnaround 后运行 storyboard / keyframe 真实验收 -> verify: storyboard identity/crop 验收已记录 v3 pass，keyframe/cinematic 验收仍待执行。
