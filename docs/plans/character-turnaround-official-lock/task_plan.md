# Task Plan: 角色官方锁定复用造型九宫格

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本轮已从 spec / plan 进入实现。
- 新增 OpenSpec change：`openspec/changes/character-turnaround-official-lock/`。
- 新增计划目录：`docs/plans/character-turnaround-official-lock/`。

## 目标

将角色官方锁定从“上传图直接生成 official pack”纠偏为“先验收角色造型九宫格，再包装为 official pack”。避免把 `character.turnaround.status = completed` 误当作官方定妆通过。

## 非目标

- 不继续补 `character-pack-generation` 作为产品 UI 默认路径。
- 不在本计划内完成动作姿态资产系统。
- 不用单测或构建结果替代真实视觉验收。
- 不继续更新旧 `docs/plans/character-casting-offset-acceptance/findings.md`。

## 当前假设

- `character.turnaround.imageUrl` 是现有角色多视角资产主事实。
- `officialPack.turnaroundSheetImage` 应来自已验收的 `character.turnaround.imageUrl`。
- 产品 UI 可保留 runner / fallback 能力，但默认锁定路径不能绕过造型九宫格。
- A 方案的状态链路是偏的，需要清理；但 A 方案生成九宫图片的能力可能是有效资产，不能在未定位原因前删除。
- B 方案的目标链路是正确的，但当前测试过的一版 B 生成图片不达标，不能直接推进 official lock。

## 不确定点

- `character.turnaround` 的验收字段最终命名：`reviewStatus`、`approvalStatus` 或复用其他结构。
- 造型九宫格 checklist 是写入 `turnaround`，还是复用 `officialPack.fidelityChecklist`。
- 是否需要把历史项目的 `completed` turnaround 迁移为 `review` 状态。
- A 方案具体是哪一段 prompt / reference / route / model 参数让九宫图更符合要求。
- B 方案生成错误是由 prompt、reference order、模型 route、aspect ratio、还是状态接线导致。

## 阶段 1：规格对齐

状态：complete

- [x] 创建 change proposal -> verify: `openspec/changes/character-turnaround-official-lock/proposal.md`
- [x] 创建设计文档 -> verify: `openspec/changes/character-turnaround-official-lock/design.md`
- [x] 创建行为 spec -> verify: `openspec/changes/character-turnaround-official-lock/specs/character-casting/spec.md`
- [x] 创建任务清单 -> verify: `openspec/changes/character-turnaround-official-lock/tasks.md`

## 阶段 2：类型与状态设计

状态：complete

### 2.1 A/B 生成能力对齐

- [x] 读取 A 历史方案相关代码，定位生成九宫图片效果较好的因素 -> verify: 在 `progress.md` 记录具体文件、函数、prompt、referencePackType、aspect ratio、negative prompt、reference image order。
- [x] 读取 B 当前实现相关代码，定位生成图片完全不对的原因假设 -> verify: 在 `progress.md` 写出单一优先假设和最小验证方式。
- [x] 明确 A 中必须清理的状态链路：直接生成 official pack、直接写 approved、绕过 turnaround review -> verify: source scan 列出待清理路径。
- [x] 形成迁移决策：保留 A 的九宫生成能力，迁移到 `character.turnaround`；清理 A 的 official lock 状态写入 -> verify: `progress.md` 记录保留/清理清单。

### 2.2 状态设计

- [x] 读取 `types.ts` 和 `components/StageAssets/TurnaroundModal.tsx` 当前状态结构 -> verify: 在 `progress.md` 记录字段现状和候选方案。
- [x] 选择最小状态字段，表达 pending / approved / rejected -> verify: 最终字段为 `character.turnaround.reviewStatus`，理由是它贴近 `turnaround` 资产本身，避免把 generated 状态和 official pack 状态混用。
- [x] 写 targeted failing test：未 approved turnaround 不能生成 approved official pack -> verify: `node --test tests/characterCastingOfficialPack.test.ts` 先失败后通过。

## 阶段 3：产品 UI gate

状态：complete

- [x] 先把 A 的有效九宫生成能力接入造型九宫格生成入口 -> verify: `tests/characterCastingPackGenerationService.test.ts` 覆盖 `generateCharacterTurnaroundImage()` 使用 `character-pack-generation` route 和 official negative prompt。
- [x] 调整造型九宫格 modal，增加验收入口或 checklist -> verify: `tests/characterCastingOfficialPack.test.ts` source scan 覆盖 `reviewStatus` pending / approved。
- [x] 调整官方锁定入口，只包装 approved turnaround -> verify: `tests/characterCastingOfficialPack.test.ts` 覆盖未 approved 不包装，source scan 不出现产品 UI 默认调用 `generateCharacterOfficialPack()`。
- [x] 调整文案，区分“造型九宫格已生成”和“官方定妆包已锁定” -> verify: `TurnaroundModal` 显示待验收 / 已验收 / 需修正，official pack modal 仍显示官方定妆包锁定动作。

## 阶段 4：StageDirector 和引用链路

状态：complete

- [x] 确认 StageDirector 只显示 approved official pack -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`。
- [x] 确认 reference selection 优先 official pack，不使用 weak `referenceImage` 冒充官方锁定 -> verify: `tests/stageDirectorCharacterConsistency.test.ts` 覆盖 approved pack 优先、source image 排除、证据不足不报告 official lock。

## 阶段 5：真实验收

状态：in_progress

- [x] 用迁移后的 B 路径重新生成小兽造型九宫格并按 spec 做人工验收 -> verify: `progress.md` 记录 v1 fail、v2 source-derived pass 和图像路径。
- [x] 如果造型九宫格 fail，停止进入 official lock -> verify: v1 已停止，`manifest.json` 记录 `reviewStatus = rejected`。
- [ ] 如果造型九宫格 pass，包装 official pack 并运行 storyboard/keyframe 真实验收 -> verify: storyboard identity/crop 验收已通过 v3，keyframe/cinematic 验收仍待执行。

## 验证命令

实现阶段默认使用：

```bash
node --test <targeted-test-files>
npm run check:utf8
npm run build
```

真实视觉验收必须额外记录：

- 输入角色图。
- 造型九宫格图。
- official pack 状态。
- 输出图或视频。
- 人工结论：pass / fail / blocked。
