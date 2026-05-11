# Stage Contract Spec Delta: Video Generation Official Pack Continuity

## ADDED Requirements

### Requirement: Video Generation Uses Existing Director Workbench Inputs

Official video generation MUST use the current director workbench steps without requiring a new user-visible motion preparation layer.

#### Scenario: Existing four-step director flow

- **GIVEN** a shot has bound assets, action/dialogue text, and a storyboard grid
- **WHEN** the creator enters video generation
- **THEN** the system uses asset binding, action/dialogue, storyboard grid, and start/end frame routing as the video generation inputs
- **AND** it does not require the creator to complete a separate `Motion Contract`, `Interaction Pack`, or action-asset preparation stage

#### Scenario: Reviewed identity frame is available

- **GIVEN** a shot contains a reviewed storyboard grid or start frame generated from the standard character asset
- **WHEN** official video generation builds its prompt and frame inputs
- **THEN** the reviewed storyboard grid or start frame is treated as the highest-priority video identity reference
- **AND** the video prompt instructs the model to preserve face shape, body proportions, clothing structure, material texture, colors, marks, and rendering style
- **AND** the system does not describe prompt-only character-pack text as a sent provider reference

### Requirement: Missing Action Assets Do Not Create A Video Preparation Layer

Missing approved action assets MUST NOT block official video generation by default.

#### Scenario: Action asset is missing

- **GIVEN** a shot requires an action such as `walk`
- **AND** no approved action asset exists for that action
- **WHEN** the creator starts official video generation
- **THEN** the main video generation action remains available if required frame inputs and model preflight pass
- **AND** the UI does not display missing action coverage as a separate risk, next action, or preparation layer
- **AND** motion quality is judged from the generated artifact during manual review

#### Scenario: Missing action asset is not recorded as policy risk

- **GIVEN** official video generation proceeds without a matching action asset
- **WHEN** the video output contract policy is saved
- **THEN** the missing action asset is not recorded as the official video `blockedReason`
- **AND** it is not recorded as a video `riskNotes` or fallback detail
- **AND** the video remains `pending-review` until artifact review is complete

#### Scenario: Auto-generated prompt emits info-level preflight lint

- **GIVEN** the product generated the video prompt automatically
- **AND** preflight emits an `info` severity lint issue such as repeated punctuation
- **WHEN** the creator starts official video generation
- **THEN** the issue is retained for audit
- **AND** it does not block generation
- **AND** it is not shown as the main video preflight reminder

### Requirement: Storyboard Grid Is A Sequential Video Plan

Storyboard-grid video generation MUST treat the grid as shot sequencing guidance, not as a literal split-screen image to render.

#### Scenario: Grid is used as start input

- **GIVEN** video input mode uses a storyboard grid
- **WHEN** the video prompt is built
- **THEN** it describes the grid as a sequential full-screen shot plan
- **AND** it forbids split-screen grid, collage, window layout, and picture-in-picture rendering
- **AND** it preserves panel order and shot intent

#### Scenario: Motion conflicts with identity preservation

- **GIVEN** requested motion could cause the model to redesign the official character
- **WHEN** video generation resolves the conflict
- **THEN** it reduces motion complexity before changing the character identity
- **AND** it does not redesign the approved character to satisfy the motion

### Requirement: Acceptance Still Requires Real Artifact Review

Removing the action-asset blocker MUST NOT weaken product acceptance standards.

#### Scenario: Engineering checks pass

- **GIVEN** source tests, unit tests, UTF-8 checks, and build pass
- **WHEN** the task claims product video acceptance
- **THEN** those checks are treated as engineering verification only
- **AND** they do not count as video artifact acceptance

#### Scenario: Real video artifact is reviewed

- **GIVEN** product-equivalent video generation produces an artifact
- **WHEN** acceptance is recorded
- **THEN** the report includes provider/model, start/end image sources, identity anchor status, source asset ids, artifact path/hash, and manual verdict
- **AND** manual verdict is one of `pass`, `fail`, or `blocked`

## MODIFIED Requirements

### Requirement: Video Uses Approved Action Frames By Default

Official video generation SHOULD use approved action frames or reviewed keyframes when they exist, but MUST NOT require them as a hard precondition for the current director workbench flow.

#### Scenario: Approved action assets exist

- **GIVEN** matching approved action assets exist for the shot
- **WHEN** video generation runs
- **THEN** the system uses those assets or reviewed keyframes as stronger motion references
- **AND** the video records source action asset ids

#### Scenario: Required action assets are missing

- **GIVEN** matching approved action assets are missing
- **WHEN** video generation runs with official character context
- **THEN** the system continues if required start/end frame and model preflight conditions pass
- **AND** it does not create a missing-action-assets preparation step
- **AND** it requires manual artifact review before acceptance

#### Scenario: Experimental redraw remains separate

- **GIVEN** the creator explicitly chooses an experimental redraw path
- **WHEN** video generation runs
- **THEN** the output is marked as experimental
- **AND** it does not overwrite official outputs
- **AND** it requires review before export as an accepted result
