# Change Tasks: storyboard-grid-video-anchor-contract

## Implementation Gate Rules

本 change 当前未进入产品代码实现。进入实现前必须确认：

- [ ] 当前阶段是什么。
- [ ] 本次实现的最小边界是什么。
- [ ] 本次不会做什么。
- [ ] 会修改哪些文件或模块。
- [ ] 成功标准、失败标准和验证命令是什么。
- [ ] 用户明确允许现在改代码。

## Verification Rules

- `source scan`、`node:test`、`npm run check:utf8`、`npm run build` 只能证明工程路径。
- 视频真实效果仍必须人工查看 artifact；不能用 audit 字段存在代替产品验收。
- 如果 provider/model 不支持 9 张 storyboard `reference_image`，必须记录 blocked 或明确兼容 fallback，不能写成 pass。
- 角色到九宫的验收需要区分工程判断和人工视觉结论；对“小兽”这类高风险角色，`needs-review` 不能当成 `approved`。

## Task 1: Add Focused Routing Spec

- [ ] 新增 pure routing test，构造 `videoInputMode = storyboard-grid`、`nineGrid.approved`、`startKf.imageUrl !== nineGrid.imageUrl` 的 shot -> verify: resolver 返回 `storyboard-grid-nine-references`
- [ ] 测试 `nineGrid.roleToStoryboardAcceptance.status !== 'approved'` 时 resolver 返回 blocker -> verify: 角色到九宫未通过不能进入视频锚点链路
- [ ] 测试 `references.length === 9`，且每个 `references[i].role === 'reference_image'` -> verify: 九宫默认发送 9 张参考图
- [ ] 测试 9 张参考图顺序稳定为 1->9，且来源为当前 approved `shot.nineGrid` 的 panel artifacts 或确定性裁切结果 -> verify: 不依赖 start keyframe image equality
- [ ] 测试 source asset id 包含 `shot.nineGrid.id`、role 为 `storyboard-panel`、panel index 为 1->9 -> verify: video contract 能追踪九宫 artifact 和 panel 顺序
- [ ] 测试未 approved 的九宫返回 blocker 或 experimental warning -> verify: 不能显示为已验收身份锚点
- [ ] 测试不支持 9 张参考图的模型返回 blocker 或 `storyboard-grid-single-reference` compatibility route -> verify: 不静默 prompt-only
- [ ] 测试 keyframes mode 保持 start/end frame 路由 -> verify: 普通视频模式不被九宫逻辑污染

Suggested command:

```bash
node --test tests/videoVisualAnchorRouting.test.ts
```

## Task 2: Add Role-To-Storyboard Acceptance Spec

- [ ] 新增角色到九宫验收测试 fixture，使用“小兽”官方事实：球形毛绒主体、无独立躯干、无长手臂/长腿、固定耳朵/大眼/花饰/金色角或发饰 -> verify: acceptance baseline 可复现
- [ ] 测试含 `tiptoes`、`body subtly`、`reaches with arms` 等 risky wording 的分镜描述会被 rewrite 或 blocker -> verify: 剧本不能改写角色形象
- [ ] 测试九宫 panel 出现 `added-body`、`long-limbs`、`humanoid-stance`、`changed-decoration` 时验收失败 -> verify: 不允许标记为 `approved`
- [ ] 测试远景太小无法判断身份时返回 `needs-review` -> verify: weak identity 不能进入正式视频锚点
- [ ] 测试所有 panel 保持 official role facts 时返回 `approved` -> verify: 通过标准明确

Suggested command:

```bash
node --test tests/stageDirectorRoleToStoryboardAcceptance.test.ts
```

## Task 3: Implement Script Appearance Guard

- [ ] 在 `components/StageDirector/utils.ts` 或小型 service 中新增 script appearance guard -> verify: risky wording 被检测并改写/阻断
- [ ] 将 role official facts 注入九宫 prompt 的 `appearance lock` 段落 -> verify: prompt source scan 包含不可改写角色结构的约束
- [ ] 对“小兽”这类无身体球形角色，生成安全动作表达，例如 `edges forward`、`spherical plush form leans as a whole` -> verify: 不再输出 `tiptoes`、`torso`、`arms` 等不兼容动作词
- [ ] audit 记录 script rewrite warnings -> verify: 用户能看到哪些剧本词被保护性改写

Suggested command:

```bash
node --test tests/stageDirectorRoleToStoryboardAcceptance.test.ts
```

## Task 4: Implement Panel Identity Acceptance

- [ ] 为九宫生成结果写入 `roleToStoryboardAcceptance` -> verify: status、strictness、panelFindings、scriptRewriteWarnings 可导出
- [ ] `NineGridPreview` 显示角色一致性：已通过 / 待复核 / 未通过 -> verify: 用户不能只看到“九宫完成”就误认为身份通过
- [ ] 如果任一核心 panel 失败，`nineGrid.contractPolicy.reviewStatus` 不能设为 `approved` -> verify: failed panel blocks approved identity anchor
- [ ] 支持 `needs-regeneration` 或 `manual fix` 作为失败后的下一步 -> verify: 不把失败九宫推进到视频

Suggested commands:

```bash
node --test tests/stageDirectorRoleToStoryboardAcceptance.test.ts
node --test tests/stageDirectorCharacterConsistency.test.ts
```

## Task 5: Implement Nine-Panel Reference Builder

- [ ] 在 `components/StageDirector/utils.ts` 或小型 service 中新增九宫 panel source builder -> verify: 可从已有 panel artifacts 或当前 grid image 得到 9 个有序 image source
- [ ] 如果只有整张 `nineGrid.imageUrl`，用确定性 3x3 裁切生成 9 个 panel references -> verify: targeted test 覆盖行列顺序、边框/间距处理和输出数量
- [ ] 记录每个 panel 的 `panelIndex`、父级 `nineGrid.id` 和来源类型 -> verify: audit/source assets 能追踪 1->9
- [ ] 不重新调用 AI 生成 9 张 panel 图 -> verify: source scan 不引入新的 generation request

Suggested command:

```bash
node --test tests/videoVisualAnchorRouting.test.ts
```

## Task 6: Implement Video Visual Anchor Resolver

- [ ] 在 `components/StageDirector/utils.ts` 或新的小型 service 中新增 `resolveVideoVisualAnchor()` -> verify: Task 1 targeted test pass
- [ ] 将九宫模式规则改为读取当前 manually approved `shot.nineGrid` 并返回 9 个 panel references，不再要求 `startKf.imageUrl === nineGrid.imageUrl` 或自动 `roleToStoryboardAcceptance.status === approved` -> verify: approved grid + stale start still routes to 9 storyboard references
- [ ] 对 Seedance 2.0 official-role 模型返回 9 个 `reference_image` 输入 -> verify: existing `buildSeedanceOfficialVideoPayload()` test remains compatible
- [ ] 确保九宫 `reference_image` 模式不混用 `first_frame` / `last_frame` -> verify: payload validation test covers role exclusivity
- [ ] 对不支持 9 张 storyboard references 的模型返回 blocker/fallback instruction -> verify: no silent prompt-only downgrade

## Task 7: Wire StageDirector Video Generation

- [ ] 修改 `components/StageDirector/index.tsx` 的 `isNineGridMode` 判断，改为消费 resolver 输出 -> verify: source scan no longer requires `startKf?.imageUrl === shot.nineGrid.imageUrl` for storyboard-grid mode
- [ ] `handleGenerateVideo()` 在九宫模式下以 `nineGrid.contractPolicy.reviewStatus === 'approved'` 为准；自动角色一致性风险只在人工锚点确认时提示 -> verify: rejected/needs-review 风险经人工确认后仍可进入九宫视频模式
- [ ] `handleGenerateVideo()` 使用 resolver 返回的 9 个 `references`，九宫模式不传 `startImage` / `endImage` -> verify: video payload carries 9 current nineGrid panel references in storyboard-grid mode
- [ ] `resolveVideoIdentityAnchorStatus()` 支持 `sent-reviewed-storyboard` 或等价状态 -> verify: approved grid route no longer reports `prompt-only`
- [ ] `buildVideoContractPolicy()` source assets 记录 `ng-...` storyboard asset 和 panel indexes -> verify: exported `interval.contractPolicy.sourceAssetIds` includes storyboard source

Suggested command:

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
```

## Task 8: Update Generation Audit

- [ ] 扩展 `services/generationAuditService.ts` 的 video audit，支持 `frameRoute = storyboard nine references` -> verify: `tests/generationAuditService.test.ts`
- [ ] audit 显示 `roleToStoryboardAcceptance` 状态、失败 panel 和 risky script rewrite warnings -> verify: 用户能看到角色到九宫为何通过或失败
- [ ] audit references 显示 provider field / role 为 `9 x reference_image` -> verify: generated audit summary includes storyboard source id and panel indexes 1->9
- [ ] 如果走兼容 fallback，audit 显示 `frameRoute = storyboard single reference` 和 `referenceMode = single-grid-reference` -> verify: 不把单张九宫整图描述成 9 张参考图，也不描述成首帧
- [ ] 当 start prompt 看起来是九宫整图但图片与当前九宫不同，增加 stale mismatch warning -> verify: targeted test covers warning code
- [ ] 如果 UI 选择九宫但模型不支持 9 张 storyboard references，audit status 为 `blocked` 或 `warning`，并提供明确 fallback -> verify: no `ready` status for unsupported silent downgrade

Suggested command:

```bash
node --test tests/generationAuditService.test.ts
```

## Task 9: Clarify UI Semantics

- [ ] 修改 `NineGridPreview` 文案：`整图用作首帧` 改为 `复制整图到首帧` 或同等清晰文案 -> verify: 用户不再把它误解为九宫模式必需步骤或单图参考 fallback
- [ ] 在九宫弹窗中说明 `已验收身份锚点` 表示九宫视频模式会自动使用 9 张分镜图 -> verify: copy 与真实 provider payload 一致
- [ ] 在九宫弹窗中显示角色一致性验收结果：已通过 / 待复核 / 未通过 -> verify: 角色未通过时不允许显示为已验收身份锚点
- [ ] 在 `VideoGenerator` 显示九宫参考状态：将使用 9 张分镜图 / 待验收 / 当前模型不支持 / 当前模型仅支持整图参考，将使用九宫整图作为单张参考图 -> verify: source scan and UI review
- [ ] 不增加生成前二次确认；状态只做被动展示和 blocker -> verify: 用户点击生成即可走默认 9-reference route
- [ ] 保留裁剪单格作为关键帧动作，但不影响九宫 9-panel references -> verify: selected panel path still updates start keyframe only

Suggested commands:

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts
npm run build
```

## Task 10: End-To-End Verification

- [ ] 运行 targeted tests -> verify: routing、audit、StageDirector source contract pass
- [ ] 运行 UTF-8 检查 -> verify: `npm run check:utf8`
- [ ] 运行构建 -> verify: `npm run build`
- [ ] 使用导出的“小兽过桥”项目或等价 fixture 做一次生成前审计 -> verify: `videoInputMode = storyboard-grid` 且 approved grid 时 audit 显示 9 storyboard references sent
- [ ] 使用“小兽”官方图做九宫验收 fixture -> verify: 有身体/长肢体/人形站姿的 panel 被拒绝，保持球形无身体的 panel 通过
- [ ] 检查分镜文案 -> verify: 不出现会改写角色形象的 risky wording，或已被记录为 rewrite warning
- [ ] 检查真实 provider payload -> verify: `content[]` 中包含 9 个 image items，role 都是 `reference_image`，且没有 `first_frame` / `last_frame`
- [ ] 如进行真实视频生成，记录 provider/model、payload source ids、artifact path/hash 和人工 verdict -> verify: 不把工程通过写成真实视频 pass
