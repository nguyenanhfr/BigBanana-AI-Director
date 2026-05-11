# 角色偏移 / 分镜真实生成验收报告

日期：2026-04-25

## 输入

- 剧本导出：`/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json`
- 角色图：`/Users/zzh/Desktop/xiaoshou.png`
- 角色图信息：PNG，`6431 x 1180`，RGBA

## 验收策略

任务起点是 `docs/superpowers/specs/2026-04-24-character-casting-official-lock-design.md`。该设计要解决的核心问题是：上传正式角色图后，系统必须把它作为“官方定妆标准”参与后续分镜、关键帧和视频生成，避免角色身份、体型、材质和渲染风格漂移。

本次验收不使用浏览器路径。剧本导出是 IndexedDB 备份结构，实际可用数据位于 `stores.episodes[0]`。该 episode 已处于 `director` 阶段且包含旧关键帧，因此验收时只复用剧本文字、角色、场景、道具和基础镜头描述，不复用旧生成进度或旧视觉资产。

clean project 处理：
- 保留 `episode.scriptData`
- 保留基础 `episode.shots`
- 清空 `keyframes`
- 忽略 `nineGrid`
- 忽略 `videoUrl`、`videoStatus`、`videoTaskId`
- 忽略 `qualityAssessment`
- 不沿用 `renderLogs`、refs sync 状态和 checkpoint
- 清空旧 `referenceImage`、旧 `turnaround`、旧场景参考图、旧道具参考图
- 仅注入 `/Users/zzh/Desktop/xiaoshou.png` 作为“小兽”的官方定妆标准图

## 验收结论

不通过。真实调用当前可用默认图片模型生成 `shot-1` 四宫格分镜后，角色没有完全跑掉，但出现明显角色偏移：小兽从原始圆滚毛绒团子变成普通猫型角色，新增尾巴，四肢被拉长，部分脸部标记和身体比例丢失；输出还带有“AI生成”水印文本。

追加 `.env` 真实 runner 验收后，结论仍为不通过。注意：该 runner 当前只是把上传源图复制进 `officialPack` 各图片槽位的验收夹具，并没有先生成真实 BigBanana 官方角色定妆包，因此它不能算作“pack 定妆图 -> pack 验收 -> 分镜”的最终产品验收：

- 输出：`docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env/01-shot-1-storyboard.png`
- Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env/manifest.json`
- Chat model：`gpt-5.4`
- Image model：`xima-doubao-seedream-5-0-260128`
- 结论：`failed_human_review`
- 主要失败原因：角色仍偏普通猫型、新增尾巴、四肢比例拉长、右下角出现“AI生成”水印。

## 产品定义验收

| 验收项 | 结论 | 证据 |
|------|------|------|
| 使用指定剧本和指定角色图生成真实分镜 | Pass | `scripts/accept-character-casting-storyboard.mjs` 调用真实 `generateNineGridPanels` 和 `generateNineGridImage`，输出 `shot-1` 四宫格分镜 |
| 不复用旧 project 进度 | Pass | runner 清空旧关键帧、旧九宫格、旧视频、旧质量评估、旧角色/场景/道具参考图 |
| 分镜中小兽不发生明显偏移 | Fail | 默认可用模型输出把小兽生成成普通猫型角色，新增尾巴、四肢变长、圆滚团子体型丢失 |
| 输出无文字/水印 | Fail | 生成图右下角出现“AI生成”水印 |
| 更强参考模型可用于对照 | Blocked by platform | `gemini-3-pro-image-preview` 和 `gpt-image-1.5` 均返回 `No available channel for model ... under group default` |

## 本次发现与修复

发现：实际剧本的 5 个场景都有 `referenceImage`。原先 `selectShotReferenceImages` 始终先加入场景图，再加入角色图；当参考图数量受限时，官方定妆图存在被场景图挤掉的风险。

修复：当镜头存在官方定妆锁定角色时，参考图队列改为先加入角色锚点，再加入场景图；没有官方锁定时保持旧顺序，避免影响老项目。

追加修复：强化 `character-lock` 和 `character-repair` 图像生成规则，明确要求保持身体形状、肢体数量、轮廓、脸部标记，并禁止新增尾巴、翅膀、角、四肢、服装、道具、标记和配件。

结果：强化后默认模型仍然生成了尾巴和普通猫型体态，真实分镜验收仍不通过。

追加发现：`scripts/accept-character-casting-storyboard.mjs` 的 official pack runner 仍是旧逻辑的字段化版本。它在 `cleanCharacter()` 中直接把 `/Users/zzh/Desktop/xiaoshou.png` 同时写入 `officialPack.sourceImage`、`heroImage`、`turnaroundImage`、`faceCloseupImage` 和 `silhouetteImage`，并标记 `approved`。这绕过了产品定义要求的“先生成官方定妆包、再验收 pack、最后进分镜”路径。因此当前任务状态已被纠偏：真实 pack 生成、pack 高保真验收门禁、基于 approved generated pack 的最终分镜验收仍未完成。

后续修正：runner 已改为先生成真实 official pack artifacts，默认停在 pack 人工验收，不再把 source image 复制成 approved pack。服务层也已拒绝 source-only approved pack。

新版 `.env` 真实 pack stage 输出：

- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env/official-pack/hero.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env/official-pack/turnaround.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env/official-pack/faceCloseup.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env/official-pack/silhouette.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env/official-pack/manifest.json`
- 结论：Fail。生成的 pack 偏成米色熊/猫玩偶，丢失小兽绿色毛、绿色大眼、脸部绿色标记、金耳环等关键身份；turnaround 新增尾巴；输出仍有“AI生成”水印。因为 pack 未通过，runner 没有进入 storyboard。

进一步强化 prompt 后的 v2 输出：

- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2/official-pack/hero.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2/official-pack/turnaround.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2/official-pack/faceCloseup.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2/official-pack/silhouette.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2/manifest.json`
- 结论：Fail。v2 已明显恢复小兽身份，但仍有“AI生成”水印，且 hero / faceCloseup 为 16:9 局部裁切图，silhouette 不是干净的结构/轮廓参考；因此仍不能进入分镜。

进一步产品纠偏：四张独立 slot 图不是最终 official pack 形态，容易互相不一致，也无法对应用户期望的“上传图 -> 九宫角色定妆包 -> 分镜”流程。当前代码已改为：

- `turnaroundSheetImage` 是 official pack approval 的必要 generated evidence。
- 产品 UI 上传角色标准图后调用共享 `generateCharacterOfficialPack()`，生成单张 3x3 九宫定妆包。
- runner 复用同一服务，输出 `official-pack/turnaroundSheet.png`，不再维护内部 slot prompt/loop。
- source-only pack 和 slot-only pack 都不能通过 `isCharacterOfficialPackApproved()`。

该新主路径尚未完成真实 `.env` pack 验收；下一次真实验收应输出新的 `turnaroundSheet.png`，pack 未通过时仍不得进入 storyboard。

新的 `turnaroundSheetImage` 主路径真实验收：

- 首次运行：`docs/plans/character-casting-offset-acceptance/artifacts-turnaround-sheet-pack-env/manifest.json`
- 结论：Failed by transport。图片生成请求 `fetch failed`，没有产出 pack 图，未进入 storyboard。
- 重试运行：`docs/plans/character-casting-offset-acceptance/artifacts-turnaround-sheet-pack-env-retry1/`
- 产物：`official-pack/turnaroundSheet.png`
- Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-turnaround-sheet-pack-env-retry1/manifest.json`
- 结论：Fail。生成物是 3x3 九宫图，但小兽被改成直立猫型玩偶，体型从上传图的低重心圆滚团子变成有明显躯干和更长四肢的角色；右下角仍可见“AI生成”水印。pack gate 阻止了 storyboard，`shots` 为空。

进一步修正：对已经包含多视角的 `xiaoshou.png`，pack 阶段不应让模型重画角色。当前已实现 source-derived pack：

- `character-pack-generation`：单视角源图才使用的专用 pack 生成路由，不再复用 storyboard/shot wrapper。
- `source-derived`：宽幅多视角源图直接裁切/重排为九宫 `turnaroundSheetImage`，不调用图片模型。
- 产品 UI 和 runner 均复用 `generateCharacterOfficialPack()`。

source-derived pack 验收：

- 输出：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-pack-env/official-pack/turnaroundSheet.png`
- Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-pack-env/manifest.json`
- 结论：Pass for pack stage。该 pack 由上传源图像素重排得到，没有模型重画，也没有水印。

source-derived pack 后继续真实 storyboard：

- 输出：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-storyboard-env/01-shot-1-storyboard.png`
- Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-storyboard-env/manifest.json`
- 结论：Fail。即使 pack 已 source-derived 保真，storyboard 模型仍把小兽改成直立猫型角色，出现更长四肢、尾巴和“AI生成”水印。

## 真实生成产物

默认模型初次输出：

- `docs/plans/character-casting-offset-acceptance/artifacts/01-shot-1-storyboard.png`
- 结论：Fail，角色偏移，新增尾巴/体型改变，并有水印。

强化提示词后输出：

- `docs/plans/character-casting-offset-acceptance/artifacts-strict-lock/01-shot-1-storyboard.png`
- 结论：Fail，仍新增尾巴，体型仍偏普通猫型，并有水印。

更强模型对照：

- `docs/plans/character-casting-offset-acceptance/artifacts-gemini-pro/manifest.json`
- `docs/plans/character-casting-offset-acceptance/artifacts-gpt-image-15/manifest.json`
- 结论：Blocked by platform，均无可用模型通道。

official pack harness + `.env` 真实 key 输出：

- `docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env/01-shot-1-storyboard.png`
- `docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env/manifest.json`
- 结论：Fail，runner 使用 `.env` 加载真实模型配置，`referencePackType = character-pack-lock`，但 pack 是 source image 复制夹具；生成图仍出现尾巴、普通猫型体态和“AI生成”水印。

## 命令行验证

通过：

```bash
node --test tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingAcceptanceFixture.test.ts
```

结果：14 个用例通过。

通过：

```bash
npm run build
```

结果：构建通过，仅有 Vite chunk 大小提示。

真实生成：

```bash
./node_modules/.bin/esbuild scripts/accept-character-casting-storyboard.mjs --bundle --platform=node --format=esm --outfile=/tmp/accept-character-casting-storyboard.bundle.mjs
node /tmp/accept-character-casting-storyboard.bundle.mjs --limit 1 --panel-count 4
node /tmp/accept-character-casting-storyboard.bundle.mjs --limit 1 --panel-count 4 --output-dir docs/plans/character-casting-offset-acceptance/artifacts-strict-lock
```

结果：真实分镜生成成功，但角色一致性验收失败。

旁路检查：

```bash
node --test $(rg --files tests | sort)
```

结果：53 个通过，1 个失败。失败项为 `tests/brandPlatformConfig.test.ts`，原因是测试期望默认 URL 匹配 `https://rebuild.xima.ai`，实际配置为 `https://xima.ai/`。该失败与本次角色定妆/角色偏移验收无关，未在本次范围内修改。
