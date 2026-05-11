# Change Proposal: character-identity-shape-guard-lifecycle

## Why

`identityShapeGuard` should be a reusable character-level contract, not a temporary storyboard prompt fragment.

The v3 Xiaoshou acceptance run showed that stronger body-geometry constraints can materially improve character preservation: low squat spherical silhouette, front wider than tall, one continuous head/body mass, no neck/shoulders/torso/waist, and tiny paws only protruding from the underside. Those facts are not specific to a nine-grid storyboard. They should be extracted, reviewed, versioned, and reused from the character stage.

Current behavior is only partially aligned:

- The data model already stores `identityShapeGuardVersions` under character casting.
- Formal storyboard generation already injects guard content into the nine-grid image prompt.
- Video and other downstream generation paths do not yet consistently consume the same guard.
- The guard can remain `auto-generated / pending-review`, which is too weak for product reuse.

There is also an interaction issue at the first step of this flow. Official pack generation is the prerequisite for guard extraction, but its loading state is visually too small and inconsistent with nine-grid and video generation tasks. Users can miss that a major generation task is running. This must be fixed as part of the same role-stage lifecycle, because the flow is:

```text
生成 official pack
-> 提炼 identityShapeGuard draft
-> 用户确认 / 编辑 guard
-> 下游生成复用 confirmed guard
```

If the official pack generation step remains weak or ambiguous, the guard draft step starts from an unreliable user interaction.

## Scope

This change includes:

1. Consolidate the user-facing role stage around one product concept: `角色定妆`.
2. Keep `officialPack` as an internal contract / audit / compatibility concept unless a later migration explicitly renames persisted fields.
3. Move `identityShapeGuard` product ownership to the character casting / role casting stage.
4. After role casting is generated and approved, create or refresh a guard draft from the approved identity asset, source image, turnaround sheet, canonical prompt, and review feedback.
5. Require a user-visible review path for the guard: confirm, edit, regenerate, rollback, and feedback-derived versioning.
6. Treat confirmed guard versions as reusable character assets for storyboard, keyframe, video, and repair prompts.
7. Lock and record the exact guard version used by every downstream generation request.
8. Keep provider/audit metadata clear: guard metadata is an audit contract, while model enforcement happens through prompt text and visual references unless a provider-specific API later supports richer identity roles.
9. Fix or integrate the official pack generation busy UX so the role casting generation -> guard draft flow has a generation state as visible and guarded as nine-grid and video generation.

## Non-Goals

This change does not include:

1. Claiming that `identityShapeGuard` alone guarantees visual identity preservation.
2. Replacing approved visual references, turnaround sheets, keyframes, or storyboard anchors.
3. Introducing a global background task center.
4. Implementing full `panel-first generation` or selected-panel repair.
5. Adding unverified provider-specific identity metadata fields.
6. Automatically marking generated storyboards or videos as pass because a guard was used.

## Relation To Existing Work

Related changes:

- `character-casting-official-pack`: establishes approved official pack as the character identity authority.
- `storyboard-official-pack-semantic-correction`: proves formal storyboard generation should use official pack as reference, not renderer.
- `video-generation-official-pack-continuity`: clarifies video should consume reviewed visual anchors and prompt constraints without pretending official pack is a provider hard lock.
- `official-pack-generation-ux-guardrails`: already records the weak loading / busy-state interaction problem for official pack generation.

This change owns the character-level `identityShapeGuard` lifecycle and depends on the official pack busy UX being implemented or folded into the same implementation phase.

## Expected Impact

After completion:

- A character's approved pack has a visible, reusable `identityShapeGuard`.
- Users see one role-stage concept, `角色定妆`, instead of separate `造型九宫格` and `官方定妆包` product concepts.
- Users can correct the guard before it affects downstream generation.
- Nine-grid, keyframe, video, and repair prompts consume the same confirmed character-level guard.
- Audit reports identify which guard version was used.
- Official pack generation has a clear busy state before guard draft extraction begins.
- Storyboard/video review remains manual and artifact-based.

## Verification Intent

This change should be verified by:

- Focused tests proving the guard is generated at character/official-pack stage, not only inside storyboard code.
- Focused tests proving confirmed/user-edited guard versions take priority over auto drafts.
- Focused tests proving storyboard, keyframe, video, and repair prompt builders can consume the same guard formatter.
- Focused tests proving generation audit metadata records guard version/source/status.
- UI/source tests proving official pack generation busy state is visible and unsafe controls are disabled.
- `node --test` targeted files, `npm run check:utf8`, and `npm run build`.
- Mandatory real generation acceptance after implementation, with provider/model, input refs, guard version, artifact path/hash, and human verdict recorded separately from code-path pass.
