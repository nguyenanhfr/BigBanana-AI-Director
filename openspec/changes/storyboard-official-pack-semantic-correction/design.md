# Change Design: storyboard-official-pack-semantic-correction

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本 change 是九宫格分镜与官方定妆包语义纠偏，使用独立目录：`openspec/changes/storyboard-official-pack-semantic-correction/`。
- 本轮只整理问题、偏差、方案和验收，不进入产品代码实现。
- 进入实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## Problem

当前实现把 official pack 的角色像素直接合成进九宫格：

```text
approved official pack
  -> extract front asset
  -> draw same asset into each storyboard panel
  -> save as nineGrid.imageUrl
```

这会把“角色身份保真”变成“角色贴图复用”。它绕开了真正的图像生成模型，也绕开了 panel 描述中的动作、场景、构图和阶段变化。

## Semantic Boundary

推荐边界：

| Artifact | Product Meaning | Should Control | Must Not Become |
| --- | --- | --- | --- |
| `officialPack` | 角色身份权威 | 形体、脸、服装、材质、颜色、标志物、负面漂移约束 | 分镜渲染器 |
| `nineGrid.panels` | 分镜叙事计划 | panel 顺序、景别、角度、动作阶段、场景关系 | 仅供 UI 展示的文字 |
| `nineGrid.imageUrl` | 分镜图像证据 | 真实场景、动作、构图变化和角色一致性 | 官方角色贴图占位 |
| `keyframe` | 视频起止画面证据 | 单个时间点的画面锁定 | 代替完整分镜推进 |
| `video` | 动作连续性证据 | 运动与时间推进 | 静态分镜验收 |

## Current Bias

旧路径的偏差：

1. **身份保真优先级过高且实现层级错误**  
   正确做法是让 official pack 成为参考和约束；当前做法是直接把官方角色像素贴进去。

2. **九宫格描述与九宫格图像脱节**  
   右侧 panel 描述来自 `actionSummary` / `cameraMovement`，但左侧 canvas 合成只使用粗略位置，不使用动作语义。

3. **分镜验收被替换成身份占位验收**  
   当前图像可能满足“角色像官方”，但不满足“这一镜如何发生”。

4. **视频起始输入风险被后移**  
   如果视频使用这种九宫格作为输入，会把没有动作/场景推进的占位图传给视频模型。

## Recommended Solution

默认方案：`official pack as identity reference, image model as storyboard renderer`。

实现原则：

1. 九宫格正式生成默认走 `generateNineGridImage()` 或等价的模型渲染路径。
2. approved official pack 作为最高优先级 reference pack 和 prompt guardrail 注入。
3. panel descriptions 必须参与图像生成 prompt，而不是只参与 UI 展示。
4. `generateAssetLockedStoryboardImage()` 的 storyboard 维度路径作为被推翻的旧方案清除，不新增 fallback / diagnostic 产品入口。
5. 验收 runner 与产品路径一致：正式 storyboard artifact 必须来自模型渲染路径，而不是 canvas 贴图合成。

## Feasibility Investigation Before Implementation

新方案把角色一致性风险交还给图像模型，因此不能只等真实生成失败后再复盘。进入产品代码实现前，必须先完成以下可行性排查：

1. **Provider payload capability**
   - 验证当前 active image model 的 provider adapter 是否真实接收 `referenceImages`、`negativePrompt`、`aspectRatio` 和 `referencePackType`。
   - 不得只看 builder 输出；必须确认 `generateNineGridImage()` 到 `generateImage()` 的参数没有被下游丢弃。
   - 若模型/通道不支持多参考图，实施前必须记录为 blocker 或改为更小 reference set，不能假设 provider 会使用全部参考。

2. **Storyboard-specific reference budget**
   - 当前 reference 预算上限通常为 5。official pack 多图如果吃满预算，会挤掉 scene / prop / action anchors，导致“角色像但湿石、木桥、前爪试探缺失”。
   - 新方案需要单独定义 storyboard reference 选择策略：至少保留 1 张 official identity anchor；有 scene reference 时保留 1 张 scene anchor；有 approved action asset 时优先于静态 official pack 追加；prop reference 只在关键道具相关镜头进入预算。
   - 被丢弃的官方或场景参考必须进入 audit summary，便于判断生成失败是模型问题还是输入预算问题。

3. **Prompt priority correction**
   - 当前 official storyboard lock prompt 不能把 scene/action/camera 降成可忽略信息。
   - 推荐语义是：official identity 是不可漂移硬约束，同时 panel action、scene anchors、composition progression 也是正式 storyboard 的必达条件；二者冲突时不得通过重绘角色来解决动作，也不得通过忽略动作来保角色。
   - `buildNineGridImageRequest()` 必须在 prompt 中包含 panel descriptions、scene/action anchors、identity guardrail 和 negative prompt；targeted test 需要直接断言这些字段。

4. **Audit and runner parity**
   - `prepareStoryboardImageGenerationRequest()` 的 audit 必须显示 `renderer: 'model'`，并列出 sent / dropped references。
   - `scripts/accept-character-casting-storyboard.mjs` 不能以 asset-lock runner 作为正式验收默认路径；正式 acceptance 必须复用产品同一套 request builder、reference selection、prompt assembly 和 provider config。

5. **Preflight feasibility verdict**
   - 代码实现前先产出 feasibility verdict：`ready` / `blocked` / `needs smaller scope`。
   - `ready` 的最低条件是：模型路径能接收 reference images；official identity anchor、scene anchor 和 panel descriptions 能同时进入请求；runner 默认路径与产品路径一致。
   - 如果这些条件不成立，不能进入“默认切 model renderer”的实现，只能先修 provider payload 或 reference selection。

## Alternative Considered

### Option A: 保持 canvas 合成并增加更多位置变化

优点：

- 身份最稳定。
- 工程改动小。

缺点：

- 仍然无法表达踮脚、探出、前爪试探、桥面和湿石等动作/场景语义。
- 继续混淆 official pack 和 storyboard。

结论：废弃。不再作为 placeholder / fallback / diagnostic 产品路径保留；实现阶段应清理 storyboard 维度旧代码残留。

### Option B: 官方定妆包先生成每个动作姿态资产，再拼九宫格

优点：

- 身份和动作都可能更稳定。

缺点：

- 等于新增动作资产准备层级。
- 与当前“不要新增用户可见前置层”的方向冲突。

结论：不作为本轮默认方案。

### Option C: 模型渲染九宫格，official pack 作为强参考

优点：

- 保留分镜的动作和场景语义。
- 不新增用户流程层级。
- 失败可进入 review / repair，而不是用占位图伪装成功。

缺点：

- 角色漂移风险比 canvas 贴图高，需要验收和 repair。

结论：推荐默认方案。

## Implementation Boundary

后续实现的最小边界：

- 先完成 feasibility investigation，并记录 `ready` / `blocked` / `needs smaller scope` 结论。
- 调整九宫格确认图片生成路径，使 official pack shot 默认且仅走模型渲染 storyboard 路径。
- 清理 storyboard asset-lock canvas 合成路径及其正式 runner 入口。
- 增加 targeted tests。
- 更新 docs/progress。

明确不做：

- 不删除 official pack。
- 不新增 motion contract 或 action asset 准备台。
- 不新增 fallback / diagnostic storyboard UI 或开关。
- 不把一次 prompt 强化写成真实验收 pass。

## File Ownership

预计实现会涉及：

- `components/StageDirector/index.tsx`
  - 调整 `handleConfirmNineGridPanels()` 中 official pack 默认分支。
- `components/StageDirector/NineGridPreview.tsx`
  - 如当前 UI 曾暴露 placeholder/fallback 状态，清理对应 storyboard 入口；不新增 diagnostic 控件。
- `services/ai/shotService.ts`
  - 确认/强化九宫格 image prompt 对 panel action、scene anchor、official identity 的表达；修正 identity prompt 不应压低 scene/action 语义。
- `services/shotAssetContractService.ts` / `components/StageDirector/utils.ts`
  - 如当前 5 图预算会挤掉 scene/action anchors，新增或调整 storyboard-specific reference selection。
- `services/browserAssetLockedStoryboardService.ts`
  - 删除 storyboard asset-lock export / wrapper；如 keyframe 仍依赖同文件，保留 keyframe 部分。
- `services/nodeAssetLockedStoryboardService.ts`
  - 删除 runner 侧 storyboard asset-lock wrapper；如 keyframe 仍依赖同文件，保留 keyframe 部分。
- `services/assetLockedStoryboardCompositionService.ts`
  - 删除 storyboard composition 逻辑；如 keyframe composition 仍复用同文件，只做最小拆分。
- `services/generationAuditService.ts`
  - 清理 storyboard `placeholder-canvas` audit 分支和相关测试期待，确保正式 storyboard request 只允许 model renderer。
- `scripts/accept-character-casting-storyboard.mjs`
  - 正式 storyboard acceptance 默认走 model-rendered path；删除 asset-lock storyboard 作为 pass 路径。
- `tests/stageDirectorCharacterConsistency.test.ts`
  - 覆盖 default path 使用 model renderer、official references 仍注入、storyboard asset-lock 调用被移除。
- `tests/generationAuditService.test.ts` / `tests/characterCastingAcceptanceFixture.test.ts`
  - 删除或改写巩固 storyboard placeholder 路径的测试。
- `docs/plans/storyboard-official-pack-semantic-correction/progress.md`
  - 记录实现和验证结果。

如果实现发现需要新增未列文件，先更新本 design 的 File Ownership。

## Acceptance

工程验收：

- targeted tests 证明 official pack storyboard 走 `renderer: 'model'` 和 `generateNineGridImage()`。
- targeted tests 证明产品代码和正式 runner 不再调用 storyboard `generateAssetLockedStoryboardImage()`。
- targeted tests 证明 official identity reference、scene/action anchors 和 panel descriptions 没有在 request builder / audit 中丢失。
- `npm run check:utf8` 和 `npm run build` 通过。

产品验收：

- 用“小兽从覆苔湿石后探出，踮脚走向半旧木桥前缘”的镜头生成九宫格。
- 人工检查 9 格是否有动作阶段差异：探出、后缩、前爪试探、靠近桥缘、观察对岸等。
- 人工检查场景是否出现湿石、木桥、桥面/对岸空间关系。
- 人工检查小兽身份是否保持：薄荷绿色圆滚体型、绿色大眼、粉色脸颊/脚掌、头花、金色耳环。
- 若动作/场景通过但身份漂移，manifest 使用 `manualVerdict: fail`，失败分类记录为 `identity drift`，进入 reference / prompt / model feasibility 复查。
- 若身份通过但动作/场景不成立，manifest 使用 `manualVerdict: fail`，失败分类记录为 `storyboard semantics missing`，不能作为正式九宫格。
- 若 runner 选择了 scene/prop references 但 provider 传输层无法附加这些 reference，manifest 使用 `manualVerdict: blocked`，并要求刷新或重新上传 reference 后重跑，不能静默用部分 reference 生成并作为验收证据。
