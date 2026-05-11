# Character Casting Spec Delta

## ADDED Requirements

### Requirement: Official Pack Is Required For Official Casting

Official character casting completion MUST be represented by `character.casting.officialPack.status === 'approved'` plus generated `turnaroundSheetImage` evidence that is not the uploaded source image.

#### Scenario: Approved official pack

- **GIVEN** a character has `casting.officialPack.status` equal to `approved`
- **AND** `casting.officialPack.turnaroundSheetImage` is generated and differs from `sourceImage`
- **WHEN** the app evaluates official casting completion
- **THEN** the character is treated as officially cast

#### Scenario: Slot-only approved pack

- **GIVEN** a character has `casting.officialPack.status` equal to `approved`
- **AND** the pack has only `heroImage`, `turnaroundImage`, `faceCloseupImage`, or `silhouetteImage`
- **AND** `turnaroundSheetImage` is missing
- **WHEN** the app evaluates official casting completion
- **THEN** the character is not treated as officially cast

#### Scenario: Legacy reference image only

- **GIVEN** a character has `referenceImage` but no approved `casting.officialPack`
- **WHEN** the app evaluates official casting completion
- **THEN** the character is not treated as officially cast

#### Scenario: Canonical image only

- **GIVEN** a character has `casting.canonicalImage` but no approved `casting.officialPack`
- **WHEN** the app evaluates official casting completion
- **THEN** the character is not treated as officially cast

### Requirement: Standard Upload Starts Pack Generation

Uploading a standard character image MUST NOT directly mark the character as officially locked.

#### Scenario: User uploads standard character image

- **GIVEN** a user uploads a formal character image
- **WHEN** the upload flow completes
- **THEN** the app generates a `turnaroundSheetImage` official pack through the shared pack generation service
- **AND** the character enters official pack generation or review
- **AND** the character does not enter `locked` as a final official state

#### Scenario: Multi-view source image uses source-derived pack

- **GIVEN** a user uploads a wide multi-view character sheet
- **WHEN** official pack generation runs
- **THEN** the app derives `turnaroundSheetImage` from the uploaded source image pixels without calling the image generation model
- **AND** the pack records `generationMode = 'source-derived'`

#### Scenario: Single-view source image uses dedicated pack generation route

- **GIVEN** a user uploads a single-view character image
- **WHEN** official pack generation runs
- **THEN** the app calls image generation with `referencePackType = 'character-pack-generation'`
- **AND** the prompt route does not include storyboard, shot, or cinematic still wrapper language
- **AND** the pack records `generationMode = 'ai-generated'`

### Requirement: Pack Review Gate Blocks Downstream Official Flow

StageDirector official casting flow MUST only activate for approved official packs.

#### Scenario: Pack under review

- **GIVEN** a character has `casting.officialPack.status` equal to `review`
- **WHEN** the user opens StageDirector
- **THEN** the UI does not display `官方定妆包已锁定`
- **AND** generated storyboard references do not use the official pack main path

#### Scenario: Pack approved

- **GIVEN** a character has `casting.officialPack.status` equal to `approved`
- **WHEN** the user opens StageDirector
- **THEN** the UI displays official pack lock state
- **AND** generated storyboard references use the official pack main path

### Requirement: Official Pack Images Have Reference Priority

When official pack images exist, they MUST be selected before scene and prop references.

#### Scenario: Reference slots are limited

- **GIVEN** a shot has an approved official pack, scene references, and prop references
- **WHEN** the generator can only accept a limited number of reference images
- **THEN** `turnaroundSheetImage` is kept before all compatibility, scene, and prop images

### Requirement: Official Pack Prompt Routing

New official pack generation paths MUST use `character-pack-lock` for generation and `character-pack-repair` for drift repair.

#### Scenario: New storyboard generation with approved pack

- **GIVEN** a shot uses a character with approved official pack
- **WHEN** storyboard image generation is requested
- **THEN** the request uses `referencePackType = 'character-pack-lock'`

#### Scenario: Drift repair with approved pack

- **GIVEN** a generated frame has character drift
- **WHEN** the user repairs using the official pack
- **THEN** the request uses `referencePackType = 'character-pack-repair'`

### Requirement: Legacy References Remain Compatible But Not Official

Legacy `referenceImage`, `casting.canonicalImage`, and old `turnaround` MAY remain usable for old projects, but MUST NOT display as official pack approval.

#### Scenario: Old project without official pack

- **GIVEN** an old project has legacy reference images
- **WHEN** the user opens existing generation workflows
- **THEN** the project can still use legacy reference flow
- **AND** the UI does not display `官方定妆包已锁定`

### Requirement: Acceptance Reports Must Be Honest

Real generation acceptance MUST distinguish code-path pass, model-output fail, and platform blocked.

Final real acceptance MUST use real model credentials loaded from the project root `.env`; mock credentials, dry-runs, browser-only manual checks, and code-path-only tests MUST NOT count as final acceptance.

#### Scenario: Final acceptance with env-backed credentials

- **GIVEN** the project root `.env` contains the configured model credentials
- **WHEN** final storyboard acceptance is executed
- **THEN** the runner uses those real credentials without printing secrets
- **AND** the runner first generates `official-pack/turnaroundSheet.png`
- **AND** the manifest records the model/channel used, artifact path, and pass/fail/blocked conclusion

#### Scenario: Missing or unavailable real credentials

- **GIVEN** `.env` is missing or the configured model channel is unavailable
- **WHEN** final storyboard acceptance is requested
- **THEN** the result is recorded as blocked
- **AND** the result is not recorded as pass

#### Scenario: Model returns a generated image with drift

- **GIVEN** the runner generates a storyboard image
- **WHEN** the character gains tails, long limbs, wrong accessories, or generic-cat shape
- **THEN** the report records acceptance as fail

#### Scenario: Model channel unavailable

- **GIVEN** the requested model is unavailable
- **WHEN** the platform rejects the generation request
- **THEN** the report records acceptance as blocked
