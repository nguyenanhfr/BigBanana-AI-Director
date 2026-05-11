# Stage Contract Drift Root Cause

## Workflow check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本轮只做根因梳理和证据归档，不改产品代码。
- 本文记录到 `docs/plans/character-casting-offset-acceptance/`，因为问题属于官方定妆锁定在分镜、关键帧和视频链路中的系统性失效。
- 成功标准：说明为什么 UI 阶段分开了但角色仍漂移，为什么 prompt 修复会失败，为什么 asset-lock 硬修复会破坏分镜/视频定义，并给出源码证据。

## Core diagnosis

当前产品 UI 看起来像一个小型剧组：

- `剧本与故事`：把故事拆成可拍镜头。
- `角色与场景`：确定角色、场景、道具长什么样。
- `导演工作台`：决定每个镜头怎么拍、首尾画面怎么定、视频怎么动。
- `成片与导出`：预览、打包、下载。

但当前底层生成链路没有把这个剧组分工落实成硬契约。

实际机制更接近：

1. 角色阶段生成一组“参考图 / 描述”。
2. 分镜阶段再把参考图、场景、动作、镜头描述混成 prompt，让图像模型重新画。
3. 关键帧阶段再把参考图和关键帧 prompt 混成 prompt，让图像模型重新画。
4. 视频阶段再把 start/end frame 和视频 prompt 交给视频模型重新解释。

所以每个阶段虽然做的事情不同，但只要进入模型生成，本质上都在重新解释一次“这个角色是什么”。这就是漂移反复出现的核心原因。

一句话：

> 当前系统没有区分“可生成内容”和“不可变资产”。修 prompt 只能给模型建议，不能建立契约；asset-lock 又把“不可变角色”扩大成“不可变画面”，因此会破坏分镜和视频的产品定义。

## Evidence 1: downstream states do not encode identity review or lock policy

`types.ts` 已经开始区分角色定妆相关状态：

- `CharacterTurnaroundData.reviewStatus` 明确写了 `completed 不等于 approved`。
- `CharacterOfficialPack.status` 有 `review` / `approved`。
- `CharacterActionAsset.status` 有 `review` / `approved`。

证据：

- `types.ts:135-137`
- `types.ts:157-163`
- `types.ts:198-203`

但下游关键帧和视频状态仍然只有普通生成状态：

```ts
export interface Keyframe {
  status: 'pending' | 'generating' | 'completed' | 'failed';
}

export interface VideoInterval {
  status: 'pending' | 'generating' | 'completed' | 'failed';
}
```

证据：

- `types.ts:310-317`
- `types.ts:319-329`

问题：

- `completed` 只能说明生成完成，不能说明身份一致。
- 下游没有 `characterReviewStatus`、`characterAssetPolicy`、`sourceActionAssetIds`、`identityLockMode` 这类字段。
- 所以视频或关键帧一旦生成成功，就容易被系统当作完成品，而不是“需要身份验收的候选产物”。

## Evidence 2: reference images are flattened, per-image authority is lost

`selectShotReferenceImages()` 会收集不同来源：

- `sceneImages`
- `characterImages`
- `actionAssetImages`
- `turnaroundImages`
- `propImages`
- `missingActionAssets`

证据：

- `services/characterConsistencyService.ts:314-320`
- `services/characterConsistencyService.ts:328-356`
- `services/characterConsistencyService.ts:358-376`

但最终传给生成链路的是扁平的 `images` 数组：

```ts
const images: string[] = [];
...
appendUniqueImageRefs(characterImages, images, seen, maxCount);
appendUniqueImageRefs(sceneImages, images, seen, maxCount);
...
return { images, sceneImages, characterImages, ... };
```

证据：

- `services/characterConsistencyService.ts:365-376`
- `services/characterConsistencyService.ts:382-385`

问题：

- 角色定妆图、场景图、动作图、道具图的“权限”完全不同。
- 角色定妆图应该是不可变身份合同。
- 场景图只是环境参考。
- 动作资产应该是姿态参考。
- 但进入模型时，它们主要变成一个 reference array，模型只能靠 prompt 理解优先级。

这就是“各部门重新雇演员”的技术根源之一：角色资产没有以强类型方式跨阶段传递，只是混入参考图队列。

## Evidence 3: prompt says hard constraint, but image model still redraws

`visualService` 对官方定妆 pack 写了很强的 prompt：

```ts
'Provided character images are official canonical references and must be treated as the single source of truth.'
'Preserve face identity, exact body shape...'
'Do not add new tails...'
```

证据：

- `services/ai/visualService.ts:931-949`

`characterConsistencyRule` 也写了：

```ts
'Treat official character references as hard canonical constraints...'
```

证据：

- `services/ai/visualService.ts:1011-1023`

但同一个函数仍然在构造“生成图片”的任务：

```ts
Task: Generate a ${taskLabel} using provided references.
```

并且输出指令仍然是生成 storyboard grid 或 cinematic still：

```ts
Output exactly the requested storyboard grid image...
Output one cinematic still image...
```

证据：

- `services/ai/visualService.ts:977-997`
- `services/ai/visualService.ts:1049-1053`
- `services/ai/visualService.ts:1063-1065`

问题：

- prompt 里说“hard canonical constraints”，但模型接口层并没有真正的像素锁、mask、角色图层锁或 asset contract。
- 对图像模型来说，这仍然是“参考图 + 文案 -> 生成一张新图”。
- 因此模型会为了满足场景、动作、角度和美术风格重新合成角色。

这解释了为什么反复强化 prompt 仍然会漂移。

## Evidence 4: storyboard generation has two bad extremes

### 4.1 Model-redraw path: preserves storyboard meaning, but drifts character

`generateNineGridImage()` 会把每个 panel 的 `shotSize`、`cameraAngle`、`description` 拼进 prompt。

证据：

- `services/ai/shotService.ts:861-872`

`StageDirector` 在没有 asset-lock 时会调用 `generateNineGridImage()`，并传入参考图与 official pack routing。

证据：

- `components/StageDirector/index.tsx:1583-1597`

优点：

- 能表达镜头、动作、构图、叙事节奏。

问题：

- 它仍然是 model-redraw。
- 角色身份只能靠 prompt 和参考图约束。
- 真实验收已经证明会漂移。

进度记录中的证据：

- `progress.md:342-346`：v4 虽然带完整定妆 brief 和 official pack，但仍是 `model-redraw`，模型会为了“溪流、摔倒、叉腰、镜头角度”等分镜语义重新合成角色。

### 4.2 Asset-lock path: preserves character pixels, but destroys storyboard meaning

为避免重画角色，当前 asset-lock 分镜走了 canvas 合成：

```ts
const useAssetLockedCharacter = refResult.hasOfficialCharacterLock && !!refResult.images[0];
const imageUrl = useAssetLockedCharacter
  ? await generateAssetLockedStoryboardImage({
      turnaroundSheetImage: refResult.images[0],
      panelCount: layout.panelCount,
    })
  : await generateNineGridImage(...);
```

证据：

- `components/StageDirector/index.tsx:1577-1583`

但 `generateAssetLockedStoryboardImage()` 没有接收 `confirmedPanels`，只接收 `turnaroundSheetImage` 和 `panelCount`。

证据：

- `services/browserAssetLockedStoryboardService.ts:117-120`

它固定裁切 official pack 左上角 cell：

```ts
ctx.drawImage(image, 0, 0, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);
```

证据：

- `services/browserAssetLockedStoryboardService.ts:28-37`

然后把同一个 asset 画到每个 panel：

```ts
const asset = await extractFrontAsset(turnaroundSheetImage);
...
ctx.drawImage(asset, drawX, drawY, drawWidth, drawHeight);
```

证据：

- `services/browserAssetLockedStoryboardService.ts:121`
- `services/browserAssetLockedStoryboardService.ts:164-178`

问题：

- 角色不漂移了。
- 但分镜 panel 的 `cameraAngle`、`shotSize`、`description` 没有驱动图像层。
- 所以“不可变角色”被扩大成了“静态复制角色”，导致九宫图失去动作、角度和构图意义。

这就是硬修复破坏产品定义的关键证据。

## Evidence 5: keyframe had the same failure pattern

`StageDirector` 当前 keyframe 也有两条路径：

```ts
const useAssetLockedKeyframe = refResult.hasOfficialCharacterLock && !!refResult.images[0];
const url = useAssetLockedKeyframe
  ? await generateAssetLockedKeyframeImage(...)
  : await generateImage(...);
```

证据：

- `components/StageDirector/index.tsx:575-590`

进度记录显示，keyframe 曾经走 prompt + model redraw，仍然失败：

- `progress.md:407-409`：v2 仍是 image model redraw，虽然保留部分文字特征，但体型、脸型、站姿和整体身份变化过大。
- `progress.md:412-419`：后来改成 asset-locked composite，才停止重画角色。

问题：

- 这再次证明：只靠 prompt 不能保证定妆身份。
- 但 asset-lock 如果只做静态合成，也同样可能牺牲镜头语义。

## Evidence 6: video stage still has no official identity contract

视频生成入口仍然是：

```ts
const routedFrames = routeVideoFrameInputs(...);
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

证据：

- `components/StageDirector/index.tsx:720-725`
- `components/StageDirector/index.tsx:829-837`

生成成功后直接写入 `status: 'completed'`：

证据：

- `components/StageDirector/index.tsx:844-856`

官方定妆视频锁定当前只是 prompt 包装：

```ts
videoPrompt = buildVideoOfficialCastingPrompt(videoPrompt, shot, repairMode);
```

证据：

- `components/StageDirector/index.tsx:758`

问题：

- 视频模型拿到的是 start/end frame 和 prompt。
- 它没有收到 `officialPack`、`sourceActionAssetIds`、`identityLockMode`、`characterReviewStatus` 等硬契约。
- 输出也没有进入角色身份验收状态，而是直接 `completed`。
- 因此视频阶段仍然会重新解释角色，截图里的“棕色写实动物”就是这个机制的结果。

## Evidence 7: action asset model exists, but is not yet the video contract

代码里已经有动作资产模型：

```ts
export type CharacterActionAssetKey =
  | 'run'
  | 'slip'
  | 'hands-on-hips'
  | 'walk'
  | 'close-up'
  | 'neutral';
```

证据：

- `types.ts:198-223`

也有动作推断与缺失检测：

```ts
inferShotActionAssetKeys(shot)
getApprovedCharacterActionAssets(...)
getMissingActionAssetKeysForShot(...)
```

证据：

- `services/characterActionAssetService.ts:15-37`
- `services/characterActionAssetService.ts:39-92`

`selectShotReferenceImages()` 也已经把 approved action assets 放入 `characterImages` 前面：

证据：

- `services/characterConsistencyService.ts:332-345`

但视频生成没有使用这套机制作为门禁或输入 contract。

问题：

- 系统已经有“演员动作资产”的雏形。
- 但导演/视频阶段仍然可以绕过它，直接让模型根据普通 keyframe 或 storyboard grid 生成视频。
- 这导致动作资产不是契约，只是另一类参考图。

## Evidence 8: product stage transitions exist, but invariant does not travel with the asset

角色上传阶段已经有比较合理的流程：

1. 上传图生成 casting config。
2. 生成或包装 official pack。
3. 进入 `pack-review`。
4. 用户确认后进入 `pack-approved`。

证据：

- `components/StageAssets/index.tsx:630-677`
- `components/StageAssets/index.tsx:758-819`

这说明产品层已经在尝试建立“定妆审核”。

问题在下游：

- `pack-approved` 之后，导演工作台并没有得到一个强类型的 `ActorContract`。
- 它得到的是 reference images、prompt prefix、referencePackType。
- 这些仍然不足以约束生成模型。

## Failure pattern from real acceptance history

真实验收历史呈现同一个模式：

1. 直接 prompt-lock storyboard：失败，角色变成普通猫型 / 新增尾巴 / 比例漂移。
   - `findings.md:58`
2. pack generation 复用 storyboard wrapper：失败，prompt 中出现 `locked shot` / `cinematic still`，诱导模型重画角色。
   - `progress.md:220`
3. source-derived pack：pack 阶段通过，因为不重画源图像素。
   - `progress.md:238-244`
4. source-derived pack 后 storyboard 仍失败，因为 storyboard 又进入 model-redraw。
   - `findings.md:64-65`
5. v4 加强 identity brief 后仍被用户判定不可接受，因为本质仍是 model-redraw。
   - `progress.md:342-346`
6. asset-lock 后角色不重画，但产物变成基础合成，不是最终电影级场景分镜。
   - `progress.md:347-359`
7. keyframe 重复同样模式：prompt 修失败，asset-lock 才止住漂移。
   - `progress.md:407-419`

这个历史说明：问题不是某条 prompt 不够强，而是生成契约没有被建模。

## Why the current fixes feel wrong

当前修复路径有两个极端：

### Prompt-only repair

做法：

- 把“官方定妆”“不要漂移”“不要尾巴”“不要改脸”等写进 prompt。

结果：

- 保留了分镜/关键帧/视频的生成能力。
- 但角色会被模型重新解释。
- 定妆身份不稳定。

### Asset-copy repair

做法：

- 不让模型画角色。
- 从 official pack 裁一块角色图，直接贴到画面上。

结果：

- 身份稳定。
- 但分镜动作、角度、构图和视频运动被牺牲。
- 产品从“导演工作台”退化成“把定妆图贴到格子里”。

这两者都不是最终产品定义。

## Correct framing

正确的系统边界应该是：

| 内容 | 所属阶段 | 下游是否可生成 |
| --- | --- | --- |
| 角色身份、脸、体型、颜色、材质、标志配件 | 角色与场景 | 不可重新生成 |
| 角色角度 | 角色与场景 / official pack | 只能从 approved angle assets 选择 |
| 角色动作姿态 | action assets | 只能从 approved action assets 选择，缺失时先生成并验收 |
| 镜头构图、景别、站位、节奏 | 导演工作台 | 可生成 |
| 背景、光线、场景空间 | 导演工作台 | 可生成，但不能覆盖角色身份 |
| 视频运动 | 成片阶段 | 可生成运动，不能重设计角色 |

因此最终要修的不是某个 prompt，而是阶段契约：

- `角色与场景` 产出 `ActorContract` / `OfficialCharacterAssetContract`。
- `导演工作台` 产出 `ShotLayoutPlan`，不是重新生成角色。
- `关键帧` 使用 layout + approved actor assets 合成或受控生成。
- `视频` 使用 approved action frames 做运动，不直接重设计角色。
- 每个输出都记录 `characterAssetPolicy` 和 `characterReviewStatus`。

## Immediate conclusion

用户观察到的三个问题其实是同一个根因的三个表现：

1. 任务提示弱：系统没有把“正在建立不可变定妆契约”表达清楚，看起来只是普通生成任务。
2. 九宫格都一样：为了阻止 model-redraw，临时把角色资产静态复制，导致分镜语义被牺牲。
3. 视频角色变样：视频阶段还没有 actor/action asset contract，仍然让视频模型重新解释角色。

所以后续方案应该从“三个局部 bug 修复”升级为“阶段契约修复”：

- 先定义哪些资产 immutable。
- 再定义每个阶段只能生成哪些可变内容。
- 最后让 UI、类型、manifest、测试和真实验收都围绕这个契约闭环。
