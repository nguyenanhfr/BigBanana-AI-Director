import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('nine-grid audit and execution share the final image provider request builder', () => {
  const shotServiceSource = read('services/ai/shotService.ts');
  const aiIndexSource = read('services/ai/index.ts');
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.match(shotServiceSource, /export const buildNineGridImageRequest/);
  assert.match(shotServiceSource, /OFFICIAL_CASTING_STORYBOARD_LOCK_PROMPT/);
  assert.match(shotServiceSource, /OFFICIAL_CASTING_STORYBOARD_NEGATIVE_PROMPT/);
  assert.match(shotServiceSource, /const imageRequest = buildNineGridImageRequest\(/);
  assert.match(shotServiceSource, /generateImage\(\s*imageRequest\.prompt,\s*imageRequest\.referenceImages,\s*imageRequest\.aspectRatio,\s*false,\s*imageRequest\.hasTurnaround,\s*imageRequest\.negativePrompt,\s*imageRequest\.options/s);
  assert.match(aiIndexSource, /buildNineGridImageRequest/);
  assert.match(stageDirectorSource, /buildNineGridImageRequest/);
  assert.match(stageDirectorSource, /const storyboardImageRequest = buildNineGridImageRequest/);
  assert.match(stageDirectorSource, /prompt: storyboardImageRequest\.prompt/);
  assert.match(stageDirectorSource, /negativePrompt: storyboardImageRequest\.negativePrompt/);
  assert.match(stageDirectorSource, /referenceImages: storyboardImageRequest\.referenceImages/);
});

test('openai-compatible image path fails when any requested reference cannot be transported', () => {
  const visualServiceSource = read('services/ai/visualService.ts');

  assert.match(visualServiceSource, /files\.length !== openAiReferenceSources\.length/);
  assert.match(visualServiceSource, /Some reference images could not be attached to the provider request/);
});

test('nine-grid image prompt states layout once without duplicated exactness modifier', () => {
  const shotServiceSource = read('services/ai/shotService.ts');
  const storyboardTemplateSource = read('services/ai/storyboardPromptTemplates.ts');

  assert.match(shotServiceSource, /const layoutInstruction = `\$\{rowCount\} rows x \$\{columnCount\} columns`/);
  assert.match(storyboardTemplateSource, /Fixed layout: exactly \{layoutInstruction\}/);
  assert.doesNotMatch(shotServiceSource, /const layoutInstruction = `exactly /);
});
