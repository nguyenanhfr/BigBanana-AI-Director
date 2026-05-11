# 视频连续性质量优先调研方案

> v3 三路径调研已经取代本文的下一步判断。
> 新执行入口是 `video-continuity-v3-execution-tasks.md`。
> 人工阅读入口已迁移到 `video-continuity-readable-decision-design.md`。
> 本文保留为 research log 和脚本设计记录，不再作为当前方案判断入口。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 当前阶段：`research redesign documentation`。
- 本文只落地调研方案和脚本设计，不修改产品主流程代码。
- 本轮允许修改 `docs/plans/video-generation-official-pack-continuity/` 下的文档。
- 后续进入脚本实现前，必须重新通过 Implementation Gate，并明确预计修改的脚本、验证命令和是否调用真实 provider。

## 目标

在不改变导演工作台四步主流程的前提下，重新设计视频连续性调研方案，目标从“减少角色漂移概率”升级为：

> 真实生成的视频抽帧必须达到已验收九宫格分镜图的角色稳定度。只要角色仍明显偏离九宫格中的小兽形象，就不能叫解决角色偏移。

四步主流程保持不变：

1. `资产绑定`
2. `动作台词`
3. `网格分镜`
4. `视频生成`

调研层可以大胆迭代参数、prompt、参考图组合、模型/provider 和生成策略，但任何候选都不能在真实视频人工 `pass` 前进入产品迁移。

## 当前结论基线

已知事实：

- `array-only-low-motion-v1` 使用 repeated `input_reference[]` 比 start-only 有改善，但用户复核确认 MP4 仍不满足目标。
- 当前候选状态是 `research-insufficient / fail-for-product`。
- repeated `input_reference[]` 只保留为下一轮实验线索，不能作为产品修复迁移。
- 之前 `sent-reviewed-frame` 只能证明 provider 收到了首帧，不证明视频结果保真。
- 成功标准必须以九宫格分镜图的视觉稳定度为准，而不是以“endpoint 接受字段”或“局部改善”为准。

## 成功标准

一个视频 run 只有同时满足以下条件，才允许记为 `pass`：

- 抽帧中小兽保持薄荷绿色圆滚毛绒体型。
- 保留大绿色眼睛、奶油白脸盘、粉色脸颊和脚掌、绿色三角脸纹、白色额花、金色耳环。
- 不出现角、长耳物种化、四足山羊/鹿/猫/狗化、人形化、普通吉祥物化。
- 不因为动作导致身体拉长、脸部结构重绘、材质从毛绒变成硬壳或普通动物毛发。
- 场景、桥、水流、苔石等视觉关系应接近九宫格分镜，不要求逐像素一致，但不能丢失镜头语义。
- 动作可以很轻，甚至接近静态；身份保真优先级高于动作复杂度。
- 视频 artifact、request manifest、input image hashes、output hash、review frames 和人工 verdict 全部落盘。

## 失败标准

以下任一情况直接 `fail`：

- 角色看起来不是九宫格里的同一个小兽。
- 角色配件或核心脸部特征在关键抽帧中丢失。
- 角色变成其他物种或新设计。
- 只有首帧接近，后续明显漂移。
- provider 请求成功但无法证明真实 payload 字段或输入图 hash。
- 没有抽帧或没有人工 verdict，却被写成通过。

## 调研原则

- 质量第一：真实视频达标优先于保持某个 provider、某个字段或某个 prompt 方案。
- 主流程不变：所有激进策略都先作为 research-only，不新增用户可见流程层级。
- 单变量先行：每一组实验要明确主变量，避免同时改 prompt、payload、model、duration 导致无法归因。
- 允许大胆迭代：如果单段 image-to-video 不行，可以试分段短视频、极静态镜头、panel 级首帧、不同 provider/model。
- 不伪造协议：未知字段只能进入隔离实验，不能作为 provider 已支持能力写入产品设计。
- 人工验收优先：自动脚本只负责产物整理和抽帧，最终 verdict 必须由人工对照九宫格判断。

## 推荐方案

默认推荐采用三层研究设计：

1. `Target Pack`：把已验收九宫格分镜图转成调研目标包。
2. `Matrix Runner`：批量生成不同 payload/prompt/model 的候选视频。
3. `Manual Review Gate`：抽帧对照九宫格，只有人工 `pass` 才允许进入产品实现 gate。

这比直接改产品代码更合适，因为当前还没有任何视频方案达到验收标准。先把研究矩阵跑清楚，可以避免把不可靠字段迁入主流程。

## Target Pack

目标是把九宫格分镜从“截图口头参考”变成脚本可引用的标准输入。

建议新增输出目录：

```text
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/
```

建议包含：

```text
target-storyboard.png
target-panel-01.png
target-panel-02.png
...
target-panel-09.png
target-manifest.json
```

`target-manifest.json` 应记录：

- storyboard image path/hash
- panel image path/hash
- source official pack paths/hashes
- accepted visual traits
- rejected drift patterns
- manual baseline note

如果当前仓库里只有截图而没有原始九宫格文件，应先定位或导出产品里那张九宫格图，再创建 target pack。不能用无法复现的聊天截图作为唯一验收源。

## 实验矩阵

### R8.1: Payload 单变量复测

目的：确认哪些输入形态能保留九宫格视觉身份。

固定项：

- prompt 使用同一版 `storyboard-quality lock`。
- duration 优先 `5` 秒。
- size 优先 `1280x720`。
- motion 优先极低动作。
- 以 `target-storyboard.png` 或通过人工确认的 panel 作为 start frame。

候选：

| Run | 主变量 | 输入 |
| --- | --- | --- |
| `storyboard-whole-start-only-v1` | start frame | `input_reference = target-storyboard.png` 或产品等价 start image |
| `panel-hero-start-only-v1` | start frame | 最接近视频开头的单 panel |
| `storyboard-plus-pack-array-v1` | multi reference | storyboard/start + official source + turnaround |
| `panel-plus-pack-array-v1` | multi reference | selected panel + official source + turnaround |
| `panel-sequence-array-v1` | multi reference | panel 1/2/3 + official source + turnaround |

通过条件：

- 至少一个候选视频抽帧达到九宫格级别角色稳定度。

失败后动作：

- 不进入产品迁移。
- 转入 R8.2 模型/provider 维度。

### R8.2: Model / Provider 维度

目的：判断问题是否是当前模型能力不足。

候选模型从现有 registry 里选择，不新增未验证平台：

- `xima-doubao-seedance-2-0-260128`
- `veo_3_1-fast`
- `sora-2`
- `doubao-seedance-1-5-pro`
- `doubao-seedance-2-0-260128` 的 volcengine task path

每个模型只跑最强输入组合：

- preferred start frame
- official source
- turnaround sheet
- storyboard-quality prompt
- 最低可用 motion

记录：

- provider/model
- endpoint
- payload field shape
- ignored inputs
- duration/size
- provider error or moderation result
- artifact verdict

失败后动作：

- 如果所有模型都失败，应记录 provider/model limitation，并进入 R8.3 生成策略维度。

### R8.3: 生成策略维度

目的：如果单段视频生成无法稳定保真，就改生成策略而不是继续堆 prompt。

候选策略：

| Strategy | 说明 | 主流程影响 |
| --- | --- | --- |
| `micro-motion-static-v1` | 近静态视频，只做眨眼/呼吸/眼神移动 | 不改变主流程，只是 prompt/action 降级 |
| `panel-clip-v1` | 选 1 个九宫格 panel 生成 2-3 秒短视频 | research-only |
| `panel-sequence-clips-v1` | 多个 panel 各自生成短 clip，后续拼接 | research-only，成功后再评估产品化 |
| `image-pan-motion-v1` | 对九宫格图做轻微 camera pan / parallax，优先保角色 | research-only |
| `recreate-as-video-keyframes-v1` | 先生成更接近视频首帧/尾帧的高保真关键帧，再做短视频 | 不新增用户流程，但可能改变内部生成顺序 |

通过条件：

- 任一策略产生的真实视频 artifact 达到九宫格级角色稳定度。

## Prompt 策略

默认 prompt 应从“动作描述驱动”改成“九宫格身份锁驱动”。

必须包含：

```text
Use the provided storyboard or panel image as the source of truth for character identity.
The character must remain the exact same mint-green round fluffy plush creature from the reference.
Preserve the same face shape, large green eyes, cream face patch, pink cheeks and paws, green triangular cheek marks, white daisy hair accessory, and gold ear rings.
Do not redesign the character. No horns, no long ears, no goat, deer, dog, cat, human, or generic mascot transformation.
Motion is optional and must collapse before identity changes.
Use only tiny safe motion: blink, subtle breathing, tiny eye movement, slight peek.
Keep the camera mostly locked and preserve the storyboard composition.
```

可选 negative prompt / 约束文本：

```text
Avoid species change, new anatomy, elongated body, different fur color, missing accessories, hard-shell texture, realistic animal redesign, extra limbs, horns, long ears, humanized face, split-screen grid, collage, UI, text, watermark.
```

## 脚本设计

### `scripts/research-video-continuity-matrix.mjs`

职责：

- 读取 matrix JSON。
- 对每个 run 创建独立输出目录。
- 调用现有 `/v1/videos` research API 或 product-equivalent runner。
- 写入 request/response/status/artifact manifest。
- 失败时记录 `blocked`，不中断整个矩阵，除非显式 `--fail-fast`。

建议参数：

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1
```

### `scripts/build-video-target-pack.mjs`

职责：

- 从人工验收通过的最终九宫格图片构建 `target-pack-v1`。
- 复制整张九宫格为 `target-storyboard.png`。
- 按 `3x3` 默认网格裁切 `target-panel-01.png` 到 `target-panel-09.png`。
- 写入 `target-manifest.json`，记录 source path/hash、target path/hash、panel path/hash、通过特征和失败漂移模式。
- 该脚本必须在真实 provider v2 矩阵前运行；没有最终 target pack 时，不允许用旧蓝底九格代替。

建议参数：

```bash
node scripts/build-video-target-pack.mjs \
  --storyboard <approved-final-nine-grid.png> \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1
```

### `scripts/extract-video-review-frames.mjs`

职责：

- 对每个 MP4 抽取固定时间点帧。
- 默认抽取 `0.1s`、`25%`、`50%`、`75%`、`95%`。
- 输出 thumbs 和 frame manifest。
- 优先使用 `ffmpeg` / `ffprobe`；本机缺失时可 fallback 到 macOS `avconvert` + `qlmanage`，再 fallback 到 Playwright canvas。
- 如果所有抽帧路径都不可用，记录 `blocked`，不伪造 review frames。

建议参数：

```bash
node scripts/extract-video-review-frames.mjs \
  --input docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1/<run-id>/01-research-video.mp4 \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1/<run-id>/review-frames
```

### `scripts/create-video-review-contact-sheet.mjs`

职责：

- 读取 `review-frame-manifest.json`。
- 生成 `contact-sheet.html` 和 `contact-sheet.png`。
- 让人工 review 可以直接对照 5 个关键抽帧，而不是逐个打开图片。

建议参数：

```bash
node scripts/create-video-review-contact-sheet.mjs \
  --run-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1/<run-id>
```

### `scripts/write-video-research-verdict.mjs`

职责：

- 读取 run manifest 和 review-frame manifest。
- 生成人工复核模板。
- 写入 `manual-verdict.json` 和 `review.md`。
- 只接受 `pass`、`partial`、`fail`、`blocked`。

建议参数：

```bash
node scripts/write-video-research-verdict.mjs \
  --run-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1/<run-id> \
  --verdict fail \
  --reason "角色仍未达到九宫格分镜图稳定度"
```

## Matrix JSON 设计

建议新增：

```text
docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix.json
```

2026-04-29 真实 provider v1 后续新增：

```text
docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-final-target-v2.json
```

说明：

- v1 矩阵已经真实调用 provider，但实际引用的是旧蓝底 storyboard / start frame，不是用户截图中的最终森林木桥九宫格，因此不能回答最终目标是否解决。
- v2 矩阵强制引用 `artifacts-video-quality-research/target-pack-v1/target-storyboard.png` 和 `target-panel-*.png`。
- 如果 `target-pack-v1` 不存在，v2 dry-run 应显示 missing files，并阻止继续真实 provider 调用。
- v2 model 名称必须来自真实 gateway `/v1/models`；当前默认使用 `doubao-seedance-2-0-260128`、`doubao-seedance-2-0-fast`、`doubao-seedance-1-5-pro-251215`，不再使用 v1 已验证不可用的 `veo_3_1-fast` 或 `doubao-seedance-1-5-pro` alias。

结构示例：

```json
{
  "schemaVersion": 1,
  "acceptanceTarget": "storyboard-quality-xiaoshou-continuity",
  "defaults": {
    "seconds": 5,
    "size": "1280x720",
    "promptPolicy": "storyboard-quality-lock",
    "motionPolicy": "micro-motion"
  },
  "assets": {
    "targetStoryboard": "docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-storyboard.png",
    "officialSource": "docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/official-pack/source.png",
    "officialTurnaround": "docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/official-pack/turnaroundSheet.png"
  },
  "runs": [
    {
      "id": "storyboard-plus-pack-array-v1",
      "model": "doubao-seedance-2-0-260128",
      "mode": "array-only",
      "references": [
        "targetStoryboard",
        "officialSource",
        "officialTurnaround"
      ],
      "promptVariant": "storyboard-quality-lock"
    }
  ]
}
```

## 产物目录

建议统一放在：

```text
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/
```

目录结构：

```text
artifacts-video-quality-research/
├─ target-pack-v1/
├─ runs-v1/
│  ├─ storyboard-plus-pack-array-v1/
│  │  ├─ request-manifest.json
│  │  ├─ create-response.json
│  │  ├─ status-snapshots.json
│  │  ├─ artifact-manifest.json
│  │  ├─ 01-research-video.mp4
│  │  ├─ review-frames/
│  │  ├─ contact-sheet.png
│  │  ├─ manual-verdict.json
│  │  └─ review.md
│  └─ ...
└─ research-summary.md
```

## 推进顺序

### Phase 8A: 文档与矩阵定义

- [x] 新增本文。
- [x] 新增 `video-quality-research-matrix.json` 初版。
- [x] 在 `task_plan.md` 和 `progress.md` 登记质量优先调研。

验证：

```bash
npm run check:utf8
git diff --check
```

### Phase 8B: 脚本实现

进入前必须再次通过 Implementation Gate。

预计修改：

- `scripts/research-video-reference-payload.mjs`
- Create: `scripts/research-video-continuity-matrix.mjs`
- Create: `scripts/extract-video-review-frames.mjs`
- Create: `scripts/write-video-research-verdict.mjs`
- Test or smoke commands for JSON parsing and dry-run behavior

当前实现状态：

- [x] Create: `scripts/research-video-continuity-matrix.mjs`
- [x] Create: `scripts/build-video-target-pack.mjs`
- [x] Create: `scripts/extract-video-review-frames.mjs`
- [x] Create: `scripts/create-video-review-contact-sheet.mjs`
- [x] Create: `scripts/write-video-research-verdict.mjs`
- [x] No product flow files changed.

验证：

```bash
node scripts/research-video-continuity-matrix.mjs --matrix <matrix> --dry-run
node scripts/write-video-research-verdict.mjs --help
npm run check:utf8
git diff --check
```

### Phase 8C: 真实 provider 调研

进入前必须明确：

- 使用哪些 provider/model。
- 是否允许消耗真实额度。
- 每轮最多跑多少个候选。
- 失败/blocked 时是否继续后续 run。

验证：

- 每个 run 有 artifact 或 blocked reason。
- 每个 artifact 有 review frames。
- 每个 run 有人工 verdict。
- `research-summary.md` 汇总哪些策略失败、哪些候选接近、是否存在可进入产品 gate 的 `pass`。

当前 v1 真实 provider 结果：

- `runs-v1` 已调用真实 provider。
- 3 个 `doubao-seedance-2-0-260128` run 产出 MP4、review frames、contact sheet 和 manual verdict。
- 2 个跨模型 run 被 gateway 以 `model_not_found` / `No available channel` 拒绝，记录为 `blocked`。
- v1 的关键问题是目标包错误：实际测试的是旧蓝底 storyboard/start frame，不是最终森林木桥九宫格。因此结论只能是 `no final-target pass`，不能迁移产品代码。

下一步必须先运行：

```bash
node scripts/build-video-target-pack.mjs --storyboard <approved-final-nine-grid.png>
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-final-target-v2.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v2
```

## Product Gate

只有满足以下条件，才允许从 research 进入产品实现：

- 至少一个真实视频 run 人工 verdict 为 `pass`。
- pass run 的抽帧达到九宫格分镜级角色稳定度。
- manifest 能证明真实 provider payload、输入图 hash、输出 artifact hash。
- run 不是单纯 prompt-only 幻觉；必须有可复现视觉锚点。
- 明确产品迁移最小边界，且不新增用户可见流程层级。

如果没有任何 run 达标，应记录为 provider/model limitation，并回到策略层继续探索，不能把 `partial` 写成完成。
