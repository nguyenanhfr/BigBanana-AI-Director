import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  approveStageContractPolicy,
  buildStageContractPolicy,
  isStageContractOfficialPass,
  normalizeStageContractReviewStatus,
  toStageContractArtifactRef,
} from '../services/stageContractService.ts';

test('normalizes legacy completed outputs to pending review instead of approved', () => {
  assert.equal(normalizeStageContractReviewStatus({ status: 'completed' }), 'pending-review');
  assert.equal(normalizeStageContractReviewStatus({ status: 'generated' }), 'generated');
  assert.equal(normalizeStageContractReviewStatus({ status: 'pending-review' }), 'pending-review');
});

test('preserves explicit approved, rejected, fallback, and experimental states', () => {
  assert.equal(normalizeStageContractReviewStatus({ reviewStatus: 'approved' }), 'approved');
  assert.equal(normalizeStageContractReviewStatus({ reviewStatus: 'rejected' }), 'rejected');
  assert.equal(normalizeStageContractReviewStatus({ reviewStatus: 'fallback' }), 'fallback');
  assert.equal(normalizeStageContractReviewStatus({ reviewStatus: 'experimental' }), 'experimental');
});

test('official pass requires approved review and rejects fallback or experimental outputs', () => {
  assert.equal(isStageContractOfficialPass({ reviewStatus: 'approved' }), true);
  assert.equal(isStageContractOfficialPass({ reviewStatus: 'fallback' }), false);
  assert.equal(isStageContractOfficialPass({ reviewStatus: 'experimental' }), false);
  assert.equal(isStageContractOfficialPass({ status: 'completed' }), false);
});

test('builds source asset policy metadata with fallback classification', () => {
  const policy = buildStageContractPolicy({
    reviewStatus: 'fallback',
    sourceAssets: [
      { id: 'char-1', role: 'character', version: 2, reviewStatus: 'approved' },
      { id: 'action-run', role: 'action', reviewStatus: 'pending-review' },
    ],
    fallbackPolicy: 'fallback',
    blockedReason: 'missing approved run action asset',
  });

  assert.equal(policy.reviewStatus, 'fallback');
  assert.equal(policy.fallbackPolicy, 'fallback');
  assert.equal(policy.blockedReason, 'missing approved run action asset');
  assert.deepEqual(
    policy.sourceAssetIds.map((item) => [item.role, item.id, item.reviewStatus]),
    [
      ['character', 'char-1', 'approved'],
      ['action', 'action-run', 'pending-review'],
    ]
  );
});

test('builds non-blocking risk notes without marking the output blocked', () => {
  const policy = buildStageContractPolicy({
    reviewStatus: 'pending-review',
    fallbackPolicy: 'none',
    riskNotes: [
      'Generated video needs manual review before acceptance',
      '',
    ],
  });

  assert.equal(policy.reviewStatus, 'pending-review');
  assert.equal(policy.fallbackPolicy, 'none');
  assert.equal(policy.blockedReason, undefined);
  assert.deepEqual(policy.riskNotes, ['Generated video needs manual review before acceptance']);
});

test('artifact refs reject embedded data URLs and keep only path/hash style metadata', () => {
  assert.equal(toStageContractArtifactRef('data:image/png;base64,abc'), undefined);
  assert.deepEqual(toStageContractArtifactRef('/tmp/output.png', {
    mediaType: 'image/png',
    bytes: 123,
    sha256: 'abc123',
  }), {
    path: '/tmp/output.png',
    mediaType: 'image/png',
    bytes: 123,
    sha256: 'abc123',
  });
});

test('manual visual anchor approval preserves evidence and appends the approved anchor source', () => {
  const pendingPolicy = buildStageContractPolicy({
    reviewStatus: 'pending-review',
    sourceAssets: [
      { id: 'char-1:officialPack:pack-1:0', role: 'character', version: 4, reviewStatus: 'approved' },
      { id: 'scene-1', role: 'scene', version: 2, reviewStatus: 'pending-review' },
    ],
    artifact: {
      path: 'docs/plans/video-generation-official-pack-continuity/anchor.png',
      sha256: 'abc123',
      mediaType: 'image/png',
      bytes: 123,
    },
    fallbackPolicy: 'none',
    generationAudit: {
      auditSnapshotId: 'audit-storyboard-image-shot-1',
      requestFingerprint: 'audit-storyboard-image-shot-1',
      target: 'storyboard-image',
      status: 'ready',
      identityReference: 'sent',
      frameRoute: 'none',
      renderer: 'model',
      promptLength: 120,
      referenceSourceAssetIds: ['char-1:officialPack:pack-1:0', 'scene-1'],
      droppedReferenceSourceAssetIds: [],
      riskNotes: [],
    },
  });

  const approvedPolicy = approveStageContractPolicy(pendingPolicy, {
    id: 'shot-1:nine-grid',
    role: 'storyboard',
  });

  assert.equal(approvedPolicy.reviewStatus, 'approved');
  assert.equal(approvedPolicy.generationAudit?.auditSnapshotId, 'audit-storyboard-image-shot-1');
  assert.equal(approvedPolicy.artifact?.path, 'docs/plans/video-generation-official-pack-continuity/anchor.png');
  assert.deepEqual(
    approvedPolicy.sourceAssetIds.map((item) => [item.role, item.id, item.reviewStatus]),
    [
      ['character', 'char-1:officialPack:pack-1:0', 'approved'],
      ['scene', 'scene-1', 'pending-review'],
      ['storyboard', 'shot-1:nine-grid', 'approved'],
    ]
  );
});

test('existing approved asset helpers route lifecycle checks through stageContractService', () => {
  const actionAssetSource = fs.readFileSync('services/characterActionAssetService.ts', 'utf8');
  const officialPackSource = fs.readFileSync('services/characterCastingPackService.ts', 'utf8');

  assert.match(actionAssetSource, /isStageContractOfficialPass/);
  assert.match(officialPackSource, /isStageContractOfficialPass/);
  assert.doesNotMatch(actionAssetSource, /asset\.status === 'approved'/);
  assert.doesNotMatch(officialPackSource, /officialPack\?\.status === 'approved'/);
});
