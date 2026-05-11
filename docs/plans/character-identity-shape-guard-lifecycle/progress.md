# Character Identity Shape Guard Lifecycle Progress

## 2026-05-08

### Implementation Gate

- 当前阶段：implementation / verification。
- 用户已明确允许进入实现。
- 最小边界：busy UX、`角色定妆` 概念收敛、角色级 guard lifecycle、下游 prompt/audit 复用。
- 非目标：selected-panel repair、panel-first generation、全局任务中心、provider 专用 identity metadata 字段。

### 已完成

- `CastingPackReviewModal` 增加高权重 busy banner：`正在生成角色定妆`。
- busy 阶段展示：`上传图解析 -> 造型九宫生成 -> 形体守卫提炼 -> 等待人工验收`。
- busy 阶段禁用候选选择、局部修正、`通过` / `失败` / `全部通过` / `确认并锁定角色定妆`。
- 角色卡片和 modal 用户文案收敛到 `角色定妆` / `查看/验收定妆`。
- official pack approval 后调用 `ensureCharacterIdentityShapeGuardDraft()`，生成 `auto-generated / pending-review` guard draft。
- 新增 `getIdentityShapeGuardsForShot()` 与 shared `formatIdentityShapeGuardUsagesForPrompt()`。
- storyboard/keyframe/video prompt 复用同一份 guard usage。
- video audit 记录 `identityShapeGuards`，pending-review guard 产生 `identity-shape-guard-pending-review` warning。
- provider request manifest 继续区分 prompt text enforcement 和 audit metadata，不虚构 provider guard 字段。

### Verification

```bash
node --test tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/videoServiceSeedancePayload.test.ts
```

- Result: 72 tests pass.

```bash
node --test tests/characterCastingAcceptanceFixture.test.ts tests/stageContractAcceptanceManifestService.test.ts tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/videoServiceSeedancePayload.test.ts
```

- Result: 86 tests pass.

```bash
npm run check:utf8
```

- Result: passed, 598 files checked.

```bash
npm run build
```

- Result: passed.
- Notes: Vite 保留现有 large chunk warning；另有 `shotService.ts` dynamic import 提示，但构建成功。

### Real Acceptance

Command:

```bash
node scripts/accept-character-casting-storyboard.mjs \
  --project-json /Users/zzh/Downloads/bigbanana_project_sproj_moh9d7sy_2cxx_2026-05-07T07-49-48-338Z.json \
  --character-image /Users/zzh/Desktop/xiaoshou.png \
  --output-dir docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v1 \
  --limit 1 \
  --panel-count 9 \
  --image-model gemini-3.1-flash-image-preview \
  --pack-verdict pass \
  --pack-review-note "Using generated role casting pack to exercise character-level identityShapeGuard lifecycle; storyboard/video pass still requires manual artifact review."
```

Output:

- Report: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v1/report.md`
- Manifest: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v1/manifest.json`
- Storyboard: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v1/01-shot-1-storyboard.png`
- Storyboard sha256: `585b6f474c959babd34c716d7ccb25ffcee3a31ae24da4eedc48f662c6d9a78a`
- Provider/model: `antsk/gemini-3.1-flash-image-preview`
- Sent refs: official source, official turnaround sheet, `scene_1`, `prop_1`, `prop_2`
- Guard: `identityShapeGuardVersion: 1`, `source: auto-generated`, `status: pending-review`
- Report status: `generated_pending_human_review`
- Manual verdict: `pending-review`

Assistant visual note:

- The generated storyboard includes readable title text at the top. This violates the no-text rule, so it must not be recorded as pass without repair/regeneration and user manual verdict.

### Real Acceptance Rerun

Command:

```bash
node scripts/accept-character-casting-storyboard.mjs \
  --project-json /Users/zzh/Downloads/bigbanana_project_sproj_moh9d7sy_2cxx_2026-05-07T07-49-48-338Z.json \
  --character-image /Users/zzh/Desktop/xiaoshou.png \
  --output-dir docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v2 \
  --limit 1 \
  --panel-count 9 \
  --image-model gemini-3.1-flash-image-preview \
  --pack-verdict pass \
  --pack-review-note "Second rerun with unchanged runner/prompt after v1 showed readable title text; storyboard/video pass still requires manual artifact review."
```

Output:

- Report: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v2/report.md`
- Manifest: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v2/manifest.json`
- Storyboard: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v2/01-shot-1-storyboard.png`
- Storyboard sha256: `9c2e840acc1dce5ff219347a5eadba6e6449dc4b137c10e5d8a441f273f0f536`
- Provider/model: `antsk/gemini-3.1-flash-image-preview`
- Report status: `generated_pending_human_review`
- Manual verdict: `pending-review`

Assistant visual note:

- The rerun removed the top title but generated readable panel labels `P1` through `P9`. This still violates the no-text rule.
- The audit prompt still contains `ABSOLUTE NO-TEXT RULE` and `HARD RULE`, so this is a model compliance failure induced by the current storyboard-grid prompt shape, likely the `storyboard contact sheet` wording and numbered `Panel` list.

### Root Cause Follow-up

Root cause:

- `buildNineGridImageRequest()` 的 raw prompt 仍包含 no-text 和九宫布局规则，但 `generateImage()` 对带参考图请求会重新包装 provider prompt。
- 旧 wrapper 将整段 raw prompt 当作普通 `Primary prompt`，先压到约 `2800` chars，再在最终 `5000` chars guardrail 内二次压缩。
- 本次角色定妆 + `identityShapeGuard` + official lock 前置内容变长后，九宫布局、9 个 panel 动作和 no-text 规则被推到 raw prompt 后段；实际 provider prompt 不稳定保留这些关键规则。
- 九宫模板里的 `storyboard contact sheet` 和 `Panel {index}` 也会诱导模型生成标题或角标。

Fix:

- 为 `outputMode: storyboard-grid` 增加专用 reference prompt wrapper。
- provider prompt 优先保留：unlabeled grid layout、no text/no label rules、9 个 cell action instructions、identity/continuity summary。
- 长角色/guard 描述只进入 compact summary，不再挤掉九宫结构规则。
- 九宫 image template 改为 `unlabeled storyboard grid image` 和 `Unlabeled {position} cell`，不再使用 `contact sheet` / `Panel {index}` 文案。

Verification:

```bash
node --test tests/storyboardGridImagePromptCompaction.test.ts
```

- Result: passed.
- The intercepted provider prompt remains under `5000` chars and preserves `UNLABELED STORYBOARD GRID`, `3 rows x 3 columns`, `ZERO readable text`, `no panel labels`, `Top-Left`, `Bottom-Right`, and panel action 1/9 after compaction.

```bash
node --test tests/storyboardGridImagePromptCompaction.test.ts tests/nineGridImageRequest.test.ts tests/stageDirectorCharacterConsistency.test.ts tests/generationAuditService.test.ts tests/characterCastingOfficialPack.test.ts tests/videoServiceSeedancePayload.test.ts
```

- Result: 76 tests pass.

Post-fix real acceptance:

```bash
node scripts/accept-character-casting-storyboard.mjs \
  --project-json /Users/zzh/Downloads/bigbanana_project_sproj_moh9d7sy_2cxx_2026-05-07T07-49-48-338Z.json \
  --character-image /Users/zzh/Desktop/xiaoshou.png \
  --output-dir docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v3-postfix \
  --limit 1 \
  --panel-count 9 \
  --image-model gemini-3.1-flash-image-preview \
  --pack-verdict pass \
  --pack-review-note "Post-fix rerun after storyboard-grid provider prompt compaction now preserves unlabeled grid and no-text rules; storyboard/video pass still requires manual artifact review."
```

Output:

- Report: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v3-postfix/report.md`
- Manifest: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v3-postfix/manifest.json`
- Storyboard: `docs/plans/character-identity-shape-guard-lifecycle/artifacts-real-acceptance-2026-05-08-guard-lifecycle-v3-postfix/01-shot-1-storyboard.png`
- Storyboard sha256: `eff3634a0008f50115fc93aa37a5ad82004086d5eef95edb6334b4b42e2553ec`
- Provider/model: `antsk/gemini-3.1-flash-image-preview`
- Report status: `generated_pending_human_review`
- Manual verdict: `pending-review`

Assistant visual note:

- The post-fix generated storyboard has a 3x3 layout and no visible title, panel labels, `P1`-style corner codes, captions, or readable text.
- This resolves the observed no-text regression in v1/v2, but final product acceptance remains pending manual review of character, scene, prop, and action fidelity.

Additional verification:

```bash
npm run check:utf8
npm run build
```

- Result: both passed.
- Notes: Vite keeps the existing large chunk warning and `shotService.ts` dynamic import note.

### Current Status

- Engineering path: verified.
- Real artifact path: generated three times; v3 is post-fix.
- Product acceptance: `pending-review`, not complete/pass until the post-fix real storyboard artifact is manually reviewed for all continuity criteria.
