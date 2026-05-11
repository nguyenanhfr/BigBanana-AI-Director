# Stage Contract Product Solution

## Workflow check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 已读取 `docs/创作新手指南与最佳实践.md`。
- 已读取并承接 `docs/plans/character-casting-offset-acceptance/2026-04-27-stage-contract-drift-root-cause.md` 作为历史排查上下文。
- 已读取 `docs/stacks/frontend-web.md`，后续实现必须按当前 React / TypeScript / Vite / Node `node:test` profile 推进。
- 这是新的增量行为变更，按 workflow 承接到 `openspec/changes/stage-contract-product-solution/`。
- 本轮只补齐 OpenSpec change 的 Implementation Gate 材料，等待 review，不改产品代码。
- 本方案目标：让产品达到新手指南里的“小型剧组”心智，每个阶段职责清楚，前期完成的角色、场景、道具资产在后续真正被使用，降低角色/场景/道具漂移，同时保持创作者操作简单。

## Implementation Gate model

本 change 不允许作为一个单次“大实现”进入编码。Implementation Gate 只能按 phase 通过。

每个 phase 开工前都必须重新确认：

- 当前 phase 是否已经从方案 review 进入实现阶段。
- 用户是否明确授权当前 phase 改代码。
- 当前 phase 的最小边界、非目标、预计修改文件和验证命令。
- 当前 phase 的依赖 phase 是否完成或被显式标记为不阻塞。
- 如果实现中发现边界需要扩大，先更新本 change 文档再继续编码。

全量任务的唯一合法推进方式是下表的 phase gate：

| Phase | 包含任务 | 依赖 | 最小边界 | 明确不做 |
| --- | --- | --- | --- | --- |
| A | Task 0 + Task 0.5 | 当前 OpenSpec review | 降级旧错误纠偏路径；切换默认图片模型到 Xima GPT Image 2 | 不改 storyboard/keyframe/video 主链路 |
| B | Task 1 + Task 1.6 lifecycle baseline | Phase A | 建立 shared contract lifecycle、metadata 和 behavior tests | 不接真实生成 runner，不做视觉产物验收 |
| C | Task 1.5 runner | Phase B 的 manifest/lifecycle schema | 做 product-equivalent runner 薄包装、fixtures 和 report schema | 不用独立 prompt/reference/fallback 自证通过 |
| D | Task 2 | Phase B + Phase C schema | 建立 `ShotAssetBundle` 和 typed reference selection | 不改变 storyboard 视觉输出策略 |
| E | Task 3 + Task 8 storyboard guidance slice | Phase D + runner 可记录 storyboard manifest | 九宫格按 `ShotPanelPlan + approved assets` 表达构图/动作差异 | 不进入 keyframe/video 修复 |
| F | Task 4 + Task 8 keyframe guidance slice | Phase D + Phase C | keyframe 使用 `ShotPlan + approved assets`，缺动作资产时提示 | 不把 keyframe 输出自动 identity approved |
| G | Task 5 + Task 8 video guidance slice | Phase F + approved/reviewed frame metadata | video 默认使用 approved action frames / reviewed keyframes | 不保留 prompt-only repair 作为官方保真路径 |
| H | Task 6 + Task 7 final acceptance/docs | Phase B-D + 需要验收的生成阶段 | 补完整 scene/prop anchors、文档、真实验收报告 | 不把 mock/source scan/build 当产品验收 pass |

### Phase file ownership

Phase A 预计修改：

- `services/modelConfigService.ts`
- `types/model.ts`
- `services/modelRegistry.ts`
- `services/ai/visualService.ts`
- `components/ModelConfig/ModelList.tsx`
- `components/ModelManagerTab.tsx`
- `components/StageDirector/VideoGenerator.tsx`
- `services/browserAssetLockedStoryboardService.ts`
- `scripts/accept-character-casting-storyboard.mjs`
- targeted tests under `tests/`

Phase B 预计修改：

- `types.ts`
- `services/stageContractService.ts` or equivalent new shared helper
- `services/characterConsistencyService.ts`
- `services/characterActionAssetService.ts`
- `services/characterCastingPackService.ts`
- focused lifecycle / metadata tests under `tests/`

Phase C 预计修改：

- `scripts/accept-stage-contract-product-solution.mjs` or replacement acceptance entry
- existing acceptance scripts only for reuse or historical downgrade
- shared manifest/report writer under `services/`
- shared acceptance fixture evidence under `services/`
- shared source-derived pack adapter under `services/`
- shared asset-locked storyboard/keyframe composition adapter under `services/`
- runner manifest schema tests under `tests/`

Phase D 预计修改:

- `services/shotAssetContractService.ts` or equivalent bundle builder
- `services/stageContractService.ts`
- `components/StageDirector/index.tsx`
- bundle/reference selection tests under `tests/`

Phase E 预计修改：

- `services/shotPanelPlanService.ts`
- `services/assetLockedStoryboardCompositionService.ts`
- `services/nodeAssetLockedStoryboardService.ts`
- `services/browserAssetLockedStoryboardService.ts`
- `components/StageDirector/index.tsx`
- `components/StageDirector/NineGridPreview.tsx`
- storyboard acceptance runner path
- storyboard behavior tests and browser QA checklist

Phase F 预计修改：

- `services/browserAssetLockedStoryboardService.ts`
- `components/StageDirector/index.tsx`
- `components/StageDirector/KeyframeEditor.tsx`
- keyframe runner/report path
- keyframe source asset metadata tests

Phase G 预计修改：

- `components/StageDirector/VideoGenerator.tsx`
- `components/StageDirector/utils.ts`
- `services/ai/videoService.ts`
- `services/adapters/videoAdapter.ts`
- `types.ts`
- video routing / missing action state tests

Phase H 预计修改：

- `services/stageContractAcceptanceManifestService.ts`
- `components/StageAssets/*`
- `components/StageDirector/*`
- `docs/创作新手指南与最佳实践.md`
- final acceptance report template in this OpenSpec change
- scene/prop tests and product-equivalent runner fixtures

If implementation discovery shows a listed file is unnecessary, leave it untouched and record why in the final phase summary. If an unlisted file becomes necessary, update this section before editing it.

### Runner decision

默认 runner 路径定为：优先启动产品同源 Vite/browser runtime 执行产品路径。

原因：

- 当前 storyboard/keyframe 合成包含 browser/canvas 行为。
- 直接在 runner 里复制 compositor 会再次制造独立产品定义。
- 只有当 UI 和 runner 同时迁移到同一个共享 adapter 时，才允许抽出平台无关 runner path。

Runner 必须记录 `productPathEvidence`：

- 使用的 product service / adapter 名称。
- 使用的 provider/model config 来源。
- 使用的 asset routing / bundle builder。
- 使用的 manifest writer。
- 如果调用 browser runtime，记录页面入口、触发动作和生成调用证据。

### Acceptance fixtures and reports

后续实现默认使用这些 fixture 类型；具体文件创建属于 Phase C：

- `xiaoshou-official-character`
  - 用于小兽 official pack、storyboard、keyframe、video identity 验收。
- `missing-action-asset`
  - 用于验证缺动作资产时 official path 必须 `blocked` 或 fallback，不得静默 pass。
- `scene-prop-anchor`
  - 至少包含一个 approved scene 和一个 approved prop，用于验证场景/道具 anchors 被下游使用。
- `model-default-image2`
  - 用于 fresh/reset/default migration 的模型默认值验收。

Artifacts 默认写入本地 gitignored 目录：

```text
.codex-tmp/stage-contract-product-solution/<run-id>/
  artifacts/
  manifest.json
  report.md
```

OpenSpec 中只记录可审阅摘要、artifact path/hash、manual verdict 和 blocked reason，不提交大体积图片、视频或 base64。

Manifest minimum schema:

```text
runId
phase
fixtureId
productPathEvidence[]
provider
model
inputProjectHash
sourceAssetIds[]
shotAssetBundleSummary
artifacts[]
  path
  sha256
  mediaType
assetPolicy
fallbackPolicy
manualVerdict: pass | fail | blocked | pending-review | test-only
blockedReason?
nextAction?
```

### Migration decisions

旧数据迁移默认保守：

- 缺少 review status 的 generated/completed assets 迁为 `pending-review` 或 `unknown`，不静默升为 `approved`。
- 旧 `asset-locked-composite` 输出迁为 `fallback` 或 `debug`，不计入 official pass。
- 旧 prompt-only repair 输出迁为 `experimental` 或 `fallback`，不作为身份保真证据。
- 已有用户显式选择的模型不被默认模型切换覆盖。
- 无法判断用户是否显式选择的旧 Doubao 默认值，不做无提示强迁移；如需迁移，必须记录迁移原因并可回退。
- 旧 runner 产物保留为 historical evidence，但不再作为新方案 pass 证据。

### UI guidance placement

任务提示必须落到具体产品界面，不只写 manifest。

默认落点：

- `StageAssets`
  - 角色/场景/道具卡片显示 `待确认`、`已定准`、`需修正`。
  - 缺主要资产时在阶段顶部显示下一步。
- `StageDirector`
  - 生成区顶部显示当前镜头缺少的 angle/action/scene/prop requirements。
  - 九宫格、关键帧、视频按钮旁显示 official / fallback / experimental path。
- `VideoGenerator`
  - 缺 approved action frames 或 reviewed keyframes 时，主按钮进入补资产提示状态。
  - prompt-only repair 入口放到高级/实验路径，文案标注可能重绘角色。
- `ModelConfig`
  - 图片模型默认值显示 rebuild Gemini。
  - Doubao 作为可选内置模型保留，不再显示为当前默认。

UI 文案不展示内部类型名，但必须让创作者知道：当前卡在哪里、为什么卡住、下一步做什么。

## Problem statement

当前问题不是单个模型不听话，而是阶段契约没有落实。

UI 上已经有明确阶段：

- `剧本与故事`
- `角色与场景`
- `导演工作台`
- `成片与导出`
- `提示词管理`

但底层链路里，很多阶段仍然把角色、场景、道具、动作、镜头描述混成 prompt 和 reference images 交给模型重新生成。结果是：

- 前期角色定妆完成，后续分镜/关键帧/视频仍可能重新解释角色。
- 前期场景和道具资产完成，后续镜头仍可能不复用或弱复用。
- prompt 修复只能继续“请求模型不要改”，无法建立硬约束。
- asset-lock 硬修复虽然能阻止角色漂移，但如果只是复制角色图，会破坏分镜和视频的创作意义。

正确目标不是让产品变僵硬，而是：

> 系统替创作者守住已经定准的人、地方、物件；创作者继续决定镜头、动作、节奏、风格取舍。

## Product principles

### 1. 每个阶段只做自己的事

| 阶段 | 产品职责 | 不能偷偷做什么 |
| --- | --- | --- |
| `剧本与故事` | 拆故事、识别角色/场景/道具、生成镜头清单 | 不决定最终角色长相，不生成最终镜头画面 |
| `角色与场景` | 定准角色、场景、道具资产，并完成人工/系统验收 | 不生成镜头叙事，不替导演决定每个镜头 |
| `导演工作台` | 生成镜头 layout、构图、动作阶段、关键帧和视频运动 | 不重新设计已批准角色/场景/道具 |
| `成片与导出` | 预览、打包、下载、查看日志 | 不自动修正资产身份 |
| `提示词管理` | 修正描述和模板 | 不绕过资产验收契约 |

### 2. 区分 immutable assets 和 generative decisions

不可变资产：

- 角色身份：脸、体型、颜色、材质、标志配件、服装结构。
- 场景身份：空间结构、主色调、光线方向、关键环境物。
- 道具身份：形状、颜色、材质、标志细节。

可生成决策：

- 镜头景别、角度、构图。
- 角色在画面中的位置和运动方向。
- 动作阶段，例如准备跑、正在滑倒、站稳后叉腰。
- 背景中的临时细节和氛围补充。
- 视频运动插值、镜头运动、节奏。

### 3. 系统自动兜底，创作者只处理关键确认

新手不应该理解 `ActorContract`、`sourceActionAssetIds`、`referencePackType` 这些内部概念。

UI 应只表达为：

- `角色已定准`
- `场景已定准`
- `道具已定准`
- `这个镜头缺少动作资产，系统建议先补`
- `当前视频可能重绘角色，建议使用官方动作资产生成`

复杂契约放在系统内部、manifest、日志和测试里。

### 4. 任务提示也是产品契约

任务提示不能只是角落里的 loading 文案或日志状态。每个阶段都应把当前最重要的下一步显眼地告诉创作者。

必须显式提示：

- 当前阶段正在做什么。
- 当前能不能进入下一阶段。
- 如果不能，缺少角色、场景、道具、动作资产还是人工确认。
- 当前生成路径是官方链路、fallback 还是 experimental。
- 当前结果需要 review、可继续使用还是应返修。

这些提示不需要暴露内部字段，但必须把阻塞原因和下一步动作讲清楚。

### 5. 不把创作空间锁死

系统锁住的是“已经批准的身份”，不是创作者的导演权。

允许创作者：

- 改镜头动作。
- 改构图和景别。
- 改场景氛围。
- 选择是否补动作资产。
- 对某个镜头明确选择“实验性重绘”，但系统必须提示风险并保留原官方资产。

不允许系统静默：

- 把角色变成另一个物种/体型/材质。
- 把场景换成另一个地点。
- 把关键道具变成别的物件。
- 把生成完成误当作身份通过。

## Target product model

### Asset contracts

内部需要把前期资产沉淀为强类型契约，而不是普通 reference image。

```text
CharacterContract
  sourceImage
  officialPack
  angleAssets
  actionAssets
  immutableIdentityBrief
  sourceAssetIds
  assetPolicy
  reviewStatus
  allowedVariationModes
  approvedAt

SceneContract
  sourceImage / generatedReference
  spatialBrief
  paletteBrief
  lightingBrief
  immutableSceneAnchors
  sourceAssetIds
  assetPolicy
  reviewStatus
  allowedVariationModes
  approvedAt

PropContract
  sourceImage / generatedReference
  shapeBrief
  materialBrief
  immutablePropAnchors
  sourceAssetIds
  assetPolicy
  reviewStatus
  allowedVariationModes
  approvedAt
```

这些 contract 不需要全部在 UI 显示，但下游生成必须按 contract 读取。

### Contract lifecycle

所有角色、场景、道具、动作和下游产物都需要统一生命周期，避免再把“生成完成”误认为“可作为官方资产使用”。

```text
draft
  -> generated
  -> pending-review
  -> approved
  -> rejected / needs-repair

experimental
  -> pending-review
  -> approved-variant / rejected
```

规则：

- `completed` 只能表示任务结束，不表示身份、场景或道具验收通过。
- `approved` 才能进入官方下游链路。
- `fallback` 可以被使用，但不能计入 official pass。
- `experimental` 不能覆盖 official assets，只能另存为变体或等待人工确认。
- 旧项目缺少这些状态时，迁移为 `pending-review` 或 `unknown`，不能静默当成 `approved`。

### Shot plan

导演工作台应先生成 `ShotPlan`，而不是直接生成最终画面。

```text
ShotPlan
  shotId
  characters:
    characterId
    requiredAngle
    requiredAction
    screenPosition
    scale
    occlusion
  scene:
    sceneId
    layoutZone
    lightingUse
  props:
    propId
    screenPosition
    interaction
  camera:
    shotSize
    cameraAngle
    movement
  timing:
    startState
    endState
```

这样导演工作台生成的是“怎么拍”，不是重新定义“谁在演、在哪里演、拿什么道具”。

### Product-equivalent acceptance runner

真实验收 runner 本身是方案的一部分，不是最后补一个脚本。

runner 允许是 CLI，但必须满足：

- 只做产品链路的薄包装。
- 复用产品同一套 service、asset routing、prompt assembly、provider/model config 和 manifest 写入逻辑。
- 不维护独立 prompt、独立 reference image 选择、独立 asset fallback 或独立生成路径。
- 产出真实 artifacts、manifest、provider/model、source asset ids、fallback reason 和人工结论。
- 当真实 provider/model、凭证、额度或平台依赖不可用时，结果只能是 `blocked`。

如果 runner 不能证明自己和产品路径一致，就不能用于产品验收。

默认执行方式：

- runner 启动产品同源 Vite/browser runtime，或调用同一个可被 UI 和 runner 共享的 generation service。
- 不接受 runner 复制一份 canvas compositor、prompt builder、reference selector 或 video routing 逻辑。
- 如果某段逻辑当前只能在浏览器里运行，例如 canvas-based asset composition，优先让 runner 在产品 browser runtime 中执行它；只有在 UI 和 runner 同时迁移到同一个共享 adapter 时，才允许抽出平台无关实现。
- 每个 runner manifest 必须记录 `productPathEvidence`，说明本次调用复用了哪些产品 service 和配置。

### Default image model alignment

默认图片模型需要和当前 Xima 主用图片能力对齐到 `GPT Image 2`：

- provider: `antsk`
- baseUrl: `https://rebuild.xima.ai`
- model id: `azure-gpt-image-2`
- API model: `azure/gpt-image-2`
- endpoint: `/v1/images/generations`
- API format: `openai`
- supported aspect ratios: `16:9`、`9:16`、`1:1`

当前代码里有两套默认入口，后续实现必须同时处理：

- `services/modelConfigService.ts`
  - `DEFAULT_IMAGE_MODEL_NAME` 必须是 `azure/gpt-image-2`。
  - `DEFAULT_CONFIG.imageModel` 必须走 `/v1/images/generations`。
  - `LEGACY_XIMA_IMAGE_MODEL_NAMES` 只能包含旧 Doubao 默认，不得包含 `gemini-3-pro-image-preview`。
- `types/model.ts` / `services/modelRegistry.ts`
  - `BUILTIN_IMAGE_MODELS` 必须新增 `azure-gpt-image-2`，并继续保留 `gemini-3-pro-image-preview` 的 rebuild generateContent endpoint。
  - `DEFAULT_ACTIVE_MODELS.image` 必须是 `azure-gpt-image-2`。
  - `modelRegistry` 的 legacy migration 只能把旧 Doubao 默认迁到当前默认，不得把 Gemini 当旧 image model。

默认推荐方案：

- 新建、重置或缺失图片模型配置时，默认使用 `azure/gpt-image-2`。
- 不静默覆盖用户已经明确选择的自定义模型或非默认内置模型。
- 对旧 localStorage 中的 Xima Doubao 图片默认值迁移到 `azure/gpt-image-2`；保留已选 Gemini 和自定义模型。
- 删除或改造“Gemini 是 legacy image model”的迁移逻辑，避免用户已选 Gemini 被回退到 Doubao。
- 产品真实验收、stage contract runner 和模型配置 UI 都应从同一模型注册/配置事实读取默认图片模型。

联通基线：

- 2026-05-11 已用 `.env` 中 rebuild key 调用 `GET https://rebuild.xima.ai/v1/models`。
- 返回 HTTP 200，当前测试环境模型列表包含 `azure/gpt-image-2`、`gemini-3.1-flash-image-preview`、`azure/gpt-5.4` 和 `xima/doubao-seedance-2-0-*`。
- 本次默认切换不做真实图片生成扣费调用；后续真实生成验收必须记录 endpoint、model、状态和 artifact hash/size，不得输出 API key 或完整 base64 artifact。

### Engineering data flow

阶段契约的数据流要保持一条主链路，避免 UI、runner、测试各走一套。

```text
Approved assets
  │
  ▼
normalizeStageContracts()
  │
  ├─ character / scene / prop / action contracts
  ├─ review lifecycle normalization
  └─ legacy status backfill
  │
  ▼
buildShotAssetBundle(shot, contracts, referenceBudget)
  │
  ├─ typed references with role + sourceAssetId
  ├─ dropped references + reason
  ├─ missing angle/action/scene/prop requirements
  └─ fallback / experimental policy
  │
  ▼
StageDirector product generation path
  │
  ├─ storyboard: ShotPanelPlan + approved assets
  ├─ keyframe: ShotPlan + approved assets
  └─ video: approved action frames / reviewed keyframes
  │
  ▼
manifest + UI guidance + human verdict
```

`normalizeStageContracts()` 和 `buildShotAssetBundle()` 应作为共享工程边界。UI、runner、tests 都调用同一实现，不各自拼引用数组。

### ShotAssetBundle minimum schema

`ShotAssetBundle` 至少需要表达：

```text
ShotAssetBundle
  shotId
  references[]
    role: character | action | scene | prop | continuity | fallback
    sourceAssetId
    sourceAssetVersion
    imageRef
    authority: approved | pending-review | fallback | experimental
    requiredFor: identity | action | scene-anchor | prop-anchor | continuity
    selected: true | false
    dropReason?
  missingRequirements[]
    type: angle | action | scene | prop | review
    sourceId
    nextAction
  policies
    characterAssetPolicy
    sceneAssetPolicy
    propAssetPolicy
    actionAssetPolicy
```

说明：

- `images[]` 仍可作为 model-facing adapter 输出，但不能成为唯一事实来源。
- reference budget 必须先按 role/authority 排序，再生成 `images[]`。
- manifest 记录 `sourceAssetId`、role、policy、dropReason 和 artifact path/hash，不直接把大体积 base64 artifact 塞进报告。

## Stage-by-stage solution

## Stage 1: 剧本与故事

### Product definition

职责：

- 把故事拆成角色、场景、道具、镜头。
- 给每个对象生成初始描述。
- 标记哪些对象是主资产、哪些只是临时对象。

产物：

- `characters[]`
- `scenes[]`
- `props[]`
- `shots[]`

约束：

- 这里的视觉描述只是初稿，不是定稿。
- 不允许把剧本阶段的描述直接当作官方定妆标准。

### UX

对创作者保持简单：

- 生成后提示：`下一步请定准主角、主要场景和关键道具。`
- 对缺信息的对象显示轻提示：`描述偏抽象，后续可能不稳定。`

系统自动：

- 识别主角、核心场景、关键道具。
- 给这些对象标记 `needsAssetApproval = true`。

## Stage 2: 角色与场景

### Product definition

职责：

- 把剧本里的角色、场景、道具从“文字描述”变成“可复用资产”。
- 资产通过后，后续阶段必须使用它们。

角色资产：

- 官方定妆图 / 九宫定妆包。
- 多角度资产。
- 动作资产，例如 `run`、`slip`、`walk`、`hands-on-hips`、`close-up`、`neutral`。

场景资产：

- 场景参考图。
- 空间结构说明。
- 色调、光线、时间、天气。

道具资产：

- 道具参考图。
- 形状、材质、颜色和关键细节。

### Core behavior

角色：

- 上传或生成角色后，系统自动生成定妆说明和九宫定妆包。
- 用户只需要做一次高保真验收：`通过 / 需要修正 / 重新生成`。
- 通过后，角色进入 `official approved`。
- 后续所有镜头默认不得重新设计角色。

场景：

- 场景参考图通过后，记录空间和光线 anchors。
- 后续镜头可以改变镜头角度、景别和局部布景，但不能把地点变成另一个场景。

道具：

- 关键道具通过后，记录 prop anchors。
- 后续镜头可以改变道具位置和使用方式，但不能变形为其他物件。

动作资产：

- 系统不要求新手一开始补全所有动作。
- 当某个镜头需要特定动作时，系统再提示：`这个镜头需要“滑倒”动作资产，建议先生成并确认。`
- 生成动作资产后进入 review，通过后该动作可复用。
- 如果缺少某个角度或动作资产，系统不能把当前有限资产伪装成完整多角度/多动作通过。只能：
  - 提示补齐资产。
  - 使用 fallback 占位并明确标记。
  - 进入 experimental path 并等待人工确认。

### UX

主界面不要堆复杂字段。只显示：

- `主角定妆：已通过 / 待确认 / 需修正`
- `主要场景：已通过 / 待确认`
- `关键道具：已通过 / 待确认`
- `动作资产：按镜头需要自动补齐`

高级信息放到展开区：

- 定妆图来源。
- 使用了哪些角度资产。
- 哪些动作资产已批准。
- 哪些镜头会用到这些动作资产。

## Stage 3: 导演工作台

### Product definition

职责：

- 决定每个镜头怎么拍。
- 使用已批准角色、场景、道具资产。
- 生成九宫分镜、关键帧、视频。

不能做：

- 不能重新设计已 approved 的角色。
- 不能把 approved 场景换成另一个场景。
- 不能把 approved 道具改成另一个物件。

### Three-layer generation

导演工作台生成画面时分三层：

1. `ShotPlan layer`
   - 生成镜头构图、角色站位、动作阶段、道具互动、场景区域。
2. `Background / scene layer`
   - 根据 approved scene contract 生成或选择背景。
   - 可以生成光线和氛围，但必须保留场景 anchors。
3. `Asset composition layer`
   - 角色来自 approved angle/action assets。
   - 道具来自 approved prop assets。
   - 合成时按 ShotPlan 放置、缩放、裁切、遮挡。

### 九宫格分镜

目标：

- 九宫格不是“重新画 9 个角色”。
- 也不是“复制同一张定妆图 9 次”。
- 它是“9 个镜头/动作阶段的布局预览”。
- 如果当前只有正面定妆资产，九宫格可以先表达构图、位置、背景和道具关系，但不能宣称已经完成真实多角度/多动作资产覆盖。

行为：

- 每个 panel 生成 `ShotPanelPlan`：
  - `cameraAngle`
  - `shotSize`
  - `characterAction`
  - `screenPosition`
  - `sceneZone`
  - `propInteraction`
- 角色选择：
  - 有 approved action asset：优先使用。
  - 没有动作资产：使用 official angle asset fallback。
  - fallback 时 UI 显示：`动作资产不足，当前使用定妆角度占位。`
- 场景选择：
  - 使用 approved scene contract 的空间/光线 anchors。
  - 允许生成局部背景变化。
- 道具选择：
  - 使用 approved prop contract。
  - 道具缺失时提示，不静默生成另一个物件。

九宫格验收需要分层判断：

- `identity`: 角色是否仍是同一个 approved character。
- `shot meaning`: panel 是否有构图、位置、动作阶段、场景或道具互动差异。
- `asset coverage`: 差异来自 approved angle/action assets、composition fallback 还是 experimental redraw。
- `creator next action`: 缺 angle/action assets 时是否给出明确补齐任务。

不能只因为角色没漂移就判定 storyboard pass；也不能只因为 panel 有差异但角色漂移就判定 pass。

### 关键帧

目标：

- 关键帧是镜头开始/结束状态，不是重新定妆。

行为：

- start / end keyframe 都应基于 `ShotPlan + approved assets`。
- 如果需要新动作姿态，先生成 action asset 并 review。
- 允许用户在关键帧 prompt 中改情绪、构图、环境，但不能覆盖 asset contract。

### 视频

目标：

- 视频生成负责运动和过渡，不负责重新设计角色、场景、道具。

行为：

- official character 下，视频默认使用 approved action frames / keyframes。
- 缺动作资产时，主流程提示先补动作资产。
- 允许实验性视频生成，但必须明确标注：
  - `可能重绘角色`
  - `不会覆盖官方结果`
  - `生成后需要人工确认`
- 视频输出默认进入 `待确认`，不是直接 `完成可交付`。

## Stage 4: 成片与导出

### Product definition

职责：

- 汇总已通过或用户确认可用的视频片段。
- 显示每个片段的资产一致性状态。
- 导出成片和素材包。

行为：

- 导出前显示轻量检查：
  - `角色一致性：通过 / 有风险`
  - `场景一致性：通过 / 有风险`
  - `道具一致性：通过 / 有风险`
- 不阻塞所有导出，但风险片段要清楚标记。
- 下载素材包时包含 approved assets 和 render manifest，方便外部剪辑追踪来源。

## Stage 5: 提示词管理

### Product definition

职责：

- 修正描述。
- 修正模板。
- 管理失败原因。

不能做：

- 不能让模板覆盖 official asset contract。
- 不能通过 prompt 把 approved 角色改成另一个角色。

UX：

- 新手默认不需要进入提示词管理。
- 在具体阶段提供“修改这个对象描述”的入口。
- 高级用户可在提示词管理里调整模板，但系统展示影响范围。

## UX model for creators

### Default new-user path

对齐 `创作新手指南与最佳实践.md` 的最小路径：

1. 输入短故事。
2. 生成分镜脚本。
3. 检查角色、场景、镜头。
4. 进入角色与场景。
5. 定准主角。
6. 定准主要场景。
7. 定准关键道具。
8. 进入导演工作台。
9. 选择 1 个关键镜头。
10. 生成九宫分镜。
11. 缺动作资产时按提示补齐。
12. 确认关键帧。
13. 生成视频。
14. 满意后批量推进。

### What the user sees

不要让用户看到复杂 contract 名词。

显示：

- `主角已定准，后续镜头会优先保持。`
- `这个镜头需要“滑倒”动作，建议先补动作资产。`
- `道具“旧信封”已锁定，后续镜头会保持外观。`
- `当前视频是实验生成，可能改动角色，请确认后再用于成片。`

### What the system does automatically

系统应自动：

- 判断镜头需要哪些角色动作。
- 判断是否缺少 approved action assets。
- 优先选择 approved 角色/场景/道具资产。
- 在 prompt 中注入对应 contract，但不只依赖 prompt。
- 在 manifest 中记录每个输出用了哪些资产。
- 对输出标记 `待确认 / 已确认 / 有风险`。

## Creator control model

为了不太僵硬，提供三个模式：

### 1. 稳定模式（默认）

适合新手和官方定妆项目。

- 已批准角色/场景/道具不可重设计。
- 缺动作资产时提示补齐。
- 输出默认需要确认。

### 2. 创作模式

适合想快速探索画面的人。

- 可以允许局部风格变化。
- 角色/场景/道具仍保留核心 anchors。
- 系统标记为 `creative-variation`，不覆盖 official assets。

### 3. 实验模式

适合高级用户。

- 可以直接用模型重绘。
- UI 明确提示可能漂移。
- 输出不进入官方链路，除非用户单独确认并另存为变体。

默认只暴露稳定模式和少量创作模式入口。实验模式放到高级折叠区。

## Implementation phases

### Phase 0: legacy correction cleanup and migration

目标：先把之前产品纠偏中偏掉的方案分清楚，避免新阶段契约叠在旧错误路径上。

这一步不是删除所有旧工作，而是做保留、降级、改造和清理判定。

#### Keep

保留这些方向：

- `source-derived pack`
  - 多视角源图可以直接派生官方 pack。
  - 价值：避免 pack 阶段模型重画角色。
- `CharacterActionAsset`
  - 动作资产模型、动作 key 推断、approved action asset 选择方向正确。
  - 价值：后续九宫格、关键帧、视频都需要动作资产契约。
- `completed != approved` review 语义
  - `completed` 只代表生成结束。
  - `approved` 才代表可作为官方资产进入下游。
- 真实验收 runner / manifest
  - 继续作为验收工具，但必须和产品路径一致。
  - runner 只能作为产品链路的薄包装，复用同一套 service、asset routing、prompt assembly、provider/model config 和 manifest 写入逻辑。
  - 不允许 runner 自己维护独立 prompt、独立 reference image 选择、独立 asset fallback 或独立生成路径。
  - manifest 需要从“记录生成结果”升级到“记录 source assets、asset policy、fallback、真实 artifacts 和人工结论”。

#### Downgrade or refactor

这些不能作为最终产品方案，只能降级或改造：

- `asset-locked-composite`
  - 不能作为最终分镜方案。
  - 可保留为 identity-safe fallback、调试模式或缺动作资产时的临时占位。
  - 必须明确标记 `fallback`，不能伪装成完整分镜。
- `generateAssetLockedStoryboardImage()`
  - 当前只裁左上正面 cell 并复制到所有格。
  - 需要改成 panel-aware composition：按 panel plan 选择 angle/action asset，按 layout 放置。
- `generateAssetLockedKeyframeImage()`
  - 当前偏静态合成。
  - 需要接入 ShotPlan、角度资产、动作资产和 scene/prop contract。
- `按官方定妆包重修视频`
  - 当前文案和行为会暗示 prompt repair 能保证视频身份。
  - 需要降级为实验/风险入口，默认主路径改为 approved action frames。

#### Remove or stop using as primary path

这些路径不应再作为主方案：

- 单纯堆 `character-pack-lock` / `character-pack-repair` prompt 来解决身份漂移。
- 把 `reference images[]` 的数组顺序当成资产权限。
- 把 `generated` / `completed` 当成 `approved` / `locked`。
- 让视频直接使用普通 keyframe 或 storyboard grid 并承诺“官方定妆保真”。
- 任何 UI 文案暗示“生成完成即可进入下游官方链路”。

#### Migration checks

Phase 0 完成时需要确认：

- 旧代码中所有 `asset-locked` 结果都有 fallback / policy 记录。
- 旧 video repair 文案不再承诺可保真。
- 旧 prompt repair 仍可作为 fallback，但不再是默认主路径。
- `docs/plans` 中的旧验收结论区分：
  - `model-redraw fail`
  - `asset-lock fallback`
  - `contract-based target`
- tests 不再把“存在官方 reference prompt”当作身份保真通过证据。

### Phase 0.5: default image model alignment

目标：把项目默认图片模型切到 Xima 的 `azure/gpt-image-2`，并保留 Gemini 图片模型作为可选内置模型。

Scope:

- `services/modelConfigService.ts`
- `types/model.ts`
- `services/modelRegistry.ts`
- model config UI 相关测试
- provider connectivity verification

Deliverables:

- `DEFAULT_CONFIG.imageModel` 和 registry `DEFAULT_ACTIVE_MODELS.image` 默认使用 `azure/gpt-image-2` / `azure-gpt-image-2`。
- 默认 endpoint 使用 `/v1/images/generations`。
- `gemini-3-pro-image-preview` 不再被 legacy image migration 回退到 Doubao。
- 已有显式用户选择不被静默覆盖。
- 文案从旧默认调整为“GPT Image 2 当前默认”；Gemini 3 Pro Image 保留为可选内置模型。

Verify:

- `.env` rebuild key 的 `/v1/models` 探针能列出 `azure/gpt-image-2`，并记录不含密钥的结果。
- fresh/reset config 的图片模型是 `azure/gpt-image-2`。
- 已选 Gemini 的旧配置不会被迁回 Doubao。
- 已选自定义模型或显式非默认模型不会被默认值切换覆盖。
- model config UI 的当前使用状态和内部 registry/config 默认值一致。

### Phase 1: contract semantics and metadata

目标：先把状态语义立住。

Scope:

- `types.ts`
- `services/characterConsistencyService.ts`
- `services/characterActionAssetService.ts`
- `services/stageContractService.ts` or equivalent shared contract helper
- focused `node:test`

Deliverables:

- 为 keyframe / storyboard / video 输出增加：
  - `characterAssetPolicy`
  - `sceneAssetPolicy`
  - `propAssetPolicy`
  - `characterReviewStatus`
  - `sourceAssetIds`
- 建立统一 review lifecycle：
  - `draft`
  - `generated`
  - `pending-review`
  - `approved`
  - `rejected`
  - `needs-repair`
  - `experimental`
  - `fallback`
- 场景和道具基础契约必须在这一阶段进入 metadata，不能等到视频之后才补。
- 建立共享 contract normalization helper，集中处理 legacy status、`completed != approved`、fallback/experimental policy。
- 保留旧字段兼容，不大改 UI。

Verify:

- approved official assets 会被记录为 source assets。
- `completed` 不再被测试当作 identity approved。
- 缺动作资产可被检测。
- 旧项目缺失 review 状态时，不会被静默当成 `approved`。
- UI、runner、tests 使用同一个 contract normalization helper。

### Phase 1.5: product-equivalent acceptance runner

目标：先把真实验收工具做成产品路径的薄包装，避免后续每个 phase 都用独立 runner 自证通过。

Scope:

- acceptance runner scripts
- product generation services
- manifest writer
- provider/model config loading
- Vite/browser runtime or shared generation adapter

Deliverables:

- runner 通过产品同源 service 调用 storyboard / keyframe / video / scene / prop 生成。
- runner 不持有独立 prompt、独立 reference image 选择、独立 fallback 或独立 provider config。
- runner 不复制产品 canvas compositor；browser-only logic 在产品 browser runtime 中执行，或 UI/runner 同时迁移到同一共享 adapter。
- runner manifest 记录：
  - input project / fixture
  - source asset ids
  - asset policy
  - fallback / experimental policy
  - provider / model
  - output artifacts
  - artifact path/hash instead of embedded base64 payloads
  - productPathEvidence
  - manual verdict
  - blocked reason

Verify:

- code review 和 targeted tests 能追溯 runner 调用产品路径。
- mock provider 只能用于工程测试，不能产出产品验收 pass。
- 真实 provider/model 不可用时，runner 记录 `blocked`。
- runner manifest 不写入大体积 base64 artifacts，只写 artifact path/hash 和必要 metadata。

### Phase 2: asset selection becomes typed, not flat images

目标：不同资产带着角色/场景/道具身份和权限进入下游。

Scope:

- `services/characterConsistencyService.ts`
- 新增或拆分 `services/shotAssetContractService.ts`
- shared `ShotAssetBundle` builder
- `components/StageDirector/index.tsx`

Deliverables:

- 从 `images[]` 升级为内部 `ShotAssetBundle`：
  - `characterContracts`
  - `sceneContracts`
  - `propContracts`
  - `actionAssets`
  - `fallbacks`
- 每个 reference 必须带 role、sourceAssetId、sourceAssetVersion、authority、selected/dropReason。
- 仍可向旧模型接口转换为 `images[]`，但转换时保留 metadata。
- scene / prop anchors 在这一阶段参与 reference selection，不只是后期验收项。

Verify:

- 场景图不会挤掉角色定妆图。
- 道具图不会被当作角色身份图。
- manifest 记录每张图的 role。
- downstream generation 能追溯 scene / prop source asset ids。
- reference budget tests 覆盖 selected/dropped/dropReason。

### Phase 3: storyboard becomes layout + asset composition

目标：解决“既不能漂移，也不能复制到无意义”的问题。

Scope:

- `services/browserAssetLockedStoryboardService.ts`
- `components/StageDirector/index.tsx`
- `scripts/accept-character-casting-storyboard.mjs`
- tests

Deliverables:

- `generateAssetLockedStoryboardImage()` 接收 panels / panel plans。
- 每个 panel 根据 `cameraAngle` 和 `characterAction` 选择 angle/action asset。
- 背景/场景层独立生成或合成。
- 每个 panel 记录 fallback。

Verify:

- 九宫图每格有不同构图或动作阶段。
- 角色像素来自 approved assets。
- 缺动作资产时 UI 和 manifest 明确提示。

### Phase 4: keyframes use shot plan + approved assets

目标：关键帧表达起止状态，但不重新定妆。

Scope:

- `components/StageDirector/index.tsx`
- `services/browserAssetLockedStoryboardService.ts`
- tests

Deliverables:

- start/end keyframe 使用 shot plan。
- 如果动作姿态缺失，提示补动作资产。
- 允许环境和构图生成，角色/道具不重画。

Verify:

- keyframe 不再默认 `model-redraw` official character。
- keyframe manifest 记录 source assets。

### Phase 5: video uses approved action frames

目标：视频阶段解决角色变样。

Scope:

- `components/StageDirector/index.tsx`
- `components/StageDirector/VideoGenerator.tsx`
- `components/StageDirector/utils.ts`
- `types.ts`
- tests

Deliverables:

- official character 下，视频优先使用 approved action frames。
- 缺动作资产时主按钮进入 `缺少动作资产` 状态。
- 实验性视频生成降级为高级入口。
- 视频输出进入 identity review 状态。

Verify:

- 有 approved action assets 时，video inputs 来自这些 assets。
- 没有 action assets 时，不静默生成会重绘角色的视频。
- 视频输出不能直接变成 identity approved。

### Phase 6: scene and prop contracts

目标：在 Phase 1 / Phase 2 已有基础契约之上，把场景和道具能力补完整，而不是到这里才开始使用场景和道具。

Scope:

- `types.ts`
- scene / prop reference selection services
- `components/StageAssets`
- `components/StageDirector`
- tests

Deliverables:

- 场景 approved 后，下游保留空间、光线、色调 anchors。
- 道具 approved 后，下游保留形状、材质、标志细节。
- 镜头可以改变位置和交互，不可把资产变成别的对象。

Verify:

- approved scene 在多镜头中不会被替换成完全不同场景。
- approved prop 在关键镜头中不会丢失或变形成别的物件。

## Non-goals

- 不做“一键全自动完整大片”的大重构。
- 不要求新手一开始补全所有动作资产。
- 不把所有生成都变成静态贴图。
- 不禁止高级用户实验性重绘，但必须清楚标记风险。
- 不把 prompt 管理变成主流程必经步骤。
- 不把旧纠偏里的 prompt repair 或 asset-copy fallback 包装成最终产品定义。

## Acceptance criteria

产品层：

- 新手仍能按最佳实践最小路径跑通。
- 角色、场景、道具资产通过后，后续默认会使用它们。
- 缺动作资产时，系统给出下一步，不让用户自己猜。
- 分镜仍有构图、动作、节奏意义。
- 视频不再默认把 official character 交给模型重新设计。

工程层：

- 下游产物记录 source asset ids 和 asset policy。
- `completed` 与 `approved` 不再混用。
- reference image role 不再只靠数组顺序表达。
- tests 覆盖角色、场景、道具、动作资产的选择和 fallback。
- tests、source scan、build 只作为工程验证，不作为产品验收通过证据。

验收层：

- 真实验收使用 product-equivalent runner：
  - runner 可以是 CLI，但必须复用产品同一套 service、asset routing、prompt assembly、provider/model config 和 manifest 写入逻辑。
  - runner 不得有独立 prompt、独立 reference selection、独立 asset fallback 或独立生成路径。
  - 使用真实 provider/model 和真实 `.env`；模型或平台不可用时只记录 `blocked`，不得记录 `pass`。
  - 每次验收必须输出真实 artifacts、manifest、source asset ids、asset policy、fallback policy 和人工 `pass` / `fail` / `blocked` 结论。
- 不接受以下内容作为最终产品验收通过：
  - 只跑单元测试。
  - 只看 source scan。
  - 只检查 manifest 字段存在。
  - 只跑 mock runner。
  - runner 通过独立生成路径绕过产品链路。
- 使用小兽项目重新验收：
  - official pack 通过。
  - 九宫分镜不同 panel 有可见构图/动作差异。
  - 角色不漂移。
  - 视频使用 approved action frames，不变成棕色写实动物。
- 使用至少一个场景和一个道具镜头验收：
  - 场景空间/光线 anchors 被保留。
  - 道具外观没有被替换。

## Recommendation

默认推荐按 Phase 0 -> Phase 5 推进，Phase 6 并行补完整场景/道具能力，但不要等 Phase 6 才让场景/道具进入下游。场景/道具的基础 metadata、source asset ids 和 reference role 必须在 Phase 1 / Phase 2 前置。

最小有效路径：

1. 先清理旧纠偏偏差，明确哪些保留、哪些降级、哪些停止作为主路径。
2. 再立 metadata、review lifecycle 和角色/场景/道具基础契约。
3. 再把 product-equivalent runner 做成产品链路薄包装。
4. 再让导演工作台消费 typed asset bundle。
5. 再修九宫格为 layout + asset composition。
6. 再修 keyframe。
7. 最后修 video action frame path，并并行补完整 scene / prop contract 体验。

这样既能解决角色漂移，又不会把产品变成僵硬的工程工具。创作者看到的仍然是“把人、地方、物件定准，再逐镜头创作”；系统内部负责守住已经定准的内容。
