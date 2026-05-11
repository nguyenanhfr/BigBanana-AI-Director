# Change Proposal: storyboard-grid-video-anchor-contract

## Why

用户在导演工作台中选择了 `storyboard-grid` 九宫视频模式，并且九宫弹窗显示“已验收身份锚点”。从产品语义看，这应表示视频阶段会使用当前已验收九宫分镜作为视频的视觉锚点。

但当前实现存在语义错位：

1. `videoInputMode = storyboard-grid` 只记录用户选择了九宫视频模式。
2. `nineGrid.contractPolicy.reviewStatus = approved` 只记录九宫图通过人工验收。
3. 视频生成实际判断九宫模式时，还要求 `startKf.imageUrl === nineGrid.imageUrl`。
4. “通过为视频身份锚点”按钮不会写入首帧；只有“整图用作首帧”才会把九宫图复制到 start keyframe。
5. 因此用户可以处于“UI 显示九宫已验收 + 视频模式选九宫”，但 provider 请求仍只使用一个普通 start keyframe，audit 显示 `frameRoute = start only`、`identityReference = prompt-only`。

这会造成两个直接问题：

- 用户以为“九宫视频模式 = 使用当前九宫图”，但系统实际把九宫图和首帧绑定成隐式前置条件。
- 九宫图重新生成、首帧被替换、上传或复制后，`startKf` 与 `nineGrid` 容易脱钩，视频阶段退化为 prompt-only 或 stale start-frame 路径。
- 角色从官方定妆图进入九宫时缺少更高标准的身份验收；剧本/分镜文案若写入 `身体`、`踮脚`、`行走`、`肢体动作` 等暗示，模型会顺势补出不存在的躯干或四肢。

## Scope

本 change 只修复九宫分镜到视频生成之间的输入契约和 UI 语义。设计依据优先参考官方 API role 语义，而不是当前实现里的历史等值判断。

包含：

1. 明确定义：`storyboard-grid` 视频模式默认消费当前已验收九宫的 9 个有序 panel 作为 9 张 `reference_image`，不是依赖 start keyframe 的图片相等性。
2. 当 `shot.videoInputMode === 'storyboard-grid'`、`shot.nineGrid.status === 'completed'`、`shot.nineGrid.imageUrl` 存在且已人工验收通过时，系统应自动从当前九宫生成 9 张有序参考图并发送给支持多参考图的模型。
3. “通过为视频身份锚点”应足以让当前九宫进入九宫视频模式；不要求用户再点“整图用作首帧”，也不增加二次确认弹窗。
4. “整图用作首帧”应改名为 `复制整图到首帧` 或等价文案，并只保留为关键帧动作；它不表达单图参考 fallback，也不再是九宫视频模式的隐式必需步骤。
5. 一张九宫 contact sheet 只算 1 张参考图；只有实际发送 9 个 panel reference 时，UI/audit 才能表达为“9 张分镜图已发送”。
6. 如果模型/provider 不支持 9 张 `reference_image`，必须在生成前阻断或进入明确标注的 `九宫整图作为单张参考图` 兼容模式，不能复用 `复制整图到首帧` 来表述，也不能静默退化成 prompt-only。
7. 当 start keyframe 语义写着“九宫格分镜全图”但图片不是当前 `nineGrid.imageUrl` 时，审计必须提示 stale grid/keyframe mismatch。
8. 在角色官方定妆图进入九宫前增加剧本/分镜形象守卫：分镜可以描述动作、镜头、场景和情绪，但不能改写角色外观、体型、肢体结构、服饰或材质。
9. 九宫验收必须高于普通图片验收：只有每个 panel 都保持官方角色核心形象，九宫才能标记为 `approved` 并进入视频锚点链路。

## Non-Goals

不包含：

1. 重新生成 9 张 AI panel 图；默认只从当前 approved 九宫 artifact 做确定性裁切，或复用已有 panel artifact。
2. 承诺视频模型一定能完美按九宫 1->9 顺序生成。
3. 重新设计“小兽”角色规格或官方定妆包；本 change 只要求九宫生成和验收严格服从现有官方定妆事实。
4. 调整官方角色定妆包生成、验收或 official pack 主事实来源。
5. 重写所有视频模型 provider payload。
6. 改变关键帧首帧/尾帧普通视频模式的基本逻辑。

## Recommended Product Semantics

默认推荐：

> `storyboard-grid` 视频模式自动消费当前已验收九宫的 9 个有序 panel，作为 9 张 `reference_image`；普通 `keyframes` 视频模式消费 start/end keyframes。

九宫模式下：

- 官方角色定妆图是角色外观唯一事实来源；剧本/分镜不得新增或修改角色身体结构。
- 对“小兽”这类角色，九宫中必须保持“球形毛绒主体、无独立躯干/人形身体”的身份约束；允许场景互动和轻微姿态变化，但不能长出与官方图不一致的身体、腿、手臂或服饰。
- 9 个 panel 是 sequence/storyboard references，不是视频第一帧画面。
- 发送 9 张图时使用官方 `content[]` 多图 role 语义，每张图的 role 都是 `reference_image`。
- 一张九宫整图只作为单图参考兼容 fallback，必须显示为 `九宫整图作为单张参考图` / `single-grid-reference` 或等价文案，不能用 `复制整图到首帧` 表述，也不能让用户误以为已发送 9 张图。
- 视频 prompt 继续包含 1->9 顺序和禁止分屏/拼贴 guardrails。
- `identityReference` 只有在当前九宫 panel references 被发送给 provider 时才显示为 `sent-reviewed-storyboard` 或等价状态。
- 若九宫未通过人工验收，默认不允许标记为身份锚点；可生成实验结果时必须显示 `experimental / pending-review`。

备选但不推荐：

- 继续要求用户点“整图用作首帧”。这个方案实现最小，但 UI 容易误导，且会把九宫 contact sheet 当作视频开场画面，和“九宫只是顺序参考”的产品语义冲突。
- 直接把九宫 contact sheet 作为单张 `reference_image`。这个方案可以作为 provider 不支持 9 张参考图时的兼容模式，但产品上必须明确这是“九宫整图作为单张参考图”，不是“复制整图到首帧”，也不是“九宫 9 张图输入”。

## Verification Intent

完成后至少验证：

- 选择 `storyboard-grid` 且当前九宫图已 approved 时，即使 `startKf.imageUrl !== nineGrid.imageUrl`，视频请求也发送 9 张有序 `reference_image`。
- “通过为视频身份锚点”后，不需要点击“整图用作首帧”，也不需要二次确认，即可让视频审计显示 9 张九宫参考已发送。
- 视频 audit 的 `sourceAssetIds` 包含 `ng-...` storyboard asset，而不是只包含 `scene-...-start` keyframe。
- 视频 audit 不再把这种状态标成 `prompt-only`。
- 当 provider payload 只发送一张九宫整图时，audit/UI 必须标为 `九宫整图作为单张参考图` 兼容 fallback，不能标成 9 张参考图，也不能标成首帧。
- 如果九宫未 approved，视频生成前应阻断或显示 experimental warning，不能展示为已验收身份锚点。
- 如果任一九宫 panel 改写官方角色形象，例如从球形无身体变成有躯干/明显四肢/人形动作，九宫不能通过身份锚点验收。
- 剧本/分镜生成前应将会改变角色外观的词句改写为身份安全表达，并在 audit 中记录 rewrite/warning。
- 如果 provider/model 不支持 9 张 storyboard reference images，生成前必须明确提示，不得静默 fallback。
- `node --test` targeted tests、`npm run check:utf8`、`npm run build` 通过。
