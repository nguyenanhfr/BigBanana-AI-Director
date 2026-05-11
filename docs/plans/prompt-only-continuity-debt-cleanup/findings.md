# Prompt-only 连续性债务清理发现记录

## 重新检查日期

2026-05-07

## 已确认事实

- `docs/governance/workflow.md` 和 `docs/governance/coding-workflow.md` 已读取。
- 当前分支为 `codex/stage-contract-product-solution`。
- 本轮开始前 `git status --short` 无已显示的未提交变更。
- 初始阶段只做文档 / 规格整理；用户要求执行 task plan 后已进入实现并完成验证。

## 代码侧发现

### 视频身份锚点表达

- `components/StageDirector/VideoGenerator.tsx` 已显示：
  - `身份锚点：已发送 Seedance role payload`
  - `身份锚点：仅 prompt 约束`
  - `身份锚点：缺失`
- 旧误导文案 `官方定妆包已启用` 已有测试防复活。
- `components/StageDirector/utils.ts` 对 prompt-only 路径写明：未作为 provider sent reference，不能视为身份硬锁。

判断：旧硬锁表达主要已修正，后续只需继续防回归。

### 缺动作资产 blocker

- `tests/stageDirectorCharacterConsistency.test.ts` 已断言：
  - `ShotWorkbench` 不使用 `missingActionAssetLabels`。
  - `VideoGenerator` 不使用 `missingActionAssetLabels` 禁用主流程。
  - `StageDirector` 不再 `return showAlert("请先补齐动作资产")`。
- `services/shotAssetContractService.ts` 仍会计算 `missingActionAssets`，但当前语义是 audit / asset bundle 事实，不是 video blocker。

判断：缺动作资产阻塞视频生成的问题已从主流程移除。

### storyboard asset-lock canvas

- 产品代码和正式 runner 不再调用 `generateAssetLockedStoryboardImage()`。
- `scripts/accept-character-casting-storyboard.mjs` 默认 `storyboardCharacterMode: 'redraw'`。
- keyframe 维度仍有 `asset-locked-fallback`，且测试明确其是 fallback evidence。
- `services/generationAuditService.ts` 原先保留 `placeholder-canvas` renderer 类型和相关风险描述；本轮已移除 formal renderer 语义。

判断：正式 storyboard 旧路径已修正；`placeholder-canvas` audit formal renderer 类型已清理。

### reference 预算

- `services/characterConsistencyService.ts` 和 `services/shotAssetContractService.ts` 已记录 selected / dropped references。
- 测试覆盖 storyboard reference selection 需要保留 identity、scene、action、prop anchors。
- `docs/plans/storyboard-official-pack-semantic-correction/` 记录了 scene / prop signed references 过期导致真实验收 blocked。

判断：reference 预算问题已有工程修正和审计；真实 storyboard pass 仍受 reference transport 阻断，不能靠 prompt-only 绕过。

### 真实验收

- V5 进度记录显示真实视频验收已产出 MP4、review frames、contact sheet、manifest、manual verdict。
- `tests/stageContractAcceptanceManifestService.test.ts` 覆盖 manual verdict、source assets、artifact、provider request 等字段。

判断：工程成功与产品成功的边界已明显改善，后续需要防止实验入口绕过。

## 本轮已处理的产品债务

1. `实验性定妆重修视频` 入口已从普通视频区域删除。
   - 未迁移到高级/实验区。
   - video repair handler / props / UI 接线已删除。

2. `placeholder-canvas` formal audit renderer 类型已移除。
   - 当前没有正式 storyboard product path 使用它。
   - generation audit 不再把该旧路径合法化为 formal renderer。

3. prompt-only / repair policy 字段已分离。
   - prompt-only explanation 放入 `riskNotes`。
   - 不再写入 `blockedReason` 风格字段。

4. `按官方定妆包重修` 文案已在 keyframe / nine-grid 中改为 `定妆重修（需人工复核）`。
   - 不应让用户误以为重修后自动 official pass。

## 产品判断

- 这批问题不应继续塞进 `video-generation-official-pack-continuity` 主修复。
- V5 的默认修复路线应保持：provider role payload + artifact manual verdict。
- prompt-only 债务清理是单独的产品表层和治理清理任务。

## 默认建议

先做最小 UX / policy 清理，不做大重构：

1. 删除创作者工作流里的实验视频重修入口。
2. 收窄 `placeholder-canvas` audit 语义。
3. 把 prompt-only explanation 从 blocker/pass 字段中分离。
4. 增加 source-level tests 防回归。

## 风险

- 如果不清理实验入口，普通用户仍可能把 prompt-only repair 当正式修复。
- 如果实现阶段仍需要调试路径，必须保持 dev / acceptance-only，不能进入产品 UI。
- 如果 audit 仍显示 placeholder renderer，旧错误方向可能通过报告重新合法化。
- 如果 scene / prop reference transport 仍 blocked，团队可能再次倾向用 prompt-only 代替真实 reference；需要继续保持 blocked 口径。
