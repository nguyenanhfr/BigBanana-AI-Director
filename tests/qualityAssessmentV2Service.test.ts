import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildShotAssessmentContext,
  resolveLLMShotQualityAssessment,
} from '../services/qualityAssessmentV2Policy.ts';

const storyboardGridShot = {
  id: 'shot-grid-1',
  sceneId: 'scene-1',
  actionSummary: '小兽沿吊桥低机位向前移动，镜头缓慢拉远。',
  cameraMovement: 'LOW ANGLE + ZOOM OUT',
  characters: ['char-1'],
  props: [],
  videoInputMode: 'storyboard-grid',
  videoModel: 'xima-doubao-seedance-2-0-260128',
  keyframes: [
    {
      type: 'start',
      status: 'pending',
      visualPrompt: '旧首帧提示词残留',
    },
    {
      type: 'end',
      status: 'pending',
      visualPrompt: '旧尾帧提示词残留',
    },
  ],
  nineGrid: {
    id: 'grid-shot-1',
    status: 'completed',
    imageUrl: 'data:image/jpeg;base64,nine-grid',
    panels: Array.from({ length: 9 }, (_, index) => ({
      index,
      shotSize: 'wide',
      cameraAngle: 'low',
      description: `panel ${index + 1}`,
    })),
    contractPolicy: {
      reviewStatus: 'approved',
      sourceAssetIds: [],
    },
    roleToStoryboardAcceptance: {
      status: 'approved',
      strictness: 'high',
      checkedAgainst: 'official-role-pack',
      panelFindings: [],
      scriptRewriteWarnings: [],
    },
  },
};

test('v2 quality context tells the model storyboard-grid mode owns video anchors', () => {
  const context = buildShotAssessmentContext(storyboardGridShot as any);

  assert.equal(context.shot.videoInputMode, 'storyboard-grid');
  assert.equal(context.visualAnchor.mode, 'storyboard-grid');
  assert.equal(context.visualAnchor.keyframesUsedForVideoReadiness, false);
  assert.match(context.visualAnchor.scoringPolicy, /九宫分镜/);
  assert.match(context.visualAnchor.forbiddenAdvice, /首帧/);
  assert.equal(context.storyboardGrid?.status, 'completed');
  assert.equal(context.storyboardGrid?.panelCount, 9);
  assert.equal(context.storyboardGrid?.isApprovedVideoIdentityAnchor, true);
});

test('v2 quality infers storyboard-grid mode from existing nine-grid artifact when mode is legacy empty', () => {
  const legacyShot = {
    ...storyboardGridShot,
    videoInputMode: undefined,
  };
  const context = buildShotAssessmentContext(legacyShot as any);
  const assessment = resolveLLMShotQualityAssessment(legacyShot as any, {
    score: 66,
    grade: 'warning',
    summary: '需要优化：九宫锚点就绪度、九宫连贯性',
    checks: [
      {
        key: 'keyframe-execution',
        score: 45,
        passed: false,
        details: '评分依据是当前模式为关键帧视频，首帧和尾帧应作为核心视觉锚点，但两张关键帧均为 pending 且无图像。',
      },
    ],
  });

  const anchorCheck = assessment.checks.find((check) => check.key === 'keyframe-execution');

  assert.equal(context.shot.videoInputMode, 'storyboard-grid');
  assert.equal(context.keyframes.usage, 'ignored_for_storyboard_grid_video_readiness');
  assert.ok(anchorCheck);
  assert.equal(anchorCheck.passed, true);
  assert.match(anchorCheck.details || '', /九宫视频模式按九宫分镜锚点评分/);
  assert.doesNotMatch(anchorCheck.details || '', /当前模式为关键帧视频|首帧|尾帧/);
});

test('v2 quality normalization replaces stale start-end keyframe advice in storyboard-grid mode', () => {
  const assessment = resolveLLMShotQualityAssessment(storyboardGridShot as any, {
    score: 72,
    grade: 'warning',
    summary: '需要优化：九宫锚点就绪度、九宫连贯性',
    checks: [
      {
        key: 'keyframe-execution',
        score: 52,
        passed: false,
        details: '评分依据：起止关键帧都有文本提示，但均为 pending 且无出图。建议先生成并确认 start/end 关键帧。',
      },
      {
        key: 'continuity-risk',
        score: 58,
        passed: false,
        details: '风险点：没有关键帧图像时，视频首尾构图和角色朝向不受控。建议补齐首尾锚点。',
      },
    ],
  });

  const anchorCheck = assessment.checks.find((check) => check.key === 'keyframe-execution');
  const continuityCheck = assessment.checks.find((check) => check.key === 'continuity-risk');

  assert.ok(anchorCheck);
  assert.ok(continuityCheck);
  assert.equal(anchorCheck.passed, true);
  assert.equal(continuityCheck.passed, true);
  assert.notEqual(assessment.score, 72);
  assert.match(anchorCheck.details || '', /九宫视频模式按九宫分镜锚点评分/);
  assert.match(continuityCheck.details || '', /九宫视频模式使用已验收的九宫分镜作为连续性锚点/);
  assert.doesNotMatch(`${anchorCheck.details}\n${continuityCheck.details}`, /start\/end|起止关键帧|首尾锚点/);
});
