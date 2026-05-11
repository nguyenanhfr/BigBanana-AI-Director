import test from 'node:test';
import assert from 'node:assert/strict';

import { runVideoPreflight } from '../services/promptLintService.ts';

const baseVideoPreflightInput = {
  prompt: 'A cinematic shot with stable character motion and clear scene continuity.',
  hasEndFrame: false,
  modelId: 'test-video-model',
  supportsEndFrame: false,
  aspectRatio: '16:9' as const,
  duration: 8 as const,
};

test('keyframe video preflight still requires a start frame', () => {
  const result = runVideoPreflight({
    ...baseVideoPreflightInput,
    inputMode: 'keyframes',
    hasStartFrame: false,
  });

  assert.equal(result.canProceed, false);
  assert.ok(result.issues.some((issue) => issue.code === 'missing-start-frame'));
});

test('storyboard-grid video preflight uses grid references instead of requiring a start frame', () => {
  const result = runVideoPreflight({
    ...baseVideoPreflightInput,
    inputMode: 'storyboard-grid',
    hasStartFrame: false,
    referenceImageCount: 9,
  });

  assert.equal(result.canProceed, true);
  assert.ok(!result.issues.some((issue) => issue.code === 'missing-start-frame'));
});

test('storyboard-grid video preflight requires storyboard references', () => {
  const result = runVideoPreflight({
    ...baseVideoPreflightInput,
    inputMode: 'storyboard-grid',
    hasStartFrame: false,
    referenceImageCount: 0,
  });

  assert.equal(result.canProceed, false);
  assert.ok(result.issues.some((issue) => issue.code === 'missing-storyboard-grid-references'));
});
