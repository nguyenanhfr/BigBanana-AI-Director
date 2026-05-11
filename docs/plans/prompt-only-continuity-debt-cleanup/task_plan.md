# Prompt-only 连续性债务清理任务计划

## 目标

把此前“继续加强 prompt”错误方向带来的产品债务从 V5 主修复中拆出来，形成独立 change，后续单独修。

核心结论：

> prompt-only 是约束，不是身份锁；只有已验收视觉锚点真实进入 provider payload，才算 sent identity anchor。

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本次需要独立 OpenSpec change：`openspec/changes/prompt-only-continuity-debt-cleanup/`。
- 本次需要独立 `docs/plans/prompt-only-continuity-debt-cleanup/` 记录。
- 当前阶段：`spec / plan`。
- 本轮只整理 change 和计划，不进入产品代码实现。
- 后续进入实现前必须重新通过 Implementation Gate，并等待用户明确允许改代码。

## 理解

之前的错误方向不是单条 prompt 文案，而是把自然语言 guardrail 当成模型会遵守的产品契约。真实模型会重新解释输入；如果没有把 approved storyboard / keyframe / role payload 送到 provider，UI 和验收都不能说身份已锁。

## 当前重新检查结论

已修正或已有 guardrail：

- 视频 UI 已从旧硬锁文案改成三态：已发送 Seedance role payload / 仅 prompt 约束 / 缺失。
- 缺动作资产不再阻塞 video 主生成。
- storyboard asset-lock canvas 路径已不再作为正式 storyboard 产品/runner pass 路径。
- reference selection 已记录 selected / dropped references，避免 official pack 无审计地吃满预算。
- V5 product-equivalent 验收已要求真实 MP4、抽帧、contact sheet、manifest 和 manual verdict。

本轮已执行清理：

- `实验性定妆重修视频` 已从普通视频面板删除，未迁移到高级/实验区。
- `generationAuditService` 已移除 `placeholder-canvas` formal audit renderer 类型。
- prompt-only / repair policy 已确认不会写入 UI 易误读的 `blockedReason`。
- keyframe / nine-grid 的重修文案已统一为 `定妆重修（需人工复核）`。

## 假设

- 本 change 不改变 V5 已通过的 Seedance role-aware payload。
- 本 change 不重新引入 action asset blocker。
- 本 change 不要求删除所有内部调试能力；但默认从创作者工作流直接清理用户可见入口，不迁移到高级/实验区继续暴露。
- 本 change 不把历史 artifact 改写成 pass。

## 成功标准

- 新 change 和 docs/plans 记录完整。
- 后续残留修复边界清楚，不混入 V5 主修复。
- 普通用户不会在创作者工作流中看到 prompt-only / experimental repair 入口。
- audit / report 明确区分 sent reference、prompt-only reference 和 historical placeholder evidence。
- video/storyboard pass 继续依赖真实 artifact 和 manual verdict。

## 失败标准

- 继续把 prompt-only 叫做身份硬锁。
- 把 experimental repair 放在普通主路径并暗示它能正式修复身份。
- 清理债务时重新引入缺动作资产 blocker。
- 把 storyboard placeholder / canvas 证据重新包装成正式 renderer。
- 用测试通过、build 通过或 provider task completed 代替视觉验收。

## 验收方式

文档阶段：

- 新 OpenSpec change 文件存在且内容一致。
- 新 docs/plans 文件存在且记录当前 re-check 结论。
- `npm run check:utf8` 通过。

未来实现阶段：

- targeted `node:test`
- `npm run check:utf8`
- `npm run build`
- 必要时浏览器手动验收普通视频面板中不再出现该入口。

## Implementation Gate

当前阶段：`implementation / verification complete`。

本次最小边界：

- 从创作者视频工作流删除 `实验性定妆重修视频` 用户可见入口。
- 去掉 video repair 的 `VideoGenerator` / `ShotWorkbench` / `StageDirector` 产品 UI 接线。
- 将 prompt-only video policy 的说明从 `blockedReason` 移到 `riskNotes`。
- 移除 formal storyboard audit 的 `placeholder-canvas` renderer 类型。
- 将 keyframe / nine-grid 定妆重修文案统一为需人工复核。

本次不会做：

- 不重写 V5 Seedance role-aware payload。
- 不重新引入 action asset blocker。
- 不运行真实 provider 生成。
- 不清理 keyframe fallback/debug composition 内部能力。

当前用户已通过“执行 task plan”允许进入本轮产品代码实现。

## 阶段

### 阶段 1：新 change 整理

状态：complete

- [x] 创建 OpenSpec proposal。
- [x] 创建设计文档。
- [x] 创建 tasks。
- [x] 创建 stage-contract spec delta。
- [x] 创建 docs/plans 记录。

### 阶段 2：清理实验入口

状态：complete

- [x] 从创作者视频工作流删除 `实验性定妆重修视频` 用户可见入口，不迁移到高级/实验区。
- [x] 如保留内部调试 helper，确保没有产品 UI 入口。
- [x] repair output 不覆盖 accepted official video。
- [x] 保持 `experimental` / `pending-review` contract policy。

### 阶段 3：audit / policy 语义清理

状态：complete

- [x] 确认 `placeholder-canvas` 是否只为历史兼容。
- [x] 收窄或移除正式 renderer 语义。
- [x] prompt-only explanation 与 blocker / pass 字段分离。

### 阶段 4：回归 guardrails

状态：complete

- [x] 防止硬锁文案复活。
- [x] 防止 action asset blocker 复活。
- [x] 防止 storyboard canvas pass 路径复活。
- [x] 统一 repair 文案的实验/需复核语义。

### 阶段 5：验证和收口

状态：complete

- [x] targeted tests。
- [x] `npm run check:utf8`。
- [x] `npm run build`。
- [x] 更新 progress。
