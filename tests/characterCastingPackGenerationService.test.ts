import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  buildCharacterOfficialPackPrompt,
  generateCharacterOfficialPack,
  shouldUseSourceDerivedOfficialPack,
} from '../services/characterCastingPackGenerationService.ts';
import {
  deriveSourceTurnaroundSheetDataUrlFromPngBuffer,
} from '../services/sourceDerivedOfficialPackService.ts';

const baseCharacter = {
  id: 'char-1',
  name: '小兽',
  gender: '未说明',
  age: '幼年',
  personality: '倔强',
  variations: [],
} as any;

test('official pack prompt forbids redesign and upright cat reinterpretation', () => {
  const prompt = buildCharacterOfficialPackPrompt({
    character: baseCharacter,
    visualStyle: '梦幻奇幻萌系插画',
  });

  assert.match(prompt, /Do not redesign/);
  assert.match(prompt, /Do not convert it into an upright cat mascot/);
  assert.match(prompt, /Preserve the nonstandard squat plush blob body/);
  assert.doesNotMatch(prompt, /cinematic still/i);
});

test('wide multi-view source image uses source-derived pack without model redraw', async () => {
  let modelCalls = 0;
  const pack = await generateCharacterOfficialPack({
    character: baseCharacter,
    sourceImage: 'data:image/png;base64,source',
    sourceImageDimensions: { width: 6431, height: 1180 },
    deriveSourcePackImage: async () => 'data:image/png;base64,derived-sheet',
    generateImage: async () => {
      modelCalls += 1;
      return 'data:image/png;base64,model-output';
    },
  });

  assert.equal(modelCalls, 0);
  assert.equal(pack.generationMode, 'source-derived');
  assert.equal(pack.turnaroundSheetImage, 'data:image/png;base64,derived-sheet');
});

test('single-view source image uses dedicated pack generation reference route', async () => {
  let referencePackType = '';
  const pack = await generateCharacterOfficialPack({
    character: baseCharacter,
    sourceImage: 'data:image/png;base64,source',
    sourceImageDimensions: { width: 1024, height: 1024 },
    deriveSourcePackImage: async () => 'data:image/png;base64,derived-sheet',
    generateImage: async (_prompt, referenceImages, _aspectRatio, _isVariation, _hasTurnaround, _negativePrompt, options) => {
      assert.deepEqual(referenceImages, ['data:image/png;base64,source']);
      referencePackType = options?.referencePackType || '';
      return 'data:image/png;base64,model-output';
    },
  });

  assert.equal(referencePackType, 'character-pack-generation');
  assert.equal(pack.generationMode, 'ai-generated');
  assert.equal(pack.turnaroundSheetImage, 'data:image/png;base64,model-output');
});

test('source-derived pack detection is limited to wide multi-view images', () => {
  assert.equal(shouldUseSourceDerivedOfficialPack({ width: 6431, height: 1180 }), true);
  assert.equal(shouldUseSourceDerivedOfficialPack({ width: 1600, height: 1600 }), false);
});

test('source-derived pack adapter is shared by acceptance runner instead of duplicated inline', () => {
  const runnerSource = fs.readFileSync('scripts/accept-character-casting-storyboard.mjs', 'utf8');
  const serviceSource = fs.readFileSync('services/sourceDerivedOfficialPackService.ts', 'utf8');

  assert.equal(typeof deriveSourceTurnaroundSheetDataUrlFromPngBuffer, 'function');
  assert.match(serviceSource, /deriveSourceTurnaroundSheetDataUrlFromPngBuffer/);
  assert.match(runnerSource, /sourceDerivedOfficialPackService/);
  assert.doesNotMatch(runnerSource, /const deriveSourceTurnaroundSheetDataUrl =/);
  assert.doesNotMatch(runnerSource, /const resolveSourcePanelCount =/);
});

test('visual service has a dedicated pack generation route without shot wrapper language', () => {
  const source = fs.readFileSync('services/ai/visualService.ts', 'utf8');
  const routeStart = source.indexOf("if (referencePackType === 'character-pack-generation')");
  const routeEnd = source.indexOf('          if (', routeStart + 1);
  const routeBody = source.slice(routeStart, routeEnd);
  const outputRuleStart = source.indexOf("referencePackType === 'character-pack-generation'\n            ? '- Output one clean");
  const outputRuleBody = source.slice(outputRuleStart, outputRuleStart + 180);

  assert.match(source, /character-pack-generation/);
  assert.match(source, /official character pack generation/);
  assert.doesNotMatch(routeBody, /cinematic still/i);
  assert.match(outputRuleBody, /Output one clean square 3x3 official character turnaround sheet/);
});

test('turnaround image generation reuses official pack generation constraints', () => {
  const source = fs.readFileSync('services/ai/visualService.ts', 'utf8');
  const functionStart = source.indexOf('export const generateCharacterTurnaroundImage');
  const functionBody = source.slice(functionStart, functionStart + 3200);

  assert.match(functionBody, /referencePackType:\s*'character-pack-generation'/);
  assert.match(functionBody, /CHARACTER_OFFICIAL_PACK_NEGATIVE_PROMPT/);
  assert.match(functionBody, /single source of truth/i);
  assert.match(functionBody, /Do not redesign/i);
});
