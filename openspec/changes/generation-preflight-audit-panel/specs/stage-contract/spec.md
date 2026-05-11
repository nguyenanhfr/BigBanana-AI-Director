# Stage Contract Spec Delta: Generation Preflight Audit Panel

## ADDED Requirements

### Requirement: Audit Is Advisory And Must Not Add A New Generation Gate

The system MUST treat Audit as an explanatory and review-support capability, not as an extra approval gate.

#### Scenario: Audit warning exists

- **GIVEN** a generation action has non-critical audit warnings
- **WHEN** the creator reviews the audit summary
- **THEN** the UI shows the risk in creator-readable language
- **AND** the generation action remains governed by the normal technical prerequisites
- **AND** Audit itself does not disable generation
- **AND** the output is marked as needing manual review when the risk affects official acceptance

#### Scenario: Required input is missing

- **GIVEN** the normal generation flow lacks a required technical input such as API key or required visual input
- **WHEN** Audit is opened
- **THEN** Audit explains the missing input and the likely fix
- **AND** it does not present this as an independent audit rejection

### Requirement: Audit Does Not Change Generation Prompt Semantics

The system MUST keep Audit as an observation and explanation layer. Audit changes MUST NOT modify the product generation prompt semantics, reference routing, model/provider options, or fallback behavior.

#### Scenario: Prompt source sections are generated

- **GIVEN** an existing generation flow already builds a provider payload
- **WHEN** Audit derives prompt source sections from that flow
- **THEN** the prompt sections are derived from existing fields, templates, or automatic rules
- **AND** no prompt text, negative prompt text, reference list, model option, provider option, or fallback path is added, removed, reordered, or rewritten by Audit

#### Scenario: A prepared request boundary is extracted

- **GIVEN** implementation extracts shared request preparation so Audit and generation use the same payload
- **WHEN** the generation action runs
- **THEN** the provider payload remains semantically equivalent to the previous product path
- **AND** any differences are limited to audit metadata, fingerprints, summaries, or sanitized reporting fields

#### Scenario: Prompt improvement is desired

- **GIVEN** implementation discovers an opportunity to improve prompt wording, constraint strength, reference priority, or provider routing
- **WHEN** the change would alter generation output behavior
- **THEN** it is handled as a separate product prompt change
- **AND** it is not included in this Audit change

### Requirement: Prompt Sources Are Explainable By User Control

Audit MUST explain prompt content by source and controllability.

#### Scenario: Prompt breakdown is shown

- **GIVEN** a generation request has a final provider prompt
- **WHEN** the creator opens prompt details
- **THEN** the UI groups prompt content into `用户可修改`, `项目配置`, `系统固定规则`, `自动追加约束`, and `实际发送给 provider`
- **AND** each section identifies its source field, template, or automatic rule
- **AND** each section states where the creator can change it when it is user-controllable

#### Scenario: Provider system message is absent

- **GIVEN** internal system rules are merged into a final provider user message
- **WHEN** Audit displays prompt details
- **THEN** the UI MUST NOT label those rules as provider-level `system prompt`
- **AND** it shows them as internal fixed rules
- **AND** the provider payload summary states the actual provider role, such as `role: user`

#### Scenario: Provider system message is present

- **GIVEN** a provider payload actually includes a message with `role: system`
- **WHEN** Audit displays provider payload facts
- **THEN** the UI may show `System message`
- **AND** the content still participates in source and controllability grouping

### Requirement: Sent References Are Distinguished From Candidate References

Audit MUST distinguish references selected by internal routing from references actually sent to the provider.

#### Scenario: Official pack is prompt-only for video

- **GIVEN** a shot has an approved official character pack
- **AND** the current video provider call only sends start frame, end frame, or storyboard references
- **WHEN** the video audit is shown
- **THEN** the official pack candidate is not labeled as sent unless it is actually routed into provider image input
- **AND** the audit displays `prompt-only` or equivalent creator-readable language
- **AND** the UI does not describe this as a hard identity lock

#### Scenario: Reference budget drops an asset

- **GIVEN** reference selection exceeds the model reference budget
- **WHEN** references are displayed
- **THEN** sent references are shown in provider order
- **AND** dropped references are shown with `dropReason`
- **AND** dropping an official identity reference is highlighted as a high-risk warning

#### Scenario: Reference is ignored by model routing

- **GIVEN** an end frame or reference is available
- **AND** the selected model route ignores it
- **WHEN** references are displayed
- **THEN** the transport state is shown as ignored by route
- **AND** the model capability section explains why it will not be sent

### Requirement: Generation Requests Match Their Audit Snapshot

Audit snapshots for full generation paths MUST be produced from the same prepared request used for provider calls.

#### Scenario: Video generation runs

- **GIVEN** a video audit snapshot has been built
- **WHEN** the creator starts video generation
- **THEN** the prompt, references, model id, aspect ratio, duration, and provider payload summary match the prepared request used by `generateVideo()`
- **AND** the UI does not independently reconstruct conflicting values

#### Scenario: Storyboard image generation runs

- **GIVEN** a storyboard image audit snapshot has been built
- **WHEN** the creator confirms image generation
- **THEN** the renderer type, final prompt, negative prompt, reference order, and `referencePackType` match the prepared request used by the image generation path

#### Scenario: Keyframe generation runs

- **GIVEN** a keyframe audit snapshot has been built
- **WHEN** the creator generates a start or end keyframe
- **THEN** the prompt, negative prompt, continuity reference, official identity lock, and `referencePackType` match the prepared request used by the image generation path

### Requirement: Full Audit Covers Official Visual Assets

The system SHOULD provide full Audit for visual assets that can affect official acceptance.

#### Scenario: Character image is generated

- **GIVEN** a creator generates a character reference image
- **WHEN** Audit details are inspected
- **THEN** the record identifies user prompt content, style/config inputs, fixed identity rules, reference images, `referencePackType`, negative prompt, model, and output artifact summary

#### Scenario: Scene image is generated

- **GIVEN** a creator generates a scene reference image
- **WHEN** Audit details are inspected
- **THEN** the record identifies scene description inputs, project visual style, fixed no-people environment rule, shape reference if any, negative prompt, model, and output artifact summary

#### Scenario: Prop image is generated

- **GIVEN** a creator generates a prop reference image
- **WHEN** Audit details are inspected
- **THEN** the record identifies prop description inputs, object-only fixed rule, shape reference if any, negative prompt, model, and output artifact summary

#### Scenario: Character official pack is reviewed

- **GIVEN** a character official pack enters review
- **WHEN** the reviewer inspects pack provenance
- **THEN** the record identifies source image, turnaround image or source-derived image, canonical prompt, fidelity checklist, version, review status, and any generated audit summaries

### Requirement: StageScript Pipeline Produces Reviewable Audit Summaries

Script and story pipeline stages SHOULD create lightweight pipeline audit summaries.

#### Scenario: Script structure is parsed

- **GIVEN** raw script text is analyzed
- **WHEN** the structure stage completes
- **THEN** the summary records raw script length/hash, language, model, character count, scene count, prop count, story paragraph count, and generated timestamp

#### Scenario: Visual prompts are enriched

- **GIVEN** visual prompt enrichment runs
- **WHEN** the visuals stage completes
- **THEN** the summary records visual style, art direction availability, generated prompt counts, only-missing mode, and reused asset state

#### Scenario: Shot list is generated

- **GIVEN** storyboard shots are generated from structured script data
- **WHEN** the shot stage completes
- **THEN** the summary records target duration, shot count, quality-check mode, reuse mode, and source story/scene linkage summary

### Requirement: Lightweight Text Assistance Is Traceable

Text assistance that changes downstream generation inputs SHOULD have lightweight source records.

#### Scenario: Script is continued or rewritten

- **GIVEN** AI continuation or rewrite changes raw script text
- **WHEN** the operation completes
- **THEN** the record identifies operation type, source length, result length, instruction if any, truncation state, model, and timestamp

#### Scenario: Nine-grid or action text is generated

- **GIVEN** AI generates panel text, action suggestion, prompt optimization, translation, or panel rewrite
- **WHEN** the operation completes
- **THEN** the record identifies user-controllable inputs, project config inputs, fixed rules, model, and resulting text summary

### Requirement: Audit Summaries Support Artifact Review And Export

Generated artifacts and exports SHOULD carry enough compact audit metadata to support later review.

#### Scenario: Artifact is reviewed

- **GIVEN** a generated visual or video artifact exists
- **WHEN** a reviewer inspects the artifact
- **THEN** the recorded metadata identifies prompt summary, reference source ids, dropped reference risks, model routing, provider payload facts, and warnings
- **AND** it omits API keys, secrets, and large base64 payloads

#### Scenario: Manifest is rendered

- **GIVEN** an acceptance manifest is generated
- **WHEN** a report is rendered
- **THEN** the report summarizes available audit records across script, asset, keyframe, storyboard, video, audio, and export stages
- **AND** missing audit coverage is visible rather than silently treated as pass

### Requirement: Audit UI Uses Progressive Disclosure

Audit UI MUST expose critical risks without overwhelming the creator.

#### Scenario: Audit panel opens

- **GIVEN** the audit panel opens
- **WHEN** no advanced section has been manually expanded
- **THEN** it shows readiness, creator-readable summary, key risks, and suggested next actions by default
- **AND** prompt details, references, dropped references, provider payload, and JSON are available behind explicit expansion

#### Scenario: Audit coverage expands across stages

- **GIVEN** audit records exist for script, asset, keyframe, storyboard, video, audio, and export stages
- **WHEN** the creator is using the main workflow
- **THEN** the UI shows only compact indicators at key generation or review surfaces
- **AND** it does not add a prominent Audit button beside every auxiliary AI action
- **AND** full audit details open only after explicit user action

### Requirement: Audit Visibility Can Be Disabled In Settings

The system SHOULD let creators hide non-essential Audit UI without disabling audit records needed for review and export.

#### Scenario: Audit UI visibility is enabled

- **GIVEN** the Settings value for Audit UI visibility is enabled
- **WHEN** a generation or review surface has audit information
- **THEN** the UI may show compact indicators such as `生成前检查`, `生成记录`, `资产来源`, `审核状态`, risk badges, or tooltips according to the surface semantics
- **AND** details remain behind progressive disclosure

#### Scenario: Audit UI visibility is disabled

- **GIVEN** the Settings value for Audit UI visibility is disabled
- **WHEN** the creator uses the main generation workflow
- **THEN** non-blocking Audit badges, inline Audit warnings, Audit tooltips, and Audit drawer entry points are hidden from the main flow
- **AND** normal product validation errors such as missing API key, missing required input, or provider failure remain visible
- **AND** generation prompt assembly, references, model/provider options, and fallback behavior are unchanged

#### Scenario: Audit records are needed after generation

- **GIVEN** Audit UI visibility is disabled
- **WHEN** artifact review, official pack review, manifest rendering, or export review needs traceability
- **THEN** compact audit metadata and summaries remain available
- **AND** audit data collection is not disabled by the UI visibility setting
