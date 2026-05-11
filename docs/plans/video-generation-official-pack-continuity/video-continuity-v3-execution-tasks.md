# Video Continuity V3 Tripath Research Implementation Plan

**Goal:** 将 v3 调研方案收敛成可执行任务：先在 research-only 层验证 W 九宫格分镜驱动、Y 首尾帧、X 全能参考对照三路径，再决定是否进入产品实现。

**Architecture:** 采用 Layer A/B/C 分层执行。Layer A 先生成共享角色资产，Layer B 分别生成 W 严格分镜九宫格和 Y 首尾帧对，Layer C 才调用视频模型跑 W/Y/X 对照。每一层独立人工 verdict，任何未通过的层不进入下一层。

**Tech Stack:** React 19 / TypeScript / Vite 项目文档体系，Node `node:test`，本地 research scripts，Seedance official API provider，Markdown task tracking。

---

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 当前阶段：`Phase alpha-doc completed / waiting for Phase alpha-impl Implementation Gate`。
- 本文已整理执行任务和 Phase alpha-doc 矩阵，不修改产品主流程代码。
- 当前不调用真实 provider。
- 后续进入脚本实现前，必须重新输出 Implementation Gate 并获得用户明确允许。

## Source Inputs

本执行计划来自两份用户升级文档：

```text
/Users/zzh/Downloads/video-continuity-quality-first-research-design-v3.md
/Users/zzh/Downloads/video-continuity-keyframe-pivot-plan-v3.md
```

本计划与旧文档的关系：

- `video-continuity-readable-decision-design.md` 是上一轮人工阅读版，下一步“验收旧 runs-v3”已被 v3 推翻。
- `artifacts-video-quality-research/runs-v1/2/3` 归档为入口 C 失败证据，不再作为下一步主线。
- 新主线是 `artifacts-keyframe-pivot/` 下的 Phase alpha / beta / gamma。

## Core Decision

v3 的真实变化不是“继续优化 prompt”，而是重新拆分入口：

| Path | 中文名 | 目的 | 当前地位 |
| --- | --- | --- | --- |
| W | 九宫格分镜驱动 | 验证 Seedance 2.0 多镜头叙事能力 | 主路径 |
| Y | 首尾帧 | 验证单镜头身份硬保真 | 主路径 / 兜底 |
| X | 全能参考对照 | 定位 v1 失败机制 H1/H2/H3/H4 | 机制定位 |
| Z | Veo / Sora 首尾帧 | 仅 W/Y 均失败时备用 | 暂不执行 |

Product Gate 维持关闭：

```text
Product Gate = closed
reason       = W/Y/X paths identified but not validated on this character
```

## File Ownership

### Phase alpha-doc expected files

Create:

- `docs/plans/video-generation-official-pack-continuity/video-continuity-keyframe-pivot-plan-v3.md`
- `docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design-v3.md`
- `docs/plans/video-generation-official-pack-continuity/video-continuity-v3-execution-tasks.md`
- `docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json`
- `docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json`
- `docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json`
- `docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json`

Modify:

- `docs/plans/video-generation-official-pack-continuity/task_plan.md`
- `docs/plans/video-generation-official-pack-continuity/progress.md`
- `docs/plans/video-generation-official-pack-continuity/findings.md`
- `docs/plans/video-generation-official-pack-continuity/video-continuity-readable-decision-design.md`
- `docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design.md`

### Phase alpha-impl expected files

Create:

- `scripts/research-build-character-asset-pack.mjs`
- `scripts/research-build-storyboard-grid.mjs`
- `scripts/research-build-keyframe-pair.mjs`
- `scripts/create-keyframe-pair-contact-sheet.mjs`
- `scripts/extract-multi-shot-boundary-frames.mjs`

Modify:

- `scripts/research-video-continuity-matrix.mjs`
- `scripts/write-video-research-verdict.mjs`

Test:

- Add focused `node:test` coverage under `tests/` for matrix parsing, `role` injection, `@图N` prompt assignment, blocked states, and verdict layer handling.

### Phase alpha-run output directories

Create by scripts:

```text
docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/
├─ phase-alpha/
│  ├─ character-asset-pack-v1/
│  ├─ storyboard-grid-v1/
│  ├─ keyframe-pairs/
│  ├─ runs/
│  └─ research-summary-v3.md
└─ phase-beta/
```

## Phase alpha-doc: 文档与矩阵定义

目标：把 v3 决策和矩阵定义落入项目，形成后续脚本实现的固定输入。

### Task 1: Adopt v3 decision docs

**Files:**

- Create: `docs/plans/video-generation-official-pack-continuity/video-continuity-keyframe-pivot-plan-v3.md`
- Create: `docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design-v3.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/video-continuity-readable-decision-design.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/video-continuity-quality-first-research-design.md`

- [x] Copy the two source docs from `/Users/zzh/Downloads/` into the project docs directory.
- [x] Add a top note to older docs: v3 tripath plan supersedes the older “review old runs-v3” recommendation.
- [x] Either remove old `runs-v3` next-step text from older docs or clearly mark the whole document body as historical below the top note.
- [ ] Run:

```bash
npm run check:utf8
git diff --check
```

Expected:

```text
UTF-8 guardrail passed
no git diff --check output
```

### Task 2: Create Layer A matrix

**Files:**

- Create: `docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json`

Purpose:

- Generate 6-8 shared character assets using Seedream.
- Assets are shared by W and Y paths.

Required run ids:

```text
asset-seedream-front-v1
asset-seedream-side-v1
asset-seedream-3q-v1
asset-seedream-pose-walk-v1
asset-seedream-pose-peek-v1
asset-seedream-pose-rest-v1
```

Required fields:

```json
{
  "schemaVersion": 1,
  "layer": "A",
  "target": "xiaoshou-final-forest-bridge",
  "model": "seedream-4-0-or-4-5",
  "sourceAssets": {
    "targetStoryboard": "docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-storyboard.png"
  },
  "runs": []
}
```

- [x] Add all run definitions with explicit prompt variants.
- [x] Include expected output path for each asset.
- [x] Include acceptance traits and rejected drift patterns.
- [x] Verify JSON parse:

```bash
node -e "JSON.parse(require('fs').readFileSync('docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json','utf8')); console.log('ok')"
```

Expected:

```text
ok
```

### Task 3: Create Layer B-W storyboard grid matrix

**Files:**

- Create: `docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json`

Purpose:

- Generate a strict model-readable storyboard grid for W path.
- Do not reuse the old `target-storyboard.png` as the final W input unless it passes the new W-specific criteria.

Required run ids:

```text
storyboard-grid-seedream-v1
storyboard-grid-regenerate-v2
storyboard-grid-single-panel-stitch-v1
```

Acceptance criteria:

- 9 cells are the same Xiaoshou identity.
- 9 cells form a clear temporal sequence.
- No text, labels, UI borders, comic panel markings, or split-screen artifacts.
- Forest bridge scene remains recognizable.

- [x] Add matrix JSON.
- [x] Include `requiresLayerA: true`.
- [x] Include blocked behavior if Layer A verdict is not `pass`.
- [x] Verify JSON parse with `node -e`.

### Task 4: Create Layer B-Y keyframe pair matrix

**Files:**

- Create: `docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json`

Purpose:

- Generate start/end frame pairs for 1-2 static or low-motion shots.
- These frames are the Y path input.

Required shot ids:

```text
kf-panel01-static-v1
kf-panel05-static-v1
```

Required fields:

```json
{
  "shotId": "kf-panel01-static-v1",
  "startFramePrompt": "...",
  "endFramePrompt": "...",
  "identityLock": "same Xiaoshou identity, same plush material, same accessories",
  "compositionLock": "same shot composition, tiny motion only"
}
```

- [x] Add both shot definitions.
- [x] Include output directories for `start.png`, `end.png`, `keyframe-manifest.json`, `contact-sheet.png`, and `layer-B-verdict.json`.
- [x] Verify JSON parse with `node -e`.

### Task 5: Create Layer C tripath video matrix

**Files:**

- Create: `docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json`

Required runs:

```text
video-W-storyboard-grid-seedance20-v1
video-Y-panel01-seedance15-v1
video-Y-panel05-seedance15-v1
video-X-panel01-naive-v1
video-X-panel01-tagged-v1
video-X-panel01-single-v1
```

Required entry types:

```text
storyboard_sequence
first_last_frame
omni_reference
first_frame
```

Required validation rules:

- `entry: storyboard_sequence` must include W temporal trigger prompt.
- `entry: first_last_frame` must send `role: first_frame` and `role: last_frame`.
- `entry: omni_reference` with `useAtSyntax: false` must not contain `@图N`.
- `entry: omni_reference` with `useAtSyntax: true` must contain explicit `@图N作为...` assignments.
- `entry: first_frame` must only send one image and no `last_frame`.

- [x] Add all six runs.
- [x] Add blocked behavior when Layer B-W or Layer B-Y verdict is missing.
- [x] Add `acceptanceTarget = approved-nine-grid-storyboard-quality`.
- [x] Verify JSON parse with `node -e`.

### Task 6: Update project task tracking

**Files:**

- Modify: `docs/plans/video-generation-official-pack-continuity/task_plan.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/progress.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/findings.md`

- [x] Add Stage 9: `v3 tripath research execution`.
- [x] Mark Product Gate as closed.
- [x] Record that old `runs-v3` are archived as entry C evidence and no longer the next step.
- [x] Record that Phase alpha-doc is docs-only and does not permit product code implementation.
- [x] Verify:

```bash
npm run check:utf8
git diff --check
```

## Phase alpha-impl: Script implementation

进入前必须重新输出 Implementation Gate。

Status 2026-05-03: limited alpha-impl slice completed for Task 10 and Task 11 only. This implemented research-only dry-run validation and layer verdict file routing; it did not implement Layer A/B generation builders, W boundary extraction, real provider execution, or product code changes.

Minimum boundary:

- Implement research-only scripts and dry-run validation.
- Do not modify product UI or product video path.
- Do not call provider during implementation verification.

### Task 7: Implement character asset pack builder

**Files:**

- Create: `scripts/research-build-character-asset-pack.mjs`
- Test: `tests/researchBuildCharacterAssetPack.test.mjs`

Status: implemented as `scripts/research-build-character-asset-pack.mjs`; covered by `tests/researchBuildAlphaArtifacts.test.mjs`.

Behavior:

- Read `character-asset-matrix-v1.json`.
- Validate source images exist.
- Dry-run prints planned requests without calling provider.
- Real run writes `asset-manifest.json`.
- If any image generation fails, write blocked reason and continue unless `--fail-fast`.

Commands:

```bash
node scripts/research-build-character-asset-pack.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/character-asset-pack-v1 \
  --dry-run
```

Expected dry-run:

```text
planned 6 asset runs
provider calls disabled
missing files: 0
```

### Task 8: Implement W storyboard grid builder

**Files:**

- Create: `scripts/research-build-storyboard-grid.mjs`
- Test: `tests/researchBuildStoryboardGrid.test.mjs`

Status: implemented as `scripts/research-build-storyboard-grid.mjs`; covered by `tests/researchBuildAlphaArtifacts.test.mjs`.

Behavior:

- Require Layer A verdict `pass`.
- Read `storyboard-grid-matrix-v1.json`.
- Build one strict storyboard grid request.
- Write `storyboard-grid-manifest.json`.
- Write blocked reason if Layer A is missing or failed.

Dry-run command:

```bash
node scripts/research-build-storyboard-grid.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/storyboard-grid-v1 \
  --dry-run
```

### Task 9: Implement Y keyframe pair builder

**Files:**

- Create: `scripts/research-build-keyframe-pair.mjs`
- Create: `scripts/create-keyframe-pair-contact-sheet.mjs`
- Test: `tests/researchBuildKeyframePair.test.mjs`

Status: implemented as `scripts/research-build-keyframe-pair.mjs` and `scripts/create-keyframe-pair-contact-sheet.mjs`; covered by `tests/researchBuildAlphaArtifacts.test.mjs`.

Behavior:

- Require Layer A verdict `pass`.
- Generate `start.png` and `end.png` for each shot.
- Write `keyframe-manifest.json`.
- Create contact sheet for manual Layer B verdict.

Dry-run command:

```bash
node scripts/research-build-keyframe-pair.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/keyframe-pairs \
  --dry-run
```

### Task 10: Extend video matrix runner for W/Y/X

**Files:**

- Modify: `scripts/research-video-continuity-matrix.mjs`
- Test: `tests/researchVideoContinuityMatrixTripath.test.mjs`

Status: complete for dry-run validation. `rolesSent` and `providerEcho.rolesAccepted = not-verified-dry-run` are written to the dry-run summary and blocked-run payloads; real request-manifest role echo remains unverified until Phase alpha-run.

Required behavior:

- Support `entry: storyboard_sequence`.
- Support `entry: first_last_frame` with `role=first_frame / role=last_frame`.
- Support `entry: omni_reference` with and without `@图N` prompt assignment.
- Support `entry: first_frame`.
- Write `rolesSent` and `providerEcho.rolesAccepted` into request manifest.
- Auto-block first/last-frame run if role fields are missing from request manifest.

Dry-run command:

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/runs \
  --dry-run
```

Expected dry-run checks:

```text
video-W-storyboard-grid-seedance20-v1: temporal trigger prompt present
video-Y-panel01-seedance15-v1: role first_frame and last_frame present
video-X-panel01-naive-v1: no @ assignments
video-X-panel01-tagged-v1: @ assignments present
video-X-panel01-single-v1: one image only
```

### Task 11: Extend verdict writer for layers

**Files:**

- Modify: `scripts/write-video-research-verdict.mjs`
- Test: `tests/writeVideoResearchVerdictLayer.test.mjs`

Status: complete.

Required behavior:

- Accept `--layer A|B-W|B-Y|C`.
- Layer A writes `layer-A-verdict.json`.
- Layer B-W writes `layer-B-W-verdict.json`.
- Layer B-Y writes `layer-B-Y-verdict.json`.
- Layer C writes existing `manual-verdict.json`.
- Non-blocked Layer C verdict requires review frames and contact sheet.

Help command:

```bash
node scripts/write-video-research-verdict.mjs --help
```

Expected output includes:

```text
--layer A|B-W|B-Y|C
```

### Task 12: Implement W boundary frame extraction

**Files:**

- Create: `scripts/extract-multi-shot-boundary-frames.mjs`
- Test: `tests/extractMultiShotBoundaryFrames.test.mjs`

Status: implemented as `scripts/extract-multi-shot-boundary-frames.mjs`; covered by `tests/researchBuildAlphaArtifacts.test.mjs`.

Behavior:

- For W videos, extract frames near each expected shot boundary.
- Default `shotCount = 9`.
- Extract boundary frames and standard review frames.
- Write `multi-shot-boundary-frame-manifest.json`.

Command:

```bash
node scripts/extract-multi-shot-boundary-frames.mjs \
  --input <w-path-video.mp4> \
  --output-dir <run-dir>/boundary-frames \
  --duration 15 \
  --shot-count 9
```

## Phase alpha-run: Real provider research

进入前必须明确：

- 使用 Seedance 官方 API key，不走 AntSK gateway。
- 是否允许消耗真实额度。
- 失败 / blocked 时是否继续后续 run。

### Task 13: Run Layer A

Command:

```bash
node scripts/research-build-character-asset-pack.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/character-asset-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/character-asset-pack-v1
```

Manual verdict:

```bash
node scripts/write-video-research-verdict.mjs \
  --layer A \
  --run-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/character-asset-pack-v1 \
  --verdict <pass|fail|blocked> \
  --reason "<manual reason>"
```

Stop condition:

- If Layer A fails twice across Seedream and backup model, stop this research and record model limitation.

Status: complete / stopped. Primary `doubao-seedream-4-5-251128` generated six assets but Layer A verdict is `fail`; fallback `doubao-seedream-5-0-260128` returned HTTP 403 for all six requests and is `blocked`.

### Task 14: Run Layer B-W and B-Y

Commands:

```bash
node scripts/research-build-storyboard-grid.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/storyboard-grid-v1

node scripts/research-build-keyframe-pair.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/keyframe-pairs
```

Manual verdict:

- Write Layer B-W verdict for storyboard grid.
- Write Layer B-Y verdict for each keyframe pair.
- If B-W fails, W path is blocked but Y/X can continue.
- If B-Y fails for one shot, regenerate that pair once; if both shots fail twice, stop Y path.

Status: complete / blocked. B-W and B-Y were executed with provider calls allowed, but both wrote blocked artifacts because Layer A verdict is not `pass`.

### Task 15: Run Layer C W/Y/X

Command:

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/runs
```

Post-process each completed video run:

```bash
node scripts/extract-video-review-frames.mjs --input <run-mp4> --output-dir <run-dir>/review-frames
node scripts/create-video-review-contact-sheet.mjs --run-dir <run-dir>
node scripts/write-video-research-verdict.mjs --layer C --run-dir <run-dir> --verdict <pass|partial|fail|blocked> --reason "<manual reason>"
```

For W run, also run:

```bash
node scripts/extract-multi-shot-boundary-frames.mjs \
  --input <run-mp4> \
  --output-dir <run-dir>/boundary-frames \
  --duration 15 \
  --shot-count 9
```

Status: complete / blocked. W and Y were blocked by missing Layer B artifacts/verdicts; X naive/tagged were blocked because the verified Apiflow JSON route cannot send multiple image inputs with per-image role/assignment; X single attempted task creation twice and received HTTP 502.

### Task 16: Write Phase alpha summary

**Files:**

- Create: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/research-summary-v3.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/progress.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/findings.md`

Required sections:

```text
W path verdict
Y path verdict
X mechanism diagnosis
H1/H2/H3/H4 inference
Phase beta recommendation
Product Gate status
```

Exit decisions:

- W pass + Y pass: Phase beta runs both, Product Gate still closed.
- Only W pass: Phase beta W only.
- Only Y pass: Phase beta Y only.
- W/Y fail but X passes: re-evaluate assumptions before product migration.
- All fail: stop and record provider/model limitation.

Status: complete. Summary written to `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/research-summary-v3.md`; Product Gate remains closed and Phase beta is not allowed.

## Phase beta-run: Multi-shot small batch

Only start after Phase alpha has at least one W or Y pass.

### Task 17: Build beta matrices

**Files:**

- Create: `docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-beta-v1.json` if W passed.
- Create: `docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-beta-v1.json` if Y passed.
- Create: `docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-beta.json`

Scope:

- Pick 5 representative shots: static, light motion, turn, walk, interaction.
- Do not rerun X in Phase beta.

### Task 18: Run beta and summary

Pass criteria:

- At least 4/5 representative shots pass on the selected path.
- Each pass has manifest, output hash, review frames, contact sheet, and manual verdict.

Create:

```text
docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-beta/research-summary-v3.md
```

## Phase gamma: Product migration gate

Do not start before Phase beta summary exists.

### Task 19: Open Implementation Gate

Before coding, explicitly output:

- Current phase.
- Minimum product migration boundary.
- What will not be changed.
- Files/modules to modify.
- Success criteria.
- Failure criteria.
- Verification commands.
- Whether the user explicitly allows code changes now.

Possible migration scopes:

| Result | Product migration direction |
| --- | --- |
| W pass, Y fail | Prompt assembly adds temporal W trigger only |
| Y pass, W fail | `videoService.ts` adds first/last frame role routing |
| W and Y pass | W default, Y fallback for identity-sensitive shots |
| X-tagged near pass | Also consider fixing `@图N` omni-reference prompt assignment |

Product code may only change after explicit user approval.

## Verification Checklist

For this planning phase:

- [x] `npm run check:utf8`
- [x] `git diff --check`
- [x] New docs mention Product Gate is closed.
- [x] Old docs have a top-level superseded note that points to the v3 execution plan.

For Phase alpha-doc:

- [x] All four matrix JSON files parse.
- [x] `task_plan.md`, `progress.md`, and `findings.md` mention Stage 9 / v3 tripath.

For Phase alpha-impl:

- [ ] Targeted `node:test` coverage for matrix parsing and role routing.
- [ ] Dry-run confirms W/Y/X entries are routed differently.
- [ ] No provider call happens during dry-run.

For Phase alpha-run:

- [ ] Every layer has artifact or blocked reason.
- [ ] Every video artifact has review frames and manual verdict.
- [ ] `research-summary-v3.md` includes W/Y/X conclusions and H1-H4 inference.

## Current Next Action

Current state after Phase alpha-run:

```text
Phase alpha = stopped
Product Gate = closed
Phase beta = not allowed
```

The next actionable step is not more provider execution on the current alpha matrix.
The next step is a small `alpha-prime` research planning pass:

1. Keep the original Phase alpha artifacts immutable as failure evidence.
2. Decide whether `target-pack-v1` plus `official-turnaround.png` can be adopted as a Layer A replacement baseline instead of regenerating new character poses.
3. Before any provider call, write a separate alpha-prime matrix or verdict path so failed generated Layer A assets are not silently reused.
4. If `target-pack-v1` remains `pending-review`, treat W/Y as blocked; do not promote it to a pass without an explicit baseline verdict.
5. Re-check the video provider route before retrying X single or any multi-reference X run.

Status 2026-05-03:

- Created `video-quality-research-matrix-v3-alpha-prime.json`.
- The matrix uses a separate `targetPackBaseline` verdict gate at `artifacts-keyframe-pivot/phase-alpha-prime/target-pack-baseline-verdict.json`.
- W/Y/X candidates reference only `target-pack-v1` assets and do not reference failed generated Layer A assets.
- Dry-run must remain blocked while `targetPackBaseline` verdict is missing or non-pass.
- Wrote a limited local `targetPackBaseline` pass verdict for alpha-prime input baseline only.
- After that verdict, alpha-prime dry-run initially reported 3 ready candidates; the matrix was later expanded to 6 candidates after adding fast model probes and an explicit Apiflow first/last JSON probe. Provider calls remain disabled by default and Product Gate remains closed.
- The baseline verdict notes that one storyboard cell has no clearly visible Xiaoshou; therefore it does not count as W storyboard or video pass.
- Ran `alpha-prime-X-panel01-single-route-probe-v1` with provider calls allowed.
- Result: blocked at create step with `HTTP 502 Bad Gateway`; no task id and no video artifact.
- A Layer C blocked manual verdict was written for the X single route probe.
- Ran `alpha-prime-Y-panel01-static-same-frame-v1` with provider calls allowed.
- Result: blocked at create step with `HTTP 503 model_not_found / No available channel` for `doubao-seedance-1-5-pro-251215`; no task id and no video artifact.
- A Layer C blocked manual verdict was written for the Y first/last route probe.
- Rediscovered current Xima `/v1/models`: only `Apiflow/doubao-seedance-2-0-260128` and `Apiflow/doubao-seedance-2-0-fast-260128` are video-like.
- Added `alpha-prime-X-panel01-single-fast-route-probe-v1` to the alpha-prime matrix and ran it with provider calls allowed.
- Result: blocked at create step with `HTTP 502 Bad Gateway`; no task id and no video artifact.
- A Layer C blocked manual verdict was written for the fast X single route probe.
- 2026-05-04 retest after channel recovery:
  - `Apiflow/doubao-seedance-2-0-260128` now creates and completes a video task, but visual verdict is `fail`: output is an unrelated tabletop/mechanical object scene.
  - `Apiflow/doubao-seedance-2-0-fast-260128` now creates and completes a video task, but visual verdict is `fail`: output redesigns Xiaoshou into a white rabbit in an indoor room.
  - Retest summary: `artifacts-keyframe-pivot/phase-alpha-prime/runs-provider-retest-2026-05-04-v1/retest-summary.md`.
- 2026-05-06 W storyboard retest:
  - `alpha-prime-W-target-storyboard-seedance20-v1` now creates and completes a video task.
  - Verdict was corrected to `fail`: human review found Xiaoshou's identity changes and no longer reads as the same approved character.
  - Additional failures: the requested `15s` output is about `5.06s` and does not follow nine storyboard cells as distinct sequential shots.
  - Retest summary: `artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-retest-2026-05-06-v1/retest-summary.md`.
- 2026-05-06 W storyboard fast retest:
  - `alpha-prime-W-target-storyboard-seedance20-fast-v1` now creates and completes a video task.
  - Verdict is `fail`: it is closer than the regular W run, but Xiaoshou is redesigned into an upright generic plush doll with changed face/body proportions and a cream belly.
  - Additional failures: the requested `15s` output is about `5.062s` and does not follow nine storyboard cells as distinct sequential shots.
  - Retest summary: `artifacts-keyframe-pivot/phase-alpha-prime/runs-w-storyboard-fast-retest-2026-05-06-v1/retest-summary.md`.
- 2026-05-06 Y first/last Apiflow fast retest:
  - `alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1` now creates and completes a video task using explicit `first_frame` and `last_frame` JSON fields.
  - Verdict was corrected to `fail`: human review found the result completely unusable because Xiaoshou is not the same character as the approved nine-grid storyboard character.
  - Route creation only proves the gateway accepted explicit first/last fields; it does not prove identity preservation.
  - Retest summary: `artifacts-keyframe-pivot/phase-alpha-prime/runs-y-first-last-apiflow-fast-2026-05-06-v1/retest-summary.md`.
- 2026-05-06 result recovery strategy and same-frame litmus:
  - Added `video-continuity-result-recovery-strategy-v4.md`.
  - `alpha-prime-Y-panel08-same-frame-apiflow-fast-v1` now creates and completes a video task using the same `target-panel-08.png` as both `first_frame` and `last_frame`.
  - Verdict is `fail`: the model still redraws Xiaoshou into a different cat-like or generic plush character even without motion pressure.
  - Retest summary: `artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1/retest-summary.md`.
- 2026-05-06 deterministic 2D identity proof and rejection:
  - Added `scripts/research-build-deterministic-2d-video.mjs`.
  - `deterministic-2d-panel08-v1` reuses the same approved `target-panel-08.png` pixels and applies only deterministic whole-frame camera push.
  - Artifact: `artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/deterministic-2d-panel08-v1/deterministic-2d-panel08-v1.mp4`.
  - Artifact sha256: `57d0776551e1ee538492942727403c9639e281fc660f4e01209af9a03d3f0ed0`.
  - Contact sheet: `artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/deterministic-2d-panel08-v1/contact-sheet.png`.
  - Verdict is scoped `pass`: approved Xiaoshou identity is preserved because the video reuses source pixels and does not ask a provider to redraw the character.
  - User correction: this is out-of-scope because it does not use a video model. It must not be treated as a valid target-route attempt.
  - The abandoned script and test were removed from the active worktree.
- Current `/v1/models` recheck still lists only two video-like models: `Apiflow/doubao-seedance-2-0-260128` and `Apiflow/doubao-seedance-2-0-fast-260128`.
- Default next step is not Phase beta. W/Y/X currently have no passing generative artifact, and current Apiflow Seedance first/last fails even under same-frame conditions. Do not continue prompt stacking on this route; next valid work must test a real video model/provider route with verifiable identity lock.
- Product Gate remains closed until a real W or Y video artifact receives a `pass` manual verdict.

No product implementation should start from this document alone.
