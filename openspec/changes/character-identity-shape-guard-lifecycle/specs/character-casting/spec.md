# Character Casting Spec Delta: Identity Shape Guard Lifecycle

## ADDED Requirements

### Requirement: Character Casting Has One User-Facing Identity Concept

The role casting UI MUST present one user-facing concept, `角色定妆`, instead of asking users to distinguish `造型九宫格` from `官方定妆包` as separate product artifacts.

#### Scenario: Character casting is ready

- **GIVEN** a character has an approved turnaround grid or equivalent identity asset
- **AND** the internal contract may store that asset under `officialPack`
- **WHEN** the user views the character card or role casting modal
- **THEN** the user sees `角色定妆已锁定` or equivalent role-casting readiness copy
- **AND** the UI does not present `造型九宫格` and `官方定妆包` as two separate tasks

#### Scenario: Internal official pack compatibility remains

- **GIVEN** downstream generation, reference selection, or audit still depends on `officialPack` fields
- **WHEN** the product UI is consolidated
- **THEN** internal fields may remain for compatibility
- **AND** audit/reporting may still expose internal contract names when needed
- **AND** user-facing copy explains the concept as `角色定妆`

### Requirement: Approved Official Pack Produces Character-Level Identity Shape Guard

After an official character pack is approved, the system MUST create or refresh a character-level `identityShapeGuard` draft that can be reviewed and reused by downstream generation.

#### Scenario: Official pack approval creates guard draft

- **GIVEN** a character has an official pack generated from an approved source image or turnaround sheet
- **AND** the official pack is manually approved
- **WHEN** the character casting state is finalized
- **THEN** the system creates an `identityShapeGuard` draft under the character casting data
- **AND** the draft includes `version`, `source`, `status`, `summary`, `mustPreserve`, `mustAvoid`, and `derivedFromAssetIds`
- **AND** the draft starts as `auto-generated / pending-review` unless the user explicitly confirms or edits it

#### Scenario: Guard facts are character-specific

- **GIVEN** the approved reference shows a low squat spherical character
- **WHEN** the guard draft is extracted
- **THEN** the guard may preserve facts such as wider-than-tall front silhouette, one continuous head/body mass, no torso, and tiny underside paws
- **AND** those facts are derived from that character's approved references
- **AND** unrelated characters do not receive the same spherical body constraints unless their own references support them

#### Scenario: Official pack generation busy state is visible before guard draft review

- **GIVEN** official pack generation is running
- **WHEN** the user is in the character casting review UI
- **THEN** the UI shows a prominent generation task state, not only a small inline label
- **AND** the UI explains the flow from source parsing to pack generation to guard draft extraction to human review
- **AND** unsafe review controls are disabled until generation completes

### Requirement: Identity Shape Guard Is User-Reviewable And Versioned

The system MUST let users review and correct `identityShapeGuard` before it is treated as a confirmed reusable character asset.

#### Scenario: User confirms an auto draft

- **GIVEN** a character has an `auto-generated / pending-review` guard draft
- **WHEN** the user confirms the draft
- **THEN** the system creates a new `user-reviewed / confirmed` version
- **AND** downstream generation prefers that confirmed version

#### Scenario: User edits guard content

- **GIVEN** the auto draft misses or misstates an identity constraint
- **WHEN** the user edits `summary`, `mustPreserve`, or `mustAvoid`
- **THEN** the system creates a new `user-edited / confirmed` version
- **AND** the older draft remains available for history or rollback

#### Scenario: Repair feedback updates guard

- **GIVEN** downstream artifact review reports an identity failure such as `fail_identity_body_shape_drift`
- **WHEN** the feedback is applied to the character guard
- **THEN** the system creates a new `repair-feedback / pending-review` guard version
- **AND** the user must review or edit it before it becomes the confirmed reusable version

## MODIFIED Requirements

### Requirement: Official Pack Approval Is Not Complete Without Guard Review State

Official pack approval MUST expose the guard review state as part of the character readiness story.

#### Scenario: Pack is approved but guard is pending review

- **GIVEN** an official pack has been approved
- **AND** the latest guard is still `pending-review`
- **WHEN** downstream generation is prepared
- **THEN** the system may continue with a warning
- **AND** it does not present the guard as user-confirmed identity
- **AND** audit records the pending-review guard status
