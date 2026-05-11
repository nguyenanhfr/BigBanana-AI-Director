# Manual Review Issues And Fix Plan

## Workflow check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本轮只整理问题、根因和修复方案，等待 review，不改产品代码。
- 本轮需要记录到既有 `docs/plans/character-casting-offset-acceptance/`，因为问题都属于官方定妆锁定验收链路。
- 成功标准：三个问题都有可追踪根因、默认修复方案、验证方式和风险边界。
- 失败标准：继续用文字 checklist 替代原始参考图验收，或在未 review 前继续堆 prompt / 改代码。

## Current source verification

- 当前分支：`codex/character-casting-official-pack`。
- 当前工作区已有大量上一轮未提交改动，本轮未触碰产品代码。
- 已核对 `progress.md`：上一轮已经把 storyboard / keyframe 从 `model-redraw` 纠偏到 `asset-locked-composite`，但该策略只保证不重画角色，不保证角度、动作和视频身份稳定。
- 已核对 `components/StageAssets/CastingPackReviewModal.tsx`：`isBusy` 只在图组标题右侧显示小型 loading；checklist 的 `通过` / `失败` / `全部通过` 控件没有 disabled。
- 已核对 `services/browserAssetLockedStoryboardService.ts`：`extractFrontAsset()` 固定裁切 `turnaroundSheetImage` 左上 cell，`generateAssetLockedStoryboardImage()` 将同一个 asset 画到所有 panel。
- 已核对 `components/StageDirector/index.tsx` 与 `components/StageDirector/VideoGenerator.tsx`：视频阶段仍调用 `generateVideo(prompt, startImage, endImage, ...)`，官方定妆只作为 prompt 文案和“重修视频”入口存在，没有像素级锁定或动作资产门禁。
- 已核对 `types.ts` 与 `services/characterActionAssetService.ts`：仓库已经有 `CharacterActionAsset`、动作 key 推断、approved action asset 选择和 missing action asset 检测能力，但视频生成还没有正面使用这条链路。

## Review feedback

用户手动验证发现三个问题：

1. 任务提示不够明显。
2. 九宫格分镜预览里各个角度几乎都是同一张角色图，没有角度差异。
3. 视频生成后角色完全变样。

验收口径纠正：

- 官方定妆验收必须以原始参考图 / approved official pack 图像身份为准。
- 不能把“仍有绿眼、花、耳环”等文字拆项作为通过标准。
- 只要整体角色身份、体型、比例、材质或关键轮廓相对原始参考图明显变化，就应判定 fail。

## Issue 1: task feedback is too weak

### Evidence

截图中定妆包生成状态只显示在弹窗右上区域：

```tsx
{isBusy && (
  <div className="flex items-center gap-2 text-xs text-[var(--text-tertiary)]">
    <Loader2 className="w-4 h-4 animate-spin" />
    正在生成定妆包...
  </div>
)}
```

位置：`components/StageAssets/CastingPackReviewModal.tsx`

### Root cause

- `isBusy` 状态只作为小型 inline status 出现在右上，视觉权重低。
- 主内容区域仍可见大量验收控件，用户不容易判断当前任务是否已经进入后台生成。
- 没有展示任务阶段、预计等待、当前不可操作原因或明确的阻塞 overlay。
- 如果生成耗时较长，用户看到的反馈像“局部小 loading”，不是“当前正在执行关键任务”。
- `markAllPass()`、每项 `通过` / `失败` 按钮、`只修正脸部` / `只修正体型/轮廓` 按钮当前没有根据 `isBusy` 禁用，容易让用户在生成中误操作。

### Recommended fix

默认方案：在 `CastingPackReviewModal` 内增加“任务状态横幅 + 内容区域 busy overlay”。

- 顶部标题区下方增加高权重 status banner：
  - `正在生成官方定妆包`
  - `步骤：上传图解析 -> 定妆包生成 -> 等待人工验收`
  - 明确提示“生成期间无法通过验收，完成后再检查图像”。
- 图组区域加半透明 busy overlay，避免用户误以为当前图已经是最终输出。
- 生成按钮、通过按钮、修正按钮全部 disabled，并展示原因。
- 若超过阈值时间，例如 30 秒，展示“仍在生成，请勿关闭页面；任务完成后会自动刷新”。

### Alternatives

- 轻量方案：只把右上角小状态改成更醒目的 pill。改动小，但仍不够清晰。
- 重方案：引入全局任务中心 / toast 队列。后续可做，但不适合当前最小修复。

### Verification

- Source scan:
  - `CastingPackReviewModal.tsx` 包含 busy banner 文案。
  - `isBusy` 时 `markAllPass` / checklist controls disabled。
- Browser manual check:
  - 上传角色图进入生成后，弹窗首屏能直接看到任务状态。
  - 用户无法在生成中误点“全部通过”。

## Issue 2: nine-grid storyboard angles are identical

### Evidence

截图为 `九宫格分镜预览`，右侧面板描述写了不同角度：

- 正面
- 左前侧平视
- 右前侧平视
- 轻俯视
- 轻仰视

但左侧图像中 9 个格子都复用了同一个正面小兽资产。

相关实现：

```ts
const extractFrontAsset = async (turnaroundSheetImage: string): Promise<HTMLCanvasElement> => {
  ...
  ctx.drawImage(image, 0, 0, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);
}
```

```ts
const asset = await extractFrontAsset(turnaroundSheetImage);
...
ctx.drawImage(asset, drawX, drawY, drawWidth, drawHeight);
```

位置：`services/browserAssetLockedStoryboardService.ts`

runner 内也有同类逻辑：

```js
const extractFrontCharacterAssetFromPack = (turnaroundSheetDataUrl) => { ... }
const characterAsset = extractFrontCharacterAssetFromPack(turnaroundSheetImage);
```

位置：`scripts/accept-character-casting-storyboard.mjs`

### Root cause

- asset-lock 修复为了避免模型重画角色，只裁切了 official pack 的左上格正面资产。
- `generateAssetLockedStoryboardImage()` 将同一个 `asset` 复制到所有 storyboard panels。
- 九宫分镜的 `panels` 文案和图像合成没有绑定；`cameraAngle` / `shotSize` 只影响右侧文本，不影响选择哪个 official pack cell。
- 当前实现解决了“不重画角色”，但牺牲了角度、动作、构图差异。
- 更深一层的问题是：当前 asset-lock 把“角色身份锁定”和“分镜表达”混成了同一步。为了不重画角色，它直接复制静态角色资产；但分镜真正需要表达的是镜头构图、动作阶段、空间关系和叙事节奏。只复制角色资产会让分镜失去意义。

### Recommended fix

默认方案：将 asset-lock 从“单一 front asset 复制”升级为“分镜 layout 生成 + approved angle/action asset 合成”。

原则：

- 分镜仍然需要生成，但生成的对象不是“重新设计角色”。
- AI / 规则层负责生成 panel layout、背景、镜头远近、角色在画面中的位置、运动方向、动作阶段和叙事节奏。
- 角色图像本体只能来自 approved official pack cell 或 approved action asset，不能在 storyboard image step 里被模型重画。

分层方案：

1. 从 approved `turnaroundSheetImage` 切出 9 个 angle cell asset，而不是只切左上角。
2. 每个 `NineGridPanel.cameraAngle` 映射到最接近的 official pack angle cell：
   - front / 正面 -> front full body 或 front half body
   - left / 左前 / 左侧 -> left side
   - right / 右前 / 右侧 -> right side
   - back / 背面 -> back
   - top / 俯视 -> top-angle
   - low / 仰视 -> low-angle
3. 从 `NineGridPanel` / shot action 推断需要的 action asset：
   - run / slip / walk / hands-on-hips / close-up / neutral。
   - 如果有 approved action asset，优先使用动作资产。
   - 如果没有动作资产，使用 angle cell fallback，但必须记录 `actionFallback = true`，并提示“动作表达不足，需要生成动作资产”。
4. storyboard image 生成改成两层：
   - 背景/构图层：可以由模型或 canvas 生成，不包含重画角色。
   - 角色层：只 composite approved angle/action asset，按 panel layout 放置、缩放、遮挡和裁切。
5. 每个 panel 记录：
   - `sourceCellIndex`
   - `sourceActionAssetId`
   - `angleFallback`
   - `actionFallback`
   - `placement`
6. 如果 official pack 缺视角或动作资产缺失，不静默伪装成完整分镜；UI 需要提示该 panel 是低表达 fallback。

回答当前产品问题：

- 不需要“重新生成一次角色”。角色不应重新生成。
- 仍然需要生成分镜，因为要生成的是镜头方案、背景、构图、动作阶段和 panel layout。
- 当前直接 copy 左上正面 asset 到 9 格是不够的；它只能证明角色不漂移，不能满足分镜可用性。
- 正确目标是：角色像素来自官方资产，分镜表达来自 layout/action/background 生成。

实现边界：

- `GenerateAssetLockedStoryboardImageOptions` 需要增加 `panels?: NineGridPanel[]` 或一个轻量 `PanelAngleDescriptor[]`，否则 canvas service 无法知道每格应使用哪个视角。
- runner 的 `generateAssetLockedStoryboardDataUrl()` 也需要接收 panels，并把 `panelAssetMap` 写入 manifest。
- 还需要接入 `CharacterActionAsset`：
  - 对每个 panel 优先选 `sourceActionAssetId`。
  - 没有 approved action asset 时才 fallback 到 `sourceCellIndex`。
  - fallback 结果必须在 UI 和 manifest 中可见。
- keyframe 可以继续默认用 front asset；本问题只修九宫格预览角度一致性。

### Alternatives

- 用图片模型重新生成多角度：不推荐，已经证明会改定妆。
- 对单一 front asset 做 CSS/canvas 透视变形：可以制造差异，但会扭曲角色，不是可靠定妆。
- 先生成 pose/action asset pack 再合成：适合长期方案，但本问题先用 official turnaround cells 做最小修复。

### Verification

- `node:test`:
  - `generateAssetLockedStoryboardImage()` 不再只调用 `extractFrontAsset`。
  - source scan 覆盖 `extractOfficialPackPanelAssets` / `resolvePanelAssetIndex`。
  - runner 和 browser service 都记录 per-panel asset mapping。
- Manual:
  - 九宫格预览中左前、右前、俯视、仰视至少有可见角度差异。
  - 所有格子仍来自 official pack，不允许 model redraw。

## Issue 3: video generation changes the character

### Evidence

截图中视频输出角色变成棕色写实动物：

- 主色变成棕色。
- 体型变成趴伏四足动物。
- 脸型、毛色、材质、眼睛和整体身份都偏离原始小兽。
- 耳环和花被保留了一点，但整体身份已经不是原角色。

当前视频生成入口：

```ts
const routedFrames = routeVideoFrameInputs(
  selectedModel,
  sKf?.imageUrl,
  eKf?.imageUrl,
  videoInputMode
);
...
const videoUrl = await generateVideo(
  videoPrompt,
  routedFrames.startImage,
  routedFrames.endImage,
  selectedModel,
  aspectRatio,
  duration
);
```

位置：`components/StageDirector/index.tsx`

当前路由：

```ts
export const routeVideoFrameInputs = (...) => {
  const routedStartImage = startImage;
  const shouldIgnoreEndFrame =
    !!endImage && (!routing.supportsEndFrame || videoInputMode === 'storyboard-grid');
  const routedEndImage = shouldIgnoreEndFrame ? undefined : endImage;
  ...
}
```

位置：`components/StageDirector/utils.ts`

### Root cause

- 视频模型仍会从输入帧重新生成运动和角色外观，prompt 里的“官方定妆视频锁定”只是软约束。
- 当前 `generateVideo()` API 只传 start/end image，没有 `referencePackType`、official pack、mask、角色资产锁定或 per-frame identity guard metadata。
- 如果视频用的是 model-generated start frame 或 storyboard grid frame，视频模型会基于已有漂移继续放大漂移。
- 即使用 asset-locked keyframe，视频模型仍可能把角色改成适合动作/风格的动物，因为视频阶段没有硬性像素锁。
- 当前“按官方定妆包重修视频”本质上仍是 prompt repair，不是身份锁。
- `components/StageDirector/VideoGenerator.tsx` 当前提示“视频生成会优先保持角色...一致”，这会给用户一个过强承诺；从截图结果看，视频模型并没有满足这个承诺。

### Recommended fix

默认方案：正面修复视频链路，把 official-lock video 从“prompt 约束重画”改为“approved action assets 驱动的视频生成”。

目标不是简单禁用视频，而是让视频生成只能消费已经验收过的角色动作资产；如果动作资产不存在，系统应先引导生成并验收动作资产，再允许生成视频。

#### Step A: route video through approved action assets

1. 复用已有 `CharacterActionAsset` 模型：
   - `types.ts` 已有 `run` / `slip` / `hands-on-hips` / `walk` / `close-up` / `neutral`。
   - `services/characterActionAssetService.ts` 已能通过 `inferShotActionAssetKeys(shot)` 从镜头动作推断需要的动作资产。
   - `getMissingActionAssetKeysForShot()` 已能判断当前镜头缺哪些 approved action assets。
2. `handleGenerateVideo()` 在 official locked character 下先计算 required action assets：
   - 如果镜头需要 `run + slip`，视频输入必须来自小兽的 approved `run` / `slip` action assets。
   - start frame / end frame 优先替换为对应 action asset，而不是直接使用会被视频模型重新解释的普通 keyframe。
   - `videoInputMode = storyboard-grid` 不应直接把整张九宫格作为角色视频输入；它只能作为节奏/构图参考，不能作为身份资产。
3. 视频 prompt 中加入明确的 asset contract：
   - “start/end frames are approved character action assets, preserve exact character identity and only interpolate motion.”
   - “do not redesign the creature, do not change species, color, body shape, facial identity, accessories, material.”
4. `VideoInterval` 增加可追踪字段：
   - `videoCharacterPolicy: 'approved-action-asset' | 'missing-action-asset' | 'experimental-model-redraw'`
   - `sourceActionAssetIds: string[]`
   - `characterReviewStatus: 'pending' | 'approved' | 'rejected'`
5. official-lock 视频生成完成后默认进入 `pending` 人工验收，不再直接当作 completed/pass。只有人工确认角色未漂移后，才进入可导出状态。

#### Step B: add missing-action-assets workflow

如果 official locked shot 缺少动作资产，UI 不应只报错，而要给用户明确下一步：

- 在 `VideoGenerator` 展示“缺少官方动作资产：run / slip / ...”。
- 提供按钮：“生成缺失动作资产”。
- 动作资产生成必须从 approved official pack / turnaround cell / source-derived asset 出发，产物进入 review。
- 用户 approve action assets 后，视频按钮自动恢复可用。

这才是第三个问题的正面闭环：视频变样不是靠提示词继续赌模型，而是让视频模型只基于已批准动作帧做运动插值。

#### Step C: keep a guarded experimental fallback

为了不阻断探索，可以保留一个明确标注的 fallback：

- 名称：`实验性视频生成（可能重绘角色）`
- 默认折叠或二级入口。
- 输出必须标记 `experimental-model-redraw` 和 `pending`，不能覆盖官方视频结果。
- 不显示“按官方定妆包重修视频”这类会让用户误以为可保真的文案。

### Alternatives

- 继续强化 video prompt：不推荐。当前失败说明 prompt-only 对视频模型不够。
- 只用第一帧 image-to-video：仍可能漂移，不能当稳定方案。
- 直接做逐帧 compositing 视频：技术上最稳，但工程量大，且动作自然度不足；可作为长期探索，不作为当前默认。

### Verification

- `node:test`:
- official locked character 下，`handleGenerateVideo()` 调用 `inferShotActionAssetKeys()` / `getMissingActionAssetKeysForShot()`。
- 有 approved action assets 时，video start/end inputs 来自 `CharacterActionAsset.imageUrl`，并记录 `sourceActionAssetIds`。
- 缺 action assets 时，主视频按钮进入 missing-action-assets 状态，并显示缺失动作 key。
- UI 文案不再出现“按官方定妆包重修视频”误导为可保真。
- `VideoInterval` metadata 明确记录 `videoCharacterPolicy` 和人工验收状态。
- Manual:
  - 当前项目中直接点视频生成时，如果缺动作资产，会看到“先生成/验收动作资产”的任务提示。
  - approve `run` / `slip` 等动作资产后，再生成视频，视频输入帧来自这些 approved action assets。
  - 视频结果不能自动通过，必须人工确认角色没有变成棕色写实动物或其他角色。

## Proposed execution order

### Phase 1: UI task feedback

Scope:

- `components/StageAssets/CastingPackReviewModal.tsx`
- focused source scan test in `tests/characterCastingOfficialPack.test.ts`

Why first:

- 最小、低风险。
- 直接解决用户当前可见的交互问题。

Verify:

- `node --test tests/characterCastingOfficialPack.test.ts`
- browser manual check on `localhost:3000`

### Phase 2: panel-aware asset-locked nine-grid

Scope:

- `services/browserAssetLockedStoryboardService.ts`
- `scripts/accept-character-casting-storyboard.mjs`
- `tests/characterCastingAcceptanceFixture.test.ts`
- `tests/stageDirectorCharacterConsistency.test.ts`

Why second:

- 是当前九宫/分镜看起来都一样的直接根因。
- 不需要重新引入 image model redraw。

Verify:

- `node --test tests/characterCastingAcceptanceFixture.test.ts tests/stageDirectorCharacterConsistency.test.ts`
- 手动检查九宫格不同角度是否可见不同 official pack cell。

### Phase 3: action-asset-driven official video

Scope:

- `components/StageDirector/index.tsx`
- `components/StageDirector/VideoGenerator.tsx`
- `components/StageDirector/utils.ts`
- `services/characterActionAssetService.ts`
- `types.ts` if adding `videoCharacterPolicy`
- targeted tests in `tests/stageDirectorCharacterConsistency.test.ts`

Why third:

- 这是第三个问题的正面修复：视频输入从 approved action assets 出发，而不是继续用 prompt 要求视频模型不要改角色。
- gate 只作为缺失动作资产时的状态保护，不是最终答案。

Verify:

- `node --test tests/stageDirectorCharacterConsistency.test.ts`
- manual check: official locked character 下，缺动作资产会进入缺失资产任务；有 approved action assets 后，视频输入帧来自这些资产且输出需要人工验收。

## Non-goals for this repair

- 不用 prompt-only 宣称修好视频身份。
- 不在未 review 前继续生成真实视频。
- 不把水印、光效、背景丰富度当本轮主要目标。
- 不把九宫格“文字描述不同”当作视觉角度差异通过标准。
- 不回退 source-derived / asset-lock 已经证明有效的身份锁定方向。

## Open questions for review

1. 对视频阶段，是否同意默认走 approved action assets 驱动，而不是继续用普通 keyframe / storyboard grid 直接生成视频？
2. 九宫格分镜是否要求每格严格对应 official pack 的不同视角，还是允许“正面为主，但角度不足时明确标记 fallback”？
3. 任务提示是否只改当前定妆包弹窗，还是需要做成全局生成任务状态栏？
