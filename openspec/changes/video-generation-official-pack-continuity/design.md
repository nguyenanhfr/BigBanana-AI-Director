# Video Generation Official Pack Continuity Design

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本 change 是新的增量行为变更，使用独立目录：`openspec/changes/video-generation-official-pack-continuity/`。
- 初始 OpenSpec / 计划记录已完成；动作资产 blocker 解除和部分 prompt / policy guardrail 已在 `35351fc` 提交。
- 当前剩余设计重点是视频身份锚点表达与真实验收，不再把动作资产缺失保留为用户可见路径。
- 后续若进入剩余产品实现，必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## Problem Statement

旧方案把缺动作资产视为 official video blocker：

- `ShotWorkbench` 把缺动作资产写入 `workflowBlockingReasons`。
- `VideoGenerator` 用 `hasMissingActionAssets` 禁用主生成按钮。
- `StageDirector.handleGenerateVideo()` 在缺动作资产时直接 `return showAlert(...)`。
- tests 显式断言 `先补齐动作资产`。

这会让用户以为导演工作台还缺一个动作资产准备层。更深的问题是，视频阶段继续使用“官方定妆包已启用”会让用户误以为 video provider 收到了角色包并形成硬锁，但当前视频 payload 真实接收的是 `startImage` / `endImage`，角色包多数只是 prompt-only 约束。

对创作者来说，产品定义应回到原始链路：角色阶段用参考图生成标准角色资产；九格分镜基于角色资产、场景、道具和镜头动作生成可用分镜；视频阶段消费已验收九格或首帧作为真实视觉输入。视频阶段不再单独强调“官方定妆包关联”。

## Design Decision

默认选择：不新增层级，解除动作资产 blocker，并去除视频阶段“官方定妆包硬关联”的产品表达。

视频生成输入优先级：

1. 已验收的九格分镜或首帧。
2. 动作台词中的动作意图。
3. 网格分镜中的镜头顺序、构图和动作阶段。
4. 已存在的角色资产、scene / prop anchors 在九格或首帧中体现出的视觉约束。

`actionAssets` 的新语义：

- 存在时：增强动作准确度和可验收性。
- 缺失时：不阻塞生成，也不作为用户可见风险或下一步。
- 验收时：只看真实 artifact 的动作表达是否成立。

`official pack` / 标准角色资产的新语义：

- 角色阶段：用于生成和验收标准角色资产。
- 九格/首帧阶段：作为图像生成身份参考，产出可被人工验收的视觉锚点。
- 视频阶段：不再作为单独 provider reference 承诺；只有已验收九格或首帧实际进入 provider payload，才算身份锚点。

## Prompt Strategy

视频 prompt 必须明确：

```text
Use the provided start frame or storyboard image as the highest-priority visual identity reference.
Preserve face shape, body proportions, clothing structure, material texture, colors, marks, and rendering style.
Use the storyboard grid only as a sequential full-screen shot plan.
Do not render the storyboard as a split-screen grid, collage, window layout, or picture-in-picture.
If motion conflicts with identity preservation, reduce motion complexity rather than redesign the character.
```

中文产品含义：

> 宁可动作简单一点，也不要把已验收九格/首帧里的角色重画跑偏。

## UI Strategy

`ShotWorkbench`：

- 场景、角色、道具绑定缺失仍可作为 blocker。
- 缺动作资产不再进入 `workflowBlockingReasons`。
- 不显示缺动作资产风险、下一步或补齐提示；动作细节由动作台词、网格分镜和真实产物人工验收承接。

`VideoGenerator`：

- 主按钮不因缺动作资产禁用。
- 去除 `官方定妆包已启用` 作为视频硬锁表达。
- 显示视频身份锚点状态：已发送已验收九格/首帧、仅 prompt 约束、或缺失。
- 不显示缺动作资产风险提示，不使用 `先补齐动作资产`。

`StageDirector`：

- `handleGenerateVideo()` 不再因为 `missingOfficialActionReasons` 提前 return。
- 构造 `contractPolicy` 时记录 start/grid frame 来源和 audit，不记录 missing action risk。
- 保持起始帧 preflight：没有已验收身份的 start frame 或 storyboard grid 时，不应声称 official identity path 可用。

## Contract Policy Strategy

`contractPolicy` 不应把缺动作资产写成 official blocker，也不应把 prompt-only 角色包包装成 sent reference。

推荐记录方式：

- `reviewStatus = pending-review`
- `fallbackPolicy = none` 或只在实际 fallback 路径发生时记录 `fallback`
- `blockedReason` 不写缺动作资产
- `sourceAssets` 记录视频实际使用的九格/首帧、关键帧和相关资产来源
- `riskNotes` 只记录真实 provider payload 风险，例如角色资产仅 prompt-only、缺已验收 start frame、或视频输入不是已验收身份图

如果现有 schema 没有 `riskNotes`，实现阶段选择最小变更：

1. 优先复用已有可表达 risk 的字段。
2. 如果没有合适字段，再新增小字段并补 behavior tests。

## Acceptance Strategy

工程验证：

- targeted `node:test`
- `npm run check:utf8`
- `npm run build`

产品验收：

- 必须产出真实 video artifact 或记录真实 blocked reason。
- 必须记录 provider/model、start/end image 来源、source asset ids、identity anchor status、artifact path/hash。
- 必须由人工查看 artifact 后写入 `pass` / `fail` / `blocked`。

## Phase File Ownership

Phase 1 OpenSpec alignment:

- `openspec/changes/video-generation-official-pack-continuity/*`
- `docs/plans/video-generation-official-pack-continuity/*`

Phase 2 UI / gate adjustment:

- `components/StageDirector/ShotWorkbench.tsx`
- `components/StageDirector/VideoGenerator.tsx`
- `components/StageDirector/index.tsx`
- `tests/stageDirectorCharacterConsistency.test.ts`

Phase 3 prompt / policy adjustment:

- `components/StageDirector/utils.ts`
- `components/StageDirector/index.tsx`
- `services/stageContractService.ts` or existing contract helper if needed
- `types.ts` only if a minimal risk field is required
- focused tests under `tests/`

Phase 4 real acceptance:

- existing product-equivalent runner files if needed
- `services/stageContractAcceptanceManifestService.ts` only if manifest schema needs risk-note support
- `docs/plans/video-generation-official-pack-continuity/progress.md`

If implementation discovery shows a listed file is unnecessary, leave it untouched and record why. If an unlisted file becomes necessary, update this design before editing it.

## Risks

- 解除 blocker 但不强化 prompt / input routing，会增加失败生成次数。
- 如果 start frame 本身已经漂移，视频会继续放大错误。
- 如果继续使用“官方定妆包已启用”措辞，用户会误以为 prompt-only 约束等同于 provider 级身份锚点。
- 如果 `risk note` 被写成 `fallback pass`，验收会再次失真。

## Default Recommendation

按小步推进：

1. 先让 OpenSpec 和 docs/plans 明确新口径。
2. 再解除 UI / handler 的 action asset blocker，并移除视频阶段“官方定妆包硬关联”文案。
3. 再强化 start frame / storyboard grid 身份锚点和 audit policy。
4. 最后跑真实 artifact 验收。

不建议先做复杂 `Motion Contract` 或 `Interaction Pack` 内部系统；当前要先把导演工作台现有四步跑通。
