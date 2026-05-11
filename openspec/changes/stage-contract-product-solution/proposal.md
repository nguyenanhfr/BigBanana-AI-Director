# Change Proposal: stage-contract-product-solution

## Why

`Xima AI Director` 的产品心智是一个小型剧组：

- `剧本与故事` 拆故事和镜头。
- `角色与场景` 定准人、地方、物件。
- `导演工作台` 决定每个镜头怎么拍。
- `成片与导出` 预览、打包、下载。
- `提示词管理` 做高级修正。

当前 UI 上已经有这些阶段，但底层生成链路没有把阶段职责落实成契约。角色、场景、道具、动作和镜头描述经常被扁平化成 prompt 和 reference images，交给模型重新生成。结果是：

- 角色定妆后，分镜、关键帧、视频仍可能重新解释角色。
- 场景和道具在前期完成后，后续镜头仍可能弱复用或不用。
- prompt-only repair 不能稳定解决漂移。
- asset-copy repair 虽然能阻止重画角色，但会破坏分镜和视频的创作意义。

这次 change 的目标是建立阶段契约：系统守住已经定准的人、地方、物件，创作者继续决定镜头、动作、节奏和风格取舍。

## Scope

本 change 包含：

1. 定义阶段职责和下游不可越界行为。
2. 区分 immutable assets 和 generative decisions。
3. 建立角色、场景、道具的内部 asset contract。
4. 将导演工作台从“直接重画画面”调整为“生成 ShotPlan，再消费 approved assets”。
5. 将九宫格分镜目标定义为 layout / action / background generation + approved asset composition。
6. 将关键帧目标定义为 start/end state，而不是重新定妆。
7. 将视频目标定义为 motion / transition，不重新设计角色、场景、道具。
8. 保留创作者空间：稳定模式为默认，创作模式允许受控变化，实验模式允许高风险重绘但不得覆盖官方资产。
9. 梳理旧纠偏方案的保留、降级和停止主用路径。
10. 建立 product-equivalent acceptance runner，避免用独立脚本或 mock runner 替代产品验收。
11. 明确任务提示和缺失资产提示，使新手知道当前该确认、补齐或返修什么。
12. 将默认图片模型对齐为 Xima 当前主用 `azure/gpt-image-2`，并把模型默认值、迁移逻辑和可用模型探针纳入同一方案，同时保留 Gemini 图片模型作为可选内置模型。
13. 建立 phase-based Implementation Gate，使全量任务只能按明确边界、依赖、文件范围和验证方式分批实现。

## Non-Goals

本 change 不包含：

1. 一键全自动完整大片。
2. 要求新手一开始补全所有动作资产。
3. 把所有生成都变成静态贴图。
4. 禁止高级用户实验性重绘。
5. 把 prompt 管理变成主流程必经步骤。
6. 继续把 prompt-only repair 或 asset-copy fallback 包装成最终产品定义。
7. 同时维护多套承接文档；本 change 只使用 `openspec/changes/stage-contract-product-solution/`。

## Expected Impact

完成后：

- 前期 approved 的角色、场景、道具资产会成为下游默认使用的契约。
- 导演工作台不会默认重新设计 approved assets。
- 九宫格分镜仍能表达构图、动作、场景和节奏，而不是复制定妆图。
- 视频不会默认把 official character 交给模型重新解释。
- 缺动作资产时，系统会给创作者明确下一步，而不是静默生成漂移结果。
- 任务提示会更显眼，阻塞原因和下一步动作不会只藏在日志或 manifest 里。
- 创作者仍可选择实验性重绘，但结果会被标记为风险产物，不覆盖官方链路。

## Verification Intent

本 change 至少需要验证：

- 验收 runner 必须和产品一致：复用产品同一套 service、asset routing、prompt assembly、provider/model config 和 manifest 写入逻辑。
- runner 可以是 CLI，但只能作为产品链路的薄包装；不得维护独立 prompt、独立 reference image 选择、独立 asset fallback 或独立生成路径。
- `source scan`、单元测试、构建和 mock runner 只能作为工程验证，不能单独构成产品验收通过。
- 真实生成验收必须使用真实 provider / model 配置和真实 `.env`。如果真实模型或平台不可用，只能记录 `blocked`，不能记录 `pass`。
- 真实验收必须产出 artifacts、manifest 和人工 `pass` / `fail` / `blocked` 结论。
- `completed` 不等于 `approved`。
- 下游产物记录 source asset ids、asset policy 和 review status。
- reference image role 不再只靠数组顺序表达。
- approved character / scene / prop assets 在下游默认可用。
- 九宫格不同 panel 有构图或动作差异，同时角色不漂移。
- 如果缺少必要 angle / action assets，系统明确提示补齐或标记 fallback，不把有限资产伪装成完整多角度/多动作验收通过。
- 视频使用 approved action frames 或明确进入实验/风险路径。
- 小兽验收中，角色不再变成棕色写实动物或普通猫型。
- 至少一个场景和一个道具镜头验证 scene / prop anchors 被保留。
- UI 中任务提示、阻塞提示和风险提示需要足够明显，能引导新手下一步操作。
- 默认图片模型切换必须覆盖 `modelConfigService` 和 `modelRegistry` 两套现有默认入口；不得把 `gemini-3-pro-image-preview` 当 legacy image model 迁回 Doubao，也不得移除它的可选内置模型入口。
- 已用 `.env` 中 rebuild key 验证 `GET https://rebuild.xima.ai/v1/models` 可列出 `azure/gpt-image-2` 和 `gemini-3.1-flash-image-preview`；未做真实图片生成扣费调用。后续实现验收仍需重新记录不含密钥的验证结果。
- 每个实现 phase 必须单独通过 Implementation Gate；不得把全部 tasks 作为一次性大实现开工。
