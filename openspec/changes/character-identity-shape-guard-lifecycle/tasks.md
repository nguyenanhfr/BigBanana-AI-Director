# Change Tasks: character-identity-shape-guard-lifecycle

## Verification Rules

- `identityShapeGuard` is a character-level asset, not a storyboard-only prompt fragment.
- `auto-generated / pending-review` guard can be used as draft evidence, but must not be presented as final reviewed identity.
- Downstream generation pass/fail must remain artifact-based and human-reviewed.
- Official pack generation busy UX must be visible before guard draft review is introduced.
- User-facing role-stage copy must converge on `角色定妆`; `officialPack` can remain as internal contract/audit compatibility only.
- Source scans can support tests, but cannot replace real UI or generation artifact review.
- Real generation acceptance is mandatory before this change can be considered complete.

## Implementation Gate Rules

This change has entered implementation with user approval. Implementation Gate confirmation:

- [x] 当前阶段从方案进入实现。
- [x] 用户明确允许现在改代码。
- [x] 本次最小边界包含 official pack busy UX，并折入本 change 实现。
- [x] 本次最小边界包含 `官方定妆包` / `造型九宫格` 用户侧概念收敛。
- [x] 本次不会实现 selected-panel repair、panel-first generation 或全局任务中心。
- [x] 预计修改文件/模块和验证命令已列清。

## Task 1: OpenSpec Alignment

- [x] 创建独立 change 目录 -> verify: `openspec/changes/character-identity-shape-guard-lifecycle/`
- [x] 记录 proposal -> verify: `proposal.md`
- [x] 记录 design -> verify: `design.md`
- [x] 记录 implementation tasks -> verify: `tasks.md`
- [x] 增加 character casting spec delta -> verify: `specs/character-casting/spec.md`
- [x] 增加 stage contract spec delta -> verify: `specs/stage-contract/spec.md`

## Task 2: Official Pack Busy UX Prerequisite

- [x] 修复 official pack 生成时 loading 提示过小的问题 -> verify: `CastingPackReviewModal` 首屏显示 `正在生成角色定妆`
- [x] loading 文案包含完整阶段：`上传图解析 -> 造型九宫生成 -> 形体守卫提炼 -> 等待人工验收` -> verify: targeted UI/source test
- [x] 生成中禁用验收和修正控件 -> verify: targeted UI/source test covers `通过` / `失败` / `全部通过` / `确认并锁定角色定妆` / repair buttons disabled while busy
- [x] 页面关闭/切换保护与九宫/视频生成任务保持一致 -> verify: close button disabled while busy and busy copy warns about closing
- [x] 已折入本 change 进度记录 -> verify: `docs/plans/character-identity-shape-guard-lifecycle/progress.md`

## Task 3: Character-Level Guard Lifecycle

- [x] official pack approved 后生成 guard draft -> verify: focused test asserts approved pack creates `identityShapeGuardVersions[0]`
- [x] guard draft 记录 `derivedFromAssetIds` -> verify: test includes source image, official source, turnaround sheet, and canonical/reference ids
- [x] 支持用户 confirm/edit/regenerate/rollback/feedback version -> verify: focused service tests cover version/source/status transitions
- [x] confirmed user versions 优先于 auto draft -> verify: focused test covers prompt selection order
- [x] Xiaoshou-like body rules only from character-specific facts -> verify: test proves unrelated character does not receive Xiaoshou spherical rules

## Task 4: Character Casting IA Consolidation

- [x] 盘点下游 `officialPack` 引用并分类为 data-contract / reference-selection / prompt-routing / audit-report / UI-copy / tests -> verify: `docs/plans/character-identity-shape-guard-lifecycle/findings.md`
- [x] 用户侧角色卡片状态收敛为 `角色定妆已锁定` / `角色定妆待验收` -> verify: UI/source test no longer shows `官方定妆包已锁定` as a separate badge
- [x] 角色定妆入口收敛为 `查看/验收定妆` or equivalent single entry -> verify: UI/source test does not present `造型九宫格` and `官方定妆包` as two separate user tasks
- [x] modal title 收敛为 `小兽 - 角色定妆` pattern -> verify: UI/source test covers role casting modal title copy
- [x] 内部 `officialPack` 字段继续作为 compatibility/audit authority 使用 -> verify: tests still cover `officialPack.status === 'approved'` and provider source ids
- [x] 新增 helper / selector 使用 product-facing naming, not new `officialPack*` naming -> verify: `getIdentityShapeGuardsForShot` / shared formatter tests
- [x] 下游文案不再把 `official pack` 表达成用户需要理解的独立产物 -> verify: source scan covers StageAssets and StageDirector visible copy

## Task 5: Shared Prompt Consumption

- [x] 将 storyboard-only formatter 升级或替换为 shared guard formatter -> verify: tests import shared formatter from character consistency service
- [x] storyboard prompt 使用 shared guard -> verify: generated storyboard prompt includes `identityShapeGuardVersion`
- [x] keyframe prompt 使用 shared guard -> verify: keyframe prompt test includes guard preserve/avoid facts
- [x] video prompt 使用 shared guard -> verify: video prompt/payload test includes guard preserve/avoid facts and does not claim provider hard-lock
- [x] repair prompt 使用 shared guard -> verify: repair paths reuse storyboard/keyframe request builders with active guard

## Task 6: Audit And Manifest

- [x] storyboard audit 记录 guard version/source/status -> verify: `generationAuditService` targeted test
- [x] keyframe/video audit 或 contract policy 记录 guard version/source/status -> verify: video audit targeted test and stage contract report evidence
- [x] pending-review guard 产生 warning -> verify: audit test covers `identity-shape-guard-pending-review`
- [x] provider request manifest 清楚区分 prompt text enforcement 和 audit metadata -> verify: report/manifest test does not imply separate provider guard field

## Task 7: Product Acceptance

- [x] 运行 targeted tests -> verify: `node --test tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/videoServiceSeedancePayload.test.ts`
- [x] 运行 UTF-8 检查 -> verify: `npm run check:utf8`
- [x] 运行构建 -> verify: `npm run build`
- [x] 必须运行真实生成验收，记录 provider/model、input refs、guard version、artifact path/hash、manual verdict -> verify: `docs/plans/character-identity-shape-guard-lifecycle/progress.md` and acceptance report
- [x] 真实生成验收未完成前不得标记本 change complete -> verify: progress keeps product acceptance as `pending-review`, not complete/pass
