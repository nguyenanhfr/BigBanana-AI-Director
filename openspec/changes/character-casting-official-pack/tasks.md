# Change Tasks: character-casting-official-pack

> 2026-04-25 status correction: Tasks 1-5 finished the model, UI, StageDirector routing, and prompt field integration. The acceptance runner previously copied the uploaded source PNG into every `officialPack` image slot and marked it approved. That did not implement the product path `upload source -> generate official pack -> approve pack -> storyboard`.
>
> 2026-04-25 second correction: the four independent generated slot images are also not the final product path. The official pack must be a generated 3x3 `turnaroundSheetImage`; slot fields are compatibility only. Final acceptance remains open until this generated pack passes high-fidelity review and storyboard generation from that approved pack also passes.
>
> 2026-04-25 third correction: multi-view source images should be source-derived into the pack without model redraw. Single-view images use the dedicated `character-pack-generation` route, not the storyboard `character-pack-lock` wrapper.

## Task 1: Add Official Pack Data Model

- [x] 扩展 `types.ts`，新增 `CharacterOfficialPackStatus`、`CharacterOfficialPackChecklistItem`、`CharacterOfficialPack` 和 `CharacterCastingData.officialPack` -> verify: TypeScript build accepts the new model
- [x] 新增 `services/characterCastingPackService.ts`，提供 `isCharacterOfficialPackApproved()`、`getCharacterOfficialPackImages()`、`buildDefaultOfficialPackChecklist()`、`getCharacterOfficialPackStatusLabel()` -> verify: `node --test tests/characterCastingOfficialPack.test.ts`
- [x] 测试 `referenceImage` alone、`casting.status = locked`、`canonicalImage` 都不代表 official completion -> verify: targeted tests fail before implementation and pass after implementation
- [x] 新增 `turnaroundSheetImage` 作为 approved official pack 的必要 generated evidence；source-only 和 slot-only pack 都不得通过 -> verify: `tests/characterCastingOfficialPack.test.ts`

## Task 2: Replace Direct Lock Upload Flow

- [x] 修改 `components/StageAssets/index.tsx`，上传标准图后进入 pack generation/review，而不是 `direct-lock -> locked` -> verify: upload source scan and casting tests confirm no direct completion
- [x] 修改 `services/characterCastingService.ts`，旧 `isCharacterCastingLocked()` 语义委托到 approved official pack 或降级为 legacy helper -> verify: direct-lock rejection tests pass
- [x] 保留 `shapeReferenceImage` 弱参考入口，不写入 official pack -> verify: existing shape reference tests still pass

## Task 3: Build Pack Review UI

- [x] 新增 `components/StageAssets/CastingPackReviewModal.tsx` -> verify: source scan requires `确认并锁定官方定妆包`、`重新生成整包`、`只修正脸部`、`只修正体型/轮廓`
- [x] review modal 展示 source、generated 3x3 `turnaroundSheetImage`、兼容图和 checklist -> verify: source scan / component tests cover expected labels
- [x] approve button 在核心 checklist 有 `pending` 或 `fail` 时禁用 -> verify: modal logic tests cover disabled/enabled states
- [x] `components/StageAssets/CharacterCard.tsx` 显示 `未上传标准图`、`定妆包生成中`、`定妆包待验收`、`官方定妆包已锁定`、`定妆包需修正` -> verify: source scan covers labels

## Task 4: Route StageDirector Through Official Pack

- [x] 修改 `services/characterConsistencyService.ts`，approved official pack 图组优先于 selected variation、legacy reference、scene/prop -> verify: `tests/stageDirectorCharacterConsistency.test.ts`
- [x] 修改 `components/StageDirector/index.tsx` 和相关子组件，只在 `officialPack.status === 'approved'` 时启用官方定妆主链路 -> verify: unapproved pack does not expose official lock
- [x] `SceneContext` 显示 `官方定妆包已锁定`、`定妆包待验收`、`未定妆`，不把 legacy reference 显示为 official -> verify: source scan / targeted tests
- [x] reference slot 受限时保留 official pack 图，场景/道具图后置 -> verify: max reference limit test passes

## Task 5: Replace Prompt Routing

- [x] `services/ai/visualService.ts` 新增 `character-pack-lock` 和 `character-pack-repair` prompt 语义 -> verify: tests assert exact reference pack type handling
- [x] `services/ai/shotService.ts` 在 approved pack 主链路传入 `referencePackType: 'character-pack-lock'` -> verify: shot generation option tests pass
- [x] 漂移重修传入 `character-pack-repair`，并包含当前失败图、official pack 图和原镜头动作/构图/机位 -> verify: repair payload tests pass
- [x] 旧 `character-lock` 保留为 legacy compatibility，但不得用于新 official pack 主链路 -> verify: search for remaining usages and document/deprecate each one

## Task 6: Update Acceptance Runner And Real Pack Gate

- [x] 修改 `scripts/accept-character-casting-storyboard.mjs`，clean project 使用 `casting.officialPack.status = 'approved'`，不只注入 `canonicalImage` -> verify: runner manifest reports `hasOfficialPack: true`
- [x] runner 必须显式加载项目根目录 `.env` 中的真实模型凭证；`.env` 缺失或目标模型 key/channel 不可用时只能记录 `blocked`，不能记为 pass -> verify: runner startup and manifest record env-backed real-model execution without printing secrets
- [x] manifest 记录 `officialPackStatus`、`referencePackType`、pack image count、model id、output path 和人工结论 -> verify: generated manifest contains all fields
- [x] runner 不把 generated image 产出等同于 pass；真实角色漂移时必须记录 fail -> verify: acceptance report distinguishes pass/fail/blocked
- [x] runner/service 必须先用上传源图生成真实官方定妆包产物，并输出 pack manifest -> verify: `artifacts-generated-pack-env/official-pack/manifest.json` contains generated pack artifacts before any storyboard generation starts
- [x] runner 和产品 UI 必须复用同一个 `generateCharacterOfficialPack()` 生成服务，不得各自维护 prompt 或 slot loop -> verify: source scan tests fail before fix and pass after fix
- [x] runner 生成 pack 时输出单张 `official-pack/turnaroundSheet.png`，并把 `turnaroundSheetImage` 写入 `officialPack` -> verify: runner source and manifest field tests
- [x] 宽幅多视角源图优先走 source-derived pack，不调用图片模型重画角色 -> verify: `tests/characterCastingPackGenerationService.test.ts`
- [x] 单视角图片走专用 `character-pack-generation` route，不再复用 shot/cinematic wrapper -> verify: `tests/characterCastingPackGenerationService.test.ts`
- [x] pack 验收门禁必须检查真实生成的 pack 与上传源图高保真一致；未通过时不能写入 `officialPack.status = 'approved'`，也不能进入 storyboard runner -> verify: `artifacts-generated-pack-env/manifest.json` records `failed_pack_review`, `pack.status = rejected`, and zero storyboard shots
- [x] storyboard runner 必须只消费已经通过验收的 generated official pack images；不得把同一张 source image 复制到全部 pack slots 后当作 approved pack -> verify: source-only approved pack tests fail before fix and pass after fix; runner requires `--pack-verdict pass` before storyboard
- [x] 使用 `.env` 真实 key 重跑新的 `turnaroundSheetImage` pack stage；pack 未通过时继续阻止 storyboard -> verify: `artifacts-turnaround-sheet-pack-env-retry1/official-pack/turnaroundSheet.png`, manifest records `failed_pack_review`, and zero storyboard shots

## Task 7: Clean Up V1 Code And Tests

- [x] 删除或降级 `components/StageAssets/CastingLockModal.tsx`，新上传流程不得调用它 -> verify: source search confirms no new flow import
- [x] 移除 `repairCandidates` / 三张候选图作为最终定妆入口，产品上传后生成九宫 pack -> verify: `StageAssets` source scan does not contain `generateCharacterCastingCandidates`
- [x] 删除 runner 内部四个独立 slot 的 pack generation loop -> verify: source scan does not contain `buildOfficialPackPrompt` or `const slots = [`
- [x] 更新 `tests/characterCastingOfficialLock.test.ts`，不再把 `referenceImage = canonicalImage` 当作 success -> verify: old assumptions removed
- [x] 搜索旧路径并逐项处理：`direct-lock|character-lock|CastingLockModal|referenceImage = canonicalImage|official-lock|repairCandidates|isCharacterCastingLocked` -> verify: remaining matches are compatibility or docs only

## Task 8: Final Verification

- [x] 运行 targeted tests -> verify: `node --test tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts`
- [x] 运行 UTF-8 检查 -> verify: `npm run check:utf8`
- [x] 运行 production build -> verify: `npm run build`
- [x] 使用项目根目录 `.env` 中的真实 key 运行 one-shot storyboard runner，并记录当前 harness 结果 -> verify: `artifacts-official-pack-env/manifest.json` records env-backed model id/channel, output artifact path, and `failed_human_review`
- [x] 人工检查当前 harness 生成图；出现尾巴、长四肢、普通猫型和水印，最终记录为 fail -> verify: acceptance report includes the human visual verdict and reason
- [x] 使用 `.env` 真实 key 运行 `source upload -> generated official pack -> pack acceptance`；pack 未通过时不得触发 storyboard -> verify: `artifacts-generated-pack-env/manifest.json` records env-backed generated pack and `failed_pack_review`
- [x] 使用 `.env` 真实 key 运行 `source upload -> generated turnaroundSheetImage pack -> pack acceptance`；pack 未通过时不得触发 storyboard -> verify: `artifacts-turnaround-sheet-pack-env-retry1/manifest.json` records env-backed generated pack fail and blocked storyboard
- [x] 使用 `.env` 真实 key 运行 `source-derived pack -> storyboard`；pack 阶段通过但 storyboard 仍失败 -> verify: `artifacts-source-derived-storyboard-env/manifest.json` records `failed_human_review`
- [ ] 产品定义最终验收：官方定妆包高保真通过，随后真实分镜中角色无尾巴、无长四肢、非普通猫型、无错误配件、无水印/文字 -> verify: final acceptance report records pass with pack artifacts and storyboard artifacts
