import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  assessCharacterCastingUploadMetadata,
  getCharacterCanonicalImage,
  isCharacterCastingLocked,
} from '../services/characterCastingService.ts';
import {
  getCharacterReadinessLevel,
  getShotCharacterIdentityBriefs,
  selectShotReferenceImages,
} from '../services/characterConsistencyService.ts';

const projectJsonPath =
  process.env.CHARACTER_CASTING_ACCEPTANCE_JSON ||
  '/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json';
const characterImagePath =
  process.env.CHARACTER_CASTING_ACCEPTANCE_IMAGE ||
  '/Users/zzh/Desktop/xiaoshou.png';

const readPngDimensions = (buffer: Buffer): { width: number; height: number } => {
  assert.equal(buffer.toString('ascii', 1, 4), 'PNG');
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
};

const stripShotProgress = (shot: any) => {
  const {
    keyframes,
    nineGrid,
    videoUrl,
    videoStatus,
    videoTaskId,
    qualityAssessment,
    ...cleanShot
  } = shot;
  return {
    ...cleanShot,
    keyframes: [],
  };
};

test('acceptance fixture rebuilds clean project without approving source-only pack', () => {
  const exportData = JSON.parse(fs.readFileSync(projectJsonPath, 'utf8'));
  const episode = exportData.stores.episodes[0];
  const imageBuffer = fs.readFileSync(characterImagePath);
  const imageDimensions = readPngDimensions(imageBuffer);
  const imageDataUrl = `data:image/png;base64,${imageBuffer.toString('base64')}`;

  const cleanScriptData = structuredClone(episode.scriptData);
  cleanScriptData.scenes = cleanScriptData.scenes.map((scene: any) => ({
    ...scene,
    referenceImage: undefined,
    shapeReferenceImage: undefined,
  }));
  cleanScriptData.props = cleanScriptData.props.map((prop: any) => ({
    ...prop,
    referenceImage: undefined,
    shapeReferenceImage: undefined,
  }));
  const cleanShots = episode.shots.map(stripShotProgress);
  const targetCharacter = cleanScriptData.characters.find((item: any) => item.name === '小兽');
  assert.ok(targetCharacter);
  targetCharacter.referenceImage = undefined;
  targetCharacter.shapeReferenceImage = undefined;
  targetCharacter.turnaround = undefined;
  targetCharacter.variations = [];

  const assessment = assessCharacterCastingUploadMetadata({
    name: 'xiaoshou.png',
    size: imageBuffer.length,
    width: imageDimensions.width,
    height: imageDimensions.height,
  });

  assert.equal(assessment.assessment, 'direct-lock');

  targetCharacter.casting = {
    sourceImage: imageDataUrl,
    sourceType: 'official-upload',
    assessment: 'direct-lock',
    status: 'pack-review',
    officialPack: {
      id: 'pack-xiaoshou',
      status: 'review',
      sourceImage: imageDataUrl,
      fidelityChecklist: [],
      version: 1,
    },
    version: 1,
  };

  const firstShot = cleanShots[0];
  const selection = selectShotReferenceImages(firstShot, cleanScriptData, 1);
  const briefs = getShotCharacterIdentityBriefs(firstShot, cleanScriptData);

  assert.equal(episode.stage, 'director');
  assert.equal(cleanShots.length, 5);
  assert.equal(cleanShots.every((shot: any) => shot.keyframes.length === 0), true);
  assert.equal(isCharacterCastingLocked(targetCharacter), false);
  assert.equal(getCharacterCanonicalImage(targetCharacter), undefined);
  assert.equal(getCharacterReadinessLevel(targetCharacter), 'missing_reference');
  assert.equal(briefs[0].hasOfficialCasting, false);
  assert.equal(selection.hasOfficialCharacterLock, false);
  assert.deepEqual(selection.images, []);
});

test('acceptance runner requires env-backed generated pack before storyboard', () => {
  const source = fs.readFileSync('scripts/accept-character-casting-storyboard.mjs', 'utf8');

  assert.match(source, /loadDotEnv/);
  assert.match(source, /Project root [.]env is required for final real acceptance/);
  assert.match(source, /envBackedRealRun/);
  assert.match(source, /officialPack/);
  assert.match(source, /hasOfficialPack/);
  assert.match(source, /officialPackStatus/);
  assert.match(source, /character-pack-lock/);
  assert.match(source, /pack_pending_human_review/);
  assert.match(source, /generateCharacterOfficialPack/);
  assert.match(source, /shouldUseSourceDerivedOfficialPack/);
  assert.match(source, /source-derived-fallback/);
  assert.match(source, /buildXiaoshouSourceDerivedCastingConfig/);
  assert.match(source, /mint-green fluffy Xiaoshou/);
  assert.match(source, /front silhouette is wider than tall/);
  assert.match(source, /never verticalize the spherical body/);
  assert.match(source, /turnaroundSheetImage/);
  assert.doesNotMatch(source, /buildOfficialPackPrompt/);
  assert.doesNotMatch(source, /const slots = \[/);
  assert.doesNotMatch(source, /character\.negativePrompt \|\| ''/);
  assert.doesNotMatch(source, /acceptance-harness/);
  assert.doesNotMatch(source, /heroImage:\s*characterDataUrl/);
  assert.doesNotMatch(source, /turnaroundImage:\s*characterDataUrl/);
  assert.doesNotMatch(source, /faceCloseupImage:\s*characterDataUrl/);
  assert.doesNotMatch(source, /silhouetteImage:\s*characterDataUrl/);
  assert.doesNotMatch(source, /referencePackType: referenceSelection\.hasOfficialCharacterLock \? 'character-lock'/);
});

test('acceptance runner uses model-rendered storyboard path for formal acceptance', () => {
  const source = fs.readFileSync('scripts/accept-character-casting-storyboard.mjs', 'utf8');

  assert.match(source, /storyboardCharacterMode: 'redraw'/);
  assert.match(source, /scenePropAcceptance: true/);
  assert.match(source, /--no-scene-prop-acceptance/);
  assert.match(source, /--mood-prompt/);
  assert.match(source, /nodeAssetLockedStoryboardService/);
  assert.match(source, /selectStoryboardReferenceImages/);
  assert.match(source, /getStoryboardIdentityShapeGuardsForShot/);
  assert.match(source, /formatIdentityShapeGuardsForPrompt/);
  assert.match(source, /prepareStoryboardImageGenerationRequest/);
  assert.match(source, /const preparedStoryboardImageRequest = prepareStoryboardImageGenerationRequest/);
  assert.match(source, /identityShapeGuards,/);
  assert.match(source, /\.\.\.\(options\.keyframeAcceptance/);
  assert.match(source, /buildGenerationAuditSummary/);
  assert.match(source, /storyboardImageRequest:/);
  assert.match(source, /buildStageProviderRequestFromImageAudit/);
  assert.match(source, /providerRequest:/);
  assert.match(source, /storyboardMoodPrompt/);
  assert.match(source, /sceneInfoForPanels/);
  assert.match(source, /generationAuditSummary:/);
  assert.match(source, /generationAuditSummaries:/);
  assert.match(source, /Some reference images could not be attached/);
  assert.match(source, /imageGenerationMode: 'model-redraw'/);
  assert.match(source, /The image model redraws the storyboard from official identity references/);
  assert.doesNotMatch(source, /storyboardCharacterMode === 'asset-lock'/);
  assert.doesNotMatch(source, /generateAssetLockedStoryboardDataUrl/);
  assert.doesNotMatch(source, /useAssetLockedCharacter/);
  assert.doesNotMatch(source, /asset-locked-composite/);
});

test('acceptance runner classifies asset-locked keyframe compositing as fallback evidence', () => {
  const source = fs.readFileSync('scripts/accept-character-casting-storyboard.mjs', 'utf8');

  assert.match(source, /nodeAssetLockedStoryboardService/);
  assert.match(source, /for \(const frameType of \['start', 'end'\]\)/);
  assert.match(source, /\$\{shotLabel\}-\$\{frameType\}-keyframe\.png/);
  assert.match(source, /frames: keyframeFrames/);
  assert.match(source, /const keyframeImageGenerationMode = useAssetLockedKeyframe \? 'asset-locked-fallback' : 'model-redraw'/);
  assert.match(source, /keyframeImageGenerationMode,/);
  assert.match(source, /fallback\/debug evidence, not official keyframe acceptance/);
  assert.doesNotMatch(source, /const generateAssetLockedKeyframeDataUrl/);
  assert.doesNotMatch(source, /The keyframe is model-generated from the approved official pack references/);
});

test('deprecated storyboard compositing service is not wired into acceptance runner', () => {
  const runnerSource = fs.readFileSync('scripts/accept-character-casting-storyboard.mjs', 'utf8');
  const browserSource = fs.readFileSync('services/browserAssetLockedStoryboardService.ts', 'utf8');
  const nodeSource = fs.readFileSync('services/nodeAssetLockedStoryboardService.ts', 'utf8');
  const sharedSource = fs.readFileSync('services/assetLockedStoryboardCompositionService.ts', 'utf8');

  assert.match(runnerSource, /nodeAssetLockedStoryboardService/);
  assert.doesNotMatch(runnerSource, /generateAssetLockedStoryboardDataUrl/);
  assert.doesNotMatch(runnerSource, /const compositeImage/);
  assert.doesNotMatch(runnerSource, /const extractFrontCharacterAssetFromPack/);
  assert.doesNotMatch(browserSource, /generateAssetLockedStoryboardImage/);
  assert.doesNotMatch(browserSource, /buildAssetLockedStoryboardPanelPlacements/);
  assert.doesNotMatch(nodeSource, /generateAssetLockedStoryboardDataUrl/);
  assert.doesNotMatch(nodeSource, /buildAssetLockedStoryboardPanelPlacements/);
  assert.match(sharedSource, /const maxDrawWidth = panelWidth \* 0\.42/);
  assert.match(sharedSource, /const maxDrawHeight = panelHeight \* placement\.scale/);
  assert.match(sharedSource, /panelY \+ panelHeight - drawHeight - 12/);
});
