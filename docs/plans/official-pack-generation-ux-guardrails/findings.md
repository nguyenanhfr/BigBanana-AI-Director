# 官方定妆生成 UX Guardrails 发现记录

## 已确认事实

- 旧主任务已记录此问题，不是新发现。
- 当前 `CastingPackReviewModal` 的 `isBusy` 只显示右上角小型 loading：`正在生成定妆包...`。
- 当前 modal 的 checklist 控件和修正按钮没有完整 busy disable guard。
- `Sidebar` 已有更明显的生成任务提示：`生成任务进行中` / `切换页面将导致数据丢失`。
- 该问题应独立迁出，不应混入 video action gate change。

## 默认方案

在 `CastingPackReviewModal` 内做最小 UX 强化：

- 高权重 busy banner。
- 图组 busy overlay。
- 禁用验收和修正操作。
- close/cancel/navigation guardrail。
- 长耗时提示。

## 不做

- 不引入全局任务中心。
- 不改变 official pack 生成模型或 prompt。
- 不改变 official pack 验收标准。
- 不修改视频生成链路。

## 风险

- 只加 banner 不禁用控件，仍会误验收。
- overlay 太重会让用户误以为页面卡死。
- 如果直接接入全局导航锁定，可能扩大状态管理范围。
