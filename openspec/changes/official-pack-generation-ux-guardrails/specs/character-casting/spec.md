# Character Casting Spec Delta: Official Pack Generation UX Guardrails

## ADDED Requirements

### Requirement: Official Pack Generation Shows High-Priority Busy State

Official character pack generation MUST present a clear busy state that is visible in the review modal's primary viewport.

#### Scenario: Pack generation is running

- **GIVEN** a character official pack generation or repair task is running
- **WHEN** the pack review modal is open
- **THEN** the modal shows a high-priority busy banner
- **AND** the banner states that the official pack is being generated
- **AND** the banner explains that review must wait until generation completes

#### Scenario: Pack image area is updating

- **GIVEN** pack generation is running
- **WHEN** the review image group is visible
- **THEN** the image group shows a busy overlay or equivalent visual treatment
- **AND** the user is not encouraged to treat existing images as final output

### Requirement: Official Pack Review Controls Are Locked While Busy

Official pack review actions MUST be disabled while generation is running.

#### Scenario: Checklist controls during generation

- **GIVEN** pack generation is running
- **WHEN** the fidelity checklist is displayed
- **THEN** the `通过`, `失败`, and `全部通过` controls are disabled
- **AND** the UI communicates that review is available only after generation completes

#### Scenario: Repair controls during generation

- **GIVEN** pack generation is running
- **WHEN** repair or regeneration controls are displayed
- **THEN** `重新生成整包`, `只修正脸部`, and `只修正体型/轮廓` controls are disabled
- **AND** candidate selection does not change the pending generation task

### Requirement: Official Pack Generation Has Leave Protection

Official pack generation MUST use page-close and navigation protection consistent with other generation tasks.

#### Scenario: User attempts to close modal during generation

- **GIVEN** pack generation is running
- **WHEN** the user attempts to close or cancel the modal
- **THEN** the UI prevents the action or shows a clear confirmation
- **AND** the reason explains that generation is in progress and closing can lose state

#### Scenario: User attempts to switch stage during generation

- **GIVEN** pack generation is running
- **WHEN** the user attempts to switch pages or stages
- **THEN** navigation is disabled or guarded consistently with the existing generation task lock
- **AND** the UI communicates that switching pages can cause data loss

### Requirement: Long-Running Pack Generation Remains Understandable

Long-running official pack generation MUST not look like a stalled interface.

#### Scenario: Generation takes longer than expected

- **GIVEN** pack generation is still running after a configured threshold
- **WHEN** the modal remains open
- **THEN** the UI shows an additional long-running hint
- **AND** the hint tells the user not to close the page and that the result will refresh when complete
