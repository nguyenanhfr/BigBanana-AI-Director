# Change Tasks: stage-contract-product-solution

## Verification Rules

- `source scan`、`node:test`、`npm run check:utf8`、`npm run build` 只能证明工程路径，没有资格单独证明产品验收通过。
- `source scan` 只能作为防止旧文案/旧路径回归的补充护栏；新增 contract、bundle、routing、lifecycle、runner 行为必须用行为测试覆盖。
- 涉及 storyboard / keyframe / video / scene / prop 真实生成效果的 task，最终验收必须使用 product-equivalent runner。
- product-equivalent runner 可以是 CLI，但只能作为产品链路的薄包装：
  - 必须复用产品同一套 service、asset routing、prompt assembly、provider/model config 和 manifest 写入逻辑。
  - 不得在 runner 里维护独立 prompt、独立 reference image 选择、独立 asset fallback 或独立生成路径。
  - 必须使用真实 provider / model 配置和真实 `.env`。如果真实模型或平台不可用，验收结论只能记录为 `blocked`，不能写成 `pass`。
  - 必须输出真实 artifacts、输入项目/fixture、source asset ids、asset policy、fallback policy、provider/model、失败原因和人工结论。
- 人工验收必须查看 runner 产出的真实 artifacts，并记录 `pass` / `fail` / `blocked`。不能把“代码路径通过”“manifest 字段存在”或“runner 可执行”当作真实验收通过。
- 官方链路验收必须同时检查：
  - 角色、场景、道具 anchors 是否被保留。
  - 分镜/关键帧/视频是否仍保留镜头、动作、构图或运动意义。
  - 是否有 fallback / experimental path 被错误当成 official pass。

## Implementation Gate Rules

全量任务不得作为一次性 implementation unit。只能按 phase 开工，每个 phase 开工前必须再次确认：

- [x] 用户明确授权当前 phase 改代码。
- [x] 当前 phase 的依赖 phase 已完成，或用户明确接受该依赖暂时不阻塞。
- [x] 当前 phase 的预计修改文件仍准确；如需新增文件，先更新 `design.md` 的 phase file ownership。
- [x] 当前 phase 的非目标仍成立，不借机实现后续 phase。
- [x] 当前 phase 的 targeted tests、UTF-8、build、真实 runner 或 blocked 条件已列清。

| Phase | Tasks | Depends on | Phase verify summary |
| --- | --- | --- | --- |
| A | Task 0 + Task 0.5 | OpenSpec review | Legacy paths classified; default image model is Xima GPT Image 2; no storyboard/keyframe/video mainline implementation |
| B | Task 1 + Task 1.6 lifecycle baseline | Phase A | Shared lifecycle/policy helper and behavior tests; no real generated-output pass claimed |
| C | Task 1.5 runner | Phase B schema | Product-equivalent runner path, fixtures, manifest/report schema; mock cannot pass acceptance |
| D | Task 2 | Phase B + Phase C schema | `ShotAssetBundle` role/authority/source metadata and reference budget behavior tests |
| E | Task 3 + storyboard slice of Task 8 | Phase D + runner manifest support | Nine-grid has both identity preservation and shot meaning; missing action/angle is visible |
| F | Task 4 + keyframe slice of Task 8 | Phase D + runner manifest support | Keyframes use ShotPlan and approved assets; missing action is blocked/fallback |
| G | Task 5 + video slice of Task 8 | Phase F | Video uses approved action frames/reviewed keyframes; prompt-only path is experimental/fallback |
| H | Task 6 + Task 7 + remaining Task 8 | Phase B-D and relevant generated-output phases | Scene/prop anchors, docs, final product-equivalent acceptance report |

## Acceptance Fixture And Report Rules

- [x] Create or update fixtures only during Phase C or the phase that first needs them -> verify: `stageContractAcceptanceFixtureService` records fixture id, required assets, expected criteria; acceptance report includes input hash
- [x] Use `xiaoshou-official-character` for role identity acceptance runner fixture -> verify: runner report `.codex-tmp/stage-contract-product-solution/20260428-014136/report.md` records no brown realistic animal, no generic cat shape, required accessories, shot meaning criteria, and real artifacts for manual review
- [ ] Record human visual verdict for `xiaoshou-official-character` artifacts -> status: `pending-review`; requires inspecting `.codex-tmp/stage-contract-product-solution/20260428-014136/01-shot-1-storyboard.png` and `01-shot-1-start-keyframe.png` before writing pass/fail/blocked
- [x] Use `missing-action-asset` for blocked/fallback behavior -> verify: `tests/stageContractAcceptanceManifestService.test.ts` fixture evidence + runner report panel fallback prevent silent official pass
- [x] Use `scene-prop-anchor` for scene/prop acceptance runner fixture -> verify: `.codex-tmp/stage-contract-product-solution/20260428-014803-scene-prop-redraw/report.md` records scene spatial/light anchors and prop shape/material anchors from real model storyboard artifacts
- [ ] Record human visual verdict for `scene-prop-anchor` artifacts -> status: `pending-review`; requires inspecting real storyboard/keyframe artifacts before writing pass/fail/blocked
- [x] Use `model-default-image2` for model default migration -> verify: `tests/ximaDefaultMediaModels.test.ts` covers fresh/reset/current config resolving to Xima `azure/gpt-image-2`
- [x] Write large local artifacts under `.codex-tmp/stage-contract-product-solution/<run-id>/` -> verify: runner output `.codex-tmp/stage-contract-product-solution/20260428-012414/report.md` contains only artifact path/hash/summary, not base64/image/video payloads
- [x] Manifest includes `productPathEvidence`, provider/model, source asset ids, bundle summary, artifact path/hash, fallback policy, manual verdict, blocked reason and next action -> verify: `tests/stageContractAcceptanceManifestService.test.ts` rejects missing required fields; runner report includes all fields

## Runner Path Decision

- [x] Default runner implementation uses product-equivalent Vite/browser runtime when browser/canvas behavior is required -> verify: runner loads product services through Vite SSR and records product path evidence in manifest/report
- [x] Shared adapter is allowed only if UI and runner call the same adapter -> verify: `browserAssetLockedStoryboardService` and `nodeAssetLockedStoryboardService` both call `assetLockedStoryboardCompositionService`
- [x] Existing acceptance scripts may be reused only after removing independent prompt/reference/fallback/provider logic, or else marked historical/debug -> verify: runner no longer defines duplicate compositor and never writes `buildAcceptanceManifest('pass')`

## Task 0: Legacy Correction Cleanup

- [x] 标记 `asset-locked-composite` 为 identity-safe fallback，不作为最终分镜方案 -> verify: `tests/characterCastingAcceptanceFixture.test.ts` 覆盖 runner manifest mode 改为 `asset-locked-fallback`；真实验收报告中 fallback 只能记录为 fallback/debug，不能计入 official storyboard pass
- [x] 降级 `按官方定妆包重修视频` 文案和入口，不再承诺 prompt repair 可保真 -> verify: `tests/stageDirectorCharacterConsistency.test.ts` 覆盖 `VideoGenerator` 显示 `实验性定妆重修视频` 和风险提示；真实视频验收不能通过该 prompt-only path 得出 official pass
- [x] 保留 `source-derived pack`、`CharacterActionAsset`、`completed != approved`、runner/manifest 方向 -> verify: `tests/characterCastingPackGenerationService.test.ts`、`tests/characterActionAssetService.test.ts`、`tests/stageContractService.test.ts` 保持通过；product-equivalent runner manifest 记录属于 Phase C
- [x] 清理 tests 中“存在官方 reference prompt 即身份保真”的断言 -> verify: targeted behavior tests assert asset policy / approved source asset evidence and pending human review; real artifacts remain `pending-review`

## Task 0.5: Default Image Model Alignment

- [x] 将项目默认图片模型切到 `azure/gpt-image-2` -> verify: `tests/ximaDefaultMediaModels.test.ts` asserts image default uses provider `antsk`, endpoint `/v1/images/generations`, API format `openai`
- [x] 同步 `modelConfigService` 和 `modelRegistry` 的默认值，避免两套默认入口不一致 -> verify: `tests/ximaDefaultMediaModels.test.ts` asserts `DEFAULT_CONFIG.imageModel` and `DEFAULT_ACTIVE_MODELS.image` resolve to the same active GPT Image 2 model
- [x] 删除或改造把 `gemini-3-pro-image-preview` 当 legacy image model 回退到 Doubao 的迁移逻辑 -> verify: `tests/ximaDefaultMediaModels.test.ts` confirms Gemini is not in legacy image migration
- [x] 从内置可选图片模型中移除 Xima 不支持的旧 GPT Image 1.5 / Mini 和旧 Doubao Seedream 入口 -> verify: `tests/ximaDefaultMediaModels.test.ts` asserts those ids/options are absent while Gemini remains selectable
- [x] 保留用户显式选择的自定义模型或非默认模型，不因默认切换被静默覆盖 -> verify: image model migration no longer rewrites saved image selections; registry fallback still only replaces missing/disabled active image models
- [x] 将模型配置 UI 文案改为 GPT Image 2 默认、Gemini 可选内置模型 -> verify: `tests/ximaDefaultMediaModels.test.ts` covers current model label and available options
- [x] 用 `.env` 中 rebuild key 重新执行 `/v1/models` 探针 -> verify: HTTP 200, returned model list includes `azure/gpt-image-2`; no API key recorded; no real image generation call made

## Task 1: Contract Metadata And Review Status

- [x] 为 storyboard / keyframe / video 输出增加 asset policy metadata -> verify: `types.ts` adds shared `StageContractPolicyMetadata` on `NineGridData` / `Keyframe` / `VideoInterval`; `tests/stageContractService.test.ts` covers metadata construction
- [x] 为下游产物区分 `completed` 和 identity review status -> verify: `tests/stageContractService.test.ts` asserts `completed` normalizes to `pending-review`, not `approved`
- [x] 记录 source asset ids，包括 character / scene / prop / action assets -> verify: `tests/stageContractService.test.ts` covers `sourceAssetIds` with `character` and `action` roles; scene/prop runner trace remains Phase C/D
- [x] 建立统一 review lifecycle：`draft` / `generated` / `pending-review` / `approved` / `rejected` / `needs-repair` / `fallback` / `experimental` -> verify: `stageContractService` and behavior tests cover completed != approved, fallback/experimental not official pass
- [x] 将 scene / prop 基础契约前置到 metadata，不等到 video 后才补 -> verify: `ShotAssetBundle` carries scene/prop reviewStatus and source versions; keyframe/video `contractPolicy` now passes source assets through `buildStageContractPolicy` using `sourceAssets`
- [x] 旧项目缺少 review status 时迁移为 `pending-review` 或 `unknown`，不能静默当成 `approved` -> verify: `tests/stageContractService.test.ts` covers legacy completed and unknown states
- [x] 建立共享 `stageContractService` 或等价 helper，集中处理 contract normalization、legacy status backfill 和 asset policy -> verify: `characterActionAssetService`、`characterCastingPackService`、tests use `stageContractService`; runner/UI manifest wiring remains Phase C/D
- [x] 避免把大体积 base64 artifacts 写进 acceptance report 或 manifest，只记录 artifact path/hash 和 source ids -> verify: `tests/stageContractService.test.ts` rejects `data:` artifact refs

## Task 1.5: Product-Equivalent Acceptance Runner

- [x] 将真实验收 runner 改为产品链路薄包装 -> verify: runner uses product Vite SSR services for model registry, pack generation, asset routing, panel plans, composition adapter, and manifest writer
- [x] 删除或降级 runner 内独立 prompt、独立 reference selection、独立 fallback 或独立 provider config -> verify: targeted source tests prevent acceptance pass and classify residual asset-lock path as fallback/debug
- [x] 删除或替换 runner 内复制的 canvas compositor；browser-only composition 必须在产品 browser runtime 执行，或 UI/runner 共用同一个 adapter -> verify: `tests/characterCastingAcceptanceFixture.test.ts` asserts runner no longer defines `compositeImage` / `extractFrontCharacterAssetFromPack`
- [x] runner manifest 统一记录 input project/fixture、source asset ids、asset policy、fallback/experimental policy、provider/model、artifacts、manual verdict、blocked reason -> verify: `tests/stageContractAcceptanceManifestService.test.ts` covers manifest schema; existing character casting runner writes `stageContractAcceptance`
- [x] runner manifest 记录 `productPathEvidence`，说明调用了哪些产品 service/config -> verify: `tests/stageContractAcceptanceManifestService.test.ts` covers required evidence and source review against `scripts/accept-character-casting-storyboard.mjs`
- [x] mock provider runner 只能用于工程测试，不能写入真实验收 pass -> verify: `tests/stageContractAcceptanceManifestService.test.ts` rejects mock provider pass and allows `test-only`

## Task 1.6: Test Coverage Baseline

- [x] 为 `stageContractService` 增加 behavior tests：legacy completed asset、pending-review asset、approved asset、fallback output、experimental output -> verify: each lifecycle branch has assertions
- [x] 为 `ShotAssetBundle` builder 增加 behavior tests：角色/动作/场景/道具混合引用、reference budget 溢出、dropReason、缺动作资产、缺场景/道具 review -> verify: `tests/stageDirectorCharacterConsistency.test.ts` covers role/source metadata, reference budget dropReason, missing action assets, and legacy `images[]` compatibility; scene/prop review contract remains Task 6
- [x] 为 product-equivalent runner manifest 增加 schema tests：blocked、generated_pending_review、failed、test-only 四类状态 -> verify: `tests/stageContractAcceptanceManifestService.test.ts` covers blocked, pending-review, fail and test-only; report cannot mark mock or blocked run as pass
- [x] 为 UI task guidance 增加 browser QA checklist 或 component-level tests：缺资产、fallback、experimental、pending-review 均有可见提示 -> verify: `tests/stageDirectorCharacterConsistency.test.ts` covers visible keyframe/video status guidance for `pending-review`, `fallback`, `experimental`, and missing action asset reasons; broader browser QA remains final acceptance

## Task 2: Typed Shot Asset Bundle

- [x] 将内部参考选择从扁平 `images[]` 升级为 `ShotAssetBundle` -> verify: `tests/stageDirectorCharacterConsistency.test.ts` covers character / scene / prop / action roles；runner manifest now writes `shotAssetBundleSummary`
- [x] 保持旧模型接口可接收 `images[]`，但转换时保留 role metadata -> verify: `selectShotReferenceImages()` still returns `images[]` while carrying `assetBundle`; acceptance manifest can replay selected/dropped model-facing references without image payloads
- [x] 每个 reference 记录 role、sourceAssetId、sourceAssetVersion、authority、selected/dropReason -> verify: `ShotAssetBundle preserves reference roles, source ids, budget drop reasons, and missing actions`
- [x] 参考槽位受限时，不让 scene / prop 挤掉 approved character assets -> verify: `ShotAssetBundle` budget test keeps approved action / official pack refs and drops scene / prop with `reference-budget-exceeded`
- [x] 道具图不得被当作角色身份图 -> verify: compatibility selection keeps `propImages` separate from `characterImages`;真实 artifacts 仍需人工确认道具被使用但角色身份未漂移
- [x] scene / prop anchors 参与 storyboard/keyframe reference selection，而不是只在最终验收里检查 -> verify: `ShotAssetBundle` includes scene / prop roles in downstream reference selection and runner manifest summary; detailed scene/prop anchor fields remain Task 6

## Task 3: Storyboard As ShotPlan Plus Asset Composition

- [x] 生成或整理 `ShotPanelPlan`，包含 cameraAngle、shotSize、characterAction、screenPosition、sceneZone、propInteraction -> verify: `tests/stageDirectorCharacterConsistency.test.ts` validates plan fields and fallback reasons；runner writes `<shot>-panel-plans.json` with panel asset mappings
- [x] 改造 `generateAssetLockedStoryboardImage()`，接收 panels / panel plans -> verify: `tests/stageDirectorCharacterConsistency.test.ts` covers UI and runner passing `panelPlans`
- [x] 每个 panel 按 angle/action 选择 approved asset，缺失时记录 fallback -> verify: panel asset mapping tests and runner report record per-panel source asset / fallback reason
- [x] 缺少 angle/action assets 时，不得宣称完成真实多角度/多动作覆盖 -> verify: `.codex-tmp/stage-contract-product-solution/20260428-014136/report.md` records fallback for missing `run, slip, hands-on-hips, walk`
- [x] 背景/场景层与角色/道具资产层分离 -> verify: tests cover scene/character source separation; real redraw runner consumed approved scene/prop references and records anchors for manual review
- [x] 九宫格真实 artifact、manifest 和 report 已产出，且 fallback/missing actions 未被标记为 accepted -> verify: product-equivalent runner produced storyboard + manifest + report with `manualVerdict: pending-review`; fallback/missing actions are not marked accepted
- [ ] 九宫格人工视觉 verdict 已记录，确认“角色不漂移”和“panel 有构图/动作差异” -> status: `pending-review`; requires manual inspection of real storyboard artifacts before pass/fail/blocked

## Task 4: Keyframes Use ShotPlan And Approved Assets

- [x] start/end keyframe 基于 ShotPlan 和 approved assets 生成 -> verify: runner writes `01-shot-1-start-keyframe.png` and `01-shot-1-end-keyframe.png` with `manualVerdict: pending-review`; identity verdict remains human-gated
- [x] 缺动作姿态时提示补动作资产，不静默重画 official character -> verify: missing action tests and real runner report record action fallback instead of official pass
- [x] keyframe 输出进入 identity review，而不是自动 identity approved -> verify: generated keyframes write `contractPolicy.reviewStatus = pending-review`; `tests/stageDirectorCharacterConsistency.test.ts` source guard prevents completed keyframes from being marked approved automatically；真实验收报告仍必须由人工 verdict 决定是否进入 approved
- [ ] keyframe 人工视觉 verdict 已记录 -> status: `pending-review`; requires inspecting start/end keyframes before writing pass/fail/blocked

## Task 5: Video Uses Approved Action Frames

- [x] official character 下，视频输入优先来自 approved action frames / reviewed keyframes -> verify: video routing tests record action/keyframe source policy and block missing actions; product-equivalent real video artifact is intentionally blocked until approved action assets or reviewed keyframes are supplied
- [x] 缺动作资产时主流程提示补齐动作资产 -> verify: `VideoGenerator` receives `missingActionAssetLabels`, disables official video generation, and shows `先补齐动作资产`; `tests/stageDirectorCharacterConsistency.test.ts` covers the UI/source guard；真实 runner 在缺动作资产 fixture 下不得调用 official video generation 产出 pass
- [x] 实验性视频生成作为高级入口，标记可能重绘角色 -> verify: `tests/stageDirectorCharacterConsistency.test.ts` covers experimental UI guidance and `VideoInterval.contractPolicy.fallbackPolicy = experimental` for prompt-only official casting paths；真实 runner report 中 experimental video 只能标记为 experimental/review-required
- [x] video output 记录 `videoCharacterPolicy` 和 review status -> verify: `VideoInterval.contractPolicy` records keyframe/storyboard source asset ids and uses `pending-review` or `experimental`
- [x] 缺少 approved action assets / reviewed keyframes 时，official video artifact 被阻塞而不是生成 fake pass -> verify: no video artifact exists under `.codex-tmp/stage-contract-product-solution/`; runner reports missing `run`, `slip`, `hands-on-hips`, `walk`
- [ ] 真实 official video artifact 人工 verdict 已记录 -> status: `blocked`; requires approved action assets or reviewed keyframes before generation, then manual pass/fail/blocked verdict

## Task 6: Scene And Prop Contracts

- [x] 为 approved scene 记录空间、光线、色调 anchors -> verify: `ShotAssetBundle` scene contract tests and scene-prop runner report record spatialLayout / lighting / colorTone anchors
- [x] 为 approved prop 记录形状、材质、标志细节 anchors -> verify: `ShotAssetBundle` prop contract tests and scene-prop runner report record shape / material / markerDetails anchors
- [x] StageDirector 允许改变镜头位置和交互，但不得把 approved scene / prop 替换成别的对象 -> verify: scene / prop downstream consistency tests and real scene-prop reports keep approved source asset ids with pending manual review
- [ ] scene / prop 人工视觉 verdict 已记录，确认 approved scene / prop 未被替换 -> status: `pending-review`; requires manual inspection of real scene/prop storyboard/keyframe artifacts

## Task 7: Documentation And Acceptance

- [x] 更新 `docs/创作新手指南与最佳实践.md` 中角色、场景、道具和导演工作台的阶段契约说明 -> verify: docs section explains generated vs approved, pending-review, fallback, experimental, and real artifact review
- [x] 定义 acceptance report 格式，包含 artifacts、manifest、manual verdict、blocked reason 和下一步动作 -> verify: `tests/stageContractAcceptanceManifestService.test.ts` covers `renderStageContractAcceptanceReport`; acceptance runner writes `report.md`
- [x] 使用小兽项目执行官方角色链路 product-equivalent runner -> verify: runner produced official pack, storyboard, keyframe artifacts and reports missing action/video as blocked/pending-review
- [ ] 小兽官方角色链路人工验收 verdict 已记录 -> status: `pending-review`; requires manual verdict for no drift and shot meaning
- [x] 使用至少一个场景和一个道具镜头执行 scene / prop anchors product-equivalent runner -> verify: scene-prop runner produced real artifacts and acceptance report records `pending-review` with scene/prop anchors and artifact hashes
- [ ] scene / prop anchors 人工验收 verdict 已记录 -> status: `pending-review`; requires manual verdict for scene/prop preservation
- [x] 运行 targeted tests -> verify: `node --test tests/stageContractAcceptanceManifestService.test.ts tests/stageContractService.test.ts tests/ximaDefaultMediaModels.test.ts tests/characterCastingAcceptanceFixture.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingPackGenerationService.test.ts tests/characterActionAssetService.test.ts tests/characterCastingOfficialPack.test.ts`
- [x] 运行 UTF-8 检查 -> verify: `npm run check:utf8`
- [x] 运行构建 -> verify: `npm run build`

## Task 8: Creator Task Guidance

- [x] 在阶段入口和生成区域显示当前最重要任务、阻塞原因和下一步动作 -> verify: `ShotWorkbench` displays current task/blockers/next action; source test covers visible copy
- [x] 缺角色/场景/道具/动作资产时，按钮状态和提示文案指向补齐动作，而不是静默生成风险结果 -> verify: `ShotWorkbench` + `VideoGenerator` tests cover missing scene/role/prop/action guidance and disabled official video generation
- [x] fallback / experimental / pending-review 状态在 UI 中可见，不能只写入 manifest -> verify: `KeyframeEditor` and `VideoGenerator` show visible contract state badges and next-action copy; `tests/stageDirectorCharacterConsistency.test.ts` covers source presence
