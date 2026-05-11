# Change Proposal: prompt-only-continuity-debt-cleanup

## Why

上一轮角色连续性问题曾经走过一段错误方向：继续加强 prompt、强化“官方定妆”“身份硬锁”“不要漂移”等自然语言约束，并把它们包装成接近产品能力的体验。

后续 V5 已经证明：问题不在某一句 prompt 文案，而在产品没有把已验收视觉锚点稳定送入 provider payload。视频/分镜模型会重新解释输入；如果没有 `first_frame`、`last_frame`、`reference_image` 或等价的已验收视觉输入，prompt-only 不能算身份锁。

这条错误方向曾经引入或放大过一些不良产品功能：

1. `官方定妆包已启用` / `身份硬锁` 这类误导性表达。
2. 缺动作资产阻塞视频生成，把内部动作资产契约变成用户前置层。
3. storyboard asset-lock canvas 九宫格，把官方角色贴图误当正式分镜。
4. reference 预算过度偏向 official pack，挤掉 scene / prop / action anchors。
5. 把工程路径通过、provider task completed 或 prompt guardrail 当成产品通过。
6. `实验性定妆重修视频` 入口仍可能让普通用户误解为正式修复路径。

这些问题大多已被 `storyboard-official-pack-semantic-correction`、`video-generation-official-pack-continuity` 和 V5 role payload 修正或降级。本 change 的目的不是重复实现 V5，而是把“prompt-only 优化方向产生的产品债务”独立登记，后续单独清理残留。

## Scope

本 change 包含：

1. 重新盘点 prompt-only / asset-lock 旧方向造成的产品债务。
2. 明确哪些问题已经修正、哪些仍是残留风险。
3. 将后续清理项从 V5 主修复中拆出，避免继续扩大当前视频 continuity change。
4. 为残留修复定义独立 Implementation Gate、文件边界和验收方式。
5. 固化一条产品原则：没有已发送 provider 的已验收视觉锚点，不得把 prompt 约束称为身份锁。

## Non-Goals

本 change 不包含：

1. 立即修改产品代码。
2. 重写 V5 role-aware Seedance payload。
3. 回滚 `video-generation-official-pack-continuity` 或 `storyboard-official-pack-semantic-correction` 已完成修复。
4. 新增动作资产准备台、Motion Contract 或 Interaction Pack。
5. 承诺 prompt-only 路径未来可以成为官方保真 pass。
6. 删除 keyframe 维度仍被标记为 fallback / debug evidence 的 asset-lock 能力，除非后续实现阶段证明它已经无产品价值。

## Current Check Summary

2026-05-07 重新检索后的当前事实：

- `components/StageDirector/VideoGenerator.tsx` 不再出现旧文案 `官方定妆包已启用`，并已显示三态身份锚点：已发送 Seedance role payload / 仅 prompt 约束 / 缺失。
- `ShotWorkbench`、`VideoGenerator` 和 `StageDirector` 已通过测试约束：缺动作资产不再阻塞 video 主生成。
- 正式 storyboard 产品路径和正式 acceptance runner 不再使用 storyboard `asset-lock` / `placeholder-canvas` pass 路径。
- storyboard reference selection 已有 selected / dropped references 记录，并有测试覆盖 scene/action/prop anchors 不应被 official pack 全部挤掉。
- V5 视频验收已要求真实 MP4、review frames、contact sheet、manifest 和 manual verdict。
- 本轮执行后已清理：`实验性定妆重修视频` 用户可见入口、`generationAuditService` 中历史 `placeholder-canvas` formal renderer 类型、prompt-only experimental policy 写入 `blockedReason` 的风险。

## Relation To Existing Changes

本 change 依赖并承接：

- `storyboard-official-pack-semantic-correction`
  - 已纠正 official pack 被误当 storyboard renderer 的问题。
  - 本 change 只继续追踪旧 canvas / placeholder 语义是否还有产品残留。

- `video-generation-official-pack-continuity`
  - 已纠正 action asset blocker、prompt-only 身份锚点表达和 Seedance role payload。
  - 本 change 只继续追踪 prompt-only / experimental 入口是否仍会误导普通用户。

- `generation-preflight-audit-panel`
  - 已要求 sent reference 与 candidate / prompt-only reference 分开。
  - 本 change 继续要求 audit UI 不把 prompt-only 或 placeholder evidence 渲染成 official pass。

## Expected Impact

完成后：

- 旧 prompt 优化方向不会再混入 V5 产品修复主线。
- 后续若出现新残留，可以继续围绕产品入口小步推进。
- 普通用户不会看到“像正式修复”的 prompt-only / experimental 功能。
- 产品验收继续以真实 provider payload、artifact 和人工 verdict 为准。

## Verification Intent

后续实现至少需要验证：

- source scan 不再出现误导性 `官方定妆包已启用` / `身份硬锁` 视频 pass 文案。
- prompt-only 只显示为风险或实验状态，不显示为 sent provider reference。
- `实验性定妆重修视频` 不应继续作为创作者工作流里的用户可见入口；如保留内部调试能力，必须是非产品、非用户可见路径，并且不能进入官方 pass/export。
- `generationAuditService` 的 historical placeholder/canvas audit 类型不会作为正式 storyboard renderer 出现在产品 UI、runner 或 pass 报告中。
- 缺动作资产不重新成为 video generation blocker。
- storyboard-grid / keyframes video pass 仍要求 MP4、抽帧、contact sheet、manifest 和 manual verdict。
