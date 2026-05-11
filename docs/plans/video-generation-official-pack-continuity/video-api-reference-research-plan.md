# Video API Reference Payload Research Plan

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 当前阶段：`scripted research design`。
- 本文只设计和归档脚本化调研；不进入产品代码实现。
- 本阶段不新发 provider 生成请求，除非先完成实验矩阵、固定变量、成功/失败标准和输出目录。

## 当前任务进度

对应任务目录：

- `docs/plans/video-generation-official-pack-continuity/task_plan.md`
- `docs/plans/video-generation-official-pack-continuity/progress.md`
- `docs/plans/video-generation-official-pack-continuity/findings.md`
- `docs/plans/video-generation-official-pack-continuity/core-problem-and-real-acceptance-plan.md`

当前事实：

- 工程纠偏已完成：缺动作资产不再阻塞视频生成，视频状态已改为身份锚点三态，approved 九格/首帧可记录为 `sent-reviewed-frame`。
- 产品验收未通过：`artifacts-video-acceptance-v3/report.md` 已记录真实视频 `manualVerdict: fail`。
- 失败不是 UI 或 audit 字段问题，而是 provider 生成结果仍发生身份漂移。
- 产品路径当前主要通过 `generateVideo(prompt, startImage, endImage, model, aspectRatio, duration)` 调用视频服务。
- `doubao-seedance-2-0-260128` 在产品路径中实际只发送 start frame；官方定妆包没有作为独立角色 reference pack 进入视频 provider payload。

## 已有脚本化证据

研究脚本：

- `scripts/research-video-reference-payload.mjs`

已有输出：

| Run | Payload | 产物 | 当前结论 |
| --- | --- | --- | --- |
| `singular-only-v1` | `input_reference` = approved start frame | `artifacts-video-api-research/singular-only-v1/01-research-video.mp4` | endpoint 可生成；只证明单 start frame 可用，不证明角色包进 payload。 |
| `array-only-v1` | `input_reference[]` = start frame + official source + turnaround sheet | `artifacts-video-api-research/array-only-v1/01-research-video.mp4` | endpoint 接受多图数组；抽帧视觉上比 start-only 明显更接近官方小兽，但仍需完整人工 verdict。 |
| `mixed-character-lock-v1` | mixed fields | `create-response.json` | 401，无效令牌；不能作为协议证据。 |
| `mixed-character-lock-v2` | `input_reference` + `input_reference[]` + `character_reference[]` + `subject_reference[]` + `identity_lock` | `artifacts-video-api-research/mixed-character-lock-v2/01-research-video.mp4` | endpoint 接受请求，但不能证明非标准字段被使用；视觉结果不优先于 `array-only-v1`。 |
| `singular-static-v1` | `input_reference` = approved start frame，低动作 prompt | `artifacts-video-api-research/singular-static-v1/01-research-video.mp4` | 已生成；当前缺少同等抽帧/人工 verdict，不能用于决策。 |

可用的初步判断：

- `input_reference[]` 对 `doubao-seedance-2-0-260128` 至少是 endpoint 可接受字段。
- 多图 `input_reference[]` 比只传 `input_reference` 更值得作为下一轮候选。
- `character_reference[]`、`subject_reference[]`、`identity_lock` 不是当前项目文档或产品代码已验证字段；即使请求成功，也不能默认认为 provider 使用了它们。
- 下一步不应继续混合大量未知字段；应先把 `array-only` 跑成可审阅、可复现、可对照的最小实验。

## 默认研究假设

默认建议：

- 优先研究 `input_reference[]` 多图数组，而不是继续堆 prompt 或加入未验证字段。
- 视频身份锚点应从“单 start frame”升级为“start frame + official pack visual references”。
- 如果 provider 最终证明只弱使用参考图，则需要记录 provider/model 局限，不能在产品里声明官方视频保真已解决。

备选：

- 低动作复杂度可以作为第二变量，但必须在 payload 字段固定后再测。
- 切换 provider/model 可以作为后续策略，但本轮先不混入模型切换，否则无法判断失败来自 payload 还是模型能力。

## 实验设计

### R0: 归档已有证据

目标：

- 不调用 provider。
- 对现有 research videos 补齐 review frames / review report。
- 每个 run 记录 `pass` / `fail` / `partial` / `blocked`。

检查项：

- mint-green fluffy body
- large green eyes
- white daisy hair accessory
- gold ear ring
- pink paws and cheeks
- green triangular cheek marks
- no horns
- no species change
- no stretched body / oversized white belly beyond official design

输出：

- `docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research/research-review.md`

### R1: 固定 prompt，单变量验证 payload

固定变量：

- model: `doubao-seedance-2-0-260128`
- seconds: `5`
- size: `1280x720`
- start frame: `docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/01-shot-1-start-keyframe.png`
- official source: `docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/official-pack/source.png`
- turnaround sheet: `docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/official-pack/turnaroundSheet.png`
- prompt: 使用同一个 baseline prompt，不在同一组实验中改动作、镜头或身份描述。

候选：

1. `control-start-only`: 只发 `input_reference`。
2. `candidate-array-only`: 发 `input_reference[]`，顺序为 start frame、official source、turnaround sheet。

只允许比较这两个字段差异。

成功标准：

- `candidate-array-only` 的 5 张 review frames 均保持官方小兽身份。
- 不能出现角、长耳物种化、四足山羊/鹿/猫狗化、普通吉祥物化。
- 角色可以轻微动作变形，但不能改变核心定妆特征。

失败标准：

- 任何关键帧发生物种变化或核心配件丢失。
- 只在首帧相似，后续漂移。
- 请求成功但 manifest 无法证明实际 payload 字段。

### R2: 固定 payload，验证动作复杂度

前置条件：

- R1 的 `candidate-array-only` 至少达到 `partial`，否则不进入 R2。

固定变量：

- payload 固定为 `input_reference[]`。
- model、size、seconds、references 固定。

候选：

1. baseline action: 当前探头/眨眼/轻微移动。
2. low-motion action: 只探头、眨眼、轻微呼吸，不走路、不大幅转身、不离开起始构图。

目的：

- 判断“动作复杂度”是否是身份漂移的主要放大器。
- 如果 low-motion 才通过，产品应把官方保真视频的默认动作降级为低动作复杂度，而不是继续声明任意动作都可靠。

### R3: Product path design gate

只有满足以下条件，才允许进入产品代码设计：

- `array-only` 有人工 review report。
- manifest 记录真实 payload 字段、输入图 hash、输出 artifact hash。
- 至少一组真实 artifact 达到 `pass`，或明确记录仍为 `fail` 并转向 provider/model 方案。

若进入实现，最小候选方案是：

- 将视频服务从 `startImage/endImage` 扩展为显式 `references` 或 `identityReferences` 输入。
- 对 `doubao-seedance-*` 使用 `input_reference[]` 发送 start frame + approved official pack references。
- generation audit 记录 provider field 为 `input_reference[]`，不能再只写 `startImageBase64`。
- UI 仍只显示现有身份锚点状态，不新增用户可见流程层级。

## 禁止事项

- 不把 `character_reference[]`、`subject_reference[]`、`identity_lock` 直接进产品，除非找到并验证 provider 官方协议。
- 不把 endpoint 接受字段等同于模型实际使用字段。
- 不把 `array-only` 的局部改善写成产品 pass。
- 不在同一轮同时改 payload、prompt、动作复杂度、model，避免无法归因。
- 不用 source scan、unit test、build 或 manifest 字段替代真实人工 artifact review。

## 下一步建议

推荐顺序：

1. 先补 `research-review.md`，对现有 `singular-only-v1`、`array-only-v1`、`mixed-character-lock-v2` 做人工抽帧 verdict。
2. 如果 `array-only-v1` 结论是 `partial` 或接近 `pass`，只跑一个 `array-only-low-motion-v1`。
3. 如果 `array-only-low-motion-v1` 仍失败，停止 payload 盲试，转向 provider/model 能力评估。
4. 如果 `array-only-low-motion-v1` 通过，再开产品实现 gate，设计 `generateVideo` 多参考图输入和 audit 对齐。

## Research Result

Status: `research-insufficient / stricter acceptance required`

完成项：

- R0 已完成：`artifacts-video-api-research/research-review.md` 已记录 `singular-only-v1`、`array-only-v1`、`mixed-character-lock-v1`、`mixed-character-lock-v2`、`singular-static-v1` 的 verdict。
- R2 已完成：`array-only-low-motion-v1` 使用固定 `input_reference[]` payload 和低动作 prompt 生成真实 artifact。
- 候选参数已落盘：`artifacts-video-api-research/recommended-video-api-params.json`。
- 2026-04-29 用户复核更新：`array-only-low-motion-v1` 生成的 MP4 仍未达到九宫格分镜图的角色稳定度，不能作为解决角色偏移的结果。

最终调研结论：

- 当前没有可直接迁移为产品修复的 payload。
- repeated `input_reference[]` 只保留为下一轮实验线索：
  - `input_reference[] = approved storyboard/start frame`
  - `input_reference[] = approved official pack source`
  - `input_reference[] = approved official pack turnaround sheet`
- 推荐模型参数：
  - `model = doubao-seedance-2-0-260128`
  - `seconds = 5`
  - `size = 1280x720`
- 可继续实验的 prompt 约束：
  - 使用低动作复杂度。
  - 明确要求身份保真优先，动作冲突时降低动作。
  - 只做探头、眨眼、轻微呼吸和眼神微动，不做走路、跑动、大幅转身或身体拉伸。

不得迁移：

- `character_reference[]`
- `subject_reference[]`
- `reference_pack_type`
- `preserve_subject`
- `identity_lock`

原因：

- `mixed-character-lock-v2` 请求成功不等于这些字段被 provider 使用。
- 该 run 的视觉结果不优于 `array-only-v1` / `array-only-low-motion-v1`。

产品迁移 gate：

- 进入产品代码前必须重新通过 Implementation Gate。
- 当前不得进入产品迁移，因为 MP4 仍未达到九宫格分镜图的角色稳定度。
- 下一轮必须先生成达到 storyboard-quality 的真实视频 artifact。
- 若后续方案通过，再把 `generateVideo` 从 `startImage/endImage` 扩展为 ordered references，并让 audit 记录真实 provider image fields。
- 产品路径迁移后仍需 product-equivalent runner 生成真实 artifact，并按九宫格分镜标准人工 `pass`，才能标记 video continuity 完成。
