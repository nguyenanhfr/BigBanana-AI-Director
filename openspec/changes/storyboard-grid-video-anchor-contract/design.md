# Storyboard Grid Video Anchor Contract Design

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 已读取 `docs/stacks/frontend-web.md`。
- 本 change 是独立生成链路行为变更，目录为 `openspec/changes/storyboard-grid-video-anchor-contract/`。
- 当前阶段只整理问题、方案和执行计划，不进入产品代码实现。
- 进入实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## Problem Statement

当前 UI 把三个概念放在同一个九宫弹窗中，但底层状态没有统一：

| UI / 状态 | 当前含义 | 问题 |
| --- | --- | --- |
| `videoInputMode = storyboard-grid` | 用户选择九宫视频模式 | 不保证视频请求使用九宫图 |
| `nineGrid.contractPolicy.reviewStatus = approved` | 九宫图通过人工验收 | 不会写入 start keyframe |
| `整图用作首帧` | 把九宫图复制到 start keyframe | 用户没点时，代码可能不认定为九宫视频输入 |
| `startKf.imageUrl === nineGrid.imageUrl` | 当前代码判定九宫视频模式的关键条件 | 易因重新生成九宫、上传首帧、复制首帧、裁剪首帧而失效 |

这次导出的样例状态证明了问题：

```text
videoInputMode = storyboard-grid
nineGrid.contractPolicy.reviewStatus = approved
startKf.visualPrompt = 九宫格分镜全图...
startKf.imageUrl != nineGrid.imageUrl
video audit = frameRoute: start only, identityReference: prompt-only
```

所以用户选择了九宫，但视频生成路径没有把“当前 approved 九宫”作为真实 provider 输入。

另一个同源问题发生在更上游：角色官方定妆图进入九宫分镜时，当前验收标准偏宽。以用户提供的“小兽”官方图为例，角色核心事实是圆球状薄荷绿色毛绒主体、无独立躯干、无长手臂/长腿、只允许极小的爪/脚点缀，且耳朵、绿色大眼、花饰和金色角/发饰等识别点需要稳定。若剧本或分镜文案写入 `身体前倾`、`踮脚走`、`伸出手臂` 这类隐含解剖结构的动作，模型很容易补出官方角色没有的身体。

## Official API Conclusion

本 change 的产品语义按官方 API role 语义定义，不按当前实现的历史 fallback 定义。

已核对本地官方说明：`/Users/zzh/work/project/xima/new-api/docs/seedance-videos-api-spec.md`。

关键结论：

- 官方推荐使用 `content[]` 表达视频输入里的文本和图片 role。
- `reference_image` 用于视觉参考；多张参考图应在 `content[]` 中放多个 image item，每个 item 的 role 都是 `reference_image`。
- Seedance 2.0 路径默认最多按 9 张 reference images 设计，除非账号文档给出不同限制。
- `first_frame` / `last_frame` 模式不能和 `reference_image` 模式混用。
- 一张九宫 contact sheet 只算一张 reference image；如果产品要“九宫是九张图”，就必须发送 9 个独立 `reference_image` item。

因此本 change 的默认产品结论是：

> 九宫视频模式不应把整张九宫图默默当成一张首帧或一张弱参考图；默认应自动将当前 approved 九宫拆成 9 张有序 panel reference images 并发送。整张九宫图作为单图输入只能是兼容 fallback。

同时，九宫能进入视频锚点链路的前提是：角色从官方定妆图到九宫 panel 的身份一致性已经通过更高标准验收。

## Root Cause

### Root Cause 1: 九宫模式依赖 start keyframe 等值判断

`StageDirector` 中多处用类似条件判断九宫模式：

```ts
videoInputMode === 'storyboard-grid' &&
shot.nineGrid?.status === 'completed' &&
shot.nineGrid?.imageUrl &&
startKf?.imageUrl === shot.nineGrid.imageUrl
```

这个条件把两个不同动作耦合在一起：

- 选择九宫视频模式。
- 把九宫整图写入 start keyframe。

但产品 UI 没有说明第二步是第一步的前置条件。

### Root Cause 2: “通过为视频身份锚点”不改变 provider payload

九宫弹窗里的验收按钮只修改 `nineGrid.contractPolicy.reviewStatus`，不会把九宫图写入任何视频输入字段。用户看到“已验收身份锚点”后，合理预期是视频会消费它；当前代码仍可能只消费 start keyframe。

### Root Cause 3: 审计表达和用户心理模型不一致

当前 audit 能记录 `prompt-only`、`start only`、`sourceAssetIds`，但 UI 主流程没有把“九宫已验收但未作为 provider 输入”提前拦住。结果用户是在生成后才从导出或排查里发现视频没有用当前九宫图。

### Root Cause 4: 剧本/分镜把动作写成了外观变化

剧本和分镜应该描述“角色做什么、镜头怎么拍、环境在哪里”，不应该重写“角色长什么样”。但生成 prompt 里如果出现以下表达，模型会把动作解释成新的身体结构：

- `body subtly...`
- `tiptoes`
- `walks on legs`
- `reaches with arms`
- `torso`
- `standing upright`

对“小兽”这种球形无身体角色，应改写为身份安全表达，例如：

- `round plush body edges forward`
- `tiny paws barely peek from the fur`
- `the spherical creature leans as a whole`
- `keeps the same ball-like silhouette`

### Root Cause 5: 九宫验收缺少角色级 hard fail 标准

当前“已验收身份锚点”容易被理解为整张九宫总体可用，但角色到九宫需要按 panel 逐个检查。只要一个关键 panel 把“小兽”画成有独立身体、明显长腿、长手臂或改变装饰，整张九宫就不应进入视频锚点链路。

## Character-To-Storyboard Acceptance

九宫验收必须分两层：

1. `script appearance guard`：生成九宫前，先检查剧本/分镜描述是否擅自改角色形象。
2. `panel identity acceptance`：生成九宫后，逐 panel 检查角色是否仍符合官方定妆图。

### Immutable Role Facts

每个 official role pack 需要形成一组不可被剧本覆盖的形象事实。以“小兽”为例：

- 主体轮廓：圆球状毛绒主体，无独立人形躯干。
- 肢体边界：只能有很小的爪/脚点缀；不得出现长手臂、长腿、明显膝肘或站立人形比例。
- 识别点：薄荷绿色长毛、粉色内耳、绿色大眼、脸颊装饰、白色花饰、金色角/发饰需要稳定。
- 材质和体量：毛绒、柔软、玩偶感；不得变成真实动物、儿童、兽人或穿衣角色。

这些 facts 在九宫 prompt 中应作为 `appearance lock`，优先级高于剧本动作。

### Script Appearance Guard

生成九宫前，应对剧本、shot 描述、panel 描述做一次形象守卫：

- 允许：动作、情绪、视角、景别、镜头运动、位置关系、环境互动。
- 不允许：新增身体结构、改变体型比例、改变五官/装饰、增加衣物、改变材质、把角色拟人化。
- 对暗示解剖结构的动作词进行改写，而不是直接丢弃动作意图。

示例：

| Risky wording | Safer rewrite |
| --- | --- |
| `tiptoes toward the bridge` | `edges toward the bridge while keeping the same round plush silhouette` |
| `body subtly leans forward` | `the spherical plush form leans forward as a whole` |
| `reaches out with one arm` | `one tiny paw peeks from the fur near the mossy rock` |
| `stands beside the bridge` | `rests beside the bridge at the same toy-like scale` |

如果 rewrite 后仍无法保持动作和角色形象兼容，应阻断九宫生成或要求用户修改动作设计。

### Panel Identity Acceptance

九宫生成后，`roleToStoryboardAcceptance` 先给出自动检测结论；`nineGrid.contractPolicy.reviewStatus = approved` 只代表用户已经人工验收当前九宫可作为视频身份锚点：

- 每个含角色的 panel 都必须保持官方角色核心轮廓和识别点。
- 不得出现新增身体、独立躯干、长四肢、人形站姿、服装或物种变化。
- 允许角度变化、遮挡、远近景、轻微挤压和环境接触，但不能改变角色的基本结构。
- 如果远景角色太小导致身份无法判断，该 panel 标记为 `weak / needs review`，作为人工验收提示，不直接硬拦。
- 如果任一核心 panel 失败，自动检测应给出 `rejected` 风险；用户仍可在确认当前视觉结果可接受后人工通过视频身份锚点，contract policy 需保留风险记录。

建议验收输出：

```text
roleToStoryboardAcceptance = {
  status: approved | needs-review | rejected,
  strictness: high,
  checkedAgainst: official-role-pack,
  panelFindings: [
    { panelIndex: 1, status: approved, notes: [] },
    { panelIndex: 3, status: rejected, reasons: ['added-body', 'leg-like-limbs'] }
  ],
  scriptRewriteWarnings: ['tiptoes rewritten to edges forward']
}
```

九宫进入视频阶段以 `nineGrid.contractPolicy.reviewStatus === approved` 为准；`roleToStoryboardAcceptance.status` 是自动风险信号，不能覆盖用户已经完成的人工锚点确认。

九宫预览 UI 只能展示一个主状态：待确认描述、待身份验收、待人工确认或已验收身份锚点。自动角色一致性结论不应作为第二个并列状态长期占据 header；风险只在确认动作和底部提示中辅助决策。定妆重修是可选修复动作，不能替代“通过为视频身份锚点”的主闭环。

## Recommended Architecture

新增一个明确的视频视觉输入解析边界，避免组件里散落条件判断。

建议纯函数名：

```ts
resolveVideoVisualAnchor(shot, selectedModel, projectScriptData)
```

返回统一结构：

```ts
type VideoVisualAnchorMode =
  | 'storyboard-grid-nine-references'
  | 'storyboard-grid-single-reference'
  | 'keyframe-start'
  | 'keyframe-start-end'
  | 'prompt-only'
  | 'blocked';

interface VideoVisualAnchorResolution {
  mode: VideoVisualAnchorMode;
  identityAnchorStatus: 'sent-reviewed-storyboard' | 'sent-reviewed-frame' | 'prompt-only' | 'missing' | 'blocked';
  referenceMode?: 'nine-panel-references' | 'single-grid-reference';
  references: VideoReferenceInput[];
  startImage?: string;
  endImage?: string;
  sourceAssets: Array<{
    id: string;
    role: 'storyboard' | 'storyboard-panel' | 'keyframe';
    panelIndex?: number;
    reviewStatus?: string;
  }>;
  warnings: string[];
  blockers: string[];
}
```

### Routing Rules

#### Rule A: Storyboard Grid Nine-Reference Mode

If:

```text
shot.videoInputMode === 'storyboard-grid'
shot.nineGrid.status === 'completed'
shot.nineGrid.imageUrl exists
shot.nineGrid.contractPolicy.reviewStatus === 'approved'
selected model supports 9 reference_image items
```

Then:

- Derive 9 ordered panel images from the current approved grid, unless 9 stored panel artifacts already exist.
- Send those 9 images as 9 provider `reference_image` items in `content[]`.
- Keep panel order stable: left-to-right, top-to-bottom, 1 through 9.
- Do not require `startKf.imageUrl === shot.nineGrid.imageUrl`.
- Set identity status to `sent-reviewed-storyboard`.
- Source assets should include `shot.nineGrid.id` and 9 derived/stored panel sources with panel indexes.
- Prompt includes panel descriptions and full-screen sequential guardrails.
- Do not show a second confirmation. This is the default behavior after the user has selected storyboard-grid mode and approved the grid.

#### Rule B: Storyboard Grid Pending Review

If grid exists but is not approved, or role-to-storyboard acceptance is not approved:

- Default: block official identity-anchor generation.
- Optional experimental route may be allowed only with explicit UI copy: `九宫未验收，结果需人工复核，不能作为身份锚点 pass`。

#### Rule C: Model Does Not Support Nine Reference Images

If selected model cannot accept 9 `reference_image` items or equivalent storyboard references:

- Do not silently use prompt-only.
- Show a blocker or enter an explicitly labeled compatibility mode.
- Compatibility mode may send the full grid as one `reference_image` only if the provider supports single reference images, but the UI/audit must call it `九宫整图作为单张参考图` / `single-grid-reference`, not 9-image storyboard input.
- Do not use `复制整图到首帧` to describe this compatibility mode. That button/action means keyframe start-frame copy, not single-reference fallback.
- Legacy start-frame fallback can still offer `复制整图到首帧`, but must label it as keyframe compatibility mode.

#### Rule D: Keyframes Mode

If:

```text
shot.videoInputMode !== 'storyboard-grid'
```

Then keep existing start/end frame routing, including model-specific end-frame support.

#### Rule E: Stale Grid/Start Mismatch

If:

```text
startKf.visualPrompt includes 九宫格分镜全图
startKf.imageUrl exists
shot.nineGrid.imageUrl exists
startKf.imageUrl !== shot.nineGrid.imageUrl
```

Then audit should warn:

```text
当前首帧像是旧九宫整图或复制图，但不是当前已验收九宫图。
九宫视频模式将使用当前已验收九宫拆出的 9 张 panel reference；关键帧模式将使用当前首帧。
```

## Provider Capability Boundary

当前代码已经有 Seedance 2.0 official-role payload builder，并支持 `reference_image` role。官方 API 说明支持在 `content[]` 中放多张 `reference_image`：

- `buildSeedanceOfficialVideoPayload()`
- `VideoReferenceInput.role = 'reference_image'`
- 该 builder 禁止混用 `first_frame` / `last_frame` 和 `reference_image`

因此本 change 默认先支持 Xima Doubao Seedance 2.0 路径：

- 默认 storyboard-grid route 使用 9 个 `reference_image` item。
- 不混入 `first_frame` / `last_frame`。
- 不使用 top-level `input_reference` 表达 9 张图，因为它只能表达单张参考图。

其他 provider/model 是否支持等价 storyboard reference 必须通过已有模型配置或真实 API 文档/验收确认；不允许假装支持。

## UI Design

### NineGridPreview

调整文案层级：

- `已验收身份锚点`：表示当前九宫已经通过人工验收，九宫视频模式会自动使用 9 张 panel reference。
- `整图用作首帧`：改成关键帧动作，例如 `复制整图到首帧`，并提示“仅用于首帧关键帧，不是九宫视频模式必需步骤”。
- `裁剪选中格用作首帧`：仍是关键帧动作，不影响当前九宫 9-panel reference route。
- 不增加二次确认弹窗；用户选择九宫模式并验收九宫后，生成视频时默认自动走 9 张参考图。
- 单图参考 fallback 不在 `NineGridPreview` 的首帧按钮上表达；在生成前审计或 `VideoGenerator` 状态中表达为 `九宫整图作为单张参考图`。

### VideoGenerator / ShotWorkbench

九宫视频模式下显示：

- `九宫参考：将使用 9 张分镜图 / 待验收 / 当前模型不支持 / 九宫整图作为单张参考图`
- `角色一致性：已通过 / 待复核 / 未通过`
- 如果进入单图参考 fallback，推荐状态文案为 `当前模型仅支持整图参考，将使用九宫整图作为单张参考图`。
- `provider role: 9 x reference_image` 或可理解的中文映射
- 如果当前 `startKf` 与 `nineGrid` 不同，不显示为错误；只在 audit 中说明二者用途不同。

### Generation Audit

九宫视频模式下，audit summary 应显示：

```text
identityReference = sent-reviewed-storyboard
frameRoute = storyboard nine references
providerPayloadSummary.imageFields = [
  { field: 'reference_image', sourceAssetId: shot.nineGrid.id, panelIndex: 1 },
  ...
  { field: 'reference_image', sourceAssetId: shot.nineGrid.id, panelIndex: 9 }
]
sourceAssetIds includes ng-shot-...
roleToStoryboardAcceptance = approved
```

不能再显示为：

```text
identityReference = prompt-only
frameRoute = start only
sourceAssetIds only includes scene-...-start
```

除非九宫没有 approved、模型不支持，或用户选择的是 keyframes mode。

兼容单图 fallback 下，audit summary 必须显示：

```text
identityReference = sent-reviewed-storyboard
frameRoute = storyboard single reference
referenceMode = single-grid-reference
providerPayloadSummary.imageFields = [{ field: 'reference_image', sourceAssetId: shot.nineGrid.id }]
warnings includes 当前模型未使用 9 张独立分镜图，仅使用九宫整图作为单张参考图
warnings does not mention 复制整图到首帧 unless the payload actually uses first_frame
```

## File Ownership For Implementation

预计实现文件：

- `components/StageDirector/index.tsx`
  - 替换九宫模式判断。
  - 视频生成调用使用新的 visual anchor resolution。
  - contractPolicy source assets 记录九宫 storyboard asset。
  - 九宫进入视频前检查 `roleToStoryboardAcceptance`。

- `components/StageDirector/utils.ts`
  - 新增或承载纯函数类型：`VideoVisualAnchorResolution`、`resolveVideoVisualAnchor()`。
  - 新增确定性 3x3 grid crop/split helper，或接入已有 panel artifact 读取逻辑。
  - 新增或接入 role-to-storyboard acceptance resolver / script appearance guard。
  - 保持 provider 能力判断和 prompt guardrail 组装可测试。

- `services/generationAuditService.ts`
  - 扩展 video audit summary，支持 `storyboard nine references` / `storyboard single reference` / `sent-reviewed-storyboard`。
  - 增加 stale grid/start mismatch warning。
  - 增加角色到九宫验收结果、失败 panel 和剧本改写 warnings。

- `components/StageDirector/NineGridPreview.tsx`
  - 调整按钮文案和解释。
  - 不再暗示“整图用作首帧”是九宫视频的必需前置。
  - 显示角色一致性验收状态和失败原因。

- `components/StageDirector/VideoGenerator.tsx`
  - 展示九宫参考状态。
  - 对 unsupported model 给出 blocker 或明确 fallback。

- `tests/stageDirectorCharacterConsistency.test.ts`
  - 覆盖 UI/handler source contract。

- `tests/generationAuditService.test.ts`
  - 覆盖 audit 输出。

- 可选新增 `tests/videoVisualAnchorRouting.test.ts`
  - 如果将 resolver 抽成纯函数，优先补这个 focused test。

## Risks

- 9 张 `reference_image` 仍是参考图，不是逐帧硬约束；视频模型可能仍会补结构或改变动作细节，真实视频必须人工验收。
- 角色到九宫的自动验收不能完全替代人工复核；高风险角色如“小兽”需要把 `needs-review` 默认视为不可进入正式身份锚点链路。
- 从整张九宫图裁切 9 个 panel 时，必须按当前 grid 的真实排版、边框和间距处理；裁切错位会直接污染参考图。
- 如果 provider 账号实际限制少于 9 张图，必须 blocked 或进入明确兼容 fallback，不能静默丢图。
- `reference_image` 模式不能混用 `first_frame` / `last_frame`；九宫模式和普通首尾帧模式需要保持互斥。
- 如果现有用户已经把九宫整图复制进首帧，新逻辑会优先使用当前九宫 9-panel references；这更符合九宫模式语义，但需要 audit 告知 start/grid 用途变化。
