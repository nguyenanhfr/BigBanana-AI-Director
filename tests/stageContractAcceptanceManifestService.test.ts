import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  assertStageContractAcceptanceManifest,
  buildStageContractAcceptanceManifest,
  collectProjectGenerationAuditSummaries,
  renderStageContractAcceptanceReport,
  summarizeStageContractAcceptanceManifest,
} from '../services/stageContractAcceptanceManifestService.ts';
import { getStageContractAcceptanceFixtureEvidence } from '../services/stageContractAcceptanceFixtureService.ts';

const baseInput = {
  runId: 'run-1',
  phase: 'C',
  fixtureId: 'missing-action-asset',
  provider: 'antsk',
  model: 'gemini-3-pro-image-preview',
  inputProjectHash: 'hash-project',
  productPathEvidence: [
    'services/stageContractService.ts',
    'services/characterConsistencyService.ts',
  ],
};

test('accepts blocked, generated pending review, failed, and test-only manifest statuses', () => {
  for (const manualVerdict of ['blocked', 'pending-review', 'fail', 'test-only'] as const) {
    const manifest = buildStageContractAcceptanceManifest({
      ...baseInput,
      manualVerdict,
      blockedReason: manualVerdict === 'blocked' ? 'provider unavailable' : undefined,
      sourceAssetIds: ['pending-review', 'fail'].includes(manualVerdict)
        ? [{ id: 'char-1', role: 'character', reviewStatus: 'approved' }]
        : undefined,
    });
    assert.equal(manifest.manualVerdict, manualVerdict);
    assert.doesNotThrow(() => assertStageContractAcceptanceManifest(manifest));
  }
});

test('rejects pass verdicts without real product evidence and real artifacts', () => {
  assert.throws(() => buildStageContractAcceptanceManifest({
    ...baseInput,
    manualVerdict: 'pass',
    productPathEvidence: [],
  }), /productPathEvidence/);

  assert.throws(() => buildStageContractAcceptanceManifest({
    ...baseInput,
    manualVerdict: 'pass',
    sourceAssetIds: [{ id: 'char-1', role: 'character', reviewStatus: 'approved' }],
    artifacts: [],
  }), /artifact/);

  assert.throws(() => buildStageContractAcceptanceManifest({
    ...baseInput,
    manualVerdict: 'pending-review',
    artifacts: [{ path: '.codex-tmp/run/output.png', sha256: 'hash', mediaType: 'image/png' }],
  }), /sourceAssetIds/);
});

test('mock provider runs are test-only and cannot be product acceptance pass', () => {
  assert.throws(() => buildStageContractAcceptanceManifest({
    ...baseInput,
    provider: 'mock',
    manualVerdict: 'pass',
    sourceAssetIds: [{ id: 'char-1', role: 'character', reviewStatus: 'approved' }],
    artifacts: [{ path: '.codex-tmp/run/output.png', sha256: 'hash', mediaType: 'image/png' }],
  }), /mock.*test-only/);

  const manifest = buildStageContractAcceptanceManifest({
    ...baseInput,
    provider: 'mock',
    manualVerdict: 'test-only',
  });
  assert.equal(manifest.manualVerdict, 'test-only');
});

test('rejects embedded data URL artifacts in manifests', () => {
  assert.throws(() => buildStageContractAcceptanceManifest({
    ...baseInput,
    manualVerdict: 'pending-review',
    sourceAssetIds: [{ id: 'char-1', role: 'character', reviewStatus: 'approved' }],
    artifacts: [{ path: 'data:image/png;base64,abc', mediaType: 'image/png' }],
  }), /base64|data URL/);
});

test('summary omits secrets and large payloads', () => {
  const manifest = buildStageContractAcceptanceManifest({
    ...baseInput,
    manualVerdict: 'pending-review',
    artifacts: [{ path: '.codex-tmp/run/output.png', sha256: 'hash', mediaType: 'image/png', bytes: 42 }],
    sourceAssetIds: [{ id: 'char-1', role: 'character', reviewStatus: 'approved' }],
    shotAssetBundleSummary: [
      {
        shotId: 'shot-1',
        selectedReferences: [
          {
            role: 'character',
            sourceAssetId: 'char-1:officialPack:pack-1:0',
            sourceAssetVersion: 1,
            authority: 'approved-official-pack',
            selected: true,
          },
        ],
        droppedReferences: [
          {
            role: 'prop',
            sourceAssetId: 'prop-1',
            authority: 'prop-reference',
            selected: false,
            dropReason: 'reference-budget-exceeded',
          },
        ],
        panelAssetMappings: [
          {
            panelIndex: 0,
            sourceAssetIds: ['char-1:officialPack:pack-1:0'],
            fallbackReasons: [],
          },
        ],
      },
    ],
    nextAction: 'manual review',
    providerRequest: {
      endpoint: 'https://rebuild.xima.ai/v1/videos',
      body: {
        model: 'xima/doubao-seedance-2-0-260128',
        content: [
          { type: 'text', text: 'prompt' },
          {
            type: 'image_url',
            role: 'first_frame',
            image_url: { url: 'data:image/png;base64,start-frame' },
          },
          {
            type: 'image_url',
            role: 'last_frame',
            image_url: { url: 'https://signed.example/frame.png?X-Amz-Signature=secret-token' },
          },
        ],
        apiKey: 'sk-secret-value',
      },
      inputImageDigests: [
        { field: 'content[1].role:first_frame', sourceAssetId: 'shot-1:start', digest: 'digest:start' },
      ],
      outputHash: 'sha256-output',
    },
    generationAuditSummaries: [
      {
        auditSnapshotId: 'audit-video-shot-1',
        requestFingerprint: 'audit-video-shot-1',
        target: 'video',
        status: 'warning',
        modelId: 'sora-2',
        identityReference: 'prompt-only',
        frameRoute: 'start only',
        renderer: 'model',
        promptLength: 128,
        referenceSourceAssetIds: ['char-1:officialPack:pack-1:0'],
        droppedReferenceSourceAssetIds: [],
        riskNotes: ['official pack prompt-only'],
      },
    ],
  });

  const summary = summarizeStageContractAcceptanceManifest(manifest);
  assert.match(summary, /manualVerdict: pending-review/);
  assert.match(summary, /inputProjectHash: hash-project/);
  assert.match(summary, /shotAssetBundleSummary: 1/);
  assert.match(summary, /generationAuditSummaries: 1/);
  assert.equal(manifest.shotAssetBundleSummary?.[0]?.selectedReferences[0]?.sourceAssetId, 'char-1:officialPack:pack-1:0');
  assert.equal(manifest.generationAuditSummaries?.[0]?.identityReference, 'prompt-only');
  assert.equal(manifest.shotAssetBundleSummary?.[0]?.droppedReferences[0]?.dropReason, 'reference-budget-exceeded');
  assert.equal(manifest.providerRequest?.body?.model, 'xima/doubao-seedance-2-0-260128');
  assert.match(JSON.stringify(manifest.providerRequest), /content\[1\]\.role:first_frame|first_frame/);
  assert.match(summary, /productPathEvidence: 2/);
  assert.match(summary, /artifacts: 1/);
  assert.match(summary, /providerRequest: recorded/);
  assert.doesNotMatch(summary, /base64/);
  assert.doesNotMatch(JSON.stringify(manifest.providerRequest), /data:image|X-Amz-Signature|secret-token|sk-secret-value|apiKey/);
  assert.doesNotMatch(JSON.stringify(manifest.generationAuditSummaries), /data:image/);
  assert.doesNotMatch(summary, /sk-/);
});

test('collects project generation audit summaries and records missing coverage', () => {
  const baseSummary = (target: string) => ({
    auditSnapshotId: `audit-${target}`,
    requestFingerprint: `audit-${target}`,
    target,
    status: 'ready',
    modelId: 'model-1',
    identityReference: 'sent',
    frameRoute: 'none',
    renderer: 'model',
    promptLength: 12,
    referenceSourceAssetIds: [],
    droppedReferenceSourceAssetIds: [],
    riskNotes: [],
  });
  const project = {
    scriptData: {
      title: 'T',
      genre: 'G',
      logline: 'L',
      characters: [{ id: 'char-1', generationAudit: baseSummary('asset-image'), variations: [] }],
      scenes: [{ id: 'scene-1' }],
      props: [{ id: 'prop-1', generationAudit: baseSummary('asset-image') }],
      storyParagraphs: [],
      generationMeta: {
        pipelineAuditSummaries: [
          { id: 'pipeline-structure-1', stage: 'structure', modelId: 'model-1', inputDigest: 'digest', createdAt: 1 },
        ],
        lightweightPromptRecords: [
          { id: 'lightweight-rewrite-1', operation: 'script-rewrite', modelId: 'model-1', resultLength: 42, createdAt: 2 },
        ],
      },
    },
    shots: [
      {
        id: 'shot-1',
        keyframes: [
          { type: 'start', contractPolicy: { generationAudit: baseSummary('keyframe') } },
        ],
        nineGrid: { contractPolicy: { generationAudit: baseSummary('storyboard-image') } },
        interval: { contractPolicy: { generationAudit: baseSummary('video') } },
        dubbing: { auditSummary: { id: 'audio-1', target: 'audio', textDigest: 'digest', textLength: 5, mode: 'narration', language: 'zh', modelId: 'voice-1' } },
      },
    ],
  } as any;

  const coverage = collectProjectGenerationAuditSummaries(project);
  assert.deepEqual(
    coverage.generationAuditSummaries.map((item) => item.auditSnapshotId),
    ['audit-asset-image', 'audit-asset-image', 'audit-keyframe', 'audit-storyboard-image', 'audit-video']
  );
  assert.equal(coverage.pipelineAuditSummaries.length, 1);
  assert.equal(coverage.lightweightPromptRecords.length, 1);
  assert.equal(coverage.audioAuditSummaries.length, 1);
  assert.match(coverage.missingGenerationAuditCoverage.join('\n'), /scene:scene-1/);

  const manifest = buildStageContractAcceptanceManifest({
    ...baseInput,
    manualVerdict: 'pending-review',
    sourceAssetIds: [{ id: 'char-1', role: 'character', reviewStatus: 'approved' }],
    generationAuditSummaries: coverage.generationAuditSummaries,
    pipelineAuditSummaries: coverage.pipelineAuditSummaries,
    lightweightPromptRecords: coverage.lightweightPromptRecords,
    audioAuditSummaries: coverage.audioAuditSummaries,
    missingGenerationAuditCoverage: coverage.missingGenerationAuditCoverage,
  });
  const report = renderStageContractAcceptanceReport(manifest);
  assert.match(report, /## Pipeline Audit/);
  assert.match(report, /pipeline-structure-1/);
  assert.match(report, /## Lightweight Prompt Records/);
  assert.match(report, /script-rewrite/);
  assert.match(report, /## Audio Audit/);
  assert.match(report, /audio-1/);
  assert.match(report, /## Missing Audit Coverage/);
  assert.match(report, /scene:scene-1/);
});

test('renders acceptance report with artifacts, verdict, blocked reason, and next action', () => {
  const manifest = buildStageContractAcceptanceManifest({
    ...baseInput,
    manualVerdict: 'blocked',
    blockedReason: 'provider unavailable',
    nextAction: 'rerun with real provider',
    fixtureRequiredAssets: ['approved official character pack'],
    fixtureExpectedOutcomes: ['manual verdict remains pending-review until artifacts are inspected'],
    manualReviewChecklist: ['角色不能变成棕色写实动物。'],
    artifacts: [{ path: '.codex-tmp/run/output.png', sha256: 'hash', mediaType: 'image/png', bytes: 42 }],
    sourceAssetIds: [{ id: 'char-1', role: 'character', reviewStatus: 'approved' }],
    shotAssetBundleSummary: [
      {
        shotId: 'shot-1',
        selectedReferences: [
          {
            role: 'character',
            sourceAssetId: 'char-1',
            authority: 'approved-official-pack',
            selected: true,
          },
        ],
        droppedReferences: [],
        panelAssetMappings: [
          {
            panelIndex: 0,
            sourceAssetIds: ['char-1'],
            fallbackReasons: [],
          },
        ],
      },
    ],
    generationAuditSummaries: [
      {
        auditSnapshotId: 'audit-storyboard-shot-1',
        requestFingerprint: 'audit-storyboard-shot-1',
        target: 'storyboard-image',
        status: 'warning',
        modelId: 'gemini-3-pro-image-preview',
        identityReference: 'sent',
        frameRoute: 'none',
        renderer: 'model',
        promptLength: 256,
        referenceSourceAssetIds: ['char-1'],
        droppedReferenceSourceAssetIds: [],
        riskNotes: ['placeholder-renderer'],
      },
    ],
  });

  const report = renderStageContractAcceptanceReport(manifest);
  assert.match(report, /^# Stage Contract Acceptance Report/m);
  assert.match(report, /manualVerdict: blocked/);
  assert.match(report, /inputProjectHash: hash-project/);
  assert.match(report, /blockedReason: provider unavailable/);
  assert.match(report, /nextAction: rerun with real provider/);
  assert.match(report, /approved official character pack/);
  assert.match(report, /角色不能变成棕色写实动物。/);
  assert.match(report, /\.codex-tmp\/run\/output\.png/);
  assert.match(report, /char-1/);
  assert.match(report, /shot-1/);
  assert.match(report, /panel 0: char-1/);
  assert.doesNotMatch(report, /missing action assets/);
  assert.doesNotMatch(report, /fallback: missing approved action asset/);
  assert.match(report, /audit-storyboard-shot-1/);
  assert.match(report, /identityReference: sent/);
  assert.doesNotMatch(report, /data:image/);
  assert.doesNotMatch(report, /sk-/);
});

test('acceptance fixture evidence records required assets and manual review criteria', () => {
  const xiaoshouFixture = getStageContractAcceptanceFixtureEvidence('xiaoshou-official-character');
  assert.equal(xiaoshouFixture.fixtureId, 'xiaoshou-official-character');
  assert.match(xiaoshouFixture.manualReviewChecklist.join('\n'), /棕色写实动物/);
  assert.match(xiaoshouFixture.manualReviewChecklist.join('\n'), /普通猫型/);
  assert.match(xiaoshouFixture.manualReviewChecklist.join('\n'), /白色额花/);
  assert.match(xiaoshouFixture.manualReviewChecklist.join('\n'), /叙事意义/);

  const missingActionFixture = getStageContractAcceptanceFixtureEvidence('missing-action-asset');
  assert.match(missingActionFixture.expectedOutcomes.join('\n'), /do not create an extra user-facing preparation layer/);

  const scenePropFixture = getStageContractAcceptanceFixtureEvidence('scene-prop-anchor');
  assert.match(scenePropFixture.manualReviewChecklist.join('\n'), /场景空间关系/);
  assert.match(scenePropFixture.manualReviewChecklist.join('\n'), /道具形状/);

  const modelFixture = getStageContractAcceptanceFixtureEvidence('model-default-gemini');
  assert.match(modelFixture.expectedOutcomes.join('\n'), /gemini-3-pro-image-preview/);
});

test('character casting acceptance runner writes shared stage contract manifest evidence', () => {
  const source = fs.readFileSync('scripts/accept-character-casting-storyboard.mjs', 'utf8');

  assert.match(source, /stageContractAcceptanceManifestService/);
  assert.match(source, /stageContractAcceptanceFixtureService/);
  assert.match(source, /scenePropAcceptance/);
  assert.match(source, /scene-prop-anchor/);
  assert.match(source, /buildSceneAnchors/);
  assert.match(source, /buildPropAnchors/);
  assert.match(source, /shotPanelPlanService/);
  assert.match(source, /buildStageContractAcceptanceManifest/);
  assert.match(source, /productPathEvidence/);
  assert.match(source, /shotAssetBundleSummary/);
  assert.match(source, /panelAssetMappings/);
  assert.match(source, /collectAcceptanceArtifacts/);
  assert.match(source, /artifacts: collectAcceptanceArtifacts\(\)/);
  assert.match(source, /report\.md/);
  assert.match(source, /buildAcceptanceManifest\('pending-review'/);
  assert.match(source, /buildAcceptanceManifest\('blocked'/);
  assert.doesNotMatch(source, /buildAcceptanceManifest\('pass'/);
});

test('video continuity acceptance runner blocks without reviewed identity frame and uses product services', () => {
  const source = fs.readFileSync('scripts/accept-video-generation-continuity.mjs', 'utf8');

  assert.match(source, /buildVideoPrompt/);
  assert.match(source, /buildVideoIdentityAnchorPrompt/);
  assert.match(source, /generateVideo/);
  assert.match(source, /buildSeedanceOfficialVideoPayload/);
  assert.match(source, /prepareVideoGenerationRequest/);
  assert.match(source, /sentFrameReferences/);
  assert.match(source, /references: videoReferences/);
  assert.match(source, /--storyboard-panel-dir/);
  assert.match(source, /resolveStoryboardPanelFiles/);
  assert.match(source, /buildStoryboardPanelReferences/);
  assert.match(source, /'png', 'jpg', 'jpeg', 'webp'/);
  assert.match(source, /target-panel-\$\{panelNumber\}\.\$\{ext\}/);
  assert.match(source, /panelIndex: index \+ 1/);
  assert.match(source, /storyboardPanelReferences\.length > 0/);
  assert.match(source, /providerRequest:/);
  assert.match(source, /approved-visual-anchor/);
  assert.match(source, /buildStageContractAcceptanceManifest/);
  assert.match(source, /renderStageContractAcceptanceReport/);
  assert.match(source, /installNodeImageResizeShim/);
  assert.match(source, /globalThis\.Image/);
  assert.match(source, /document/);
  assert.match(source, /identityAnchorStatus !== 'sent-reviewed-frame'/);
  assert.match(source, /manualVerdict: 'blocked'/);
  assert.match(source, /reviewed storyboard grid or start frame/);
  assert.match(source, /writeJson\(path\.join\(options\.outputDir, 'manifest\.json'\)/);
  assert.match(source, /writeFile\(path\.join\(options\.outputDir, 'report\.md'\)/);
});
