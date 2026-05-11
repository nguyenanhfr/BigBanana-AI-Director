import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createServer, type ViteDevServer } from 'vite';

import {
  evaluateRoleToStoryboardAcceptance,
  rewriteRoleUnsafeStoryboardText,
} from '../services/characterConsistencyService.ts';
import {
  prepareVideoGenerationRequest,
} from '../services/generationAuditService.ts';

const projectExportPath =
  process.env.XIAOSHOU_PROJECT_EXPORT_JSON ||
  '/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json';

const storyboardPanelsPath = path.join(
  process.cwd(),
  'docs/plans/character-casting-offset-acceptance/artifacts-official-pack-env/01-shot-1-panels.json'
);

const xiaoshouOfficialFacts = {
  characterName: '小兽',
  immutableFacts: [
    'round mint-green plush ball silhouette',
    'no independent torso',
    'no long arms',
    'no long legs',
    'no visible tail',
    'only tiny paw nubs may peek from the fur',
    'large green eyes',
    'pink inner ears',
    'white flower decoration',
    'gold ring accessory',
  ],
};

const readProjectExport = () => JSON.parse(fs.readFileSync(projectExportPath, 'utf8'));

let viteServer: ViteDevServer | undefined;
let stageDirectorUtilsModule: any;
let videoServiceModule: any;

const loadStageDirectorUtils = async () => {
  if (!viteServer) {
    viteServer = await createServer({
      appType: 'custom',
      logLevel: 'error',
      server: { middlewareMode: true },
    });
  }
  if (!stageDirectorUtilsModule) {
    stageDirectorUtilsModule = await viteServer.ssrLoadModule('/components/StageDirector/utils.ts');
  }
  return stageDirectorUtilsModule;
};

const loadVideoService = async () => {
  if (!viteServer) {
    viteServer = await createServer({
      appType: 'custom',
      logLevel: 'error',
      server: { middlewareMode: true },
    });
  }
  if (!videoServiceModule) {
    videoServiceModule = await viteServer.ssrLoadModule('/services/ai/videoService.ts');
  }
  return videoServiceModule;
};

test.after(async () => {
  await viteServer?.close();
});

test('xiaoshou export fixture uses nested episode shots for acceptance checks', () => {
  const exportData = readProjectExport();
  const episode = exportData.stores?.episodes?.[0];

  assert.equal(Array.isArray(exportData.shots), false);
  assert.ok(episode);
  assert.equal(Array.isArray(episode.shots), true);
  assert.equal(episode.shots.length, 5);
  assert.equal(episode.shots[0].id, 'shot-1');
  assert.equal(episode.scriptData.characters[0].name, '小兽');
});

test('xiaoshou script appearance guard rewrites anatomy-changing export wording', () => {
  const exportData = readProjectExport();
  const episode = exportData.stores.episodes[0];
  const exportStoryboardText = [
    episode.rawScript,
    ...episode.shots.map((shot: any) => shot.actionSummary),
  ].join('\n');

  const result = rewriteRoleUnsafeStoryboardText(exportStoryboardText, xiaoshouOfficialFacts);

  assert.equal(result.changed, true);
  assert.doesNotMatch(result.text, /尾巴|身体重心|胸脯|脚尖悬着|抬脚/);
  assert.ok(result.warnings.some((warning) => /tail|body|chest|foot|尾巴|身体|胸脯|脚/.test(warning)));
});

test('xiaoshou storyboard panel guard rejects and rewrites limb-implying panel descriptions', () => {
  const panels = JSON.parse(fs.readFileSync(storyboardPanelsPath, 'utf8'));
  const rawAcceptance = evaluateRoleToStoryboardAcceptance({
    roleFacts: xiaoshouOfficialFacts,
    panels,
  });

  assert.equal(rawAcceptance.status, 'rejected');
  assert.ok(rawAcceptance.panelFindings.some((finding) => finding.reasons.includes('unsupported-hands')));
  assert.ok(rawAcceptance.panelFindings.some((finding) => finding.reasons.includes('leg-like-limbs')));

  const guardedPanels = panels.map((panel: any) => ({
    ...panel,
    description: rewriteRoleUnsafeStoryboardText(panel.description, xiaoshouOfficialFacts).text,
  }));
  const guardedText = guardedPanels.map((panel: any) => panel.description).join('\n');
  const guardedAcceptance = evaluateRoleToStoryboardAcceptance({
    roleFacts: xiaoshouOfficialFacts,
    panels: guardedPanels,
  });

  assert.doesNotMatch(guardedText, /both hands|hands on|one foot|walk toward/i);
  assert.equal(guardedAcceptance.status, 'approved');
});

test('storyboard-grid video audit sends nine reference_image inputs without start-frame copy', async () => {
  const {
    resolveStoryboardGridVideoReferences,
  } = await loadStageDirectorUtils() as any;
  const {
    buildSeedanceOfficialVideoPayload,
  } = await loadVideoService() as any;
  assert.equal(typeof resolveStoryboardGridVideoReferences, 'function');

  const nineGrid = {
    id: 'ng-shot-1',
    status: 'completed',
    imageUrl: 'data:image/png;base64,storyboard-grid',
    layout: { panelCount: 9 },
    panels: Array.from({ length: 9 }, (_, index) => ({
      index,
      shotSize: '中景',
      cameraAngle: '平视',
      description: `panel ${index + 1}`,
    })),
    contractPolicy: { reviewStatus: 'approved' },
    roleToStoryboardAcceptance: {
      status: 'approved',
      strictness: 'high',
      checkedAgainst: 'official-role-pack',
      panelFindings: [],
      scriptRewriteWarnings: [],
    },
  };

  const references = await resolveStoryboardGridVideoReferences(
    nineGrid,
    (_image: string, panelIndex: number) => `data:image/png;base64,panel-${panelIndex + 1}`
  );
  const prepared = prepareVideoGenerationRequest({
    payload: {
      prompt: 'Use nine storyboard references in order.',
      references,
      modelId: 'xima-doubao-seedance-2-0-260128',
      aspectRatio: '16:9',
      duration: 15,
    },
    audit: {
      shotId: 'shot-1',
      modelRouting: {
        family: 'doubao-task',
        normalizedModelId: 'doubao-seedance-2-0-260128',
        supportsStartFrame: true,
        supportsEndFrame: true,
        prefersNineGridStoryboard: true,
      },
      routedFrames: {
        startImage: undefined,
        endImage: undefined,
        ignoredEndFrame: true,
      },
      officialPackConstraintInPrompt: true,
      preflightIssues: [],
    },
  });
  const payload = buildSeedanceOfficialVideoPayload({
    model: prepared.payload.modelId,
    prompt: prepared.payload.prompt,
    aspectRatio: prepared.payload.aspectRatio,
    duration: prepared.payload.duration,
    references: prepared.payload.references,
  });

  assert.equal(references.length, 9);
  assert.deepEqual(references.map((reference) => reference.role), Array.from({ length: 9 }, () => 'reference_image'));
  assert.deepEqual(references.map((reference) => reference.sourceAssetId), Array.from({ length: 9 }, (_, index) => `ng-shot-1:panel-${index + 1}`));
  assert.equal(prepared.payload.startImage, undefined);
  assert.equal(prepared.payload.endImage, undefined);
  assert.equal(prepared.audit.summary.frameRoute, 'storyboard nine references');
  assert.equal(prepared.audit.summary.identityReference, 'sent');
  assert.deepEqual(
    prepared.audit.providerPayloadSummary.imageFields.map((field) => field.field),
    Array.from({ length: 9 }, (_, index) => `content[${index + 1}].role:reference_image`)
  );
  assert.deepEqual(
    payload.content.map((item: any) => item.role).filter(Boolean),
    Array.from({ length: 9 }, () => 'reference_image')
  );
  assert.equal((payload as any).first_frame, undefined);
  assert.equal((payload as any).last_frame, undefined);
});
