# 角色官方锁定造型九宫格纠偏说明

## Workflow Check

本轮按项目 workflow 执行，不使用 `writing-plans` 模板。

1. 已读取 `docs/governance/workflow.md`。
2. 已读取 `docs/governance/coding-workflow.md`。
3. 本轮需要更新 `docs/plans/character-casting-offset-acceptance/` 下的验收记录。
4. 本轮成功标准是形成可追踪的目标、偏差、方案、验收标准和后续任务；不是继续改业务代码。
5. 当前只整理文档，不继续实现。

## 背景

角色定妆官方锁定此前被当作一个 bug fix 连续修补：从上传参考图生成 official pack、补 prompt route、补 pack review、补 storyboard reference priority、再补 asset-lock。代码路径和单测一度可以通过，但用户验收仍指出关键问题：

- 这不是单个 bug，而是产品链路方向走偏。
- 官方锁定不应绕过已有角色资产系统。
- 当前截图里的 `小兽 - 造型九宫格` 仍然不满足角色定妆验收，不能把它作为完成态。
- 缺少明确验收标准，导致“代码能跑”被误当作“产品验收通过”。

## 正确目标

角色官方锁定的目标不是“有一张 officialPack 图片”，而是：

```text
角色参考图 / 角色提示词
  -> 生成并验收角色造型九宫格 character.turnaround.imageUrl
  -> 将已验收的造型九宫格包装为 officialPack.turnaroundSheetImage
  -> 用户按官方定妆验收标准确认
  -> pack-approved
  -> StageDirector / keyframe / video 只能消费 approved official pack
```

官方锁定必须复用“角色造型九宫格”这条已有角色逻辑。`officialPack` 是验收和锁定包装层，不应在产品 UI 中默认另起一条从上传图直接生成九宫的链路。

## 当前偏差

### 偏差 1：把系统设计问题当成 bug patch

此前处理方式偏向逐层补丁：

- 上传图后直接生成 official pack。
- official pack 生成失败后继续补 prompt。
- prompt 不稳定后继续补 reference priority。
- reference 仍漂移后继续补 asset-lock。

这些修补能改善局部症状，但没有先回到项目设计里确认“角色造型九宫格”已经是角色多视角资产主路径。

### 偏差 2：产品 UI 和 runner 的路径混在一起

runner 可以为了验收自动构造 pack artifact；但产品 UI 应优先复用用户已经生成、已经可见、已经可验收的 `character.turnaround.imageUrl`。

如果产品 UI 默认继续走 `character-pack-generation`，用户会看到两套九宫：

- 造型九宫格：角色资产系统里的多视角资产。
- 官方九宫定妆包：另一路从参考图生成的资产。

这会造成状态、验收和后续分镜引用不一致。

### 偏差 3：缺少造型九宫格本身的验收门槛

当前截图中的造型九宫格存在明显风险：

- 正面格高度相似，视角差异不足。
- 部分格子裁切过重，不能作为完整姿态/背面/侧面参考。
- 角色头脸更接近常规猫型/熊型玩偶，而不是原始小兽的低重心团子体态。
- 角色身份标记、体型比例、肢体长度和材质需要逐项验收，而不能只看“九宫格已生成”状态。

因此 `character.turnaround.status === 'completed'` 只能表示生成流程完成，不代表官方定妆验收通过。

## 根因

根因不是某个 prompt 缺词，而是状态语义混淆：

| 状态/字段 | 正确语义 | 当前风险 |
| --- | --- | --- |
| `referenceImage` | 弱参考图或上传参考 | 被误用为官方定妆完成证据 |
| `character.turnaround.imageUrl` | 角色造型九宫格资产 | 只有生成完成状态，缺少验收结论 |
| `officialPack.turnaroundSheetImage` | 已验收的官方锁定资产 | 被生成链路直接写入，可能绕过造型九宫格验收 |
| `pack-approved` | 官方定妆通过 | 容易被代码状态或 checklist 点击误标记为通过 |

正确修复必须先把这些状态边界分清。

## 方案取舍

### 方案 A：继续补 official pack 生成链路

做法：继续加强 `character-pack-generation`、prompt、参考图优先级和修复按钮。

优点：

- 改动看起来局部。
- runner 自动化较方便。

缺点：

- 继续绕过已有造型九宫格。
- 产品 UI 会出现两套角色九宫资产。
- 用户无法理解为什么“造型九宫格”和“官方定妆包”结果不同。
- 仍然可能生成半成品后被误锁定。

结论：不推荐作为产品 UI 默认路径。

### 方案 B：官方锁定复用造型九宫格

做法：先生成并验收 `character.turnaround.imageUrl`，验收通过后包装为 `officialPack.turnaroundSheetImage`。

优点：

- 复用已有角色资产逻辑。
- 用户只需要理解一张角色造型九宫格。
- 官方锁定变成“验收/批准”动作，而不是另一次重画。
- StageDirector 后续读取 official pack 时有稳定来源。

缺点：

- 必须补造型九宫格验收标准和 UI 状态。
- 现有 `completed` 状态不够，需要区分 generated 与 approved。

结论：推荐作为默认方案。

### 方案 C：asset-lock 直接合成

做法：approved official pack 后，分镜阶段不再让模型重画角色，而是裁切/合成 approved 角色资产。

优点：

- 角色像素不会被模型重设计。

缺点：

- 当前只适合最小验收或局部合成。
- 电影级场景、动作、姿态仍需要 approved action / pose asset pack。

结论：可作为后续 StageDirector 生成策略，不替代造型九宫格验收。

## 推荐方案

默认采用方案 B，并把方案 C 作为后续分镜锁定策略。

目标链路：

```text
上传标准图
  -> 提取/补齐角色 visualPrompt/coreFeatures/negativePrompt
  -> 生成造型九宫格 panels
  -> 用户编辑/确认 panels
  -> 生成造型九宫格 image
  -> 按验收标准检查 image
  -> 通过后包装 officialPack.turnaroundSheetImage
  -> pack-approved
  -> StageDirector 使用 official pack
```

产品 UI 禁止：

```text
上传标准图
  -> 直接生成 officialPack.turnaroundSheetImage
  -> 直接 pack-approved
```

## 验收标准

### 1. 造型九宫格验收

造型九宫格必须同时满足：

- 九宫格是单张 3x3 contact sheet，九个格子清晰分隔。
- 九个格子至少覆盖：正面全身、正面半身/脸部、左侧、右侧、背面、三分之四角度、俯视或低角度。
- 每个格子是同一角色，不得出现物种变化、脸型变化、肢体数量变化或新增尾巴/衣服/配件。
- 保留小兽核心身份：
  - 薄荷绿毛绒材质。
  - 低重心短胖团子体型。
  - 奶油浅色脸盘。
  - 大绿色眼睛。
  - 粉色短小爪子。
  - 白色小雏菊。
  - 单侧金色耳环。
  - 绿色脸颊三角纹。
  - 不出现长四肢、直立猫型、明显尾巴或新衣物。
- 侧面和背面视角不能只是正面裁切或重复近似正面。
- 不得有水印、文字、logo、UI 文本。

不满足任一核心项时，`character.turnaround` 只能保持待修正状态，不能包装为 approved official pack。

### 2. 官方锁定验收

官方锁定必须满足：

- `officialPack.turnaroundSheetImage === character.turnaround.imageUrl` 或来自同一张已验收造型九宫格的稳定存档。
- `officialPack.sourceImage` 保留上传标准图，仅作为来源，不作为 approved pack evidence。
- `officialPack.generationMode = 'turnaround-derived'`。
- `casting.status = 'pack-approved'` 只能由用户验收通过后写入。
- `referenceImage` alone 不能代表官方锁定完成。

### 3. StageDirector 验收

进入分镜/关键帧/视频链路时必须满足：

- 只把 `officialPack.status === 'approved'` 的角色显示为“官方定妆包已锁定”。
- 参考图选择优先使用 `officialPack.turnaroundSheetImage`。
- 如果使用模型重画角色，必须记录为风险路径，不能宣称像素级锁定。
- 如果使用 asset-lock 合成，manifest 或日志必须记录 `imageGenerationMode = asset-locked-composite`。

### 4. 真实视觉验收

最终产品验收必须用真实生成结果判断，而不是只用单测/构建判断。

至少保存：

- 输入项目或 clean project 构造说明。
- 上传角色图。
- 造型九宫格图。
- official pack 状态与 manifest。
- 生成的 storyboard/keyframe/video 输出。
- 人工视觉结论：pass / fail / blocked。

pass 条件：

- 角色在输出中不变成普通猫型/熊型/直立玩偶。
- 不新增尾巴、长四肢、衣物、翅膀、角或错误配件。
- 关键身份标记保留。
- 输出无水印、文字、logo 或 UI 文本。

fail 条件：

- 造型九宫格本身不合格。
- 分镜输出重新设计角色。
- 输出含水印/文字。
- 只通过代码路径，未做真实视觉验收。

blocked 条件：

- 模型 channel、API key、网络或平台限制导致无法生成。
- blocked 不能写成 pass。

## 当前状态

当前状态应记录为：

```text
code-path partially corrected
product acceptance not complete
turnaround acceptance criteria newly defined
implementation requires follow-up
```

已发生的代码改动只能视为半成品探索：

- 已尝试将产品 UI 转向 `turnaround-derived`。
- 已有 targeted tests、`check:utf8` 和 build 通过。
- 但截图里的造型九宫格仍需按上述验收标准判定，不能因为状态显示“已完成”就锁定。

## 后续任务

- [ ] 为 `character.turnaround` 增加 review / approved / rejected 语义或等价的验收状态 -> verify: 未通过验收时不能包装 official pack。
- [ ] 调整官方锁定入口，只允许从已验收造型九宫格包装 official pack -> verify: source scan 和 node:test 覆盖产品 UI 不调用 `character-pack-generation` 作为默认路径。
- [ ] 补造型九宫格验收 UI 或 checklist -> verify: 核心项 pending/fail 时确认按钮不可用。
- [ ] 更新 StageDirector 文案，区分“造型九宫格已生成”和“官方定妆包已锁定” -> verify: UI source scan / targeted tests。
- [ ] 用用户截图对应角色重新生成/验收造型九宫格 -> verify: 记录 pass/fail 人工结论和图像路径。
- [ ] 若造型九宫格通过，再运行 storyboard/keyframe 真实验收 -> verify: manifest 记录输入、输出、模型和人工结论。

