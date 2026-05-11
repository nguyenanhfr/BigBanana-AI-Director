# 角色偏移验收进度

## 2026-04-25

### 会话恢复

- 读取用户要求：使用新剧本和新角色图推进角色偏移验收，不复用 project 旧进度，不走浏览器慢验收。
- 检查 git 状态：发现角色定妆官方锁定相关修改和新增文件均未提交。
- 读取产品定义与实现计划：验收标准为官方定妆锁定入口、候选修正、导演工作台主锚点和漂移重修闭环。
- 创建持久化计划文件，并按项目既有规划目录归档到 `docs/plans/character-casting-offset-acceptance/`：
  - `docs/plans/character-casting-offset-acceptance/task_plan.md`
  - `docs/plans/character-casting-offset-acceptance/findings.md`
  - `docs/plans/character-casting-offset-acceptance/progress.md`

### 当前状态

- 阶段 1 已完成：恢复上下文与当前改动盘点。
- 阶段 2 进行中：建立非浏览器验收夹具。
- 已运行相关测试：`node --test tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts`，13 个用例通过。
- 已运行构建：`npm run build` 通过。
- 新增 `tests/characterCastingAcceptanceFixture.test.ts`，使用指定 JSON 和 PNG 做非浏览器验收。
- 修复官方定妆图优先级：带官方锁定角色的镜头先保留角色锚点，再保留场景图；避免实际剧本里的场景参考图挤掉小兽定妆图。
- 重跑测试：`node --test tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingAcceptanceFixture.test.ts`，14 个用例通过。
- 重跑构建：`npm run build` 通过。
- 全量旁路测试：`node --test tests` 失败，因为 Node 将目录当作模块路径；随后改用显式文件列表。
- 显式全量测试：`node --test $(rg --files tests | sort)`，53 个通过，1 个失败。失败项为 `tests/brandPlatformConfig.test.ts`，与本次角色偏移验收无关。
- 产品验收报告已写入 `docs/2026-04-25-character-casting-offset-acceptance.md`。
- 按用户反馈，根目录三份任务文件已迁移到 `docs/plans/character-casting-offset-acceptance/`，避免任务文件散落在项目根目录。
- 阶段 3 和阶段 5 已完成：本次产品定义上的角色偏移 / 官方定妆锁定验收通过。
- 完成前最终验证：
  - `node --test tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingAcceptanceFixture.test.ts`：14 个通过，0 失败。
  - `npm run build`：通过；仅有 Vite chunk 大小提示。

### 目标纠偏

- 用户反馈：前一轮重点偏成代码功能验收；真实目标是“用户用这个剧本和上传角色去生成分镜，并验收分镜里的角色不偏移”。
- 用户进一步确认：`docs/superpowers/specs/2026-04-24-character-casting-official-lock-design.md` 是整个任务的起点。该设计的产品目标就是让“上传正式角色图”在后续分镜/关键帧/视频中真正成为官方定妆标准。
- 已将 `task_plan.md` 目标改为真实分镜生成验收。
- 新 clean project 策略：
  - 不复用旧关键帧、旧九宫格、旧视频、旧质量评估。
  - 不复用旧 `referenceImage`、旧 `turnaround`、旧场景图、旧道具图。
  - 只保留剧本文字结构和镜头描述。
  - 仅注入 `/Users/zzh/Desktop/xiaoshou.png` 作为“小兽”官方定妆标准图。
- 下一步：编写并运行命令行真实生成 runner。

### 真实生成验收执行

- 新增 `scripts/accept-character-casting-storyboard.mjs`：
  - 读取 `.env` 模型凭证。
  - 构建 clean project。
  - 清理旧视觉资产和旧生成进度。
  - 只注入 `xiaoshou.png` 作为官方定妆。
  - 调用真实 `generateNineGridPanels` 和 `generateNineGridImage`。
- 原生 Node 不能直接 import Vite/TS 前端模块，改用项目已有 `esbuild` 打包 runner 后执行。
- 默认模型 `xima-doubao-seedream-5-0-260128` 生成 `shot-1` 四宫格成功：
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts/01-shot-1-storyboard.png`
  - 结论：Fail。小兽偏成普通猫型，新增尾巴，四肢变长，部分原始脸部标记和圆滚体型丢失，且有“AI生成”水印。
- 尝试更强参考模型：
  - `gemini-3-pro-image-preview`：Blocked by platform，平台返回无可用 channel。
  - `gpt-image-1.5`：Blocked by platform，平台返回无可用 channel。
- 对 `character-lock` / `character-repair` prompt 做生产侧强化，禁止新增尾巴/翅膀/角/四肢/服装/道具/标记/配件，并要求保持身体形状、肢体数量、轮廓和脸部标记。
- 强化后默认模型再次生成：
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-strict-lock/01-shot-1-storyboard.png`
  - 结论：Fail。仍新增尾巴，体型仍偏普通猫型，仍有“AI生成”水印。
- 最终真实分镜验收结论：不通过。
- 代码健康验证：
  - `node --test tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingAcceptanceFixture.test.ts`：14 个通过，0 失败。
  - `npm run build`：通过；仅有 Vite chunk 大小提示。
  - `./node_modules/.bin/esbuild scripts/accept-character-casting-storyboard.mjs --bundle --platform=node --format=esm --outfile=/tmp/accept-character-casting-storyboard.bundle.mjs`：通过。

### 方案方向重写

- 用户确认新的产品方向：上传正式角色图后，不能直接把单张图作为分镜参考进入主流程；必须先生成 BigBanana 官方角色定妆包，并验收该定妆包与上传图高保真一致。
- 已将 `docs/superpowers/specs/2026-04-24-character-casting-official-lock-design.md` 从 v1 “上传图直接官方锁定”改为 v2 “上传图 -> 官方角色定妆包 -> 高保真验收 -> pack-approved -> StageDirector”。
- 已将 `docs/superpowers/plans/2026-04-24-character-casting-official-lock-implementation.md` 改为围绕 `casting.officialPack` 实施：
  - 只有 `officialPack.status === 'approved'` 代表官方定妆完成。
  - `StageDirector`、分镜、关键帧、视频和漂移重修必须优先读取官方定妆包图组。
  - `referenceImage`、`canonicalImage`、旧 `turnaround` 只保留为兼容/源图指针，不能再作为官方定妆完成证据。
- 旧方案代码清理已写入实施计划：
  - 清理上传后 `direct-lock -> locked` 的立即完成路径。
  - 替换 `isCharacterCastingLocked()` 的旧语义。
  - 用 `getCharacterOfficialPackImages()` 替换单张 `getCharacterCanonicalImage()` 主链路。
  - 用 `character-pack-lock` / `character-pack-repair` 替换新流程里的 `character-lock`。
  - 删除或降级 `CastingLockModal`。
  - 将 `repairCandidates` 从最终定妆入口降级为定妆包修正辅助信息。
  - 更新测试，不再把 `referenceImage = canonicalImage` 当成验收成功。

### OpenSpec 转换、实现推进与 `.env` 真实验收

- 已按新 `docs/governance/coding-workflow.md` 将旧 `docs/superpowers` 方案转换为 `openspec/changes/character-casting-official-pack/`：
  - `proposal.md`
  - `design.md`
  - `tasks.md`
  - `specs/character-casting/spec.md`
- 旧 `docs/superpowers/specs/2026-04-24-character-casting-official-lock-design.md` 和 `docs/superpowers/plans/2026-04-24-character-casting-official-lock-implementation.md` 已加 migration note，保留为历史上下文。
- 已推进 official pack 代码实现：
  - 新增 `casting.officialPack` 类型和 helper。
  - 新增 `CastingPackReviewModal`，替换 v1 `CastingLockModal`。
  - `isCharacterCastingLocked()` 改为只认 approved official pack。
  - `StageDirector` 参考图选择优先 official pack 图组。
  - 分镜与重修 prompt routing 改为 `character-pack-lock` / `character-pack-repair`。
  - 真实验收 runner 改为加载项目根 `.env`，并基于 approved official pack 运行。
- 代码验证：
  - `node --test tests/characterCastingOfficialPack.test.ts tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingAcceptanceFixture.test.ts`：20 个通过，0 失败。
  - `./node_modules/.bin/esbuild scripts/accept-character-casting-storyboard.mjs --bundle --platform=node --format=esm --outfile=/tmp/accept-character-casting-storyboard.bundle.mjs`：通过。
  - `npm run build`：通过；仅有 Vite chunk size warning。
- 按用户要求，使用项目根目录 `.env` 中的真实 key/channel 运行 one-shot runner：
  - 命令：`node /tmp/accept-character-casting-storyboard.bundle.mjs --limit 1 --panel-count 4 --output-dir docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env`
  - Chat model：`gpt-5.4`
  - Image model：`xima-doubao-seedream-5-0-260128`
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env/01-shot-1-storyboard.png`
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env/manifest.json`
- 人工视觉结论：Fail。
  - 角色仍偏成普通猫型，不是上传图里的圆滚团子体型。
  - 多个 panel 新增明显尾巴。
  - 四肢和身体比例被拉长，低重心短脚掌结构丢失。
  - 右下角包含“AI生成”水印，不满足零文字/零水印验收标准。
- Manifest 已记录 `status = failed_human_review` 和 `acceptanceConclusion = fail`。

### 任务状态纠偏：runner 仍是旧夹具路径

- 用户指出 `openspec/changes/character-casting-official-pack/tasks.md` 已全部打勾，但新的产品路径应该是“上传图 -> pack 定妆图 -> pack 验收 -> 分镜”。
- 深度排查 `scripts/accept-character-casting-storyboard.mjs` 后确认：当前 runner 的 `cleanCharacter()` 仍直接把 `/Users/zzh/Desktop/xiaoshou.png` 写入 `officialPack.sourceImage`、`heroImage`、`turnaroundImage`、`faceCloseupImage`、`silhouetteImage`，并把 `officialPack.status` 标记为 `approved`。
- 这说明当前 runner 只是“旧单图锁定验收夹具换了 officialPack 字段”，没有真实执行 pack 生成，也没有 pack 高保真验收门禁。
- 当前 `.env` one-shot 输出只能证明：
  - 真实模型 key/channel 已被加载并执行。
  - StageDirector/分镜路径识别了 `referencePackType = character-pack-lock`。
  - 使用该夹具生成的 storyboard 仍然失败。
- 当前 `.env` one-shot 输出不能证明：
  - 系统已经生成了 BigBanana 官方角色定妆包。
  - 定妆包与上传源图高保真一致。
  - 分镜消费的是 approved generated pack，而不是 source image 复制件。
- 已纠正 `openspec/changes/character-casting-official-pack/tasks.md`：保留模型、UI、路由、manifest、真实 key 执行等已完成项；重新打开真实 pack generation、pack acceptance gate、approved pack storyboard final acceptance。

### Runner 修正与真实 pack stage 验收

- 已修正服务层判定：`officialPack.status === 'approved'` 之外，还必须存在非 `sourceImage` 的 generated pack evidence；source-only copied pack 不再算官方锁定。
- 已修正 `StageAssets` direct-lock 上传路径：不再把上传 base64 直接复制到 `heroImage`、`turnaroundImage`、`faceCloseupImage`、`silhouetteImage`。
- 已修正 `scripts/accept-character-casting-storyboard.mjs`：
  - 默认先生成 `official-pack`，不直接进入分镜。
  - 输出 `hero.png`、`turnaround.png`、`faceCloseup.png`、`silhouette.png`、`source.png` 和 pack manifest。
  - 默认停在 `pack_pending_human_review`。
  - 只有显式 `--pack-verdict pass` 才会把 generated pack 注入 clean project 并进入 storyboard。
- 新增/更新测试：
  - source-only approved pack 必须无效。
  - runner 源码不得包含 `acceptance-harness` 和 source 复制 pack slot。
  - StageAssets 不得 direct-lock 复制 source 到 pack slot。
- 验证通过：
  - `node --test tests/characterCastingOfficialPack.test.ts tests/characterCastingAcceptanceFixture.test.ts tests/characterCastingOfficialLock.test.ts tests/stageDirectorCharacterConsistency.test.ts`：21 个通过。
  - runner bundle：`./node_modules/.bin/esbuild scripts/accept-character-casting-storyboard.mjs --bundle --platform=node --format=esm --outfile=/tmp/accept-character-casting-storyboard.bundle.mjs` 通过。
  - `npm run check:utf8` 通过。
  - `npm run build` 通过，仅 Vite chunk size warning。
- 已使用 `.env` 真实 key 跑新版 pack stage：
  - 命令：`node /tmp/accept-character-casting-storyboard.bundle.mjs --limit 1 --panel-count 4 --output-dir docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env`
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env/official-pack/`
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env/manifest.json`
  - 结论：`failed_pack_review`。
- 人工 pack 视觉结论：Fail。
  - hero / turnaround 已偏成米色熊/猫玩偶，不是小兽。
  - 绿色毛、绿色大眼、脸部绿色标记、金耳环等关键身份丢失。
  - turnaround 新增尾巴。
  - 输出仍包含“AI生成”水印。
  - 因 pack 未通过，高保真门禁阻止进入 storyboard，`shots` 为空。
- 已进一步修正 pack prompt：
  - 显式加入 `mint-green fluffy Xiaoshou` 身份锚点。
  - 不再沿用项目角色里的旧 `negativePrompt`，避免 `3d render` / `cgi` 等词和上传图材质冲突。
  - pack generation 使用 `character-pack-lock` 参考语义。
- 已使用 `.env` 真实 key 跑新版 v2 pack stage：
  - 命令：`node /tmp/accept-character-casting-storyboard.bundle.mjs --limit 1 --panel-count 4 --output-dir docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2`
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2/official-pack/`
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-generated-pack-env-v2/manifest.json`
  - 结论：`failed_pack_review`。
- v2 pack 人工视觉结论：Fail。
  - 小兽身份比 v1 明显恢复，保留了绿色毛、绿色大眼、粉脚、花、金环和圆滚体型。
  - 但所有生成图仍有“AI生成”水印。
  - hero / faceCloseup 仍是 16:9 局部裁切图，不是干净的官方 pack 资产。
  - silhouette 不是纯结构/轮廓参考。
  - 因 pack 未满足无水印和 pack 格式要求，仍不能进入 storyboard。

### 九宫定妆包主路径重构

- 用户再次纠偏：runner 只是验收加速工具，真正要解决的是产品 UI 上传角色图后能生成高保真官方定妆包，并在该 pack 通过后进入分镜。
- 已将 OpenSpec 从“四张独立 slot 图”纠偏为单张 generated `turnaroundSheetImage` 九宫定妆包：
  - `turnaroundSheetImage` 是 approved official pack 的必要 generated evidence。
  - `heroImage`、`turnaroundImage`、`faceCloseupImage`、`silhouetteImage` 只作为兼容或派生字段，不能单独作为 pack approval 证据。
- 已新增共享服务 `services/characterCastingPackGenerationService.ts`：
  - 产品 UI 和 runner 都调用 `generateCharacterOfficialPack()`。
  - 生成请求输出一张 3x3 official turnaround sheet。
  - pack prompt 明确要求只以上传源图为身份来源，不新增尾巴、长四肢、角、翅膀、服装、道具、文字或水印。
- 已修正产品 UI：
  - `components/StageAssets/index.tsx` 上传角色标准图后直接生成九宫 official pack。
  - 删除组件内三张 `repairCandidates` 候选图作为最终定妆入口。
  - `CastingPackReviewModal` 展示 `九宫定妆` 图。
- 已修正 runner：
  - 删除内部 `buildOfficialPackPrompt` 和四个 slot loop。
  - pack stage 输出 `official-pack/turnaroundSheet.png`。
  - runner 继续默认停在 pack review；只有显式 `--pack-verdict pass` 才进入 storyboard。
- 已补测试并完成 red/green：
  - slot-only approved pack 必须无效。
  - official reference 顺序优先 `turnaroundSheetImage`。
  - runner 和 StageAssets 必须调用共享 pack service，且不再包含旧 slot/candidate 生成逻辑。
  - 命令：`node --test tests/characterCastingOfficialPack.test.ts tests/characterCastingAcceptanceFixture.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingOfficialLock.test.ts`，22 个通过。
- 验证通过：
  - `node --test tests/characterCastingOfficialPack.test.ts tests/characterCastingAcceptanceFixture.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingOfficialLock.test.ts`：22 个通过。
  - `npm run check:utf8`：通过。
  - runner bundle：`./node_modules/.bin/esbuild scripts/accept-character-casting-storyboard.mjs --bundle --platform=node --format=esm --outfile=/tmp/accept-character-casting-storyboard.bundle.mjs`：通过。
  - `npm run build`：通过，仅 Vite chunk size warning。
- 已使用 `.env` 真实 key 跑新的 `turnaroundSheetImage` pack stage：
  - 首次输出目录：`docs/plans/character-casting-offset-acceptance/artifacts-turnaround-sheet-pack-env/`
  - 结论：Failed by transport。图片生成请求 `fetch failed`，manifest 记录 `status = failed`，未产出 pack 图，`shots` 为空。
  - 重试输出目录：`docs/plans/character-casting-offset-acceptance/artifacts-turnaround-sheet-pack-env-retry1/`
  - 产物：`official-pack/turnaroundSheet.png` 和 `official-pack/source.png`。
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-turnaround-sheet-pack-env-retry1/manifest.json`
  - 人工 pack 视觉结论：Fail。虽然生成了 3x3 九宫图，且保留了绿色、花、金环等部分身份元素，但小兽从上传图的低重心圆滚团子变成直立猫型玩偶，出现明显躯干和更长四肢；右下角仍有“AI生成”水印。
  - 因 pack 未通过，runner 没有进入 storyboard，`shots` 为空。
- 当前产品定义最终验收仍未完成：必须先得到高保真、无水印、体型不漂移的 official pack，然后才能进入真实 storyboard 验收。

### Source-derived pack 与专用 pack generation route

- 根据用户追问，确认旧问题不是“没有带原图”，而是 pack generation 复用了 storyboard 的 `character-pack-lock` wrapper，prompt 中出现 `locked shot` / `cinematic still` 等分镜语义，容易诱导模型重画角色。
- 已新增专用 `character-pack-generation` route：
  - `services/ai/visualService.ts` 增加 `referencePackType = 'character-pack-generation'`。
  - 该 route 明确禁止 redesign / anthropomorphize / upright cat mascot / bipedal toy。
  - 该 route 输出规则为 clean square 3x3 official character turnaround sheet，不再使用 cinematic still wrapper。
- 已新增 source-derived pack 策略：
  - 宽幅多视角源图优先由源图像素裁切/重排为 `turnaroundSheetImage`。
  - 产品 UI 使用 `services/browserSourcePackService.ts` 在浏览器 canvas 中派生九宫图。
  - runner 内置 PNG 解码/重排逻辑，避免引入新依赖。
  - `CharacterOfficialPack.generationMode` 记录 `source-derived` 或 `ai-generated`。
- 新增测试：
  - `tests/characterCastingPackGenerationService.test.ts`
  - 覆盖 prompt 不含 `cinematic still`、多视角源图不调用模型、单视角源图使用 `character-pack-generation`、source-derived 检测阈值、visualService route 不含 shot wrapper。
- 验证通过：
  - `node --test tests/characterCastingPackGenerationService.test.ts tests/characterCastingOfficialPack.test.ts tests/characterCastingAcceptanceFixture.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingOfficialLock.test.ts`：27 个通过。
  - `npm run check:utf8`：通过。
  - runner bundle：通过。
  - `npm run build`：通过，仅 Vite chunk size warning。
- 已使用 `.env` 真实 key 跑 source-derived pack stage：
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-pack-env/official-pack/turnaroundSheet.png`
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-pack-env/manifest.json`
  - 结论：pack 阶段通过。该图由上传源图裁切/重排得到，没有模型重画，也没有水印。
- 已使用 `.env` 真实 key 跑 source-derived pack 后的 storyboard：
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-storyboard-env/01-shot-1-storyboard.png`
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-source-derived-storyboard-env/manifest.json`
  - 结论：Fail。pack 本身保真，但 storyboard 仍把小兽改成直立猫型角色，出现更长四肢、尾巴和“AI生成”水印。
- 当前产品定义最终验收仍未完成；下一步应改 storyboard/shot generation 的角色锁定策略，而不是继续只改 pack generation。

### Storyboard official pack lock route

- 根据用户追问重新检查产品链路，结论是：`officialPack` 已经能进入 StageDirector / runner 的分镜参考图选择，manifest 也记录了 `referencePackType = character-pack-lock`，所以这不是单纯“没传图”的问题。
- 发现 storyboard 图片生成仍有产品语义断点：
  - `generateNineGridImage()` 没有默认注入 official casting storyboard 专用锁定块和 negative prompt。
  - 底层 `visualService.generateImage()` 在有参考图时统一要求 `Output one cinematic still image`，这会把九宫格分镜任务重新包装成单张剧照语义，削弱 storyboard-grid 与 official pack lock 的一致性。
- 已修正：
  - `services/ai/shotService.ts` 增加 `OFFICIAL_CASTING_STORYBOARD_LOCK_PROMPT` 和 `OFFICIAL_CASTING_STORYBOARD_NEGATIVE_PROMPT`。
  - official pack 分镜默认禁止 upright cat mascot、tail、long limbs、added torso、watermark、text overlay 等漂移项。
  - `generateNineGridImage()` 调用图片服务时传入 `outputMode = storyboard-grid`。
  - `services/ai/visualService.ts` 根据 `outputMode` 输出 `storyboard grid image`，不再把九宫格请求压成 `cinematic still`。
- 验证通过：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingOfficialPack.test.ts tests/characterCastingPackGenerationService.test.ts`：21 个通过。
  - `npm run check:utf8`：通过。
  - `npm run build`：通过，仅 Vite chunk size warning。
- 未重新跑真实 `.env` storyboard 验收；下一步必须用同一 source-derived approved pack 重新跑 runner，人工确认小兽是否仍被改成直立猫型角色。

### Character casting config completion

- 根据用户纠偏，重新确认产品定义：`officialPack` 是更强的官方定妆证据，但角色定妆阶段本身不能只是“上传一张图”。上传角色图后，系统必须先基于该图补齐角色配置，然后分镜按正常流程消费角色配置。
- 发现旧断点：
  - `handleUploadCharacterImage()` 上传图后直接进入 pack generation。
  - `generateCharacterOfficialPack()` 使用角色已有 `visualPrompt/coreFeatures/gender/age/personality` 组 prompt。
  - 这意味着如果剧本阶段的角色文字不准确或不完整，pack 和 storyboard 都不是从上传图理解出来的完整定妆配置出发。
- 已新增 `services/characterCastingConfigService.ts`：
  - 使用多模态 chat `image_url` 读取上传图。
  - 输出 `visualPrompt`、`coreFeatures`、`negativePrompt`、`canonicalPrompt`、`styleSummary`。
  - prompt 明确：上传图是 visual source of truth，不得编造不可见背面细节、新配件、新衣服、尾巴、肢体或物种特征。
- 已修正 `components/StageAssets/index.tsx`：
  - 上传角色图后先调用 `generateCharacterCastingConfigFromImage()`。
  - 将生成的 `visualPrompt/coreFeatures/negativePrompt` 写回角色。
  - 将 `canonicalPrompt/styleSummary` 写入 `character.casting`。
  - 再用补齐后的 `enrichedCharacter` 生成 official pack。
- 验证通过：
  - `node --test tests/characterCastingConfigService.test.ts tests/characterCastingPackGenerationService.test.ts tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts`：23 个通过。
  - `npm run check:utf8`：通过。
  - `npm run build`：通过，仅 Vite chunk size warning。

### Config-completed storyboard acceptance

- 已将 runner 更新为真实验收链路：
  - 先用上传图生成角色定妆配置。
  - 再用补齐后的角色配置生成/派生 official pack。
  - 最后用补齐后的角色配置与 official pack 进入 storyboard generation。
- 已为定妆配置生成增加质量门槛：
  - `visualPrompt`、`coreFeatures`、`canonicalPrompt` 过短时自动二次修复。
  - 二次修复仍不完整时抛错，不允许继续用空洞的“角色名”进入 pack/storyboard。
- 已使用 `.env` 真实 key 跑 pack stage：
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-config-pack-env/official-pack/turnaroundSheet.png`
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-config-pack-env/manifest.json`
  - 结论：pack 阶段通过。定妆配置由上传图生成，source-derived pack 保留绿色毛绒小兽、白花、金环、大绿眼、短粉色脚掌、低重心体型，未发现水印。
- 已使用 `.env` 真实 key 跑 storyboard v2：
  - 输出：`docs/plans/character-casting-offset-acceptance/artifacts-config-storyboard-env-v2/01-shot-1-storyboard.png`
  - Manifest：`docs/plans/character-casting-offset-acceptance/artifacts-config-storyboard-env-v2/manifest.json`
  - Manifest 结论：`castingConfig` 已完整，`pack.generationMode = source-derived`，`referencePackType = character-pack-lock`，`referenceCount = 2`。
  - 人工视觉结论：Fail。角色一致性比前一轮明显改善，保留了薄荷绿毛绒、白花、金环、大绿眼、短粉色脚掌和圆胖体型；但右下角仍有可见“AI生成”水印，因此不能判定通过最终验收。
- 当前结论：
  - 产品链路已从“上传图直接进 pack”修正为“上传图 -> 完整角色定妆配置 -> official pack -> storyboard 引用”。
  - 代码级链路验证通过。
  - 最终真实视觉验收未完全通过，剩余阻塞是 storyboard 输出仍可能出现模型水印/文字叠加，需要继续收紧图像输出后处理或失败重试策略。
- 验证通过：
  - `node --test tests/characterCastingConfigService.test.ts tests/characterCastingPackGenerationService.test.ts tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts`：23 个通过。
  - `npm run check:utf8`：通过。
  - `npm run build`：通过，仅 Vite chunk size warning。

### Character consistency rerun without watermark gate

- 本轮按用户要求暂时不把水印作为失败项，只处理角色一致性。
- 新发现并修复的链路断点：
  - `CharacterIdentityBrief` 过去只带 `visualPrompt`，未把上传图生成的 `coreFeatures`、`canonicalPrompt`、`styleSummary`、`negativePrompt` 传给分镜。
  - `generateNineGridImage()` 的最终图片 prompt 过去只拿 panel 描述与短版 acceptance prefix；即使 panel 拆分阶段读到完整定妆配置，最终图片模型仍可能拿不到完整身份锁。
  - approved official pack 已有生成图时，分镜仍会把大源图一起作为参考上传；本次源图 7.0MB，九宫定妆图 2.1MB，导致两次图像接口 `fetch failed / other side closed`。
- 已修正：
  - `services/characterConsistencyService.ts`：角色身份 brief 增加 `coreFeatures`、`negativePrompt`、`canonicalPrompt`、`styleSummary`，格式化输出加入“定妆核心特征 / 官方标准描述 / 风格材质基准 / 禁止漂移项”。
  - `components/StageDirector/index.tsx`：确认九宫格出图时，将完整角色身份 brief 放进 `generateNineGridImage()` 的 `promptPrefix`。
  - `scripts/accept-character-casting-storyboard.mjs`：runner 同步把完整角色身份 brief 放进最终图像 prompt。
  - `services/characterCastingConfigService.ts`：定妆配置过短时最多两轮修复，且每轮修复都重新携带上传图。
  - `services/characterConsistencyService.ts`：approved official pack 有生成资产时，分镜参考不再继续上传 `officialPack.sourceImage`，只使用生成的 official pack 资产与必要后备参考。
- 验证通过：
  - `node --test tests/characterCastingConfigService.test.ts tests/characterCastingPackGenerationService.test.ts tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts`：26 个通过。
  - `npm run check:utf8`：通过。
  - runner bundle：通过。
- 已使用 `.env` 真实 key 跑 v4：
  - 输出目录：`docs/plans/character-casting-offset-acceptance/artifacts-consistency-storyboard-env-v4/`
  - 定妆源图：`official-pack/source.png`，6431x1180，7.0MB，sha256 `ccece0a3064ad22fb7c1454cae8b3e1870a6d337a4f7b4ee1442567a9f1b189b`。
  - 九宫定妆图：`official-pack/turnaroundSheet.png`，2040x2040，2.1MB，sha256 `fbc347f3661f57d880b48a3950278f90b9fa3cc439467fcfc05a87e9e93e646b`。
  - 分镜图：`01-shot-1-storyboard.png`，2560x1440。
  - Manifest：`manifest.json`，`status = generated_pending_human_review`，`referencePackType = character-pack-lock`，`referenceCount = 1`。
- 人工角色一致性结论：
  - 通过本轮目标。分镜稳定保留薄荷绿毛绒、奶油浅粉脸、大绿色眼睛、粉色小爪、单侧金色耳环、白色雏菊、脸颊绿色三角纹、短胖团子体型和毛绒材质。
  - 仍有轻微泛化：嘴鼻更偏标准猫脸，部分镜头水域/桥树叙事弱化；但按“暂不管水印、先看角色一致性”的标准，本轮角色身份已经收敛到可接受。

### Asset-lock correction after v4 rejection

- 用户指出 v4 仍完全不可接受：角色已定妆后不能在分镜中再被修改。
- 重新判定根因：
  - v4 虽然把完整定妆 brief 和 official pack 传给图像模型，但仍然是 `model-redraw`。
  - 参考图和 prompt 对图像模型只是软条件，不是像素锁；模型会为了满足“溪流、摔倒、叉腰、镜头角度”等分镜语义重新合成角色。
  - 因此继续堆 prompt 不能满足“定妆角色不能更改”的产品定义。
- 已新增 asset-lock 路径：
  - `scripts/accept-character-casting-storyboard.mjs` 默认 `storyboardCharacterMode = asset-lock`。
  - approved official pack 下，runner 从 official pack 裁切角色资产并本地合成 storyboard，manifest 写入 `imageGenerationMode = asset-locked-composite`。
  - `components/StageDirector/index.tsx` 同步接入 asset-lock：检测到 official pack lock 时走 `generateAssetLockedStoryboardImage()`，不再默认调用图片模型重画角色。
  - 新增 `services/browserAssetLockedStoryboardService.ts`，在浏览器 canvas 中从九宫定妆图提取角色图层并合成分镜。
- 已使用 `.env` 真实 key 跑 asset-lock v4：
  - 输出目录：`docs/plans/character-casting-offset-acceptance/artifacts-asset-lock-storyboard-env-v4/`
  - 分镜图：`01-shot-1-storyboard.png`
  - Manifest：`status = generated_pending_human_review`，`referencePackType = character-pack-lock`，`referenceCount = 1`，`imageGenerationMode = asset-locked-composite`。
  - Manifest 明确：`The character pixels are composited from the approved official pack; the image model does not redraw the character.`
- 当前结论：
  - 角色一致性问题的真正修复方向已经从“prompt 约束重画”改为“资产锁定合成”。
  - asset-lock 能保证角色不被重新设计，但当前合成背景仍是最小验收背景，不是最终电影级场景合成。
  - 要支持“角色动作也丰富但仍不变”，下一步必须引入 approved pose/action asset pack：先生成并验收动作姿态资产，再在分镜中使用这些已批准资产，不能在分镜阶段临时重画角色。
- 验证通过：
  - `node --test tests/characterCastingConfigService.test.ts tests/characterCastingPackGenerationService.test.ts tests/characterCastingOfficialPack.test.ts tests/characterCastingAcceptanceFixture.test.ts tests/stageDirectorCharacterConsistency.test.ts`：29 个通过。
  - `npm run check:utf8`：通过。
  - `npm run build`：通过，仅 Vite chunk size warning。

### Turnaround-derived official lock correction

- 根据用户反馈重新确认：本轮不能继续按 bug patch 推进，必须先整理目标、偏差、方案和验收标准。
- 已按项目 workflow 读取：
  - `docs/governance/workflow.md`
  - `docs/governance/coding-workflow.md`
- 已新增纠偏说明：
  - `docs/plans/character-casting-offset-acceptance/turnaround-derived-correction.md`
- 文档结论：
  - 产品 UI 默认路径应是 `character.turnaround.imageUrl` 先验收，再包装为 `officialPack.turnaroundSheetImage`。
  - `character-pack-generation` 只能作为 runner 或受控兜底，不是产品 UI 默认路径。
  - `character.turnaround.status = completed` 不等于官方验收通过。
  - 当前截图中的造型九宫格不能因为显示“已完成”就视为通过；必须按体型、视角、身份标记、肢体、配件、水印/文字等标准人工验收。
- 当前状态：
  - 代码路径已有部分纠偏，但只能记录为半成品探索。
  - 产品验收未完成。
  - 下一步应先补造型九宫格 review / approved / rejected 语义或等价验收状态，再继续实现。

### Keyframe / cinematic acceptance

- 本轮目标：验证最终关键帧/电影感画面在使用 approved official pack 后，是否还能保持“小兽”身份；不是重新证明九宫图或 storyboard 本身不漂移。
- 先复现关键帧失败原因：
  - runner 的 `--keyframe-acceptance` 分支仍只在 casting config/chat 后进入图片模型生成。
  - 失败图把小兽重绘成白色直立熊/白色动物，薄荷绿毛发、猫耳、白花、金环、绿色眼睛、脸颊三角纹、低矮团子体型等身份锚点丢失。
  - 第一层根因是 keyframe prompt 只泛化写了“角色一致性要求”，没有把官方定妆身份 brief 放进关键帧主提示词。
- 第一轮修正：
  - `services/characterConsistencyService.ts` 新增 `formatOfficialKeyframeIdentityLockForPrompt()`。
  - `components/StageDirector/index.tsx` 在 `refResult.hasOfficialCharacterLock` 时，将官方身份 brief 和关键帧锁定约束前置到 keyframe prompt。
  - `scripts/accept-character-casting-storyboard.mjs` 的 `--keyframe-acceptance` 分支同步使用同一 helper。
  - 避免在产品侧硬编码“小兽”特征；小兽专属约束来自上传图生成的 `coreFeatures` / `canonicalPrompt` / `negativePrompt`。
- 验证通过：
  - 先写测试并看到 RED：`formatOfficialKeyframeIdentityLockForPrompt` 缺失导致 `node --test tests/stageDirectorCharacterConsistency.test.ts` 失败。
  - 实现后 GREEN：`node --test tests/stageDirectorCharacterConsistency.test.ts`：14 个通过。
- 真实模型验收：
  - 输出目录 v1：`docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v1/`
  - 输出目录 v2：`docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v2/`
  - v2 keyframe：`01-shot-1-start-keyframe.png`
  - Manifest：`artifacts-keyframe-acceptance-env-v2/manifest.json`
  - 模型：chat `gpt-5.4`，image `xima-doubao-seedream-5-0-260128`。
  - Manifest 记录：`referencePackType = character-pack-lock`，`referenceCount = 1`，`keyframeAcceptance.status = generated_pending_human_review`。
- 人工 keyframe 身份结论：
  - Fail。用户纠正后重新确认验收口径：定妆验收必须以原始参考图 / approved source-derived official pack 的角色像素身份为准，不能把文字特征 checklist 当通过标准。
  - v2 仍是 image model redraw：虽然保留了部分文字列出的特征，但体型、脸型、站姿和整体角色身份相对原始参考图变化过大，因此不能通过。
  - 真正根因：上一步九宫和 storyboard 达标，是因为走了 source-derived / asset-lock；keyframe 仍走 model-redraw，所以又发生偏移。
- 第二轮修正：
  - `services/browserAssetLockedStoryboardService.ts` 新增 `generateAssetLockedKeyframeImage()`，从 approved official pack 裁切角色资产并本地合成 16:9 keyframe。
  - `components/StageDirector/index.tsx` 在 `refResult.hasOfficialCharacterLock` 且存在 official pack 图时，keyframe 使用 asset-locked composite，不再调用 image model redraw。
  - `scripts/accept-character-casting-storyboard.mjs` 的 `--keyframe-acceptance` 分支同步使用 `generateAssetLockedKeyframeDataUrl()`。
  - Manifest 新增 `keyframeImageGenerationMode`，official-lock keyframe 记录为 `asset-locked-composite`。
- 第二轮验证：
  - RED：`node --test tests/characterCastingAcceptanceFixture.test.ts tests/stageDirectorCharacterConsistency.test.ts` 先失败，缺少 asset-locked keyframe 路径。
  - GREEN：同一命令通过，19 个测试通过。
  - 真实 runner 输出目录：`docs/plans/character-casting-offset-acceptance/artifacts-keyframe-acceptance-env-v3/`
  - v3 Manifest：`keyframeImageGenerationMode = asset-locked-composite`，`characterAssetPolicy = The keyframe character pixels are composited from the approved official pack; the image model does not redraw the character.`
  - v3 keyframe：`01-shot-1-start-keyframe.png`，角色来自 official pack 合成，不再由图片模型重画。

### 2026-04-28 UI blocker follow-up

- 用户反馈 1：官方定妆包生成/验收中的状态提示太弱，右上角“小提示”不如其他页面的导航锁定提示明显，容易误判为页面无响应。
  - 状态：已迁移到独立 OpenSpec change `openspec/changes/official-pack-generation-ux-guardrails/` 和计划目录 `docs/plans/official-pack-generation-ux-guardrails/`，后续单独修复 UI 强提示和离开确认一致性。
  - 本轮不改，避免扩大阻塞修复范围。
- 用户反馈 2：在 `http://localhost:3000/project/sproj_moh9d7sy_2cxx/episode/ep_mohxzniv_z1ef` 第三步导演工作台点击分镜后出现黑屏/全屏生成遮罩，阻塞主验收。
  - 初步观察：dev server 出现 `gemini-3-pro-image-preview:generateContent: fetch failed | other side closed`，生成失败或断流时页面应释放 loading，而不是卡在遮罩。
  - 修复方向：先保证图片生成请求有超时，资产/导演批量生成无论成功或失败都在 `finally` 释放 `batchProgress`，避免全屏遮罩卡死。
  - 进一步用真实 Chrome 用户环境复现：刷新后点击 `SHOT 001` 分镜卡，页面黑屏；打开 Chrome DevTools Console 抓到实际渲染异常：`Uncaught ReferenceError: AlertCircle is not defined`，来源 `components/StageDirector/ShotWorkbench.tsx`。
  - 根因：`ShotWorkbench` 的流程阻塞提示区域使用了 `AlertCircle` 图标，但没有从 `lucide-react` 导入，进入镜头详情工作台时 React 渲染崩溃。
  - 修复：补齐 `AlertCircle` import，并在 `tests/stageDirectorCharacterConsistency.test.ts` 中增加源码检查，确保该阻塞提示依赖已导入。
  - 真实验收：同一个 Chrome 标签页热更新后再次点击 `SHOT 001`，右侧 `镜头详情` 工作台正常打开，出现 `质量评估`、`流程进度` 和 `下一步：生成网格分镜`，不再黑屏。
  - 验证通过：`node --test tests/stageDirectorCharacterConsistency.test.ts tests/ximaDefaultMediaModels.test.ts`、`git diff --check`、`npm run check:utf8`、`npm run build`。
