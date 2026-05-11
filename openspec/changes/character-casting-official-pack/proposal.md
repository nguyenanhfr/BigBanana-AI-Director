# Change Proposal: character-casting-official-pack

## Why

当前角色定妆链路已经验证出一个关键失败点：把用户上传图直接写入 `casting.canonicalImage` / `referenceImage`，再通过 `character-lock` prompt 传给分镜生成，并不能稳定保证角色不偏移。

以“小兽”验收为例，真实分镜生成虽然保留了部分局部特征，但仍出现：

- 圆滚团子体型变成普通猫型
- 新增长尾巴和拉长四肢
- 脸部标记、身体比例和材质细节丢失
- contact sheet 多 panel 中角色被重新解释

这说明 v1 “上传图直接官方锁定”不是可靠的产品路径。后续真实 pack stage 也证明，四张独立 slot 图容易各自偏移，无法成为稳定角色定义。新路径必须先生成并验收官方角色九宫定妆包，只有九宫定妆包高保真通过后，才能进入分镜、关键帧和视频主链路。

2026-04-25 追加纠偏：如果上传图本身已经是多视角定妆图，pack 阶段应优先走 source-derived 重排，不让模型重画角色；只有单视角或无法重排时，才走专用 `character-pack-generation` 图片模型路径。

2026-04-27 追加纠偏：产品 UI 默认不再从上传参考图直接生成官方九宫，而是复用现有角色造型九宫格 `character.turnaround.imageUrl`，将其包装为 `officialPack.turnaroundSheetImage` 后验收锁定。`character-pack-generation` 保留为验收 runner 或受控兜底路径。

## Scope

本 change 包含：

1. 上传正式角色图后，先进入现有造型九宫格流程，再把完成的造型九宫格包装为官方角色九宫定妆包 `turnaroundSheetImage`。
2. 引入 `casting.officialPack` 作为官方定妆主事实来源。
3. 增加定妆包高保真验收门禁，`turnaroundSheetImage` 是 approved pack 的必要证据。
4. 只有 `officialPack.status === 'approved'` 才允许进入官方定妆主链路。
5. `StageDirector`、分镜、关键帧、视频和漂移重修优先使用官方定妆包图组。
6. 清理或降级 v1 direct-lock、`character-lock`、`CastingLockModal`、`referenceImage = canonicalImage` 等旧路径。
7. 新增 source-derived pack 模式：宽幅多视角源图先裁切/重排为九宫图，不调用图片模型重画。
8. 保留专用 `character-pack-generation` prompt route：仅用于验收 runner 或无产品侧造型九宫格可复用的受控兜底，不复用 storyboard/shot wrapper。
9. 更新真实验收 runner，使它复用产品 pack generation service，先生成并验收 official pack，再基于 approved pack 生成分镜；不得仅把单张源图复制成 `officialPack` 或用四张独立 slot 图汇报结果。

## Non-Goals

本 change 不包含：

1. 承诺底层图片模型 100% 不偏移。
2. 多人审批、权限流或版本审计系统。
3. 强制迁移所有旧项目到 official pack。
4. 继续把 `referenceImage` 或 `casting.canonicalImage` 当作官方定妆完成标志。
5. 在未验证模型能力前，把失败的真实生成结果标记为通过。

## Expected Impact

完成后：

- 用户上传角色图不会直接进入“官方定妆完成”。
- 角色必须先生成九宫定妆包，再通过高保真验收。
- 多视角源图的 pack 阶段不再被模型重设计。
- 分镜主链路读取官方定妆包，而不是弱参考图。
- runner 能区分字段夹具、真实 pack 生成、pack 验收失败和 storyboard 视觉失败。
- 旧项目仍可用 legacy reference flow，但 UI 不显示“官方定妆包已锁定”。
- 真实验收能区分 code path pass、model output fail 和 platform blocked。

## Verification Intent

本 change 至少需要验证：

- `referenceImage` alone 不代表官方定妆完成。
- `officialPack.status === 'approved'` 才代表官方定妆完成。
- StageDirector 在 reference slot 受限时优先保留 official pack 图。
- 新生成路径使用 `character-pack-lock`，漂移重修使用 `character-pack-repair`。
- 上传源图后不会直接 `direct-lock -> locked`。
- 真实 storyboard acceptance runner 必须使用项目根目录 `.env` 中的真实模型 key/channel，记录输入、模型、manifest、输出和人工结论。
- runner 必须在 storyboard 前先输出真实 generated official pack artifacts；把 source image 复制到所有 pack slots 的 harness 不能算最终产品验收。
- approved pack 必须包含非源图复制的 generated `turnaroundSheetImage`；slot-only pack 不能算最终产品验收。
- source-derived pack 必须记录 `generationMode = source-derived`；AI 生成 pack 必须记录 `generationMode = ai-generated`。
- AI 生成 pack 必须使用 `referencePackType = character-pack-generation`，不得包含 `cinematic still` / shot wrapper 语义。
- mock key、dry-run、浏览器手工操作或只跑代码路径测试都不能替代最终真实验收。
