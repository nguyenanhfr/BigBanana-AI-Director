# 角色偏移验收发现记录

## 已确认事实

- 整个任务的需求起点是 `docs/superpowers/specs/2026-04-24-character-casting-official-lock-design.md`。
- 该设计的核心用户问题不是缺少某个字段，而是“用户上传正式角色图后，分镜/关键帧/视频仍然没有把它当成官方定妆标准，导致脸部、身份、体型、材质和风格漂移”。
- 因此真实验收必须回到用户结果：指定剧本 + 指定角色图生成分镜，观察角色是否保持官方定妆。
- 当前分支：`codex/character-casting-official-pack`。
- 当前存在未提交修改，集中在角色定妆官方锁定功能：
  - `types.ts`
  - `services/characterCastingService.ts`
  - `services/characterConsistencyService.ts`
  - `services/ai/visualService.ts`
  - `services/ai/shotService.ts`
  - `components/StageAssets/*`
  - `components/StageDirector/*`
  - `tests/characterCastingOfficialLock.test.ts`
  - `tests/stageDirectorCharacterConsistency.test.ts`
- 用户指定剧本：`/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json`，大小约 9.9 MB。
- 用户指定角色图：`/Users/zzh/Desktop/xiaoshou.png`，PNG，`6431 x 1180`，RGBA。
- 剧本导出是 IndexedDB 备份结构，顶层包含 `stores.projects`、`stores.assetLibrary`、`stores.seriesProjects`、`stores.series`、`stores.episodes`。
- 可用验收剧本数据位于 `stores.episodes[0]`：
  - `stage = director`
  - `scriptData.characters.length = 1`
  - `scriptData.scenes.length = 5`
  - `scriptData.props.length = 5`
  - `shots.length = 5`
- 旧进度字段包括 `stage`、`shots[*].keyframes`、`qualityAssessment`、`renderLogs`、`characterRefs`、`sceneRefs`、`propRefs`、`scriptGenerationCheckpoint`。本次验收不能直接复用这些生成状态。
- 用户纠偏后，真实验收目标是“生成分镜图片后确认角色不偏移”，不是仅验收代码链路。
- clean project 策略已更新：只保留剧本文字结构和基础镜头描述；清理旧 `referenceImage`、旧 `turnaround`、旧场景/道具参考图和全部旧生成产物。
- 指定角色为 `char_01 / 小兽`，本次真实生成验收只允许 `/Users/zzh/Desktop/xiaoshou.png` 作为新的角色视觉锚点。
- 产品定义要求本轮覆盖 `Story 1`、`Story 2`、`Story 5`、`Story 6`，不要求完整角色资产系统重做。
- 当前命令行测试结果：`node --test tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts` 通过，13 个用例全部通过。
- 当前构建结果：`npm run build` 通过；仅输出 Vite chunk 大小提示。
- 新增验收夹具 `tests/characterCastingAcceptanceFixture.test.ts`：
  - 默认读取用户指定 JSON 和 PNG。
  - 从 `episode.scriptData` 与 `episode.shots` 构造 clean 验收数据。
  - 清空旧 `keyframes`、`nineGrid`、`video*`、`qualityAssessment` 等生成进度。
  - 用 `xiaoshou.png` 写入 `casting.canonicalImage` 和 `referenceImage`。
  - 验证只剩 1 个参考图槽位时，官方定妆图仍优先保留。
- 发现并修复一个优先级问题：此前 `selectShotReferenceImages` 始终先加入 `sceneImages`，带场景参考图的实际剧本可能在参考图数量受限时挤掉官方定妆图。现已改为：存在官方定妆锁定时，先加入角色锚点；无官方定妆锁定时保持旧顺序。
- 修复后命令行测试结果：`node --test tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingAcceptanceFixture.test.ts` 通过，14 个用例全部通过。
- 修复后构建结果：`npm run build` 通过；仅输出 Vite chunk 大小提示。
- 产品验收报告已写入 `docs/2026-04-25-character-casting-offset-acceptance.md`。
- 任务跟踪三件套按项目现有 `docs/plans/<task>/` 结构归档在 `docs/plans/character-casting-offset-acceptance/`。

## 待验证问题

- 全量测试存在一个无关失败：`tests/brandPlatformConfig.test.ts` 期望默认 URL 为 `https://rebuild.xima.ai`，当前配置为 `https://xima.ai/`。这不属于本次角色偏移验收范围。

## 错误与处理

| 问题 | 处理 |
|------|------|
| 实际剧本每个场景都有 `referenceImage`，旧排序会让场景图先于官方定妆图进入参考图列表。 | 修改 `selectShotReferenceImages`：有官方锁定时先放角色锚点，再放场景图；新增真实夹具测试覆盖 `maxCount = 1`。 |
| `node --test tests` 在当前 Node 版本下将 `tests` 当作模块路径，无法作为目录测试入口。 | 改用 `node --test $(rg --files tests | sort)` 显式展开测试文件。 |
| 全量测试中 `tests/brandPlatformConfig.test.ts` 失败。 | 记录为旁路失败；本次不修改品牌默认 URL 逻辑。 |
| 默认图片模型真实生成分镜时角色偏移。 | 记录为产品验收失败；强化 `character-lock` / `character-repair` prompt 后重测，仍失败。 |
| `gemini-3-pro-image-preview` 与 `gpt-image-1.5` 无可用 channel。 | 记录为 `Blocked by platform`，不能作为通过证据。 |
| 四张独立 slot 图仍然不是产品层面 official pack。 | 改为以 generated `turnaroundSheetImage` 九宫定妆包作为 approved pack 必要证据；产品 UI 与 runner 复用 `generateCharacterOfficialPack()`。 |
| 新九宫 pack stage 首次运行 `fetch failed`。 | 记录为传输/模型通道失败；未产出 pack 图，未进入 storyboard。 |
| 新九宫 pack stage 重试产出 3x3 图，但仍不通过。 | 记录为 `failed_pack_review`；主要问题是体型从源图低重心团子变成直立猫型玩偶，且右下角有“AI生成”水印。 |
| pack generation 复用 `character-pack-lock` 会引入 shot/cinematic wrapper。 | 拆出 `character-pack-generation`，单视角生成 pack 时不再出现 `cinematic still` / shot wrapper 语义。 |
| `xiaoshou.png` 本身是多视角源图，模型重画反而制造漂移。 | 对宽幅多视角源图使用 source-derived pack，直接裁切/重排源图像素。 |
| source-derived pack 后 storyboard 仍失败。 | pack 阶段已可保真；当前主要瓶颈转移到 storyboard/shot generation 对官方 pack 的执行力不足。 |
