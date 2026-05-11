# 视频生成官方定妆连续性任务计划

## 目标

在不新增用户可见流程层级的前提下，优化导演工作台的 `视频生成` 步骤：直接基于当前四步产品定义完成角色不漂移约束。

当前四步保持不变：

1. `角色/资产绑定`：用参考图生成并验收标准角色资产，确定是谁、在哪里、有什么道具。
2. `动作台词`：确定镜头动作、台词和表演意图。
3. `网格分镜`：确定镜头节奏、构图顺序和动作阶段。
4. `视频生成`：消费已验收九格或首帧、动作台词和镜头顺序生成视频。

核心产品结论：

> 不要求创作者在视频生成前补齐 `一个 actionKey 一个动作资产`。九格分镜修复后，动作资产不再作为用户可见风险、下一步或额外层级；视频生成也不再强调“官方定妆包已启用”这种硬关联，而是使用已验收九格或首帧作为 provider 真正接收的身份锚点。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本次需要 `docs/plans/video-generation-official-pack-continuity/` 作为独立任务记录。
- 初始任务整理已完成；Phase B/C 中动作资产 blocker 解除和部分 prompt / policy guardrail 已实现并提交于 `35351fc`。
- 2026-04-28 核心纠偏：Phase B/C/D 的工程项不能代表 video 身份保真方案完成；完整方案见 `docs/plans/video-generation-official-pack-continuity/core-problem-and-real-acceptance-plan.md`。
- 2026-04-28 用户明确要求“试试方案，修复完，做真实验收”，已进入 Task 6 最小实现和真实验收。
- 本轮真实验收结果为 `fail`：工程路径已把 approved start frame 记录为 `sent`，但真实视频仍发生身份漂移。
- 2026-04-29 用户确认先把新方案落到文档再推进；当前阶段是 `research redesign documentation`，只记录质量优先调研方案，不进入产品代码或真实 provider 调用。

## 成功标准

- 产品流程没有新增显性的 `Motion Contract`、`Interaction Pack` 或动作资产准备层级。
- `缺少动作资产：小兽: walk` 不再阻塞官方视频生成主按钮。
- `actionAssets` 仍可被底层能力使用，但不作为当前主流程的用户可见准备项。
- 视频生成 prompt 和输入路由明确使用已验收九格/首帧、动作台词和镜头顺序约束角色连续性。
- `contractPolicy` 不再为缺动作资产写入 video blocker、risk note 或 fallback note；动作质量由真实产物人工验收。
- 自动生成的 prompt 触发 `info` 级预检时只进入审计记录，不弹出视频生成主提醒，也不阻止生成。
- 旧 `stage-contract-product-solution` 中未完成的人工 verdict 和真实 artifact 验收被纳入新任务追踪。
- 真实 video artifact 中角色必须保持官方定妆身份；若角色变成其他动物、材质、体型或物种，直接判定失败。

## 失败标准

- 继续要求用户先补齐 `walk` 等动作资产才能生成视频。
- 把新的内部约束包装成用户必须完成的新工作台层级。
- 把产品自动生成 prompt 的 `info` 级 lint 包装成用户必须处理的生成前提醒或阻断。
- 只靠 prompt 文案声称角色不漂移，但没有记录输入图、source asset ids、risk note 和人工验收结论。
- 把 source scan、unit test、build 或 manifest 字段存在当作真实视频验收通过。
- 视频角色发生重设计或物种变化，例如标准小兽变成棕色、有角、四足动物。
- UI 显示“官方定妆包已启用”或类似硬锁表述，但底层只是 prompt guidance，没有实际可验证身份锚点。

## 验收方式

- 文档验收：OpenSpec / docs/plans 明确新产品口径，不再把缺动作资产作为视频主流程 blocker。
- 行为测试：针对 `StageDirector` / `ShotWorkbench` / `VideoGenerator` 更新 `node:test`，证明缺动作资产不禁用官方视频生成，也不作为独立用户可见层级展示。
- 构建验证：`npm run check:utf8` 和 `npm run build`。
- 真实验收：使用 product-equivalent runner 或产品路径生成真实 artifacts，记录 provider/model、输入图、identity anchor status、source asset ids、artifact path/hash 和人工 `pass` / `fail` / `blocked` verdict。

## Implementation Gate

当前阶段：`documentation acceptance / implementation alignment`。

本次最小边界：

- 验收当前文档是否准确反映已提交实现。
- 标清动作资产 blocker 已解除，且不再作为用户可见风险、下一步或额外层级。
- 标清视频身份锚点三态、移除“官方定妆包已启用”硬关联文案和真实 video artifact 验收仍未完成。

本次不会做：

- 不修改 `components/StageDirector/*`。
- 不修改 `services/*`。
- 不修改 `openspec/changes/stage-contract-product-solution/*`。
- 不运行真实视频生成。
- 不提交或推送，除非用户明确要求。

后续进入代码实现前必须再次输出：

- 当前 phase。
- 最小实现边界。
- 明确不做什么。
- 预计修改文件。
- 成功标准、失败标准和验证命令。
- 用户是否允许现在改代码。

## 阶段

### 阶段 0：任务口径整理

状态：complete

任务：

- [x] 读取项目 workflow 和 coding workflow。
- [x] 读取 `openspec/changes/stage-contract-product-solution/tasks.md` / `design.md` / `proposal.md`。
- [x] 检查当前代码中视频生成 action asset blocker 的断点。
- [x] 创建本独立 `docs/plans` 任务。

验证：

- [x] 计划文件记录当前产品结论、成功标准、失败标准和后续 verify 方式。

### 阶段 1：OpenSpec 新迭代

状态：complete

任务：

- [x] 创建独立 OpenSpec change：`openspec/changes/video-generation-official-pack-continuity/`。
- [x] 新增 `proposal.md`，说明这是 `stage-contract-product-solution` 之后的新迭代，并纠正旧 video blocker 口径。
- [x] 新增 `design.md`，明确不新增用户可见层级，`actionAssets` 只是底层可用增强，不作为用户可见风险、下一步或额外准备层级。
- [x] 新增 `tasks.md`，按 phase 记录后续实现、prompt/policy、真实验收和验证要求。
- [x] 新增 `specs/stage-contract/spec.md`，定义缺动作资产不阻塞 official video、网格分镜作为 sequential full-screen shot plan、真实 artifact 验收仍必须保留。

验证：

- [x] 新 OpenSpec change 不再要求缺 `walk` 时阻塞视频生成。
- [x] 新 OpenSpec change 保留真实 artifact 和人工 verdict 要求，不把 prompt-only 结果写成 pass。

### 阶段 2：导演工作台视频生成 gate 调整

状态：complete

任务：

- [x] `ShotWorkbench` 不再把 `missingActionAssetLabels` 放入 `workflowBlockingReasons`。
- [x] `ShotWorkbench` 不再显示缺动作资产风险/提醒，也不提示继续补动作资产；动作效果只在真实产物人工验收中判断。
- [x] `VideoGenerator` 主生成按钮不再因 `missingActionAssetLabels` 禁用。
- [x] `VideoGenerator` 不再显示“动作资产未补齐”提示。
- [x] `StageDirector.handleGenerateVideo()` 不再因 `missingOfficialActionReasons` 提前 `return showAlert(...)`。

验证：

- [x] `node --test tests/stageDirectorCharacterConsistency.test.ts` 覆盖缺动作资产时主按钮可生成、UI 不显示额外动作资产层级。
- [x] `npm run check:utf8`。
- [x] `npm run build`。

### 阶段 3：视频输入路由和 prompt 约束强化

状态：complete

任务：

- [x] 确认视频模型实际输入仍是 `videoPrompt`、`startImage` 和可选 `endImage`。
- [x] 优先确保 `startImage` 来自已包含官方角色的已验收首帧或网格分镜；未满足时降级为 prompt-only 身份风险，不声称 provider sent reference。
- [x] 去除视频阶段“官方定妆包已启用”硬关联文案，改为身份锚点三态：已发送已验收九格/首帧、仅 prompt 约束、缺失。
- [x] 将 video prompt 从“官方定妆包最高优先级”改为“已验收九格或首帧是最高优先级身份参考”，并补充：
  - 已验收九格或首帧是最高优先级身份参考。
  - 保留 face shape、body proportions、clothing structure、material texture、colors、marks 和 rendering style。
  - storyboard grid 只作为 sequential full-screen shot plan。
  - 不渲染 split-screen grid、collage、window layout 或 picture-in-picture。
  - 如果动作复杂度和身份保真冲突，降低动作复杂度，不重设计角色。
- [x] `contractPolicy` 不再记录 missing action asset 为 video `risk` / `note` / `fallback detail`。

验证：

- [x] targeted tests 覆盖 video prompt guardrail 和 `contractPolicy` 记录。
- [x] 预览/编辑视频提示词路径同步显示新约束。

### 阶段 4：测试和 UI 文案同步

状态：complete

任务：

- [x] 更新当前断言 `请先补齐动作资产` / `先补齐动作资产` / `hasMissingActionAssets` 禁用逻辑的 source tests。
- [x] 新增断言：视频身份锚点文案不会把 prompt-only 角色包描述成 provider sent reference。
- [x] 新增断言：缺动作资产时不显示为额外用户层级。
- [x] 新增断言：`info` 级 prompt 预检只作为 audit 数据，不作为视频生成主提醒展示。
- [x] 检查 UI 文案不暴露内部类型名，例如 `Motion Contract`、`Interaction Pack` 或 `actionKey`。

验证：

- [x] `node --test tests/stageDirectorCharacterConsistency.test.ts`。
- [x] `npm run check:utf8`。
- [x] `npm run build`。

### 阶段 5：真实验收与旧 todo 收口

状态：failed，真实视频身份仍未通过

任务：

- [x] 记录已有小兽 video artifact 人工失败结论 -> verify: `progress.md` 记录 `fail: identity drift`，角色完全变样。
- [x] 建立 product-equivalent video acceptance runner -> verify: `scripts/accept-video-generation-continuity.mjs` 复用产品 video prompt helper、`generateVideo()`、generation audit 和 acceptance manifest writer。
- [x] 运行 runner 记录当前 blocked -> verify: `artifacts-video-acceptance-blocked-v1/manifest.json` 记录缺少已验收九格/首帧，不能进入真实视频生成。
- [x] 使用小兽 approved start frame 重跑 product-equivalent video acceptance -> verify: `artifacts-video-acceptance-v3/report.md`。
- [x] 产物记录真实 `video` artifact path/hash、provider/model、source asset ids、start image 来源、identity anchor status 和人工 verdict。
- [x] 人工记录小兽视频 verdict：`fail`，角色变成白色、有角、长耳生物，缺失薄荷色、绿眼、雏菊、金耳环、粉色爪垫/脸颊和三角脸纹。
- [ ] 人工记录网格分镜 verdict：角色不漂移，panel 有构图/动作差异。
- [ ] 人工记录 keyframe verdict：start/end 关键帧不重设计角色。
- [ ] 人工记录 scene / prop verdict：approved scene / prop 未被替换。
- [ ] 汇总旧 `stage-contract-product-solution` 剩余 pending-review / blocked 项，并写回对应 OpenSpec tasks 或本计划进度。

纠偏要求：

- [ ] 重新评估视频身份锚点策略，不能继续只依赖 prompt guardrail。
- [ ] 明确当前 provider 是否支持除 start/end frame 外的角色 reference；不支持时不得宣称角色资产包对视频生成硬约束。
- [ ] 生成前必须确认 start frame / storyboard grid 本身已经通过 identity review。
- [ ] 生成后默认保持 `pending-review`；只要身份漂移就阻断后续 acceptance。

验证：

- [ ] `report.md` 或 `progress.md` 有真实 artifacts 和人工 `pass` / `fail` / `blocked`。
- [ ] 没有把 mock provider、source scan、unit test 或 build 当作产品验收 pass。

### 阶段 6：视频身份锚点闭环实现

状态：implemented / real acceptance failed

任务：

- [x] 梳理核心问题和完整真实验收方案 -> verify: `core-problem-and-real-acceptance-plan.md`
- [x] 九格分镜人工验收入口：生成完成默认 `pending-review`，人工通过后写入 `nineGrid.contractPolicy.reviewStatus = 'approved'` -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`
- [x] 首帧人工验收入口：人工通过后写入 `startKeyframe.contractPolicy.reviewStatus = 'approved'` -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts`
- [x] 视频状态读取 approved 九格/首帧后才显示 `sent-reviewed-frame`，prompt-only 不得显示成官方保真通过 -> verify: `node --test tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts`
- [x] generation audit 将 approved 九格/首帧作为 provider sent reference 记录，`identityReference = sent` -> verify: `artifacts-video-acceptance-v3/report.md`
- [ ] 刷新或重传 scene / prop references 后，跑 product-equivalent storyboard acceptance，拿到人工 pass 的九格或记录 blocked/fail -> verify: storyboard manifest/report 记录 provider/model/artifact/verdict
- [x] 使用 approved 九格或首帧跑 product-equivalent video acceptance -> verify: video manifest/report 记录 `identityReference = sent`、artifact path/hash 和人工 `fail`

验证：

- [x] `node --test tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts`
- [x] `npm run check:utf8`
- [x] `npm run build`
- [x] 真实 video artifact 人工 verdict 为 `fail`；本阶段不能标记为产品完成

### 阶段 7：Video API reference payload 调研

状态：research insufficient / stricter acceptance required

任务：

- [x] 归档已有 video API research artifacts -> verify: `artifacts-video-api-research/research-review.md`
- [x] 对 `singular-only-v1`、`array-only-v1`、`mixed-character-lock-v2` 做抽帧人工 verdict -> verify: review report records per-run verdict
- [x] 按单变量原则补跑 `array-only-low-motion-v1` -> verify: request manifest records repeated `input_reference[]` and low-motion prompt
- [x] 保存真实 video artifact、status、artifact manifest 和 review frames -> verify: `array-only-low-motion-v1/artifact-manifest.json` and `review-frame-manifest.json`
- [x] 产出候选 API 参数 -> verify: `artifacts-video-api-research/recommended-video-api-params.json`
- [x] 产出产品迁移说明并标注不得直接迁移 -> verify: `artifacts-video-api-research/product-migration-params.md`

调研结论：

- 当前候选不足以解决角色偏移：`array-only-low-motion-v1` 仍未达到九宫格分镜图的角色稳定度。
- repeated `input_reference[]` 只能作为下一轮实验线索，不能作为可迁移产品方案。
- 推荐顺序：approved storyboard/start frame -> approved official pack source -> approved official pack turnaround sheet。
- 低动作复杂度仍可保留为实验约束，但不能把“更少漂移”写成“已解决”。
- 不迁移未验证字段：`character_reference[]`、`subject_reference[]`、`reference_pack_type`、`preserve_subject`、`identity_lock`。

验证：

- [x] `array-only-low-motion-v1` 真实 artifact 已生成并抽帧
- [x] 2026-04-29 用户复核 verdict：`fail-for-product / insufficient-for-target`
- [x] `npm run check:utf8`
- [x] `git diff --check`

说明：阶段 7 没有得到可直接迁移的解决方案。下一步应按九宫格分镜图作为视觉标准，重新寻找能让视频抽帧达到同等角色稳定度的方案；在此之前不能标记 video continuity 完成。

### 阶段 8：质量优先视频调研方案

状态：v1 real provider run completed / final target pack required

任务：

- [x] 将“生成满足要求的视频是第一优先级”落成独立调研设计 -> verify: `video-continuity-quality-first-research-design.md`
- [x] 明确九宫格分镜图级角色稳定度是唯一 pass 标准 -> verify: design doc success/failure criteria
- [x] 明确 repeated `input_reference[]` 只能作为下一轮实验线索，不能作为产品修复迁移 -> verify: design doc current baseline
- [x] 设计 research-only target pack、matrix runner、抽帧脚本、verdict 脚本 -> verify: design doc script design
- [x] 新增 `video-quality-research-matrix.json` 初版 -> verify: JSON parse and dry-run plan
- [x] 实现 research matrix runner 和 review helper scripts -> verify: dry-run / help commands / UTF-8
- [x] 跑真实 provider v1 调研矩阵 -> verify: `runs-v1/matrix-run-results.json` 记录 3 个 completed、2 个 failed create。
- [x] 对 v1 completed run 抽帧、生成 contact sheet、写入 manual verdict -> verify: 每个 completed run 有 `review-frames/review-frame-manifest.json`、`contact-sheet.png`、`manual-verdict.json`。
- [x] 汇总 `research-summary.md` -> verify: `runs-v1/research-summary.md` 明确 no final-target pass。
- [x] 纠偏 v1 target pack 错误 -> verify: `research-summary.md` 和 `progress.md` 明确 v1 用的是旧蓝底 storyboard/start frame，不是最终森林溪流木桥九宫格。
- [x] 新增 final-target v2 矩阵 -> verify: `video-quality-research-matrix-final-target-v2.json` 只引用 `target-pack-v1`。
- [x] 新增 target pack builder -> verify: `scripts/build-video-target-pack.mjs --help`。
- [ ] 构建最终 target pack -> verify: `artifacts-video-quality-research/target-pack-v1/target-manifest.json` 记录最终九宫格 path/hash 和 9 个 panel path/hash。
- [ ] 跑真实 provider v2 调研矩阵 -> verify: 每个 run 有 artifact 或 blocked reason、review frames、contact sheet、manual verdict。
- [ ] 汇总 `runs-v2/research-summary.md`，只有真实视频人工 `pass` 才允许进入产品实现 gate。

调研边界：

- 主流程仍保持 `资产绑定 -> 动作台词 -> 网格分镜 -> 视频生成`。
- 不新增用户可见工作台层级。
- 允许研究层大胆尝试参数、prompt、参考图组合、模型/provider、分段短视频、极静态镜头等策略。
- 任何候选在真实视频人工 `pass` 前不得迁移进产品代码。
- v1 真实 provider run 不能算最终验收，因为目标包不是用户确认的最终九宫格。

验证：

- [x] `npm run check:utf8`
- [x] `git diff --check`
- [x] `node scripts/research-video-continuity-matrix.mjs --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix.json --dry-run`
- [x] `node scripts/extract-video-review-frames.mjs --help`
- [x] `node scripts/write-video-research-verdict.mjs --help`
- [x] `node scripts/build-video-target-pack.mjs --help`
- [x] `node scripts/create-video-review-contact-sheet.mjs --help`

### 阶段 9：v3 三路径调研执行任务

状态：Phase alpha stopped / deterministic 2D rejected as out-of-scope / product gate closed

v3 核心变化：

- 不再把旧 `runs-v3` 作为下一步验收对象；旧产物归档为入口 C 失败证据。
- 新调研并行验证 W 九宫格分镜驱动、Y 首尾帧、X 全能参考对照三路径。
- Phase alpha / beta 都只在 research-only 层推进，不修改产品代码。
- Product Gate 保持关闭，直到 Phase beta 至少 4/5 镜头 pass 且机制定位完成。

任务：

- [x] 将用户提供的 v3 research design 和 pivot plan 收敛成执行任务 -> verify: `video-continuity-v3-execution-tasks.md`
- [x] 标记旧人工阅读版下一步已过期 -> verify: `video-continuity-readable-decision-design.md`
- [x] 将 v3 source docs 纳入项目文档 -> verify: `video-continuity-keyframe-pivot-plan-v3.md` and `video-continuity-quality-first-research-design-v3.md`
- [x] 创建 Phase alpha-doc 四份矩阵 JSON -> verify: all JSON parse with `node -e`
- [x] 更新 `findings.md` 记录 W/Y/X 路径和旧 `runs-v3` 归档口径
- [x] 进入 Phase alpha-impl 前重新通过 Implementation Gate
- [x] 实现 / 改造 research-only dry-run scripts -> verify: dry-run confirms W/Y/X routing, role injection, `@图N` prompt assignment, blocked behavior
- [x] 进入 Phase alpha-run 前明确执行口径 -> verify: 用户授权不再询问，使用 `.env` 中 Xima key，继续记录 blocked 后续 run
- [x] 运行 Phase alpha provider research -> verify: each Layer has artifact or blocked reason and manual verdict
- [x] 写入 `artifacts-keyframe-pivot/phase-alpha/research-summary-v3.md`
- [x] 复核 Phase alpha 结果并关闭 beta 入口 -> verify: Layer A primary fail, fallback blocked, W/Y/X all no pass
- [x] Phase alpha-prime 研究计划：评估是否采用现有 `target-pack-v1` / `official-turnaround.png` 作为 Layer A 替代基线 -> verify: `video-quality-research-matrix-v3-alpha-prime.json` 单独声明 `targetPackBaseline` verdict gate，不复用 failed generated Layer A
- [x] 写入 `targetPackBaseline` 人工 verdict -> verify: missing / non-pass verdict blocks all alpha-prime W/Y/X candidates；local verdict pass 后 alpha-prime dry-run ready，但 provider calls 默认仍 disabled
- [x] Phase alpha-prime 前重新确认 video provider route -> verify: X single 返回 HTTP 502；多图 schema 仍不能把 Apiflow JSON route 当多图证据
- [x] 决定 alpha-prime 是否切换到非 Apiflow route / Y first-last route probe -> verify: `alpha-prime-Y-panel01-static-same-frame-v1` 返回 HTTP 503 `model_not_found / No available channel`
- [x] 重新发现当前 Xima video model list -> verify: `/v1/models` 当前只返回 `Apiflow/doubao-seedance-2-0-260128` 和 `Apiflow/doubao-seedance-2-0-fast-260128` 两个 video-like model；记录于 `provider-route-discovery-v1.json`
- [x] 尝试 provider-listed fast single-frame route probe -> verify: `alpha-prime-X-panel01-single-fast-route-probe-v1` 在 `/v1/videos` create 阶段返回 HTTP 502，已写 Layer C blocked verdict
- [x] 渠道恢复后重测两个 provider-listed Apiflow video models -> verify: regular / fast 两个 X single run 均创建 task、完成 MP4、抽帧并写入 Layer C `fail` verdict
- [x] 基于恢复后的 create route 执行 W 九宫格路径 -> verify: `alpha-prime-W-target-storyboard-seedance20-v1` 完成 MP4、standard/boundary frames、contact sheets 和 Layer C `fail` verdict
- [x] 补齐 W 九宫格 fast model 对照 -> verify: `alpha-prime-W-target-storyboard-seedance20-fast-v1` 完成 MP4、standard/boundary frames、contact sheets 和 Layer C `fail` verdict
- [x] 决定 alpha-prime W 后续策略 -> verify: 当前两个 Apiflow W run 都是 `fail`，不能进入 Phase beta；继续堆同一路径 prompt 不是默认下一步
- [x] 推进 Y 首尾帧 Apiflow fast route -> verify: `alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1` 使用显式 `first_frame` / `last_frame` JSON fields 创建 task、完成 MP4、抽帧并写入 Layer C `fail` verdict
- [x] 用户复核 Y 首尾帧结果是否达到九格角色程度 -> verify: 用户明确判定完全不可用、不是同一个角色；该 run 已从 `partial` 纠正为 `fail`
- [x] 整理拿结果策略并执行 same-frame 首尾帧分水岭实验 -> verify: `video-continuity-result-recovery-strategy-v4.md` 和 `alpha-prime-Y-panel08-same-frame-apiflow-fast-v1`，同一张 `target-panel-08.png` 作为 first/last 仍输出不同角色，Layer C `fail`
- [x] 纠偏 deterministic 2D 路线 -> verify: 用户明确否决该路线，因其没有调用视频模型，偏离真实视频生成目标；后续不再沿 canvas / pixel-reuse 替代视频推进
- [x] 调研 Seedance 官方视频生成文档 -> verify: 子 agent 确认官方推荐 `contents/generations/tasks`，首尾帧位于 `content[]` 并使用 `role: "first_frame"` / `role: "last_frame"`；当前 `/v1/videos` 只能算 gateway 实验
- [x] 执行当前可用 Volc gateway same-frame first/last probe -> verify: `volc-official-Y-panel08-same-frame-seedance20-v1` 完成 MP4、抽帧、contact sheet 和 Layer C `fail` verdict
- [ ] 实现并实测 Seedance 官方 research-only route -> verify: 使用运行时提供的 Seedance 官方 API key，按官方 `contents/generations/tasks` payload 发送 `content[]` 首尾帧并记录真实 artifact/verdict
- [ ] 验证新 provider identity-lock video route -> verify: 必须是真实视频模型或 provider route，且真实 artifact 通过同一角色人工 verdict
- [ ] Phase alpha 至少 W/Y 一条主路径 pass 后，进入 Phase beta 小批量（当前 blocked：W/Y/X 均无 pass）
- [ ] Phase beta 至少 4/5 镜头 pass 后，才允许开启产品实现 Implementation Gate

验证：

- [x] `node --test tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs tests/researchBuildAlphaArtifacts.test.mjs`
- [x] JSON parse: alpha-prime matrix
- [x] `npm run check:utf8`
- [x] `git diff --check`
- [x] `npm run build`，仍只有既有 chunk size warning

## 从旧 Change Tasks 合并的剩余 todo

来源：`openspec/changes/stage-contract-product-solution/tasks.md`。

| 原 todo | 新任务承接 |
| --- | --- |
| `xiaoshou-official-character` artifacts human visual verdict | 阶段 5：小兽 storyboard / keyframe / video 人工 verdict |
| `scene-prop-anchor` artifacts human visual verdict | 阶段 5：scene / prop 人工 verdict |
| 九宫格人工视觉 verdict | 阶段 5：网格分镜 verdict |
| keyframe 人工视觉 verdict | 阶段 5：keyframe verdict |
| official video artifact verdict 当前 blocked by missing action assets | 动作资产 blocker 已由阶段 2-3 解除；2026-04-28 后续口径移除缺动作资产可见风险。真实视频验收仍待阶段 5 用已验收九格或首帧重跑。 |
| scene / prop contracts final verdict | 阶段 5：scene / prop verdict |
| Task 5 / Task 8 中“缺动作资产阻塞 video”旧定义 | 已纠偏为不阻塞、不展示、不记录为 video risk / fallback detail；不再保留 `non-blocking risk` 用户路径。 |
| 官方定妆包生成/验收提示太弱，生成中容易误操作 | 已迁移到独立 change：`openspec/changes/official-pack-generation-ux-guardrails/` 和 `docs/plans/official-pack-generation-ux-guardrails/` |

## 当前约束

- 不回退用户未提交改动。
- 不默认向上游仓库推送。
- 后续改代码前必须先获得用户明确允许。
- 真实生成验收必须区分工程验证和产品验收。
