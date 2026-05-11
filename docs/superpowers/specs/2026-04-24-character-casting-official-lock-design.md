# 角色官方定妆包生成与验收设计

> Migration note: this legacy `docs/superpowers` design has been converted to the current workflow under `openspec/changes/character-casting-official-pack/`. Keep this file as historical design context; use the OpenSpec change as the implementation-facing source of truth.

## Summary

本设计从 v1 的“上传图直接官方锁定”升级为 **“上传图先生成官方角色定妆包，定妆包验收通过后再进入分镜/关键帧/视频主链路”**。

真实验收已经证明：仅把上传图写入 `casting.canonicalImage`，再通过 `referencePackType = character-lock` 和 prompt 强化传入分镜生成，仍不足以保证角色不偏移。以“小兽”测试为例，默认可用图片模型虽然保留了浅绿色毛绒、大绿眼、粉脚掌、头花和金环等局部特征，但仍把原始圆滚团子体型生成成普通猫型角色，新增尾巴、拉长四肢，并丢失部分脸部标记。这说明 v1 方案的关键假设失败了。

新的核心原则是：

1. 用户上传的正式角色图是 **源标准**，不是直接进入分镜的唯一参考图。
2. 系统必须先基于源标准生成 BigBanana 官方角色定妆包。
3. 定妆包必须经过高保真验收门禁；未通过不得进入 `StageDirector` 主流程。
4. 后续分镜、关键帧、视频和漂移重修都必须引用已批准的官方定妆包，而不是弱兼容字段 `referenceImage`。
5. v1 中“上传后直接锁定并进入分镜”的代码路径需要清理或降级为内部过渡逻辑。

## Problem

### User-facing Problem

用户上传正式角色图时，期望后续分镜中的角色保持同一个具体角色：

- 圆滚团子体型不能变成长腿猫型
- 浅绿色毛绒材质不能变成普通皮毛或其他材质
- 大绿色眼睛、粉色脸颊、粉色脚掌、白色头花、金色耳环等关键标识不能丢失
- 不应新增上传图中没有的尾巴、翅膀、衣服、道具或额外配件
- 多个 panel / shot 中必须是同一只“小兽”，而不是同类萌宠的随机变体

v1 方案解决了“字段和入口”的问题，但没有解决“模型生成结果是否真的稳定”的问题。用户看到的最终产物仍可能偏移。

### Confirmed Root Cause

#### 1. 单张上传图不是可执行的角色定义

上传图可能是多视图合集、海报、截图或设计稿。模型不一定能正确解析出“同一角色的官方结构”。它容易把图抽象成类别标签，例如“绿色猫”“可爱小兽”“毛绒萌宠”，再在分镜里重新设计。

#### 2. `casting.canonicalImage` 只是参考锚点，不是角色资产包

v1 中 `casting.canonicalImage` 被作为主参考图优先传入生成链路，但它没有拆出：

- 正面/侧面/背面结构
- 脸部特写
- 身体轮廓
- 材质说明
- 禁止变化项
- 多视角一致性验证结果

因此它无法稳定承载后续分镜、关键帧和视频的角色约束。

#### 3. 分镜 contact sheet 对角色一致性的压力更高

九宫格/四宫格分镜一次生成多个 panel。即使单张关键帧能保持角色，contact sheet 也可能在不同 panel 中重新解释身体比例、配件和脸部特征。

#### 4. 缺少角色资产验收门禁

v1 流程是：

`上传角色图 -> 确认官方定妆 -> 进入 StageDirector`

这个流程没有先验证系统能否高保真复刻角色。结果是失败会延后到分镜阶段才暴露，成本更高，也更难定位。

#### 5. `referenceImage` 兼容层容易制造误判

v1 为兼容旧链路，将 `casting.canonicalImage` 同步到 `referenceImage`。这可以减少短期改动，但也容易让代码和测试误以为“只要有 referenceImage 就是已定妆”。新的方案必须把 `casting.officialPack` 作为唯一主事实来源，`referenceImage` 只能作为旧功能兼容，不再代表官方定妆完成。

## Goals

### Primary Goals

1. 上传正式角色图后，系统先生成高保真官方角色定妆包。
2. 定妆包必须通过用户或自动辅助验收后，角色才进入 `pack-approved` 状态。
3. `StageDirector`、分镜、关键帧、视频只对 `pack-approved` 角色启用官方定妆主链路。
4. 定妆包必须尽量高保真继承上传图中的身份、体型、脸部、材质、配件和渲染风格。
5. 旧 v1 的“直接锁定”代码路径需要清理，避免继续绕过定妆包门禁。

### Secondary Goals

1. 保留“上传外形参考”作为高级弱参考入口，但它不得参与官方定妆包主链路。
2. 保留旧项目兼容：没有 `casting.officialPack` 的旧角色仍可按旧 `referenceImage` 流程运行，但 UI 不得显示为“官方定妆已完成”。
3. 为后续角色版本管理、多轮修正、批量角色验收留出扩展字段。

## Stories In Scope

1. `Story A`：用户上传正式角色图，系统生成官方角色定妆包。
2. `Story B`：用户验收定妆包，高保真通过后锁定为官方角色资产。
3. `Story C`：定妆包不合格时，用户可以重生成或局部修正，不得进入分镜主流程。
4. `Story D`：进入 `StageDirector` 后，分镜/关键帧/视频引用已批准定妆包，而不是单张上传图。
5. `Story E`：分镜或关键帧出现漂移时，按官方定妆包重修。
6. `Story F`：清理 v1 直接锁定路径，避免新旧语义混用。

## Non-Goals

1. 不承诺底层模型在所有情况下 100% 不偏移；但必须把未通过的情况挡在定妆包验收阶段，而不是让用户进入分镜后才发现。
2. 不在本轮实现多人协作审批、版本历史审计或权限流。
3. 不要求所有旧项目立即迁移为官方定妆包；旧项目保持兼容，但不冒充新官方定妆状态。
4. 不继续把 `referenceImage` 当作官方定妆完成标志。

## Recommendation

推荐采用 **“官方定妆包生成 + 高保真验收门禁 + 分镜正向关联”** 的方案。

### Why This Approach

- 它把失败提前到角色资产阶段，避免用户在分镜阶段才发现角色偏移。
- 它把“上传图”从普通参考图升级为“定妆包生产源”，符合用户心智。
- 它给生成链路提供更结构化、更稳定的多视角角色资产，而不是只传一张图让模型猜。
- 它让产品验收标准变得可观察：定妆包不高保真，就不能进入后续流程。

### Rejected V1 Approach: 直接锁定单张图

v1 做法：

`上传图 -> direct-lock -> casting.canonicalImage -> referencePackType=character-lock -> 分镜`

失败原因：

- 单张图无法约束多 panel contact sheet 的角色一致性
- `referenceImage` 兼容层让语义变弱
- 缺少定妆包验收门禁
- prompt 强化无法阻止默认可用模型新增尾巴、改体型和丢标记

## Design

### 1. 产品流程

新的主流程：

1. 用户点击 `上传角色标准图`
2. 系统写入 `casting.sourceImage`
3. 系统生成官方角色定妆包
4. 页面进入 `定妆包验收` 状态
5. 用户检查定妆包是否高保真
6. 通过后点击 `确认并锁定官方定妆包`
7. 角色进入 `pack-approved`
8. `StageDirector` 允许该角色进入官方定妆分镜主链路

禁止的新流程：

`上传角色标准图 -> 直接进入 StageDirector 官方锁定`

### 2. 官方角色定妆包内容

定妆包是后续生成的唯一官方角色资产。最小内容：

```ts
officialPack?: {
  id: string;
  status: 'generating' | 'review' | 'approved' | 'rejected' | 'repairing';
  sourceImage: string;
  heroImage?: string;
  turnaroundImage?: string;
  faceCloseupImage?: string;
  silhouetteImage?: string;
  materialSwatchImage?: string;
  identityPrompt?: string;
  negativePrompt?: string;
  fidelityChecklist: Array<{
    key: string;
    label: string;
    expected: string;
    status: 'pending' | 'pass' | 'fail';
    notes?: string;
  }>;
  approvedAt?: number;
  version: number;
}
```

字段说明：

- `sourceImage`：用户上传源图，永远保留
- `heroImage`：最接近上传图的官方正面主图
- `turnaroundImage`：官方多视角图，作为分镜/关键帧主参考
- `faceCloseupImage`：脸部身份和表情锚点
- `silhouetteImage`：体型、轮廓、肢体数量锚点
- `materialSwatchImage`：材质和渲染风格锚点
- `identityPrompt`：结构化角色身份说明
- `negativePrompt`：禁止漂移项
- `fidelityChecklist`：高保真验收清单

### 3. 高保真验收标准

以“小兽”为例，定妆包必须通过以下检查：

| 检查项 | 必须保留 | 不允许 |
|------|------|------|
| 体型 | 圆滚团子身体，短脚掌，低重心 | 拉成长腿猫、类人比例 |
| 颜色 | 浅绿色毛绒主体 | 大幅改色、变深绿/蓝绿 |
| 材质 | 柔软蓬松毛绒玩具质感 | 普通动物皮毛、硬表面 |
| 脸部 | 大绿色眼睛、粉腮、小鼻口 | 眼睛颜色变化、脸型改成普通猫 |
| 标记 | 眉间/脸部小标记 | 丢失或变成随机花纹 |
| 配件 | 白色头花、金色耳环 | 丢失、换位置、换成新配件 |
| 肢体 | 原图可见的短脚掌和团子结构 | 新增尾巴、翅膀、角、长四肢 |
| 风格 | 3D 萌系高质量玩具渲染 | 写实动物、二次元平涂、普通插画 |

定妆包任一核心项失败时，状态保持 `review` 或 `rejected`，不得进入 `pack-approved`。

### 4. 生成定妆包

生成定妆包时，不再生成 `1 主推荐 + 2 备选` 作为最终方案。新策略：

1. 先生成 `最大保真官方包`
2. 对包内每张图做一致性检查
3. 如果失败，允许用户选择：
   - `重新生成整包`
   - `只修正脸部`
   - `只修正体型/轮廓`
   - `只修正材质/配件`

`项目融合` 可以作为后续高级选项，但不能作为默认官方包。官方包第一目标是高保真，不是项目风格融合。

### 5. 状态机

```text
empty
  -> source-uploaded
  -> pack-generating
  -> pack-review
  -> pack-approved
```

失败分支：

```text
pack-generating -> pack-failed
pack-review -> repairing -> pack-review
pack-review -> rejected -> source-uploaded
```

只有 `pack-approved` 才允许：

- 在角色卡显示 `官方定妆包已锁定`
- 在 `StageDirector` 使用官方定妆包
- 显示 `按定妆包重修`

### 6. 与现有字段关系

#### `casting.canonicalImage`

保留，但降级为“源图或主图指针”。它不能再单独代表官方定妆完成。

#### `referenceImage`

保留为旧项目兼容字段。新官方定妆流程不得依赖 `referenceImage` 判断完成状态。

禁止：

```ts
isOfficial = Boolean(character.referenceImage)
```

必须：

```ts
isOfficial = character.casting?.officialPack?.status === 'approved'
```

#### `turnaround`

旧 `turnaround` 可保留给老流程。新官方定妆包使用 `casting.officialPack.turnaroundImage`，避免和普通角色九宫格混淆。

#### `shapeReferenceImage`

只用于高级“外形参考”。不得写入 `casting`，不得参与官方定妆包验收。

### 7. StageDirector 接入

进入 `StageDirector` 时：

1. 读取 `casting.officialPack.status`
2. 只有 `approved` 才显示 `官方定妆包已锁定`
3. 参考图选择优先级：
   1. `casting.officialPack.turnaroundImage`
   2. `casting.officialPack.heroImage`
   3. `casting.officialPack.faceCloseupImage`
   4. `casting.officialPack.silhouetteImage`
   5. 选中角色变体图
   6. 旧 `referenceImage`
   7. 场景/道具图

当参考图数量受限时，必须优先保留官方定妆包图，而不是场景/道具图。

### 8. Prompt 语义

新增或调整参考包类型：

- `character-pack-lock`
- `character-pack-repair`

不再把 v1 的 `character-lock` 作为官方主链路名称。旧 `character-lock` 可临时兼容，但应标记为 deprecated。

`character-pack-lock` 必须表达：

- 使用已批准官方定妆包
- 角色包优先级高于场景变化
- 不允许新增包内不存在的身体部位和配件
- 多 panel 中同一角色必须使用同一体型和脸部结构

### 9. 漂移重修

按钮文案从：

- `按定妆标准重修`

升级为：

- `按官方定妆包重修`

重修输入必须包含：

- 当前失败图
- `officialPack.turnaroundImage`
- `officialPack.faceCloseupImage`
- `officialPack.silhouetteImage`
- 原镜头动作/构图/机位

重修目标：

- 保留镜头表达
- 回拉角色包身份
- 删除新增长尾巴、额外肢体、错误配件、错误体型

### 10. v1 旧代码清理要求

本轮方案必须清理或降级以下 v1 代码路径：

#### 必须删除或改造

1. 上传后 `direct-lock -> locked` 的立即完成路径
   - 改为 `source-uploaded -> pack-generating`
   - 不允许单张源图直接进入 `locked`

2. `isCharacterCastingLocked()` 只判断 `casting.status === 'locked'`
   - 改为判断 `casting.officialPack.status === 'approved'`

3. `getCharacterCanonicalImage()` 直接返回 `casting.canonicalImage`
   - 改为 `getCharacterOfficialPackImages()`
   - 返回多张包图，并保持优先级

4. `referencePackType = character-lock` 作为官方主链路
   - 新增 `character-pack-lock`
   - 旧 `character-lock` 保留兼容但不得用于新官方包流程

5. `CastingLockModal`
   - v1 modal 只做“确认单图锁定/候选选择”
   - 应替换为 `CastingPackReviewModal`，展示定妆包和高保真 checklist

6. `repairCandidates: 最大保真 / 项目融合 / 清洁标准图`
   - 不再作为最终定妆入口
   - 可降级为 pack 生成失败后的辅助修正方向

7. 测试中把 `referenceImage = canonicalImage` 作为验收成功证据
   - 改为验证 `officialPack.status = approved`
   - 验证 StageDirector 传入的是官方包图，而不是单张 `referenceImage`

#### 可以保留但要降级

1. `casting.canonicalImage`
   - 保留作为源图或 hero 指针，不代表完成

2. `referenceImage`
   - 保留旧项目兼容，不代表官方定妆

3. `shapeReferenceImage`
   - 保留高级弱参考，不进入官方定妆包

4. `按定妆标准重修` 入口
   - 文案和上下文升级为 `按官方定妆包重修`

### 11. Validation

#### Pack Acceptance

1. 上传 `xiaoshou.png` 后，生成官方定妆包。
2. 定妆包至少包含主图、多视角、脸部、轮廓和结构化提示词。
3. 验收 checklist 中核心项必须通过。
4. 不通过时，角色不能进入 `pack-approved`。

#### Storyboard Acceptance

1. 用指定剧本和已批准定妆包生成至少 1 个真实分镜图。
2. 分镜中角色不得新增尾巴、长四肢、错误配件或变成普通猫型。
3. 多个 panel 中角色必须保持同一体型和脸部结构。
4. 输出不得包含水印、文字、logo 或 UI 文本。

#### Regression Acceptance

1. 老项目无 `officialPack` 时仍能按旧参考图生成，但 UI 不显示“官方定妆包已锁定”。
2. 外形参考仍走 `shapeReferenceImage`，不污染官方定妆包。
3. 现有角色卡、导演工作台、关键帧和视频入口不因新状态机崩溃。

## Rollout Order

1. 重构 `casting` 数据模型，新增 `officialPack`
2. 清理 v1 直接锁定状态机
3. 实现定妆包生成服务
4. 实现定妆包验收 UI 和 checklist
5. 将 `StageDirector` 切到 `officialPack` 主链路
6. 将重修入口切到 `character-pack-repair`
7. 移除或降级 v1 `CastingLockModal`、`repairCandidates` 和 `character-lock`
8. 用真实剧本和 `xiaoshou.png` 做分镜验收

## Open Questions

1. 定妆包生成使用单模型还是允许用户选择“高保真模型”。
2. 自动 checklist 是否先用规则/视觉模型辅助，还是第一版只做用户人工确认。
3. 定妆包是否必须生成多张独立图，还是可以先用一张官方多视角 contact sheet。
4. 默认是否禁止没有 `pack-approved` 的角色进入分镜，还是允许但明确标记为“未定妆风险”。
