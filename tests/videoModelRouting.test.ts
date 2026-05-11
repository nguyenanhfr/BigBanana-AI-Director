import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('Xima Doubao Seedance 2.0 official-role models support first and last frames', () => {
  const source = read('components/StageDirector/utils.ts');

  assert.match(source, /normalized\.startsWith\('apiflow\/doubao-seedance'\)/);
  assert.match(source, /id\.startsWith\('doubao-seedance-2-0'\)/);
  assert.match(source, /const supportsSeedanceOfficialEndFrame = id\.startsWith\('doubao-seedance-2-0'\)/);
  assert.match(source, /supportsEndFrame: supportsSeedanceOfficialEndFrame/);
});

test('formal Xima Veo ids route through the Veo async family', () => {
  const source = read('components/StageDirector/utils.ts');
  const videoServiceSource = read('services/ai/videoService.ts');

  assert.match(source, /normalized\.startsWith\('veo-3\.'\)/);
  assert.match(source, /id\.startsWith\('veo-3\.'\)/);
  assert.match(videoServiceSource, /isXimaVeoVideoModel/);
  assert.match(videoServiceSource, /isXimaVeoVideoModel\(resolvedModelName\)/);
});

test('Seedance 2.0 keyframe routing preserves end frame but storyboard mode ignores it', () => {
  const source = read('components/StageDirector/utils.ts');

  assert.match(
    source,
    /const shouldIgnoreEndFrame =\s*!!endImage && \(!routing\.supportsEndFrame \|\| videoInputMode === 'storyboard-grid'\);/
  );
});

test('quality assessment treats Doubao Seedance 2.0 as an end-frame capable model', () => {
  const source = read('services/qualityAssessmentService.ts');

  assert.match(source, /id\.startsWith\('doubao-seedance-2-0'\)/);
  assert.match(source, /return id\.startsWith\('doubao-seedance-2-0'\);/);
});
