# 小兽视频连续性质量优先方案

> v3 三路径调研已经取代本文的下一步判断。
> 新执行入口是 `video-continuity-v3-execution-tasks.md`。
> 本文中“先补齐旧 `runs-v3` 验收”的建议已过期；旧 `runs-v3` 现在归档为入口 C 失败证据。
> 本文正文保留为历史人工阅读版，用于理解 v3 之前的判断过程，不再作为当前执行顺序。

状态：方案重整 / 人类审阅版 / 不能进入产品实现

本文取代 `video-continuity-quality-first-research-design.md` 作为当前人工阅读入口。旧文档保留为 research log 和脚本设计记录，不再作为判断当前方向是否正确的主文档。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 当前阶段：`decision design consolidation`。
- 本文只整理方案、边界、结果和下一步，不修改产品主流程代码。
- 本次不调用真实 provider。
- 本次不把任何 `partial` 或未人工验收的视频写成成功。

成功标准：

- 非工程同学也能读懂：问题是什么、为什么之前没解决、现在应该怎么推进。
- 每个结论都区分：已验证事实、失败结果、未验证假设。
- 明确 Product Gate：什么时候才允许改产品代码。

失败标准：

- 把“endpoint 接受字段”写成“角色保真解决”。
- 把“更接近”写成 `pass`。
- 把没有抽帧、没有人工 verdict 的 MP4 写成有效结论。
- 继续用旧蓝底 storyboard 结果判断最终森林木桥九宫格目标。

## 写在前面

这件事不是“还差一点 prompt”。当前真实问题是：

> 视频生成模型没有稳定遵守已验收九宫格里的小兽身份和镜头构图。
> 只要视频抽帧还不像九宫格里的同一只小兽，就不能说角色偏移解决。

当前最重要的分寸：

1. 我们已经做了多轮工程修正和真实生成实验。
2. 工程链路有进展，但产品结果还没有通过。
3. 现在不能进入产品迁移，也不能继续用“方案已实现”描述这件事。
4. 下一步必须先完成 `runs-v3` 的抽帧和人工 verdict，再决定是继续调研、换生成策略，还是停止这条模型路线。

## 1. 一句话定义

视频连续性修复不是一个 prompt 优化任务，而是一个“视觉锚点能否被视频模型稳定保真”的验收任务。

在 Xima AI Director 里，它的定位是：

```text
资产绑定
  -> 动作台词
  -> 网格分镜
  -> 视频生成

视频连续性修复只发生在现有四步里。
不新增用户可见的 Motion Contract / Interaction Pack / 动作资产准备层级。
```

最小产品目标：

- 用户已经验收的小兽定妆和九宫格分镜，必须成为视频生成的真实视觉锚点。
- 视频生成后必须默认进入人工验收。
- 只有真实视频抽帧达到九宫格分镜级别，才允许进入产品实现 gate。

## 2. 当前真实结论

一句话结论：

> 目前没有任何视频 run 达到最终 `pass`。
> 最好的结果是 `partial`，不是产品可用方案。

当前状态表：

| 范围 | 结果 | 能说明什么 | 不能说明什么 |
| --- | --- | --- | --- |
| 工程 gate 调整 | completed | 缺动作资产不再阻塞视频生成，UI 口径已修正 | 不能证明视频保真 |
| `sent-reviewed-frame` runner | fail | provider 收到了 approved start frame | 不能证明模型会保持小兽 |
| `array-only-low-motion-v1` | fail-for-product | 多参考图比 start-only 略好 | 不能迁移产品代码 |
| `runs-v1` | no final-target pass | 调研脚本、归档、抽帧、verdict 流程跑通 | 用错目标图，不能代表最终目标 |
| `target-pack-v1` | built | 最终森林木桥九宫格已落成本地 target pack | `sourceReviewStatus` 仍是 `pending-review`，需要人工基线确认 |
| `runs-v2` | no pass | 最终目标矩阵已跑，有人工 verdict | 最强结果仍是 `partial` |
| `runs-v3` | generated / not reviewed | 4 个 MP4 已生成 | 没抽帧和人工 verdict，不能判断成功 |

关键产物：

```text
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v2/
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3/
```

## 3. 成功标准

一个视频 run 只有同时满足以下条件，才能记为 `pass`：

1. 小兽仍是薄荷绿色、圆滚、毛绒体型。
2. 保留大绿色眼睛、奶油白脸盘、粉色脸颊和脚掌。
3. 保留绿色三角脸纹、白色额花、金色耳环。
4. 不出现角、长耳、四足山羊/鹿/猫/狗化、人形化、普通吉祥物化。
5. 场景仍是森林溪流、苔石、半旧木桥这一套视觉关系。
6. 镜头语义接近九宫格：石后探出、试探走向木桥、紧张观察桥面。
7. 动作可以很小，甚至接近静态；身份保真优先于动作复杂度。
8. 必须有真实 provider request manifest、输入图 hash、输出 MP4 hash、抽帧、contact sheet 和人工 verdict。

反过来，只要出现下面任一情况，就不能写成成功：

- 角色变成人、鹿、羊、猫、狗或其他新物种。
- 角色五官、配件、颜色、材质明显变了。
- 只有首帧接近，后续漂移。
- 场景换成了别的桥、别的森林、别的构图。
- 没有抽帧或人工 verdict。

## 4. 为什么之前拿不到结果

### 4.1 把工程链路通过误读成产品通过

之前做过正确的工程修正：

- 缺动作资产不再阻塞视频生成。
- 视频面板不再声称“官方定妆包已启用”。
- approved start frame 可以作为 `sent-reviewed-frame` 记录进 generation audit。

这些只证明产品流程更诚实，不证明视频结果更好。真实生成里，小兽仍然可能被模型重绘成另一个生物。

### 4.2 把 provider 收到图片误读成 provider 会保真

`sent-reviewed-frame` 只能说明：

```text
产品路径 -> provider payload -> start frame 已发送
```

它不能说明：

```text
模型输出 -> 仍是同一只小兽
```

真实验收已经证明：收到 start frame 后仍会失败。

### 4.3 把局部改善误读成解决

`input_reference[]` 多图数组确实比纯 start frame 更接近目标，但仍未达到九宫格级角色稳定度。

所以它只能作为调研线索，不能作为产品修复方案。

### 4.4 v1 用错了验收目标

`runs-v1` 跑通了真实 provider，但使用的是旧蓝底 storyboard / start frame，不是用户确认的最终森林溪流木桥九宫格。

因此 v1 只能证明调研流程跑通，不能回答最终视频目标是否解决。

### 4.5 v3 还没有 verdict

`runs-v3` 已经生成 4 个 MP4，但没有 review frames、contact sheet 和 manual verdict。它现在只能算“待验收产物”，不能算“方案结果”。

## 5. 核心模型：TIGR

为了避免后续继续混乱，后面所有视频连续性实验都按 TIGR 记录。

```text
T = Target       目标图和验收基线
I = Input        真实传给 provider 的输入
G = Generation   provider/model/prompt/参数
R = Review       抽帧、contact sheet、人工 verdict
```

缺任何一项，都不能写 `pass`。

### 5.1 Target：目标图

当前目标是：

```text
target-pack-v1/target-storyboard.png
target-pack-v1/target-panel-01.png ... target-panel-09.png
official-source.png
official-turnaround.png
```

注意：`target-manifest.json` 中 `sourceReviewStatus` 是 `pending-review`。这意味着目标包已经落盘，但仍需要人工确认：

- 这确实是用户要的视频目标九宫格。
- 这九宫格本身的小兽身份是可接受的。
- 这九宫格是后续所有视频实验的验收基线。

### 5.2 Input：输入形态

已验证过的输入形态：

| 输入形态 | 结果 | 判断 |
| --- | --- | --- |
| single storyboard as `input_reference` | fail | 模型容易把九宫格当图像整体或误解角色 |
| single panel as `input_reference` | fail | v2 中出现人形替换 |
| panel 01 + official source + turnaround | partial | 接近但改脸、改体型、改构图 |
| panel 01/02/03 + official source + turnaround | partial | 当前最强线索，但仍重构镜头 |
| unsupported model alias | blocked | 不能算质量结果 |

默认继续研究的输入形态：

```text
startFrame = target-panel-01 或更合适的单 panel
references = target-panel-02/03 可选 + official-source + official-turnaround
prompt = 身份和首帧构图优先，动作极低
```

### 5.3 Generation：生成参数

当前可继续作为默认基线：

```text
model = doubao-seedance-2-0-260128
seconds = 5
size = 1280x720
mode = array-only
motion = micro / near-static
```

不要继续默认使用：

```text
veo_3_1-fast
doubao-seedance-1-5-pro
doubao-seedance-2-0-fast
```

原因：

- `veo_3_1-fast` 当前 gateway 不可用。
- `doubao-seedance-1-5-pro` 是不可用 alias，真实可用名曾查到 `doubao-seedance-1-5-pro-251215`。
- `doubao-seedance-2-0-fast` 在 v2 create request 中返回 `InvalidEndpointOrModel.NotFound`。

### 5.4 Review：人工验收

每个 completed run 必须生成：

```text
01-research-video.mp4
review-frames/thumbs/frame-01-0.1.png
review-frames/thumbs/frame-02-25pct.png
review-frames/thumbs/frame-03-50pct.png
review-frames/thumbs/frame-04-75pct.png
review-frames/thumbs/frame-05-95pct.png
contact-sheet.png
manual-verdict.json
review.md
```

允许的 verdict：

```text
pass
partial
fail
blocked
```

只有 `pass` 可以进入 Product Gate。

## 6. 已试方案和结果

### 6.1 Product-equivalent start frame acceptance

输入：

```text
approved start frame
identity-anchor-status = sent-reviewed-frame
model = antsk/xima-doubao-seedance-2-0-260128
```

结果：

```text
manual verdict = fail
```

失败原因：

- 小兽变成白色、有角、长耳生物。
- 薄荷绿色、绿色大眼、雏菊、金耳环、粉色爪垫/脸颊、三角脸纹都没有稳定保住。

结论：

> 视觉锚点送达不等于视频身份稳定。

### 6.2 API reference payload research

最重要实验：

```text
array-only-low-motion-v1
payload = repeated input_reference[]
references = approved start frame + official source + turnaround sheet
```

结果：

```text
verdict = fail-for-product / insufficient-for-target
```

结论：

> 多图数组是线索，不是解法。

### 6.3 Quality matrix v1

结果：

```text
3 completed -> fail
2 create failed -> blocked
```

关键问题：

```text
目标包错误：用了旧蓝底 storyboard/start frame
```

结论：

> v1 只能证明调研流水线跑通，不能作为最终目标验收。

### 6.4 Quality matrix v2

v2 使用最终 `target-pack-v1`。

结果汇总：

| run | verdict | 结论 |
| --- | --- | --- |
| `final-storyboard-whole-start-only-v2` | fail | 九宫格整体输入后，角色变成人 |
| `final-panel-01-start-only-v2` | fail | 单 panel 输入后，角色变成 anime human boy |
| `final-panel-01-plus-pack-array-v2` | partial | 保住部分小兽感，但改脸、改体型、改构图 |
| `final-panel-sequence-plus-pack-array-v2` | partial | 当前最强结果，但变成较静态正面桥面构图 |
| `final-panel-05-static-clip-v2` | blocked | `seconds=3` 被 provider 拒绝 |
| `final-panel-01-plus-pack-seedance15-251215-v2` | partial | 保住小生物和桥，但风格扁平化、构图变化 |
| `final-panel-01-plus-pack-seedance20-fast-v2` | blocked | model/endpoint 不可用 |

v2 结论：

> panel sequence + official pack 是当前最强方向，但还不是产品答案。

### 6.5 Quality matrix v3

v3 的设计意图：

- 沿用 v2 最强线索。
- 强化 exact first-frame composition lock。
- 把 `seconds=3` 修正为 `seconds=5`。
- 继续使用 `doubao-seedance-2-0-260128`。

已完成：

```text
final-panel-01-exact-plus-pack-v3 -> completed, MP4 exists
final-panel-sequence-exact-first-plus-pack-v3 -> completed, MP4 exists
final-panel-05-exact-plus-pack-5s-v3 -> completed, MP4 exists
final-panel-07-exact-plus-pack-v3 -> completed, MP4 exists
```

未完成：

```text
review frames
contact sheet
manual-verdict.json
review.md
```

v3 当前结论：

> 不能判断成功或失败。它只是“待验收产物”。

## 7. 默认推荐方案

默认推荐不是马上改产品代码，而是先完成“人工可判定的研究闭环”。

推荐路线：

```text
Step 1: 补齐 target-pack-v1 的人工 baseline verdict
Step 2: 对 runs-v3 做抽帧和 contact sheet
Step 3: 人工对照九宫格写 manual verdict
Step 4: 如果 v3 有 pass，才设计产品迁移
Step 5: 如果 v3 没有 pass，停止在 prompt 上内耗，转向生成策略或模型能力判断
```

为什么这是默认方案：

- v2 已经说明“多参考图 + 低动作 + panel sequence”有局部改善。
- v3 正是在这个线索上继续收敛，但它还没有 review。
- 继续盲跑新 provider 之前，先把已经花钱生成的 v3 判断清楚，成本最低。

## 8. 备选方案和取舍

### 方案 A：继续 prompt-only 优化

判断：不推荐。

原因：

- 已有多轮 prompt guardrail，真实视频仍然重绘角色。
- prompt-only 无法证明 provider 保持身份。
- 容易继续产生“文档很多、结果没有”的循环。

### 方案 B：只用单 panel 作为 start frame

判断：不推荐作为默认。

原因：

- v2 的 `final-panel-01-start-only-v2` 直接人形化。
- 单 panel 没有提供足够身份和转面信息。

### 方案 C：panel sequence + official pack

判断：当前默认研究方向。

原因：

- v2 最强结果来自这个组合。
- 它保住了小兽身份的大部分关键特征。
- 问题集中在构图和动作被重构，下一步可以围绕 first-frame lock 和 near-static 策略继续收敛。

### 方案 D：换模型/provider

判断：作为第二优先级。

原因：

- 当前 gateway 可用模型有限，多个 alias 已经 blocked。
- 换模型前要先确认 `/v1/videos` 真实可用，不要只看 `/v1/models` 列表。
- 如果 v3 仍失败，应专门做“模型能力矩阵”，而不是混在 prompt 实验里。

### 方案 E：内部改成图像动效/轻微 pan

判断：可以作为质量兜底方向。

原因：

- 如果目标是“角色绝不漂”，传统视频生成可能不是最稳路径。
- 对已验收九宫格或单 panel 做轻微 camera pan、parallax、blink/breathing，可能比 image-to-video 更稳定。
- 这会改变生成策略，但不一定改变用户四步主流程。

## 9. 下一步执行计划

### Phase 1：补齐 v3 验收

目标：

```text
把 runs-v3 从“已生成但不可判断”变成“有抽帧、有 contact sheet、有人工 verdict”
```

建议命令：

```bash
node scripts/extract-video-review-frames.mjs \
  --input docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3/<run-id>/01-research-video.mp4 \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3/<run-id>/review-frames

node scripts/create-video-review-contact-sheet.mjs \
  --run-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3/<run-id>

node scripts/write-video-research-verdict.mjs \
  --run-dir docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3/<run-id> \
  --verdict <pass|partial|fail|blocked> \
  --reason "<manual reason>"
```

验收：

- 4 个 v3 run 都有 `review-frame-manifest.json`。
- 4 个 v3 run 都有 `contact-sheet.png`。
- 4 个 v3 run 都有 `manual-verdict.json`。
- 最终汇总出是否存在 `pass`。

### Phase 2：如果 v3 有 pass

进入产品迁移前必须先过 Implementation Gate。

最小产品迁移边界：

- 只迁移 pass run 中被证明有效的输入组合。
- 产品路径复用同一套 asset routing、prompt assembly、provider config 和 audit manifest。
- 视频生成后仍默认 `pending-review`。
- 不新增用户可见流程层级。

验证：

```bash
node --test tests/generationAuditService.test.ts tests/stageDirectorCharacterConsistency.test.ts
npm run check:utf8
npm run build
node scripts/accept-video-generation-continuity.mjs <product-equivalent options>
```

### Phase 3：如果 v3 没有 pass

不要继续把 `partial` 打磨成“完成”。

下一步只保留两个方向：

1. 模型能力判断
   - 只测试真实 `/v1/videos` 可用的模型。
   - 每个模型只跑 v2/v3 最强输入组合。
   - 目标是判断“这个 provider 家族是否具备能力”。

2. 生成策略切换
   - `image-pan-motion-v1`
   - `near-static-panel-video-v1`
   - `panel-sequence-clips-v1`
   - `recreate-keyframes-then-video-v1`

如果这两条仍没有 `pass`，结论应写成：

```text
当前 provider/model 在该非人类小兽角色上不满足产品质量线。
产品不应承诺视频连续性已解决。
```

## 10. Product Gate

只有下面 5 条全部满足，才允许进入产品代码实现：

1. 至少一个真实视频 run 的人工 verdict 是 `pass`。
2. 该 pass run 的抽帧达到九宫格分镜级角色稳定度。
3. manifest 能证明真实 payload、输入图 hash、输出视频 hash。
4. 该方案不是 prompt-only，也不是不可复现的偶然结果。
5. 已明确产品迁移最小边界和验证命令。

当前 gate 状态：

```text
Product Gate = closed
reason = no real video run has manual pass
```

## 11. 面向评审的 5 分钟讲解版

如果要向产品或工程评审解释，建议按这个顺序讲：

1. 我们要解决的不是“视频能生成”，而是“生成后还是同一只小兽”。
2. 当前四步主流程不变，不让用户新增动作资产或额外准备层级。
3. 之前工程修正解决了流程诚实性：不再假装官方定妆包已经硬锁视频。
4. 真实生成仍失败，所以不能把工程完成当产品完成。
5. 我们把研究流程重整成 TIGR：目标图、真实输入、生成参数、人工验收。
6. v2 已经找到最强线索：panel sequence + official pack，但只有 `partial`。
7. v3 已经生成 4 个 MP4，下一步不是继续写 prompt，而是先抽帧并人工判定。
8. 没有 `pass` 前，产品实现 gate 保持关闭。

## 12. 高频追问

### Q1：为什么不能现在就改产品代码？

因为没有任何真实视频 run 通过人工验收。现在迁移只会把不稳定方案包装成产品能力。

### Q2：为什么 `partial` 不能算成功？

用户要的是九宫格级稳定度。`partial` 说明有改善，但仍存在重绘、构图变化或特征丢失。视频产品上线后，用户看到的是最终 MP4，不会因为内部参数更合理就接受角色变样。

### Q3：为什么不继续直接调 prompt？

prompt 已经多轮强化，真实失败说明问题不只是文本约束。下一步要么确认 v3 结果，要么换模型能力或生成策略。

### Q4：如果 v3 看起来还不错，能不能先上？

不能直接上。必须先有抽帧、contact sheet、人工 `pass`、manifest/hash，然后再过 Implementation Gate。

### Q5：如果所有视频模型都不行怎么办？

记录 provider/model limitation，转向更可控的生成策略，例如对已验收画面做轻微 pan/parallax 或分段 panel clip。产品文案也必须诚实，不能承诺未达成的连续性。

## 13. 文件地图

主阅读文档：

```text
docs/plans/video-generation-official-pack-continuity/video-continuity-readable-decision-design.md
```

历史研究草稿：

```text
docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design.md
docs/plans/video-generation-official-pack-continuity/video-api-reference-research-plan.md
docs/plans/video-generation-official-pack-continuity/core-problem-and-real-acceptance-plan.md
```

目标包：

```text
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-manifest.json
```

v2 最强 partial：

```text
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v2/final-panel-sequence-plus-pack-array-v2/manual-verdict.json
```

v3 待验收：

```text
docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v3/
```

## 14. 当前推荐结论

当前推荐结论只有一句：

> 不要再把这件事描述成“视频连续性方案已完成”。
> 现在应该先补齐 `runs-v3` 的人工验收。如果没有 `pass`，就停止产品迁移，转向模型能力判断或更可控的视频生成策略。
