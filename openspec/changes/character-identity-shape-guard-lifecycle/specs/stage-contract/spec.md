# Stage Contract Spec Delta: Identity Shape Guard Reuse

## ADDED Requirements

### Requirement: Downstream Generation Reuses Active Character Identity Shape Guard

Storyboard, keyframe, video, and repair generation paths MUST reuse the active character-level `identityShapeGuard` when a shot includes a character with an approved official pack.

#### Scenario: Storyboard generation consumes confirmed guard

- **GIVEN** a shot includes a character with an approved official pack
- **AND** the character has a confirmed `identityShapeGuard`
- **WHEN** the system generates the formal storyboard image
- **THEN** the storyboard prompt includes the active guard version and preserve/avoid constraints
- **AND** the audit records the guard version, source, and status
- **AND** the visual artifact still requires manual storyboard and identity review

#### Scenario: Keyframe generation consumes confirmed guard

- **GIVEN** a keyframe is generated for a shot containing a guarded character
- **WHEN** the keyframe prompt is assembled
- **THEN** the prompt includes the active guard constraints
- **AND** the keyframe generation audit or contract policy records which guard version was used

#### Scenario: Video generation consumes confirmed guard without overstating provider hard lock

- **GIVEN** a video is generated for a shot containing a guarded character
- **WHEN** the video prompt and payload are assembled
- **THEN** the prompt includes the active guard constraints
- **AND** the UI/audit does not claim that the video provider received a separate official pack hard lock unless that provider behavior has been verified
- **AND** reviewed visual anchors such as storyboard grids or keyframes remain the primary video identity evidence when actually sent

#### Scenario: Repair generation uses latest reviewed guard

- **GIVEN** a storyboard, keyframe, or video artifact failed due to identity drift
- **WHEN** a repair generation is prepared
- **THEN** the repair prompt uses the active confirmed guard
- **AND** any new repair feedback may create a pending guard version for later user review

### Requirement: Guard Metadata Is Audit Evidence, Not Automatic Acceptance

Using `identityShapeGuard` in a request MUST be recorded as input evidence and MUST NOT by itself mark visual output as accepted.

#### Scenario: Guard was used but artifact fails

- **GIVEN** the request used a confirmed guard and critical visual references
- **AND** the generated artifact changes body proportions, silhouette, or required identity marks
- **WHEN** the user reviews the artifact
- **THEN** the verdict is `fail`
- **AND** the failure is recorded against identity drift or body shape drift
- **AND** the result enters repair, regeneration, or guard feedback instead of automatic acceptance

#### Scenario: Guard is pending review

- **GIVEN** the active guard version is `pending-review`
- **WHEN** a generation request is assembled
- **THEN** the audit records a warning
- **AND** the UI does not present the guard as confirmed by the user
