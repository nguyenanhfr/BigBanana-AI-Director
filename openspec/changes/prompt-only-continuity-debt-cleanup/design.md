# Prompt-only Continuity Debt Cleanup Design

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本次是新的增量治理 / 产品行为清理 change：`openspec/changes/prompt-only-continuity-debt-cleanup/`。
- 本次需要 `docs/plans/prompt-only-continuity-debt-cleanup/` 记录后续独立修复边界。
- 当前阶段：`spec / plan`。
- 本轮只整理 change，不修改 `components/`、`services/`、runner、tests 或模型配置。
- 后续进入产品代码实现前，必须重新通过 Implementation Gate 并等待用户明确允许改代码。

## Problem

错误方向的核心不是“prompt 写得不好”，而是把 prompt 当成产品 contract。

prompt-only 能表达希望，但不能证明 provider 收到了身份锚点；asset-lock 能保住局部像素，但如果直接替代 renderer，会破坏 storyboard / video 的语义。因此旧方向会制造一种危险错觉：

```text
strong prompt / official pack wording / task completed
  -> 看起来像身份保真通过
  -> 实际 provider 可能只收到普通文本或不完整视觉输入
```

## Product Principle

默认原则：

> 只有已验收视觉锚点实际进入 provider payload，才允许称为 sent identity anchor；prompt-only 只能称为约束、风险或实验，不得称为硬锁。

适用到各阶段：

| Stage | Allowed Claim | Forbidden Claim |
| --- | --- | --- |
| official pack | 已验收角色身份资产 | provider 已在后续阶段硬锁角色 |
| storyboard | official pack 作为 identity reference，分镜仍需真实渲染动作/场景 | canvas 贴图九宫格是正式 storyboard |
| keyframe | 已验收关键帧可作为视频视觉锚点 | prompt-only 重修可直接作为官方起止帧 |
| video | `first_frame` / `last_frame` / `reference_image` role payload 已发送 | prompt-only official casting 等于身份锁 |
| acceptance | artifact + contact sheet + manual verdict 通过 | task completed / build pass / unit test pass 等于产品通过 |

## Current Status After Re-check

### Already Corrected Or Guarded

1. 视频身份锚点三态已经存在：
   - `sent-reviewed-frame`
   - `prompt-only`
   - `missing`

2. 旧视频硬锁文案已清理：
   - `VideoGenerator` 不再出现 `官方定妆包已启用`。
   - UI 显示 `已发送 Seedance role payload` 或 `仅 prompt 约束`。

3. 缺动作资产 blocker 已撤销：
   - `ShotWorkbench` 不再把缺动作资产写入 workflow blocker。
   - `VideoGenerator` 不再因为 `missingActionAssetLabels` 禁用主按钮。
   - `StageDirector.handleGenerateVideo()` 不再因缺动作资产提前 return。

4. 正式 storyboard canvas asset-lock 路径已清理：
   - 产品代码不再调用 `generateAssetLockedStoryboardImage()`。
   - 正式 storyboard runner 默认 `storyboardCharacterMode: 'redraw'`。
   - 测试防止 `asset-lock` storyboard pass 路径复活。

5. V5 role-aware 视频路径已通过当前 fixture：
   - keyframes 发送 `first_frame` / `last_frame`。
   - storyboard-grid 发送 `reference_image`。
   - 真实 MP4、review frames、contact sheet 和 manual verdict 已记录。

### Cleanup Completed In This Phase

1. `实验性定妆重修视频` 用户可见入口已从创作者视频工作流删除。
   - 不迁移到高级/实验区继续暴露。
   - `VideoGenerator` / `ShotWorkbench` / `StageDirector` 的 video repair UI 接线已删除。

2. `generationAuditService` 的 `placeholder-canvas` formal renderer 类型已移除。
   - formal storyboard audit 只允许 `model` / `unknown` summary renderer。
   - 历史 manifest 文本不再通过 generation audit renderer 合法化为正式路径。

3. prompt-only experimental policy 已从 `blockedReason` 改为 `riskNotes`。
   - prompt-only 仍是 `experimental` review status。
   - 不再把解释性文字写成 hard blocker / pass reason。

4. keyframe / nine-grid 的 `按官方定妆包重修` 文案已统一为 `定妆重修（需人工复核）`。
   - 这些入口不等同于视频 pass。
   - 文案明确结果仍需人工复核。

5. storyboarding 真实验收仍有 scene / prop reference transport blocker。
   - 这不是 prompt-only 本身的问题，但它会诱发继续堆 prompt 的回退冲动。
   - 继续保持 blocked，不允许用 prompt-only 或少 reference 请求补成 pass。

## Recommended Cleanup Sequence

已执行的小步顺序：

1. 先清理用户可见入口：删除创作者工作流里的 `实验性定妆重修视频` 入口，不再迁移到高级/实验区继续暴露。
2. 再清理 audit 语义：确认 `placeholder-canvas` 只作为历史兼容，不能作为正式 renderer。
3. 再统一 policy 字段：prompt-only 用 risk/note，不用会被 UI 当作 blocker/pass 的字段。
4. 最后复查 copy 和 tests：确保没有“硬锁”“已启用”等 misleading wording 复活。

## File Ownership For Future Implementation

预计后续实现可能涉及：

- `components/StageDirector/VideoGenerator.tsx`
  - 删除 `实验性定妆重修视频` 用户可见入口。
  - 强化 prompt-only / experimental copy。

- `components/StageDirector/index.tsx`
  - 调整 experimental prompt-only video contract policy 字段。
  - 确认 repair output 不覆盖 official accepted output。

- `components/StageDirector/KeyframeEditor.tsx`
  - 统一 `按官方定妆包重修` 的实验/需复核语义。

- `components/StageDirector/NineGridPreview.tsx`
  - 统一 `按官方定妆包重修` 的实验/需复核语义。

- `services/generationAuditService.ts`
  - 收窄或移除 `placeholder-canvas` 正式 renderer 语义。

- `tests/stageDirectorCharacterConsistency.test.ts`
  - 增加 source-level guardrails，防止误导性文案和旧 renderer 复活。

- `tests/generationAuditService.test.ts`
  - 覆盖 prompt-only / historical placeholder audit 的展示边界。

如果实现发现需要修改未列文件，先更新本 design。

## Risks

- 如果只删除入口但不改 policy，report / audit 仍可能表达混乱。
- 如果只改 policy 但保留用户可见入口，用户仍可能误用 prompt-only repair。
- 如果实现阶段确实需要保留调试路径，必须是 dev / acceptance-only，不能在创作者产品工作流中出现。
- 如果为了快速 pass 又回到 prompt-only，V5 的 provider payload 和 manual verdict gate 会被削弱。

## Acceptance

工程验收：

- targeted `node:test` 覆盖 copy、policy、audit renderer 和 no blocker regression。
- `npm run check:utf8`
- `npm run build`

产品验收：

- 创作者视频工作流不再出现 prompt-only repair 用户可见入口。
- prompt-only / experimental output 不能覆盖 official accepted output。
- audit / report 明确区分 sent provider reference、prompt-only reference 和 historical placeholder evidence。
- video pass 仍必须有真实 MP4、review frames、contact sheet、manifest 和 manual verdict。
