# 九宫格分镜与官方定妆包语义纠偏进度

## 2026-04-28

### 已完成

- 根据用户要求，先整理文档，不进入实现。
- 已创建 OpenSpec change：
  - `openspec/changes/storyboard-official-pack-semantic-correction/proposal.md`
  - `openspec/changes/storyboard-official-pack-semantic-correction/design.md`
  - `openspec/changes/storyboard-official-pack-semantic-correction/tasks.md`
  - `openspec/changes/storyboard-official-pack-semantic-correction/specs/stage-contract/spec.md`
- 已创建 docs/plans 记录：
  - `docs/plans/storyboard-official-pack-semantic-correction/task_plan.md`
  - `docs/plans/storyboard-official-pack-semantic-correction/findings.md`
  - `docs/plans/storyboard-official-pack-semantic-correction/progress.md`

### 当前结论

- 官方定妆包应作为 identity authority，不应作为正式 storyboard renderer。
- 当前 `generateAssetLockedStoryboardImage()` 默认路径会导致九宫格图像丢失动作、场景和构图语义。
- 推荐方案是正式九宫格默认走模型渲染路径，official pack 作为高优先级参考和 prompt guardrail。
- 2026-04-28 纠偏：storyboard canvas asset-lock 路径不再降级保留为 placeholder / diagnostic / fallback；既然方案被推翻，storyboard 维度旧代码和正式 runner 入口应清除。
- 新方案进入实现前必须先完成 feasibility investigation：provider payload、reference 预算、prompt 优先级、generation audit、acceptance runner parity。

### 待补可行性调研

- 验证 `generateNineGridImage()` 到 `generateImage()` 的 provider payload 是否真实携带 reference images、negative prompt、aspect ratio 和 reference pack metadata。
- 验证 official pack 多图不会挤掉 scene/action/prop anchors；如会挤掉，需要先设计 storyboard-specific reference selection。
- 修正 official storyboard lock prompt，避免把 scene/action/camera 语义降级成可忽略信息。
- 修改正式 acceptance runner，避免默认或 pass 路径继续使用 `asset-lock` storyboard mode。

### 2026-04-28 Feasibility Verdict

- Verdict：`needs smaller scope`。
- 可用基础：`generateNineGridImage()` 已把 reference images、negative prompt、aspect ratio 和 referencePackType 传入 `generateImage()`；默认 Gemini image path 对 data URL references 使用 `inlineData`；OpenAI-compatible path 对 references 使用 multipart `image[]`。
- 阻断点 1：official storyboard lock prompt 当前把 scene/action/camera/grid composition 降级到 identity 后面，可能导致“角色像但分镜语义缺失”。
- 阻断点 2：official pack 多图可能吃满 5 张 reference 预算，挤掉 scene/action/prop anchors。
- 阻断点 3：acceptance runner 默认仍是 `storyboardCharacterMode: 'asset-lock'`，和产品目标路径不一致。
- 下一步：先用 failing tests 锁定 prompt priority、storyboard-specific reference selection、runner 默认 model path，再进入产品代码改动。

### 验证

- 2026-04-28 实现轮已获用户授权进入代码实现。
- RED：`node --test tests/stageDirectorCharacterConsistency.test.ts` 先失败，覆盖 storyboard reference selection 缺口、StageDirector 仍调用 `generateAssetLockedStoryboardImage()`、prompt priority 仍压低 scene/action/camera、runner 仍默认 `asset-lock`。
- 已新增 storyboard-specific reference selection：official lock 场景下优先保留 1 张 official identity anchor，同时保留 scene anchor、approved action asset 和关键 prop；被挤出的引用继续进入 dropped references/audit。
- 已修正 official storyboard lock prompt：identity 是硬约束，但 scene/action/camera/grid composition 也是正式 storyboard 必达条件，不允许通过忽略 panel action 或 scene anchors 来保身份。
- 已将 `components/StageDirector/index.tsx` 正式九宫格路径固定为 `renderer: 'model'` 和 `generateNineGridImage()`；删除 storyboard 维度 `generateAssetLockedStoryboardImage()` 调用、import 和 fallback policy。
- 已将 `scripts/accept-character-casting-storyboard.mjs` 正式 storyboard runner 默认改为 `storyboardCharacterMode: 'redraw'`，删除 storyboard `asset-lock` pass 路径；keyframe asset-lock fallback 保持不扩大。
- 已移除 browser/node asset-lock service 的 storyboard export，保留 keyframe export。
- 真实 runner 上游发现：
  - `artifacts-model-storyboard-env-v1`：默认 `gpt-5.4` chat config 生成不完整，未进入 pack/storyboard。
  - `artifacts-model-storyboard-env-v2`：`gemini-3.1-pro-preview` chat config 仍不完整，未进入 pack/storyboard。
  - 已给 runner 增加受控 source-derived fallback：仅在 source image 是多视角宽图且 chat config 不完整时，使用明确的小兽 fixture identity anchors 继续 source-derived official pack；manifest 记录 fallback reason，不写成 pass。
  - `artifacts-model-storyboard-env-v3`：进入 model-rendered storyboard，但 `gemini-3-pro-image-preview` image path 在上传参考图后 `fetch failed` / socket closed。
  - `artifacts-model-storyboard-env-v4`：`gpt-image-1-mini` image path 返回 `No available channel`。
  - `artifacts-model-storyboard-env-v5`：`xima-doubao-seedream-5-0-260128` 成功生成 model-rendered storyboard artifact。
- 真实 artifact：
  - Pack：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-model-storyboard-env-v5/official-pack/turnaroundSheet.png`
  - Storyboard：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-model-storyboard-env-v5/01-shot-1-storyboard.png`
  - Manifest：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-model-storyboard-env-v5/manifest.json`
- 人工验收结论修正：`fail`，分类 `identity drift + storyboard semantics missing + artifact contamination`。
  - 该图即使按贴图/定妆展示标准也不合格：角色被重画成更标准猫型玩偶，偏离原始小兽低矮团子体。
  - 分镜语义失败：9 格几乎是角色定妆展示图，没有溪流、水花、旧木桥、巨树、冲入浅溪、滑倒、叉腰、走向桥等动作/场景推进。
  - 额外问题：右下 panel 有可见水印/文字，违反 no-text rule。
- 2026-04-28 深层修复轮：
  - Runner 默认 `scenePropAcceptance: true`，并通过 `buildNineGridImageRequest()` + `prepareStoryboardImageGenerationRequest()` 复用产品正式 storyboard request / audit 路径。
  - Storyboard reference selection 在 official lock 下优先选择 official source identity anchor + scene anchor + key props，不再优先把 3x3 turnaround sheet 当作第一参考。
  - Provider transport 改为 fail-fast：如果请求选择了 5 张 reference，但只有部分 reference 能实际转成 provider multipart files，直接 blocked，不允许静默少图生成。
  - `artifacts-deep-fix-v6`：真实 runner 走到 model renderer，但 blocked 于 reference transport：`Some reference images could not be attached to the provider request (1/5)`。
  - Blocker 根因：当前项目里的 scene/prop reference URL 是过期 signed TOS URL；只有本地 official source image 能上传，`scene_01`、`prop_01`、`prop_02`、`prop_03` 被 provider 传输层跳过。
  - Manifest：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-deep-fix-v6/manifest.json`
  - Report：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-deep-fix-v6/report.md`
  - Product Path Evidence 已不再列出 storyboard asset-lock service；仅 `--keyframe-acceptance` 时才记录 keyframe asset-lock 相关服务。
  - 结论：runner 和产品路径已对齐；本轮验收为 `manualVerdict: blocked`，不能记录为 pass。下一步必须刷新或重新上传 scene/prop references 后重跑。
- Targeted tests：`node --test tests/characterCastingAcceptanceFixture.test.ts tests/nineGridImageRequest.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts` 通过，51 tests pass。
- `npm run check:utf8`：通过，UTF-8 guardrail checked 599 files。
- `npm run build`：通过；build 内部再次执行 `npm run check:utf8` 并通过。Vite 保留现有 chunk-size warning。

## 2026-05-07

### 验收反馈记录

- 用户反馈：九宫格验收时，当前结果整体接近可用，实际只有单个 panel 不符合要求。
- 当前产品缺口：九宫预览只能整组重新生成图片或重新生成描述，无法针对选中的单个 panel 单独修改、重生成并回填。
- 影响：用户为了修一个失败 panel，需要重跑整个九宫，可能破坏另外 8 个已经通过的 panel，同时增加生成成本和验收时间。
- 后续默认建议：把该问题作为独立 `single-panel repair / selected-panel regeneration` 能力设计，不与本轮九宫生成质量验收混为一谈。

### 当前阶段判断

- 本轮仅记录问题，不进入产品代码实现。
- 后续实现前仍需重新通过 Implementation Gate：明确最小边界、不会做什么、预计修改文件、成功/失败标准、验证命令，并等待用户明确允许改代码。

### Provider Request 对比方案固化

- 用户要求固化“发送给 Xima AI 的 API 参数如何真正发送过去，以及后续如何与官方 API 对比”的优化方案。
- 已在 `findings.md` 记录当前图片链路：
  - `StageDirector -> buildNineGridImageRequest -> prepareStoryboardImageGenerationRequest -> generateNineGridImage -> generateImage -> Xima image endpoint`
  - `gemini-3-pro-image-preview` 走 Gemini `generateContent` JSON 协议。
  - 本地开发环境会先请求 `/api/model-proxy`，再转发到 `https://rebuild.xima.ai/v1beta/models/gemini-3-pro-image-preview:generateContent`。
- 已记录真实 body shape：
  - `contents[0].parts[0].text = finalPrompt`
  - 后续 `parts[].inlineData` 承载 selected reference images。
  - `generationConfig.responseModalities = ["TEXT", "IMAGE"]`
  - `generationConfig.imageConfig.aspectRatio`
- 已记录不会独立发送的字段：
  - `referencePackType`
  - `outputMode`
  - `panelCount`
  - `sourceAssetId`
  - `authority`
  - `reviewStatus`
  - `officialPackRole`
  - `dropReason`
  - `negativePrompt`
- 已记录最新审计中的关键事实：
  - 实际 sent references 为 official source、scene、3 个 prop。
  - `char_1:turnaround` 和 official turnaround sheet 在产品侧 reference budget 阶段已经被丢弃，并未进入 Xima provider request。
  - 当前问题首先是产品侧 reference selection / 可观测性问题，然后才需要对比 Xima 是否继续丢参数。
- 已在 `task_plan.md` 追加后续任务：
  - `Task 6: Provider Request Manifest`
  - `Task 7: Reference Budget Policy`
  - `Task 8: UI 验收状态拆分`
  - `Task 9: Selected Panel Repair`
  - `Task 10: Panel-First Generation Long-Term Path`
- 当前阶段仍是文档固化；没有进入产品代码实现。

### 真实角色九宫与单格处理方案补充

- 用户追问：把真实角色造型九宫发送给图片模型后，分镜是否就不会偏移。
- 已在 `findings.md` 固化结论：真实角色九宫 sent 只能降低身份漂移风险，不能保证分镜不偏移，也不能替代分镜语义验收。
- 已记录不能保证的原因：
  - provider request 没有为每张 `inlineData` 发送独立 role metadata。
  - 造型九宫可能被模型误解为定妆展示图或网格结构参考。
  - 整图 contact sheet 是高复杂度多目标任务，角色、场景、道具、动作、镜头和 layout 会互相竞争。
  - 角色文字描述如果与真实九宫冲突，会拉低身份稳定性。
  - 多 prop reference 可能抢占画面主语。
  - prompt 会压缩，negative prompt 也不是独立 provider 参数。
  - Xima / upstream 对多图 `inlineData` 的真实处理仍需 provider request manifest 和官方 API 对比。
- 已固化默认产品策略：
  - `真实角色九宫必须 sent`
  - `分镜生成仍为 pending semantic review`
  - `按 panel 验收 identity / action / camera / scene / prop`
  - `不合格 panel 进入 selected-panel repair`
- 已在 `task_plan.md` 补充：
  - Task 7 增加真实角色九宫 critical identity reference、旧 visualPrompt 冲突处理。
  - 新增 Task 7A：Turnaround Sent Acceptance Matrix。
  - 扩展 Task 9：生成后对某些不合适 panel 做单格处理、回填、重新计算整组验收状态并保留 repair history。
- 当前阶段仍为文档方案补充，没有进入产品代码实现。

### Direct Xima API Research

- 用户要求：在改产品能力之前，先单独 research，绕开产品端，直接调用 Xima API 生成九宫分镜，看真实角色造型九宫 sent 后是否能达到效果。
- 本轮仍是 research-only，没有修改产品代码。
- 已从最新导出项目提取本地可传输资产：
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/assets/character-turnaround.png`
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/assets/scene-1.png`
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/assets/prop-1-_.png`
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/assets/prop-3-_.png`
- 已记录 asset manifest：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/assets/asset-manifest.json`。
- Provider/model 探测：
  - `GET /v1/models` 当前 key 返回 18 个模型；相关图片模型包括 `gemini-2.5-flash-image`、`gemini-3-pro-image-preview`、`gemini-3.1-flash-image-preview`。
  - 当前 key/group 没有列出 Seedream image 模型；`doubao-seedream-5-0-260128` 直连 `/v1/images/edits` 返回 `HTTP 503 model_not_found`。
  - `gemini-3-pro-image-preview` direct `generateContent` 写入 request manifest 后数分钟无 HTTP response，本轮手动中止并记录为 transport evidence。
- 成功生成但人工失败的 run：
  - Run：`gemini-31-flash-turnaround-scene-v1`
  - Model：`gemini-3.1-flash-image-preview`
  - Endpoint：`/v1beta/models/gemini-3.1-flash-image-preview:generateContent`
  - References：`char_1:turnaround` + `scene_1`
  - Artifact：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-direct-xima-gemini-flash-turnaround-matrix/gemini-31-flash-turnaround-scene-v1/gemini-31-flash-turnaround-scene-v1.png`
  - Verdict：`fail_identity_body_shape_drift`
- 失败 / 阻断 run：
  - `gemini-31-flash-turnaround-scene-required-props-v1`：`char_1:turnaround + scene + prop_1 + prop_3` 触发 5 分钟 timeout。
  - `seedream-turnaround-scene-v1` 和 `seedream-turnaround-scene-required-props-v1`：当前 group 对 `doubao-seedream-5-0-260128` 无 available channel。
- 人工结论：
  - 成功图不是定妆展示图，确实生成了林间溪流/木桥 3x3 storyboard grid。
  - 用户指出最重要问题：相比 approved turnaround，小兽身体被拉长，变成更高、更直立的形体，不再是低矮球型/圆角团子。
  - 因此本次不应记录为 identity pass；`低矮球型/圆角团子轮廓` 是 critical identity constraint，身体比例漂移本身足以使九宫格失败。
  - 场景锚点、layout/no-text 明显优于旧失败样例，但这不能覆盖身份失败。
  - 但 panel action / camera / temporal progression 仍是 partial：近景爪子测试、top-down beat、far-side tension 没有稳定兑现，部分格子动作和构图重复。
  - 这证明“真实角色九宫 sent”值得进入产品 reference budget 修复，但还必须增加身体形状硬约束；不能作为整组 storyboard pass。
- 调研报告：
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-direct-xima-gemini-flash-turnaround-matrix/report.md`
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-direct-xima-gemini-flash-turnaround-matrix/manual-verdict.json`

### Body Shape Lock Direct API Research

- 用户纠偏：最重要的问题是身体形变。相比 approved turnaround，上一轮 direct API 成功图把小兽从低矮球型/圆角团子拉成更高、更直立的身体。
- 本轮继续 research-only，不改产品代码。
- 假设：上一轮身份失败不是因为 Xima 完全忽略 `turnaround`，而是在 3x3 storyboard/contact sheet 压力下，模型把“球型身体比例”当成软风格，必须把它提升为最高优先级 identity hard lock。
- 已执行 body-shape lock matrix：
  - `bodylock-grid-turnaround-scene-v1`：`char_1:turnaround + scene_1`，3x3 storyboard grid。
  - `bodylock-grid-turnaround-only-v1`：`char_1:turnaround`，无场景 identity/action grid。
  - `bodylock-single-panel-turnaround-scene-v1`：`char_1:turnaround + scene_1`，single panel。
- 结果：
  - `bodylock-grid-turnaround-scene-v1`：身体球型锁定明显改善，基本不再被拉成长身形；但分镜动作/镜头仍 partial，多个 panel 构图重复。
  - `bodylock-grid-turnaround-only-v1`：身份和球型身体保得最好，说明模型能读到并保留 body shape；但它不是 storyboard artifact。
  - `bodylock-single-panel-turnaround-scene-v1`：单格能保住球型和场景构图，动作清晰；但表面身份细节有漂移，例如粉爪、花和耳环可见性不足。
- 更新判断：
  - `turnaround sent` 本身不够。
  - `turnaround sent + body-shape hard lock` 可以显著降低身体拉长风险。
  - 3x3 contact sheet 仍会牺牲部分分镜语义和表面细节。
  - 产品端下一步不应大改全链路；应先做小步输入整改：critical turnaround sent、character-specific shape identity guard、provider request manifest、props budget，再保留 semantic review / selected-panel repair。
  - 纠偏：`低矮球型 / 圆角团子 / squat plush blob` 只能作为小兽这个角色的 guard 示例，产品能力必须依据每个角色的 approved reference / turnaround / identity profile 生成对应 shape guard。
- 用户补充：`identityShapeGuard` 必须允许用户修正，这是必要能力。
- 已固化产品判断：
  - 系统自动生成 guard 只作为初稿。
  - 用户必须能审阅、编辑、重新生成、确认和回滚 guard。
  - 用户确认/编辑版本优先于 auto-generated 版本。
  - 每次 storyboard 生成必须记录使用的 guard version。
  - repair / 人工验收反馈应能追加到 guard，生成新版本，供后续同角色分镜复用。
- 调研报告：
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-body-shape-lock-matrix/report.md`
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-direct-xima-storyboard-research/runs/2026-05-07-body-shape-lock-matrix/manual-verdict.json`

### Product Implementation: Guard Version + Provider Manifest

- 本轮已获用户授权进入实现，最小边界为：critical turnaround sent、character-specific `identityShapeGuard`、provider request manifest，不进入完整 selected-panel repair 或真实模型重跑。
- 已新增 `identityShapeGuard` schema/service 基础：
  - auto-generated guard 作为 `pending-review` 初稿，包含 `version`、`source`、`status`、`derivedFromAssetIds`、`mustPreserve`、`mustAvoid`。
  - 支持用户编辑、确认、重新生成、rollback、repair feedback 追加新版本；storyboard request 优先使用用户确认/编辑版本。
  - 小兽 fixture 生成低矮球型 / 圆角团子 / squat plush blob guard；其他角色 fixture 使用各自 approved reference 的轮廓和比例，不写死小兽文案。
- 已将 storyboard official lock 的 reference budget 调整为优先保留 official source + official turnaround sheet / critical shape identity，再保留 scene、action、必要 prop；pending prop 不再先于关键身份参考。
- 已在 storyboard image audit 中记录 sanitized provider request manifest：
  - Gemini route 记录 endpoint、apiFormat、model、aspectRatio、`partsLength`、inlineData part 的 field、digest、mime、sourceAssetId、critical identity 标记。
  - dropped references 不进入 provider body manifest。
  - dropped critical identity reference 会提升为 warning，并记录 `critical-identity-reference-dropped` constraint。
- 已在 StageDirector storyboard prompt prefix 中注入本次锁定的 `identityShapeGuardVersion/source/status/summary/mustPreserve/mustAvoid`，并在 generation audit / summary metadata 中保留 guard usage。
- 已在生成前审计面板增加 `Identity Shape Guard` 与 `Provider Request` 展示，不只依赖复制 JSON 查看。
- 本轮未完成：
  - 尚未记录真实 `generateImage()` 内部 deterministic / LLM prompt compression 的最终来源，只在 manifest 中保留 promptCompaction 字段；后续需要把 visualService 的最终 prompt compaction result 回传到 audit。
  - 尚未做用户可视化 guard 编辑器；本轮完成 schema/service 与 request 使用闭环，UI 编辑入口仍需后续任务承接。
- 当前验证：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts` 通过，48 tests pass。
  - `node --test tests/characterCastingAcceptanceFixture.test.ts tests/nineGridImageRequest.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts` 通过，65 tests pass。
  - `npm run check:utf8` 通过，UTF-8 guardrail checked 556 files。
  - `npm run build` 通过；Vite 保留现有 chunk-size warning。

### Product Real Model Acceptance: Guard Version v1

- 用户要求继续做真实模型验收；本轮使用产品正式 runner，不使用 mock / source scan 代替真实验收。
- Runner 修正：
  - 发现 `report.md` 的 `Provider Request` 汇总未展示 image audit 里的 provider request manifest。
  - 已补 `buildStageProviderRequestFromImageAudit()`，将 image generation audit 的 endpoint、inline image digest、guard summary 和 output hash 映射到 Stage Contract acceptance report。
  - RED/green：`node --test tests/characterCastingAcceptanceFixture.test.ts` 先失败于缺少 `buildStageProviderRequestFromImageAudit`，实现后通过。
- 最终真实验收目录：
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2/`
  - Report：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2/report.md`
  - Manifest：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2/manifest.json`
  - Storyboard artifact：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2/01-shot-1-storyboard.png`
  - Generation audit：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2/01-shot-1-generation-audit.json`
  - Manual verdict：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2/manual-verdict.json`
- 真实执行命令：

```bash
node scripts/accept-character-casting-storyboard.mjs \
  --project-json /Users/zzh/Downloads/bigbanana_project_sproj_moh9d7sy_2cxx_2026-05-07T07-49-48-338Z.json \
  --character-image /Users/zzh/Desktop/xiaoshou.png \
  --output-dir docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v2 \
  --limit 1 \
  --panel-count 9 \
  --image-model gemini-3.1-flash-image-preview \
  --pack-verdict pass \
  --pack-review-note "Using existing approved xiaoshou source-derived official pack for product-equivalent acceptance; real storyboard artifact still requires manual visual verdict."
```

- 真实模型路径：
  - Chat：`gpt-5.4`，用于角色 casting config 与九宫格 panel 拆分。
  - Image：`gemini-3.1-flash-image-preview`，endpoint `/v1beta/models/gemini-3.1-flash-image-preview:generateContent`。
  - Runner 运行结果：`generated_pending_human_review`，`report.md` 初始为 `manualVerdict: pending-review`。
  - 用户人工验收结果：`fail`，分类 `fail_identity_body_shape_drift`。
- Provider request manifest 结果：
  - Report 已记录 `outputHash: c1be17a19ee7905a2d80b826a8063dfb4ceaf006609091d0c14f6f6858df2d83`。
  - Provider body 有 5 个 `inlineData` image parts：
    - official source：`char_1:officialPack:pack-char_1-1778204851667:source`，`criticalIdentity: true`
    - official turnaround sheet：`char_1:officialPack:pack-char_1-1778204851667:0`，`criticalIdentity: true`
    - scene：`scene_1`
    - prop：`prop_1`
    - prop：`prop_2`
  - Dropped references 已保留：`prop_3`、`prop_4`、`prop_5`、`prop_6`、`char_1`、`char_1:canonical`。
  - `identityShapeGuard` 已锁定并记录：`characterId: char_1`、`version: 1`、`source: auto-generated`、`status: pending-review`。
- 工程验收结论：
  - 产品正式链路跑通：official source + turnaround sheet + scene + required props 真实进入 provider request；guard version 真实进入 prompt、audit、provider request manifest 和 report。
  - 不能记录为 pass：用户人工验收已明确失败，且 guard 仍是 `auto-generated / pending-review`。
- 用户人工失败结论：
  - 这次结果只是接近，不是通过。
  - 相比 `/Users/zzh/Desktop/xiaoshou.png` 原始角色，细节差别很大。
  - 最关键失败点：没有保持原始角色的低矮球型 / 圆角团子身体，生成结果出现“球形直立化”，更像站起来的竖向形体。
  - 这是 critical identity failure，不是轻微风格差异。
- 其他可观察问题：
  - 部分 panel 没有角色或角色退到不可验身份的远景/背影；第 1 和第 9 格基本是空场景桥面，第 6 格角色接近黑色背影/剪影，不能证明身份一致。
  - 分镜语义仍 partial：动作递进和镜头差异存在，但部分格子重复旧木桥 establish shot，paw test / bridge edge tension 没有稳定覆盖每个指定 panel。
- 更新判断：
  - 当前 `identityShapeGuard + critical turnaround sent` 仍不足以压住小兽的核心球型身体约束；真实模型会把球型团子拉成更直立形体。
  - 后续 guard 必须进一步量化和强化 body shape：低高比、贴地低重心、无独立躯干、非站立姿态、侧视和背视都必须保持圆球团子轮廓。
  - 下一步优先推进 selected-panel repair 或 panel-first generation，而不是继续堆整图 prompt。

### Prompt Retry: Original Xiaoshou Shape Extraction v3

- 用户要求基于 `/Users/zzh/Desktop/xiaoshou.png` 原始角色重新提炼角色信息，修改 prompt 后再跑真实模型。
- 本轮允许改 prompt/guard 并调用真实模型；未做 UI guard 编辑器、selected-panel repair、panel-first 或视频链路。
- 原始小兽关键身份提炼：
  - 整体轮廓是贴地的横向低矮球型 / 圆角团子毛球。
  - 正面必须横向更宽，宽度大于高度；不是竖向蛋形或站立椭圆。
  - 侧面和背面仍然是完整圆球毛团，不出现站立背脊。
  - 头身一体，奶油色脸盘嵌在毛球正前方；没有独立头、脖子、肩膀、胸腹或腰线。
  - 四只粉色小爪只从底部短短露出，不能变成长腿或二足站姿。
  - 表面身份包括薄荷绿长绒毛、超大亮绿色眼睛、深绿色眼线/小眉、粉色腮红、绿色三角脸纹、粉色耳内、单侧金色耳环、白色小雏菊和无尾巴。
- 已新增提炼记录：
  - `docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v3/xiaoshou-identity-extraction.md`
- Prompt / guard 修改：
  - `buildAutoIdentityShapeGuardVersion()` 对 ball-like/no-torso 角色新增硬约束：正面宽度大于高度、侧背仍圆球、无头颈肩胸腰线、粉爪只从底部露出、动作不能让身体站起来。
  - `scripts/accept-character-casting-storyboard.mjs` 的小兽 source-derived anchor 增加英文硬规则：`front silhouette is wider than tall`、`never verticalize the spherical body`。
- TDD 验证：
  - RED：`node --test tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingAcceptanceFixture.test.ts` 失败于缺少新 body-shape guard 文案。
  - GREEN：实现后同命令通过，41 tests pass。
- 真实模型重跑：

```bash
node scripts/accept-character-casting-storyboard.mjs \
  --project-json /Users/zzh/Downloads/bigbanana_project_sproj_moh9d7sy_2cxx_2026-05-07T07-49-48-338Z.json \
  --character-image /Users/zzh/Desktop/xiaoshou.png \
  --output-dir docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v3 \
  --limit 1 \
  --panel-count 9 \
  --image-model gemini-3.1-flash-image-preview \
  --pack-verdict pass \
  --pack-review-note "Using original xiaoshou image with strengthened low squat spherical body prompt; real storyboard artifact still requires manual visual verdict."
```

- v3 artifact：
  - Storyboard：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v3/01-shot-1-storyboard.png`
  - Manifest：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v3/manifest.json`
  - Report：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v3/report.md`
  - Generation audit：`docs/plans/storyboard-official-pack-semantic-correction/artifacts-product-real-acceptance-2026-05-08-guard-v3/01-shot-1-generation-audit.json`
- v3 request evidence：
  - Provider endpoint：`/v1beta/models/gemini-3.1-flash-image-preview:generateContent`
  - Output hash：`8f29ca9a5d6da2da5f5f23e33a6dddbd32c5992b743e7bd6506644b161313f7b`
  - 5 个 image parts sent：official source、official turnaround sheet、scene_1、prop_1、prop_2。
  - `identityShapeGuard` 已包含：`正面轮廓必须横向更宽`、`侧面和背面仍是圆球团子`、`球型直立化 / vertical upright ball / standing oval body`。
- v3 视觉初判：
  - 相比 v2，球型/低矮约束明显更强，多个正面、侧面和背面 panel 更接近原始横向毛绒圆团，不再大面积变成站立猫型。
  - 仍不能自动 pass：部分远景 panel 身份细节不可验，花/耳环等标志性细节随角度丢失，分镜动作仍是 partial。
  - 当前正式结论保持 `pending-user-review`，等待用户基于原始角色进行人工 verdict。
