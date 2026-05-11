# Character Identity Shape Guard Lifecycle Design

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本 change 是角色级身份约束、生成链路复用和官方定妆交互状态的增量行为变更，使用独立目录：`openspec/changes/character-identity-shape-guard-lifecycle/`。
- 本次需要 design / spec / plan，已在本 change 内承接。
- 本次暂不创建 `docs/plans` 持续进度目录；进入实现或真实验收阶段时再按需要创建。
- 本轮只整理方案、规格和任务，不进入产品代码实现。
- 进入实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## Current Behavior

`identityShapeGuard` 已经有一部分基础：

- 数据上挂在 `Character.casting.identityShapeGuardVersions`。
- `StageDirector` 的正式九宫分镜图片生成会读取 guard 并拼入 `buildNineGridImageRequest()` 的 `promptPrefix`。
- `generationAuditService` 会记录 guard usage 和 provider request manifest。

但当前产品语义仍不完整：

- guard 的主要消费点仍是 storyboard image prompt。
- guard 的生成和确认还不像角色资产的一部分。
- 视频 prompt 没有统一消费同一份角色级 guard。
- 自动 guard 可以处于 `pending-review`，但下游生成仍可能继续使用它。
- 官方定妆包生成中的 loading 提示视觉权重太低，用户不容易感知这是一个主生成任务。
- 用户侧同时出现 `造型九宫格`、`官方定妆包已锁定`、`官方定妆包` 等并列表达，但实际都在描述同一类角色标准形象资产，导致角色阶段信息架构混乱。
- 下游实现和 audit 已经大量引用 `officialPack`、`character-pack-lock`、`approved-official-pack` 等内部概念；后续不能只改 UI 文案，需要同时梳理产品语义和内部兼容边界。

## Design Decision

默认方案：用户侧收敛成一个主概念 `角色定妆`，把 `identityShapeGuard` 定位为角色定妆通过后的角色级版本化资产。

Recommended lifecycle:

```text
角色上传 / 角色定妆
-> 生成 / 更新造型九宫格
-> 用户验收角色定妆
-> 提炼 identityShapeGuard draft
-> 用户确认 / 编辑 / 回滚 guard
-> 角色定妆已锁定
-> 下游生成锁定 guard version
-> 人工验收真实 artifact
-> repair feedback 生成新 guard version
```

理由：

- 形体、轮廓、肢体比例和禁忌漂移是角色身份事实，不是某个镜头的临时规则。
- 用户应在角色阶段纠正 guard，避免每次分镜/视频都临时补 prompt。
- 九宫、关键帧、视频和 repair 都可以复用同一份 guard。
- audit 可以稳定追踪“这次生成用了哪个角色 guard version”。
- 用户不应该同时学习 `造型九宫格` 和 `官方定妆包` 两个相似概念；`造型九宫格` 是角色定妆的主要可视化验收载体，`officialPack` 只作为内部 contract / audit / legacy compatibility 概念保留。

## Character Casting Information Architecture

产品侧只暴露一个主概念：

```text
角色定妆
```

用户能理解和操作的是：

- `查看/验收定妆`
- `重新生成定妆`
- `替换标准图`
- `从资产库替换`
- `角色定妆待验收`
- `角色定妆已锁定`
- `形体守卫待确认`
- `形体守卫已确认`

用户侧不再把以下概念作为并列主状态展示：

- `造型九宫格`
- `官方定妆包`
- `官方定妆包已锁定`

推荐映射：

```text
用户可见：角色定妆
主要视觉载体：造型九宫格 / turnaround grid
内部权威状态：officialPack.status
内部主图字段：officialPack.turnaroundSheetImage 或后续 replacement identity asset field
下游引用类型：character identity reference / character casting lock
审计兼容字段：officialPack, approved-official-pack, character-pack-lock
```

也就是说，`officialPack` 可以继续存在于内部数据和 audit 中，以避免大规模迁移风险；但用户界面、按钮、状态徽标和说明文案应收敛到 `角色定妆`。

### UI Consolidation

角色卡片不应同时显示：

```text
已完成造型九宫格
官方定妆包已锁定
造型九宫格 button
```

推荐合并为：

```text
角色定妆已锁定
查看/验收定妆
重新生成
替换标准图
从资产库替换
```

modal 标题建议从：

```text
小兽 - 造型九宫格
```

收敛为：

```text
小兽 - 角色定妆
```

modal 内部可以继续展示造型九宫格、视角描述、验收按钮和 `identityShapeGuard`，但它们都属于 `角色定妆` 这个单一流程。

### Internal Compatibility

后续实现必须先盘点并分类现有 `officialPack` 引用：

- `data-contract`: `Character.casting.officialPack`、`officialPack.status`、`officialPack.turnaroundSheetImage`
- `reference-selection`: `approved-official-pack`、`officialPackRole`
- `prompt-routing`: `character-pack-lock`、`character-pack-repair`、`character-pack-generation`
- `audit/report`: provider manifest、stage contract report、source asset ids
- `UI copy`: 用户可见的 `官方定妆包`
- `test/source-scan`: 断言旧文案或旧字段的测试

默认迁移策略：

1. 第一阶段只改用户可见概念和下游 prompt/audit 的对外说明，不做数据字段硬迁移。
2. 内部字段继续兼容 `officialPack`，但设计上标注为 `角色定妆内部 authority`。
3. 新增 helper / selector 时命名应偏产品语义，例如 `getApprovedCharacterCastingIdentity()` 或 `resolveCharacterCastingIdentityAsset()`，不要继续把新代码命名为 `officialPack`。
4. tests 应断言用户侧文案收敛为 `角色定妆`，同时允许内部 audit 保留 `officialPack` 字段。
5. 如果后续要改数据 schema，再单独设计 migration；本 change 不要求一次性重命名所有 persisted fields。

## Official Pack Busy UX Requirement

`角色定妆生成 -> identityShapeGuard draft` 是连续体验。生成角色定妆视觉资产时必须有与九宫/视频生成一致的任务感：

- 首屏高权重 busy banner：`正在生成角色定妆`。
- 展示阶段：`上传图解析 -> 造型九宫生成 -> 形体守卫提炼 -> 等待人工验收`。
- 明确提示：生成中不能通过验收，完成后再检查图像和 guard。
- 图组区域有 busy overlay，避免把旧图或半成品当最终产物。
- 生成中禁用 `通过`、`失败`、`全部通过`、`确认并锁定角色定妆`、局部修正和重新生成按钮。
- 关闭或切换页面需要与其他生成任务一致的保护提示。

Implementation can either:

1. Complete `openspec/changes/official-pack-generation-ux-guardrails/` first, then build this lifecycle on top of it.
2. Fold the official pack busy UX implementation into this change's first implementation phase.

The product should not add a guard draft review step on top of the current weak official pack loading state.

## Guard Extraction

The draft guard should be generated after character casting approval from:

- Original source image and source-derived extraction notes when available.
- Approved role casting source image, currently stored internally as `officialPack.sourceImage` when available.
- Approved turnaround / pose grid, currently stored internally as `officialPack.turnaroundSheetImage` when available.
- `canonicalPrompt`, `coreFeatures`, `negativePrompt`, and official pack checklist.
- Human verdict feedback, especially identity failure categories such as `fail_identity_body_shape_drift`.

For Xiaoshou-like characters, the extractor may produce facts such as:

- front silhouette wider than tall
- low squat spherical plush blob
- side/back remain complete round furry ball
- head/body are one continuous mass
- no neck, shoulders, torso, chest, belly, or waist
- tiny paws only barely protrude from underside
- never verticalize the spherical body

These facts must be character-specific. The product must not hard-code Xiaoshou body rules for unrelated characters.

## Guard Review

The guard review UI should expose:

- `summary`
- `mustPreserve`
- `mustAvoid`
- `source`
- `status`
- `version`
- `derivedFromAssetIds`

User actions:

- confirm auto draft -> creates `user-reviewed / confirmed` version
- edit draft -> creates `user-edited / confirmed` version
- regenerate -> creates new `auto-generated / pending-review` version
- rollback -> creates `rollback / confirmed` version from an older version
- add repair feedback -> creates `repair-feedback / pending-review` version

Downstream generation should prefer confirmed user-reviewed/user-edited/rollback versions over auto drafts.

## Downstream Consumption

`identityShapeGuard` should be consumed by a shared role-level formatter, not a storyboard-only formatter.

Expected consumers:

- storyboard image prompt
- keyframe prompt
- video prompt
- storyboard repair / keyframe repair prompt
- acceptance runner prompts

For provider behavior:

- The model currently receives guard content through prompt text.
- Provider request manifest records guard metadata for audit.
- Unless verified provider support exists, do not invent separate provider fields for guard metadata.

## Audit And Acceptance

Every downstream generation that uses character identity constraints should record:

- `identityShapeGuardVersion`
- `identityShapeGuardSource`
- `identityShapeGuardStatus`
- `derivedFromAssetIds`
- prompt length and compaction status when available
- selected and dropped visual references
- whether critical identity references were sent

Using a guard is not a pass condition. It is input evidence. Visual artifact review remains required.

## Implementation Boundary

Minimum implementation boundary for the first coding phase:

- official pack busy UX is fixed or confirmed already implemented
- guard is created/reviewed in the character stage
- user-facing role stage terminology is consolidated to `角色定妆`
- downstream `officialPack` references are categorized as internal contract/audit compatibility or user-facing copy to change
- shared guard formatter replaces storyboard-only consumption
- storyboard and video prompt paths consume the shared guard
- generation audit records guard usage consistently

Explicitly not in the first phase:

- full panel-first generation
- selected-panel repair UI
- global task center
- new provider identity role API fields
- automatic pass/fail visual judgment

## Verification Strategy

Targeted engineering verification:

```bash
node --test tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/videoServiceSeedancePayload.test.ts
npm run check:utf8
npm run build
```

Real generation acceptance is mandatory after implementation. This change is not complete until a product-equivalent run records:

- provider/model
- input references
- active `identityShapeGuard` version/source/status
- artifact path/hash
- manual verdict
- failure or blocked reason when applicable

If a provider, model, channel, or transport dependency is unavailable, the result must be recorded as `blocked` or `pending-real-acceptance`, not as pass.

Manual verification after implementation:

- Trigger official pack generation and confirm busy state is prominent.
- Confirm guard draft appears only after pack generation/approval is ready.
- Confirm user can edit/confirm guard and the confirmed version is reused downstream.
- Generate a storyboard and inspect audit for guard version.
- Generate a video and inspect prompt/audit for the same guard version.

## Risks

- If guard remains hidden in prompt assembly, users cannot correct wrong extraction.
- If auto draft is treated as final, downstream generation may inherit bad body-shape facts.
- If official pack loading remains weak, users may misclick approval before guard extraction is valid.
- If `officialPack` remains visible as a second product concept, role casting will stay confusing even if the underlying generation chain works.
- If implementation renames persisted fields too early, it may create migration risk; first-phase cleanup should separate user-facing terminology from internal compatibility.
- If video copy claims provider hard-lock, users may overtrust prompt-only constraints.
- If this change tries to solve selected-panel repair at the same time, implementation scope will become too large.
