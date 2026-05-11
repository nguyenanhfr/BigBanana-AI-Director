# Character Casting Official Pack Implementation Plan

> Migration note: this legacy `docs/superpowers` implementation plan has been converted to the current workflow under `openspec/changes/character-casting-official-pack/`. Keep this file as historical planning context; use `openspec/changes/character-casting-official-pack/tasks.md` for new execution tracking.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans or equivalent task-by-task execution workflow. Track progress by completing checklist items in order and keep changes small and reviewable.

**Goal:** 将 v1 “上传图直接官方锁定”升级为 “上传图生成官方角色定妆包，验收通过后进入分镜主链路”，并清理 v1 中绕过定妆包门禁的旧代码。

**Architecture:** 新主事实来源是 `character.casting.officialPack`，只有 `officialPack.status === 'approved'` 才代表官方定妆完成。上传图只是 source，不能直接让角色进入官方锁定；`StageDirector`、分镜、关键帧、视频和重修都读取官方定妆包图组，而不是弱兼容的 `referenceImage`。

**Tech Stack:** React, TypeScript, existing `StageAssets` / `StageDirector` modules, Node `node:test`, existing image generation adapters and prompt assembly services

---

## File Structure

### New Files

- Create: `components/StageAssets/CastingPackReviewModal.tsx`
  - 展示官方定妆包、验收 checklist、重生成/局部修正操作、确认锁定按钮。
- Create: `services/characterCastingPackService.ts`
  - 生成定妆包数据结构、默认 checklist、状态判断、官方包参考图排序。
- Create: `tests/characterCastingOfficialPack.test.ts`
  - 覆盖官方包状态机、旧 v1 清理、StageDirector 引用官方包图、真实 runner clean project 策略。

### Modified Files

- Modify: `types.ts`
  - 扩展 `CharacterCastingData`，新增 `officialPack` 和 pack 状态。
- Modify: `services/characterCastingService.ts`
  - 清理 v1 `locked` 单图判断，改为委托 `officialPack.status === 'approved'`。
- Modify: `components/StageAssets/index.tsx`
  - 上传标准图后进入 pack generation，不再 direct-lock。
- Modify: `components/StageAssets/CharacterCard.tsx`
  - 状态文案从 `官方定妆锁定` 改为 `官方定妆包待验收 / 已锁定官方定妆包`。
- Modify/Delete: `components/StageAssets/CastingLockModal.tsx`
  - 删除或替换为 `CastingPackReviewModal`。
- Modify: `services/characterConsistencyService.ts`
  - 参考图选择改为 `officialPack` 图组优先。
- Modify: `components/StageDirector/index.tsx`
  - 只对 `officialPack.status === 'approved'` 启用官方定妆包路径。
- Modify: `components/StageDirector/SceneContext.tsx`
  - 显示 `官方定妆包已锁定`，而不是 v1 `定妆锁定`。
- Modify: `services/ai/visualService.ts`
  - 新增 `referencePackType = character-pack-lock | character-pack-repair`，将 `character-lock` 标记为兼容旧路径。
- Modify: `services/ai/shotService.ts`
  - 九宫格生图支持官方包参考图和 `character-pack-lock`。
- Modify: `scripts/accept-character-casting-storyboard.mjs`
  - runner 使用 `officialPack`，不再只注入 `canonicalImage`。

### Existing Files To Reference

- `docs/superpowers/specs/2026-04-24-character-casting-official-lock-design.md`
- `docs/2026-04-25-character-casting-offset-acceptance.md`
- `docs/plans/character-casting-offset-acceptance/progress.md`
- `services/characterConsistencyService.ts`
- `services/ai/visualService.ts`
- `components/StageAssets/index.tsx`
- `components/StageDirector/index.tsx`

---

## Task 1: Update Casting Data Model To Official Pack

**Files:**
- Modify: `types.ts`
- Create: `services/characterCastingPackService.ts`
- Create: `tests/characterCastingOfficialPack.test.ts`

- [ ] **Step 1: Add failing tests for pack-approved state**

Add tests that assert:
- `officialPack.status = approved` means official casting is ready
- `casting.status = locked` without an approved pack is not enough
- `referenceImage` alone is not enough

Run:

```bash
node --test tests/characterCastingOfficialPack.test.ts
```

Expected: FAIL because pack helpers do not exist yet.

- [ ] **Step 2: Extend `CharacterCastingData`**

Add `officialPack`:

```ts
export type CharacterOfficialPackStatus =
  | 'generating'
  | 'review'
  | 'approved'
  | 'rejected'
  | 'repairing'
  | 'failed';

export interface CharacterOfficialPackChecklistItem {
  key: string;
  label: string;
  expected: string;
  status: 'pending' | 'pass' | 'fail';
  notes?: string;
}

export interface CharacterOfficialPack {
  id: string;
  status: CharacterOfficialPackStatus;
  sourceImage: string;
  heroImage?: string;
  turnaroundImage?: string;
  faceCloseupImage?: string;
  silhouetteImage?: string;
  materialSwatchImage?: string;
  identityPrompt?: string;
  negativePrompt?: string;
  fidelityChecklist: CharacterOfficialPackChecklistItem[];
  approvedAt?: number;
  version: number;
}
```

- [ ] **Step 3: Implement pack helpers**

In `services/characterCastingPackService.ts`, implement:

- `isCharacterOfficialPackApproved(character)`
- `getCharacterOfficialPackImages(character)`
- `buildDefaultOfficialPackChecklist(characterName)`
- `getCharacterOfficialPackStatusLabel(character)`

Required image priority:

1. `turnaroundImage`
2. `heroImage`
3. `faceCloseupImage`
4. `silhouetteImage`
5. `materialSwatchImage`
6. `sourceImage`

- [ ] **Step 4: Run model tests**

Run:

```bash
node --test tests/characterCastingOfficialPack.test.ts
```

Expected: PASS.

---

## Task 2: Remove V1 Direct Lock State Machine

**Files:**
- Modify: `services/characterCastingService.ts`
- Modify: `components/StageAssets/index.tsx`
- Modify: `tests/characterCastingOfficialPack.test.ts`

- [ ] **Step 1: Add tests that reject direct-lock completion**

Test that after uploading a high-quality image:
- status becomes `pack-generating` or `officialPack.status = generating/review`
- it does not become `locked`
- it does not enable StageDirector official path until approved

- [ ] **Step 2: Replace upload behavior**

In `StageAssets/index.tsx`, change standard upload flow:

Old v1:

```ts
buildInitialCharacterCastingData(base64, 'direct-lock')
setCastingModalCharId(charId)
```

New v2:

```ts
startOfficialPackGeneration(charId, base64)
```

The upload handler must not write `casting.status = locked`.

- [ ] **Step 3: Deprecate `isCharacterCastingLocked` semantics**

Change `isCharacterCastingLocked(character)` to return `isCharacterOfficialPackApproved(character)` or rename callers to the new helper.

Expected behavior:

```ts
character.casting?.officialPack?.status === 'approved'
```

is the only official completion condition.

- [ ] **Step 4: Run targeted tests**

Run:

```bash
node --test tests/characterCastingOfficialPack.test.ts tests/characterCastingOfficialLock.test.ts
```

Expected:
- New pack tests pass
- Old direct-lock assumptions are either updated or removed

---

## Task 3: Build Official Pack Generation And Review UI

**Files:**
- Create: `components/StageAssets/CastingPackReviewModal.tsx`
- Modify: `components/StageAssets/index.tsx`
- Modify: `components/StageAssets/CharacterCard.tsx`
- Delete or stop using: `components/StageAssets/CastingLockModal.tsx`

- [ ] **Step 1: Add review modal tests by source scan**

Add tests that require:
- `CastingPackReviewModal`
- `确认并锁定官方定妆包`
- `重新生成整包`
- `只修正脸部`
- `只修正体型/轮廓`
- checklist labels for body, face, material, accessories

- [ ] **Step 2: Implement `CastingPackReviewModal`**

The modal must display:
- source image
- `heroImage`
- `turnaroundImage`
- `faceCloseupImage`
- `silhouetteImage`
- checklist with pass/fail controls
- approve button disabled while any core item is `fail` or `pending`

- [ ] **Step 3: Replace `CastingLockModal` usage**

Remove v1 modal usage from `StageAssets/index.tsx`.

Old:

```tsx
<CastingLockModal ... />
```

New:

```tsx
<CastingPackReviewModal ... />
```

- [ ] **Step 4: Update character card status**

Statuses:
- `未上传标准图`
- `定妆包生成中`
- `定妆包待验收`
- `官方定妆包已锁定`
- `定妆包需修正`

- [ ] **Step 5: Run UI/source tests**

Run:

```bash
node --test tests/characterCastingOfficialPack.test.ts
```

Expected: PASS.

---

## Task 4: Route StageDirector Through Official Pack Images

**Files:**
- Modify: `services/characterConsistencyService.ts`
- Modify: `components/StageDirector/utils.ts`
- Modify: `components/StageDirector/index.tsx`
- Modify: `components/StageDirector/SceneContext.tsx`
- Modify: `tests/stageDirectorCharacterConsistency.test.ts`

- [ ] **Step 1: Add failing reference priority tests**

Test:
- approved official pack returns multiple pack images first
- max reference limit keeps pack images before scene/prop images
- unapproved pack does not enable official path
- old `referenceImage` still works as legacy, but `hasOfficialCharacterLock = false`

- [ ] **Step 2: Implement pack image selection**

Replace canonical-only logic:

```ts
getCharacterCanonicalImage(character)
```

with:

```ts
getCharacterOfficialPackImages(character)
```

Only use pack images when approved.

- [ ] **Step 3: Update SceneContext labels**

Display:

- `官方定妆包已锁定`
- `定妆包待验收`
- `未定妆`

Do not show official lock for `referenceImage` alone.

- [ ] **Step 4: Run StageDirector tests**

Run:

```bash
node --test tests/stageDirectorCharacterConsistency.test.ts tests/characterCastingOfficialPack.test.ts
```

Expected: PASS.

---

## Task 5: Replace Prompt Routing With Character Pack Lock

**Files:**
- Modify: `services/ai/visualService.ts`
- Modify: `services/ai/shotService.ts`
- Modify: `tests/characterCastingOfficialPack.test.ts`

- [ ] **Step 1: Add tests for new reference pack types**

Require:
- `character-pack-lock`
- `character-pack-repair`
- old `character-lock` not used by new StageDirector path

- [ ] **Step 2: Implement `character-pack-lock`**

Prompt must explicitly state:
- references are an approved official character pack
- preserve exact body shape, limb count, face, markings, materials, accessories
- no new tails, wings, horns, limbs, clothing, props, markings, or accessories
- pack identity outranks scene variation

- [ ] **Step 3: Implement `character-pack-repair`**

Prompt must include:
- keep current shot composition/action
- remove invented body parts/accessories
- repair back to official pack

- [ ] **Step 4: Update nine-grid generation options**

`generateNineGridImage` should receive:

```ts
referencePackType: hasApprovedOfficialPack ? 'character-pack-lock' : 'shot'
```

- [ ] **Step 5: Run prompt tests**

Run:

```bash
node --test tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts
```

Expected: PASS.

---

## Task 6: Update Acceptance Runner To Use Official Pack

**Files:**
- Modify: `scripts/accept-character-casting-storyboard.mjs`
- Modify: `docs/2026-04-25-character-casting-offset-acceptance.md`
- Modify: `docs/plans/character-casting-offset-acceptance/progress.md`

- [ ] **Step 1: Change runner clean project setup**

Runner must create:

```ts
casting.officialPack = {
  status: 'approved',
  sourceImage,
  heroImage: sourceImage,
  turnaroundImage: sourceImage,
  faceCloseupImage: sourceImage,
  silhouetteImage: sourceImage,
  fidelityChecklist: [...all pass],
  version: 1
}
```

This is a minimum harness until real pack generation exists.

- [ ] **Step 2: Update manifest**

Manifest must report:
- `hasOfficialPack: true`
- `officialPackStatus: approved`
- `referencePackType: character-pack-lock`
- number of pack images passed

- [ ] **Step 3: Run one-shot acceptance**

Run:

```bash
./node_modules/.bin/esbuild scripts/accept-character-casting-storyboard.mjs --bundle --platform=node --format=esm --outfile=/tmp/accept-character-casting-storyboard.bundle.mjs
node /tmp/accept-character-casting-storyboard.bundle.mjs --limit 1 --panel-count 4
```

Expected:
- image is generated or platform/model failure is recorded
- report does not claim pass unless generated image preserves character

---

## Task 7: Clean Up V1 Code And Tests

**Files:**
- Delete or rewrite: `components/StageAssets/CastingLockModal.tsx`
- Rewrite: `tests/characterCastingOfficialLock.test.ts`
- Modify: `services/characterCastingService.ts`
- Modify: `services/ai/visualService.ts`
- Modify: `components/StageDirector/index.tsx`

- [ ] **Step 1: Remove v1 direct confirmation UI**

Delete `CastingLockModal.tsx` if no callers remain.

If temporary compatibility is needed, rename it to make it explicit:

```text
LegacyCastingLockModal
```

and do not expose it in the new upload flow.

- [ ] **Step 2: Remove `repairCandidates` as primary state**

Do not use:

```ts
repairCandidates: ['最大保真', '项目融合', '清洁标准图']
```

as final official lock input.

Move it under optional pack repair metadata only if still needed.

- [ ] **Step 3: Remove tests that treat `referenceImage = canonicalImage` as success**

Replace with:

```ts
assert.equal(character.casting.officialPack.status, 'approved')
```

- [ ] **Step 4: Search for old assumptions**

Run:

```bash
rg -n "direct-lock|character-lock|CastingLockModal|referenceImage = canonicalImage|official-lock|repairCandidates|isCharacterCastingLocked" components services tests docs -S
```

Expected:
- Remaining matches are either migrated, deprecated compatibility, or documented.

- [ ] **Step 5: Run final checks**

Run:

```bash
node --test tests/characterCastingOfficialPack.test.ts tests/stageDirectorCharacterConsistency.test.ts
npm run build
```

Expected:
- Tests pass
- Build passes

---

## Acceptance Summary

Implementation is complete only when:

1. Uploading a role image does not directly mark the character official.
2. Official completion requires `casting.officialPack.status === 'approved'`.
3. StageDirector uses official pack images before scene/prop images.
4. New generation route uses `character-pack-lock`, not v1 `character-lock`.
5. Drift repair uses `character-pack-repair`.
6. V1 direct-lock UI and tests are removed or clearly deprecated.
7. Real acceptance runner uses an official pack and reports generated image quality honestly.
