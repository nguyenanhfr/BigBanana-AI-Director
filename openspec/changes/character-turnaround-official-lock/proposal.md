# Change Proposal: character-turnaround-official-lock

## Why

角色官方锁定此前被当作 bug 修补链路处理，导致产品 UI 里出现一条独立的 official pack 生成路径：上传参考图后直接生成 `officialPack.turnaroundSheetImage`，再进入验收和锁定。

这个方向偏离了项目已有系统设计。当前项目已经有 `character.turnaround` 造型九宫格作为角色多视角资产。官方锁定应复用这条角色资产逻辑，而不是在造型九宫格之外再生成一套“官方九宫”。

用户验收指出：当前截图里的 `小兽 - 造型九宫格` 虽显示“已完成”，但仍存在角色偏差和验收标准缺失。`completed` 只能代表生成完成，不能代表官方定妆通过。

## Scope

本 change 包含：

1. 明确产品 UI 默认路径：先生成并验收 `character.turnaround.imageUrl`，再包装为 `casting.officialPack.turnaroundSheetImage`。
2. 区分“造型九宫格生成完成”和“造型九宫格验收通过”。
3. 明确 `officialPack` 是验收与锁定包装层，不是产品 UI 默认重画入口。
4. 补齐造型九宫格、官方锁定、StageDirector 和真实视觉验收标准。
5. 后续实现计划必须按“任务 -> verify”推进。

## Non-Goals

本 change 不包含：

1. 继续强化 `character-pack-generation` 作为产品 UI 默认路径。
2. 继续把 prompt patch 当作主要修复策略。
3. 用单测、构建或字段存在替代真实视觉验收。
4. 承诺模型生成永远不偏移。
5. 重写完整角色资产系统、动作资产系统或视频合成系统。

## Expected Impact

完成后：

- 用户只需要围绕一张造型九宫格做验收，不会面对两套九宫资产。
- `character.turnaround.status = completed` 不会被误认为官方定妆通过。
- 只有已验收的造型九宫格可以生成 approved official pack。
- StageDirector 只能对 approved official pack 显示官方锁定状态。
- 真实验收能区分 code path pass、visual fail 和 platform blocked。

## Critical Execution Note

历史 A 方案整体链路是错误方向，后续需要清理；但用户测试表明 A 方案生成出的九宫图片反而更符合当前验收要求。因此本 change 不是简单删除 A，也不是继续沿用 A。

后续必须先把 A 中有效的九宫图生成能力识别并迁移到 `character.turnaround` 造型九宫格生成链路，再清理 A 的错误状态流转。否则会再次出现“流程看起来正确，但生成图片完全不对”的半成品。
