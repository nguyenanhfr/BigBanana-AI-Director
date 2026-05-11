# Change Design: character-casting-official-pack

## Summary

本 change 将角色官方定妆从 v1 “上传图直接锁定”升级为：

```text
上传/生成角色参考图
  -> 生成并确认角色造型九宫格
  -> 包装为官方角色九宫定妆包
  -> 高保真验收
  -> pack-approved
  -> StageDirector / 分镜 / 关键帧 / 视频主链路
```

新主事实来源是 `character.casting.officialPack`。只有 `officialPack.status === 'approved'` 才代表官方定妆完成。

2026-04-25 纠偏：官方 pack 的主证据不是四张互不一致的 `hero/turnaround/face/silhouette` slot 图，而是一张从上传源图生成的 `turnaroundSheetImage` 九宫定妆图。旧 slot 字段只保留兼容或从九宫图派生，不再作为最终 pack 通过证据。

2026-04-25 二次纠偏：对已经包含多视角的上传图，pack stage 优先走 `source-derived`，用源图像素重排成九宫图，不让图片模型重新设计角色。只有源图无法 source-derived 时，才使用专用 `character-pack-generation` 模型路由。

2026-04-27 三次纠偏：产品 UI 中的官方锁定不得绕过既有“造型九宫格”系统，从上传参考图另行生成一套官方九宫。角色资产主路径应先生成并确认 `character.turnaround.imageUrl`，官方定妆包只是把这张已完成的造型九宫格包装为 `casting.officialPack.turnaroundSheetImage`，再进行高保真验收和锁定。`character-pack-generation` 仅保留给验收 runner 或没有产品侧造型九宫格可复用的受控兜底，不作为产品 UI 默认路径。

## Rejected V1 Approach

v1 路径：

```text
上传图
  -> direct-lock
  -> casting.canonicalImage
  -> referencePackType = character-lock
  -> 分镜
```

失败原因：

- 单张上传图不是可执行的角色定义。
- `referenceImage` 兼容层让“弱参考”和“官方定妆”语义混在一起。
- 分镜 contact sheet 对多 panel 一致性压力更高。
- 缺少角色资产验收门禁，失败延迟到分镜阶段才暴露。
- prompt 强化无法阻止默认模型新增尾巴、改体型和丢标记。

## Product Flow

1. 用户点击 `上传角色标准图`。
2. 系统写入 `casting.sourceImage`。
3. 系统读取上传图尺寸。
4. 用户生成并确认 `character.turnaround.imageUrl` 造型九宫格。
5. 系统将已完成的造型九宫格包装为 `turnaroundSheetImage`，`generationMode = turnaround-derived`。
6. 如果没有已完成的造型九宫格，产品 UI 应提示先完成造型九宫格，而不是直接从上传图生成 official pack。
7. 页面进入 `定妆包待验收`。
8. 用户检查定妆包是否高保真。
9. 通过后点击 `确认并锁定官方定妆包`。
10. 角色进入 `pack-approved`。
11. `StageDirector` 允许该角色进入官方定妆主链路。

禁止新流程：

```text
上传角色标准图 -> 直接进入 StageDirector 官方锁定
```

同样禁止验收 runner 把上传源图复制到 `officialPack.heroImage`、`turnaroundImage`、`faceCloseupImage`、`silhouetteImage` 后直接标记 `approved`。这只是字段兼容夹具，不是产品定义里的官方定妆包生成。

## Data Model

新增 `CharacterOfficialPack`：

```ts
export type CharacterOfficialPackStatus =
  | 'generating'
  | 'review'
  | 'approved'
  | 'rejected'
  | 'repairing'
  | 'failed';

export interface CharacterOfficialPackChecklistItem {
  key: string;
  label: string;
  expected: string;
  status: 'pending' | 'pass' | 'fail';
  notes?: string;
}

export interface CharacterOfficialPack {
  id: string;
  status: CharacterOfficialPackStatus;
  sourceImage: string;
  turnaroundSheetImage?: string;
  generationMode?: 'source-derived' | 'ai-generated' | 'turnaround-derived';
  heroImage?: string;
  turnaroundImage?: string;
  faceCloseupImage?: string;
  silhouetteImage?: string;
  materialSwatchImage?: string;
  identityPrompt?: string;
  negativePrompt?: string;
  fidelityChecklist: CharacterOfficialPackChecklistItem[];
  approvedAt?: number;
  version: number;
}
```

字段职责：

- `sourceImage`：用户上传源图，永远保留。
- `turnaroundSheetImage`：官方九宫定妆包主图，必须由上传源图生成，作为 pack approval 的必要证据。
- `generationMode`：`turnaround-derived` 表示由现有造型九宫格包装得到，`source-derived` 表示由源图裁切/重排得到，`ai-generated` 表示调用图片模型生成。
- `heroImage`：兼容字段，可由九宫定妆包派生；不能单独作为 pack approval 证据。
- `turnaroundImage`：兼容字段，当前可指向 `turnaroundSheetImage`，作为旧链路读取多视角图的桥接字段。
- `faceCloseupImage`：兼容字段，可由九宫定妆包派生；不能单独作为 pack approval 证据。
- `silhouetteImage`：兼容字段，可由九宫定妆包派生；不能单独作为 pack approval 证据。
- `materialSwatchImage`：兼容字段，可由九宫定妆包派生；不能单独作为 pack approval 证据。
- `identityPrompt`：结构化角色身份说明。
- `negativePrompt`：禁止漂移项。
- `fidelityChecklist`：高保真验收清单。

## State Machine

主路径：

```text
empty
  -> source-uploaded
  -> pack-generating
  -> pack-review
  -> pack-approved
```

失败路径：

```text
pack-generating -> pack-failed
pack-review -> repairing -> pack-review
pack-review -> rejected -> source-uploaded
```

只有 `pack-approved` 允许：

- 角色卡显示 `官方定妆包已锁定`
- `StageDirector` 使用官方定妆包
- 显示 `按官方定妆包重修`

## Field Semantics

### `casting.officialPack`

官方定妆主事实来源。

必须：

```ts
isOfficial = character.casting?.officialPack?.status === 'approved'
```

### `casting.canonicalImage`

保留为源图或 hero 指针。不能单独代表官方定妆完成。

### `referenceImage`

保留为旧项目兼容字段。新官方定妆流程不得依赖它判断完成状态。

禁止：

```ts
isOfficial = Boolean(character.referenceImage)
```

### `shapeReferenceImage`

只用于高级外形参考。不得写入 `casting`，不得参与官方定妆包验收。

## StageDirector Reference Priority

进入 `StageDirector` 时：

1. 读取 `casting.officialPack.status`。
2. 只有 `approved` 才显示 `官方定妆包已锁定`。
3. 参考图选择优先级：
   1. `casting.officialPack.turnaroundSheetImage`
   2. `casting.officialPack.turnaroundImage`
   3. `casting.officialPack.heroImage`
   4. `casting.officialPack.faceCloseupImage`
   5. `casting.officialPack.silhouetteImage`
   6. selected character variation
   7. legacy `referenceImage`
   8. scene / prop references

当 reference slot 受限时，必须优先保留 official pack 图，而不是场景图或道具图。

## Prompt Routing

新增官方定妆包 reference pack type：

- `character-pack-generation`
- `character-pack-lock`
- `character-pack-repair`

旧 `character-lock` 只能作为 legacy compatibility，不得用于新 official pack 主链路。

`character-pack-generation` 只用于生成 official pack，必须表达：

- uploaded source image is the single source of truth
- do not redesign, beautify, anthropomorphize, normalize, restyle, or reinterpret the character
- preserve nonstandard squat plush blob body and exact limb count
- do not convert the character into an upright cat mascot, bipedal toy, or generic animal
- output one clean square 3x3 official character turnaround sheet
- no scene, camera, storyboard, cinematic still, text, labels, watermark, or logo

`character-pack-lock` 必须表达：

- references are an approved official character pack
- preserve exact body shape, limb count, face, markings, material, accessories
- no new tails, wings, horns, limbs, clothing, props, markings, or accessories
- pack identity outranks scene variation

`character-pack-repair` 必须表达：

- keep current shot composition and action
- remove invented body parts or accessories
- repair identity back to official pack

## Acceptance Runner Requirements

runner 必须按验收路径分两段执行：

1. Pack stage：读取上传源图，调用真实模型生成官方定妆包产物，写出 pack artifact 和 pack manifest。
2. Pack review stage：对 pack 做高保真验收；未通过时记录 `review`/`rejected` 和 checklist 失败项，并停止进入分镜。
3. Storyboard stage：只读取已通过验收的 generated official pack images，生成真实分镜并记录人工视觉结论。

runner manifest 必须能证明：

- `sourceImage` 来自用户上传图。
- `turnaroundSheetImage` 是 pack stage 生成、重排或包装得到的官方九宫定妆包产物。
- `generationMode` 明确记录 `turnaround-derived`、`source-derived` 或 `ai-generated`。
- `heroImage`、`turnaroundImage`、`faceCloseupImage`、`silhouetteImage` 如果存在，只能是兼容派生图，不能替代 `turnaroundSheetImage`。
- `sourceImage` 不得被计入 generated pack evidence。
- pack image path/checksum 与 storyboard reference path/checksum 可追踪。
- 如果缺少 `turnaroundSheetImage`，或 `turnaroundSheetImage` 等于 `sourceImage`，只能记录为 harness/blocked/fail，不能作为产品验收 pass。

## Review UI

用 `CastingPackReviewModal` 替换 v1 `CastingLockModal`。

Review modal 必须展示：

- source image
- generated 3x3 `turnaroundSheetImage`
- optional compatibility images if present
- fidelity checklist
- regenerate / partial repair actions
- approve action

Approve button 必须在核心 checklist 仍有 `pending` 或 `fail` 时禁用。

## V1 Cleanup

必须删除或改造：

- `direct-lock -> locked` 立即完成路径
- `isCharacterCastingLocked()` 只判断 `casting.status === 'locked'`
- `getCharacterCanonicalImage()` 作为 StageDirector 主链路
- 新流程里的 `referencePackType = character-lock`
- v1 `CastingLockModal`
- `repairCandidates` / 三张候选图作为最终定妆入口
- runner 内部四个独立 slot 的 pack generation loop
- 测试中把 `referenceImage = canonicalImage` 当作成功证据

可以保留但必须降级：

- `casting.canonicalImage`
- `referenceImage`
- `shapeReferenceImage`
- legacy repair 文案和入口

## Acceptance

### Pack Acceptance

- 上传 `xiaoshou.png` 后生成官方定妆包。
- 定妆包必须包含生成的 `turnaroundSheetImage` 九宫定妆图和结构化提示词。
- 核心 checklist 全部通过后才能进入 `pack-approved`。
- 不通过时角色不能进入官方定妆主链路。
- 把上传源图复制成多个 pack slot 的 runner 夹具不得算作 pack acceptance。

### Storyboard Acceptance

- 使用项目根目录 `.env` 中的真实模型 key/channel，用指定剧本和 approved official pack 生成至少 1 个真实分镜图。
- 不允许用 mock key、dry-run、浏览器手工操作或只跑代码路径测试替代最终验收。
- 分镜中不得新增尾巴、长四肢、错误配件或变成普通猫型。
- 多 panel 中角色保持同一体型和脸部结构。
- 输出不得包含水印、文字、logo 或 UI 文本。
- `.env` 缺失、模型 channel 不可用或平台拒绝请求时，最终验收只能记录为 `blocked`，不能记录为 pass。

### Regression Acceptance

- 老项目无 `officialPack` 时仍可按 legacy reference flow 运行。
- 老项目 UI 不显示 `官方定妆包已锁定`。
- 外形参考仍走 `shapeReferenceImage`，不污染 official pack。
- 角色卡、导演工作台、关键帧和视频入口不因新状态机崩溃。

## Open Questions

1. 定妆包生成第一版使用单模型还是允许用户选择高保真模型。
2. 自动 checklist 第一版使用规则/视觉模型辅助，还是只做用户人工确认。
3. 定妆包必须生成多张独立图，还是允许先用一张官方多视角 contact sheet。
4. 未 `pack-approved` 的角色是否禁止进入分镜，还是允许但明确标记风险。
