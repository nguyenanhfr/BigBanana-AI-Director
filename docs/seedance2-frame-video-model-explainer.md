# Seedance 2.0、首帧、首尾帧和视频模型关系科普

## 结论

Seedance 2.0 支持首帧、首尾帧和多模态参考生视频。

但要分清三层：

1. `Seedance 2.0 模型/API 能力`：火山方舟官方文档显示，`seedance 2.0` 与 `2.0 fast` 支持 `图生视频-首尾帧`。首帧图片的 `role` 是 `first_frame`，尾帧图片的 `role` 是 `last_frame`。
2. `即梦平台体验`：即梦是产品平台，不等于 Seedance 模型本身。即梦会把素材管理、分镜、模板、运镜、参考图、参考视频和安全策略封装成创作体验。
3. `当前项目接入状态`：当前项目里的 Volcengine task 调用只把 `prompt` 和 `startImage` 作为真实视觉输入写进请求体，`endImage` 会被代码忽略。也就是说，当前项目还没有完整启用 Seedance 2.0 官方首尾帧 API 形态。

一句话版本：

> Seedance 2.0 本身支持首尾帧；我们产品侧可以决定首帧、尾帧、分镜和提示词；视频模型负责把这些约束生成成连续视频；当前项目接入还需要补齐 `role=first_frame/last_frame` 才能真正使用 Seedance 2.0 首尾帧能力。

## 首帧是什么

首帧是视频开始时的画面锚点。

它决定视频第一秒附近最重要的视觉基础：

- 主体是谁。
- 主体在什么位置。
- 场景是什么。
- 构图和光影是什么。
- 画面风格是什么。

在 API 层，首帧不是一句 prompt，而是一张真实图片。Seedance 2.0 官方首帧模式使用 `image_url` 传图，并把图片标记为 `first_frame`，或者在只传 1 张图时默认作为首帧。

## 尾帧是什么

尾帧是视频结束时的目标画面锚点。

它不是“生成后截出来的最后一帧”，而是产品提前给模型的一张目标图，用来告诉模型：

> 从首帧出发，生成一段运动，最后落到尾帧附近。

在 Seedance 2.0 官方首尾帧模式里，需要传入 2 个 `image_url` 对象：

- 首帧图片：`role = first_frame`
- 尾帧图片：`role = last_frame`

火山方舟文档还说明，首尾帧图片宽高比不一致时，以首帧为主，尾帧会自动裁剪适配。

## 还有一种“返回尾帧”

Seedance 2.0 API 还有 `return_last_frame`。

这和“输入尾帧”不是一回事：

| 名称 | 方向 | 用途 |
|---|---|---|
| `last_frame` | 输入 | 产品提前给模型一张目标结束画面 |
| `return_last_frame` | 输出 | 让 API 返回生成视频的最后一帧 PNG |

`return_last_frame` 适合做连续视频：上一段生成完成后，取它的尾帧作为下一段视频的首帧。

## 首尾帧和多模态参考的关系

火山方舟文档把三类场景分开：

| 场景 | 输入 | 用途 |
|---|---|---|
| 图生视频-首帧 | 1 张图片 + prompt | 锁定开场画面 |
| 图生视频-首尾帧 | 2 张图片 + prompt | 锁定开场和收尾画面 |
| 多模态参考生视频 | 参考图片、参考视频、参考音频 + prompt | 用素材约束角色、场景、动作、镜头或声音 |

官方文档明确说明：`图生视频-首帧`、`图生视频-首尾帧`、`多模态参考生视频` 是三种互斥场景，不可混用。

它也给了一个实用口径：

- 多模态参考生视频可以用 prompt 指定某张参考图作为首帧或尾帧，间接实现“首尾帧 + 多模态参考”的效果。
- 严格保障首尾帧和指定图片一致时，优先使用 `图生视频-首尾帧`，也就是配置 `role=first_frame/last_frame`。

## Seedance 2.0 支持哪些参考素材

火山引擎公开资料说明，Seedance 2.0 支持文字、图片、音频、视频四种模态输入，具备多模态内容参考和编辑能力。

火山方舟 API 文档里的输入限制包括：

- 图生视频-首帧：1 张图片。
- 图生视频-首尾帧：2 张图片。
- Seedance 2.0 / 2.0 fast 多模态参考生视频：1 到 9 张图片。
- 参考视频：最多 3 段，所有视频总时长不超过 15 秒。
- 参考音频：最多 3 段，所有音频总时长不超过 15 秒。

所以，Seedance 2.0 不是只能吃一张首帧图。它支持更完整的参考素材体系，只是不同 API 场景的字段、角色和互斥规则不同。

## 产品层、模型层、接入层分别控制什么

### 产品层

产品层负责把创作意图变成模型可消费的输入：

- 剧本。
- 分镜。
- 动作描述。
- 首帧。
- 尾帧。
- 九宫格或关键帧序列。
- 角色、场景、道具参考图。
- prompt。
- duration。
- aspect ratio。
- 模型选择。
- 人工验收状态。

产品层的核心价值是减少纯文本生成的随机性。

### 模型层

模型层负责生成连续视频：

- 补出首尾帧之间的中间运动。
- 生成镜头运动。
- 维持时间连续性。
- 处理角色动作和物理变化。
- 按 prompt 和参考素材合成最终视频。

模型层不是剪辑软件。首尾帧是强约束输入，但最终结果仍然需要人工验收。

### 接入层

接入层决定产品能力有没有真正传给 provider。

这点对当前项目很关键：产品 UI 里有首帧、尾帧、九宫格，不代表 provider 一定收到了这些输入。必须看请求体。

当前项目的 Volcengine task 路径在 `services/ai/videoService.ts` 中只把 `startImageBase64` 写成 `image_url`，并在存在 `endImageBase64` 时打印告警：

```text
Volcengine task mode currently uses start-frame only. End frame will be ignored.
```

因此，当前项目对 `doubao-seedance-*` 的实际接入状态是：

- 首帧：已作为图片输入发送。
- 尾帧：当前代码路径忽略，没有按 `role=last_frame` 发送。
- 多模态参考：当前产品视频生成主链路没有完整暴露 Seedance 2.0 的多图、视频、音频参考输入。

## 当前项目应该怎么表达

推荐表达：

> Seedance 2.0 官方能力支持首尾帧和多模态参考。Xima AI Director 的产品层负责先确定分镜、首帧、尾帧、九宫格、角色资产和 prompt，再把这些约束交给视频模型生成。当前项目已具备产品侧的首帧/尾帧/九宫格管理，但接入 Seedance 2.0 时仍需补齐 `role=first_frame/last_frame` 的请求路由，才能真正使用官方首尾帧能力。

不推荐表达：

> 首尾帧完全由产品决定。

这句话容易误导。更准确是：

> 产品决定要给模型什么首帧和尾帧；模型决定如何生成中间运动和最终视频；接入层决定这些约束是否真的进入 provider 请求。

## 对后续产品设计的影响

后续要把 Seedance 2.0 首尾帧能力真正落进当前项目，最小闭环是：

1. 视频模型路由识别 `doubao-seedance-2-0-*` 的官方首尾帧能力。
2. Volcengine task 请求体支持给首帧图设置 `role=first_frame`。
3. Volcengine task 请求体支持给尾帧图设置 `role=last_frame`。
4. UI 上把“首尾帧模式”和“多模态参考模式”作为互斥模式处理。
5. 生成审计记录 provider 实际收到的是 `first_frame`、`last_frame`，还是只有 prompt / start frame。
6. 生成后仍保持人工验收，不把“已发送首尾帧”自动等同于“视频通过”。

## 资料来源

- 火山方舟官方文档：[Seedance 2.0 API 参考](https://www.volcengine.com/docs/82379/1520757)
- 火山引擎开发者社区：[Seedance 2.0 全面开放 API 服务](https://developer.volcengine.com/articles/7628567056649125942)
- 火山引擎开发者社区：[Seedance 2.0 上线火山方舟体验中心，API 即将开放](https://developer.volcengine.com/articles/7606009619928449070)
- 当前项目源码：[services/ai/videoService.ts](../services/ai/videoService.ts)
- 当前项目源码：[components/StageDirector/utils.ts](../components/StageDirector/utils.ts)
