# Video Continuity Result Recovery Strategy V4

> **For agentic workers:** REQUIRED SUB-SKILL: Use `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Get a video result that preserves the exact approved Xiaoshou identity from the nine-grid storyboard, or prove the current provider route cannot do it even with zero motion pressure.

**Architecture:** Stop treating visual improvement as progress. First run an identity preservation litmus test where `first_frame` and `last_frame` are the same approved panel. If the model cannot preserve the exact same character with no motion requirement, stop using this generative route for product video and switch to a real video provider route with verified character identity lock.

**Tech Stack:** Node research scripts, Xima `/v1/videos`, Apiflow Seedance video models, Markdown research records, `node:test`, `npm run check:utf8`.

---

## Workflow Check

- 已读取 `docs/governance/workflow.md`。
- 已读取 `docs/governance/coding-workflow.md`。
- 本计划记录在 `docs/plans/video-generation-official-pack-continuity/`，符合本项目持续调研记录位置。
- 当前阶段：`research-only result recovery`。
- 本轮允许：修改 research matrix / research scripts / docs，并调用真实 provider。
- 本轮不允许：修改产品代码、进入 Phase beta、迁移 video provider payload 到产品路径。

## Acceptance Standard

The only pass standard is identity preservation:

- The generated video must show the same Xiaoshou as the approved nine-grid storyboard.
- Scene, color, fur, or composition improvement does not matter if the character identity changes.
- Any role redesign, face redesign, body proportion change that makes it a different character is `fail`.
- `partial`, `closer`, or `better than previous` is not an acceptable product verdict.

## Current Evidence

Failed paths:

- X single regular: completed artifact, visual `fail`.
- X single fast: completed artifact, visual `fail`.
- W storyboard regular: completed artifact, visual `fail`.
- W storyboard fast: completed artifact, visual `fail`.
- Y first/last panel08 -> panel09 fast: completed artifact, visual `fail` after user review.

Important protocol fact:

- `apiflow_first_last_json` can create a task with explicit `first_frame` and `last_frame` fields.
- Task creation is only route evidence. It does not prove identity preservation.

## Default Strategy

### Step 1: Same-frame first/last litmus

Use the same approved panel as both `first_frame` and `last_frame`.

Default input:

```text
first_frame = target-panel-08.png
last_frame  = target-panel-08.png
model       = Apiflow/doubao-seedance-2-0-fast-260128
seconds     = 5
payload     = apiflow_first_last_json
```

Why panel 08:

- Xiaoshou is clearly visible.
- Face and body identity are visible.
- Scene is stable.
- No action is required.

Expected pass behavior:

- The video may hold still or have almost imperceptible breathing/light movement.
- Xiaoshou must remain the same approved character.
- The first and last visible frames must still read as panel 08 Xiaoshou.

Failure meaning:

- If same-frame fails, the current Apiflow Seedance route cannot preserve this character even when there is no motion pressure.
- In that case, do not continue prompt stacking on this route.

### Step 2: If same-frame passes, run tiny-motion Y shots

Only after same-frame passes:

```text
panel08 -> panel09
panel04 -> panel05
panel01 -> panel01
```

Each run remains one short single shot. Do not feed a nine-grid storyboard as a video route reference.

### Step 3: If same-frame fails, switch strategy

Do not continue prompt stacking on the same route.

User correction on 2026-05-06: deterministic 2D / pixel-reuse animation is out-of-scope because it does not call a video model. It must not be treated as a valid target-route attempt.

The next valid strategy must be one of:

- a different real video model/provider route with verified identity lock,
- a documented video API route that accepts character/reference images as actual video-model conditioning,
- or a provider-backed image-to-video route that preserves the approved character in real artifact review.

## Tasks

### Task 1: Add same-frame Y litmus run

**Files:**

- Modify: `docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json`
- Modify: `tests/researchVideoContinuityAlphaPrime.test.mjs`

- [x] Add `alphaPrimeYSameFramePanel08` prompt variant.
- [x] Add run `alpha-prime-Y-panel08-same-frame-apiflow-fast-v1`.
- [x] Require `targetPackBaseline`.
- [x] Use `providerPayload = apiflow_first_last_json`.
- [x] Use `targetPanel08` for both `first_frame` and `last_frame`.
- [x] Run targeted matrix tests.

Verify:

```bash
node --test tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs
```

Expected:

```text
pass
```

### Task 2: Run same-frame provider test

**Files:**

- Generated artifact dir: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1/`

Run:

```bash
node scripts/research-video-continuity-matrix.mjs \
  --matrix docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-y-same-frame-apiflow-fast-2026-05-06-v1 \
  --run-id alpha-prime-Y-panel08-same-frame-apiflow-fast-v1 \
  --allow-provider-calls
```

Expected:

- Either task is created and artifact is downloaded, or a blocked artifact records the provider/protocol error.
- Do not infer pass from task creation.

Status 2026-05-06: completed. Task created as `task_reCH5IBF6gyQjzhFiB1QNqNLEwnTBC7T`; artifact downloaded with SHA-256 `82c84fb9e9aada1d48b7b8af5f63d99251978e94639656d1179bf79f45b394c2`.

### Task 3: Extract review frames and write verdict

**Files:**

- Generated: `review-frames/review-frame-manifest.json`
- Generated: `contact-sheet.png`
- Generated: `manual-verdict.json`
- Generated: `review.md`
- Generated: `retest-summary.md`

Run frame extraction using the actual MP4 duration if `mdls` cannot read duration:

```bash
node scripts/extract-video-review-frames.mjs \
  --input <run-dir>/01-research-video.mp4 \
  --output-dir <run-dir>/review-frames \
  --duration <actual-mvhd-duration>

node scripts/create-video-review-contact-sheet.mjs --run-dir <run-dir>
```

Verdict rules:

- `pass`: same Xiaoshou identity is preserved across frames.
- `fail`: any character redesign, face/body mismatch, or different role identity.
- `blocked`: route/protocol/provider failure before visual evaluation.

Status 2026-05-06: completed. Verdict is `fail`: same-frame first/last still redraws Xiaoshou into a different cat-like or generic plush character.

### Task 4: Update tracking docs

**Files:**

- Modify: `docs/plans/video-generation-official-pack-continuity/task_plan.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/findings.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/progress.md`
- Modify: `docs/plans/video-generation-official-pack-continuity/video-continuity-v3-execution-tasks.md`

Record:

- input frames
- request fields
- task id
- artifact hash
- contact sheet path
- strict verdict
- next branch decision

Status 2026-05-06: completed. Tracking docs now record that current Apiflow Seedance first/last fails even without motion pressure.

### Task 5: Rejected deterministic 2D proof

**Files:**

- Deleted after rejection: `scripts/research-build-deterministic-2d-video.mjs`
- Deleted after rejection: `tests/researchDeterministic2dVideo.test.mjs`
- Generated artifact dir: `docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/`

Run:

```bash
node scripts/research-build-deterministic-2d-video.mjs \
  --input docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1/target-panel-08.png \
  --output-dir docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha-prime/runs-deterministic-2d-panel08-2026-05-06-v1/deterministic-2d-panel08-v1 \
  --run-id deterministic-2d-panel08-v1 \
  --duration 5 \
  --fps 24
```

Post-process:

```bash
node scripts/extract-video-review-frames.mjs \
  --input <run-dir>/deterministic-2d-panel08-v1.mp4 \
  --output-dir <run-dir>/review-frames \
  --duration 5

node scripts/create-video-review-contact-sheet.mjs --run-dir <run-dir>
```

Status 2026-05-06: rejected by user as out-of-scope. Artifact SHA-256 is `57d0776551e1ee538492942727403c9639e281fc660f4e01209af9a03d3f0ed0`, but it is not a valid target-route attempt because it does not use a video model.

### Task 6: Verify

Run:

```bash
node --test tests/researchVideoContinuityAlphaPrime.test.mjs tests/researchVideoContinuityMatrixTripath.test.mjs tests/writeVideoResearchVerdictLayer.test.mjs
npm run check:utf8
git diff --check
```

Expected:

```text
tests pass
UTF-8 guardrail passed
no git diff --check output
```

Status 2026-05-06: completed. Targeted tests, script syntax checks, JSON parse, UTF-8 guardrail, `git diff --check`, and `npm run build` all pass; build still emits only the existing chunk size warning.
