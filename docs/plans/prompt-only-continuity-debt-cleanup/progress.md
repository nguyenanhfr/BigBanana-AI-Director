# Prompt-only 连续性债务清理进度

## 2026-05-07

### Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 初始阶段只做 OpenSpec change 和 docs/plans 整理；随后用户要求执行 task plan，本轮已完成实现和验证。
- 未进入产品代码实现。

### Re-check

- 已检索现有 OpenSpec changes：
  - `video-generation-official-pack-continuity`
  - `storyboard-official-pack-semantic-correction`
  - `generation-preflight-audit-panel`
  - `official-pack-generation-ux-guardrails`
- 已检索代码侧残留：
  - hard lock / prompt-only 文案
  - missing action asset blocker
  - storyboard asset-lock / placeholder-canvas
  - Seedance role payload
  - experimental repair entry
  - manual verdict / contact sheet 验收路径

### 当前结论

- 之前确实存在错误的 prompt-first 优化方向。
- 不良产品功能主要已被已有 changes 和 V5 修正或降级。
- 当时识别出的残留已在本轮实现中处理：
  - 删除 `实验性定妆重修视频` 普通入口。
  - 移除 `generationAuditService` 的 `placeholder-canvas` formal renderer 类型。
  - 分离 prompt-only / repair policy 的 blocker / note 语义。
  - keyframe / nine-grid repair 文案统一为需人工复核。

### 已新增 OpenSpec change

- `openspec/changes/prompt-only-continuity-debt-cleanup/proposal.md`
- `openspec/changes/prompt-only-continuity-debt-cleanup/design.md`
- `openspec/changes/prompt-only-continuity-debt-cleanup/tasks.md`
- `openspec/changes/prompt-only-continuity-debt-cleanup/specs/stage-contract/spec.md`

### 已新增 docs/plans 记录

- `docs/plans/prompt-only-continuity-debt-cleanup/task_plan.md`
- `docs/plans/prompt-only-continuity-debt-cleanup/findings.md`
- `docs/plans/prompt-only-continuity-debt-cleanup/progress.md`

### 验证

- `npm run check:utf8`：通过，UTF-8 guardrail checked 506 files。
- 本轮未运行 `npm run build` 或 targeted `node:test`，因为当前只新增文档 / OpenSpec change，未修改产品代码、服务代码或测试。

### 下一步

后续如果要进入实现，必须先通过 Implementation Gate：

- 当前阶段是什么。
- 本次最小实现边界是什么。
- 本次不会做什么。
- 会修改哪些文件或模块。
- 成功标准、失败标准和验证命令是什么。
- 用户是否明确允许现在改代码。

### 用户反馈修正

- 用户明确不希望把确定错误的路径迁移到高级/实验区继续出现。
- 已将默认后续方案从“隐藏/降级到高级实验入口”改为“从创作者工作流直接清理用户可见入口”。
- 若后续新增内部调试 helper，必须是非产品、非用户可见路径，不能进入官方 pass/export。

### Implementation Executed

- 用户要求：`执行task plan`。
- 当前阶段从 `spec / plan` 切换到 `implementation / verification`。
- 本轮最小边界：
  - 删除创作者视频工作流里的 `实验性定妆重修视频` 用户可见入口。
  - 删除 `VideoGenerator` / `ShotWorkbench` / `StageDirector` 的 video repair UI 接线。
  - 保留正常 video prompt identity anchor guardrail；不再保留 video repair mode prompt branch。
  - prompt-only video output 仍标记 `experimental`，但说明进入 `riskNotes`，不再写成 `blockedReason`。
  - formal storyboard audit 移除 `placeholder-canvas` / `placeholder-only` renderer 语义。
  - keyframe / nine-grid 定妆重修按钮文案改为 `定妆重修（需人工复核）`。
- 本轮未做：
  - 未重写 V5 Seedance role payload。
  - 未重新引入 action asset blocker。
  - 未运行真实 provider 生成。
  - 未删除 keyframe fallback/debug composition 内部能力。

### Files Changed

- `components/StageDirector/VideoGenerator.tsx`
- `components/StageDirector/ShotWorkbench.tsx`
- `components/StageDirector/index.tsx`
- `components/StageDirector/utils.ts`
- `components/StageDirector/KeyframeEditor.tsx`
- `components/StageDirector/NineGridPreview.tsx`
- `services/generationAuditService.ts`
- `tests/stageDirectorCharacterConsistency.test.ts`
- `openspec/changes/prompt-only-continuity-debt-cleanup/tasks.md`
- `docs/plans/prompt-only-continuity-debt-cleanup/task_plan.md`
- `docs/plans/prompt-only-continuity-debt-cleanup/progress.md`

### Verification After Implementation

- RED verified first:
  - `node --test tests/stageDirectorCharacterConsistency.test.ts` failed on old user-visible repair entry, prompt-only blocked reason and `placeholder-canvas` renderer.
- Targeted tests passed:
  - `node --test tests/stageDirectorCharacterConsistency.test.ts`
  - `node --test tests/generationAuditService.test.ts tests/stageContractAcceptanceManifestService.test.ts`
- Project checks passed:
  - `npm run check:utf8`：通过，UTF-8 guardrail checked 506 files。
  - `npm run build`：通过，Vite build succeeded; retained existing chunk-size warning.

### Current Status

- 创作者视频工作流不再出现 `实验性定妆重修视频`。
- prompt-only video path 仍不能作为 official pass；它保留 `experimental` review status 和 risk note。
- formal storyboard audit 不再承认 `placeholder-canvas` 作为 renderer。
- Product artifact acceptance 标准未降低：video/storyboard pass 仍必须依赖真实 artifact 和 manual verdict。
