# 视频生成官方定妆连续性发现记录

## 已确认事实

- 2026-04-28 核心纠偏后，`video` 升级不能再按 task 勾选数判断完成度；工程纠偏已完成，但身份锚点产品闭环未完成。
- 当前产品方向不希望在 `视频生成` 前新增用户可见层级。
- 当前导演工作台已经有 `资产绑定`、`动作台词`、`网格分镜`、`视频生成` 四步，视频不漂移应在这四步内解决。
- `actionAssets` 可以继续存在，但只是底层可用增强，不是主流程 blocker，也不是用户可见风险、下一步或额外准备层级。
- 视频生成当前实际调用形态需要在实现前再次确认；本轮源码检查显示 `generateVideo(videoPrompt, startImage, endImage, selectedModel, aspectRatio, duration)` 是主要调用点。
- 初始排查时存在明确的动作资产 blocker，已在 `35351fc` 解除：
  - `components/StageDirector/index.tsx`：缺 official action asset 时 `return showAlert("请先补齐动作资产...")`。
  - `components/StageDirector/VideoGenerator.tsx`：`hasMissingActionAssets` 参与 `canGenerate`，导致主按钮禁用。
  - `components/StageDirector/ShotWorkbench.tsx`：`missingActionAssetLabels` 被放入 `workflowBlockingReasons`，UI 显示为阻塞原因。
  - `tests/stageDirectorCharacterConsistency.test.ts`：旧测试显式断言 `先补齐动作资产` 和禁用逻辑。
- `openspec/changes/stage-contract-product-solution/tasks.md` 里 Task 5 的旧定义把缺动作资产作为 official video blocker，这与新产品口径冲突。
- 旧 change 的剩余待办主要不是代码工程项，而是人工视觉 verdict 和真实 artifact 验收债务。
- 已按项目 workflow 新建独立 OpenSpec change：`openspec/changes/video-generation-official-pack-continuity/`，不再只依赖 `docs/plans` 记录。
- 用户提供的 video artifact 截图已证明当前视频结果失败：角色从官方薄荷绿色小兽变成棕色、有角、四足动物。
- 当前视频服务没有独立角色资产 reference pack 参数；主要输入仍是 prompt、start image、可选 end image。
- `35351fc` 已解除动作资产相关阻断和可见提示；当前剩余问题不是 `walk` 资产缺失，而是视频身份锚点仍需从“官方定妆包已启用”改为真实发送的已验收九格/首帧。
- 当前最核心断点不是 prompt 文案，而是缺少一个 approved visual identity anchor：九格或首帧必须通过人工验收并写入 `contractPolicy.reviewStatus = 'approved'`，随后作为 `startImage` 进入 video provider payload，才算 `sent-reviewed-frame`。
- 2026-04-28 Task 6 已补上 approved 九格/首帧人工通过入口，并让 generation audit 将 approved start frame 记录为 provider sent visual anchor；`artifacts-video-acceptance-v3/report.md` 已显示 `identityReference: sent`。
- 即使 `identityReference = sent`，`doubao-seedance-2-0-260128` 的真实产物仍失败：角色变成白色、有角、长耳生物，缺失小兽核心定妆特征。这说明“sent-reviewed-frame”只能证明输入链路正确，不能替代真实人工验收。
- 2026-04-29 用户确认新验收口径：生成的视频必须达到九宫格分镜图级别的角色稳定度；`array-only-low-motion-v1` 仍不足以解决角色偏移。
- 新质量优先调研方案已落地到 `video-continuity-quality-first-research-design.md`；后续脚本和真实 provider 调研必须按该方案推进。
- 2026-04-29 v1 真实 provider 矩阵已跑通，但实际使用的是旧蓝底 storyboard/start frame，不是用户确认的最终森林溪流木桥九宫格；因此 v1 只能作为真实调用和归档流程验证，不能算最终目标验收。
- v1 中 `doubao-seedance-2-0-260128` 的 3 个 completed run 都没有得到可接受结果；`veo_3_1-fast` 和 `doubao-seedance-1-5-pro` 在当前 gateway group 下返回 `model_not_found` / `No available channel`，属于 provider availability block。
- 已新增 `build-video-target-pack.mjs` 和 final-target v2 matrix，下一轮必须先构建 `target-pack-v1`，不允许继续用旧蓝底九格替代最终目标图。
- 真实 gateway `/v1/models` 返回的可用视频相关名称包括 `doubao-seedance-1-5-pro-251215` 和 `doubao-seedance-2-0-fast`；v2 应使用 provider 返回的精确 model id，而不是臆造或旧 alias。

## 产品结论

- 默认选择：不扩展用户流程层级。
- 不采用：让用户提前准备所有动作资产后才能生成视频。
- 保留但降级：`Motion Contract` / `Interaction Pack` 可作为内部推理或未来增强术语，但不应暴露为导演工作台的新前置步骤。
- 新视频生成口径：标准角色资产先进入九格/首帧；视频阶段消费已验收九格或首帧 + 动作台词 + 镜头顺序，不再声称“官方定妆包已启用”即可保真。
- 2026-04-28 后续口径更新：九格分镜已能承载当前动作语义，缺动作资产不再显示为用户可见风险、下一步或额外准备层级；动作表现直接由镜头描述、网格分镜和真实产物人工验收判断。
- 新增纠偏：上述口径不能降低 artifact 成功标准。只要视频角色重设计，结果就是失败，不得用“流程语义保持”包装成优化。
- 新增默认方案：在现有九格分镜和首帧/关键帧内补 `Video Identity Anchor Gate`，不新增工作台层级；只有 approved 九格/首帧才能进入真实 video acceptance pass 路径。
- 新增调研默认方案：保持主流程不变，但 research-only 层允许大胆尝试参数、prompt、参考图组合、模型/provider、分段短视频和极静态镜头；真实视频没有达到九宫格分镜级 `pass` 前不得迁移产品代码。

## 待验证问题

- 视频 provider 是否支持额外 reference pack 输入；当前代码表面上只传 `startImage` 和 `endImage`，实现前不能假设模型支持多图 reference。
- 当前 `startImage` 在网格分镜模式下是否一定来自包含官方角色的九宫格，还是可能来自旧关键帧或非官方图。
- `buildVideoOfficialCastingPrompt()` 当前 guardrail 是否足够表达“宁可动作简单，不重设计角色”。
- `contractPolicy` 是否能准确记录 identity anchor status：已发送已验收九格/首帧、仅 prompt 约束、或缺失。
- product-equivalent video runner 是否已经具备真实视频 artifact 写入能力；如果没有，阶段 5 要先补 runner 或记录 blocked。
- 当前 provider 在只给 start image + prompt 的情况下，是否有能力保持非人类/吉祥物角色身份。现有 artifact 说明至少当前配置不可靠。
- 是否需要把视频生成从“角色包 prompt 可直接约束”降级为“必须先有已验收 start keyframe / storyboard grid，且生成后默认 pending-review，失败必须阻断 downstream”。
- 是否需要进一步降低视频动作复杂度、改用更近景/更静态的 approved 首帧，或切换支持更强 image-to-video identity preservation 的 provider/model；当前 provider 对非人类 mascot 身份保真仍不可靠。
- 新 research matrix 是否应先从 target pack + panel-level start frame 开始，还是优先跨模型/provider 跑最强组合；进入脚本实现前需要通过 Implementation Gate 固定第一轮矩阵。
- 当前最终森林溪流木桥九宫格是否已经能从产品导出为本地 artifact path/hash；如果只能看到聊天截图或 UI 截图，仍不能作为 provider target pack 输入。
- 当前 provider gateway 的 `llm/` 或 `Apiflow/` 前缀模型是否也能走 `/v1/videos`，仍需真实 run 验证；默认矩阵先只使用无前缀且 provider-listed 的视频模型名。
- 2026-05-03 v3 Phase alpha-doc 已补齐：
  - 两份用户 v3 source docs 已从 `/Users/zzh/Downloads/` 纳入 `docs/plans/video-generation-official-pack-continuity/`。
  - `character-asset-matrix-v1.json` 定义 Layer A 角色资产生成与人工 verdict gate。
  - `storyboard-grid-matrix-v1.json` 定义 Layer B-W 九宫格分镜生成与人工 verdict gate。
  - `keyframe-pair-matrix-v1.json` 定义 Layer B-Y 首尾帧对生成与人工 verdict gate。
  - `video-quality-research-matrix-v3-tripath.json` 定义 Layer C 的 W/Y/X 三路径视频对照，但只作为 research-only 计划输入。
- v3 W/Y/X 口径：
  - W：九宫格分镜驱动，验证 Seedance 2.0 多镜头叙事能力。
  - Y：首尾帧插值，验证单镜头身份硬保真。
  - X：全能参考 naive / tagged / single 三档对照，用于定位 v1 失败机制 H1/H2/H3/H4。
- 旧 `artifacts-video-quality-research/runs-v3` 不再作为下一步验收对象；它们只作为入口 C 失败证据归档。
- 当前 Product Gate 仍为 closed：Phase alpha-doc 完成只说明调研输入已定义，不代表任何模型或路径已经通过真实视频验收。
- Phase alpha-run 前仍需确认：
  - 是否使用直接 Seedance 官方 API key，还是按当前 Xima gateway 可用模型执行。
  - 真实额度是否允许消耗。
  - `role=first_frame / last_frame` 在实际请求 route 中是否被 provider 接收并写入 manifest。
  - `target-pack-v1/target-manifest.json` 中 `sourceReviewStatus = pending-review` 是否需要先补人工 baseline verdict。
- 2026-05-03 Phase alpha-run 结果：
  - Layer A primary `doubao-seedream-4-5-251128` 生成了 6 张资产，但人工视觉 verdict 为 `fail`。
  - 失败原因不是轻微质量问题，而是身份重设计：`asset-pose-peek.png` 变成带角长耳动物，`asset-pose-rest.png` 变成人类，其余部分姿态也出现猫化漂移。
  - Layer A fallback `doubao-seedream-5-0-260128` 全部返回 HTTP 403，无法形成第二套可验收资产。
  - Layer B-W/B-Y 按 gate blocked，不能消费 failed Layer A。
  - Layer C W/Y blocked；X naive/tagged blocked 于当前 Apiflow JSON route 不支持多图/角色 assignment；X single 两次创建任务均 HTTP 502。
  - 因此 v3 alpha 没有任何可进入 Phase beta 或产品迁移的 pass 证据。
  - 新增 provider/protocol 事实：当前已验证路径不能把 `omni_reference` 多图和 `@图N` assignment 当成真实视频输入证据；如果继续做 X naive/tagged，必须先确认 provider 的多图 schema。
- 2026-05-03 进度复核：
  - `target-pack-v1/target-storyboard.png` 和 `official-turnaround.png` 视觉上仍是比 generated Layer A 更可靠的身份基线候选，但 `target-manifest.json` 仍记录 `sourceReviewStatus = pending-review`。
  - 下一步不能直接改 Phase alpha verdict 或进入 beta；如果要继续推进，应单独开 `alpha-prime` research path，用独立 matrix/verdict 记录“采用现有 target pack 作为 Layer A 替代基线”的假设。
  - 原 Phase alpha 失败资产必须保留为失败证据，不得被后续脚本默认当成 `pass` 资产目录。
- 2026-05-03 alpha-prime matrix 已定义：
  - `video-quality-research-matrix-v3-alpha-prime.json` 只引用 `target-pack-v1` 的 `target-storyboard.png`、`target-panel-01.png` 和 `official-turnaround.png`。
  - W/Y/X 三个候选都要求 `requiresVerdict = targetPackBaseline`，缺 verdict 时 dry-run 全部 blocked。
  - 这只是研究路径定义，不是 `target-pack-v1` 已验收通过。
- 2026-05-03 `targetPackBaseline` verdict 已写入：
  - verdict 为受限 `pass`，只表示 `target-pack-v1` 可作为 alpha-prime 输入基线。
  - 不代表视频通过、不代表 W 九宫格 storyboard 通过、不允许进入 Phase beta。
  - 已记录已知限制：`target-storyboard.png` 中有一格没有清晰可见小兽，后续 W run 必须按视频抽帧重新人工验收。
  - verdict 写入 ignored artifact path：`artifacts-keyframe-pivot/phase-alpha-prime/target-pack-baseline-verdict.json`；长期事实已在本文件和 `progress.md` 记录。
- 2026-05-03 alpha-prime X single provider route probe：
  - `alpha-prime-X-panel01-single-route-probe-v1` 使用 `Apiflow/doubao-seedance-2-0-260128`、单张 `first_frame`、`targetPackBaseline = pass`。
  - `/v1/videos` create 阶段返回 `HTTP 502 Bad Gateway`，没有 task id，没有视频 artifact。
  - 已写入 Layer C `manual-verdict.json` 为 `blocked`；这是 provider route availability blocker，不是视觉连续性 verdict。
  - 因此 Apiflow single-frame route 仍不能作为 alpha-prime 下一阶段入口。
- 2026-05-03 alpha-prime Y first/last provider route probe：
  - `alpha-prime-Y-panel01-static-same-frame-v1` 使用 `doubao-seedance-1-5-pro-251215`、同一张 `target-panel-01.png` 作为 `first_frame` 和 `last_frame`。
  - 本地 request manifest 中 `first_frame` / `last_frame` roles 都存在。
  - `/v1/videos` create 阶段返回 `HTTP 503 model_not_found / No available channel for model doubao-seedance-1-5-pro-251215 under group default`。
  - 没有 task id，没有视频 artifact，不能验证 provider 是否接受 first/last roles。
  - 已写入 Layer C `manual-verdict.json` 为 `blocked`；这是 provider/model availability blocker，不是视觉连续性 verdict。
- 2026-05-03 alpha-prime X fast provider route probe：
  - 重新查询当前 Xima `/v1/models` 返回 18 个模型，video-like 只剩 `Apiflow/doubao-seedance-2-0-260128` 和 `Apiflow/doubao-seedance-2-0-fast-260128`。
  - 已将 `alpha-prime-X-panel01-single-fast-route-probe-v1` 加入 alpha-prime matrix，使用 provider-listed `Apiflow/doubao-seedance-2-0-fast-260128`、单张 `target-panel-01.png` 作为 `first_frame`。
  - `/v1/videos` create 阶段仍返回 `HTTP 502 Bad Gateway`，没有 task id，没有视频 artifact。
  - 已写入 Layer C `manual-verdict.json` 为 `blocked`；这是 provider route availability blocker，不是视觉连续性 verdict。
  - 当时没有已验证可创建任务的 Xima video route/model；Product Gate 继续关闭，不应继续跑 W 或进入 Phase beta。后续渠道恢复后已补跑 X single 和 W storyboard，结论从 route blocked 转为 visual fail。
- 2026-05-04 alpha-prime provider retest：
  - 用户说明此前渠道已恢复后，重新查询 `/v1/models`，video-like models 仍为 `Apiflow/doubao-seedance-2-0-260128` 和 `Apiflow/doubao-seedance-2-0-fast-260128`。
  - `alpha-prime-X-panel01-single-route-probe-v1` 本次成功创建 task 并完成 MP4，说明 regular route 已从 create-stage 502 恢复。
  - regular 视觉 verdict 为 `fail`：contact sheet 显示桌面/机械物体场景，完全没有 Xiaoshou，也没有森林溪流木桥目标构图。
  - `alpha-prime-X-panel01-single-fast-route-probe-v1` 本次成功创建 task 并完成 MP4，说明 fast route 也已从 create-stage 502 恢复。
  - fast 视觉 verdict 为 `fail`：contact sheet 显示白色兔子室内画面，丢失薄荷绿色小兽、绿眼、森林溪流木桥、雏菊、金耳环和粉色爪垫等定妆特征。
  - blocker 类型已从 provider route availability 转为 visual continuity failure；Product Gate 仍为 closed。
- 2026-05-06 alpha-prime W storyboard retest：
  - `alpha-prime-W-target-storyboard-seedance20-v1` 使用 `target-storyboard.png` 作为单张 `storyboard_sequence` 输入，请求 `15s`。
  - 真实 provider run 成功创建 task、完成 MP4，并生成 standard review frames、boundary frames、contact sheet 和 boundary contact sheet。
  - MP4 artifact hash：`67c50166f0d23665625455d259a6bb74c01bb6493b032d22470f7810d79a0d92`。
  - 初始记录的 `partial` verdict 已按人工复核纠正为 `fail`：角色已经变了，不再是同一个已批准 Xiaoshou；任何角色身份重设计都直接判定产品失败。
  - 附加失败点：请求 `15s`，实际 MP4 duration 约 `5.06s`；boundary frames 显示只有少量重复构图，没有形成九宫格的 9 个连续镜头。
  - Product Gate 仍为 closed，Phase beta 仍不允许。
- 2026-05-06 alpha-prime W storyboard fast retest：
  - `alpha-prime-W-target-storyboard-seedance20-fast-v1` 使用同一 `target-storyboard.png` 作为单张 `storyboard_sequence` 输入，请求 `15s`，模型切换为 `Apiflow/doubao-seedance-2-0-fast-260128`。
  - 真实 provider run 成功创建 task、完成 MP4，并生成 standard review frames、boundary frames、contact sheet 和 boundary contact sheet。
  - MP4 artifact hash：`d1a2e927ff27d55481d55e4029fe2f62c8261ab51225d5b1440febaf3a0f7c1a`。
  - Layer C verdict 为 `fail`：虽然比 regular W 更接近目标色系和森林溪流场景，但 Xiaoshou 被重设计成正坐的通用毛绒娃娃，脸、身体比例和奶油色肚皮都偏离 approved storyboard identity。
  - 附加失败点：请求 `15s`，实际 MP4 duration 约 `5.062s`；boundary frames 只有少量重复构图，没有形成九格九镜头。
  - 当前两个 provider-listed Apiflow Seedance 2.0 model 在 W storyboard path 上均失败；继续堆同一路径 prompt 不是默认下一步。
- 2026-05-06 alpha-prime Y first/last Apiflow fast retest：
  - `alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1` 使用 `target-panel-08.png` 作为 `first_frame`、`target-panel-09.png` 作为 `last_frame`，请求 `5s`，模型为 `Apiflow/doubao-seedance-2-0-fast-260128`。
  - 本轮不是单张 `input_reference` fallback；request manifest 记录 provider payload 为 `apiflow_first_last_json`，发送字段为 `first_frame` 和 `last_frame`。
  - 真实 provider run 成功创建 task、完成 MP4，并生成 standard review frames 和 contact sheet。
  - MP4 artifact hash：`6249d2bc1d57c3d232de8f5acd736bab0eff2744c7de7b3f82d1f31c3d1626bd`。
  - 用户复核后 Layer C verdict 已纠正为 `fail`：该结果完全不可用，不是同一个 Xiaoshou；场景/色彩改善不影响验收结论。
  - 失败原因：角色身份被重设计，脸部结构和身体比例不符合 approved nine-grid role，首末帧构图也不严格贴合 panel 08/09。
  - 成功创建 first/last route 只能证明 gateway 接收请求体，不能证明该模型能保持角色身份。
  - Product Gate 仍为 closed，Phase beta 仍不允许。
- 2026-05-06 alpha-prime Y same-frame Apiflow fast litmus：
  - 已新增 `video-continuity-result-recovery-strategy-v4.md`，明确 same-frame first/last 是当前 route 的身份保真分水岭。
  - `alpha-prime-Y-panel08-same-frame-apiflow-fast-v1` 使用同一张 `target-panel-08.png` 同时作为 `first_frame` 和 `last_frame`，请求 `5s`，模型为 `Apiflow/doubao-seedance-2-0-fast-260128`。
  - request manifest 记录 provider payload 为 `apiflow_first_last_json`，发送字段为 `first_frame` 和 `last_frame`，两者 hash 完全相同：`c4e10a5f9293d804d90272b0434d527511124a4aa8439eeef4cbbe482a322296`。
  - 真实 provider run 成功创建 task、完成 MP4，并生成 standard review frames 和 contact sheet。
  - MP4 artifact hash：`82c84fb9e9aada1d48b7b8af5f63d99251978e94639656d1179bf79f45b394c2`。
  - Layer C verdict 为 `fail`：即使没有动作压力，模型仍把 Xiaoshou 重画成另一个猫化/通用毛绒角色，脸、身体比例、姿态和构图都变化。
  - 该结果证明当前 Apiflow Seedance first/last route 不能保住 approved nine-grid Xiaoshou 身份；默认下一步应停止在该 route 上堆 prompt，改为验证有明确 identity lock 的真实视频 provider route。
- 2026-05-06 deterministic 2D panel08 proof 被用户否决：
  - 新增 research-only 工具 `scripts/research-build-deterministic-2d-video.mjs`，使用 Playwright canvas + MediaRecorder，从 approved source image 生成确定性 whole-frame camera push 视频。
  - `deterministic-2d-panel08-v1` 输入与 same-frame litmus 相同：`target-panel-08.png`，sha256 为 `c4e10a5f9293d804d90272b0434d527511124a4aa8439eeef4cbbe482a322296`。
  - 输出 MP4：`docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/deterministic-2d-panel08-v1/deterministic-2d-panel08-v1.mp4`，sha256 为 `57d0776551e1ee538492942727403c9639e281fc660f4e01209af9a03d3f0ed0`。
  - 已生成 review frames、contact sheet 和 Layer C manual verdict。
  - 该 scoped `pass` 已被产品目标纠偏否决：它没有调用视频模型，不属于真实视频生成路线，不能算有效进展。
  - 已删除 `scripts/research-build-deterministic-2d-video.mjs` 和 `tests/researchDeterministic2dVideo.test.mjs`，后续不再沿 canvas / pixel-reuse 替代视频推进。
  - 新默认方向：只验证真实 video model / provider route / identity-lock video route；任何非模型像素复用产物都不能作为目标方案。
- 2026-05-06 Seedance 官方文档调研和 Volc gateway same-frame probe：
  - 官方文档确认 Seedance 2.0 视频生成推荐使用 `contents/generations/tasks` 异步任务 API，而不是当前本地 `/v1/videos` gateway 简化接口。
  - 官方首尾帧 payload 是 `content[]` 内的 `image_url` item，并通过 `role: "first_frame"` / `role: "last_frame"` 标记；`prompt` 应映射到 `content[].text`。
  - 官方确认请求字段包括 `duration`、`resolution`、`ratio`、`seed`、`camera_fixed`、`watermark`、`callback_url`、`return_last_frame`；`fps` 作为请求字段未确认。
  - 本轮没有可用的 Seedance 官方 API key，因此无法实测官方任务 API；只用已有 `ANTSK_API_KEY` / `XIMA_API_KEY` 跑当前 gateway route。
  - `volc-official-Y-panel08-same-frame-seedance20-v1` 使用同一张 `target-panel-08.png` 同时作为 `first_frame` 和 `last_frame`，请求 `5s`，模型为 `doubao-seedance-2-0`。
  - `/v1/videos` gateway 成功创建任务并完成 MP4，返回模型为 `doubao-seedance-2-0-260128`，artifact hash 为 `3ffd89fda4ddd27926d467f0824ed2bb2400cbc0644c55a0b03a500d5e125471`。
  - Layer C verdict 为 `fail`：输出将 Xiaoshou 重设计成正坐的通用浅蓝/白色毛绒猫化角色，丢失 approved panel08 的石头后露头构图、脸部结构、身体比例、雏菊和金耳环。
  - 该结果与前一个 Apiflow same-frame 失败互相印证：首尾帧字段被发送和任务完成，只证明 route 可调用，不能证明角色身份可被保住。
  - 当前 Product Gate 继续 `closed`；默认下一步是等待 Seedance 官方凭据后实现并实测官方 research-only route，而不是继续把 `/v1/videos` 当官方 Seedance route。

## 风险

- 只解除 blocker 而不强化输入图和 prompt，会把漂移风险转移到人工验收后才暴露。
- 如果 `startImage` 本身已经漂移，视频模型会沿着错误首帧继续生成；因此阶段 5 必须同时验收 storyboard/keyframe。
- 如果继续显示缺动作资产风险，创作者会误以为还需要新增动作资产层级；当前口径改为不展示该路径，只保留真实产物人工验收。
- 旧测试大量使用 source scan，后续实现需要补行为断言，避免只改字符串通过。
- 最大风险已经发生：prompt guardrail 和“官方定妆包已启用”UI 给了用户身份锁定错觉，但真实视频完全重设计角色。该文案应被替换为身份锚点状态。
- 如果继续在这个路径上叠加 prompt，会继续产生看似有工程进展、产品结果为 0 的循环。
- 如果 research script 不强制生成 review frames 和 manual verdict，后续仍会把局部改善误读成通过；因此 matrix runner 必须把 artifact、抽帧、verdict 绑定在同一 run 目录。

## 错误与处理

| 问题 | 处理 |
| --- | --- |
| 旧 `stage-contract-product-solution` 把动作资产缺失定义为 video blocker。 | `35351fc` 已解除 blocker，并移除用户可见缺动作资产路径；不再保留 `non-blocking risk` 作为产品提示。 |
| 旧 pending todo 分散在 OpenSpec tasks 中，容易与新方向混在一起。 | 本计划阶段 5 统一承接人工 verdict 和真实 artifact 验收。 |
| 首轮只创建了 `docs/plans`，没有满足 workflow 中新的 OpenSpec change 要求。 | 已补充 `openspec/changes/video-generation-official-pack-continuity/`，将本次作为新迭代承接。 |
| 视频 artifact 中小兽完全变样。 | 记录为 `fail: identity drift`；前一轮工程验证不能算产品验收；后续必须先重审身份锚点策略。 |
| `video-generation-official-pack-continuity` tasks 中 `Final Verification` 被误读为 video 升级完成。 | 已改为 `Engineering Verification Only`，并新增 `Task 6: Core Identity Anchor Gate And Real Acceptance` 与 `core-problem-and-real-acceptance-plan.md`。 |
| approved start frame 已作为 provider sent reference 进入真实 runner，但视频仍漂移。 | `artifacts-video-acceptance-v3` 记录为 `manualVerdict: fail`，下一步应重审 provider/model 和输入策略，不得把 `identityReference: sent` 当成产品 pass。 |
| `pass-for-research` 容易被误读为产品问题已解决。 | 已降级为 `research-insufficient / fail-for-product`，并新增质量优先调研方案；下一步必须以九宫格分镜级人工 `pass` 为准。 |
| v1 真实 provider 矩阵用了旧蓝底 storyboard/start frame，偏离用户最终目标图。 | 已将 v1 标记为 no final-target pass，新增 `video-quality-research-matrix-final-target-v2.json` 和 `build-video-target-pack.mjs`，后续必须先构建最终 target pack。 |
| v3 Phase alpha 的 generated Layer A 失败后，容易为了继续跑 W/Y 而复用失败资产或直接跳过 Layer A gate。 | 保持 Phase alpha stopped；下一步只能在独立 `alpha-prime` 路径中评估 `target-pack-v1` / `official-turnaround.png` 作为替代 Layer A 基线。 |
| alpha-prime matrix 存在后，容易被误读为 baseline 已经通过。 | matrix 默认 blocked by missing `targetPackBaseline` verdict；没有人工 pass 前不能调用 provider 或进入 beta。 |
| `targetPackBaseline` 受限 pass 容易被误读为 W/video pass。 | verdict reason 明确限定 scope：只解锁 alpha-prime 输入基线；视频 pass 仍必须有真实 provider artifact、抽帧、contact sheet 和人工 verdict。 |
| alpha-prime X single dry-run ready 容易被误读为 provider 可用。 | 真实 create 仍返回 HTTP 502；dry-run 只证明本地输入和 gate 通过，不能证明 provider route 可用。 |
| alpha-prime Y first/last dry-run ready 容易被误读为 first/last roles 已被 provider 接收。 | 真实 create 返回 HTTP 503 `model_not_found`，任务创建前失败；不能验证 provider role acceptance。 |
| `/v1/models` 返回 provider-listed fast video model 容易被误读为 `/v1/videos` 可用。 | `Apiflow/doubao-seedance-2-0-fast-260128` 单帧真实 create 仍返回 HTTP 502；模型列表存在不等于可创建视频任务。 |
| provider route 恢复容易被误读为 video continuity 恢复。 | 2026-05-04 retest 中两个 Apiflow route 都能生成 MP4，但 regular 输出无关机械桌面场景，fast 输出白兔室内场景；真实 artifact 仍为视觉失败。 |
| W storyboard route 的表面改善容易被误读为可接受。 | 2026-05-06 W retest 经人工复核为 `fail`：角色已经变了，不是同一个 Xiaoshou；同时实际只有约 5.06 秒，且没有九宫格九镜头顺序。 |
| W fast route 的更接近画风容易被误读为可进入 beta。 | 2026-05-06 W fast retest 仍为 `fail`：角色被重设计成通用正坐毛绒娃娃，且实际约 5.062 秒、没有九格九镜头顺序。 |
| Y first/last 的场景/色彩改善容易被误读为角色可接受。 | 2026-05-06 Y panel08->09 first/last 经用户复核为 `fail`：完全不可用，不是同一个角色；任何身份重设计都不能进入 beta。 |
| same-frame first/last 创建成功容易被误读为 route 可用。 | 2026-05-06 same-frame litmus 经真实 artifact 验证为 `fail`：同一张 panel 08 做首尾帧仍重画角色；当前 Apiflow Seedance route 不能继续作为拿结果默认路径。 |
| deterministic 2D proof 偏离目标。 | 用户已明确否决：它没有调用视频模型，不能算视频生成路线尝试；已从后续方向中移除，只保留为一次 out-of-scope 记录。 |
| `/v1/videos` 容易被误读为 Seedance 2.0 官方 route。 | 官方文档确认推荐 `contents/generations/tasks`；本轮 `/v1/videos` 只能作为 gateway 实验。即使 `volc-official-Y-panel08-same-frame-seedance20-v1` 创建成功，视觉 verdict 仍为 `fail`，不能迁移产品。 |
