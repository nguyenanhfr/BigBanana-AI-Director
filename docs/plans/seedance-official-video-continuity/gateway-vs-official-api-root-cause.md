# Seedance Gateway vs Official API Root Cause

Date: 2026-05-06

## Summary

官方 Seedance API 直连结果明显优于 Xima gateway / `/v1/videos` 中转结果。当前根因不是 Seedance 模型本身不能保持角色，而是中转层的请求契约没有把 Seedance 官方任务 API 的视觉参考语义完整传递到上游。

本次对比包含两条路径：

- Y path：首尾帧约束，目标是 `target-panel-08.png` -> `target-panel-09.png`，以及 same-frame litmus。
- W path：九宫格 storyboard 约束，目标是把 `target-storyboard.png` 当作 3x3 temporal storyboard，而不是普通 prompt 或 collage。

高置信结论：

- 官方直连按 `content[]` 发送图片：首尾帧图片带 `role: "first_frame"` / `role: "last_frame"`，九宫格图片带 `role: "reference_image"`。
- Apiflow 原生 `POST /v1/seedance/generations` 也接受严格官方 `content[]` 首尾帧 body，并在本次 probe 中生成了符合首尾帧约束的视频。
- Xima gateway 历史实验发送到 `/v1/videos` 的是顶层 `first_frame` / `last_frame`、`input_reference` 或 multipart field，不是官方 `content[]` shape。
- `new-api` 的 `TaskSubmitReq` 不识别顶层 `first_frame` / `last_frame`，也不识别官方 `content[]`。
- `new-api` 的 `TaskSubmitReq` 有 `InputReference` 字段，但 Doubao video adaptor 的 basic validation 没有把 JSON `input_reference` 归一到 `req.Images`；`HasImage()` 只看 `Images`。
- `new-api` 的 Doubao video adaptor 虽然上游 payload 结构支持 `content[]` 和 `role`，但当前转换逻辑只从 `req.Images` 生成无 role 的 `image_url`，然后追加 text prompt。
- 这意味着 adaptor 只有 DTO shape 可以承载官方语义，不等于 `/v1/videos` 到 Seedance official roles 的业务映射已经实现。
- `metadata.content` 可能通过反序列化暗道写入上游 `requestPayload`，但它不是正式接口 contract，没有首尾帧/九宫格校验、审计和测试，且会被后续 prompt append 逻辑改写 text item 顺序。
- task relay 路径不经过 chat/completions 的通用 body passthrough / param override，因此 channel 通用改写能力不会自动修复 video task 字段丢失。

因此，旧实验里的 `rolesSent` 只能证明客户端 runner 记录了想发送的角色，不能证明上游官方 API 实际收到了 `content[].role`。

最新补充结论：Apiflow native Seedance endpoint 本身不是主要 blocker。它可以承载官方 first/last-frame payload；失败点更集中在 Xima `/v1/videos` contract 和 Doubao adaptor 的 request conversion。

2026-05-07 retest 补充结论：`rebuild.xima.ai` 已按 `/Users/zzh/work/project/xima/new-api/docs/seedance-videos-api-spec.md` 修复 `/v1/videos` Seedance contract。使用 `content[]` + `role: "first_frame"` / `role: "last_frame"` 的请求可以创建、完成并下载 MP4，视觉上首尾帧语义通过。

## Scope

本分析覆盖：

- BigBanana research runner 的请求 manifest。
- `new-api` video task route 和 Doubao/Seedance task adaptor。
- 官方 API direct runner 的 request shape。

本分析不覆盖：

- 真实线上 `rebuild.xima.ai` 当前部署版本与本地 `new-api` 分支是否完全一致。
- 火山/Seedance 服务端内部模型路由策略。
- API key、额度、排队耗时和 provider 实时可用性。

## Observed Behavior

### Official API Direct

产物目录：

- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/y-same-frame-panel08-no-camera-fixed/`
- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/y-panel08-to09/`
- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/w-storyboard-target/`

主视频：

- `y-same-frame-panel08-no-camera-fixed/01-research-video.mp4`
- `y-panel08-to09/01-research-video.mp4`
- `w-storyboard-target/01-research-video.mp4`

Y path 人工 verdict：

- 两条均为 `partial`。
- 角色身份明显保住：薄荷绿毛绒、绿眼、脸部结构、粉色爪、森林桥场景基本存在。
- 问题主要变成镜头中段推进、表情/姿态变化，属于 composition lock 未完全通过，而不是角色身份重设计。

W path 产物状态：

- `w-storyboard-target` task `succeeded`，已下载 MP4。
- `artifact-manifest.json` 记录视频 `bytes = 5443972`，`sha256 = 373c24a113b3f71c1d729fb56cc78ab69e93099e5d0a86ca8be423b27fd577c0`。
- `multi-shot-boundary-frame-manifest.json` 记录 MP4 duration 约 `15.044s`，按 9 shot boundary 抽取了 `0.1s`、`1.667s`、`3.333s`、`5s`、`6.667s`、`8.333s`、`10s`、`11.667s`、`13.333s`、`14.9s` 等帧。
- 当前目录没有 `manual-verdict.json`；该 run 在本文中作为“官方 API 接受九宫格参考图并产出 15s artifact”的协议证据，最终产品 pass 仍应以人工视觉 verdict 为准。

### Xima Gateway / Apiflow Route

历史实测路径：

- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1/`
- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-first-last-apiflow-fast-2026-05-06-v1/`
- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-retest-2026-05-06-v1/`
- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-fast-retest-2026-05-06-v1/`

Y path 人工 verdict：

- 两条均为 `fail`。
- same-frame litmus 使用同一张 `target-panel-08.png` 作为首尾帧，仍把 Xiaoshou 重画成另一个猫化/通用毛绒角色。
- 这不是 prompt 强弱问题；同图首尾帧和极低动作压力下仍失败，说明 frame role 语义或 provider route 不是同一条有效官方路径。

W path 人工 verdict：

- regular W retest 使用 `Apiflow/doubao-seedance-2-0-260128`，verdict 为 `fail`。
- fast W retest 使用 `Apiflow/doubao-seedance-2-0-fast-260128`，verdict 为 `fail`。
- 两条都请求 `seconds = 15`，但实际 MP4 约 `5.06s`。
- 两条都没有按 3x3 九宫格生成 9 个连续 shot，并且 Xiaoshou 角色身份被重设计。
- 这说明 gateway / Apiflow route 至少没有稳定传递 storyboard temporal semantics；结合本地 `new-api` 代码，`input_reference` 和 role 也没有被完整转成官方 `content[]`。

### Apiflow Native Seedance Endpoint

本次新增 probe 直接调用：

- `POST https://apiflow-ai.com/v1/seedance/generations`

请求形态是严格官方首尾帧 body：

```json
{
  "model": "doubao-seedance-2-0-260128",
  "content": [
    { "type": "text", "text": "<prompt>" },
    { "type": "image_url", "image_url": { "url": "<target-panel-08>" }, "role": "first_frame" },
    { "type": "image_url", "image_url": { "url": "<target-panel-09>" }, "role": "last_frame" }
  ],
  "resolution": "720p",
  "ratio": "adaptive",
  "duration": 5,
  "watermark": false,
  "return_last_frame": true,
  "seed": 3401
}
```

产物目录：

- `docs/plans/seedance-official-video-continuity/artifacts/apiflow-official-role-probe-2026-05-06/`

结果：

- create response: HTTP `202`，`task_id = cgt-20260506225646-674sn`。
- task polling: final `status = succeeded`。
- artifact: `strict-official-01-research-video.mp4`，`sha256 = 9df33417d952455e0a9c9a9fe4c5e841201117204823455fb5143394687a8bc7`。
- contact sheet: `contact-sheet.png`。
- manual verdict: `pass_protocol`。

视觉结论：

- 首帧贴近 `target-panel-08.png`。
- 尾段贴近 `target-panel-09.png`。
- Xiaoshou 身份保持，没有出现 Xima `/v1/videos` 失败实验里的角色重设计。

这证明 Apiflow 原生 Seedance endpoint 至少支持官方 first/last-frame 语义。它和 Xima `/v1/videos` + Apiflow model alias 不是同一条协议路径。

### Xima Rebuild Retest After Spec Fix

Spec reference:

- `/Users/zzh/work/project/xima/new-api/docs/seedance-videos-api-spec.md`

Probe endpoint:

- `POST https://rebuild.xima.ai/v1/videos`

Primary completed proof run:

- model: `Apiflow/doubao-seedance-2-0-fast-260128`
- request shape: `content[]` with `role: "first_frame"` and `role: "last_frame"`
- duration: `4`
- create response: HTTP `200`
- task: `task_jGpZ8sCPvDBqQZiFQ7W19hV8NAIPiCJJ`
- final status: `completed`
- content download: `GET /v1/videos/{task_id}/content`
- artifact: `docs/plans/seedance-official-video-continuity/artifacts/xima-rebuild-seedance-spec-probe-2026-05-07/content-first-last-apiflow-fast-duration4-video.mp4`
- artifact sha256: `4d03ff3b2ed1f4a65033468d4b14b3a443569ba1b84c4563bcb90f24e14199c5`
- contact sheet: `docs/plans/seedance-official-video-continuity/artifacts/xima-rebuild-seedance-spec-probe-2026-05-07/contact-sheet.png`
- manual verdict: `pass_protocol`

Visual conclusion:

- first review frame is close to `target-panel-08.png`
- final review frame is close to `target-panel-09.png`
- Xiaoshou identity is preserved

Routing notes:

- The `.env` `XIMA_API_KEY` used for this test lists `Apiflow/doubao-seedance-2-0-260128` and `Apiflow/doubao-seedance-2-0-fast-260128` from `/v1/models`.
- The UI screenshot showed `xima/doubao-seedance-2-0-260128` and `xima/doubao-seedance-2-0-fast-260128`, but this token's default group returned `model_not_found` for the `xima/...` names.
- A 5-second Apiflow alias request reached billing but failed pre-consume because remaining quota was below the 5-second reservation. This is not a role semantics failure.

This retest changes the operational conclusion: the historical root cause still explains the earlier failures, but current `rebuild.xima.ai` now supports the documented Seedance role contract for the tested model route.

## Evidence

### 1. Official direct runner sends official content roles

Local reference:

- `scripts/research-seedance-official-video.mjs`

关键逻辑：

- `TASK_PATH = '/contents/generations/tasks'`
- request body 使用：

```json
{
  "model": "doubao-seedance-2-0-260128",
  "content": [
    {
      "type": "text",
      "text": "<prompt>"
    },
    {
      "type": "image_url",
      "image_url": { "url": "<data-url>" },
      "role": "first_frame"
    },
    {
      "type": "image_url",
      "image_url": { "url": "<data-url>" },
      "role": "last_frame"
    }
  ],
  "resolution": "720p",
  "ratio": "adaptive",
  "duration": 5,
  "watermark": false,
  "return_last_frame": true,
  "seed": 3309
}
```

产物 manifest：

- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/y-same-frame-panel08-no-camera-fixed/request-manifest.json`
- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/y-panel08-to09/request-manifest.json`

这些 manifest 明确记录了 `content[]` 中的 `first_frame` / `last_frame` role。

同一个 runner 的 W path 会走 `storyboard_reference` entry，构造：

```json
{
  "model": "doubao-seedance-2-0-260128",
  "content": [
    {
      "type": "text",
      "text": "<storyboard prompt>"
    },
    {
      "type": "image_url",
      "image_url": { "url": "<target-storyboard-data-url>" },
      "role": "reference_image"
    }
  ],
  "resolution": "720p",
  "ratio": "adaptive",
  "duration": 15,
  "watermark": false,
  "seed": 3310
}
```

对应 manifest：

- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/w-storyboard-target/request-manifest.json`
- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/w-storyboard-target/artifact-manifest.json`
- `docs/plans/seedance-official-video-continuity/artifacts/runs-v1/w-storyboard-target/boundary-frames/multi-shot-boundary-frame-manifest.json`

这些 manifest 明确记录了九宫格只作为一张 `reference_image` 进入官方 `content[]`，而不是 9 张独立图片，也不是 `/v1/videos` 的 `input_reference` 简化字段。

### 2. Xima gateway research runner did not send official content[]

Local reference:

- `scripts/research-video-continuity-matrix.mjs`

当 `providerPayload` 是 `apiflow_first_last_json` 或 `gateway_first_last_json` 时，runner 构造的是：

```json
{
  "model": "Apiflow/doubao-seedance-2-0-fast-260128",
  "prompt": "<prompt>",
  "seconds": 5,
  "size": "1280x720",
  "first_frame": "<data-url>",
  "last_frame": "<data-url>"
}
```

对应 manifest：

- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1/alpha-prime-Y-panel08-same-frame-apiflow-fast-v1/request-manifest.json`
- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-first-last-apiflow-fast-2026-05-06-v1/alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1/request-manifest.json`

这些 manifest 记录了 `requestFields` 里有 `first_frame` / `last_frame`，但不是官方 API 的 `content[]` shape。

W path 的 gateway runner 也不是官方 `content[]`。当 entry 是 `storyboard_sequence` 且使用 Apiflow video model 时，runner 构造的是：

```json
{
  "model": "Apiflow/doubao-seedance-2-0-fast-260128",
  "prompt": "<storyboard prompt>",
  "seconds": 15,
  "size": "1280x720",
  "input_reference": "<target-storyboard-data-url>"
}
```

对应 manifest：

- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-retest-2026-05-06-v1/alpha-prime-W-target-storyboard-seedance20-v1/request-manifest.json`
- `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-fast-retest-2026-05-06-v1/alpha-prime-W-target-storyboard-seedance20-fast-v1/request-manifest.json`

这些 manifest 记录了 `rolesSent: ["storyboard_sequence"]`，但 `storyboard_sequence` 只是 runner 侧审计标签。真实 request body 只有顶层 `input_reference`，没有官方 `content[].role`。

### 3. new-api TaskSubmitReq drops first_frame / last_frame

Local reference:

- `/Users/zzh/work/project/xima/new-api/relay/common/relay_info.go`

当前 `TaskSubmitReq` 字段：

```go
type TaskSubmitReq struct {
    Prompt         string                 `json:"prompt"`
    Model          string                 `json:"model,omitempty"`
    Mode           string                 `json:"mode,omitempty"`
    Image          string                 `json:"image,omitempty"`
    Images         []string               `json:"images,omitempty"`
    Size           string                 `json:"size,omitempty"`
    Duration       int                    `json:"duration,omitempty"`
    Seconds        string                 `json:"seconds,omitempty"`
    InputReference string                 `json:"input_reference,omitempty"`
    Metadata       map[string]interface{} `json:"metadata,omitempty"`
}
```

没有：

- `first_frame`
- `last_frame`
- `content`
- `resolution`
- `ratio`
- `return_last_frame`
- `camera_fixed`
- `watermark`

Go JSON unmarshal 会忽略未知字段。因此旧 runner 顶层发送的 `first_frame` / `last_frame` 在 `new-api` 解析阶段已经没有类型承接，后续 adaptor 无法恢复首尾帧语义。

九宫格路径的字段不是完全未知：`TaskSubmitReq` 有 `InputReference`。但当前 Doubao adaptor 调用的是 `ValidateBasicTaskRequest`，这条路径没有把 JSON `input_reference` 复制到 `Images`。同时：

```go
func (t *TaskSubmitReq) HasImage() bool {
    return len(t.Images) > 0
}
```

所以在本地 `new-api` Doubao 路径中，JSON `input_reference` 不会让 `req.HasImage()` 成立。结果是：

- 如果线上部署与本地一致，W path 的 `input_reference` 可能在 Doubao adaptor 中被当成非图片请求处理，上游只收到 text prompt。
- 如果线上部署另有兼容逻辑把 `input_reference` 转成图片，也仍然没有地方保存 `storyboard_sequence` 或 `reference_image` role。
- 因此旧 W manifest 的 `rolesSent` 不能证明上游收到了 storyboard role。

### 4. Doubao adaptor supports official payload type, but current conversion does not populate roles

Local reference:

- `/Users/zzh/work/project/xima/new-api/relay/channel/task/doubao/adaptor.go`

这里必须区分两层：

- DTO shape：adaptor 的 Go struct 有 `ContentItem.Role`、`requestPayload.Content`、`Duration`、`Resolution`、`Ratio`、`ReturnLastFrame` 等字段，结构上可以表达 Seedance 官方 task payload。
- Business mapping：`/v1/videos` 请求进入 adaptor 后，当前转换逻辑没有根据 `first_frame`、`last_frame`、`input_reference`、`mode` 或 storyboard intent 生成官方 `content[].role`。

上游 payload struct 支持：

```go
type ContentItem struct {
    Type     string    `json:"type,omitempty"`
    Text     string    `json:"text,omitempty"`
    ImageURL *MediaURL `json:"image_url,omitempty"`
    VideoURL *MediaURL `json:"video_url,omitempty"`
    AudioURL *MediaURL `json:"audio_url,omitempty"`
    Role     string    `json:"role,omitempty"`
}

type requestPayload struct {
    Model           string         `json:"model"`
    Content         []ContentItem  `json:"content,omitempty"`
    ReturnLastFrame *dto.BoolValue `json:"return_last_frame,omitempty"`
    Resolution      string         `json:"resolution,omitempty"`
    Ratio           string         `json:"ratio,omitempty"`
    Duration        *dto.IntValue  `json:"duration,omitempty"`
    Seed            *dto.IntValue  `json:"seed,omitempty"`
    CameraFixed     *dto.BoolValue `json:"camera_fixed,omitempty"`
    Watermark       *dto.BoolValue `json:"watermark,omitempty"`
}
```

但实际 `convertToRequestPayload` 当前只做：

- 遍历 `req.Images`。
- 每张图 append 为 `{ type: "image_url", image_url: { url } }`。
- 不设置 `Role`。
- 再 append `{ type: "text", text: req.Prompt }`。

所以即使上游 struct 看起来兼容官方 API，当前入口和转换逻辑仍没有把 first/last frame role 写入 `content[]`；对九宫格也没有把 `input_reference` 转为带 `reference_image` role 的官方 content item。

### 5. Actual packaging behavior by request shape

本地 `new-api` 的实际封装可以按请求形态拆开看。

#### Case A: first/last JSON request

客户端想表达：

```json
{
  "model": "Apiflow/doubao-seedance-2-0-fast-260128",
  "prompt": "<prompt>",
  "seconds": "5",
  "size": "1280x720",
  "first_frame": "<data-url>",
  "last_frame": "<data-url>"
}
```

`TaskSubmitReq` 实际能承接：

```text
Prompt = <prompt>
Model = Apiflow/doubao-seedance-2-0-fast-260128
Seconds = "5"
Size = "1280x720"
Images = nil
InputReference = ""
Metadata = nil
```

丢失：

- `first_frame`
- `last_frame`
- first/last role relationship
- `resolution`
- `ratio`

Doubao adaptor 最终上游 body 近似为：

```json
{
  "model": "<mapped-upstream-model>",
  "content": [
    { "type": "text", "text": "<prompt>" }
  ],
  "duration": 5
}
```

没有：

- `content[].role == "first_frame"`
- `content[].role == "last_frame"`
- 首尾帧图片本身

补充风险：本地 `TaskSubmitReq.Seconds` 是 string。如果客户端 JSON 发送 `seconds: 5` 数字而不是 `"5"` 字符串，标准 Go JSON unmarshal 会有类型不匹配风险。历史线上 run 能创建成功，说明线上部署或请求解析可能与本地代码存在差异；这也是为什么必须增加 sanitized upstream payload audit。

#### Case B: storyboard JSON `input_reference`

客户端想表达：

```json
{
  "model": "Apiflow/doubao-seedance-2-0-fast-260128",
  "prompt": "<3x3 storyboard prompt>",
  "seconds": "15",
  "size": "1280x720",
  "input_reference": "<target-storyboard-data-url>"
}
```

`TaskSubmitReq` 实际能承接：

```text
Prompt = <3x3 storyboard prompt>
Model = Apiflow/doubao-seedance-2-0-fast-260128
Seconds = "15"
Size = "1280x720"
InputReference = <target-storyboard-data-url>
Images = nil
```

问题在后续：Doubao adaptor 调用 `ValidateBasicTaskRequest`，这条路径没有把 `InputReference` 复制到 `Images`。`req.HasImage()` 只看 `Images`，因此 `convertToRequestPayload` 不会 append image content。

最终上游 body 近似为：

```json
{
  "model": "<mapped-upstream-model>",
  "content": [
    { "type": "text", "text": "<3x3 storyboard prompt>" }
  ],
  "duration": 15
}
```

没有：

- 九宫格图片
- `role: "reference_image"`
- `storyboard_sequence` / temporal storyboard semantics

如果线上部署有额外逻辑把 `input_reference` 转入 image content，也仍需要验证它是否带了 `role: "reference_image"`。当前本地 adaptor 没有这层映射。

#### Case C: regular `image` / `images`

客户端如果发送：

```json
{
  "model": "doubao-seedance-2-0-260128",
  "prompt": "<prompt>",
  "seconds": "15",
  "image": "<data-url>"
}
```

或：

```json
{
  "model": "doubao-seedance-2-0-260128",
  "prompt": "<prompt>",
  "seconds": "15",
  "images": ["<data-url-1>", "<data-url-2>"]
}
```

`ValidateBasicTaskRequest` 会把 `image` 兼容为 `Images`，或直接保留 `images`。

最终上游 body 近似为：

```json
{
  "model": "<mapped-upstream-model>",
  "content": [
    {
      "type": "image_url",
      "image_url": { "url": "<data-url>" }
    },
    {
      "type": "text",
      "text": "<prompt>"
    }
  ],
  "duration": 15
}
```

这条路径至少能把图片带到外部 model，但仍然没有任何 role。因此它只能表达“普通参考图”，不能表达：

- exact first frame
- exact last frame
- 3x3 storyboard reference image
- shot order / temporal plan

#### Case D: `metadata.content` hidden path

`convertToRequestPayload` 会执行：

```go
taskcommon.UnmarshalMetadata(metadata, &r)
```

因此如果客户端通过 `metadata` 塞入：

```json
{
  "metadata": {
    "content": [
      {
        "type": "image_url",
        "image_url": { "url": "<first>" },
        "role": "first_frame"
      },
      {
        "type": "image_url",
        "image_url": { "url": "<last>" },
        "role": "last_frame"
      }
    ],
    "resolution": "720p",
    "ratio": "adaptive",
    "return_last_frame": true
  }
}
```

这些字段可能被反序列化进 `requestPayload`。但它仍不能作为当前产品协议依据：

- `/v1/videos` OpenAI-compatible contract 没有声明 `metadata.content` 是官方 Seedance passthrough。
- 没有 first/last mode validation。
- 没有 storyboard mode validation。
- 没有 sanitized upstream payload audit。
- `taskcommon.UnmarshalMetadata` 会删除 `metadata.model`，说明这条路径本来就是辅助参数注入，不是完整 provider request passthrough。
- adaptor 随后会删除所有 text content，再把顶层 `prompt` append 到 content 末尾；这可能改变官方 direct runner 的 `text -> image` 顺序。

所以 `metadata.content` 是一个可疑暗道，不是可依赖的语义实现。

### 6. task relay does not apply generic body override

Local reference:

- `/Users/zzh/work/project/xima/new-api/relay/relay_task.go`
- `/Users/zzh/work/project/xima/new-api/relay/channel/api_request.go`

`RelayTaskSubmit` 直接调用：

```go
requestBody, err := adaptor.BuildRequestBody(c, info)
resp, err := adaptor.DoRequest(c, info, requestBody)
```

`DoTaskApiRequest` 只调用 adaptor 的 `BuildRequestURL` / `BuildRequestHeader` 并发送 request body。

chat/completions 路径里的 `PassThroughBodyEnabled`、`ApplyParamOverrideWithRelayInfo` 等通用改写逻辑不在 video task submit 路径中生效。因此不能假设 channel 配置可以把旧 `/v1/videos` 请求自动改成官方 Seedance `content[]`。

## Root Cause

### P0: Request contract mismatch

`/v1/videos` 的 Xima gateway 合同是一个简化视频生成入口；Seedance 官方任务 API 和 Apiflow 原生 Seedance endpoint 都可以使用 `content[]` multimodal payload 承载首尾帧语义。

当前 `new-api` 的 Doubao adaptor 只做了“从 Xima 简化入口到官方 endpoint”的部分适配，没有做“从 visual reference 语义到 official content roles”的完整适配。

更准确地说：adaptor 的 DTO shape 让 `content[].role` 看起来可用，但入口 contract 和转换逻辑没有把用户意图映射过去。字段存在不是语义实现。

因此，当前证据链已经从“Apiflow 是否支持官方语义”收敛为“Xima 是否把官方语义传给 Apiflow/Seedance”。本次 Apiflow native probe 表明前者支持；后者在本地 `new-api` 代码中没有打通。

结果：

- 客户端发了 `first_frame` / `last_frame`。
- `TaskSubmitReq` 没字段接收。
- adaptor 没法生成带 role 的 `content[]`。
- 官方 API 最终看到的不是有效首尾帧约束，或 route 根本走了不同 provider alias。
- 视频创建成功，但角色锁定失败。

W path 结果：

- 客户端发了 `input_reference`，runner 侧标记 `storyboard_sequence`。
- Doubao basic validation 没有把 JSON `input_reference` 归一为 `req.Images`。
- adaptor 没有把九宫格生成为 `{ type: "image_url", role: "reference_image" }`。
- 官方 API 最终可能只看到 text prompt，或看到一张无 role 普通参考图；两种情况下都不能保证“按 3x3 九宫格读成 9 个 temporal shots”。
- gateway artifact 创建成功，但返回约 `5.06s`，没有按 15s / 9 shot 约束执行，角色也被重设计。

`image` / `images` path 结果：

- 普通图片会进入上游 `content[]`。
- 但没有 `Role`。
- 因此只能作为 generic image reference，不能替代 first/last 或 storyboard reference semantics。

`metadata.content` path 结果：

- 理论上可以把 role 塞进 `requestPayload`。
- 但它绕过正式接口定义、校验、审计和测试。
- 由于 adaptor 后续会删除 text content 并 append prompt，最终 content 顺序也不等价于官方 direct runner。

### P1: Provider/model alias is not equivalent to official standard route

旧失败实验主要使用：

- `Apiflow/doubao-seedance-2-0-fast-260128`
- `/v1/videos`
- `https://rebuild.xima.ai`

官方直连使用：

- `doubao-seedance-2-0-260128`
- `/contents/generations/tasks`
- Seedance official API base

即使字段修正后，`fast` / Apiflow alias / gateway route 也不能默认等价于官方 standard route。必须通过 sanitized upstream payload 和真实 artifact 重新验证。

### P1: Lack of upstream payload audit

旧 manifest 记录的是 runner request fields，不是 `new-api` 最终发给 upstream 的 sanitized payload。

缺少以下审计信息：

- `new-api` parsed `TaskSubmitReq`
- Doubao adaptor generated `requestPayload`
- upstream request path
- upstream model after model mapping
- upstream content item roles

这导致“rolesSent”容易被误读为“provider accepted roles”。

## Recommended Fix

默认建议：在 `new-api` 的 Doubao video task adapter 中把 Seedance official payload 做成一等公民，不依赖 `metadata` 暗道。

最小修复边界：

1. 扩展 `TaskSubmitReq` 或 Doubao adaptor 私有 request parser，支持：
   - `content[]`
   - `first_frame`
   - `last_frame`
   - `input_reference`
   - `resolution`
   - `ratio`
   - `duration`
   - `seed`
   - `camera_fixed`
   - `return_last_frame`
   - `watermark`
2. 当请求包含官方 `content[]` 时：
   - 保留 `content[]` 顺序。
   - 保留 `image_url.role`。
   - 校验 `first_frame` / `last_frame` 不与普通 reference mode 混用。
3. 当请求包含顶层 `first_frame` / `last_frame` 时：
   - 转换成官方 `content[]`：

```json
[
  { "type": "text", "text": "<prompt>" },
  { "type": "image_url", "image_url": { "url": "<first_frame>" }, "role": "first_frame" },
  { "type": "image_url", "image_url": { "url": "<last_frame>" }, "role": "last_frame" }
]
```

4. 对 first/last mode 做 hard validation：
   - 有 `last_frame` 必须有 `first_frame`。
   - first/last mode 下不得静默降级为单图 `images`。
   - 不识别的 mode 或冲突 reference 直接 400。
5. 对 storyboard / 九宫格 mode 做显式转换：
   - JSON `input_reference` 必须归一到 Doubao adaptor 可见的 image input。
   - 如果使用 `/v1/videos` 简化入口，建议用 `mode: "storyboard_reference"` 或 `metadata.reference_role = "reference_image"` 表达意图。
   - 上游 payload 转成：

```json
[
  { "type": "text", "text": "<storyboard prompt>" },
  { "type": "image_url", "image_url": { "url": "<input_reference>" }, "role": "reference_image" }
]
```

   - 不要把 runner 侧 `storyboard_sequence` 审计标签直接当成已验证的官方 role；官方直连已验证的本地请求 shape 是 `role: "reference_image"` + prompt 中声明 3x3 reading order。
6. 保留 duration / resolution / ratio / seed：
   - gateway 的 `seconds = 15` 必须映射为上游 `duration = 15`。
   - 不能出现请求 15s 但实际固定约 5s 而没有审计告警。
7. 增加 sanitized upstream payload audit：
   - 记录 request path。
   - 记录 model after mapping。
   - 记录 `content[].type` 和 `content[].role`。
   - 记录 `duration`、`resolution`、`ratio`、`seed`。
   - 图片 URL 只记录 `<data-url:redacted>` 或 hash。
8. 增加 focused tests：
   - 顶层 `first_frame` / `last_frame` -> `content[]` roles。
   - 顶层 `input_reference` + storyboard mode -> `content[]` with `role: "reference_image"`。
   - 官方 `content[]` passthrough preserves roles。
   - `image` / `images` 仍是普通 reference，不得被误标成 first/last。
   - `metadata.content` 如果继续支持，必须有明确 contract、validation 和 content order test；否则应拒绝用于 Seedance role passthrough。
   - unknown top-level role fields are not silently ignored.
   - `metadata.model` 仍不能覆盖模型计费字段。

## Verification Already Run

只读分析后，在 `new-api` 运行：

```bash
go test ./relay/channel/task/doubao ./relay/common ./relay/channel/task/taskcommon
```

结果：

- `relay/channel/task/doubao`: no test files
- `relay/common`: pass
- `relay/channel/task/taskcommon`: no test files

这只能证明现有包能编译和已有 common tests 通过，不能证明 Seedance first/last semantics 正确。

## Acceptance Criteria For A Future Fix

未来修复不能只看任务是否创建成功，必须满足：

1. Unit test 能断言最终 Doubao upstream payload 包含：
   - `content[0].type == "text"`
   - `content[1].role == "first_frame"`
   - `content[2].role == "last_frame"`
2. sanitized manifest 能证明真实请求送到了：
   - `/api/v3/contents/generations/tasks`
   - expected upstream model
   - expected `content[]` roles
3. same-frame litmus 重新跑：
   - 同一张 `target-panel-08.png` 作为 first/last。
   - 真实 video artifact 人工 verdict 至少达到 identity pass。
4. panel08-to09 run 重新跑：
   - `target-panel-08.png` -> `target-panel-09.png`。
   - 人工 verdict 不能出现角色重设计。
5. W storyboard run 重新跑：
   - `target-storyboard.png` 作为唯一九宫格参考图。
   - sanitized manifest 必须显示 `content[1].role == "reference_image"`。
   - requested `duration == 15`，实际 MP4 不能静默退回约 `5.06s`。
   - boundary frames 至少能按 9 个 temporal beats 检查，而不是少量重复构图。
   - 人工 verdict 不能出现 Xiaoshou 角色重设计，也不能输出 collage / split-screen grid。

## Open Questions

- 线上 `rebuild.xima.ai` 当前部署是否已经包含本地 `new-api` 的 DoubaoVideo adaptor，或仍是旧分支/旧代理实现。
- Apiflow model alias 是否能稳定转发到官方 standard Seedance route，还是应单独配置 `ChannelTypeDoubaoVideo` 官方 key。
- 是否允许产品路径直接暴露 official `content[]`，还是继续维护 `/v1/videos` 简化入口并在 adaptor 内做兼容转换。
- W path 是否继续把九宫格作为单张 `reference_image` + prompt reading order，还是拆成 9 张独立 panel 并引入明确的 shot plan 字段。当前官方直连 evidence 只证明单张九宫格 `reference_image` 路径能创建 15s artifact，不能替代后续产品级视觉验收。

默认建议是第二种：继续保留 `/v1/videos` 简化入口，但在 Doubao adaptor 内显式支持 official first/last 和 storyboard reference semantics，并用 audit manifest 证明上游 payload 正确。
