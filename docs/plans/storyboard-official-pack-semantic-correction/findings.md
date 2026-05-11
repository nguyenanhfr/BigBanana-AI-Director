# 九宫格分镜与官方定妆包语义纠偏发现记录

## 已确认事实

- 右侧九宫格 panel 描述来自当前镜头动作、机位、场景和角色身份。
- 有 approved official pack 时，九宫格图片确认路径会选择 `generateAssetLockedStoryboardImage()`。
- `generateAssetLockedStoryboardImage()` 会抽取 official pack 中的前视角色资产，然后用 canvas 画到每个 panel。
- 当前 canvas 合成只使用粗略位置和景深变化，不真实使用 panel action description 渲染角色姿态、场景或道具。
- 这解释了为什么描述与当前动作相关，但图片看起来九格都一样。

## 产品判断

- 这是旧方案残留，不是单纯生成质量问题。
- 旧方案为了防止角色漂移，把角色身份保真提升成了图像渲染路径。
- 该方案短期保住了角色像素，但破坏了 storyboard 的产品语义。
- 既然该方案被推翻，就不应包装成 fallback / diagnostic 新入口；storyboard 维度应清除旧代码残留。

## 推荐默认选择

采用模型渲染正式九宫格，并把 official pack 作为高优先级身份参考。

理由：

- 当前目标不是做官方角色贴纸预览，而是做可作为视频输入和人工验收依据的分镜。
- 正式分镜必须同时具备身份一致、动作阶段、场景锚点、构图差异。
- 如果模型漂移，应该进入 review / repair 和 feasibility 复查，而不是用旧 canvas 路径伪装通过。

## 初步代码排查

- `buildNineGridImageRequest()` 已把 panel descriptions 拼入九宫格图片 prompt，这是新方案可利用的基础。
- 当前 official storyboard lock prompt 存在风险：它把 scene、action、camera、grid composition 放在低于 identity 的位置，容易让模型保角色但忽略分镜语义。新方案需要改成“identity 不可漂移，同时 action / scene / composition 也是正式 storyboard 必达条件”。
- 当前 shot reference selection 在 official lock 场景优先选择 identity references。official pack 多图可能吃满 5 张预算，导致 scene / prop / action anchors 被挤出请求。新方案需要 storyboard-specific reference selection，而不是只把全部 official pack 图片往前排。
- 当前 generation audit 已能记录 renderer、sent references、dropped references 和 panel descriptions。后续应利用它证明 `renderer: 'model'`，而不是继续保留 `placeholder-canvas` storyboard 分支。
- 当前 acceptance runner 存在 `storyboardCharacterMode: 'asset-lock'` 路径。正式验收前必须改为默认 model-rendered storyboard path，并确认它复用产品同一套 request builder、reference selection、prompt assembly 和 provider config。

## Feasibility Verdict

结论：初始为 `needs smaller scope`，已完成最小准备项后进入 model-rendered storyboard 实现；真实 artifact 仍未通过产品验收。

已确认可用基础：

- `generateNineGridImage()` 会把 `referenceImages`、`aspectRatio`、`negativePrompt` 和 `referencePackType` 传给 `generateImage()`。
- 默认 image model 是 `gemini-3-pro-image-preview`，Gemini 路径会把 data URL reference images 作为 `inlineData` 放进 `generateContent` parts，并通过 `imageConfig.aspectRatio` 传递画幅。
- OpenAI-compatible image path 会在有参考图时切到 `/images/edits`，把参考图转换为 `image[]` multipart files。

## 2026-05-07 Provider Request And Product Optimization Findings

用户提供的 `audit-storyboard-image-shot-1-digest0babea065977` 暴露出新的产品层根因：有官方定妆不等于造型九宫已经进入真实 provider request。

当前 Xima 图片生成链路：

```text
StageDirector
-> buildNineGridImageRequest()
-> prepareStoryboardImageGenerationRequest()
-> generateNineGridImage()
-> generateImage()
-> Xima image endpoint
```

当 active image model 是 `gemini-3-pro-image-preview` 时，实际走 Gemini `generateContent` JSON 协议：

```text
POST /v1beta/models/gemini-3-pro-image-preview:generateContent
```

本地开发环境会先请求：

```text
POST /api/model-proxy?base=https://rebuild.xima.ai&endpoint=/v1beta/models/gemini-3-pro-image-preview:generateContent
```

再由 Vite dev proxy 转发到 Xima。proxy 只转发 method、headers 和 body，不重组 body。

实际 request body 只包含：

- `contents[0].role = "user"`
- `contents[0].parts[0].text = finalPrompt`
- `contents[0].parts[n].inlineData = selected reference image data URL payloads`
- `generationConfig.responseModalities = ["TEXT", "IMAGE"]`
- `generationConfig.imageConfig.aspectRatio`

不会作为独立 provider 字段发送：

- `referencePackType`
- `outputMode`
- `panelCount`
- `sourceAssetId`
- `authority`
- `reviewStatus`
- `officialPackRole`
- `dropReason`
- `negativePrompt`

`negativePrompt` 只会被拼进 `finalPrompt` 的 `NEGATIVE PROMPT` 文本段，不是独立 API 参数。

用户这次审计中真正被发送的 reference images 是：

1. `char_1:officialPack:...:source`
2. `scene_1`
3. `prop_1`
4. `prop_2`
5. `prop_3`

被本地 reference budget 丢弃的是：

- `char_1:officialPack:...:0`
- `char_1`
- `char_1:canonical`
- `char_1:turnaround`

其中 `char_1:turnaround` 是已验收造型九宫参考。也就是说，这一轮不是 Xima API 把造型九宫丢掉，而是产品侧 reference selection 已经在发送前把造型九宫挤出预算。

产品层判断：

- `identityReference: sent` 当前只能说明有 approved official source 进入 provider request，不能说明造型九宫或 official pack main 进入 provider request。
- 3 张 prop reference 占用了 5 张参考图预算中的 3 个槽位，容易让模型把木箱/发光盒变成画面主语，覆盖 panel 的眨眼、前爪微动和镜头景别语义。
- `角色一致性已通过` 不等于 `分镜语义已通过`。当前 UI 状态需要拆分，否则会把 identity pass 误读成 storyboard pass。
- 整图一次生成 2x3 / 3x3 contact sheet 天然难以保证每个 panel 都符合景别、机位、动作阶段和构图要求；需要 selected-panel repair 或 panel-first generation 承接。

### Does Sending The Real Character Turnaround Prevent Drift?

结论：把真实角色造型九宫发进图片模型可以显著提高身份一致性概率，但不能保证分镜不偏移，也不能保证每格分镜语义通过。产品上不得把 `turnaround sent` 当成自动 pass，只能作为更强的身份锚点进入人工验收。

原因：

1. 当前 provider request 只发送 `inlineData` 图片数组，没有发送每张图的语义角色字段。`turnaround`、`scene`、`prop`、`source` 这些语义只在本地 audit 中存在，provider 侧只能靠 prompt 和图片顺序推断。
2. 造型九宫本身是 grid / turnaround sheet，模型可能把它理解成“要生成另一张定妆展示图”或“网格结构参考”，而不是把它当作每个 storyboard panel 的角色身份锚点。
3. 整张 2x3 / 3x3 contact sheet 是一个高复杂度多目标任务：模型同时要遵守 layout、角色、场景、道具、动作阶段、景别、机位和 no-text 规则。即使角色九宫送达，panel 语义仍可能失败。
4. 如果角色文字描述、官方标准描述或旧 visualPrompt 与真实角色九宫不一致，模型可能在 text 和 image 之间折中，造成身份或造型偏移。官方上传图/已验收造型九宫必须成为最高优先级事实，过期或冲突的角色文字应降级或重写。
5. scene/prop reference 会竞争注意力。当前失败样例中多个 prop 进入预算后，木箱/发光盒成为画面主语，覆盖了眨眼、前爪微动和近景构图。
6. prompt 会经过压缩和 5000 字符上限处理，negative prompt 也只是拼进文本，不是独立 provider 参数。长 prompt 中的 panel 约束可能在实际 `finalPrompt` 中被压缩或截断。
7. Xima / upstream 对多 `inlineData` 的数量、大小、顺序权重和是否完整转发仍需 provider request manifest 与官方 API 对比验证，不能只看本地 selected references。

因此默认产品策略不是“发真实九宫后直接过”，而是：

```text
真实角色九宫必须 sent
-> 分镜生成仍为 pending semantic review
-> 按 panel 验收 identity / action / camera / scene / prop
-> 不合格 panel 进入 selected-panel repair
```

推荐验证矩阵：

- A：official source only。验证 source 单图是否足以保身份。
- B：real character turnaround only。验证造型九宫是否提升身份一致性，是否诱导定妆展示图。
- C：official source + real character turnaround。验证 source 与 turnaround 组合是否优于单图。
- D：official source + real character turnaround + scene。验证场景加入后是否仍保身份。
- E：official source + real character turnaround + scene + required prop only。验证必要道具是否可控。
- F：official source + real character turnaround + scene + all props。作为对照，验证多 prop 是否抢占画面主语。
- G：single-panel generation / repair。验证单格生成是否比整图 contact sheet 更容易同时满足 identity 和 panel semantics。

每个 run 必须记录：

- final provider endpoint 和 sanitized request body。
- `inlineData` digest、mime、sourceAssetId、role、是否 critical identity。
- `finalPrompt` 长度、是否压缩、是否截断。
- manual verdict：identity、panel action、camera/shot size、scene/prop relevance、layout/no-text。
- 不允许把 code path pass、audit ready 或 reference sent 写成 visual pass。

推荐默认优化顺序：

1. 补真实 provider request manifest：记录 endpoint、api format、model、finalPrompt length、是否压缩、`parts.length`、每张 `inlineData` 的 digest/mime/sourceAssetId、aspectRatio、dropped references。
2. 修 reference budget：官方定妆通过时，造型九宫或 official pack main 必须优先进入 provider request；prop 只有被当前 panel 明确需要时才进入预算。
3. 拆 UI 验收状态：区分 `角色一致性`、`关键身份参考已发送`、`分镜语义验收`。
4. 先做 `selected-panel repair`：选中失败 panel，单独重生成并回填到原网格，保留 repair audit history。
5. 长期改为 `panel-first generation`：单 panel 逐张生成，程序拼接九宫/六宫，布局由代码保证，失败只重跑单格。

后续与官方 API 对比时必须核对：

- Xima 是否支持并正确转发 Gemini `contents[].parts[].inlineData` 多图。
- Xima 是否完整转发 `generationConfig.imageConfig.aspectRatio`。
- `responseModalities: ["TEXT", "IMAGE"]` 是否与官方期望一致。
- 官方是否支持单独 negative prompt；当前产品没有单独字段。
- 官方是否支持 reference role / image role；当前产品没有把角色、场景、道具角色 metadata 发给 provider。
- Xima 是否对 `inlineData` 数量、大小或 mime type 有隐式限制。
- 如果切 OpenAI-compatible image route，应核对 `/images/edits` multipart `image[]` 是否完整转发。

### 2026-05-07 Direct Xima API Research Result

本轮按用户要求先做 research-only 直连接口验证，没有改产品代码。

关键事实：

- `GET /v1/models` 当前 key 返回 18 个模型；可见图片模型为 `gemini-2.5-flash-image`、`gemini-3-pro-image-preview`、`gemini-3.1-flash-image-preview`。
- 当前 key/group 未列出 Seedream image 模型；`doubao-seedream-5-0-260128` 直连 `/v1/images/edits` 返回 `HTTP 503 model_not_found`。
- `gemini-3-pro-image-preview` direct `generateContent` 携带 `char_1:turnaround + scene_1` 后，数分钟无 HTTP response，本轮记录为 transport evidence，不形成视觉 verdict。
- `gemini-3.1-flash-image-preview` direct `generateContent` 携带 `char_1:turnaround + scene_1` 成功生成 3x3 storyboard grid。
- 同模型携带 `char_1:turnaround + scene_1 + prop_1 + prop_3` 在 5 分钟内未返回，记录为 timeout。

成功 artifact：

```text
docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-direct-xima-gemini-flash-turnaround-matrix/gemini-31-flash-turnaround-scene-v1/gemini-31-flash-turnaround-scene-v1.png
```

Sanitized manifest：

```text
docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-direct-xima-gemini-flash-turnaround-matrix/gemini-31-flash-turnaround-scene-v1/request-manifest.json
```

Manual verdict：

```text
fail_identity_body_shape_drift
```

视觉结论：

- 结果不是角色定妆展示图，已经进入林间溪流、木桥、湿石环境，并形成 3x3 分镜 layout。
- 小兽表面特征部分保住：薄荷绿绒毛、奶油粉脸、翠绿大眼、脸颊绿三角、粉色小爪、白花和金环都可见。
- 但 identity 仍失败：用户指出最关键问题是身体被拉长，生成图把 approved turnaround 中低矮球型/圆角团子小兽变成了更高、更直立的身体。
- `低矮球型 / 圆角团子 / squat plush blob` 不是风格偏好，而是 critical identity constraint；只要身体比例被拉长，就不能判为角色一致。
- 分镜语义只达到 partial：panel 间有推进，但多个格子的动作/构图重复，近景爪子测试、俯视/top-down beat、远端视角 tension 没有稳定兑现。
- 加入 required props 后本轮 direct run 超时，说明 prop reference 仍需要严格预算，不能默认把多 props 全塞进 provider request。

产品含义：

- 可以进入下一步产品端 input 整改，但边界应是“提高 critical identity reference 到达率 + 增加 manifest + 减少无关 prop 干扰”，不是把真实九宫 sent 直接标记为 storyboard pass。
- 成功生成样本支持继续整改，但产品层不能写死“小兽球型”。必须把“角色特异的轮廓和身体比例”作为硬身份锁：对小兽是低矮球型/圆角团子，对其他角色应来自各自 approved reference / turnaround / identity profile。
- `selected-panel repair` 仍必要，但 identity body-shape drift 不是只修某个 panel 的小问题；产品侧 prompt / reference budget / 验收状态必须先能明确拦住身体比例漂移。

### 2026-05-07 Body Shape Lock Matrix Result

用户指出上一轮 direct API 成功图最严重问题是身体被拉长，不再是 approved turnaround 中的低矮球型/圆角团子。基于这个纠偏，本轮只做 research-only direct API 对照，不改产品代码。

三个 body-shape lock run 均使用：

```text
gemini-3.1-flash-image-preview
/v1beta/models/gemini-3.1-flash-image-preview:generateContent
```

结果：

- `bodylock-grid-turnaround-scene-v1`
  - 输入：`char_1:turnaround + scene_1`
  - 输出：3x3 storyboard grid
  - verdict：`partial_pass_body_shape_locked_storyboard_semantics_partial`
  - 结论：硬性球型身体约束有效，身体明显比上一轮更接近低矮圆球；但分镜动作和镜头仍 partial。
- `bodylock-grid-turnaround-only-v1`
  - 输入：`char_1:turnaround`
  - 输出：无场景 3x3 identity/action grid
  - verdict：`pass_for_identity_reference_grid_only`
  - 结论：去掉 scene/storyboard 压力后，模型能较好保住球型身体和表面身份；说明 reference 本身可被模型读取。
- `bodylock-single-panel-turnaround-scene-v1`
  - 输入：`char_1:turnaround + scene_1`
  - 输出：single panel
  - verdict：`partial_pass_single_panel_body_shape_and_scene`
  - 结论：单格更容易同时保住球型身体和场景动作，但粉爪、花、耳环等表面细节仍会漂移。

更新根因假设：

```text
不是 Xima 完全没有消费 turnaround，
而是 3x3 storyboard/contact sheet 任务中，
模型会把 body shape 当作可变风格，除非 prompt 把低矮球型轮廓提升为最高身份约束。
```

产品含义：

- 下一步产品端 input 整改应该先做小边界，不应直接大改为完整 panel-first。
- 必须新增 character-specific shape identity guard：根据当前角色的 approved reference / turnaround / identity profile 生成不可漂移轮廓、身体比例、体态和标志性结构；`低矮球型 / 圆角团子 / squat plush blob` 只适用于本次小兽 fixture，不是产品固定文案。
- `identityShapeGuard` 必须是产品侧自动生成并可被用户修正的版本化资产，不能是隐藏 prompt 片段：
  - 自动生成版本只能作为初稿，默认状态为 `pending-review`。
  - 用户可审阅、编辑、重新生成、确认和回滚。
  - 用户确认或编辑后的版本优先级高于自动初稿。
  - 每次 storyboard request 必须锁定当时使用的 guard version，写入 audit / manifest。
  - 如果用户在 repair 或验收中指出形体漂移，应能把反馈追加到 guard，形成新版本，后续生成自动继承。
- `char_1:turnaround` 仍应作为 critical identity reference 进入 provider body。
- props 仍需强预算；scene/storyboard 压力会拉扯身份细节。
- 即使 body-shape lock 有效，整图九宫仍只能进入 semantic review，不能自动 pass。

已处理阻断点：

- Prompt priority：已改为 scene/action/camera/grid composition 与 identity 同为 mandatory storyboard requirements。
- Reference budget：已新增 storyboard-specific reference selection，official lock 场景优先保留 official identity anchor，并保留 scene/action/prop 关键锚点。
- Runner parity：正式 runner 默认改为 model-rendered storyboard path，删除 storyboard asset-lock pass 路径。

真实 runner 结果：

- `artifacts-model-storyboard-env-v3`：Gemini image path 进入 model renderer 后 socket closed / `fetch failed`。
- `artifacts-model-storyboard-env-v4`：OpenAI-compatible `gpt-image-1-mini` path 返回 `No available channel`。
- `artifacts-model-storyboard-env-v5`：`xima-doubao-seedream-5-0-260128` 成功生成 model-rendered storyboard artifact。
- 人工验收修正：`fail`，分类 `identity drift + storyboard semantics missing + artifact contamination`。该输出不是“身份保住但分镜失败”，而是即使按贴图/定妆展示标准也不合格：角色被重画成更标准猫型玩偶，偏离原始小兽低矮团子体；同时没有溪流、旧木桥、巨树、冲入浅溪、滑倒、叉腰、走向桥等分镜推进，且右下 panel 有可见水印/文字。
- `artifacts-deep-fix-v6`：runner 和产品正式 storyboard request / generation audit 路径对齐后，真实验收 blocked 于 reference transport。请求选择了 official source、`scene_01`、`prop_01`、`prop_02`、`prop_03` 五张 reference，但 provider 侧只有本地 official source image 可上传，四张 scene/prop signed TOS URL 已过期并被跳过。
- 深层根因更新：当前失败不是单一 prompt 问题，而是三层问题叠加：
  - 旧路径把 official pack 当 renderer，导致伪分镜。
  - reference selection 曾优先 3x3 turnaround sheet，诱导模型生成定妆展示图。
  - 现有 scene/prop references 是不可再传输的过期签名 URL，即使产品请求选择了正确锚点，也不能实际送达 provider。

## 待验证问题

- 当前 `generateNineGridImage()` 在官方定妆包参考图存在时，是否能稳定消费最多 5 张参考图。
- 当前 active image model/provider 在 scene/prop references 刷新后，是否能稳定消费 official identity + scene + prop 多参考图；不能只看 builder 输出。
- storyboard-specific reference budget 如何同时保住 official identity anchor、scene anchor、approved action asset 和关键 prop。
- 当前 prompt template 是否足够强调 panel descriptions、scene anchors 和动作阶段对图像渲染的约束。
- 正式 runner 默认路径是否已经与产品模型渲染路径一致。当前 `artifacts-deep-fix-v6` 已证明 request builder / audit / selected references / product path evidence 一致，但被过期 reference transport 阻断。
- 2026-05-07 用户验收反馈：九宫格验收时可能只有单个 panel 不符合要求，但当前九宫预览只支持整组重新生成图片或重新生成描述，不能针对选中的单个 panel 单独修改、重生成并回填到原九宫中。
- 单格失败不应强迫用户放弃另外 8 个已通过 panel。后续需要设计 `single-panel repair` 或 `selected-panel regeneration` 能力，并明确它与整图九宫的拼接、审计、身份锚点和人工 verdict 的关系。

## 风险

- 直接回到模型生成路径会增加身份漂移风险。
- 如果只删除旧路径但不先排查 provider payload、reference 预算和 prompt 优先级，新方案可能只是把问题从“伪分镜”换成“模型幻觉”。
- 如果只改 prompt 不改默认分支，用户看到的问题不会消失。
- 如果只改默认分支但不清理 runner 和测试，旧 asset-lock 路径仍会被验收链路复活。
- 如果真实验收只看角色像不像，会再次漏掉动作/场景缺失。
- 如果没有单格修复入口，九宫验收会把“1 格失败”升级成“9 格重跑”，增加额度消耗、用户等待时间和回归风险，也会让已通过 panel 的人工判断无法稳定复用。

## 2026-05-08 Product Real Model Acceptance Findings

本轮真实产品 runner 结果证明：

- `identityShapeGuard` 已真实进入 storyboard prompt、generation audit、provider request manifest 和 Stage Contract report。
- official source 与 official turnaround sheet 已作为 `criticalIdentity: true` 的 image parts 进入 Gemini `generateContent` provider body。
- scene 和两个关键 prop 也真实进入同一个 provider request，不再是只存在于 selected reference audit。
- Stage Contract report 现在记录 provider endpoint、5 个 input image digest 和 storyboard output hash，可用于复核“哪些图真实 sent”。

用户人工验收已将真实 artifact 判定为 fail：

- 结果只是接近，不能通过。
- 相比原始角色 `/Users/zzh/Desktop/xiaoshou.png`，细节差别很大。
- 最关键失败点：没有保持低矮球型 / 圆角团子轮廓，生成结果把球型身体变得更直立。
- 这是 `fail_identity_body_shape_drift`，不是轻微风格偏差。
- 同时仍有部分 panel 缺失角色或角色缩成不可验身份的远景/背影；如果每格都要求可验角色身份，第 1、第 6、第 9 格至少应进入人工失败或 repair 队列。
- 这说明当前 body shape guard 仍不足以压住小兽最核心的身体比例和姿态约束，也不能自动解决每格角色可见性、动作 beat、镜头语义和故事推进。

产品判断更新：

- `critical turnaround sent + identityShapeGuard` 是必要能力，且已被真实模型验收证明会进入 provider request。
- 真实九宫格本轮应记录为 `fail_identity_body_shape_drift`，不能因为 provider request 正确或角色大体像就自动 pass。
- 后续 guard 必须把“不可直立化”写成可审阅、可编辑、可版本化的角色级硬约束：低高比、贴地低重心、无独立躯干、短小或隐藏式肢体、侧背视仍保持圆球团子 silhouette。
- 下一步默认不再继续堆整图 prompt；应推进 selected-panel repair / panel-first generation，让失败 panel 独立重生、回填并保留 repair audit。

## 2026-05-08 Original Xiaoshou Prompt Retry Findings

基于原始 `/Users/zzh/Desktop/xiaoshou.png` 重新提炼后，最关键的 prompt 事实不是“圆润可爱”，而是更具体的身体几何：

- 正面是横向更宽的低矮圆球/圆角团子，宽度大于高度。
- 侧面和背面仍是完整毛绒圆球，不是竖向背脊或站立身体。
- 头身一体，脸盘嵌在毛球前侧；不能生成独立头、脖子、肩膀、胸腹或腰线。
- 粉色小爪只从底部露出，不能变成长腿或二足站姿。
- 动作表达必须服从体型；宁可动作幅度小，也不能把球型身体直立化。

v3 真实模型结果：

- 新 guard 确认进入 provider request audit，包含 `正面轮廓必须横向更宽`、`侧面和背面仍是圆球团子`、`球型直立化 / vertical upright ball / standing oval body`。
- 生成图相比 v2 明显改善：多格保住更低矮、更横向的毛绒圆团，背面/侧面更像原始角色。
- 仍不能自动 pass：部分远景格身份不可验，花/耳环等标志性细节随角度丢失，分镜动作仍 partial。

产品判断：

- 更细的 body-geometry prompt 是有效增量，但仍不足以替代人工验收。
- 后续应把这类失败反馈沉淀为用户可确认的 `identityShapeGuard` 新版本，而不是每次临时改 runner prompt。
- 如果用户确认 v3 仍失败，下一步不应继续堆整图 prompt，应该进入 selected-panel repair 或 panel-first generation。
