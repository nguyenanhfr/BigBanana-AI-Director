# Stage Contract Spec Delta: Storyboard Grid Video Anchor

## ADDED Requirements

### Requirement: Storyboard Grid Generation MUST Preserve Official Role Appearance

When storyboard grid generation uses an official role pack, the script and storyboard prompts MUST preserve the role's immutable appearance facts. Script or shot wording MUST NOT introduce body structure, limbs, clothing, species, material, facial features, or proportions that conflict with the official role pack.

#### Scenario: Script wording implies unsupported body structure

- **GIVEN** the official role pack describes a round plush creature with no independent torso and no long limbs
- **AND** a panel description contains wording such as `tiptoes`, `body subtly`, `reaches with arms`, or `standing upright`
- **WHEN** storyboard grid generation is prepared
- **THEN** the system MUST rewrite the wording into role-safe action language or block the generation
- **AND** the rewritten wording MUST preserve action intent without adding unsupported anatomy
- **AND** the audit MUST record a script appearance warning or rewrite note

### Requirement: Role-To-Storyboard Acceptance MUST Be Reviewed Before Video Anchor Use

A completed storyboard grid MUST run role-to-storyboard acceptance before it can be used as an approved video identity anchor. Automated `needs-review` or `rejected` findings MUST be shown as review risk, but a human reviewer MAY still approve the generated visual anchor after explicitly confirming the role identity, action, scene, and prop fit.

#### Scenario: Nine-grid panel changes role shape

- **GIVEN** the official role pack establishes a ball-like plush silhouette with no independent body
- **AND** a generated storyboard grid panel shows an added torso, long limbs, humanoid stance, changed decoration, changed species, or incompatible clothing
- **WHEN** the user or audit attempts to approve the grid as a video identity anchor
- **THEN** `roleToStoryboardAcceptance.status` MUST be `rejected` or `needs-review`
- **AND** the approval UI MUST show the role-to-storyboard risk before final confirmation
- **AND** if the user confirms manual review, `nineGrid.contractPolicy.reviewStatus` MAY be set to `approved`
- **AND** the contract policy MUST keep a risk note that manual approval accepted role-to-storyboard risk

#### Scenario: All role panels preserve official appearance

- **GIVEN** every storyboard grid panel containing the role preserves the official role's core silhouette, material, face, decorations, and allowed small paws/feet
- **AND** no panel adds unsupported body structure or changes the role identity
- **WHEN** role-to-storyboard acceptance is run
- **THEN** `roleToStoryboardAcceptance.status` MAY be `approved`
- **AND** the panel findings MUST record per-panel acceptance status

### Requirement: Weak Role Visibility MUST Not Count As Strong Acceptance

If a storyboard grid panel is too distant, occluded, or visually small to verify the official role identity, that panel MUST be marked as weak or needing review instead of counting as strong approval.

#### Scenario: Role is too small to inspect

- **GIVEN** a storyboard grid panel contains the role at a size where identity details cannot be verified
- **WHEN** role-to-storyboard acceptance is run
- **THEN** the panel finding MUST be `needs-review` or equivalent
- **AND** the grid MUST NOT be treated as a strong approved identity anchor unless a human reviewer explicitly approves it

### Requirement: Storyboard Grid Mode MUST Use Nine Ordered References By Default

When a shot uses `videoInputMode = 'storyboard-grid'`, the video generation path MUST treat the current completed and manually approved `shot.nineGrid` as the storyboard visual anchor and MUST send 9 ordered `reference_image` items by default when the selected model/provider supports multiple reference images.

#### Scenario: Approved grid panels are sent even when start keyframe differs

- **GIVEN** a shot has `videoInputMode = 'storyboard-grid'`
- **AND** `shot.nineGrid.status = 'completed'`
- **AND** `shot.nineGrid.imageUrl` exists
- **AND** `shot.nineGrid.contractPolicy.reviewStatus = 'approved'`
- **AND** any role-to-storyboard risk has already been accepted by the manual anchor review
- **AND** the start keyframe image exists but differs from `shot.nineGrid.imageUrl`
- **WHEN** video generation is prepared
- **THEN** the provider payload MUST include 9 ordered image references derived from the current approved grid or stored panel artifacts
- **AND** every image reference MUST use role `reference_image`
- **AND** the panel order MUST be 1 through 9, left-to-right and top-to-bottom
- **AND** the video audit MUST include the nine-grid storyboard source asset id and panel indexes
- **AND** the identity reference MUST NOT be reported as `prompt-only`

### Requirement: Storyboard Grid Mode MUST Not Mix Reference And Frame Roles

Storyboard-grid video generation MUST use `reference_image` role semantics. It MUST NOT mix `reference_image` with `first_frame` or `last_frame` in the same provider payload.

#### Scenario: Nine-grid video payload is built

- **GIVEN** a shot has approved storyboard-grid input
- **AND** the selected provider supports 9 `reference_image` items
- **WHEN** video generation payload is built
- **THEN** the payload MUST contain 9 `reference_image` items
- **AND** the payload MUST NOT contain `first_frame`
- **AND** the payload MUST NOT contain `last_frame`

### Requirement: Whole Grid As Start Frame MUST NOT Be Required For Storyboard Grid Mode

Copying the whole grid image into the start keyframe MUST remain an explicit keyframe compatibility action, not a hidden prerequisite for storyboard-grid video generation.

#### Scenario: User approves grid but does not copy it into start frame

- **GIVEN** the user approved the current nine-grid image as identity anchor
- **AND** the user did not click `整图用作首帧`
- **WHEN** the user chooses storyboard-grid video mode
- **THEN** the system MUST still use the approved grid's 9 panel references if the selected model supports them
- **AND** the UI MUST NOT imply that copying the grid to start frame is mandatory

### Requirement: Storyboard Grid Mode MUST Not Require Second Confirmation

After the user selects storyboard-grid video mode and approves the grid identity anchor, video generation MUST proceed with the default nine-reference route without an additional confirmation step when the selected provider supports 9 `reference_image` items and role-to-storyboard acceptance is approved.

#### Scenario: User clicks generate video after grid approval

- **GIVEN** the user selected storyboard-grid video mode
- **AND** the current nine-grid is approved
- **AND** role-to-storyboard acceptance is approved
- **AND** the selected provider supports 9 `reference_image` items
- **WHEN** the user clicks generate video
- **THEN** the system MUST prepare the 9-reference payload directly
- **AND** the UI MAY show passive status text
- **AND** the UI MUST NOT require a second confirmation modal or an extra `整图用作首帧` click

### Requirement: Single Grid Reference MUST Be Explicit Compatibility Fallback

A single storyboard-grid contact sheet counts as one reference image, not nine. If the system sends the whole grid as one image, it MUST label the route as single-reference compatibility fallback and MUST NOT describe it as a start-frame action.

#### Scenario: Provider only supports one reference image

- **GIVEN** a shot is in storyboard-grid video mode
- **AND** the current nine-grid image is approved
- **AND** the selected provider supports one `reference_image` but not 9 reference images
- **WHEN** the system chooses to allow compatibility fallback
- **THEN** the payload MAY send the full `shot.nineGrid.imageUrl` as one `reference_image`
- **AND** the audit MUST report `referenceMode = single-grid-reference` or equivalent
- **AND** the UI/audit MUST NOT claim that 9 independent storyboard references were sent
- **AND** the UI/audit MUST NOT describe this fallback as `复制整图到首帧` unless the payload actually uses a first-frame role

### Requirement: Unsupported Nine-Reference Storyboard Mode MUST Be Explicit

If the selected model/provider cannot accept 9 storyboard `reference_image` items for grid mode, the system MUST block or show an explicit fallback choice instead of silently downgrading to prompt-only.

#### Scenario: Model does not support nine reference images

- **GIVEN** a shot is in storyboard-grid video mode
- **AND** the current nine-grid image is approved
- **AND** the selected video model does not support 9 `reference_image` items or equivalent payload
- **WHEN** video generation is prepared
- **THEN** the preflight/audit MUST report an unsupported model blocker or warning
- **AND** the provider payload MUST NOT silently omit the grid image while displaying identity as sent

### Requirement: Stale Grid/Start Mismatch MUST Be Auditable

If a start keyframe appears to have been copied from a previous grid but no longer matches the current grid, the generation audit MUST make this visible.

#### Scenario: Start frame says grid but no longer matches current grid

- **GIVEN** `startKf.visualPrompt` contains a grid/full-sheet marker such as `九宫格分镜全图`
- **AND** `startKf.imageUrl` exists
- **AND** `shot.nineGrid.imageUrl` exists
- **AND** `startKf.imageUrl !== shot.nineGrid.imageUrl`
- **WHEN** generation audit is opened
- **THEN** the audit MUST warn that the start keyframe and current storyboard grid differ
- **AND** the audit MUST explain which image will be used for storyboard-grid mode versus keyframes mode
