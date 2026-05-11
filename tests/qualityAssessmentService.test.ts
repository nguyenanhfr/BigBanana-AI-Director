import test from 'node:test';
import assert from 'node:assert/strict';

import { assessShotQuality, QUALITY_SCHEMA_VERSION } from '../services/qualityAssessmentService.ts';

const baseShot = {
  id: 'shot-1',
  sceneId: 'scene-1',
  actionSummary: '小兽穿过森林溪流，镜头缓慢推进。',
  cameraMovement: 'DOLLY IN',
  characters: ['char-1'],
  props: [],
  keyframes: [],
};

test('storyboard-grid quality uses approved nine-grid anchor instead of missing keyframes', () => {
  const assessment = assessShotQuality({
    ...baseShot,
    videoInputMode: 'storyboard-grid',
    videoModel: 'xima-doubao-seedance-2-0-260128',
    nineGrid: {
      id: 'ng-shot-1',
      status: 'completed',
      imageUrl: 'data:image/png;base64,nine-grid',
      panels: [],
      contractPolicy: {
        reviewStatus: 'approved',
        sourceAssetIds: [],
      },
      roleToStoryboardAcceptance: {
        status: 'needs-review',
        strictness: 'high',
        checkedAgainst: 'official-role-pack',
        panelFindings: [],
        scriptRewriteWarnings: [],
      },
    },
  } as any);

  assert.equal(assessment.version, QUALITY_SCHEMA_VERSION);
  const anchorCheck = assessment.checks.find((check) => check.key === 'keyframe-execution');
  const continuityCheck = assessment.checks.find((check) => check.key === 'continuity-risk');
  assert.ok(anchorCheck);
  assert.ok(continuityCheck);
  assert.equal(anchorCheck.passed, true);
  assert.equal(continuityCheck.passed, true);
  assert.equal(anchorCheck.score, 100);
  assert.ok(continuityCheck.score >= 85);
  assert.match(anchorCheck.details || '', /九宫视频模式按九宫分镜锚点评分/);
  assert.match(continuityCheck.details || '', /九宫视频模式使用已验收的九宫分镜作为连续性锚点/);
});

test('storyboard-grid quality is inferred for legacy shots with existing nine-grid artifact', () => {
  const assessment = assessShotQuality({
    ...baseShot,
    videoModel: 'xima-doubao-seedance-2-0-260128',
    nineGrid: {
      id: 'ng-shot-legacy',
      status: 'completed',
      imageUrl: 'data:image/png;base64,nine-grid',
      panels: [],
      contractPolicy: {
        reviewStatus: 'approved',
        sourceAssetIds: [],
      },
    },
  } as any);

  const anchorCheck = assessment.checks.find((check) => check.key === 'keyframe-execution');
  const continuityCheck = assessment.checks.find((check) => check.key === 'continuity-risk');
  assert.ok(anchorCheck);
  assert.ok(continuityCheck);
  assert.equal(anchorCheck.passed, true);
  assert.equal(continuityCheck.passed, true);
  assert.match(anchorCheck.details || '', /九宫视频模式按九宫分镜锚点评分/);
  assert.doesNotMatch(anchorCheck.details || '', /首帧最高55分/);
});

test('keyframe quality still penalizes missing start frame in keyframe mode', () => {
  const assessment = assessShotQuality({
    ...baseShot,
    videoInputMode: 'keyframes',
    videoModel: 'veo_3_1-fast',
  } as any);

  const anchorCheck = assessment.checks.find((check) => check.key === 'keyframe-execution');
  const continuityCheck = assessment.checks.find((check) => check.key === 'continuity-risk');
  assert.ok(anchorCheck);
  assert.ok(continuityCheck);
  assert.equal(anchorCheck.passed, false);
  assert.equal(continuityCheck.passed, false);
  assert.ok(anchorCheck.score < 70);
  assert.ok(continuityCheck.score < 70);
  assert.match(anchorCheck.details || '', /首帧最高55分/);
});
