# Progress: 角色官方锁定复用造型九宫格

## 2026-04-27 Spec / Plan

- 已按项目新 workflow 执行，不使用 `writing-plans`。
- 已读取：
  - `docs/governance/workflow.md`
  - `docs/governance/coding-workflow.md`
- 已创建 OpenSpec change：
  - `openspec/changes/character-turnaround-official-lock/proposal.md`
  - `openspec/changes/character-turnaround-official-lock/design.md`
  - `openspec/changes/character-turnaround-official-lock/tasks.md`
  - `openspec/changes/character-turnaround-official-lock/specs/character-casting/spec.md`
- 已创建计划：
  - `docs/plans/character-turnaround-official-lock/task_plan.md`
- 当前状态：
  - spec / plan 已建立。
  - 未进入实现。
  - 未进行新的真实视觉验收。

## 2026-04-27 A/B 方案补充

- 用户补充关键约束：
  - A 方案是此前偏离系统设计的方案，且已有历史代码，后续需要清理错误链路。
  - 但 A 方案生成的九宫图片反而符合当前要求，说明其中有可复用的生成能力。
  - B 方案目标链路正确，但前面测试过的一版生成图像完全不对，不能直接推进 official lock。
- 已更新：
  - `openspec/changes/character-turnaround-official-lock/proposal.md`
  - `openspec/changes/character-turnaround-official-lock/design.md`
  - `openspec/changes/character-turnaround-official-lock/tasks.md`
  - `docs/plans/character-turnaround-official-lock/task_plan.md`
- 新执行边界：
  - 先定位 A 中有效的九宫图生成因素。
  - 再把有效能力迁移到 `character.turnaround` 生成链路。
  - 同时清理 A 中绕过 turnaround review 的 official lock 状态写入。
  - B 路径真实生成图像通过前，不允许继续推进 official pack approval。

## 2026-04-27 Implementation Scan

- 已读取：
  - `docs/stacks/frontend-web.md`
- A 中可复用的九宫生成因素：
  - `services/characterCastingPackGenerationService.ts` 的 `buildCharacterOfficialPackPrompt()` 明确把上传源图作为唯一身份源，并强化了不重设计、不拟人化、不转成直立猫、不加长四肢、不新增尾巴/衣服/道具/文字/水印等约束。
  - `services/characterCastingPackGenerationService.ts` 使用 `referenceImages = [sourceImage, templateImage]`，其中第一张图是身份 source of truth，第二张仅作为 3x3 layout guide。
  - `services/characterCastingPackGenerationService.ts` 对单视图源图走 `generateImage(..., '1:1', ..., CHARACTER_OFFICIAL_PACK_NEGATIVE_PROMPT, { referencePackType: 'character-pack-generation' })`。
  - `services/ai/visualService.ts` 已存在 `character-pack-generation` route：明确 reformat / complete uploaded character reference into a 3x3 turnaround sheet，并禁止 scene / camera / storyboard / cinematic shot context。
  - A 的 negative prompt 已覆盖 `watermark`, `text overlay`, `logo`, `signature`, `beige bear`, `panda`, `dog`, `long arms`, `long legs`, `tail`, `wings`, `horns`, `extra limbs`, `clothing`, `props`, `redesign`, `different character`。
- B 当前生成不达标的优先假设：
  - `generateCharacterTurnaroundImage()` 走 `{ referencePackType: 'character' }`，prompt 是通用 turnaround/reference sheet，缺少 A 路径的 source-of-truth、no redesign、no upright cat、no added anatomy、no storyboard context 和 negative prompt 约束。
  - 最小验证方式：先让 `character.turnaround` 生成入口复用 A 的 pack-generation prompt / route / negative prompt，再用同一小兽源图真实生成一张 `character.turnaround.imageUrl` 做人工验收。
- A 中必须清理或降级的错误状态链路：
  - `services/characterCastingPackGenerationService.ts` 可以保留为 runner / compatibility，但产品 UI 默认不应调用 `generateCharacterOfficialPack()` 直接生成 official pack。
  - `components/StageAssets/index.tsx` 当前 `handleConfirmCharacterCasting()` 会使用 `character.casting.officialPack?.turnaroundSheetImage || turnaroundImage` 直接写 `officialPack.status = 'approved'` 和 `casting.status = 'pack-approved'`，需要先要求 `turnaround.reviewStatus = 'approved'`。
  - `services/characterCastingPackService.ts` 当前 `buildOfficialPackFromCharacterTurnaround()` 只要求 `turnaround.status === 'completed'`，需要改为 completed + approved review 才允许包装。
- 迁移决策：
  - 保留 A 的 prompt / reference order / `referencePackType = 'character-pack-generation'` / `1:1` / negative prompt。
  - 将上述生成能力迁移到 `generateCharacterTurnaroundImage()` 或等价造型九宫格生成入口。
  - 清理产品 UI 中仅凭 completed turnaround 进入 official lock 的路径。

## 2026-04-27 Implementation

- 已实现 `character.turnaround.reviewStatus`：
  - 字段取值：`pending | approved | rejected`。
  - `completed` 只代表图片生成完成；只有 `reviewStatus = 'approved'` 才能包装 official pack。
- 已调整 `services/characterCastingPackService.ts`：
  - 新增 `isCharacterTurnaroundApproved()` 与 `getCharacterApprovedTurnaroundImage()`。
  - `buildOfficialPackFromCharacterTurnaround()` 改为只接受 approved turnaround。
- 已迁移 A 的有效九宫生成能力到 B 路径：
  - `generateCharacterTurnaroundImage()` 现在使用 `CHARACTER_OFFICIAL_PACK_NEGATIVE_PROMPT`。
  - `generateCharacterTurnaroundImage()` 现在使用 `{ referencePackType: 'character-pack-generation' }`。
  - prompt 增加 source-of-truth、no redesign、no added anatomy、no text/watermark、no storyboard/cinematic context 约束。
- 已调整产品 UI gate：
  - 造型九宫格生成完成后写 `reviewStatus = 'pending'`。
  - 编辑 panel 后重新置为 `pending`，避免修改后沿用旧 approval。
  - `TurnaroundModal` 增加“通过 / 退回”验收入口。
  - 官方锁定入口只接受 `getCharacterApprovedTurnaroundImage()`。
  - `handleConfirmCharacterCasting()` 不再用 completed turnaround 或 source image 直接写 approved official pack。
- 验证：
  - 已先观察失败：`node --test tests/characterCastingOfficialPack.test.ts` 中 “completed turnaround without approved review cannot be wrapped as official pack” 失败，证明旧逻辑会误包装。
  - 已通过：`node --test tests/characterCastingOfficialPack.test.ts tests/characterCastingPackGenerationService.test.ts tests/characterCastingConfigService.test.ts tests/stageDirectorCharacterConsistency.test.ts`。
  - 已通过：`npm run check:utf8`。
  - 已通过：`npm run build`。
  - build 仍有既有 Vite chunk size warning，不影响本次构建通过。
  - 全量 `node --test tests/*.test.ts` 有 1 个无关失败：`tests/brandPlatformConfig.test.ts` 期望 `OFFICIAL_WEBSITE_URL` 匹配 `https://rebuild.xima.ai`，当前 `constants/brand.ts` 为 `https://xima.ai/`；该问题已在旧验收文档中出现，不属于本次角色官方锁定链路改动。
- 未完成：
  - 尚未做真实小兽造型九宫格生成验收。
  - 尚未做 approved turnaround 后的 storyboard / keyframe 真实验收。

## 2026-04-27 StageDirector Integration

- 已补阶段 4 验证：
  - `tests/stageDirectorCharacterConsistency.test.ts` 增加 “shot reference image selection does not report official lock for unapproved pack evidence”。
  - 该测试覆盖：即使 `casting.status = 'pack-approved'` 且 `officialPack.status = 'approved'`，只要 pack 没有 generated `turnaroundSheetImage` 证据，StageDirector 不能报告 `hasOfficialCharacterLock = true`，也不能把 source / weak reference 冒充官方锁定。
- 已验证：
  - `node --test tests/stageDirectorCharacterConsistency.test.ts` 通过，13 个测试通过。
- 当前阶段状态：
  - 阶段 4 已完成。
  - 下一步仍是阶段 5 真实视觉验收。

## 2026-04-27 Visual Acceptance Attempt

- 已运行迁移后的 B 路径真实验收 runner：
  - command: `node scripts/accept-character-turnaround-official-lock.mjs`
  - output dir: `docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v1/`
  - source image: `/Users/zzh/Desktop/xiaoshou.png`
  - project json: `/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json`
  - active chat model: `gpt-5.4`
  - active image model: `xima-doubao-seedream-5-0-260128`
- 已成功生成并保存：
  - `casting-config.json`
  - `turnaround-panels.json`
  - `source.png`
  - `manifest.json`
- 造型九宫格图片生成结果：`blocked`
  - `generateCharacterTurnaroundImage()` 已进入真实图片模型调用。
  - 图片请求使用迁移后的 `referencePackType = 'character-pack-generation'`。
  - 外部图片接口在上传请求后关闭连接，错误为 `fetch failed` / `UND_ERR_SOCKET other side closed`。
  - 因没有返回图片，未生成 `turnaround.png`，无法进行人工视觉 pass。
- 验收结论：
  - 阶段 5 未通过，状态为 `blocked`。
  - 按 spec，不能继续 official lock。
  - storyboard / keyframe 真实验收未启动。
- 下一步建议：
  - 先解决 B 路径真实图片生成阻断。优先检查上传源图过大导致平台关闭连接的可能性：当前 `xiaoshou.png` 为 `6431 x 1180`，artifact 中 source 为约 `7.0M`，请求日志显示上传写入约 `17MB` 后连接被关闭。
  - 可选最小修复方向：在 `character.turnaround` 真实生成入口对超大参考图做尺寸/体积压缩，或复用 A 路径的 source-derived strategy 先裁出可上传的 3x3 source reference，再进入模型补全。

## 2026-04-27 Visual Acceptance Correction

- 已纠正 v1 视觉结论：
  - v1 图像路径：`docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v1/turnaround.jpg`
  - 结论：`fail`
  - 原因：虽然生成了 3x3 图，但模型重绘后把小兽改成更光滑、更扁的方块公仔，明显弱于此前 A 方案图；不能判为“基本达标”。
  - 已把 v1 `manifest.json` 更新为 `review.status = fail`、`turnaroundImage.reviewStatus = rejected`。
- 已确认 A 方案最低达标基线：
  - A 图像路径：`docs/plans/character-casting-offset-acceptance/artifacts-config-pack-env/official-pack/turnaroundSheet.png`
  - A manifest 标记：`generationMode = source-derived`
  - 关键原因：A 图不是模型自由重绘，而是从宽幅多视图源图派生/重排，保留了小兽原图中的毛发轮廓、脸部比例、眼线/眉点、短爪和低矮团子结构。
- 已将 A 的有效能力迁移到 B 的正确状态链路：
  - 产品 UI：`components/StageAssets/index.tsx` 在生成 `character.turnaround.imageUrl` 时，先调用 `deriveBrowserSourceTurnaroundSheetImage()`；只有源图不满足宽幅多视图条件时才调用 `generateCharacterTurnaroundImage()`。
  - `character.turnaround` 增加 `generationMode: source-derived | ai-generated`，用于区分源图派生和模型生成。
  - 验收 runner：`scripts/accept-character-turnaround-official-lock.mjs` 同步增加 Node 侧 `source-derived` 生成；同时保留超大 PNG 上传参考图压缩，避免真实模型上传被平台断开。
- 已运行 v2 真实验收 runner：
  - command: `node scripts/accept-character-turnaround-official-lock.mjs --output-dir docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v2`
  - output image: `docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v2/turnaround-source-derived.png`
  - sha256: `fbc347f3661f57d880b48a3950278f90b9fa3cc439467fcfc05a87e9e93e646b`
  - 结论：`pass`
  - 说明：v2 与 A 基线同源派生，避免模型重绘，保留小兽身份；可以作为 `character.turnaround.reviewStatus = approved` 的候选。
- 当前阶段状态：
  - 阶段 5 的“造型九宫格真实验收”已通过 v2。
  - 尚未继续 approved turnaround 后的 storyboard / keyframe 真实验收。

## 2026-04-27 Storyboard Acceptance Attempt

- 已修复 `scripts/accept-character-casting-storyboard.mjs` 的本地 TS 模块加载方式：
  - 原问题：直接 `node` 执行时，`services/ai/shotService.ts` 中的 extensionless `../../types` import 触发 Node ESM `ERR_UNSUPPORTED_DIR_IMPORT`。
  - 处理方式：与新 runner 一致，改为通过 Vite SSR `ssrLoadModule()` 加载项目 TS 模块。
- 已运行 approved pack 后的最小 storyboard 验收：
  - command: `node scripts/accept-character-casting-storyboard.mjs --pack-verdict pass --limit 1 --storyboard-character-mode asset-lock --output-dir docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v2-storyboard`
  - pack mode: `source-derived`
  - storyboard mode: `asset-locked-composite`
  - output image: `docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v2-storyboard/01-shot-1-storyboard.png`
- 当前结论：
  - 角色没有被模型重绘，identity drift 风险已被 asset-locked composite 避开。
  - 但 storyboard 构图仍需人工复核；当前图更像资产锁定合成验证，不是最终可用分镜画面。
  - 因此阶段 5 后半段仍为 `pending-human-review`，不能写成最终 pass。

## 2026-04-27 Storyboard Acceptance Correction

- 已修正 asset-locked storyboard 的合成构图：
  - `services/browserAssetLockedStoryboardService.ts`
  - `scripts/accept-character-casting-storyboard.mjs`
- 修正内容：
  - 缩小角色最大尺寸。
  - 增加 `maxDrawWidth` 与 `maxDrawHeight` 双重约束。
  - 将 `drawY` clamp 到 panel 内，避免主体底部或头部被裁切。
- 已补 source-scan 测试：
  - `tests/characterCastingAcceptanceFixture.test.ts` 覆盖 runner 与 browser service 都使用 panel bound placement。
- 已运行 v3 storyboard 验收：
  - command: `node scripts/accept-character-casting-storyboard.mjs --pack-verdict pass --limit 1 --storyboard-character-mode asset-lock --output-dir docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v3-storyboard`
  - output image: `docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v3-storyboard/01-shot-1-storyboard.png`
  - manifest: `docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v3-storyboard/manifest.json`
- 当前结论：
  - storyboard identity / crop 验收：`pass`
  - 原因：角色来自 approved source-derived official pack 合成，不经过模型重绘；v3 图中小兽主体未再被 panel 裁切。
  - 限制：这仍是 identity/crop 验收样本，不等同最终电影感 keyframe 验收。
  - 下一步：进入 keyframe / cinematic acceptance，验证最终关键帧生成是否能在保持角色身份的同时满足画面叙事质量。
