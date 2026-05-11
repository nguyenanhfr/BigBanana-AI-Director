# Official Pack Generation UX Guardrails Design

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本 change 是官方定妆包生成/验收 UI 的新增行为变更，使用独立目录：`openspec/changes/official-pack-generation-ux-guardrails/`。
- 本轮只补 OpenSpec 和计划记录，不进入产品代码实现。
- 进入实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## Current Behavior

当前 `components/StageAssets/CastingPackReviewModal.tsx` 中，`isBusy` 只在定妆包图组标题右侧显示小型 inline loading：

```tsx
{isBusy && (
  <div className="flex items-center gap-2 text-xs text-[var(--text-tertiary)]">
    <Loader2 className="w-4 h-4 animate-spin" />
    正在生成定妆包...
  </div>
)}
```

问题：

- 视觉权重低。
- 主内容仍展示大量可交互验收控件。
- 用户无法明确知道生成中不能验收。
- 和 `Sidebar` 的导航锁定提示不一致。

当前 `Sidebar` 已有较合理的生成任务提示：

- `生成任务进行中`
- `切换页面将导致数据丢失`
- 非当前 stage 按钮弱化/禁用。

## Design Decision

默认方案：在 `CastingPackReviewModal` 内做局部增强，不引入全局任务中心。

原因：

- 问题集中在官方定妆包 modal。
- 最小改动能快速降低误操作。
- 未来如要做全局任务中心，可把该状态接入更高层；当前不提前扩大范围。

## UX Requirements

### Busy Banner

`isBusy` 时，在 modal header 下方或内容首屏上方显示高权重状态横幅：

- 标题：`正在生成官方定妆包`
- 描述：`步骤：上传图解析 -> 定妆包生成 -> 等待人工验收`
- 提示：`生成期间无法通过验收，完成后再检查图像。`

### Busy Overlay

定妆包图组区域显示轻量 overlay：

- 不遮挡整体布局。
- 让用户知道当前图像区域正在更新。
- 避免用户把旧图或半成品当成最终输出。

### Control Locking

`isBusy` 时禁用：

- `通过`
- `失败`
- `全部通过`
- `重新生成整包`
- `只修正脸部`
- `只修正体型/轮廓`
- candidate 选择按钮
- `确认并锁定官方定妆包`

关闭/取消：

- 可以继续禁用，或弹出明确确认。
- 默认建议先保持禁用，并给按钮 title：`生成任务进行中，关闭将导致状态丢失`。

### Long Running Hint

生成超过阈值，例如 30 秒，显示补充提示：

- `仍在生成，请勿关闭页面。完成后会自动刷新。`

如果实现中没有现成计时状态，可先不做阈值计时，但必须在 tasks 中保留为可验证 todo。

## File Ownership

预计修改：

- `components/StageAssets/CastingPackReviewModal.tsx`
- `tests/characterCastingOfficialPack.test.ts`

可能修改：

- `components/StageAssets/index.tsx`，如果需要把长耗时或导航锁定状态传入 modal。
- `components/Sidebar.tsx`，仅当需要复用现有提示文案或状态结构时。

不修改：

- 视频生成链路。
- `StageDirector`。
- official pack prompt / model routing。
- runner 生成逻辑。

## Verification Strategy

工程验证：

- `node --test tests/characterCastingOfficialPack.test.ts`
- `npm run check:utf8`
- `npm run build`

手动验收：

- 触发官方定妆包生成。
- 确认弹窗首屏有高权重任务横幅。
- 确认生成中不能点击 checklist 通过/失败/全部通过。
- 确认生成中不能点击修正/重新生成按钮。
- 确认关闭或页面切换有一致保护。

## Risks

- 如果只加文案不禁用操作，仍会发生误验收。
- 如果 overlay 太重，用户可能以为页面卡死；需要保留清晰进度文案。
- 如果直接接入全局导航锁定，可能扩大状态管理范围；实现阶段应保持最小改动。
