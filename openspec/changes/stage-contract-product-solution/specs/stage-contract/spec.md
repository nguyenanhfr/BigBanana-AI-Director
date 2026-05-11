# Stage Contract Spec Delta

## ADDED Requirements

### Requirement: Stages Have Non-Overlapping Product Responsibilities

Each product stage MUST preserve its own responsibility boundary.

#### Scenario: Script stage creates source structure

- **GIVEN** a creator generates story structure
- **WHEN** `剧本与故事` completes
- **THEN** the output contains characters, scenes, props, and shots
- **AND** visual descriptions are treated as drafts, not approved visual assets

#### Scenario: Asset stage approves reusable assets

- **GIVEN** a creator approves a character, scene, or prop asset in `角色与场景`
- **WHEN** downstream generation runs
- **THEN** the approved asset is treated as a reusable contract
- **AND** downstream stages do not silently redesign it

#### Scenario: Director stage plans shots

- **GIVEN** approved assets exist
- **WHEN** `导演工作台` generates storyboard, keyframes, or video
- **THEN** it generates shot planning, composition, action phase, environment use, and motion
- **AND** it does not redefine approved character, scene, or prop identity

### Requirement: Immutable Assets Are Separated From Generative Decisions

The system MUST distinguish immutable approved asset identity from creative shot decisions.

#### Scenario: Character identity is immutable after approval

- **GIVEN** a character has approved official assets
- **WHEN** storyboard, keyframe, or video generation runs
- **THEN** face identity, body shape, color, material, and signature accessories remain protected
- **AND** camera, placement, expression, and action phase may vary only through approved assets or explicit creative variation

#### Scenario: Scene identity is immutable after approval

- **GIVEN** a scene has approved anchors
- **WHEN** downstream shot generation runs
- **THEN** spatial structure, palette, lighting logic, and key environment anchors remain protected
- **AND** framing, crop, local dressing, and atmosphere may vary

#### Scenario: Prop identity is immutable after approval

- **GIVEN** a prop has approved anchors
- **WHEN** downstream shot generation uses that prop
- **THEN** shape, material, color, and signature details remain protected
- **AND** position and interaction may vary

### Requirement: Downstream Outputs Record Asset Policy

Storyboard, keyframe, and video outputs MUST record what asset policy was used.

#### Scenario: Official asset output

- **GIVEN** downstream generation uses approved assets
- **WHEN** the output is saved
- **THEN** it records source asset ids
- **AND** it records character, scene, prop, and action asset policy
- **AND** it records review status separately from generation completion

#### Scenario: Generation completed but identity unreviewed

- **GIVEN** an output generation succeeds
- **WHEN** identity review has not happened
- **THEN** the output may be `completed`
- **BUT** it is not identity approved

### Requirement: Asset Lifecycle Is Explicit

The system MUST use explicit review lifecycle states for assets and generated outputs.

#### Scenario: Generated asset awaits review

- **GIVEN** a character, scene, prop, action asset, storyboard, keyframe, or video has finished generation
- **WHEN** no human or accepted system review has approved it
- **THEN** it may be marked `generated` or `pending-review`
- **BUT** it is not treated as `approved`

#### Scenario: Fallback output is used

- **GIVEN** an output was produced through a fallback path
- **WHEN** it is shown to the creator or recorded in a manifest
- **THEN** it is marked `fallback`
- **AND** it is not counted as official acceptance pass

#### Scenario: Existing project lacks review state

- **GIVEN** an existing project has generated assets without explicit review status
- **WHEN** the stage contract migration reads those assets
- **THEN** the assets are treated as `pending-review` or `unknown`
- **AND** they are not silently upgraded to `approved`

### Requirement: Reference Images Are Typed Internally

The system MUST NOT rely on a flat `images[]` order as the only expression of asset authority.

#### Scenario: Mixed references

- **GIVEN** a shot has approved character assets, scene assets, prop assets, and action assets
- **WHEN** references are selected for generation
- **THEN** each reference retains its role
- **AND** the model-facing `images[]` conversion preserves role metadata for manifest and policy checks

#### Scenario: Reference slots are limited

- **GIVEN** the model accepts fewer references than the shot has assets
- **WHEN** references are selected
- **THEN** approved character/action identity assets are not silently displaced by scene or prop references

#### Scenario: Reference role metadata is preserved

- **GIVEN** a selected reference is passed to model-facing `images[]`
- **WHEN** the selection is recorded for manifest, logs, or acceptance
- **THEN** the system can trace the reference role, source asset id, source asset version, authority, and selected/drop reason
- **AND** `images[]` order is not the only way to reconstruct meaning

### Requirement: Contract Policy Has A Single Source Of Truth

The system MUST avoid separate UI, runner, and test implementations of contract policy.

#### Scenario: Product and runner evaluate the same shot

- **GIVEN** the UI and acceptance runner process the same shot and approved assets
- **WHEN** they derive lifecycle status, asset policy, missing requirements, and reference selection
- **THEN** they use the same shared contract normalization and bundle-building logic
- **AND** they produce equivalent policy metadata

#### Scenario: Browser-only composition is required

- **GIVEN** a product generation path depends on browser APIs such as canvas
- **WHEN** the acceptance runner validates that path
- **THEN** it executes the product path in a product-equivalent browser runtime or through a shared adapter used by both UI and runner
- **AND** it does not copy a second compositor implementation with divergent placement or fallback behavior

### Requirement: Default Image Model Uses Xima GPT Image 2

The system MUST use `azure/gpt-image-2` on Xima as the default image model for new or reset image generation configuration, while keeping `gemini-3-pro-image-preview` available as a selectable built-in image model.

#### Scenario: Fresh image model config

- **GIVEN** no saved image model configuration exists
- **WHEN** model configuration is loaded
- **THEN** the active image model is `azure-gpt-image-2`
- **AND** the provider is `antsk`
- **AND** the API model is `azure/gpt-image-2`
- **AND** the endpoint is `/v1/images/generations`
- **AND** the image API format is `openai`

#### Scenario: Registry and legacy config defaults agree

- **GIVEN** both the model registry path and the legacy model config path can provide image defaults
- **WHEN** a fresh or reset image default is resolved
- **THEN** both paths resolve to Xima `azure/gpt-image-2`
- **AND** UI, generation services, and acceptance runner do not disagree on the default image model

#### Scenario: Gemini remains selectable and is not treated as a legacy model

- **GIVEN** saved configuration already uses `gemini-3-pro-image-preview`
- **WHEN** migration runs
- **THEN** the image model remains `gemini-3-pro-image-preview`
- **AND** it is not migrated back to Doubao or forward to GPT Image 2

#### Scenario: Unsupported legacy image models are removed from built-ins

- **GIVEN** Xima defaults are aligned to GPT Image 2
- **WHEN** built-in image models are listed
- **THEN** `gpt-image-1.5`, `gpt-image-1-mini`, and `xima-doubao-seedream-5-0-260128` are not shown as built-in selectable models
- **AND** saved active selections for removed built-ins migrate to the current default

#### Scenario: Explicit user selection is preserved

- **GIVEN** a creator explicitly selected a custom image model or a non-default built-in image model
- **WHEN** the default image model changes
- **THEN** the explicit selection is not silently overwritten
- **AND** any migration that changes existing saved defaults must be reviewable

#### Scenario: Xima GPT Image 2 availability is verified

- **GIVEN** implementation or acceptance depends on Xima `azure/gpt-image-2`
- **WHEN** model availability is verified with `.env` credentials
- **THEN** the verification calls `/v1/models`
- **AND** it records status and the presence of `azure/gpt-image-2`
- **AND** it does not record API keys

### Requirement: Storyboard Uses ShotPlan And Approved Assets

Official storyboard generation MUST preserve character identity while retaining storyboard meaning.

#### Scenario: Storyboard panel generation

- **GIVEN** a shot has approved character assets
- **WHEN** a storyboard grid is generated
- **THEN** each panel uses a panel plan with camera angle, shot size, action phase, screen position, scene zone, and prop interaction
- **AND** character pixels come from approved angle or action assets
- **AND** panel differences remain visible through composition, placement, action phase, scene, or prop interaction

#### Scenario: Missing action asset fallback

- **GIVEN** a panel requires an action asset that is not approved
- **WHEN** the storyboard is generated
- **THEN** the system may use an approved angle asset fallback
- **AND** it records fallback metadata
- **AND** the UI indicates action expression is incomplete

#### Scenario: Missing angle or action coverage

- **GIVEN** a storyboard requires multiple angles or actions
- **AND** matching approved angle or action assets are missing
- **WHEN** the storyboard is generated
- **THEN** the system does not claim full angle/action coverage
- **AND** it records whether each panel uses approved asset coverage, fallback composition, or experimental redraw
- **AND** the UI gives the creator a clear next action to approve or generate missing assets

### Requirement: Keyframes Use ShotPlan And Approved Assets

Official keyframes MUST represent start/end shot states without redefining approved assets.

#### Scenario: Official keyframe generation

- **GIVEN** a shot has approved character, scene, and prop assets
- **WHEN** start or end keyframe generation runs
- **THEN** the keyframe uses ShotPlan plus approved assets
- **AND** the output records source asset ids and review status

### Requirement: Video Uses Approved Action Frames By Default

Official video generation MUST use approved action frames or reviewed keyframes rather than unguarded model redraw.

#### Scenario: Approved action assets exist

- **GIVEN** a shot requires specific character actions
- **AND** matching approved action assets exist
- **WHEN** video generation runs
- **THEN** video inputs use those approved action assets or reviewed keyframes
- **AND** the video records source action asset ids

#### Scenario: Required action assets are missing

- **GIVEN** a shot requires action assets that are not approved
- **WHEN** the creator attempts official video generation
- **THEN** the system prompts the creator to generate or approve missing action assets
- **AND** it does not silently run official video through unguarded redraw

#### Scenario: Experimental redraw

- **GIVEN** the creator explicitly chooses an experimental redraw path
- **WHEN** video generation runs
- **THEN** the output is marked as experimental
- **AND** it does not overwrite official outputs
- **AND** it requires review before export as an accepted result

### Requirement: Acceptance Uses Product-Equivalent Runner And Real Artifacts

Generated-output acceptance MUST use a runner that is equivalent to the product path and MUST review real artifacts.

#### Scenario: Runner uses product path

- **GIVEN** a task validates storyboard, keyframe, video, scene, or prop generation behavior
- **WHEN** the acceptance runner executes
- **THEN** it uses the same product services, asset routing, prompt assembly, provider/model config, and manifest writing logic as the UI path
- **AND** it does not maintain independent prompts, independent reference selection, independent asset fallback, or an independent generation path

#### Scenario: Real provider is unavailable

- **GIVEN** product-equivalent acceptance requires a real provider or model
- **WHEN** the provider, model, credentials, quota, or platform dependency is unavailable
- **THEN** the acceptance result is recorded as `blocked`
- **AND** it is not recorded as `pass`

#### Scenario: Acceptance result is judged from artifacts

- **GIVEN** a product-equivalent runner produces storyboard, keyframe, video, scene, or prop artifacts
- **WHEN** acceptance is recorded
- **THEN** the report includes real artifacts, source asset ids, asset policy, fallback policy, provider/model, and manual `pass` / `fail` / `blocked` verdict
- **AND** source scan, unit tests, build success, manifest field existence, or mock runner success alone are not treated as product acceptance pass

#### Scenario: Acceptance manifest references large artifacts

- **GIVEN** a runner produces image or video artifacts
- **WHEN** the acceptance manifest is written
- **THEN** it records artifact path or hash plus source ids and policy metadata
- **AND** it does not embed large output artifacts as base64 payloads in the report

### Requirement: Implementation Is Phase-Gated

The change MUST NOT be implemented as one unbounded coding pass.

#### Scenario: Starting implementation for a phase

- **GIVEN** a developer is about to implement part of this change
- **WHEN** the phase starts
- **THEN** the phase has explicit user authorization
- **AND** the phase has a minimal boundary, non-goals, expected files, dependencies, and verification commands
- **AND** later phases are not implemented opportunistically

#### Scenario: Phase needs an unplanned file or scope expansion

- **GIVEN** implementation discovers an unplanned file or wider scope is required
- **WHEN** the file or scope is outside the current phase ownership
- **THEN** the OpenSpec change is updated first
- **AND** coding does not continue under the old gate assumptions

#### Scenario: Runner path is required

- **GIVEN** a phase validates storyboard, keyframe, video, scene, or prop artifacts
- **WHEN** product behavior depends on browser-only composition or generation plumbing
- **THEN** the runner uses a product-equivalent browser runtime or a shared adapter used by both UI and runner
- **AND** the runner records `productPathEvidence`

#### Scenario: Acceptance fixture is used

- **GIVEN** an acceptance run uses a fixture
- **WHEN** the manifest is written
- **THEN** it records fixture id, input hash, source asset ids, provider/model, artifact path/hash, manual verdict, blocked reason if any, and next action
- **AND** large image or video payloads are not committed into the OpenSpec change

### Requirement: Creator Guidance Is Visible

The product MUST make the current task, blocker, risk path, and next action visible to creators.

#### Scenario: Stage has missing required assets

- **GIVEN** a creator enters a stage that requires approved character, scene, prop, or action assets
- **WHEN** one or more required assets are missing or pending review
- **THEN** the UI shows the missing asset category and next action without requiring logs, manifest inspection, or advanced settings

#### Scenario: Generation path is risky

- **GIVEN** the current generation will use fallback or experimental redraw
- **WHEN** the creator is about to generate or accept the output
- **THEN** the UI labels the path as fallback or experimental
- **AND** it explains that official acceptance still requires review

### Requirement: Legacy Corrections Are Classified

Previous correction paths MUST be classified before implementation continues.

#### Scenario: Asset copy fallback

- **GIVEN** an asset-copy composite path exists
- **WHEN** it is used
- **THEN** it is marked as fallback or debug
- **AND** it is not represented as the final storyboard product definition

#### Scenario: Prompt-only repair

- **GIVEN** prompt-only repair remains available
- **WHEN** it is used
- **THEN** it is treated as a fallback or experimental path
- **AND** it is not used as proof of official identity preservation
