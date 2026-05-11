# Character Identity Shape Guard Lifecycle Findings

## Official Pack Reference Categories

- `data-contract`: `Character.casting.officialPack`、`officialPack.status`、`officialPack.turnaroundSheetImage` 继续作为内部兼容字段。
- `reference-selection`: `approved-official-pack`、`officialPackRole` 继续用于排序、预算和 provider request manifest。
- `prompt-routing`: 旧 `character-pack-lock` / `character-pack-repair` 仍作为内部 request 类型；用户侧不再要求理解 `官方定妆包`。
- `audit-report`: provider manifest 和 stage contract report 可保留 `officialPack` source ids，用于可追踪性。
- `UI-copy`: 角色卡片、定妆 modal、turnaround modal、StageDirector visible warnings 收敛为 `角色定妆`。
- `tests/source-scan`: source scan 断言用户侧不再同时暴露 `造型九宫格` 与 `官方定妆包` 两个主概念。

## Acceptance Notes

- `identityShapeGuard` 是输入证据，不是 pass 条件。
- 本轮真实 runner 已证明 official source、turnaround sheet、scene、prop references 和 `identityShapeGuardVersion: 1` 进入产品路径。
- 真实 artifact 的 report 状态为 `generated_pending_human_review`，manual verdict 仍是 `pending-review`。
- 助手视觉检查发现 storyboard 顶部有可读标题文字，违反 no-text rule；因此不能记录为 pass，仍需用户人工 verdict。

