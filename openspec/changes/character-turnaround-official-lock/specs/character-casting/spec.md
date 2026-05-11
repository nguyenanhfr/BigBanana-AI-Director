# Spec: character casting official lock from approved turnaround

## Requirement: Turnaround review gates official lock

角色造型九宫格生成完成后，系统 MUST NOT 自动视为官方定妆通过。

### Scenario: Completed turnaround is not approved

- **GIVEN** a character has `turnaround.status = 'completed'`
- **AND** the turnaround has not passed review
- **WHEN** the user opens official casting lock
- **THEN** the system MUST require turnaround review first
- **AND** MUST NOT write `officialPack.status = 'approved'`

### Scenario: Approved turnaround becomes official pack

- **GIVEN** a character has an approved turnaround image
- **WHEN** the user confirms official casting lock
- **THEN** the system writes `officialPack.turnaroundSheetImage` from that approved turnaround
- **AND** records `officialPack.generationMode = 'turnaround-derived'`
- **AND** may set `officialPack.status = 'approved'`

## Requirement: Product UI does not default to pack generation

产品 UI MUST NOT use `character-pack-generation` as the default official locking path when a user uploads a standard role image.

### Scenario: Standard image upload

- **GIVEN** a user uploads a character standard image
- **WHEN** the upload succeeds
- **THEN** the system may update character prompts and references
- **AND** MUST guide the user to generate and review `character.turnaround`
- **AND** MUST NOT directly mark official pack approved

## Requirement: StageDirector consumes only approved official pack

StageDirector MUST treat only approved official packs as official lock.

### Scenario: Unapproved pack

- **GIVEN** a character has source image or generated turnaround
- **AND** no approved official pack
- **WHEN** StageDirector renders character status
- **THEN** it MUST NOT show official casting locked

### Scenario: Approved pack

- **GIVEN** a character has `officialPack.status = 'approved'`
- **AND** `officialPack.turnaroundSheetImage` exists
- **WHEN** StageDirector selects references
- **THEN** `officialPack.turnaroundSheetImage` MUST be selected before weak references

