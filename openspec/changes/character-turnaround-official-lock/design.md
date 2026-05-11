# Change Design: character-turnaround-official-lock

## Workflow Check

本设计按项目 workflow 编写：

1. 已读取 `docs/governance/workflow.md`。
2. 已读取 `docs/governance/coding-workflow.md`。
3. 本 change 是角色定妆状态流转和生成链路调整，需要 OpenSpec change 和 `docs/plans` 承接。
4. 本轮只整理 spec / plan，不继续修改业务代码。
5. 后续实现前必须再读取 `docs/stacks/frontend-web.md`。

## Background

当前角色定妆链路曾经历多轮补丁：

- 上传图直接 official lock。
- 生成 official pack。
- 强化 prompt route。
- source-derived pack。
- storyboard reference priority。
- asset-lock composite。

这些补丁解决了部分局部问题，但没有先厘清一个更基础的产品边界：角色官方锁定应复用现有 `character.turnaround` 造型九宫格逻辑。

## Goal

建立以下产品主路径：

```text
上传/生成角色参考图
  -> 补齐角色视觉提示词与身份描述
  -> 生成造型九宫格 panels
  -> 用户编辑并确认 panels
  -> 生成造型九宫格 image
  -> 用户按验收标准确认造型九宫格
  -> 包装为 officialPack.turnaroundSheetImage
  -> pack-approved
  -> StageDirector / keyframe / video 使用 approved official pack
```

## Current Deviation

当前偏差是：

```text
上传角色标准图
  -> 直接生成 officialPack.turnaroundSheetImage
  -> 用户可能直接锁定
```

这个路径的问题：

- 绕过已有 `character.turnaround`。
- 产生两套九宫格资产。
- `completed` 状态被误读为“验收通过”。
- 缺少可执行的 pass / fail / blocked 标准。
- 代码路径通过后容易被误判为产品完成。

### Important Correction From User Testing

用户测试后补充了一个关键事实：A 方案整体方向是偏的，但 A 方案里“九宫图片生成效果”可能是当前最接近验收要求的部分。B 方案前面修过一版产品路径，但生成出来的图像完全不对。

因此后续执行不能简单地“删除 A、照抄 B”。正确拆分是：

- A 的错误部分：把 official pack 作为独立默认链路、绕过 `character.turnaround`、直接写入 official lock 状态。这部分需要清理或降级。
- A 的有效部分：能生成符合要求的九宫图的 prompt、reference handling、layout 或生成参数。这部分需要先定位、保留，并迁移到 `character.turnaround` 生成链路。
- B 的正确部分：官方锁定应复用已验收的造型九宫格，再包装为 official pack。
- B 的失败部分：当前 B 路径生成的造型九宫图质量不达标，不能在未验证生成质量前推进锁定状态。

## Recommended Design

默认采用 `turnaround-derived official pack`：

```text
character.turnaround.imageUrl
  -> user review pass
  -> officialPack.turnaroundSheetImage
  -> officialPack.generationMode = 'turnaround-derived'
  -> casting.status = 'pack-approved'
```

### State Semantics

| Field / State | Meaning |
| --- | --- |
| `referenceImage` | 弱参考或上传参考，不代表官方定妆完成 |
| `character.turnaround.status = completed` | 九宫格图片生成完成，不代表验收通过 |
| `character.turnaround.reviewStatus = approved` | 九宫格通过人工验收，可进入官方锁定 |
| `officialPack.turnaroundSheetImage` | 从已验收造型九宫格包装得到的官方定妆图 |
| `officialPack.status = approved` | 官方定妆通过，StageDirector 可使用 |

说明：`reviewStatus` 是建议字段名；实现时可采用等价字段，但必须能表达 `pending / approved / rejected`。

### Product UI Rule

产品 UI 禁止默认走：

```text
upload source image -> character-pack-generation -> officialPack approved
```

产品 UI 应走：

```text
completed turnaround -> review approved -> wrap officialPack
```

`character-pack-generation` 可保留为 runner 或受控兜底，但不能作为用户默认锁定路径。

## Alternatives

### Option A: Continue Patching Official Pack Generation

优点：

- 历史代码中已经存在可用片段。
- 用户反馈 A 路径生成的九宫图片更符合要求，说明其 prompt/layout/reference 参数可能有复用价值。

缺点：

- 继续绕过角色造型九宫格。
- 用户会看到两套九宫格。
- 仍可能生成半成品后被误锁定。

结论：不作为默认产品链路；但不能直接删除。必须先识别其中让九宫图达标的生成能力，并迁移到 `character.turnaround` 生成链路。完成迁移和验收前，A 的历史代码只能作为 compatibility / reference，不得继续写入 approved official lock。

### Option B: Wrap Approved Turnaround Into Official Pack

优点：

- 复用已有角色资产逻辑。
- 产品概念更简单。
- 锁定动作变成验收批准，而不是再次重画。

缺点：

- 需要补造型九宫格验收状态和 UI。
- 当前已测试的一版 B 生成图像不达标，说明不能只改状态流转，必须先把 A 中有效的九宫生成能力迁移进来。

结论：默认采用。

## Execution Boundary

后续实现必须按以下顺序执行，禁止跳步：

1. 先定位 A 历史代码中让九宫图片符合要求的具体因素：prompt、referencePackType、reference image order、layout prompt、negative prompt、aspect ratio、model route。
2. 写入 `progress.md`，明确哪些因素保留、哪些状态写入行为清理。
3. 把有效九宫生成能力迁移到 `generateCharacterTurnaroundImage()` 或等价的造型九宫格生成入口。
4. 跑真实造型九宫格生成验收，确认 B 路径产出的 `character.turnaround.imageUrl` 达标。
5. 只有第 4 步通过，才允许继续做 `turnaround review -> officialPack approved` 状态流转。

禁止：

- 未定位 A 的有效生成因素就删除历史代码。
- 未证明 B 路径生成图像达标就推进 official lock。
- 只靠 source scan 或单测宣布视觉验收通过。

### Option C: Asset-Lock Composite for Storyboard

优点：

- 可以避免分镜阶段重画角色。

缺点：

- 不解决造型九宫格本身验收。
- 动作丰富度需要后续 pose / action asset pack。

结论：作为后续 StageDirector 策略，不替代本 change。

## Acceptance Criteria

### Turnaround Acceptance

造型九宫格通过条件：

- 单张 3x3 contact sheet，九格清晰分隔。
- 至少覆盖正面全身、正面半身/脸部、左侧、右侧、背面、三分之四角度、俯视或低角度。
- 九格为同一角色，不出现物种、脸型、肢体数量、配件或服装漂移。
- 保留小兽核心身份：薄荷绿毛绒、低重心短胖团子体型、奶油浅色脸盘、大绿色眼睛、粉色短小爪、白色小雏菊、单侧金色耳环、绿色脸颊三角纹。
- 不出现长四肢、直立猫型、明显尾巴、新衣物、新配件。
- 侧面和背面不能只是正面裁切或重复近似正面。
- 无水印、文字、logo、UI 文本。

失败条件：

- 任一核心身份项明显缺失。
- 九宫格只有生成状态，没有人工验收结论。
- 仅凭 `completed` 状态进入 official lock。

### Official Pack Acceptance

官方锁定通过条件：

- `officialPack.turnaroundSheetImage` 来自已验收造型九宫格。
- `officialPack.generationMode = 'turnaround-derived'`。
- `officialPack.status = approved` 只能由验收通过动作写入。
- `referenceImage` alone 不显示为官方定妆完成。

### StageDirector Acceptance

分镜入口通过条件：

- 只有 approved official pack 显示“官方定妆包已锁定”。
- 参考图优先使用 `officialPack.turnaroundSheetImage`。
- 如果仍使用模型重画角色，必须标注为风险路径。
- 如果使用 asset-lock 合成，manifest 或日志记录 `imageGenerationMode = asset-locked-composite`。

### Visual Acceptance

真实验收必须保存输入、输出和人工结论。结果只能是：

- `pass`：角色不偏移，且无水印/文字。
- `fail`：角色偏移、造型九宫格不合格、输出含水印/文字，或只通过代码路径。
- `blocked`：模型、API key、channel、网络或平台限制导致无法生成。

## Risks

- 只加状态字段但不补 UI gate，会继续误锁定。
- 只补 UI 文案但不补测试，会回归到旧路径。
- 只跑单测不跑真实视觉验收，会再次把半成品当完成。
- asset-lock 能锁像素，但不能替代动作姿态资产系统。
