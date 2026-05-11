# Change Tasks: storyboard-official-pack-semantic-correction

## Verification Rules

- source scan、unit test、build 只能证明工程路径，不能证明九宫格产品验收通过。
- 正式 storyboard acceptance 必须查看真实生成图片。
- storyboard canvas asset-lock 是被废弃路径，不能作为 fallback / diagnostic 产品方案继续保留。
- 如果 provider / model / quota 不可用，只能记录 `blocked`，不能写成 `pass`。

## Implementation Gate Rules

本 change 当前只允许文档阶段。进入代码实现前必须确认：

- [x] 用户明确授权当前 phase 改代码。
- [x] 当前 phase 的最小边界、非目标、预计修改文件和验证命令已列清。
- [x] 当前 phase 不借机实现 video acceptance 或 action asset 新层级。
- [x] 如需修改未列文件，先更新 `design.md` 的 File Ownership。

| Phase | Tasks | Depends on | Verify Summary |
| --- | --- | --- | --- |
| A | Task 1 | 用户确认问题方向 | OpenSpec / docs 记录问题、偏差、方案、验收 |
| B0 | Task 2 | Phase A + 用户允许实现前调研 | 可行性排查证明模型路径能同时承载 identity、scene/action 和 panel semantics |
| B | Task 3 | Phase B0 ready + 用户允许实现 | 默认九宫格正式生成改为 model renderer |
| C | Task 4 | Phase B | 清除 storyboard canvas asset-lock 旧代码和正式 runner 入口 |
| D | Task 5 | Phase B-C | 真实九宫格 artifact 和人工 verdict |
| E | Task 6 | Phase B-D | 工程验证与文档收口 |

## Task 1: Document Problem And Acceptance

- [x] 创建 OpenSpec proposal -> verify: explains official pack is identity authority, not storyboard renderer
- [x] 创建 design -> verify: records semantic boundary, current bias, recommended solution, alternatives, file ownership, acceptance
- [x] 创建 tasks -> verify: phased work and verification rules exist
- [x] 创建 spec delta -> verify: requirements forbid canvas asset-lock renderer as formal storyboard
- [x] 创建 docs/plans 记录 -> verify: `docs/plans/storyboard-official-pack-semantic-correction/`

## Task 2: Feasibility Investigation Before Implementation

- [x] 排查 active image model/provider 是否真实支持 storyboard 多参考图、negative prompt、aspect ratio 和 reference pack metadata -> verify: findings/progress records provider payload path from `generateNineGridImage()` to `generateImage()`
- [x] 排查 storyboard reference 预算是否会被 official pack 多图吃满并挤掉 scene/action/prop anchors -> verify: targeted fixture records selected/dropped official, scene, action, and prop references
- [x] 排查 official storyboard lock prompt 是否错误压低 scene/action/camera 语义 -> verify: source finding points to prompt line and corrected wording
- [x] 排查 acceptance runner 是否仍默认 `asset-lock` storyboard mode -> verify: runner source now defaults to model-rendered storyboard path
- [x] 输出 feasibility verdict：`ready` / `blocked` / `needs smaller scope` -> verify: `docs/plans/storyboard-official-pack-semantic-correction/findings.md` and progress record conclusion before product code changes

## Task 3: Correct Default Storyboard Rendering Path

- [x] 写 failing test：official pack locked shot confirming nine-grid panels must call model-rendered storyboard path, not default canvas asset-lock renderer -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts` failed before implementation
- [x] 调整 `components/StageDirector/index.tsx` 的 `handleConfirmNineGridPanels()` 默认分支 -> verify: official lock passes reference images and identity prompt into `generateNineGridImage()` with `renderer: 'model'`
- [x] 修正 repair mode 的行为边界 -> verify: repair mode uses model-rendered `character-pack-repair` prompt and remains pending manual review
- [x] 运行 targeted test -> verify: default official pack nine-grid path uses model render with official identity references

## Task 4: Remove Deprecated Storyboard Canvas Path

- [x] 删除产品代码中的 storyboard `generateAssetLockedStoryboardImage()` 调用和 import -> verify: source test rejects StageDirector storyboard asset-lock call
- [x] 删除 runner 中 storyboard `asset-lock` 作为正式验收路径的默认值和 pass 入口 -> verify: acceptance fixture test expects model-rendered storyboard path
- [x] 删除或改写巩固 storyboard placeholder/canvas renderer 的测试 -> verify: no test asserts storyboard placeholder path as a supported product path
- [x] 如 shared service 同时承载 keyframe composition，只做最小拆分，不扩大到 keyframe 语义 -> verify: keyframe targeted tests still pass

## Task 5: Product Artifact Acceptance

- [x] 用小兽 official pack 重新生成九宫格 -> verify: progress/report records provider/model and artifact path/hash
- [x] 人工检查 storyboard semantics -> verify:旧 artifact 记录 `storyboard semantics missing`
- [x] 人工检查 identity preservation -> verify:旧 artifact 修正为 `identity drift`，不再记录 partial-pass
- [x] 如果失败，记录失败分类：`identity drift` / `storyboard semantics missing` / `artifact contamination` / `provider blocked` -> verify: report uses `manualVerdict: fail|blocked`, not custom pass-like verdict
- [x] 产品等价 runner 重跑 -> verify:`artifacts-deep-fix-v6` records `manualVerdict: blocked` when expired scene/prop references cannot be transported

## Task 6: Final Verification

- [x] 运行 targeted tests -> verify: `node --test tests/characterCastingAcceptanceFixture.test.ts tests/nineGridImageRequest.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts`
- [x] 运行 UTF-8 检查 -> verify: `npm run check:utf8`
- [x] 运行构建 -> verify: `npm run build`
- [x] 更新 progress -> verify: command outputs and artifact verdict recorded
