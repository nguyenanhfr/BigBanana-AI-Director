# Change Proposal: storyboard-official-pack-semantic-correction

## Why

当前九宫格分镜在角色存在 approved official pack 时，会走 `generateAssetLockedStoryboardImage()`：从官方定妆包抽取一个角色正面资产，再用 canvas 贴到九宫格各 panel 中。

这个旧方案能短期降低角色漂移，但它把“角色定妆包”误用成了“分镜图像渲染器”。结果是：

- 右侧 panel 描述能表达当前镜头动作和机位推进。
- 左侧九宫格图片只呈现同一个官方角色在不同格子里的贴图位置。
- 场景、道具、动作阶段、构图变化和表演意图没有被真实渲染。

用户看到的直接偏差是：描述里有“从覆苔湿石后探出、踮脚走向半旧木桥、前爪试探”，但图像中没有湿石、木桥、探出、踮脚或前爪动作，九格几乎一样。

## Product Correction

官方定妆包应是 `identity authority`，不是 `storyboard renderer`。

产品语义应拆开：

- `official pack`：角色身份契约，回答“它是谁，不能变成什么”。
- `storyboard grid`：镜头叙事契约，回答“这一镜如何推进，角色做什么，场景关系如何变化”。
- `keyframe`：时间点画面契约，回答“视频起点/终点具体长什么样”。
- `video generation`：运动契约，回答“如何从首帧按动作意图运动”。

## Scope

本 change 包含：

1. 明确并清除 storyboard 维度的 `generateAssetLockedStoryboardImage()` / canvas asset-lock 旧路径。
2. 将 official pack 在九宫格中的角色改回高优先级参考图、identity prompt 和验收标准。
3. 让九宫格图像生成保留场景、道具、动作阶段、机位和构图变化。
4. 在实现前完成 provider payload、reference 预算、prompt 优先级和 acceptance runner parity 的可行性调研。
5. 增加针对“九宫格必须表达当前镜头动作且保持官方身份”的测试和验收记录。

## Non-Goals

本 change 不包含：

1. 修改 official pack 的生成或审批标准。
2. 新增用户可见的动作资产准备层级。
3. 承诺 prompt-only 路径一定不会漂移。
4. 删除 keyframe 维度仍在使用的 asset-lock 能力。
5. 本文档阶段不修改产品代码、不运行真实模型生成。

## Expected Impact

完成后：

- 有 approved official pack 的角色仍会优先保持身份一致。
- 九宫格图片应真实体现当前镜头动作、场景锚点和分镜推进。
- 如果模型生成漂移，结果应进入 review / repair 和 feasibility 复查，而不是用贴图占位图冒充正式分镜。
- 视频生成使用九宫格作为 start frame / storyboard plan 时，不再继承“九格都一样”的伪分镜。

## Verification Intent

工程验证至少包括：

- feasibility investigation 先证明 active image model/provider 能接收 storyboard 所需 reference payload，或明确 blocked。
- `StageDirector` 默认九宫格确认路径不再因为 `hasOfficialCharacterLock` 选择 canvas asset-lock renderer。
- 产品代码和正式 acceptance runner 不再保留 storyboard asset-lock pass 路径。
- 九宫格 prompt / reference route 同时包含 official pack identity guardrail、scene/action anchors 和 panel descriptions。
- targeted `node:test` 覆盖旧路径已清除，且 official pack storyboard 使用 model-rendered request。

产品验收至少包括：

- 使用小兽官方定妆包生成九宫格。
- 人工检查 9 个 panel 是否表现当前镜头的动作阶段、场景元素和构图差异。
- 人工检查小兽是否仍保持官方定妆特征。
- 记录 artifact path/hash、provider/model、reference source ids、manual verdict。
