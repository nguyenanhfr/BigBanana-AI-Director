import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path: string): string =>
  readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('character casting config service treats uploaded image as source of truth', () => {
  const source = read('services/characterCastingConfigService.ts');

  assert.match(source, /image is the visual source of truth/);
  assert.match(source, /Do not invent hidden back-view details/);
  assert.match(source, /visualPrompt/);
  assert.match(source, /coreFeatures/);
  assert.match(source, /canonicalPrompt/);
  assert.match(source, /styleSummary/);
  assert.match(source, /image_url/);
  assert.match(source, /validateCharacterCastingConfig/);
  assert.match(source, /visualPrompt is too short/);
  assert.match(source, /Re-analyze the uploaded image/);
});

test('character casting config repair reuses the uploaded image for multiple attempts', () => {
  const source = read('services/characterCastingConfigService.ts');

  assert.match(source, /const maxRepairAttempts = 2/);
  assert.match(source, /for \(let repairAttempt = 0; repairAttempt < maxRepairAttempts/);
  assert.match(source, /content: \[\s*\{ type: 'text', text: repairPrompt \},\s*\{ type: 'image_url', image_url: \{ url: imageUrl \} \},\s*\]/);
});

test('StageAssets completes character config before turnaround-based official pack review', () => {
  const source = read('components/StageAssets/index.tsx');

  assert.match(source, /generateCharacterCastingConfigFromImage/);
  assert.match(source, /const castingConfig = await generateCharacterCastingConfigFromImage/);
  assert.match(source, /buildOfficialPackFromCharacterTurnaround/);
  const uploadFlowStart = source.indexOf('const castingConfig = await generateCharacterCastingConfigFromImage');
  assert.ok(
    uploadFlowStart <
      source.indexOf('buildOfficialPackFromCharacterTurnaround', uploadFlowStart)
  );
  assert.match(source, /target\.visualPrompt = castingConfig\.visualPrompt/);
  assert.match(source, /target\.coreFeatures = castingConfig\.coreFeatures/);
  assert.match(source, /canonicalPrompt: castingConfig\.canonicalPrompt/);
  assert.match(source, /styleSummary: castingConfig\.styleSummary/);
});
