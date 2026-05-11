# Change Proposal: video-generation-official-pack-continuity

## Why

`stage-contract-product-solution` 曾把 official video path 定义为优先依赖 approved action frames / reviewed keyframes，并在缺少动作资产时阻塞视频生成。这个定义能降低重绘风险，但在产品流程上暴露了过重的技术前置条件。

当前导演工作台已经有清晰的四步：

1. `角色/资产绑定`
2. `动作台词`
3. `网格分镜`
4. `视频生成`

如果继续要求创作者在 `视频生成` 前补齐 `一个 actionKey 一个资产`，会把内部资产契约变成新的用户层级，破坏现有导演工作台闭环。新的产品方向是：不新增显性动作资产层，不提前准备所有动作；角色阶段先用参考图生成并验收标准角色资产，网格分镜阶段基于角色资产生成可用分镜，视频阶段只消费已验收九格或首帧这类 provider 真正接收的视觉输入。

核心原则：

> 视频阶段不再声称“官方定妆包已启用”即可保真；只有已验收九格或首帧进入 provider payload，才算视频身份锚点。

## Scope

本 change 包含：

1. 将 `actionAssets` 从 official video 主流程 blocker 调整为 optional enhancement。
2. 视频生成主按钮不再因为缺少 `walk` 等动作资产被禁用。
3. `ShotWorkbench` 不再把缺动作资产列为 workflow blocking reason。
4. 缺动作资产时，不显示为用户可见风险、下一步或额外准备层级。
5. 视频生成 prompt 明确已验收九格 / 首帧是视频身份锚点；角色资产只通过这些已验收视觉输入间接约束视频。
6. 网格分镜只作为 sequential full-screen shot plan，不允许被视频模型渲染成分屏、拼贴、窗口布局或画中画。
7. 当动作复杂度和角色身份保真冲突时，优先降低动作复杂度，不重设计角色。
8. `contractPolicy` 记录 source asset ids、start/grid frame 来源和 review status；不为缺动作资产写 blocker、risk note 或 fallback detail。
9. 承接 `stage-contract-product-solution` 剩余真实 artifact / manual verdict todo，按新口径重新推进视频验收。

## Non-Goals

本 change 不包含：

1. 新增用户可见的 `Motion Contract`、`Interaction Pack`、动作资产准备台或类似工作台层级。
2. 删除 `CharacterActionAsset` 或 `ShotAssetBundle`。
3. 承诺没有动作资产时视频一定完美表达动作。
4. 把 prompt-only 结果直接标记为 official pass。
5. 改变角色资产、九宫格、关键帧已有 review lifecycle 的基本原则。
6. 一次性重写所有 runner、manifest 或验收体系。

## Relation To Existing Change

本 change 是 `stage-contract-product-solution` 之后的新迭代，专门纠正其中 video generation gate 的产品口径。

保留旧 change 的结论：

- `completed != approved`。
- generated output 需要 review status。
- fallback / experimental 不能当 official pass。
- 真实验收必须看 artifacts 和人工 verdict。
- `ShotAssetBundle`、source asset ids、contract metadata 和 product-equivalent runner 方向继续有效。

纠正旧 change 的结论：

- 缺少动作资产不再阻塞 video 主流程。
- action assets 不再是视频生成前的必填资产层。
- 缺动作资产不再作为用户可见风险、下一步、`blockedReason`、`riskNotes` 或 fallback detail。
- 视频阶段去除“官方定妆包硬关联”表达，改为消费已验收九格或首帧。

## Expected Impact

完成后：

- 创作者在导演工作台中可以按现有四步直接进入视频生成。
- `缺少动作资产：小兽: walk` 不再禁用主生成按钮。
- 视频生成仍优先保持角色资产身份、材质质感和渲染风格，但这种约束必须来自已验收九格或首帧等真实视频输入。
- 动作表现不足由真实 artifact 人工验收判断，而不是通过缺动作资产提示预设一个额外层级。
- 旧真实验收债务继续可追踪，并以新产品口径重新判断 pass / fail / blocked。

## Verification Intent

本 change 至少需要验证：

- `VideoGenerator` 主生成按钮不因 `missingActionAssetLabels` 禁用。
- `StageDirector.handleGenerateVideo()` 不因缺动作资产提前 return。
- `ShotWorkbench` 的 workflow blocker 不包含缺动作资产。
- UI 不显示缺动作资产风险或补齐提示。
- UI 不再使用“官方定妆包已启用”暗示视频阶段硬锁身份；改为显示身份锚点来自已发送九格/首帧、prompt-only 或缺失。
- 视频 prompt 包含九格顺序全屏镜头计划、禁止分屏/拼贴、身份优先于复杂动作等约束。
- `contractPolicy` 不记录 missing action risk；视频身份风险来自实际 provider payload 是否有已验收九格/首帧。
- targeted `node:test`、`npm run check:utf8`、`npm run build` 通过。
- 真实视频验收使用 product-equivalent path 或明确记录 provider/model/runner blocked。
- 真实验收不得用 source scan、unit test、build、manifest 字段存在或 mock runner 代替人工 artifact verdict。
