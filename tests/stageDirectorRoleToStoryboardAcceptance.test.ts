import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const loadCharacterConsistencyService = async () =>
  await import('../services/characterConsistencyService.ts') as any;

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

const xiaoshouOfficialFacts = {
  characterName: '小兽',
  immutableFacts: [
    'round mint-green plush ball silhouette',
    'no independent torso',
    'no long arms',
    'no long legs',
    'large green eyes',
    'pink inner ears',
    'white flower decoration',
    'gold horn accessory',
  ],
};

test('script appearance guard rewrites anatomy-implying actions for ball-like official roles', async () => {
  const service = await loadCharacterConsistencyService();
  assert.equal(typeof service.rewriteRoleUnsafeStoryboardText, 'function');

  const result = service.rewriteRoleUnsafeStoryboardText(
    'The mint-green plush creature tiptoes toward the bridge, body subtly leaning forward, then reaches with one arm.',
    xiaoshouOfficialFacts
  );

  assert.equal(result.changed, true);
  assert.match(result.text, /edges toward the bridge|round plush silhouette|spherical plush form/i);
  assert.doesNotMatch(result.text, /tiptoes|body subtly|reaches with one arm|torso|long legs/i);
  assert.ok(result.warnings.some((warning: string) => /tiptoes|body subtly|arm/i.test(warning)));
});

test('role-to-storyboard acceptance rejects panels that add a body to ball-like official roles', async () => {
  const service = await loadCharacterConsistencyService();
  assert.equal(typeof service.evaluateRoleToStoryboardAcceptance, 'function');

  const result = service.evaluateRoleToStoryboardAcceptance({
    roleFacts: xiaoshouOfficialFacts,
    panels: [
      { index: 1, description: 'The same round mint-green plush ball peeks from behind a rock.' },
      { index: 2, description: 'The creature stands upright with a small torso and long legs on the bridge.' },
      { index: 3, description: 'Close view preserves large green eyes, flower decoration, and round fuzzy silhouette.' },
    ],
  });

  assert.equal(result.status, 'rejected');
  assert.equal(result.strictness, 'high');
  assert.deepEqual(result.panelFindings[1].reasons, ['added-body', 'long-limbs', 'humanoid-stance']);
});

test('role-to-storyboard acceptance marks weak role visibility as needs-review', async () => {
  const service = await loadCharacterConsistencyService();
  assert.equal(typeof service.evaluateRoleToStoryboardAcceptance, 'function');

  const result = service.evaluateRoleToStoryboardAcceptance({
    roleFacts: xiaoshouOfficialFacts,
    panels: [
      { index: 1, description: 'Extreme wide shot, the character is tiny and barely visible in fog.' },
      { index: 2, description: 'The same round mint-green plush ball rests near the bridge.' },
    ],
  });

  assert.equal(result.status, 'needs-review');
  assert.deepEqual(result.panelFindings[0].reasons, ['weak-role-visibility']);
});

test('formal storyboard generation only hard-blocks rejected role acceptance', () => {
  const source = read('components/StageDirector/index.tsx');

  assert.match(source, /guardedStoryboard\.acceptance\.status === 'rejected'/);
  assert.doesNotMatch(source, /guardedStoryboard\.acceptance\.status !== 'approved'/);
  assert.match(source, /角色可见性待复核/);
});

test('manual storyboard anchor approval warns instead of hard-blocking role acceptance risk', () => {
  const source = read('components/StageDirector/index.tsx');

  assert.match(source, /formatRoleToStoryboardRiskWarning/);
  assert.match(source, /gate\.warning/);
  assert.match(source, /Manual video identity anchor approval accepted role-to-storyboard risk/);
  assert.doesNotMatch(source, /当前九宫角色一致性未通过，不能作为视频身份锚点/);
  assert.doesNotMatch(source, /roleToStoryboardAcceptance\?\.status === 'rejected'\) \{\s*return \{\s*ok: false/s);
  assert.doesNotMatch(source, /roleToStoryboardAcceptance\?\.status !== 'approved'/);
  assert.doesNotMatch(source, /roleAcceptanceStatus && roleAcceptanceStatus !== 'approved'/);
});

test('approved storyboard grid video mode trusts manual identity-anchor review', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');

  assert.doesNotMatch(stageDirectorSource, /hasApprovedRoleToStoryboardAcceptance/);
  assert.doesNotMatch(videoGeneratorSource, /roleToStoryboardAcceptanceStatus !== 'rejected'/);
  assert.doesNotMatch(shotWorkbenchSource, /roleToStoryboardAcceptance\?\.status !== 'rejected'/);
  assert.match(stageDirectorSource, /shot\.nineGrid\.contractPolicy\?\.reviewStatus === 'approved'/);
});

test('nine-grid preview presents one review state and keeps repair as a secondary choice', () => {
  const source = read('components/StageDirector/NineGridPreview.tsx');

  assert.match(source, /reviewStatusLabel/);
  assert.match(source, /待人工确认/);
  assert.match(source, /自动检测只作为风险提示/);
  assert.match(source, /按定妆重修图片/);
  assert.doesNotMatch(source, /角色一致性待复核/);
  assert.doesNotMatch(source, /角色一致性未通过/);
  assert.doesNotMatch(source, /定妆重修（需人工复核）/);
});
