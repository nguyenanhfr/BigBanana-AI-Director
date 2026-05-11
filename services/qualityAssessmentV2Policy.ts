import type { ScriptData, Shot, ShotQualityAssessment, QualityCheck } from '../types.ts';
import { shouldAssessShotAsStoryboardGrid } from './qualityAssessmentModeService.ts';
import { assessShotQuality } from './qualityAssessmentService.ts';
import { findSceneByIdCompat } from './storyboardIdUtils.ts';

export const QUALITY_V2_SCHEMA_VERSION = 2.2;

export const QUALITY_V2_CHECK_DEFINITIONS = [
  { key: 'prompt-readiness', label: 'Prompt Readiness', weight: 30 },
  { key: 'asset-coverage', label: 'Asset Coverage', weight: 20 },
  { key: 'keyframe-execution', label: 'Keyframe Execution', weight: 30 },
  { key: 'video-execution', label: 'Video Execution', weight: 20 },
  { key: 'continuity-risk', label: 'Continuity Risk', weight: 10 },
] as const;

export type QualityV2CheckKey = typeof QUALITY_V2_CHECK_DEFINITIONS[number]['key'];

export interface LLMRawCheck {
  key?: string;
  score?: number;
  passed?: boolean;
  details?: string;
}

export interface LLMRawResponse {
  score?: number;
  grade?: string;
  summary?: string;
  checks?: LLMRawCheck[];
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const truncateQualityText = (value: string | undefined, maxLen: number) => {
  const text = (value || '').trim();
  if (!text) return '';
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen)}...`;
};

const toSafeScore = (value: unknown, fallback = 50): number => {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return clamp(Math.round(num), 0, 100);
};

const isGrade = (value: unknown): value is ShotQualityAssessment['grade'] =>
  value === 'pass' || value === 'warning' || value === 'fail';

const resolveGrade = (score: number): ShotQualityAssessment['grade'] => {
  if (score >= 80) return 'pass';
  if (score >= 60) return 'warning';
  return 'fail';
};

const weightedScore = (checks: QualityCheck[]): number => {
  const weightedSum = checks.reduce((sum, check) => sum + check.score * check.weight, 0);
  const totalWeight = checks.reduce((sum, check) => sum + check.weight, 0) || 1;
  return Math.round(weightedSum / totalWeight);
};

const buildSummary = (checks: QualityCheck[], grade: ShotQualityAssessment['grade']): string => {
  const failedLabels = checks.filter((check) => !check.passed).map((check) => check.label);
  if (!failedLabels.length) {
    return 'AI评估通过，可直接进入生产。';
  }
  if (grade === 'fail') return `AI评估提示风险较高：${failedLabels.join('、')}`;
  if (grade === 'warning') return `AI评估建议优化：${failedLabels.join('、')}`;
  return `AI评估提示轻微问题：${failedLabels.join('、')}`;
};

const hasApprovedStoryboardGridAnchor = (shot: Shot): boolean =>
  shouldAssessShotAsStoryboardGrid(shot) &&
  shot.nineGrid?.status === 'completed' &&
  !!shot.nineGrid?.imageUrl &&
  shot.nineGrid.contractPolicy?.reviewStatus === 'approved';

const STALE_KEYFRAME_ADVICE_PATTERN = /start\/end|起止关键帧|首尾锚点|首尾帧|首帧|尾帧|关键帧/;

export const buildShotAssessmentContext = (shot: Shot, scriptData?: ScriptData | null) => {
  const scene = findSceneByIdCompat(scriptData?.scenes, shot.sceneId);
  const startFrame = shot.keyframes?.find((frame) => frame.type === 'start');
  const endFrame = shot.keyframes?.find((frame) => frame.type === 'end');
  const storyboardGridMode = shouldAssessShotAsStoryboardGrid(shot);
  const characters = (shot.characters || []).map((charId) => {
    const char = scriptData?.characters.find((entry) => String(entry.id) === String(charId));
    const variationId = shot.characterVariations?.[charId];
    const variation = variationId ? char?.variations?.find((entry) => entry.id === variationId) : undefined;
    return {
      id: charId,
      name: char?.name || `unknown:${charId}`,
      hasReferenceImage: !!char?.referenceImage,
      selectedVariationName: variation?.name,
      selectedVariationHasReference: !!variation?.referenceImage,
    };
  });

  const props = (shot.props || []).map((propId) => {
    const prop = scriptData?.props?.find((entry) => String(entry.id) === String(propId));
    return {
      id: propId,
      name: prop?.name || `unknown:${propId}`,
      hasReferenceImage: !!prop?.referenceImage,
    };
  });

  return {
    shot: {
      id: shot.id,
      sceneId: shot.sceneId,
      videoInputMode: storyboardGridMode ? 'storyboard-grid' : 'keyframes',
      cameraMovement: shot.cameraMovement || '',
      shotSize: shot.shotSize || '',
      actionSummary: truncateQualityText(shot.actionSummary, 280),
      dialogue: truncateQualityText(shot.dialogue, 200),
      videoModel: shot.videoModel || '',
    },
    visualAnchor: storyboardGridMode
      ? {
          mode: 'storyboard-grid',
          keyframesUsedForVideoReadiness: false,
          scoringPolicy: '九宫分镜是当前视频模式的视觉锚点；keyframe-execution 评估九宫锚点就绪度，continuity-risk 评估九宫连续性。',
          forbiddenAdvice: '不要建议生成首帧、尾帧、start/end 关键帧或首尾锚点；只有九宫分镜缺失、失败或未验收时才提示九宫锚点风险。',
        }
      : {
          mode: 'keyframes',
          keyframesUsedForVideoReadiness: true,
          scoringPolicy: '关键帧模式使用首帧和可选尾帧作为视频视觉锚点。',
          forbiddenAdvice: '',
        },
    storyboardGrid: storyboardGridMode
      ? {
          status: shot.nineGrid?.status || 'pending',
          hasImage: !!shot.nineGrid?.imageUrl,
          panelCount: shot.nineGrid?.panels?.length || 0,
          reviewStatus: shot.nineGrid?.contractPolicy?.reviewStatus || 'not-reviewed',
          isApprovedVideoIdentityAnchor: hasApprovedStoryboardGridAnchor(shot),
          roleToStoryboardAcceptanceStatus: shot.nineGrid?.roleToStoryboardAcceptance?.status || 'not-checked',
          panelDescriptions: (shot.nineGrid?.panels || []).slice(0, 9).map((panel) => ({
            index: panel.index,
            shotSize: panel.shotSize,
            cameraAngle: panel.cameraAngle,
            description: truncateQualityText(panel.descriptionZh || panel.description, 140),
          })),
        }
      : null,
    scene: scene
      ? {
          id: scene.id,
          location: scene.location,
          time: scene.time,
          atmosphere: truncateQualityText(scene.atmosphere, 200),
          hasReferenceImage: !!scene.referenceImage,
        }
      : null,
    characters,
    props,
    keyframes: {
      usage: storyboardGridMode ? 'ignored_for_storyboard_grid_video_readiness' : 'primary_video_anchors',
      start: {
        status: startFrame?.status || 'pending',
        hasImage: !!startFrame?.imageUrl,
        promptLength: (startFrame?.visualPrompt || '').trim().length,
        promptExcerpt: truncateQualityText(startFrame?.visualPrompt, 220),
      },
      end: {
        status: endFrame?.status || 'pending',
        hasImage: !!endFrame?.imageUrl,
        promptLength: (endFrame?.visualPrompt || '').trim().length,
        promptExcerpt: truncateQualityText(endFrame?.visualPrompt, 220),
      },
    },
    interval: shot.interval
      ? {
          status: shot.interval.status,
          hasVideo: !!shot.interval.videoUrl,
          duration: shot.interval.duration,
          motionStrength: shot.interval.motionStrength,
          promptLength: (shot.interval.videoPrompt || '').trim().length,
          promptExcerpt: truncateQualityText(shot.interval.videoPrompt, 220),
        }
      : null,
  };
};

const normalizeChecks = (
  shot: Shot,
  rawChecks: LLMRawCheck[] | undefined,
  scriptData?: ScriptData | null
): QualityCheck[] => {
  const rawMap = new Map<string, LLMRawCheck>();
  (rawChecks || []).forEach((check) => {
    if (typeof check.key === 'string' && check.key.trim()) {
      rawMap.set(check.key.trim(), check);
    }
  });

  const ruleCheckMap = new Map(
    assessShotQuality(shot, scriptData).checks.map((check) => [check.key, check])
  );
  const storyboardGridMode = shouldAssessShotAsStoryboardGrid(shot);

  return QUALITY_V2_CHECK_DEFINITIONS.map((definition) => {
    const ruleCheck = ruleCheckMap.get(definition.key);
    if (
      storyboardGridMode &&
      (definition.key === 'keyframe-execution' || definition.key === 'continuity-risk') &&
      ruleCheck
    ) {
      return {
        ...ruleCheck,
        label: definition.label,
        weight: definition.weight,
      };
    }

    const raw = rawMap.get(definition.key);
    const score = toSafeScore(raw?.score, 50);
    const passed = typeof raw?.passed === 'boolean' ? raw.passed : score >= 70;
    let details = truncateQualityText(raw?.details, 420) || '信息不足，模型未返回详细依据。';
    if (
      storyboardGridMode &&
      definition.key === 'prompt-readiness' &&
      STALE_KEYFRAME_ADVICE_PATTERN.test(details)
    ) {
      details = '评分依据：九宫视频模式不要求首帧/尾帧提示词；请按九宫分镜描述和视频提示词完整度判断。风险点：九宫描述或视频提示词不足时，连续动作可能不稳定。建议动作：补全九宫分镜描述和视频提示词。';
    }

    return {
      key: definition.key,
      label: definition.label,
      weight: definition.weight,
      score,
      passed,
      details,
    };
  });
};

export const resolveLLMShotQualityAssessment = (
  shot: Shot,
  parsed: LLMRawResponse,
  scriptData?: ScriptData | null
): ShotQualityAssessment => {
  const checks = normalizeChecks(shot, parsed.checks, scriptData);
  const weighted = weightedScore(checks);
  const storyboardGridMode = shouldAssessShotAsStoryboardGrid(shot);
  const score = storyboardGridMode ? weighted : toSafeScore(parsed.score, weighted);
  const grade = storyboardGridMode ? resolveGrade(score) : isGrade(parsed.grade) ? parsed.grade : resolveGrade(score);
  let summary = truncateQualityText(parsed.summary, 260) || buildSummary(checks, grade);
  if (storyboardGridMode && STALE_KEYFRAME_ADVICE_PATTERN.test(summary)) {
    summary = buildSummary(checks, grade);
  }

  return {
    version: QUALITY_V2_SCHEMA_VERSION,
    score,
    grade,
    generatedAt: Date.now(),
    checks,
    summary,
  };
};
