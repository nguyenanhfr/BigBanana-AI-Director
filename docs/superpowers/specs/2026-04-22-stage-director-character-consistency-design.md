# StageDirector 角色一致性治理设计

## Summary
当前 `角色与场景 / CASTING` 阶段允许用户只上传 `referenceImage`，而不补 `visualPrompt`、不生成 `turnaround`、不设置角色变体，系统仍然允许继续进入 `导演工作台`。在这种状态下，`网络分镜` 和后续关键帧/视频生成链路虽然能够运行，但角色身份约束明显不足，最终表现为：

- 场景一致性高于角色一致性
- 分镜图中的角色只保留“角色类别”而非“角色身份”
- 跨 shot 角色外观漂移明显，像不同个体

本设计的目标不是重做整套角色资产系统，而是在不改公开 API、不依赖平台新增能力的前提下，补齐角色阶段的完成标准、导演工作台的角色输入结构和分镜出图的角色约束优先级，让“上传了角色参考图”的项目能够更稳定地继承到 `StageDirector`。

## Problem

### User-facing Problem
在当前产品中，用户上传了一张角色参考图后，会自然地认为：

- 角色已经“准备完成”
- 后续 `网络分镜` 会稳定沿用这张角色图
- 同一角色在多个 shot 中应当保持一致

但实际结果是：

- `网络分镜` 文案生成阶段对角色外观理解不足
- `网络分镜` 出图阶段虽然带入了参考图，但只是普通混合参考图，不是强身份锚点
- 多个 shot 之间没有额外连续性约束

最终导致同一角色在不同 shot 中会出现脸型、毛色、比例、服饰细节和整体气质的漂移。

### Confirmed Root Cause

#### 1. 角色阶段完成条件过松
当前上传角色图片时，只会写入：

- `character.referenceImage`
- `character.status = completed`

不会自动补齐：

- `character.visualPrompt`
- `character.turnaround`
- 角色身份级描述字段

因此系统把“有一张图”误判成“角色已经准备完成”。

#### 2. 网络分镜文案生成只拿到角色名字
`StageDirector` 在调用 `generateNineGridPanels()` 时，当前只收集并传递 `characterNames`，没有传入：

- 角色视觉描述
- 是否存在角色参考图
- 是否存在 `turnaround`
- 当前镜头选中的角色变体信息

这意味着 `九宫格分镜文案生成` 阶段理解到的角色信息通常只是类似“`小兽`”这样的名称，而不是具备稳定外观约束的角色身份。

#### 3. 网络分镜出图阶段把角色图当作普通参考图
`getRefImagesForShot()` 会收集：

- 场景参考图
- 角色参考图
- 道具参考图
- 有余量时补充角色 `turnaround`

但这些图进入 `generateNineGridImage()` 后，仍然只是 `referencePackType = shot` 的混合参考图包。当前逻辑没有做到：

- 角色参考图优先级显著高于场景图和道具图
- 明确把“角色身份一致性”定义为高于普通风格一致性的目标
- 为跨 shot 角色连续性注入额外锚点

#### 4. 本次问题样本中，角色缺少 visualPrompt 和 turnaround
本次导出项目样本里，角色 `char_01 / 小兽` 的真实状态是：

- `referenceImage = true`
- `visualPrompt = empty`
- `turnaround = empty`
- `shot-1 ~ shot-5` 都绑定了该角色

因此当前问题不是“角色没绑定到 shot”，而是“角色身份输入太弱”。

## Goals

### Primary Goals
1. 让角色阶段的“完成状态”更真实地反映角色是否具备稳定生成条件。
2. 让 `网络分镜` 文案生成阶段能够拿到明确的角色 identity brief，而不仅仅是名字。
3. 让 `网络分镜` 出图阶段优先遵守角色身份一致性，而不是只追求场景和整体风格一致。
4. 显著降低同一角色在多个 shot 中的外观漂移。

### Secondary Goals
1. 在不阻断现有基础流程的前提下，为用户提供更明确的风险提示。
2. 为后续关键帧/视频阶段的角色一致性治理打基础。

## Non-Goals
本轮不做以下事情：

1. 不重做整个角色资产管理系统。
2. 不引入新的平台 API 或协议改动。
3. 不强制所有项目都必须先生成 `turnaround` 才能继续。
4. 不实现基于 embedding / 向量的角色身份系统。
5. 不在本轮一次性解决所有视频阶段的角色一致性问题。

## Approaches

### Approach A: 只增强导演工作台
只在 `StageDirector` 内增强：

- `generateNineGridPanels()` 输入
- `generateNineGridImage()` 参考图使用方式
- 分镜/关键帧阶段的角色 identity 约束

#### Pros
- 改动范围集中
- 对现有角色阶段 UI 干扰最小

#### Cons
- 角色阶段仍然会误导用户，以为“只上传图就足够”
- 问题只能在后半段被动兜底，不能在前半段被提前暴露

### Approach B: 角色阶段 + 导演工作台双收口
同时调整：

- 角色阶段完成标准与提示
- `StageDirector` 角色 identity brief
- 分镜出图阶段的角色参考图优先级

#### Pros
- 同时修复产品口径和技术问题
- 用户能够更早知道角色配置是否不足
- 更适合作为后续视频一致性治理的基础

#### Cons
- 改动面略大于 Approach A

### Recommendation
推荐 **Approach B**。

原因是当前暴露出的并不只是“分镜生成参数没带够”，而是产品把“上传一张角色图”错误地呈现成了“角色已完成”。只改导演工作台会留下前置误导，后续仍会重复出现相同问题。

## Design

### 1. 角色阶段完成标准分级
将角色准备状态从隐式状态改为显式分级：

#### 基础可用
- `referenceImage` 已存在

#### 推荐完成
- `referenceImage` 已存在
- `visualPrompt` 非空

#### 高一致性完成
- `referenceImage` 已存在
- `visualPrompt` 非空
- `turnaround.status = completed`

产品含义：

- `基础可用`：允许继续，但一致性风险较高
- `推荐完成`：适合进入 `StageDirector`
- `高一致性完成`：适合多镜头、视频和较高质量要求项目

### 2. 进入导演工作台前的风险提示
当项目中存在角色满足以下条件时：

- 有 `referenceImage`
- `visualPrompt` 为空
- `turnaround` 为空

在进入 `网络分镜` 或启动相关生成前，显示明确风险提示：

- 当前角色仅有基础参考图
- 分镜和视频阶段可能出现角色外观漂移
- 建议先补角色提示词，必要时生成造型九宫格

本轮默认策略：

- **提示但不硬阻断**

如果后续验证表明提示不足，再升级为阻断型门槛。

### 3. StageDirector 角色 identity brief
将 `generateNineGridPanels()` 的角色输入从 `characterNames: string[]` 升级为结构化 `character identity brief`，至少包含：

- `name`
- `visualPrompt`
- `hasReferenceImage`
- `hasTurnaround`
- `selectedVariationName`
- `selectedVariationPrompt`

在提示词层明确告诉模型：

- 当前角色是具体角色，而不是抽象类别
- 若存在参考图/turnaround，应优先遵循其外观信息
- 若存在变体，应使用当前镜头选中的变体

### 4. 网络分镜出图阶段的角色约束增强
在 `generateNineGridImage()` 前构建更明确的参考图优先级：

1. 场景参考图：环境与氛围锚点
2. 角色参考图：角色身份锚点
3. 角色 turnaround：多视角补强锚点
4. 道具参考图：物品一致性锚点

关键调整原则：

- 角色相关图优先级不得被普通道具图挤掉
- 当参考图数量受限时，优先保留角色身份相关图
- prompt 中显式强调角色身份一致性高于普通风格一致性

### 5. 角色 UI 状态表达
在角色卡片上补充更明确的状态表达，避免“有图即完成”的误导。

建议状态文案：

- `仅有参考图`
- `已补角色提示词`
- `已完成造型九宫格`

用户在进入后续阶段前，能够直观看到：

- 当前角色只具备基础输入
- 还是已经具备更高一致性条件

## Validation

### Functional Acceptance
1. 当角色仅上传参考图、未填 `visualPrompt`、未生成 `turnaround` 时，进入 `网络分镜` 前会出现明确风险提示。
2. `generateNineGridPanels()` 的角色输入不再只是名字，而包含结构化 identity brief。
3. `generateNineGridImage()` 在参考图数量受限时会优先保留角色身份相关图。

### Quality Acceptance
1. 在同一项目中，对同一角色生成至少 4 个 shot 的分镜图，角色外观稳定性明显优于当前版本。
2. 与当前版本相比，角色漂移显著减少，不再频繁出现“每个 shot 都像不同角色”的情况。
3. 场景一致性不得因本次改造明显下降。

### Regression Acceptance
1. 现有角色上传流程不回归。
2. 已有 `turnaround` 流程不回归。
3. 场景/道具参考图流程不回归。
4. 关键帧和视频阶段的现有基础链路不被破坏。
5. 不修改公开 API 和平台协议。

## Rollout Order
推荐实现顺序：

1. 角色阶段完成标准与 UI 状态补强
2. 进入 `StageDirector` 前的风险提示
3. `generateNineGridPanels()` 的 `character identity brief`
4. `generateNineGridImage()` 的角色参考图优先级增强
5. 真实项目复测与对比验证

## Open Questions
1. 风险提示是否只在 `网络分镜` 触发时出现，还是在进入整个 `导演工作台` 时出现。
2. `visualPrompt` 是继续允许手填，还是需要后续增加“基于参考图自动生成角色描述”的半自动能力。
3. `turnaround` 是否需要在多镜头视频项目中升级为“强推荐并高亮提示”。
