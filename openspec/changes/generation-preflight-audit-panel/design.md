# Generation Preflight Audit Panel Design

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 已读取 `docs/stacks/frontend-web.md`。
- 本 change 是生成链路可观测性 P0，使用独立目录：`openspec/changes/generation-preflight-audit-panel/`。
- 本轮只整理产品方案和技术方案，不进入产品代码实现。
- 进入实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。
- 2026-05-09 产品纠偏：Audit 定位为辅助解释和验收依据，不应额外阻断生成主流程；prompt 审计应按“用户可修改 / 项目配置 / 系统固定 / 自动追加 / 实际发送”拆解来源。
- 2026-05-09 追加边界：Audit 是观察层和解释层，不得以优化 Audit 为名修改主流程的 prompt 模板、拼接顺序、negative prompt、reference routing、model/provider 选择、fallback 或 provider payload 语义。

## Problem Statement

当前生成链路的问题不是“没有约束”，而是“约束不可见”。

系统内部存在这些决策：

- prompt 拼装。
- negative prompt 聚合。
- reference image selection。
- reference slot budget。
- dropped reference reason。
- `referencePackType` 路由。
- `routeVideoFrameInputs()` 对 start/end frame 的裁剪。
- `resolveVideoModelRouting()` 对 Sora / Veo / Doubao 能力的判断。
- `runVideoPreflight()` 和 prompt lint 的技术前置条件/提醒。
- `contractPolicy` 的 fallback / experimental / risk notes。

但用户点击生成前看不到这些决策。于是 UI 文案可能给出“官方定妆包已启用”的错觉，而真实 provider 请求里并没有 official pack reference pack。

## Product Correction: Audit Is An Assistant, Not A Gate

Audit 的产品定位是辅助用户理解“本次会怎样生成”，不是给主流程增加一个新的审批关卡。

因此后续设计必须遵守：

- Audit 不额外禁用生成按钮。
- 生成按钮是否可点，只由真实技术前置条件决定，例如 API key 缺失、没有任何可用输入图、provider 调用参数缺失。
- Audit 不修改主生成链路的产品 prompt 能力、拼接方式、reference 选择、模型路由或 fallback 行为。
- Prompt 来源拆解只是解释现有最终请求，不是重写、优化或增强 prompt。
- Audit 可以显示高风险，但高风险默认含义是“仍可生成，但不能直接作为官方验收依据”。
- Audit 必须告诉用户风险在哪里、为什么重要、在哪里修改，而不是只输出工程字段。
- Audit 的主要用户是创作者和验收者；工程排查信息应保留在高级详情中，而不是占据首屏。

正确的产品表达不是：

```text
BLOCKED: official pack prompt-only
```

而是：

```text
高风险，仍可生成：官方定妆只写入 prompt，没有作为图片参考传给模型。
生成后不能直接判定为官方保真；如需提高保真，请先验收九宫参考或首帧。
```

## Non-Mutating Boundary: Audit Does Not Optimize Product Prompt

Audit 优化的边界是“让已有生成请求可理解、可复核、可追踪”，不是“顺手提升生成效果”。这条边界必须作为后续 implementation 的硬约束。

允许做：

- 从已有生成请求或 prepared request 中读取最终 prompt、negative prompt、references、model options、provider payload summary。
- 为了保证 audit 与真实请求同源，抽取或复用现有 request builder，但必须保持输出 payload 语义不变。
- 给现有 prompt 增加来源标注、长度、digest、section mapping、copy/export summary。
- 优化 Audit UI 文案、结构、风险说明和高级详情。
- 在 metadata / manifest 中保存 sanitized compact audit summary。

不允许做：

- 修改主流程 prompt 模板、拼接顺序或 wording。
- 新增、删除、强化、弱化主流程约束，包括 identity lock、no-text、negative prompt、layout instruction 等。
- 改变 reference image 选择、排序、slot budget、drop rule、`referencePackType` 或 transport route。
- 改变 model/provider 选择、duration、aspect ratio、fallback、placeholder、repair mode 等执行语义。
- 因为 Audit 发现风险，就自动改写 prompt 或补充新的 provider input。

如果实现过程中发现主流程 prompt 能力确实需要优化，必须另开独立 change，单独说明产品目标、风险、测试和真实生成验收；不能混入本 Audit change。

验证要求：

- UI-only phase 只能改 `GenerationAuditPanel` 文案和展示结构，不动 request builder。
- 需要抽取 prepared request boundary 的 phase，必须用 targeted tests 证明真实 provider payload 仍与原执行路径一致。
- prompt section 的数据源必须指向现有字段、模板或自动追加规则；不能为了让 section 好看而改变最终 prompt。

## Current Coverage Assessment

截至 2026-05-09，现有 Audit 没有覆盖完整创作流程，只覆盖了 StageDirector 中两个生成产物路径。StageScript 和 StageAssets 中的剧本、角色、场景、道具、定妆流程还没有同等审计能力：

| 流程 | 当前 Audit 覆盖 | 现状判断 |
| --- | --- | --- |
| 剧本输入 / 项目配置 | 未覆盖 | 用户输入 raw script、语言、时长、视觉风格、模型选择会决定后续结构化结果；目前只有表单状态和长度提示，没有 audit/source breakdown。 |
| 剧本结构解析 | 未覆盖 | `parseScriptStructure()` 会把 raw script 解析成 characters、scenes、props、storyParagraphs 等结构化数据；没有记录 prompt 来源、模型、输入摘要、输出 diff 或解析置信度。 |
| 角色 / 场景 / 道具视觉提示词生成 | 未覆盖 | `enrichScriptDataVisuals()` / `generateVisualPrompts()` 会生成 visualPrompt、negativePrompt、artDirection；目前写入 promptVersions，但没有统一 audit summary。 |
| 分镜列表生成 | 未覆盖 | `generateShotList()` 会从结构化剧本生成 shots；没有记录哪些 story paragraph、角色、场景、道具进入了每个 shot，也没有 prompt 来源拆解。 |
| 剧本续写 / 全文改写 / 选段改写 | 未覆盖 | `continueScript*()`、`rewriteScript*()`、`rewriteScriptSegment*()` 会直接改 raw script；目前有字数截断和快照回退，但没有轻量 prompt 来源记录或改动摘要。 |
| 风格图推断 | 未覆盖 | `inferVisualStyleFromImage()` 会从上传图片推断 style prompt；目前不记录输入图摘要、模型、置信度之外的审计信息。 |
| 角色图生成 | 未覆盖 | `handleGenerateAsset('character')` 会生成或复用 visualPrompt、negativePrompt、shape reference、turnaround reference，并调用 `generateImage()`；没有 asset image audit。 |
| 场景图生成 | 未覆盖 | `handleGenerateAsset('scene')` 会追加 pure environment / no people 规则并调用 `generateImage()`；没有解释哪些是用户场景描述、哪些是系统固定规则。 |
| 道具图生成 | 未覆盖 | `handleGeneratePropAsset()` 会生成 prop visualPrompt、negativePrompt，并追加 object-only 规则；没有 audit 入口或 metadata summary。 |
| 角色标准图上传解析 / casting config | 未覆盖 | 上传角色标准图后会运行 metadata assessment 和 `generateCharacterCastingConfigFromImage()`；没有记录图片评估、模型、canonical prompt、official pack 候选来源。 |
| 角色定妆九宫 panel 生成 | 未覆盖 | `generateCharacterTurnaroundPanels()` 会生成 9 个角色视角描述；没有 prompt 来源拆解。 |
| 角色定妆九宫图片生成 | 未覆盖 | `generateCharacterTurnaroundImage()` 或 source-derived path 会产出 turnaround image；有 reviewStatus，但没有 generation audit summary 或 provider payload 摘要。 |
| 角色定妆 / official pack 验收 | 部分覆盖 / 非 Audit | `CastingPackReviewModal` 和 turnaround review 有人工验收状态，但不是统一 Audit；缺少“本次官方包由哪些图、prompt、评估结论组成”的审计摘要。 |
| 角色 / 场景 / 道具从素材库复用 | 未覆盖 | library reuse 会把 prompt、referenceImage、turnaround、version 等带入项目；没有显示复用来源、版本和对后续生成的影响。 |
| 九宫格 panel 文案生成 | 未覆盖 | `generateNineGridPanels()` 会生成 4/6/9 个 panel 描述，但没有可打开的 audit，也没有 prompt 来源拆解。 |
| 九宫格图片生成 | 已覆盖 | `NineGridPreview` 在生成动作前显示 `生成前检查`，完成后显示 `生成记录`；`buildStoryboardImageAuditSnapshot()` / `prepareStoryboardImageGenerationRequest()` 会记录 prompt、negative prompt、references、dropped references、renderer、summary。 |
| 九宫格图片重新生成 / 定妆重修 | 部分覆盖 | 复用 `handleConfirmNineGridPanels()` 路径时可产生 storyboard image audit；但 UI 仍按工程字段展示，缺少人类 readiness 和 prompt 来源拆解。 |
| 关键帧生成 | 未覆盖 | `handleGenerateKeyframe()` 有 preflight、reference selection、negative prompt 和 contract policy，但没有 keyframe audit snapshot builder，也没有 audit panel 入口。 |
| 关键帧定妆重修 | 未覆盖 | 会追加 repair prompt 和 continuity reference，但没有把这些拆成可审计来源。 |
| 首帧作为视频身份锚点验收 | 部分覆盖 / 不一致 | keyframe policy 可能读取 `generationAudit`，但 keyframe 生成当前不会稳定写入 audit summary，因此这里不是完整闭环。 |
| 视频生成 | 已覆盖 | `VideoGenerator` 有 audit 入口，`buildVideoAuditSnapshot()` / `prepareVideoGenerationRequest()` 会记录 final prompt、frame route、provider references、candidate references、summary。 |
| 视频失败记录 / 产物 metadata | 已覆盖 | video success/failure 都会写入 compact `generationAudit` summary 和 `auditSnapshotId` / `requestFingerprint`。 |
| 配音生成 | 未覆盖 | `generateDubbingAudio()` 当前没有 audit；如果未来要审计，应重点展示文本、语言、voice/model、音频格式和 provider payload 摘要。 |
| AI 动作建议 / prompt 优化 / 九宫翻译 / 九宫改写 | 未覆盖 | 这些是辅助文本生成，不是最终视觉产物，但会影响后续 prompt，应纳入轻量“输入来源记录”而非完整 provider audit。 |
| 导出 / acceptance manifest | 部分覆盖 | manifest 支持 `generationAuditSummaries`，但覆盖取决于上游产物是否写入 audit summary。 |

结论：

- 当前用户观察正确：可见的 Audit 入口主要只有九宫格图片和视频。
- 现有底层 audit service 也只实现了 `storyboard-image` 和 `video` 两类 snapshot builder。
- `GenerationAuditTarget` 虽然包含 `keyframe`，但尚未形成 keyframe builder、UI 入口和 metadata 写入闭环。
- 剧本与故事、角色与场景两个阶段目前更多依赖 progress log、promptVersions、reviewStatus 和局部弹窗，并没有统一 audit 模型。
- 这意味着“生成链路可观测性”只覆盖了部分主链路，不能说已经覆盖完整流程。

后续目标不应把所有按钮都做成同等重量的 Audit 面板，而应按风险分层：

1. **完整 Audit**：最终视觉产物和会影响官方验收的路径，包括角色/场景/道具图、角色定妆九宫图、官方包、九宫格图片、关键帧、视频。
2. **结构化 Pipeline Audit**：会重塑项目事实的阶段，包括剧本结构解析、视觉提示词补全、分镜列表生成、素材库复用。重点记录输入摘要、模型、输出 diff、复用来源和下游影响。
3. **轻量 Prompt 来源记录**：会影响后续生成但不是最终产物的文本辅助，包括剧本续写/改写、九宫 panel 生成、动作建议、prompt 优化、九宫翻译 / 改写。
4. **参数摘要**：配音、导出、manifest 等流程，记录输入文本、模型、格式和产物关联即可。

## Product Design

### Visibility Strategy

Audit 覆盖面会扩展到四个阶段，但 UI 不能等比例扩张。产品策略应区分“后台记录覆盖”和“前台可见入口”：

1. **Silent Record**
   - 默认持续生成 compact audit / pipeline / parameter summary。
   - 写入 artifact metadata、manifest/report 或 stage progress。
   - 不在主界面主动打断用户。
   - Settings 关闭 Audit UI 时，这一层仍保留，保证后续验收和排查可追踪。

2. **Compact Indicator**
   - 默认可见层，只在高价值位置露出一个轻量入口。
   - 位置包括：主要生成按钮旁、产物卡片状态区、stage header 的最近一次 summary。
   - 显示一行以内：`可生成` / `有风险` / `需补输入`，或一个带 tooltip 的检查图标。
   - 无风险时不铺开说明；低风险只保留图标或“查看生成依据”。

3. **On-Demand Detail**
   - 用户点击 compact indicator 后打开 drawer/modal。
   - drawer 默认只展开 summary、关键风险和建议动作。
   - prompt、reference、provider payload、JSON 永远放在折叠高级区。

4. **Review / Export Surface**
   - manifest、artifact review、official pack review 可以展示更完整的 audit summary。
   - 这是验收/复盘场景，不占用创作主流程首屏。

因此实现上不要把每个按钮都加一个显眼的 `Audit` 文案按钮，也不要在页面常驻审计面板。Audit 是“能打开、能追踪、风险能看到”，不是“处处展示”。

### Settings Toggle

Settings 中应增加全局显示开关：

- 建议名称：`显示生成审计提示`。
- 建议默认值：开启，但只使用 compact visibility。
- 关闭后：
  - 隐藏非阻断的 Audit badge、`生成前检查`入口、inline audit warning 和 tooltip。
  - 不影响主生成流程按钮、prompt 拼接、reference routing、model/provider options 或 fallback。
  - 不关闭后台 audit summary / manifest / artifact metadata 写入。
  - 不隐藏主流程原本的必要错误，例如 API key 缺失、必需输入缺失、provider 调用失败。
  - artifact review / manifest 中仍可查看审计结果，因为那属于验收和排查，不是主流程提示。

如果未来需要更细控制，可以从 boolean 演进为 `auditVisibility: 'off' | 'compact' | 'detailed'`，但第一阶段只做总开关，避免设置复杂化。

### Entry Points

审计能力应覆盖四个阶段，但入口形态按风险分层，不要求每个动作都弹同一个重型面板：

1. `剧本与故事`
   - 剧本解析 / 视觉提示词补全 / 分镜生成：提供 pipeline audit summary。
   - 续写 / 改写 / 选段改写：提供轻量 prompt 来源记录和改动摘要。
2. `角色与场景`
   - 角色 / 场景 / 道具图生成：提供完整 asset image audit。
   - 角色标准图上传解析、定妆九宫、official pack 验收：提供官方资产来源 audit。
   - 素材库复用：提供来源版本、复用字段、下游影响摘要。
3. `导演工作台`
   - 九宫格 panel 文案生成：提供轻量 prompt 来源记录。
   - 九宫格图片、关键帧、视频：提供完整 generation audit。
4. `成片与导出`
   - 配音：提供参数摘要和文本来源记录。
   - manifest / export：汇总前面所有 audit summary。

产品纠偏后默认优先做：

- 先把现有九宫格图片和视频 Audit 改成人能看懂。
- 同时补齐覆盖矩阵和目标分层，避免误以为 Audit 已覆盖全流程。
- 下一阶段优先补 `角色与场景` 和 `关键帧`，因为它们直接决定后续官方保真和视频身份锚点。

### UI Shape

推荐使用右侧 drawer 或 modal，但用户可见语义必须拆开：生成动作前使用“生成前检查”，生成结果使用“生成记录”，上传/复用/official pack 使用“资产来源”，人工确认使用“审核状态”，导出和验收使用“覆盖报告”。`Audit` 只作为高级详情或工程/验收语境中的术语，不作为主流程首屏高频文案。

默认展示应是面向创作者的生成准备摘要，而不是把完整 prompt 和 JSON 直接铺满：

- 顶部固定 `readiness strip`：`可生成` / `有风险，仍可生成` / `缺少必要输入`。
  - `缺少必要输入` 只解释已有技术前置条件，不代表 Audit 自己拥有阻断权。
  - `有风险，仍可生成` 是默认 warning 语义。
- 第二行显示 3 个面向用户的关键结论：
  - `身份参考`：已作为图片传入模型 / 仅写入 prompt / 未提供 / 被丢弃。
  - `视频输入`：九宫 9 图 / 九宫整图单参考 / 首帧 / 首尾帧 / 尾帧会被忽略。
  - `生成方式`：模型生成 / fallback / placeholder / 需要人工复核。
- 默认展开 `Summary` 和 `Constraints`。
- 默认折叠 `Prompt Details`、`References`、`Dropped`、`Provider Payload`、`Audit JSON`。
- 每个 warning 必须有“为什么重要”和“如何处理”的短句。

面板分区：

1. `Summary`
   - generation target：`storyboard-image` / `keyframe` / `video`
   - model id / provider / mode
   - readiness：`can-generate` / `risky-can-generate` / `missing-required-input`
   - 如果内部 snapshot 仍使用 `ready` / `warning` / `blocked`，UI 必须翻译成人类可理解的 readiness，不直接把 `BLOCKED` 当成产品结论。
   - 一句话风险摘要

2. `Prompt 来源拆解`
   - `用户可修改`：镜头描述、动作描述、摄影机运动、九宫格 panel 文案、用户手动编辑过的视频 prompt。
   - `项目配置`：视觉风格、语言、模型选择、画幅、时长、角色官方定妆包状态。
   - `系统固定规则`：模板、身份保持规则、no-text 规则、分镜布局规则、provider 能力路由、安全 / 格式要求。
   - `自动追加约束`：official casting lock、nine-grid guardrails、identityShapeGuard、尾帧忽略提示、prompt 压缩提示。
   - `实际发送给 provider`：最终 prompt、negative prompt、provider message role / parts 摘要。
   - 每个 prompt section 必须说明“这段为什么出现”和“用户在哪里能改”，不能只展示最终字符串。

3. `References`
   - 实际传入 provider 的 reference images
   - 顺序编号
   - role：character / action / scene / prop / storyboard / keyframe / video
   - sourceAssetId
   - authority：approved official pack / scene reference / prop reference / start frame 等
   - reviewStatus
   - 是否真的 sent to provider

4. `Dropped`
   - 被丢弃的 reference
   - drop reason：duplicate / budget exceeded / model unsupported / not selected / ignored end frame
   - 如果 official pack 被丢弃，必须高亮。

5. `Model Capability`
   - 是否支持 start frame
   - 是否支持 end frame
   - 是否支持 multi-reference image
   - 当前路由会忽略哪些输入
   - provider/model unknown capability 时显示 `must verify`，不能假装支持。

6. `Constraints`
   - required input issues：无 start frame、API key 缺失、provider 调用参数缺失。
   - 这些 issue 解释已有主流程技术限制；Audit 不新增自己的禁用规则。
   - warnings：缺动作资产、official pack prompt-only、九宫格 placeholder、尾帧会被忽略、reference 超限。

7. `Audit JSON`
   - copy JSON
   - 用于 bug report / manifest / artifact review。

### UI Interaction Details

- 在 Settings 开启时，`生成前检查`入口应作为 compact indicator 出现在关键生成点，不藏在高级模式里；生成后产物、资产来源和验收报告应使用各自语义入口。
- 在 Settings 关闭时，隐藏主流程中的 Audit 入口和非阻断提示，但保留 artifact review / manifest 中的审计记录。
- Audit 不额外控制主生成按钮 disabled。
- 如果主流程因技术前置条件不可生成，Audit 解释缺少什么输入以及如何补齐。
- 如果只有 warnings，主生成按钮可用，按钮附近显示 `有风险，生成后需人工复核`。
- 点击 warning 可跳转或展开对应区域，例如 `官方定妆包未传入 provider` 展开 `References`。
- 图片缩略图只显示低分辨率 preview；复制 JSON 不包含 base64。
- prompt 区域需要 copy prompt 按钮，但不要默认全展开，避免遮挡主要工作流。
- 对普通用户显示中文解释；对排查人员保留英文 code / sourceAssetId / provider field。
- 不在每个辅助 AI 文本按钮旁新增显眼 Audit 按钮；轻量记录应进入 stage summary 或 manifest。

### UX Rules

- 不用“已启用”这种含混文案。必须区分：
  - `sent as reference`
  - `prompt-only`
  - `not sent`
  - `ignored by model route`
  - `dropped by budget`
- 如果约束只是 prompt 文案，不得显示为硬锁。
- 如果 reference 没传给 provider，必须显示“未传入 provider”。
- 如果 end frame 被路由忽略，必须在生成前显示。
- 如果缺少必要输入，Audit 只解释原因；是否禁用生成按钮由主流程原有技术条件决定。
- 如果只有 warnings，生成按钮可用，但结果默认需要人工 review。
- 审计面板必须显示“本次 UI 承诺和实际请求是否一致”。例如 UI 文案显示官方定妆包，但 provider payload 没有 official pack reference 时，必须出现高风险 warning。
- Audit UI 的信息密度要低于主编辑界面；不能新增常驻右栏、全局浮层或多处重复 badge。

### Prompt Source Breakdown

用户提出的核心需求不是协议层 `system prompt / user prompt`，而是理解最终 prompt 的来源和可控性：

> 哪些内容是用户可以通过修改描述控制的，哪些是系统固定的，以及最终发送给 provider 的 prompt 大概是什么。

因此 prompt 审计不应把 `system prompt` / `user prompt` 当成唯一分类。当前主生成链路中，很多阶段最终仍会合并成一个 provider-level `user` message 或 image/video request text；如果 UI 直接显示 `system prompt`，会误导用户以为 provider 真实收到了一条独立 system role。

更准确的展示方式是：

| 分组 | 含义 | 示例 | 用户如何影响 |
| --- | --- | --- | --- |
| 用户可修改 | 来自当前镜头或九宫格内容的描述 | action summary、camera movement、panel description、手动编辑的视频 prompt | 修改镜头描述、编辑九宫格 panel、打开 prompt editor |
| 项目配置 | 来自项目级或资产状态的选择 | visual style、language、model、aspect ratio、duration、official pack approved state | 修改项目设置、模型设置、资产验收状态 |
| 系统固定规则 | 产品为保证格式和稳定性加入的模板规则 | no-text、分镜布局规则、身份保持规则、JSON 输出规则、provider 路由规则 | 普通用户不可直接改；模板配置或工程改动才能改 |
| 自动追加约束 | 系统根据当前状态临时追加 | official casting lock、identityShapeGuard、nine-grid guardrail、尾帧忽略提示、prompt 压缩提示 | 改变相关状态后自动变化，例如验收首帧 / 九宫、调整模型 |
| 实际发送 | 最终发给 provider 的文本和参数摘要 | final prompt、negative prompt、message role、image parts、provider field | 作为核对依据，默认折叠 |

UI 要回答：

- 这段 prompt 为什么会出现？
- 它来自哪个输入或规则？
- 用户能不能改？
- 能改的话从哪里改？
- 最终 provider 收到的是不是这段？

例如视频 prompt 可以拆为：

```text
用户可修改
- 动作：来自 shot.actionSummary
- 运镜：来自 shot.cameraMovement
- 九宫 panel 描述：来自 shot.nineGrid.panels

项目配置
- 风格：来自 project.visualStyle
- 语言：来自 project.language
- 模型 / 时长 / 画幅：来自视频设置

系统固定规则
- 视频连续性模板
- 身份保持规则
- provider 不支持尾帧时的路由说明

自动追加约束
- 官方定妆锁定提示
- identityShapeGuard
- 九宫模式 guardrail

实际发送给 provider
- role: user
- content: final prompt + image inputs
```

对图像和视频生成，`system/user` 只能作为 provider payload fact 展示：

- 如果 provider payload 里真的有 `role: system`，才显示 `System message`。
- 如果系统规则被合并进最终 prompt，只能显示为 `系统固定规则段`，不能伪装成 provider-level system prompt。
- 如果最终 payload 是 Gemini `contents[0].role = user` 或 video `messages[0].role = user`，Audit 应明确写“实际发送为 user message；以下系统规则是合并进 user prompt 的内部规则段”。

## Technical Design

### Core Type

新增共享类型，建议位置：`types.ts` 或独立 `services/generationAuditService.ts` 导出类型。

```ts
export type GenerationAuditTarget =
  | 'storyboard-panels'
  | 'storyboard-image'
  | 'keyframe'
  | 'video';

export type GenerationAuditSeverity = 'blocker' | 'warning' | 'info';

export interface GenerationAuditReference {
  index: number;
  role: 'character' | 'scene' | 'prop' | 'action' | 'turnaround' | 'storyboard' | 'keyframe' | 'video';
  sourceAssetId: string;
  authority?: string;
  reviewStatus?: string;
  transportStatus:
    | 'sent'
    | 'candidate-only'
    | 'prompt-only'
    | 'dropped'
    | 'ignored-by-model'
    | 'unsupported'
    | 'placeholder-only';
  providerField?: string;
  imagePreview?: string;
  imageDigest?: string;
  dropReason?: string;
  note?: string;
}

export interface GenerationAuditConstraint {
  severity: GenerationAuditSeverity;
  code: string;
  label: string;
  detail: string;
}

export interface GenerationAuditModelCapability {
  modelId: string;
  providerId?: string;
  supportsStartFrame: boolean;
  supportsEndFrame: boolean;
  supportsMultiReference?: boolean | 'unknown';
  payloadShape: 'prompt-only' | 'single-image' | 'start-end-image' | 'multi-reference' | 'unknown';
  ignoredInputs: string[];
}

export type GenerationAuditReadiness =
  | 'can-generate'
  | 'risky-can-generate'
  | 'missing-required-input';

export type GenerationAuditPromptControlType =
  | 'user-editable'
  | 'project-config'
  | 'system-fixed'
  | 'auto-appended'
  | 'provider-final';

export interface GenerationAuditPromptSection {
  id: string;
  label: string;
  controlType: GenerationAuditPromptControlType;
  source: string;
  text: string;
  editableHint?: string;
  reason?: string;
  providerRole?: 'system' | 'user' | 'none';
}

export interface GenerationAuditProviderPromptSummary {
  format: 'chat-messages' | 'gemini-contents' | 'image-request' | 'video-request' | 'unknown';
  systemMessageSent: boolean;
  userMessageSent: boolean;
  negativePromptSent: boolean;
  note?: string;
}

export interface GenerationAuditSnapshot {
  id: string;
  schemaVersion: 1;
  target: GenerationAuditTarget;
  shotId: string;
  shotRevision?: string;
  createdAt: number;
  status: 'ready' | 'blocked' | 'warning';
  readiness: GenerationAuditReadiness;
  prompt: string;
  negativePrompt?: string;
  promptLength: number;
  promptSource: 'generated' | 'edited' | 'compressed' | 'unknown';
  promptSections: GenerationAuditPromptSection[];
  providerPromptSummary: GenerationAuditProviderPromptSummary;
  referencePackType?: string;
  modelCapability: GenerationAuditModelCapability;
  providerPayloadSummary: {
    promptSent: boolean;
    negativePromptSent: boolean;
    imageFields: Array<{ field: string; sourceAssetId?: string; digest?: string }>;
    omittedFields: string[];
  };
  references: GenerationAuditReference[];
  droppedReferences: GenerationAuditReference[];
  constraints: GenerationAuditConstraint[];
  promiseMismatches: GenerationAuditConstraint[];
  riskNotes: string[];
}
```

`sentToProvider: boolean` 不够精确，因为 video 失败的核心正是“用户以为官方包启用，但实际只是 prompt-only”。必须使用 `transportStatus` 表达传输状态。

`status: 'blocked'` 是内部风险级别或 legacy 字段，不应直接等同产品阻断。UI 必须使用 `readiness`：

- `can-generate`：没有明显风险或缺失输入。
- `risky-can-generate`：有高风险，但主流程仍可生成，结果需要人工复核。
- `missing-required-input`：主流程已有技术前置条件未满足，Audit 只解释原因，不新增阻断。

`promptSections` 是把最终 prompt 变成人能理解的关键字段。它不按 provider 协议硬拆 `system/user`，而是按来源和可控性拆分。`providerPromptSummary` 才记录真实 provider payload 是否存在 system message。

### Snapshot Builders

新增 `services/generationAuditService.ts`，只做纯函数，不依赖 React。

建议 API：

```ts
export const buildStoryboardImageAuditSnapshot = (input: {
  shot: Shot;
  scriptData: ProjectState['scriptData'];
  panels: NineGridPanel[];
  visualStyle: string;
  referencePackType: string;
  prompt: string;
  negativePrompt?: string;
  renderer: 'model' | 'placeholder-canvas';
  maxReferences: number;
}): GenerationAuditSnapshot => { ... };

export const buildVideoAuditSnapshot = (input: {
  shot: Shot;
  scriptData: ProjectState['scriptData'];
  videoPrompt: string;
  selectedModel: string;
  routedFrames: ReturnType<typeof routeVideoFrameInputs>;
  modelRouting: ReturnType<typeof resolveVideoModelRouting>;
  preflightIssues: PromptLintIssue[];
}): GenerationAuditSnapshot => { ... };
```

### Prepared Request Boundary

审计 snapshot 不能由 UI 另行猜测。实现时应引入“准备生成请求”的边界：

```ts
export interface PreparedGenerationRequest<TPayload> {
  audit: GenerationAuditSnapshot;
  payload: TPayload;
}
```

推荐新增：

- `prepareVideoGenerationRequest(...)`
- `prepareStoryboardImageGenerationRequest(...)`

实际生成调用必须消费 `PreparedGenerationRequest.payload`，审计面板展示 `PreparedGenerationRequest.audit`。这样可以避免“面板说传了 A，真实请求传了 B”的新问题。

P0 如果暂时不抽出完整 request object，也必须用 tests 保证 audit 和实际调用参数来自同一组变量：

- final prompt 是传给 provider 的 prompt。
- routed start/end image 是传给 provider 的 start/end image。
- `referencePackType` 是传给 `generateNineGridImage()` 的实际 options。
- placeholder renderer audit 与实际 renderer 分支一致。

### Data Sources

九宫格 image audit：

- `getRefImagesForShot()` / `selectShotReferenceImages()` 提供 selected / dropped references。
- `generateNineGridImage()` 的 options 提供 `referencePackType`。
- 如果走 `generateAssetLockedStoryboardImage()`，snapshot 必须标记 renderer 为 `placeholder-canvas`。
- panel descriptions 进入 final prompt 时，audit 显示 `panel descriptions included`；否则 warning。

视频 audit：

- `buildVideoPrompt()` 和 `buildVideoOfficialCastingPrompt()` 之后的 final prompt。
- `buildVideoPrompt()` 内部的用户可改字段：action summary、camera movement、nine-grid panels、language、visual style。
- `buildVideoOfficialCastingPrompt()` 和 `ensureNineGridVideoPromptGuardrails()` 产生的自动追加约束。
- `routeVideoFrameInputs()` 提供实际 start/end input。
- `resolveVideoModelRouting()` 提供 start/end frame 支持。
- `runVideoPreflight()` 提供 blockers / warnings。
- `buildShotAssetBundle()` 提供 action/official/scene/prop references，但要区分“候选 reference”和“实际 sent to provider”。
- 当前视频服务实际只接收 `startImageBase64` 和 `endImageBase64`，因此 official pack reference 若不是 start/end frame，必须显示 `not sent to provider`。

prompt section 数据源建议：

- 九宫格 panel 拆分：拆出 split system template、split user template、character consistency block 的内部来源；同时记录当前 provider 实际是否只发送单条 user prompt。
- 九宫格图片：拆出 image prefix、panel template、image suffix、no-text constraint、official lock、negative prompt、referencePackType。
- 视频：拆出 video template、action/camera/panel/user-edited prompt、official casting lock、identityShapeGuard、model capability notes、final provider prompt。
- keyframe：后续接入时按同样结构拆出 user visual prompt、style anchor、identity lock、negative prompt、provider payload。

### Sanitization

审计 JSON 必须可安全复制：

- 不包含 API key / headers / endpoint secrets。
- 不包含完整 base64 图片。
- 图片只记录 `imageDigest`、role、sourceAssetId、thumbnail-safe preview flag。
- prompt 可以完整复制，但必须标记来源和长度。
- provider payload 只记录字段名和 digest，不记录二进制内容。

### UI Components

建议新增：

- `components/StageDirector/GenerationAuditPanel.tsx`
  - 展示 snapshot。
  - 支持 copy JSON。
  - 支持 thumbnail preview。
- `components/StageDirector/GenerationAuditButton.tsx`
  - 小按钮，放在生成按钮旁或高级区域。

接入点：

- `components/StageDirector/NineGridPreview.tsx`
  - 在确认生成图片前显示 audit。
- `components/StageDirector/VideoGenerator.tsx`
  - 在“开始生成视频”按钮附近显示 audit button / warning summary。
- `components/StageDirector/index.tsx`
  - 负责组装 snapshot，因为它掌握 project、shot、prompt、routing、preflight。

### Persistence

P0 可以先不持久化完整 audit 历史，但生成完成时应至少把 snapshot summary 写入产物：

- `shot.nineGrid.contractPolicy.riskNotes`
- `shot.interval.contractPolicy.riskNotes`
- acceptance manifest 中的 `auditSnapshot` 或 `auditSummary`

完整 JSON 可在 UI 中复制。后续再决定是否存入 IndexedDB/localStorage。

保存策略：

- `contractPolicy.riskNotes` 只保存人类可读 summary。
- 完整 audit JSON 不默认塞进项目状态，避免大文本和隐私风险。
- 真实验收 runner / manifest 可以保存 sanitized audit summary。
- 每个 artifact 至少保存 `auditSnapshotId` 或 `requestFingerprint`，便于把产物和审计对应起来。

### Failure Handling

审计面板本身不修复生成质量，也不新增生成阻断，只负责阻止误判：

- missing required input：解释主流程为什么当前不可生成，以及用户应补哪类输入。
- warning / high risk：生成按钮仍可用，但结果自动 pending review，不能作为官方验收通过依据。
- audit 中出现 `official-pack prompt-only / not sent to provider` 时，不允许 UI 文案说“官方定妆包硬锁”。
- audit 中出现 `placeholder-canvas` 时，不能把九宫格标为正式 storyboard pass。
- 如果实现里仍有 `auditBlockerCount` 参与 disabled，应在产品纠偏阶段移除这层耦合，只保留已有主流程技术条件。

## Phased Recommendation

### Phase 0: Product Correction And Prompt Source Design

先修正现有 Audit 的产品口径，不改生成链路：

- Audit 不新增阻断主流程。
- 顶部从工程状态改成人类 readiness。
- prompt 从最终字符串改为来源拆解。
- 不修改主流程 prompt 模板、拼接方式、reference routing 或 provider payload 语义。
- 工程字段和 JSON 默认折叠到高级详情。

收益：先让功能从“工程 bug 渠道”变成“创作者能理解的辅助审计”。

### Phase 1: Audit Snapshot Pure Functions

先实现纯函数和 tests，不碰 UI。

收益：能快速证明系统能解释“实际发了什么”。

### Phase 2: Prepared Request Boundary

把 video/storyboard 的 prompt、reference、payload、audit 组装收敛到同一边界。

收益：审计面板不会和真实请求分叉。

边界：这一步只能消除重复组装和暴露同源数据，不能改变 prompt assembly、reference routing、model/provider options 或 fallback 的输出语义。

### Phase 3: Video Audit Panel

优先视频，因为当前最容易出现“用户以为锁定了角色，但 provider 实际只收到首帧或九宫参考”的误解。

收益：生成前暴露“official pack 没有作为 provider reference 发送”的事实，并说明用户应改哪个描述或验收哪个视觉锚点。

### Phase 4: Storyboard Image Audit Panel

接入九宫格图片生成。

收益：生成前暴露 model renderer / placeholder canvas、panel prompt source、reference order。

### Phase 5: Persist Audit Summary Into Artifacts

把 audit summary 写入 contract policy / manifest。

收益：artifact review 有可复现证据。

## Risks

- 面板信息过多会吓到普通用户。解决：默认显示 summary 和风险，advanced 展开详细 prompt/reference。
- 误把 candidate references 当成 sent references。解决：type 中强制使用 `transportStatus`，并增加 provider payload summary。
- provider capability 不确定。解决：显示 `unknown / must verify`，不伪造能力。
- 只做面板但不改验收。解决：acceptance 必须引用 audit snapshot。
- 面板和真实请求不一致。解决：引入 prepared request boundary，实际生成和 audit 共用同一个 payload 准备结果。
- 把 Audit 做成新的强制审批会打断创作主流程。解决：Audit 只解释风险，不额外 disabled 生成。
- prompt 来源拆解如果不准确，会继续变成工程噪音。解决：每个 section 必须绑定真实输入字段、模板或自动追加函数，并显示用户是否可修改。
- 把内部系统规则误称为 provider system prompt 会制造错误理解。解决：只有 provider payload 真实包含 `role: system` 时才显示 system message；否则显示为内部系统规则段。

## Default Recommendation

默认先做产品纠偏闭环：

1. 保留现有 audit snapshot / prepared request boundary，不先重写生成链路。
2. 移除 Audit 自己参与主按钮禁用的产品语义，只保留主流程真实技术条件。
3. 顶部改为人类 readiness：`可生成` / `有风险，仍可生成` / `缺少必要输入`。
4. 增加 prompt 来源拆解：用户可修改、项目配置、系统固定规则、自动追加约束、实际发送。
5. 把 provider field、sourceAssetId、完整 JSON 放到高级详情。
6. 生成产物继续写入 audit summary，支持后续人工验收和工程排查。

不建议先做复杂可视化、历史审计库或新的审批 gate；先让“本次生成到底发生了什么、我能改哪里、为什么有风险”变得可见。
