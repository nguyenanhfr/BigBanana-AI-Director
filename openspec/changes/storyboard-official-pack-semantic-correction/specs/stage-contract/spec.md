# Stage Contract Spec Delta: Storyboard Official Pack Semantic Correction

## ADDED Requirements

### Requirement: Official Pack Is Identity Authority, Not Storyboard Renderer

Approved official character packs MUST constrain identity in storyboard generation, but MUST NOT replace storyboard rendering by default.

#### Scenario: Official pack exists for storyboard generation

- **GIVEN** a shot contains a character with an approved official pack
- **AND** the creator confirms nine-grid storyboard panel descriptions
- **WHEN** the system generates the formal nine-grid storyboard image
- **THEN** the official pack is used as high-priority identity reference and prompt constraint
- **AND** the image generation still renders panel action, scene anchors, composition, and shot progression
- **AND** the system does not default to copying one official-pack character asset into each panel as the formal storyboard image

#### Scenario: Deprecated canvas storyboard renderer is removed

- **GIVEN** a storyboard path would place extracted official character pixels into storyboard panels by canvas composition
- **WHEN** the formal storyboard image is generated or accepted
- **THEN** that canvas storyboard renderer is not available as a product or formal acceptance path
- **AND** no new placeholder, diagnostic, or fallback product entry is added to preserve that behavior
- **AND** any historical artifact from that old path remains historical evidence only

### Requirement: Storyboard Image Must Reflect Current Shot Semantics

Nine-grid storyboard images MUST reflect the current shot action, scene, and camera plan, not only character identity.

#### Scenario: Cautious bridge approach shot

- **GIVEN** the shot action says the character emerges from behind a mossy wet rock and tiptoes toward the worn wooden bridge edge
- **WHEN** the nine-grid storyboard image is generated
- **THEN** the panels show meaningful progression such as emerging, shrinking back, testing with a front paw, approaching the bridge edge, and watching the far side
- **AND** the scene includes relevant anchors such as wet mossy rock, worn wooden bridge, bridge surface, and opposite bank direction
- **AND** panels vary by shot size, camera angle, or composition

#### Scenario: Identity and storyboard conflict

- **GIVEN** the model preserves identity but fails to show the requested action or scene
- **WHEN** manual review records the verdict
- **THEN** the manual verdict is `fail`
- **AND** the failure category is `storyboard semantics missing`
- **AND** it does not pass official storyboard acceptance

#### Scenario: Storyboard semantics and identity conflict

- **GIVEN** the model shows the action and scene but redesigns the official character
- **WHEN** manual review records the verdict
- **THEN** the manual verdict is `fail`
- **AND** the failure category is `identity drift`
- **AND** it enters repair or regeneration instead of acceptance

### Requirement: Feasibility Gate Before Model-Rendered Storyboard Rollout

Model-rendered storyboard generation with official pack references MUST pass feasibility checks before it becomes the default implementation path.

#### Scenario: Reference payload is insufficient

- **GIVEN** the selected provider or model cannot receive official identity reference, scene/action anchors, and panel descriptions in the same storyboard image request
- **WHEN** implementation readiness is reviewed
- **THEN** the change is marked `blocked` or `needs smaller scope`
- **AND** formal storyboard generation is not switched to that provider path as a claimed product fix

#### Scenario: Selected references cannot be transported

- **GIVEN** the storyboard request selected official identity, scene, and prop references
- **AND** one or more selected reference URLs are expired or cannot be attached to the provider request
- **WHEN** the acceptance runner generates the storyboard
- **THEN** the runner records `manualVerdict: blocked`
- **AND** the report names the reference transport failure
- **AND** the runner does not silently generate from the remaining partial reference set

#### Scenario: Reference budget would drop scene or action anchors

- **GIVEN** official pack images consume the available reference budget
- **AND** scene or approved action references are dropped for a shot that depends on those anchors
- **WHEN** feasibility is reviewed
- **THEN** storyboard-specific reference selection MUST be adjusted before product acceptance
- **AND** the audit records selected and dropped references
