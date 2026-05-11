# 角色偏移验收任务计划

## 目标

使用用户指定的新剧本文件 `/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json` 和新角色图 `/Users/zzh/Desktop/xiaoshou.png` 推进真实分镜生成验收：模拟真实用户只导入剧本文字并上传该角色标准图，然后生成分镜图片，验收分镜中的“小兽”角色是否保持官方定妆、不发生明显角色偏移。

2026-04-25 纠偏后的主路径：真实用户上传角色图后，必须先生成并验收官方九宫定妆包 `turnaroundSheetImage`；只有该 pack 高保真通过，才允许进入分镜验收。runner 只是加速验收的命令行入口，必须复用产品 pack generation service，不能维护独立 prompt 或旧 slot harness。

## 验收口径

任务起点：`docs/superpowers/specs/2026-04-24-character-casting-official-lock-design.md`。

这份设计定义的问题是：用户上传正式角色图后，系统应该把它当成“官方定妆标准”，并在后续 `StageDirector`、关键帧、视频阶段尽量保留角色身份、服装、材质和渲染风格，而不是退化成普通参考图。因此本次真实验收的最终判断标准不是“字段和入口是否存在”，而是“用指定剧本和指定角色图真实生成分镜后，角色是否仍然明显偏移”。

执行参考：`docs/superpowers/plans/2026-04-24-character-casting-official-lock-implementation.md`。

必须满足：
1. 不复用导出 JSON 内旧 project 进度、旧关键帧、旧九宫格、旧视频、旧角色参考图、旧 turnaround、旧场景/道具参考图。
2. 只保留剧本文字结构、角色/场景/道具/镜头描述。
3. 使用 `/Users/zzh/Desktop/xiaoshou.png` 作为“小兽”的新官方定妆标准图。
4. 先调用产品官方 pack generation service 生成 `turnaroundSheetImage` 九宫定妆包。
5. pack 高保真验收通过后，调用现有生成链路真实生成分镜图片，而不是只做源码/单测验收。
6. 验收分镜图片中“小兽”的主体特征是否稳定：浅绿色毛绒、猫耳轮廓、圆润体型、大绿色眼睛、粉色脸颊/脚掌、头花与金色耳环等关键定妆特征不得明显丢失或变成其他角色。

## 阶段

### 阶段 1：纠偏目标与恢复上下文

状态：complete

任务：
- [x] 检查 git 当前修改。
- [x] 读取官方定妆设计与实现计划。
- [x] 读取关键 diff，确认每个验收点是否已有实现。
- [x] 解析用户指定剧本结构，提取可用于新验收的 clean project 输入。
- [x] 检查用户指定角色图尺寸与格式。
- [x] 根据用户反馈，将验收目标从“代码功能验收”纠偏为“真实分镜生成不偏移验收”。

### 阶段 2：建立真实生成 runner

状态：complete

任务：
- [x] 明确如何从剧本 JSON 构造不复用旧进度的新验收数据。
- [x] 清理旧视觉资产，仅注入 `xiaoshou.png` 作为官方定妆。
- [x] 编写命令行 runner，直接调用现有分镜生成链路。
- [x] runner 输出真实生成图片、分镜 JSON、验收记录和失败分类。

### 阶段 3：真实生成分镜

状态：complete

任务：
- [x] 使用 clean project 生成至少 1 个代表镜头的真实分镜图。
- [ ] 如果资源允许，生成全 5 个镜头的真实分镜图。
- [x] 保存产物到 `docs/plans/character-casting-offset-acceptance/artifacts/`。

### 阶段 4：角色不偏移验收

状态：complete

任务：
- [x] 对生成分镜进行视觉检查，记录每个镜头角色是否偏移。
- [x] 如出现偏移，记录偏移类型并判断是否需要触发 `character-repair` 重修。
- [x] 如生成被 API / 配置阻塞，记录为 `Configuration issue` 或 `Blocked by platform`。

### 阶段 5：验收结论

状态：complete

任务：
- [x] 汇总真实分镜图片验收结论。
- [x] 明确是否达到“角色不偏移”的产品定义。
- [x] 更新最终报告。

### 阶段 6：九宫定妆包主路径重构

状态：complete

任务：
- [x] 将 official pack approval 的必要证据改为 generated `turnaroundSheetImage`。
- [x] 新增共享 `generateCharacterOfficialPack()`，产品 UI 与 runner 复用同一 pack generation service。
- [x] 移除产品上传流程中的三张候选图最终定妆入口。
- [x] 移除 runner 内四张独立 slot 图生成逻辑。
- [x] 使用 `.env` 真实 key 重跑新的九宫 pack stage。
- [x] 若 pack 高保真不通过，继续停在 pack gate，不进入 storyboard。
- [x] 对多视角源图实现 source-derived pack，避免 pack 阶段模型重画角色。
- [x] 对单视角源图拆出专用 `character-pack-generation` route，避免复用 storyboard wrapper。

### 阶段 7：source-derived pack 后的真实 storyboard 验收

状态：complete

任务：
- [x] 使用 `.env` 真实 key 生成 source-derived official pack。
- [x] 人工确认 pack 阶段由源图重排，未重画角色，未引入水印。
- [x] 使用 `--pack-verdict pass` 进入真实 storyboard。
- [x] 人工检查 storyboard，记录角色仍偏移为直立猫型、出现尾巴/长四肢/水印。

### 阶段 8：后续分镜锁定策略

状态：pending

任务：
- [ ] 在 storyboard/shot generation 层继续收紧角色锁定策略；pack 阶段已不是当前主要瓶颈。

### 阶段 9：官方锁定复用造型九宫格纠偏

状态：pending

任务：
- [x] 明确本轮不继续按 bug patch 思路修改代码，先回到项目 workflow 补齐目标、偏差、方案和验收标准 -> verify: `turnaround-derived-correction.md` 记录 workflow check。
- [x] 记录产品 UI 默认路径：`character.turnaround.imageUrl` 先验收，再包装为 `officialPack.turnaroundSheetImage` -> verify: 文档明确禁止上传图直接生成并锁定 official pack。
- [x] 补造型九宫格验收标准，区分 `turnaround.status = completed` 与官方验收通过 -> verify: 文档列出 pass / fail / blocked 条件。
- [ ] 为造型九宫格增加可追踪验收状态，避免“已完成生成”被误当成“官方可锁定” -> verify: targeted `node:test` 覆盖未 approved turnaround 不能生成 approved official pack。
- [ ] 调整 UI 流程：官方锁定入口只包装已验收造型九宫格，不再默认调用 `character-pack-generation` -> verify: source scan 和 targeted tests。
- [ ] 用真实输出重新验收小兽造型九宫格 -> verify: `progress.md` 记录图像路径和人工结论。

### 阶段 10：keyframe / cinematic acceptance

状态：complete

任务：
- [x] 修正产品侧关键帧 prompt 锁定：当镜头有 approved official pack 时，将官方角色身份 brief 前置到 keyframe prompt -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`。
- [x] 避免产品侧硬编码“小兽”专属约束，改为从 `CharacterIdentityBrief` 动态生成官方关键帧锁定 prompt -> verify: targeted test 覆盖 helper 和 runner / StageDirector 接线。
- [x] 纠正 v2 验收结论：keyframe 仍是 model-redraw，相对原始参考图变化过大，不能判定通过 -> verify: `progress.md` 记录 fail 口径。
- [x] 修复 official-lock keyframe 路径：不再调用图片模型重画角色，改为从 approved official pack 本地合成关键帧 -> verify: targeted tests 覆盖 runner 和 StageDirector。
- [x] 使用 `.env` 真实 key 跑 `--keyframe-acceptance` 生成 asset-locked start keyframe -> verify: `artifacts-keyframe-acceptance-env-v3/manifest.json` 记录 `keyframeImageGenerationMode = asset-locked-composite`。

## 当前约束

- 不使用浏览器作为主验收方式。
- 不复用剧本 JSON 内旧 project 进度。
- 不回滚用户或已有未提交改动。
- 变更保持小而可审阅。
