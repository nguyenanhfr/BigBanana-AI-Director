# Stage Contract Spec Delta: Prompt-only Continuity Debt Cleanup

## ADDED Requirements

### Requirement: Prompt-only Constraints Must Not Be Claimed As Identity Locks

The system MUST NOT describe prompt-only official casting constraints as provider-sent identity locks.

#### Scenario: Official pack only contributes text

- **GIVEN** a shot has an approved official character pack
- **AND** the current generation request does not send an approved visual anchor to the provider
- **WHEN** video or storyboard generation status is displayed
- **THEN** the UI labels the identity status as `prompt-only` or equivalent risk language
- **AND** it does not label the state as a hard identity lock
- **AND** it does not imply the provider received the official pack as a sent reference

#### Scenario: Approved visual anchor is sent

- **GIVEN** a reviewed start frame, end frame, or storyboard grid is actually included in the provider payload
- **WHEN** identity anchor status is displayed
- **THEN** the UI may describe the anchor as sent
- **AND** the audit records the concrete payload role such as `first_frame`, `last_frame`, or `reference_image`

### Requirement: Experimental Repair Must Stay Separate From Official Acceptance

Prompt-only or redraw-based repair paths MUST remain experimental unless reviewed artifacts pass official acceptance.

#### Scenario: Experimental video repair is run

- **GIVEN** a creator runs a casting repair path that may redraw the character
- **WHEN** the output is saved
- **THEN** the output is marked `experimental` or `pending-review`
- **AND** it does not overwrite an official accepted output
- **AND** the UI states that manual review is required before export or official pass

#### Scenario: Ordinary creator workflow is shown

- **GIVEN** the creator is using the normal video generation panel
- **WHEN** experimental repair is available
- **THEN** no user-visible prompt-only repair action is shown in the creator workflow
- **AND** it is not moved to another advanced / experimental product UI entry
- **AND** if an internal diagnostic helper remains, it is not reachable from the creator workflow

### Requirement: Historical Placeholder Evidence Must Not Become A Formal Renderer

Historical canvas or placeholder evidence MUST NOT be accepted as a formal storyboard renderer.

#### Scenario: Historical placeholder audit exists

- **GIVEN** an old artifact or manifest contains a placeholder / canvas renderer label
- **WHEN** the audit or report is displayed
- **THEN** it is labeled as historical, fallback, or debug evidence
- **AND** it is not presented as a formal storyboard render path
- **AND** it cannot produce an official storyboard pass without a model-rendered artifact and manual review

#### Scenario: Formal storyboard is generated

- **GIVEN** a shot has an approved official pack
- **WHEN** the formal storyboard image is generated
- **THEN** the system uses a model-rendered storyboard path with identity references and panel semantics
- **AND** it does not copy a single official-pack character asset into each panel as the accepted storyboard

### Requirement: Product Acceptance Requires Artifact Review

Engineering success MUST remain separate from product acceptance.

#### Scenario: Provider task completes

- **GIVEN** a provider task completed successfully
- **WHEN** the system records product acceptance
- **THEN** task completion alone is insufficient for `pass`
- **AND** the acceptance record includes artifact paths or hashes, review frames or contact sheet when applicable, and manual verdict

#### Scenario: Tests pass

- **GIVEN** source tests, UTF-8 checks, and build pass
- **WHEN** product status is summarized
- **THEN** those results are described as engineering verification
- **AND** they do not replace visual artifact review

### Requirement: Removed Blockers Must Not Reappear Through Prompt Debt Cleanup

Cleaning prompt-only debt MUST NOT reintroduce the old missing-action-assets video blocker.

#### Scenario: Action asset is missing

- **GIVEN** a shot has no approved action asset for an action such as `walk`
- **WHEN** the creator starts video generation
- **THEN** generation may proceed if required reviewed visual inputs and model preflight pass
- **AND** missing action assets are not shown as a hard blocker
- **AND** motion quality is judged from the generated artifact during manual review
