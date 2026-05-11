import React, { useState, useEffect, useMemo } from 'react';
import { LayoutGrid, Sparkles, Loader2, AlertCircle, Edit2, Film, MessageSquare, Video as VideoIcon } from 'lucide-react';
import {
  ProjectState,
  Shot,
  Keyframe,
  AspectRatio,
  VideoDuration,
  NineGridPanel,
  NineGridData,
  StoryboardGridPanelCount,
  DubbingMode,
  StageContractSourceAssetRef,
  StageContractPolicyMetadata,
  VideoReferenceInput,
  RoleToStoryboardAcceptance,
} from '../../types';
import { generateImage, generateVideo, generateActionSuggestion, optimizeKeyframePrompt, optimizeBothKeyframes, enhanceKeyframePrompt, splitShotIntoSubShots, generateNineGridPanels, translateNineGridPanels, reviseNineGridPanelsByInstruction, buildNineGridImageRequest, generateNineGridImage, getNegativePrompt, compressPromptWithLLM, generateDubbingAudio, isSeedanceOfficialRoleVideoModel, optimizeSeedanceOfficialVideoReferencesForSubmit } from '../../services/aiService';
import { 
  getRefImagesForShot, 
  getPropsInfoForShot,
  buildKeyframePrompt,
  buildKeyframePromptWithAI,
  buildVideoPrompt,
  extractBasePrompt,
  generateId,
  delay,
  convertImageToBase64,
  createKeyframe,
  updateKeyframeInShot,
  generateSubShotIds,
  createSubShot,
  replaceShotWithSubShots,
  buildPromptFromNineGridPanel,
  cropPanelFromNineGrid,
  ensureNineGridVideoPromptGuardrails,
  resolveStoryboardGridVideoReferences,
  resolveVideoModelRouting,
  routeVideoFrameInputs,
  buildVideoIdentityAnchorPrompt,
  type VideoIdentityAnchorStatus,
} from './utils';
import { DEFAULTS, resolveStoryboardGridLayout } from './constants';
import EditModal from './EditModal';
import ShotCard from './ShotCard';
import ShotWorkbench from './ShotWorkbench';
import ImagePreviewModal from './ImagePreviewModal';
import { findSceneByIdCompat } from '../../services/storyboardIdUtils';
import NineGridPreview from './NineGridPreview';
import GenerationAuditPanel from './GenerationAuditPanel';
import { useAlert } from '../GlobalAlert';
import { AspectRatioSelector } from '../AspectRatioSelector';
import { getUserAspectRatio, setUserAspectRatio, getModelById, getActiveImageModel, getActiveAudioModel, getActiveVideoModel } from '../../services/modelRegistry';
import { persistVideoReference } from '../../services/videoStorageService';
import { runKeyframePreflight, runVideoPreflight, formatLintIssues } from '../../services/promptLintService';
import { assessShotQuality, getProjectAverageQualityScore, QUALITY_SCHEMA_VERSION } from '../../services/qualityAssessmentService';
import { assessShotQualityWithLLM } from '../../services/qualityAssessmentV2Service';
import { QUALITY_V2_SCHEMA_VERSION } from '../../services/qualityAssessmentV2Policy';
import { shouldAssessShotAsStoryboardGrid } from '../../services/qualityAssessmentModeService';
import { updatePromptWithVersion } from '../../services/promptVersionService';
import { resolvePromptTemplateConfig } from '../../services/promptTemplateService';
import {
  summarizeProviderError,
  toFriendlyModerationMessage,
  toFriendlyProviderErrorMessage,
} from '../../services/errorMessageService';
import {
  formatOfficialKeyframeIdentityLockForPrompt,
  formatCharacterIdentityBriefsForPrompt,
  formatIdentityShapeGuardsForPrompt,
  guardStoryboardPanelsForOfficialRoles,
  getIdentityShapeGuardsForShot,
  getStoryboardIdentityShapeGuardsForShot,
  getLowReadinessCharacterNamesForShot,
  getShotCharacterIdentityBriefs,
} from '../../services/characterConsistencyService';
import { isCharacterCastingLocked } from '../../services/characterCastingService';
import {
  generateAssetLockedKeyframeImage,
} from '../../services/browserAssetLockedStoryboardService';
import { approveStageContractPolicy, buildStageContractPolicy } from '../../services/stageContractService';
import {
  buildShotAssetBundle,
  type ShotAssetBundle,
} from '../../services/shotAssetContractService';
import {
  buildAudioAuditSummary,
  buildGenerationAuditSummary,
  buildKeyframeAuditSnapshot,
  buildLightweightPromptSourceRecord,
  buildStoryboardImageAuditSnapshot,
  buildVideoAuditSnapshot,
  prepareKeyframeGenerationRequest,
  prepareStoryboardImageGenerationRequest,
  prepareVideoGenerationRequest,
  type GenerationAuditSnapshot,
} from '../../services/generationAuditService';

interface Props {
  project: ProjectState;
  updateProject: (updates: Partial<ProjectState> | ((prev: ProjectState) => ProjectState)) => void;
  onApiKeyError?: (error: any) => boolean;
  onGeneratingChange?: (isGenerating: boolean) => void;
}

const formatRoleToStoryboardRiskWarning = (
  acceptance?: RoleToStoryboardAcceptance
): string | undefined => {
  if (!acceptance || acceptance.status === 'approved') return undefined;

  const riskyPanels = acceptance.panelFindings
    .filter((finding) => finding.status !== 'approved')
    .slice(0, 4)
    .map((finding) => {
      const reasons = finding.reasons.join('/') || finding.status;
      return `${finding.panelIndex}: ${reasons}`;
    })
    .join('；');
  const prefix = acceptance.status === 'rejected'
    ? '自动检测认为当前九宫存在角色一致性风险'
    : '自动检测认为当前九宫角色可见性需要复核';

  return `${prefix}${riskyPanels ? `：${riskyPanels}` : ''}。如果你已经人工确认角色形体、识别点和镜头需求可以接受，可以继续确认通过。`;
};

const StageDirector: React.FC<Props> = ({ project, updateProject, onApiKeyError, onGeneratingChange }) => {
  const { showAlert } = useAlert();
  const [activeShotId, setActiveShotId] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<{current: number, total: number, message: string} | null>(null);
  const [previewImage, setPreviewImage] = useState<{url: string, title: string} | null>(null);
  const [isAIGenerating, setIsAIGenerating] = useState(false);
  const [isAIReassessing, setIsAIReassessing] = useState(false);
  const [useAIEnhancement, setUseAIEnhancement] = useState(false); // 是否使用AI增强提示词
  const [isSplittingShot, setIsSplittingShot] = useState(false); // 是否正在拆分镜头
  const [isNineGridTranslating, setIsNineGridTranslating] = useState(false); // 是否正在翻译九宫格描述
  const [isNineGridRevising, setIsNineGridRevising] = useState(false); // 是否正在按指令改写九宫格描述
  const [showNineGrid, setShowNineGrid] = useState(false); // 是否显示九宫格预览弹窗
  const [generationAudit, setGenerationAudit] = useState<GenerationAuditSnapshot | null>(null);
  const [toastMessage, setToastMessage] = useState('');
  
  // 关键帧生成使用的横竖屏比例（从持久化配置读取）
  const [keyframeAspectRatio, setKeyframeAspectRatioState] = useState<AspectRatio>(() => getUserAspectRatio());
  
  // 包装 setKeyframeAspectRatio，同时持久化到模型配置
  const setKeyframeAspectRatio = (ratio: AspectRatio) => {
    setKeyframeAspectRatioState(ratio);
    setUserAspectRatio(ratio);
  };
  
  // 统一的编辑状态
  const [editModal, setEditModal] = useState<{
    type: 'action' | 'dialogue' | 'keyframe' | 'video';
    value: string;
    shotId?: string;
    frameType?: 'start' | 'end';
    aiInstruction?: string;
  } | null>(null);

  const activeShotIndex = project.shots.findIndex(s => s.id === activeShotId);
  const activeShot = project.shots[activeShotIndex];
  const projectQualityScore = getProjectAverageQualityScore(project.shots);
  const promptTemplates = useMemo(
    () => resolvePromptTemplateConfig(project.promptTemplateOverrides),
    [project.promptTemplateOverrides]
  );
  const resolvedDefaultVideoModelId = getActiveVideoModel()?.id || DEFAULTS.videoModel;

  const getModelDefaultDuration = (modelId?: string): number => {
    const model = getModelById(modelId || resolvedDefaultVideoModelId) as any;
    const duration = model?.params?.defaultDuration;
    return typeof duration === 'number' && Number.isFinite(duration) ? duration : 8;
  };

  const getRecommendedVideoInputMode = (modelId: string): 'keyframes' | 'storyboard-grid' => {
    const routing = resolveVideoModelRouting(modelId);
    return routing.family === 'sora' || routing.family === 'doubao-task'
      ? 'storyboard-grid'
      : 'keyframes';
  };

  const applyShotQuality = (shot: Shot, scriptData: ProjectState['scriptData']): Shot => ({
    ...shot,
    qualityAssessment: assessShotQuality(shot, scriptData),
  });

  /**
   * 场景负面提示词里常包含“禁止人物”的约束（用于纯环境图），
   * 在角色镜头中应移除这些词条，避免与“必须出人”目标冲突。
   */
  const stripHumanExclusionTerms = (input?: string): string => {
    if (!input || typeof input !== 'string') return '';
    const humanBlockPatterns: RegExp[] = [
      /\bperson\b/i,
      /\bpeople\b/i,
      /\bhuman\b/i,
      /\bman\b/i,
      /\bwoman\b/i,
      /\bchild\b/i,
      /\bfigure\b/i,
      /\bsilhouette\b/i,
      /\bcrowd\b/i,
      /\bpedestrian\b/i,
      /\bcharacter\b/i,
    ];

    return input
      .split(/[,;，；\n]+/)
      .map(item => item.trim())
      .filter(Boolean)
      .filter(item => !humanBlockPatterns.some(pattern => pattern.test(item)))
      .join(', ');
  };

  const formatUserFriendlyError = (error: any, fallback: string): string => {
    if (!error) return fallback;

    const status = error?.status;
    const rawMessage = typeof error?.message === 'string' ? error.message : '';
    const moderationMessage = toFriendlyModerationMessage(rawMessage, {
      includeUnknownReasonCode: import.meta.env.DEV,
    });
    const providerMessage = toFriendlyProviderErrorMessage(rawMessage);

    let normalizedMessage = moderationMessage || providerMessage || rawMessage;
    if (!normalizedMessage) {
      if (status === 400) {
        normalizedMessage = '提示词可能被风控拦截，请修改提示词后重试。';
      } else if (status === 500 || status === 503) {
        normalizedMessage = '服务器繁忙，请稍后重试。';
      } else {
        normalizedMessage = fallback;
      }
    }

    if (!import.meta.env.DEV) {
      normalizedMessage = normalizedMessage.replace(/（接口信息：.*?）/g, '');
    }

    return normalizedMessage || fallback;
  };

  const getShotHasOfficialCasting = (shot: Shot): boolean =>
    (shot.characters || []).some((charId) => {
      const character = project.scriptData?.characters?.find((item) => String(item.id) === String(charId));
      return isCharacterCastingLocked(character);
    });

  const hasApprovedStoryboardGridAnchor = (shot: Shot, videoInputMode: 'keyframes' | 'storyboard-grid' = shot.videoInputMode || 'keyframes'): boolean =>
    Boolean(
      videoInputMode === 'storyboard-grid' &&
      shot.nineGrid?.status === 'completed' &&
      shot.nineGrid?.imageUrl &&
      shot.nineGrid.contractPolicy?.reviewStatus === 'approved'
    );

  const resolveVideoIdentityAnchorStatus = (shot: Shot, isNineGridMode: boolean): VideoIdentityAnchorStatus => {
    const startKf = shot.keyframes?.find(k => k.type === 'start');
    const hasReviewedGridAnchor = Boolean(isNineGridMode && hasApprovedStoryboardGridAnchor(shot, 'storyboard-grid'));
    const hasReviewedStartFrameAnchor = Boolean(
      startKf?.imageUrl &&
      startKf.contractPolicy?.reviewStatus === 'approved' &&
      (!isNineGridMode || startKf.imageUrl !== shot.nineGrid?.imageUrl)
    );

    if (hasReviewedGridAnchor || hasReviewedStartFrameAnchor) {
      return 'sent-reviewed-frame';
    }

    return getShotHasOfficialCasting(shot) ? 'prompt-only' : 'missing';
  };

  const resolveSentVideoFrameReferences = (shot: Shot, isNineGridMode: boolean) => {
    const startKf = shot.keyframes?.find(k => k.type === 'start');
    if (isNineGridMode) return [];
    if (!startKf?.imageUrl) return [];

    if (startKf.contractPolicy?.reviewStatus === 'approved') {
      const sourceAssetId = startKf.id || `kf-${shot.id}-start`;
      return [{
        providerField: 'startImageBase64' as const,
        reference: {
          id: sourceAssetId,
          sourceAssetId,
          role: 'keyframe' as const,
          authority: 'approved-visual-anchor',
          reviewStatus: 'approved',
          selected: true,
        },
      }];
    }

    return [];
  };

  const resolveVideoReferenceInputs = (
    shot: Shot,
    routedFrames: { startImage?: string; endImage?: string },
    isNineGridMode: boolean
  ): VideoReferenceInput[] => {
    const startKf = shot.keyframes?.find(k => k.type === 'start');
    const endKf = shot.keyframes?.find(k => k.type === 'end');

    return [
      routedFrames.startImage
        ? {
            role: 'first_frame' as const,
            image: routedFrames.startImage,
            sourceAssetId: startKf?.id || `kf-${shot.id}-start`,
            reviewStatus: startKf?.contractPolicy?.reviewStatus || 'pending-review',
          }
        : undefined,
      routedFrames.endImage
        ? {
            role: 'last_frame' as const,
            image: routedFrames.endImage,
            sourceAssetId: endKf?.id || `kf-${shot.id}-end`,
            reviewStatus: endKf?.contractPolicy?.reviewStatus || 'pending-review',
          }
        : undefined,
    ].filter(Boolean) as VideoReferenceInput[];
  };

  const buildVideoOfficialCastingPrompt = (
    basePrompt: string,
    shot: Shot,
    identityAnchorStatus: VideoIdentityAnchorStatus = 'prompt-only'
  ): string => {
    if (!getShotHasOfficialCasting(shot)) return basePrompt;
    const identityShapeGuards = getIdentityShapeGuardsForShot(shot, project.scriptData);

    return buildVideoIdentityAnchorPrompt(
      basePrompt,
      true,
      identityAnchorStatus,
      identityShapeGuards
    );
  };

  const buildVideoGenerationAuditSnapshot = async (
    shot: Shot,
    aspectRatio: AspectRatio,
    duration: VideoDuration,
    selectedModelInput: string
  ): Promise<GenerationAuditSnapshot> => {
    const selectedModel = selectedModelInput || shot.videoModel || resolvedDefaultVideoModelId;
    const selectedModelRouting = resolveVideoModelRouting(selectedModel);
    const startKf = shot.keyframes?.find(k => k.type === 'start');
    const endKf = shot.keyframes?.find(k => k.type === 'end');
    const videoInputMode = shot.videoInputMode || getRecommendedVideoInputMode(selectedModel);
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
    const projectLanguage = project.language || project.scriptData?.language || '中文';
    const isNineGridMode = videoInputMode === 'storyboard-grid' && hasApprovedStoryboardGridAnchor(shot, videoInputMode);
    const rawRoutedFrames = routeVideoFrameInputs(
      selectedModel,
      startKf?.imageUrl,
      endKf?.imageUrl,
      videoInputMode
    );
    const routedFrames = isNineGridMode
      ? {
          ...rawRoutedFrames,
          startImage: undefined,
          endImage: undefined,
          ignoredEndFrame: !!endKf?.imageUrl,
        }
      : rawRoutedFrames;
    const videoReferences = isNineGridMode
      ? await resolveStoryboardGridVideoReferences(shot.nineGrid)
      : resolveVideoReferenceInputs(shot, routedFrames, false);

    let videoPrompt = (shot.interval?.videoPrompt || '').trim();
    if (!videoPrompt) {
      videoPrompt = buildVideoPrompt(
        shot.actionSummary,
        shot.cameraMovement,
        selectedModel,
        projectLanguage,
        visualStyle,
        isNineGridMode ? shot.nineGrid : undefined,
        duration,
        {
          hasStartFrame: !!routedFrames.startImage,
          hasEndFrame: !!routedFrames.endImage,
        },
        promptTemplates
      );
    }
    const identityAnchorStatus = resolveVideoIdentityAnchorStatus(shot, Boolean(isNineGridMode));
    videoPrompt = buildVideoOfficialCastingPrompt(videoPrompt, shot, identityAnchorStatus);
    if (isNineGridMode) {
      const panelCountForGuard = shot.nineGrid?.layout?.panelCount || shot.nineGrid?.panels?.length || 9;
      videoPrompt = ensureNineGridVideoPromptGuardrails(videoPrompt, panelCountForGuard, projectLanguage, promptTemplates);
    }

    const selectedModelConfig = (getModelById(selectedModelInput) || getModelById(selectedModel)) as any;
    const preflightResult = runVideoPreflight({
      prompt: videoPrompt,
      inputMode: isNineGridMode ? 'storyboard-grid' : 'keyframes',
      hasStartFrame: !!routedFrames.startImage,
      hasEndFrame: !!routedFrames.endImage,
      referenceImageCount: videoReferences.length,
      modelId: selectedModel,
      supportsEndFrame: selectedModelRouting.supportsEndFrame,
      aspectRatio,
      supportedAspectRatios: selectedModelConfig?.params?.supportedAspectRatios,
      duration,
      supportedDurations: selectedModelConfig?.params?.supportedDurations,
    });
    const videoAssetBundle = buildShotAssetBundle(shot, project.scriptData, 5);
    const identityShapeGuards = getIdentityShapeGuardsForShot(shot, project.scriptData);
    const promptLength = Array.from(videoPrompt).length;

    return buildVideoAuditSnapshot({
      shotId: shot.id,
      prompt: videoPrompt,
      promptSource: shot.interval?.videoPrompt ? 'edited' : 'generated',
      modelId: selectedModel,
      providerId: selectedModelConfig?.providerId,
      modelRouting: selectedModelRouting,
      routedFrames,
      providerReferences: videoReferences,
      sentFrameReferences: resolveSentVideoFrameReferences(shot, Boolean(isNineGridMode)),
      candidateReferences: videoAssetBundle.selectedReferences,
      preflightIssues: [
        ...preflightResult.issues,
        ...(promptLength > 5000
          ? [{
              code: 'prompt-may-compress-before-send',
              severity: 'warning' as const,
              message: 'Prompt is longer than the current generation threshold and may be compressed before provider call.',
              suggestion: 'Open the prompt editor or shorten scene constraints if exact prompt parity is required.',
            }]
          : []),
      ],
      officialPackConstraintInPrompt: getShotHasOfficialCasting(shot),
      identityShapeGuards,
    });
  };

  const openVideoGenerationAudit = async (
    aspectRatio: AspectRatio,
    duration: VideoDuration,
    modelId: string
  ) => {
    if (!activeShot) return;
    try {
      setGenerationAudit(await buildVideoGenerationAuditSnapshot(activeShot, aspectRatio, duration, modelId));
    } catch (error: any) {
      showAlert(`视频生成审计准备失败: ${error.message || error}`, { type: 'error' });
    }
  };

  const buildStoryboardImageGenerationAuditSnapshot = (
    shot: Shot,
    panels: NineGridPanel[],
    options?: { repairMode?: boolean }
  ): GenerationAuditSnapshot => {
    const layout = resolveStoryboardGridLayout(shot.nineGrid?.layout?.panelCount, panels.length);
    const refResult = getRefImagesForShot(shot, project.scriptData);
    const repairMode = !!options?.repairMode;
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
    const characterIdentityBriefs = getShotCharacterIdentityBriefs(shot, project.scriptData);
    const characterIdentityPromptPrefix = formatCharacterIdentityBriefsForPrompt(characterIdentityBriefs);
    const identityShapeGuards = getStoryboardIdentityShapeGuardsForShot(shot, project.scriptData);
    const identityShapeGuardPrompt = formatIdentityShapeGuardsForPrompt(identityShapeGuards);
    const referencePackType = getShotReferencePackType(shot, refResult, repairMode);
    const promptPrefix = [characterIdentityPromptPrefix, identityShapeGuardPrompt, repairMode
      ? 'OFFICIAL CASTING REPAIR: Keep the current storyboard layout, panel semantics, and shot progression, but strongly repair all character identity drift back to the canonical official character look.'
      : undefined].filter(Boolean).join('\n\n');
    const storyboardImageRequest = buildNineGridImageRequest(
      panels,
      refResult.images,
      visualStyle,
      keyframeAspectRatio,
      {
        hasTurnaround: refResult.hasTurnaround,
        panelCount: layout.panelCount,
        promptPrefix,
        referencePackType,
        promptTemplates,
      }
    );

    return buildStoryboardImageAuditSnapshot({
      shotId: shot.id,
      prompt: storyboardImageRequest.prompt,
      negativePrompt: storyboardImageRequest.negativePrompt,
      promptSource: 'generated',
      modelId: getActiveImageModel()?.id || 'unknown',
      renderer: 'model',
      referencePackType,
      identityShapeGuards,
      selectedReferences: refResult.assetBundle.selectedReferences,
      droppedReferences: refResult.assetBundle.droppedReferences,
      panels,
    });
  };

  const openStoryboardImageGenerationAudit = (panels: NineGridPanel[]) => {
    if (!activeShot) return;
    setGenerationAudit(buildStoryboardImageGenerationAuditSnapshot(activeShot, panels));
  };

  const buildKeyframeGenerationAuditSnapshot = (
    shot: Shot,
    type: 'start' | 'end',
    repairMode: boolean = false
  ): GenerationAuditSnapshot => {
    const existingKf = shot.keyframes?.find(k => k.type === type);
    const startKf = shot.keyframes?.find(k => k.type === 'start');
    const rawBasePrompt = existingKf?.visualPrompt
      ? extractBasePrompt(existingKf.visualPrompt, shot.actionSummary)
      : shot.actionSummary;
    const continuityHint = type === 'end' && startKf?.visualPrompt
      ? `【连贯性约束】结束帧必须与起始帧保持同一角色身份、服装主体、场景锚点与光照逻辑，并在构图和动作结果上体现明确变化。起始帧参考：${extractBasePrompt(startKf.visualPrompt, shot.actionSummary).slice(0, 200)}`
      : '';
    let basePrompt = continuityHint && !rawBasePrompt.includes('【连贯性约束】')
      ? `${rawBasePrompt}\n\n${continuityHint}`
      : rawBasePrompt;
    if (repairMode) {
      basePrompt = `${basePrompt}\n\n【角色定妆重修】在保留当前镜头构图、景别、机位、动作节奏和场景关系的前提下，严格按角色定妆标准回拉角色。必须优先保持同一角色脸部身份、头身比例、服装主体、材质纹理、渲染风格、主色关系和标志性配件，避免跑脸、换材质、换画风。`;
    }

    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || '3d-animation';
    const negativePrompt = buildShotNegativePrompt(shot, visualStyle);
    const propsInfo = getPropsInfoForShot(shot, project.scriptData);
    let prompt = existingKf?.visualPrompt || buildKeyframePrompt(
      basePrompt,
      visualStyle,
      shot.cameraMovement,
      type,
      propsInfo,
      promptTemplates
    );
    const refResult = getRefImagesForShot(shot, project.scriptData);
    const identityShapeGuards = getIdentityShapeGuardsForShot(shot, project.scriptData);
    if (!existingKf?.visualPrompt && refResult.hasOfficialCharacterLock) {
      const identityBriefs = getShotCharacterIdentityBriefs(shot, project.scriptData);
      const identityPrompt = formatOfficialKeyframeIdentityLockForPrompt(identityBriefs, identityShapeGuards);
      prompt = `${identityPrompt}\n\n${prompt}`;
    }
    const continuityReferenceImage =
      repairMode && existingKf?.imageUrl
        ? existingKf.imageUrl
        : type === 'end' && startKf?.imageUrl
          ? startKf.imageUrl
          : undefined;
    const activeImageModel = getActiveImageModel() as any;
    const referencePackType = getShotReferencePackType(shot, refResult, repairMode);
    const preflightResult = runKeyframePreflight({
      prompt,
      negativePrompt,
      hasCharacters: (shot.characters?.length || 0) > 0,
      frameType: type,
      hasStartFrameImage: !!startKf?.imageUrl,
      referenceImageCount: Math.min(5, new Set(
        [...refResult.images, continuityReferenceImage]
          .filter((img): img is string => !!img)
          .map((img) => img.trim())
          .filter(Boolean)
      ).size),
      aspectRatio: keyframeAspectRatio,
      supportedAspectRatios: activeImageModel?.params?.supportedAspectRatios,
    });

    return buildKeyframeAuditSnapshot({
      shotId: shot.id,
      frameType: type,
      repairMode,
      prompt,
      negativePrompt,
      promptSource: existingKf?.visualPrompt ? 'edited' : 'generated',
      modelId: getActiveImageModel()?.id || 'unknown',
      aspectRatio: keyframeAspectRatio,
      referencePackType,
      continuityReferenceImage,
      identityShapeGuards,
      selectedReferences: refResult.assetBundle.selectedReferences,
      droppedReferences: refResult.assetBundle.droppedReferences,
      preflightIssues: preflightResult.issues,
    });
  };

  const openKeyframeGenerationAudit = (type: 'start' | 'end') => {
    if (!activeShot) return;
    try {
      setGenerationAudit(buildKeyframeGenerationAuditSnapshot(activeShot, type));
    } catch (error: any) {
      showAlert(`关键帧生成审计准备失败: ${error.message || error}`, { type: 'error' });
    }
  };
  
  const buildShotNegativePrompt = (shot: Shot, visualStyle: string): string => {
    const parts: string[] = [];
    const shotHasCharacters = (shot.characters?.length || 0) > 0;
    const pushPrompt = (value?: string) => {
      if (!value || typeof value !== 'string') return;
      const trimmed = value.trim();
      if (trimmed) parts.push(trimmed);
    };

    pushPrompt(getNegativePrompt(visualStyle));

    const scriptData = project.scriptData;
    if (!scriptData) {
      return parts.join(', ');
    }

    const scene = findSceneByIdCompat(scriptData.scenes, shot.sceneId);
    pushPrompt(
      shotHasCharacters
        ? stripHumanExclusionTerms(scene?.negativePrompt)
        : scene?.negativePrompt
    );

    if (shot.characters?.length) {
      shot.characters.forEach(charId => {
        const char = scriptData.characters.find(c => String(c.id) === String(charId));
        if (!char) return;
        const variationId = shot.characterVariations?.[charId];
        const variation = variationId ? char.variations?.find(v => v.id === variationId) : undefined;
        pushPrompt(variation?.negativePrompt || char.negativePrompt);
      });
    }

    if (shot.props?.length && scriptData.props) {
      shot.props.forEach(propId => {
        const prop = scriptData.props?.find(p => String(p.id) === String(propId));
        pushPrompt(prop?.negativePrompt);
      });
    }

    const deduped: string[] = [];
    const seen = new Set<string>();
    parts
      .flatMap(part => part.split(/[,;，；\n]+/))
      .map(item => item.trim())
      .filter(Boolean)
      .forEach(item => {
        const key = item.toLowerCase();
        if (seen.has(key)) return;
        seen.add(key);
        deduped.push(item);
      });

    return deduped.slice(0, 80).join(', ');
  };
  
  const allStartFramesGenerated = project.shots.length > 0 && 
    project.shots.every(s => s.keyframes?.find(k => k.type === 'start')?.imageUrl);

  /**
   * 组件加载时，检测并重置卡住的生成状态
   * 解决关闭系统后重新打开时，状态仍为"generating"导致无法重新生成的问题
   */
  useEffect(() => {
    const hasStuckGenerating = project.shots.some(shot => {
      const stuckKeyframes = shot.keyframes?.some(kf => kf.status === 'generating');
      const stuckVideo = shot.interval?.status === 'generating';
      const stuckDubbing = shot.dubbing?.status === 'generating';
      const stuckNineGrid = shot.nineGrid?.status === 'generating_panels' || shot.nineGrid?.status === 'generating_image' || (shot.nineGrid?.status as string) === 'generating';
      return stuckKeyframes || stuckVideo || stuckDubbing || stuckNineGrid;
    });

    if (hasStuckGenerating) {
      console.log('🔧 检测到卡住的生成状态，正在重置...');
      updateProject((prevProject: ProjectState) => ({
        ...prevProject,
        shots: prevProject.shots.map(shot =>
          applyShotQuality({
            ...shot,
            keyframes: shot.keyframes?.map(kf => 
              kf.status === 'generating'
                ? { ...kf, status: 'failed' as const }
                : kf
            ),
            interval: shot.interval && shot.interval.status === 'generating'
              ? { ...shot.interval, status: 'failed' as const }
              : shot.interval,
            dubbing: shot.dubbing && shot.dubbing.status === 'generating'
              ? { ...shot.dubbing, status: 'failed' as const, error: '任务中断，请重新生成' }
              : shot.dubbing,
            nineGrid: shot.nineGrid && (shot.nineGrid.status === 'generating_panels' || shot.nineGrid.status === 'generating_image' || (shot.nineGrid.status as string) === 'generating')
              ? { ...shot.nineGrid, status: 'failed' as const }
              : shot.nineGrid
          }, prevProject.scriptData)
        )
      }));
    }
  }, []); // 进入导演页时执行一次，清理离开页面后遗留的 generating 状态

  /**
   * 上报生成状态给父组件，用于导航锁定
   * 检测所有可能的生成中状态：批量生成、单个关键帧、视频、九宫格、镜头拆分
   */
  useEffect(() => {
    const hasGeneratingKeyframes = project.shots.some(shot => 
      shot.keyframes?.some(kf => kf.status === 'generating')
    );
    const hasGeneratingVideo = project.shots.some(shot => 
      shot.interval?.status === 'generating'
    );
    const hasGeneratingDubbing = project.shots.some(
      shot => shot.dubbing?.status === 'generating'
    );
    const hasGeneratingNineGrid = project.shots.some(shot => 
      shot.nineGrid?.status === 'generating_panels' || shot.nineGrid?.status === 'generating_image'
    );
    
    const generating =
      !!batchProgress ||
      hasGeneratingKeyframes ||
      hasGeneratingVideo ||
      hasGeneratingDubbing ||
      hasGeneratingNineGrid ||
      isSplittingShot;
    onGeneratingChange?.(generating);
  }, [batchProgress, project.shots, isSplittingShot]);

  // 组件卸载时重置生成状态
  useEffect(() => {
    return () => {
      onGeneratingChange?.(false);
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timerId = setTimeout(() => setToastMessage(''), 1500);
    return () => clearTimeout(timerId);
  }, [toastMessage]);

  useEffect(() => {
    const shouldRefreshAssessment = (shot: Shot): boolean => {
      if (!shot.qualityAssessment) return true;
      if (
        shouldAssessShotAsStoryboardGrid(shot) &&
        shot.qualityAssessment.version >= 2 &&
        shot.qualityAssessment.version < QUALITY_V2_SCHEMA_VERSION
      ) {
        return true;
      }
      return shot.qualityAssessment.version < 2 && shot.qualityAssessment.version !== QUALITY_SCHEMA_VERSION;
    };
    const hasStaleAssessment = project.shots.some(shouldRefreshAssessment);
    if (!hasStaleAssessment) return;

    updateProject((prevProject: ProjectState) => ({
      ...prevProject,
      shots: prevProject.shots.map((shot) =>
        shouldRefreshAssessment(shot) ? applyShotQuality(shot, prevProject.scriptData) : shot
      ),
    }));
  }, [project.id, project.shots]);

  /**
   * 更新镜头
   */
  const updateShot = (shotId: string, transform: (s: Shot) => Shot) => {
    updateProject((prevProject: ProjectState) => ({
      ...prevProject,
      shots: prevProject.shots.map((shot) =>
        shot.id === shotId
          ? applyShotQuality(transform(shot), prevProject.scriptData)
          : shot
      )
    }));
  };

  const canApproveGeneratedVisualAnchor = (
    policy?: StageContractPolicyMetadata,
    nineGrid?: NineGridData
  ): { ok: boolean; reason?: string; warning?: string } => {
    if (!policy?.generationAudit) {
      return {
        ok: false,
        reason: '当前图片缺少生成审计记录，不能作为官方视频身份锚点。请重新生成后再验收。',
      };
    }
    if (policy.generationAudit.status === 'blocked') {
      return {
        ok: false,
        reason: '当前图片生成审计为 blocked，不能作为视频身份锚点。',
      };
    }
    if (policy.generationAudit.identityReference !== 'sent') {
      return {
        ok: false,
        reason: '当前图片没有把官方角色参考作为 provider 输入发送，不能作为官方视频身份锚点。',
      };
    }
    return {
      ok: true,
      warning: activeShot && getShotHasOfficialCasting(activeShot)
        ? formatRoleToStoryboardRiskWarning(nineGrid?.roleToStoryboardAcceptance)
        : undefined,
    };
  };

  const handleApproveNineGridIdentityAnchor = () => {
    if (!activeShot?.nineGrid?.imageUrl) {
      showAlert('请先生成网格分镜图片，再进行身份锚点验收。', { type: 'warning' });
      return;
    }

    const gate = canApproveGeneratedVisualAnchor(activeShot.nineGrid.contractPolicy, activeShot.nineGrid);
    if (!gate.ok) {
      showAlert(gate.reason || '当前网格分镜不能作为视频身份锚点。', { type: 'warning' });
      return;
    }

    const approvalMessage = gate.warning
      ? `${gate.warning}\n\n确认当前网格分镜中的角色身份、动作、场景和道具均已人工验收通过，并允许作为视频身份锚点？`
      : '确认当前网格分镜中的角色身份、动作、场景和道具均已人工验收通过，并允许作为视频身份锚点？';

    showAlert(
      approvalMessage,
      {
        type: 'warning',
        showCancel: true,
        confirmText: '确认通过',
        onConfirm: () => {
          updateShot(activeShot.id, (s) => {
            if (!s.nineGrid) return s;
            const storyboardAnchorId = s.nineGrid.id || `${s.id}:nine-grid`;
            return {
              ...s,
              nineGrid: {
                ...s.nineGrid,
                id: storyboardAnchorId,
                contractPolicy: (() => {
                  const approvedPolicy = approveStageContractPolicy(s.nineGrid.contractPolicy, {
                    id: storyboardAnchorId,
                    role: 'storyboard',
                  });
                  if (!gate.warning) return approvedPolicy;
                  const riskNote = `Manual video identity anchor approval accepted role-to-storyboard risk: ${s.nineGrid.roleToStoryboardAcceptance?.status || 'unknown'}.`;
                  return {
                    ...approvedPolicy,
                    riskNotes: Array.from(new Set([...(approvedPolicy.riskNotes || []), riskNote])),
                  };
                })(),
              },
            };
          });
          showAlert('网格分镜已通过人工验收，可作为视频身份锚点。', { type: 'success' });
        },
      }
    );
  };

  const handleApproveKeyframeIdentityAnchor = (type: 'start' | 'end') => {
    if (!activeShot) return;
    if (type !== 'start') {
      showAlert('当前视频身份锚点只允许使用首帧。', { type: 'warning' });
      return;
    }

    const keyframe = activeShot.keyframes?.find((item) => item.type === type);
    if (!keyframe?.imageUrl) {
      showAlert('请先准备首帧图片，再进行身份锚点验收。', { type: 'warning' });
      return;
    }
    if (keyframe.contractPolicy?.generationAudit?.status === 'blocked') {
      showAlert('当前首帧生成审计为 blocked，不能作为视频身份锚点。', { type: 'warning' });
      return;
    }

    showAlert(
      '确认当前首帧中的角色身份、场景和道具均已人工验收通过，并允许作为视频身份锚点？',
      {
        type: 'warning',
        showCancel: true,
        confirmText: '确认通过',
        onConfirm: () => {
          updateShot(activeShot.id, (s) => ({
            ...s,
            keyframes: s.keyframes?.map((item) => item.id === keyframe.id
              ? {
                  ...item,
                  contractPolicy: approveStageContractPolicy(item.contractPolicy, {
                    id: item.id,
                    role: 'keyframe',
                  }),
                }
              : item
            ) || [],
          }));
          showAlert('首帧已通过人工验收，可作为视频身份锚点。', { type: 'success' });
        },
      }
    );
  };

  const getShotReferencePackType = (
    shot: Shot,
    refResult?: { hasOfficialCharacterLock?: boolean },
    repairMode: boolean = false
  ): 'shot' | 'character-pack-lock' | 'character-pack-repair' => {
    if (repairMode) return 'character-pack-repair';
    if (refResult?.hasOfficialCharacterLock) return 'character-pack-lock';

    const hasLockedCharacter = (shot.characters || []).some((charId) => {
      const character = project.scriptData?.characters?.find((item) => String(item.id) === String(charId));
      return isCharacterCastingLocked(character);
    });

    return hasLockedCharacter ? 'character-pack-lock' : 'shot';
  };

  const toKeyframeSourceAssetRefs = (assetBundle: ShotAssetBundle): StageContractSourceAssetRef[] =>
    assetBundle.selectedReferences.map((reference) => ({
      id: reference.sourceAssetId,
      role: reference.role === 'turnaround' ? 'character' : reference.role,
      version: reference.sourceAssetVersion,
      reviewStatus: reference.reviewStatus,
    }));

  const buildKeyframeContractPolicy = (
    refResult: ReturnType<typeof getRefImagesForShot>,
    useAssetLockedKeyframe: boolean
  ) => {
    return buildStageContractPolicy({
      reviewStatus: 'pending-review',
      sourceAssets: toKeyframeSourceAssetRefs(refResult.assetBundle),
      fallbackPolicy: useAssetLockedKeyframe ? 'fallback' : 'none',
    });
  };

  const buildVideoContractPolicy = (
    shot: Shot,
    startKeyframe: Keyframe | undefined,
    endKeyframe: Keyframe | undefined,
    isExperimentalOfficialCastingPath: boolean,
    isNineGridMode: boolean
  ) => {
    const sourceAssets: StageContractSourceAssetRef[] = [];
    const videoAssetBundle = buildShotAssetBundle(shot, project.scriptData, 5);
    videoAssetBundle.selectedReferences
      .filter((reference) => reference.role === 'action')
      .forEach((reference) => {
        sourceAssets.push({
          id: reference.sourceAssetId,
          role: 'action',
          version: reference.sourceAssetVersion,
          reviewStatus: reference.reviewStatus,
        });
      });
    if (!isNineGridMode && startKeyframe?.id) {
      sourceAssets.push({
        id: startKeyframe.id,
        role: 'keyframe',
        reviewStatus: startKeyframe.contractPolicy?.reviewStatus || 'pending-review',
      });
    }
    if (!isNineGridMode && endKeyframe?.id) {
      sourceAssets.push({
        id: endKeyframe.id,
        role: 'keyframe',
        reviewStatus: endKeyframe.contractPolicy?.reviewStatus || 'pending-review',
      });
    }
    if (isNineGridMode && shot.nineGrid?.id) {
      sourceAssets.push({
        id: shot.nineGrid.id,
        role: 'storyboard',
        reviewStatus: shot.nineGrid.contractPolicy?.reviewStatus || 'pending-review',
      });
    }
    return buildStageContractPolicy({
      reviewStatus: isExperimentalOfficialCastingPath ? 'experimental' : 'pending-review',
      sourceAssets,
      fallbackPolicy: isExperimentalOfficialCastingPath ? 'experimental' : 'none',
      riskNotes: isExperimentalOfficialCastingPath
        ? ['video identity anchor is prompt-only and requires manual review']
        : [],
    });
  };

  const appendAuditRiskNotes = (
    existingRiskNotes: string[] = [],
    auditSummary?: ReturnType<typeof buildGenerationAuditSummary>
  ): string[] => {
    if (!auditSummary) return existingRiskNotes;
    return [
      ...existingRiskNotes,
      `audit ${auditSummary.auditSnapshotId}: ${auditSummary.target}/${auditSummary.status}, identity=${auditSummary.identityReference}, route=${auditSummary.frameRoute}, renderer=${auditSummary.renderer}`,
      ...auditSummary.riskNotes,
    ].filter(Boolean);
  };

  const appendShotLightweightPromptRecord = (
    shotId: string,
    input: {
      operation: string;
      modelId: string;
      resultText: string;
      userInputs?: string[];
      projectConfig?: string[];
      fixedRules?: string[];
    }
  ) => {
    const record = buildLightweightPromptSourceRecord(input);
    updateShot(shotId, (shot) => ({
      ...shot,
      generationMeta: {
        ...(shot.generationMeta || {}),
        lightweightPromptRecords: [
          ...(shot.generationMeta?.lightweightPromptRecords || []),
          {
            id: record.id,
            operation: record.operation,
            modelId: record.modelId,
            resultLength: record.resultLength,
            createdAt: record.createdAt,
          },
        ],
      },
    }));
  };

  const handleAIReassessQuality = async () => {
    if (!activeShot) return;
    const targetShotId = activeShot.id;
    setIsAIReassessing(true);

    try {
      const assessment = await assessShotQualityWithLLM(activeShot, project.scriptData);
      updateProject((prevProject: ProjectState) => ({
        ...prevProject,
        shots: prevProject.shots.map((shot) =>
          shot.id === targetShotId
            ? { ...shot, qualityAssessment: assessment }
            : shot
        )
      }));

      const sourceLabel = assessment.version >= 2 ? 'AI V2' : 'Rule V1 Fallback';
      showAlert(`质量评分已更新（${sourceLabel}）：${assessment.score} 分`, { type: 'success' });
    } catch (error: any) {
      if (onApiKeyError && onApiKeyError(error)) return;
      showAlert(`AI重评估失败：${formatUserFriendlyError(error, '请稍后重试。')}`, { type: 'error' });
    } finally {
      setIsAIReassessing(false);
    }
  };

  /**
   * 删除分镜
   */
  const handleDeleteShot = (shotId: string) => {
    const shot = project.shots.find(s => s.id === shotId);
    if (!shot) return;

    const shotIndex = project.shots.findIndex(s => s.id === shotId);
    const displayName = `SHOT ${String(shotIndex + 1).padStart(3, '0')}`;

    showAlert(`确定要删除 ${displayName} 吗？此操作不可撤销。`, {
      type: 'warning',
      showCancel: true,
      onConfirm: () => {
        // 如果当前选中的就是被删除的分镜，则关闭工作台
        if (activeShotId === shotId) {
          setActiveShotId(null);
        }
        updateProject((prevProject: ProjectState) => ({
          ...prevProject,
          shots: prevProject.shots.filter(s => s.id !== shotId)
        }));
        showAlert(`${displayName} 已删除`, { type: 'success' });
      }
    });
  };

  /**
   * 生成关键帧
   */
  const handleGenerateKeyframe = async (
    shot: Shot,
    type: 'start' | 'end',
    repairMode: boolean = false
  ) => {
    const existingKf = shot.keyframes?.find(k => k.type === type);
    const kfId = existingKf?.id || generateId(`kf-${shot.id}-${type}`);
    const startKf = shot.keyframes?.find(k => k.type === 'start');
    
    const rawBasePrompt = existingKf?.visualPrompt 
      ? extractBasePrompt(existingKf.visualPrompt, shot.actionSummary)
      : shot.actionSummary;

    const continuityHint = type === 'end' && startKf?.visualPrompt
      ? `【连贯性约束】结束帧必须与起始帧保持同一角色身份、服装主体、场景锚点与光照逻辑，并在构图和动作结果上体现明确变化。起始帧参考：${extractBasePrompt(startKf.visualPrompt, shot.actionSummary).slice(0, 200)}`
      : '';

    let basePrompt = continuityHint && !rawBasePrompt.includes('【连贯性约束】')
      ? `${rawBasePrompt}\n\n${continuityHint}`
      : rawBasePrompt;
    if (repairMode) {
      basePrompt = `${basePrompt}\n\n【角色定妆重修】在保留当前镜头构图、景别、机位、动作节奏和场景关系的前提下，严格按角色定妆标准回拉角色。必须优先保持同一角色脸部身份、头身比例、服装主体、材质纹理、渲染风格、主色关系和标志性配件，避免跑脸、换材质、换画风。`;
    }
    
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || '3d-animation';
    const negativePrompt = buildShotNegativePrompt(shot, visualStyle);

    // 获取道具信息用于提示词注入
    const propsInfo = getPropsInfoForShot(shot, project.scriptData);
    
    // 根据开关选择是否使用AI增强
    let prompt: string;
    if (useAIEnhancement) {
      try {
        prompt = await buildKeyframePromptWithAI(
          basePrompt,
          visualStyle,
          shot.cameraMovement,
          type,
          true,
          propsInfo,
          promptTemplates
        );
      } catch (error) {
        console.error('AI增强失败,使用基础提示词:', error);
        prompt = buildKeyframePrompt(
          basePrompt,
          visualStyle,
          shot.cameraMovement,
          type,
          propsInfo,
          promptTemplates
        );
      }
    } else {
      prompt = buildKeyframePrompt(
        basePrompt,
        visualStyle,
        shot.cameraMovement,
        type,
        propsInfo,
        promptTemplates
      );
    }

    const refResult = getRefImagesForShot(shot, project.scriptData);
    const identityShapeGuards = getIdentityShapeGuardsForShot(shot, project.scriptData);
    if (refResult.hasOfficialCharacterLock) {
      const identityBriefs = getShotCharacterIdentityBriefs(shot, project.scriptData);
      const identityPrompt = formatOfficialKeyframeIdentityLockForPrompt(identityBriefs, identityShapeGuards);
      prompt = `${identityPrompt}

${prompt}`;
    }
    const referenceImages = [...refResult.images];
    const continuityReferenceImage =
      repairMode && existingKf?.imageUrl && !referenceImages.includes(existingKf.imageUrl)
        ? existingKf.imageUrl
        : type === 'end' && startKf?.imageUrl && !referenceImages.includes(startKf.imageUrl)
        ? startKf.imageUrl
        : undefined;
    const dedupedReferenceCount = new Set(
      [...referenceImages, continuityReferenceImage]
        .filter((img): img is string => !!img)
        .map((img) => img.trim())
        .filter(Boolean)
    ).size;
    const effectiveReferenceCount = Math.min(5, dedupedReferenceCount);
    if (dedupedReferenceCount > 5) {
      const limitNote = continuityReferenceImage ? '（含连贯性参考图）' : '';
      setToastMessage(`参考图数量 ${dedupedReferenceCount} 超过模型上限，已自动限制为 5 张${limitNote}。`);
    }

    const activeImageModel = getActiveImageModel() as any;
    const preflightResult = runKeyframePreflight({
      prompt,
      negativePrompt,
      hasCharacters: (shot.characters?.length || 0) > 0,
      frameType: type,
      hasStartFrameImage: !!startKf?.imageUrl,
      referenceImageCount: effectiveReferenceCount,
      aspectRatio: keyframeAspectRatio,
      supportedAspectRatios: activeImageModel?.params?.supportedAspectRatios,
    });

    if (!preflightResult.canProceed) {
      const errorIssues = preflightResult.issues.filter((issue) => issue.severity === 'error');
      showAlert(`关键帧预检未通过：\n${formatLintIssues(errorIssues)}`, { type: 'warning' });
      return;
    }

    const warningIssues = preflightResult.issues.filter((issue) => issue.severity === 'warning');
    if (warningIssues.length > 0) {
      setToastMessage(`关键帧预检提醒：\n${formatLintIssues(warningIssues)}`);
    }

    const referencePackType = getShotReferencePackType(shot, refResult, repairMode);
    const preparedKeyframeRequest = prepareKeyframeGenerationRequest({
      payload: {
        prompt,
        negativePrompt,
        modelId: getActiveImageModel()?.id || 'unknown',
        aspectRatio: keyframeAspectRatio,
        frameType: type,
        repairMode,
        referencePackType,
        referenceImages,
        continuityReferenceImage,
      },
      audit: {
        shotId: shot.id,
        promptSource: existingKf?.visualPrompt ? 'edited' : 'generated',
        selectedReferences: refResult.assetBundle.selectedReferences,
        droppedReferences: refResult.assetBundle.droppedReferences,
        identityShapeGuards,
        preflightIssues: preflightResult.issues,
      },
    });

    const promptVersions = updatePromptWithVersion(
      existingKf?.visualPrompt,
      preparedKeyframeRequest.payload.prompt,
      existingKf?.promptVersions,
      'ai-generated',
      `Generate ${type} keyframe`
    );

    // 立即设置生成状态，显示loading
    updateShot(shot.id, (s) => {
      const generatingKeyframe = {
        ...createKeyframe(kfId, type, preparedKeyframeRequest.payload.prompt, undefined, 'generating'),
        promptVersions,
      };
      return updateKeyframeInShot(s, type, generatingKeyframe);
    });

    try {
      const useAssetLockedKeyframe = refResult.hasOfficialCharacterLock && !!refResult.images[0];
      const url = useAssetLockedKeyframe
        ? await generateAssetLockedKeyframeImage({
            turnaroundSheetImage: refResult.images[0],
            frameType: preparedKeyframeRequest.payload.frameType,
          })
        : await generateImage(
            preparedKeyframeRequest.payload.prompt,
            preparedKeyframeRequest.payload.referenceImages,
            preparedKeyframeRequest.payload.aspectRatio,
            false,
            refResult.hasTurnaround,
            preparedKeyframeRequest.payload.negativePrompt,
            preparedKeyframeRequest.payload.continuityReferenceImage
              ? {
                  continuityReferenceImage: preparedKeyframeRequest.payload.continuityReferenceImage,
                  referencePackType: preparedKeyframeRequest.payload.referencePackType,
                }
              : { referencePackType: preparedKeyframeRequest.payload.referencePackType }
          );

      updateShot(shot.id, (s) => {
        const baseContractPolicy = buildKeyframeContractPolicy(refResult, useAssetLockedKeyframe);
        const keyframeAuditSummary = buildGenerationAuditSummary(preparedKeyframeRequest.audit);
        const completedKeyframe = {
          ...createKeyframe(kfId, type, preparedKeyframeRequest.payload.prompt, url, 'completed'),
          promptVersions,
          contractPolicy: {
            ...baseContractPolicy,
            artifact: {
              ...(baseContractPolicy.artifact || {}),
              auditSnapshotId: preparedKeyframeRequest.audit.id,
              requestFingerprint: preparedKeyframeRequest.audit.id,
            },
            generationAudit: keyframeAuditSummary,
            riskNotes: appendAuditRiskNotes(baseContractPolicy.riskNotes, keyframeAuditSummary),
          },
        };
        return updateKeyframeInShot(s, type, completedKeyframe);
      });
      if (repairMode) {
        showAlert(`已生成定妆重修${type === 'start' ? '起始帧' : '结束帧'}，结果需人工复核。`, { type: 'success' });
      }
    } catch (e: any) {
      console.error(e);
      updateShot(shot.id, (s) => {
        const failedKeyframe = {
          ...createKeyframe(kfId, type, preparedKeyframeRequest.payload.prompt, undefined, 'failed'),
          promptVersions,
          contractPolicy: {
            ...buildKeyframeContractPolicy(refResult, false),
            reviewStatus: 'rejected' as const,
            blockedReason: formatUserFriendlyError(e, '图片生成失败，请稍后重试。'),
            generationAudit: buildGenerationAuditSummary(preparedKeyframeRequest.audit),
          },
        };
        return updateKeyframeInShot(s, type, failedKeyframe);
      });
      
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`生成失败: ${formatUserFriendlyError(e, '图片生成失败，请稍后重试。')}`, { type: 'error' });
    }
  };

  const handleRepairKeyframeWithCasting = async (type: 'start' | 'end') => {
    if (!activeShot) return;

    const hasOfficialLock = (activeShot.characters || []).some((charId) => {
      const character = project.scriptData?.characters?.find((item) => String(item.id) === String(charId));
      return isCharacterCastingLocked(character);
    });
    if (!hasOfficialLock) {
      showAlert('当前镜头没有已锁定角色定妆的角色，无法执行定妆重修。', { type: 'warning' });
      return;
    }

    const targetFrame = activeShot.keyframes?.find((keyframe) => keyframe.type === type);
    if (!targetFrame?.imageUrl) {
      showAlert('请先生成关键帧，再执行定妆重修。', { type: 'warning' });
      return;
    }

    await handleGenerateKeyframe(activeShot, type, true);
  };

  /**
   * 上传关键帧图片
   */
  const handleUploadKeyframeImage = async (shot: Shot, type: 'start' | 'end') => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (!file) return;
      
      if (!file.type.startsWith('image/')) {
        showAlert('请选择图片文件！', { type: 'warning' });
        return;
      }
      
      try {
        const base64Url = await convertImageToBase64(file);
        const existingKf = shot.keyframes?.find(k => k.type === type);
        const kfId = existingKf?.id || generateId(`kf-${shot.id}-${type}`);
        
        updateShot(shot.id, (s) => {
          const visualPrompt = existingKf?.visualPrompt || shot.actionSummary;
          const uploadedKeyframe = {
            ...createKeyframe(kfId, type, visualPrompt, base64Url, 'completed'),
            promptVersions: existingKf?.promptVersions,
          };
          return updateKeyframeInShot(s, type, uploadedKeyframe);
        });
      } catch (error) {
        showAlert('读取文件失败！', { type: 'error' });
      }
    };
    
    input.click();
  };

  /**
   * 生成视频
   * @param shot - 镜头数据
   * @param aspectRatio - 横竖屏比例
  * @param duration - 视频时长（仅异步模型有效）
   * @param modelId - 视频模型 ID
   */
  const handleGenerateVideo = async (
    shot: Shot,
    aspectRatio: AspectRatio = '16:9',
    duration: VideoDuration = 8,
    modelId?: string
  ) => {
    const sKf = shot.keyframes?.find(k => k.type === 'start');
    const eKf = shot.keyframes?.find(k => k.type === 'end');
    
    // 使用传入的 modelId 或默认模型
    const selectedModelInput: string = modelId || shot.videoModel || resolvedDefaultVideoModelId;
    const selectedModelRouting = resolveVideoModelRouting(selectedModelInput);
    const selectedModel = selectedModelInput;
    const videoInputMode = shot.videoInputMode || getRecommendedVideoInputMode(selectedModel);
    const isNineGridMode = videoInputMode === 'storyboard-grid' && hasApprovedStoryboardGridAnchor(shot, videoInputMode);

    if (videoInputMode === 'storyboard-grid' && !isNineGridMode) {
      const roleAcceptanceStatus = shot.nineGrid?.roleToStoryboardAcceptance?.status;
      const reason = !shot.nineGrid?.imageUrl
        ? '请先生成九宫分镜图片。'
        : shot.nineGrid.contractPolicy?.reviewStatus !== 'approved'
          ? '请先人工验收九宫身份锚点。'
          : roleAcceptanceStatus === 'rejected'
            ? '角色一致性未通过，不能进入视频身份锚点。'
            : '九宫分镜尚未满足视频身份锚点条件。';
      return showAlert(reason, { type: 'warning' });
    }

    // 普通关键帧模式必须有起始帧
    if (!isNineGridMode && !sKf?.imageUrl) {
      return showAlert("请先生成起始帧！", { type: 'warning' });
    }

    const projectLanguage = project.language || project.scriptData?.language || '中文';
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
    
    const rawRoutedFrames = routeVideoFrameInputs(
      selectedModel,
      sKf?.imageUrl,
      eKf?.imageUrl,
      videoInputMode
    );
    const routedFrames = isNineGridMode
      ? {
          ...rawRoutedFrames,
          startImage: undefined,
          endImage: undefined,
          ignoredEndFrame: !!eKf?.imageUrl,
        }
      : rawRoutedFrames;
    let videoReferences: VideoReferenceInput[];
    try {
      videoReferences = isNineGridMode
        ? await resolveStoryboardGridVideoReferences(shot.nineGrid)
        : resolveVideoReferenceInputs(shot, routedFrames, false);
    } catch (error: any) {
      return showAlert(`九宫分镜裁切失败: ${error.message || error}`, { type: 'error' });
    }
    if (
      isNineGridMode &&
      isSeedanceOfficialRoleVideoModel(selectedModel) &&
      videoReferences.some((reference) => reference.role === 'reference_image')
    ) {
      try {
        const optimization = await optimizeSeedanceOfficialVideoReferencesForSubmit(videoReferences);
        videoReferences = optimization.references;
        if (optimization.report.optimizedCount > 0) {
          setToastMessage(
            `九宫参考已压缩：${optimization.report.totalOriginalPayloadChars} -> ` +
            `${optimization.report.totalPayloadChars} chars`
          );
        }
      } catch (error: any) {
        return showAlert(error?.message || '九宫参考图片过大，请压缩后重试。', { type: 'warning' });
      }
    }
    const routedEndKeyframeId = routedFrames.endImage ? (eKf?.id || '') : '';

    if (routedFrames.ignoredEndFrame) {
      if (videoInputMode === 'storyboard-grid' && !!eKf?.imageUrl) {
        setToastMessage('网格分镜模式已启用：视频生成将使用 9 张分镜参考图，首尾帧输入已自动忽略。');
      } else {
        const modelName = selectedModelRouting.family === 'sora'
          ? 'Sora'
          : selectedModelRouting.family === 'doubao-task'
            ? 'Doubao Task'
            : selectedModel;
        setToastMessage(`能力路由：${modelName} 当前只使用首帧，已自动忽略尾帧输入。`);
      }
    }

    let videoPrompt = (shot.interval?.videoPrompt || '').trim();
    if (!videoPrompt) {
      videoPrompt = buildVideoPrompt(
        shot.actionSummary,
        shot.cameraMovement,
        selectedModel,
        projectLanguage,
        visualStyle,
        isNineGridMode ? shot.nineGrid : undefined,
        duration,
        {
          hasStartFrame: !!routedFrames.startImage,
          hasEndFrame: !!routedFrames.endImage,
        },
        promptTemplates
      );
    }
    const identityAnchorStatus = resolveVideoIdentityAnchorStatus(shot, Boolean(isNineGridMode));
    videoPrompt = buildVideoOfficialCastingPrompt(videoPrompt, shot, identityAnchorStatus);
    if (isNineGridMode) {
      const panelCountForGuard = shot.nineGrid?.layout?.panelCount || shot.nineGrid?.panels?.length || 9;
      videoPrompt = ensureNineGridVideoPromptGuardrails(videoPrompt, panelCountForGuard, projectLanguage, promptTemplates);
    }

    const videoPromptLength = Array.from(videoPrompt).length;
    if (videoPromptLength > 5000) {
      const compressionResult = await compressPromptWithLLM({
        text: videoPrompt,
        maxChars: 4920,
        mode: 'video',
        timeoutMs: 45000,
      });
      if (compressionResult.compressed) {
        videoPrompt = compressionResult.text;
        setToastMessage(
          `Video prompt compressed by ${compressionResult.model}: ` +
          `${compressionResult.originalLength} -> ${compressionResult.finalLength} chars`
        );
      }
    }

    const selectedModelConfig = (getModelById(selectedModelInput) || getModelById(selectedModel)) as any;
    const preflightResult = runVideoPreflight({
      prompt: videoPrompt,
      inputMode: isNineGridMode ? 'storyboard-grid' : 'keyframes',
      hasStartFrame: !!routedFrames.startImage,
      hasEndFrame: !!routedFrames.endImage,
      referenceImageCount: videoReferences.length,
      modelId: selectedModel,
      supportsEndFrame: selectedModelRouting.supportsEndFrame,
      aspectRatio,
      supportedAspectRatios: selectedModelConfig?.params?.supportedAspectRatios,
      duration,
      supportedDurations: selectedModelConfig?.params?.supportedDurations,
    });

    if (!preflightResult.canProceed) {
      const errorIssues = preflightResult.issues.filter((issue) => issue.severity === 'error');
      showAlert(`视频预检未通过：\n${formatLintIssues(errorIssues)}`, { type: 'warning' });
      return;
    }

    const warningIssues = preflightResult.issues.filter((issue) => issue.severity === 'warning');
    if (warningIssues.length > 0) {
      setToastMessage(`视频预检提醒：\n${formatLintIssues(warningIssues)}`);
    }

    const identityShapeGuards = getIdentityShapeGuardsForShot(shot, project.scriptData);
    const videoAssetBundle = buildShotAssetBundle(shot, project.scriptData, 5);
    const preparedVideoRequest = prepareVideoGenerationRequest({
      payload: {
        prompt: videoPrompt,
        startImage: routedFrames.startImage,
        endImage: routedFrames.endImage,
        references: videoReferences,
        modelId: selectedModel,
        aspectRatio,
        duration,
      },
      audit: {
        shotId: shot.id,
        promptSource: shot.interval?.videoPrompt ? 'edited' : 'generated',
        providerId: selectedModelConfig?.providerId,
        modelRouting: selectedModelRouting,
        routedFrames,
        sentFrameReferences: resolveSentVideoFrameReferences(shot, Boolean(isNineGridMode)),
        candidateReferences: videoAssetBundle.selectedReferences,
        preflightIssues: preflightResult.issues,
        officialPackConstraintInPrompt: getShotHasOfficialCasting(shot),
        identityShapeGuards,
      },
    });
    
    const intervalId = shot.interval?.id || generateId(`int-${shot.id}`);
    const intervalPromptVersions = updatePromptWithVersion(
      shot.interval?.videoPrompt,
      preparedVideoRequest.payload.prompt,
      shot.interval?.promptVersions,
      'ai-generated',
      `Generate video (${preparedVideoRequest.payload.modelId})`
    );
    
    // 更新 shot 的 videoModel
    updateShot(shot.id, (s) => ({
      ...s,
      videoModel: preparedVideoRequest.payload.modelId as any,
      interval: s.interval ? { ...s.interval, status: 'generating', videoPrompt: preparedVideoRequest.payload.prompt, promptVersions: intervalPromptVersions } : {
        id: intervalId,
        startKeyframeId: sKf?.id || '',
        endKeyframeId: routedEndKeyframeId,
        duration: preparedVideoRequest.payload.duration,
        motionStrength: 5,
        videoPrompt: preparedVideoRequest.payload.prompt,
        promptVersions: intervalPromptVersions,
        status: 'generating'
      }
    }));
    
    try {
      const videoUrl = await generateVideo(
        preparedVideoRequest.payload.prompt,
        {
          model: preparedVideoRequest.payload.modelId,
          aspectRatio: preparedVideoRequest.payload.aspectRatio,
          duration: preparedVideoRequest.payload.duration,
          references: preparedVideoRequest.payload.references,
          returnLastFrame: !!preparedVideoRequest.payload.references?.some((reference) => reference.role === 'last_frame'),
        }
      );
      const persistedVideoUrl = await persistVideoReference(videoUrl, {
        projectId: project.projectId || project.id,
        episodeId: project.id,
        shotId: shot.id,
      });
      const videoContractPolicy = buildVideoContractPolicy(
        shot,
        sKf,
        eKf,
        identityAnchorStatus === 'prompt-only',
        Boolean(isNineGridMode)
      );
      const videoContractPolicyWithAudit = {
        ...videoContractPolicy,
        artifact: {
          ...(videoContractPolicy.artifact || {}),
          auditSnapshotId: preparedVideoRequest.audit.id,
          requestFingerprint: preparedVideoRequest.audit.id,
        },
        generationAudit: buildGenerationAuditSummary(preparedVideoRequest.audit),
      };
      videoContractPolicyWithAudit.riskNotes = [
        ...appendAuditRiskNotes(
          videoContractPolicy.riskNotes,
          videoContractPolicyWithAudit.generationAudit
        ),
        ...preparedVideoRequest.audit.riskNotes,
      ];

      updateShot(shot.id, (s) => ({
        ...s,
        interval: s.interval ? {
          ...s.interval,
          videoUrl: persistedVideoUrl,
          status: 'completed',
          promptVersions: intervalPromptVersions,
          contractPolicy: videoContractPolicyWithAudit,
        } : {
          id: intervalId,
          startKeyframeId: sKf?.id || '',
          endKeyframeId: routedEndKeyframeId,
          duration: preparedVideoRequest.payload.duration,
          motionStrength: 5,
          videoPrompt: preparedVideoRequest.payload.prompt,
          promptVersions: intervalPromptVersions,
          videoUrl: persistedVideoUrl,
          status: 'completed',
          contractPolicy: videoContractPolicyWithAudit,
        }
      }));
    } catch (e: any) {
      console.error(e);
      const friendlyVideoError = formatUserFriendlyError(e, '请稍后重试。');
      const providerErrorSummary = summarizeProviderError(e?.message || String(e || ''));
      const failedGenerationAudit = buildGenerationAuditSummary(preparedVideoRequest.audit);
      const baseFailedVideoContractPolicy = buildVideoContractPolicy(
        shot,
        sKf,
        eKf,
        identityAnchorStatus === 'prompt-only',
        Boolean(isNineGridMode)
      );
      const failedVideoContractPolicy = {
        ...baseFailedVideoContractPolicy,
        reviewStatus: 'rejected' as const,
        blockedReason: friendlyVideoError,
        artifact: {
          ...(baseFailedVideoContractPolicy.artifact || {}),
          auditSnapshotId: preparedVideoRequest.audit.id,
          requestFingerprint: preparedVideoRequest.audit.id,
        },
        generationAudit: failedGenerationAudit,
        riskNotes: [
          ...appendAuditRiskNotes(
            baseFailedVideoContractPolicy.riskNotes,
            failedGenerationAudit
          ),
          ...(providerErrorSummary ? [`失败原因：${providerErrorSummary}`] : []),
        ],
      };
      updateShot(shot.id, (s) => ({
        ...s,
        interval: s.interval ? {
          ...s.interval,
          status: 'failed',
          promptVersions: intervalPromptVersions,
          contractPolicy: failedVideoContractPolicy,
        } : {
          id: intervalId,
          startKeyframeId: sKf?.id || '',
          endKeyframeId: routedEndKeyframeId,
          duration: duration,
          motionStrength: 5,
          videoPrompt,
          promptVersions: intervalPromptVersions,
          status: 'failed',
          contractPolicy: failedVideoContractPolicy,
        }
      }));
      
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`视频生成失败: ${friendlyVideoError}`, { type: 'error' });
    }
  };

  /**
   * 生成镜头配音（旁白 / 对话）
   */
  const handleGenerateDubbing = async (
    shot: Shot,
    mode: DubbingMode,
    text: string,
    modelId?: string
  ) => {
    const cleanText = (text || '').trim();
    if (!cleanText) {
      showAlert(mode === 'dialogue' ? '请先填写对话文本' : '请先填写旁白文本', { type: 'warning' });
      return;
    }

    const selectedModelId = modelId || shot.dubbing?.modelId || getActiveAudioModel()?.id || 'gpt-audio-1.5';

    updateShot(shot.id, (s) => ({
      ...s,
      dubbing: {
        mode,
        text: cleanText,
        modelId: selectedModelId,
        status: 'generating',
      },
    }));

    try {
      const result = await generateDubbingAudio({
        text: cleanText,
        mode,
        model: selectedModelId,
        language: project.language || project.scriptData?.language || '中文',
      });
      const audioAuditSummary = buildAudioAuditSummary({
        shotId: shot.id,
        text: cleanText,
        mode,
        language: project.language || project.scriptData?.language || '中文',
        modelId: selectedModelId,
        voice: result.usedVoice,
        outputFormat: result.usedFormat,
        audioDataUrl: result.audioDataUrl,
      });

      updateShot(shot.id, (s) => ({
        ...s,
        dubbing: {
          mode,
          text: cleanText,
          modelId: selectedModelId,
          voice: result.usedVoice,
          outputFormat: result.usedFormat,
          transcript: result.transcript,
          audioUrl: result.audioDataUrl,
          status: 'completed',
          generatedAt: Date.now(),
          auditSummary: audioAuditSummary,
        },
      }));

      showAlert('配音生成成功', { type: 'success' });
    } catch (e: any) {
      console.error('配音生成失败:', e);

      updateShot(shot.id, (s) => ({
        ...s,
        dubbing: {
          mode,
          text: cleanText,
          modelId: selectedModelId,
          status: 'failed',
          error: formatUserFriendlyError(e, '配音生成失败，请稍后重试。'),
        },
      }));

      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`配音生成失败: ${formatUserFriendlyError(e, '请稍后重试。')}`, { type: 'error' });
    }
  };

  /**
   * 复制上一镜头的结束帧
   */
  const handleCopyPreviousEndFrame = () => {
    if (activeShotIndex === 0 || !activeShot) return;
    
    const previousShot = project.shots[activeShotIndex - 1];
    const previousEndKf = previousShot?.keyframes?.find(k => k.type === 'end');
    
    if (!previousEndKf?.imageUrl) {
      showAlert("上一个镜头还没有生成结束帧", { type: 'warning' });
      return;
    }
    
    const existingStartKf = activeShot.keyframes?.find(k => k.type === 'start');
    const newStartKfId = existingStartKf?.id || generateId(`kf-${activeShot.id}-start`);
    
    updateShot(activeShot.id, (s) => {
      return updateKeyframeInShot(
        s, 
        'start', 
        createKeyframe(newStartKfId, 'start', previousEndKf.visualPrompt, previousEndKf.imageUrl, 'completed')
      );
    });
  };

  /**
   * 复制下一镜头的起始帧到当前镜头的结束帧
   */
  const handleCopyNextStartFrame = () => {
    if (activeShotIndex >= project.shots.length - 1 || !activeShot) return;
    
    const nextShot = project.shots[activeShotIndex + 1];
    const nextStartKf = nextShot?.keyframes?.find(k => k.type === 'start');
    
    if (!nextStartKf?.imageUrl) {
      showAlert("下一个镜头还没有生成起始帧", { type: 'warning' });
      return;
    }
    
    const existingEndKf = activeShot.keyframes?.find(k => k.type === 'end');
    const newEndKfId = existingEndKf?.id || generateId(`kf-${activeShot.id}-end`);
    
    updateShot(activeShot.id, (s) => {
      return updateKeyframeInShot(
        s, 
        'end', 
        createKeyframe(newEndKfId, 'end', nextStartKf.visualPrompt, nextStartKf.imageUrl, 'completed')
      );
    });
  };

  /**
   * 批量生成关键帧
   */
  const handleBatchGenerateImages = async () => {
    const isRegenerate = allStartFramesGenerated;
    
    let shotsToProcess = [];
    if (isRegenerate) {
      showAlert("确定要重新生成所有镜头的首帧吗？这将覆盖现有图片。", {
        type: 'warning',
        showCancel: true,
        onConfirm: async () => {
          shotsToProcess = [...project.shots];
          await executeBatchGenerate(shotsToProcess, isRegenerate);
        }
      });
      return;
    } else {
      shotsToProcess = project.shots.filter(s => !s.keyframes?.find(k => k.type === 'start')?.imageUrl);
    }
    
    if (shotsToProcess.length === 0) return;
    await executeBatchGenerate(shotsToProcess, isRegenerate);
  };

  const executeBatchGenerate = async (shotsToProcess: any[], isRegenerate: boolean) => {
    if (shotsToProcess.length === 0) return;
    setBatchProgress({
      current: 0,
      total: shotsToProcess.length,
      message: isRegenerate ? "正在重新生成所有首帧..." : "正在批量生成缺失的首帧..."
    });

    try {
      for (let i = 0; i < shotsToProcess.length; i++) {
        if (i > 0) await delay(DEFAULTS.batchGenerateDelay);

        const shot = shotsToProcess[i];
        setBatchProgress({
          current: i + 1,
          total: shotsToProcess.length,
          message: `正在生成镜头 ${i+1}/${shotsToProcess.length}...`
        });

        try {
          await handleGenerateKeyframe(shot, 'start');
        } catch (e: any) {
          console.error(`Failed to generate for shot ${shot.id}`, e);
          if (onApiKeyError && onApiKeyError(e)) {
            return;
          }
        }
      }
    } finally {
      setBatchProgress(null);
    }
  };

  /**
   * 保存编辑内容
   */
  const handleSaveEdit = () => {
    if (!editModal || !activeShot) return;
    
    switch (editModal.type) {
      case 'action':
        updateShot(activeShot.id, (s) => ({ ...s, actionSummary: editModal.value }));
        break;
      case 'dialogue':
        updateShot(activeShot.id, (s) => ({
          ...s,
          dialogue: editModal.value.trim() || undefined
        }));
        break;
      case 'keyframe':
        updateShot(activeShot.id, (s) => ({
          ...s,
          keyframes: s.keyframes?.map((kf) => {
            if (kf.type !== editModal.frameType) return kf;
            return {
              ...kf,
              visualPrompt: editModal.value,
              promptVersions: updatePromptWithVersion(
                kf.visualPrompt,
                editModal.value,
                kf.promptVersions,
                'manual-edit',
                `Manual ${kf.type} keyframe edit`
              ),
            };
          }) || []
        }));
        break;
      case 'video':
        updateShot(activeShot.id, (s) => ({
          ...s,
          interval: s.interval ? {
            ...s.interval,
            videoPrompt: editModal.value,
            promptVersions: updatePromptWithVersion(
              s.interval.videoPrompt,
              editModal.value,
              s.interval.promptVersions,
              'manual-edit',
              'Manual video prompt edit'
            ),
          } : {
            id: generateId(`int-${s.id}`),
            startKeyframeId: s.keyframes?.find((kf) => kf.type === 'start')?.id || '',
            endKeyframeId: s.keyframes?.find((kf) => kf.type === 'end')?.id || '',
            duration:
              Number(s.interval?.duration) ||
              getModelDefaultDuration(s.videoModel || resolvedDefaultVideoModelId),
            motionStrength: s.interval?.motionStrength ?? 5,
            videoPrompt: editModal.value,
            promptVersions: updatePromptWithVersion(
              undefined,
              editModal.value,
              undefined,
              'manual-edit',
              'Manual video prompt edit'
            ),
            status: s.interval?.status || 'pending',
          }
        }));
        break;
    }
    
    setEditModal(null);
  };

  /**
   * AI生成动作建议
   */
  const handleGenerateAIAction = async () => {
    if (!activeShot) return;
    
    const startKf = activeShot.keyframes?.find(k => k.type === 'start');
    const endKf = activeShot.keyframes?.find(k => k.type === 'end');
    
    // 检查是否有首帧和尾帧
    if (!startKf?.visualPrompt && !endKf?.visualPrompt) {
      showAlert('请先生成或编辑首帧和尾帧的提示词，以便AI更好地理解场景', { type: 'warning' });
      return;
    }
    
    setIsAIGenerating(true);
    
    try {
      const startPrompt = startKf?.visualPrompt || activeShot.actionSummary || '未定义的起始场景';
      const endPrompt = endKf?.visualPrompt || activeShot.actionSummary || '未定义的结束场景';
      const cameraMovement = activeShot.cameraMovement || '平移';
      const modelDuration = getModelDefaultDuration(activeShot.videoModel || resolvedDefaultVideoModelId);
      const planningDuration = Number(project.scriptData?.planningShotDuration) || modelDuration;
      const targetDurationSeconds = Math.max(1, Number(activeShot.interval?.duration) || planningDuration);
      
      const aiInstruction =
        editModal && editModal.type === 'action'
          ? editModal.aiInstruction?.trim()
          : undefined;

      const suggestion = await generateActionSuggestion(
        startPrompt,
        endPrompt,
        cameraMovement,
        aiInstruction,
        undefined,
        targetDurationSeconds,
        promptTemplates
      );
      appendShotLightweightPromptRecord(activeShot.id, {
        operation: 'ai-action-suggestion',
        modelId: project.shotGenerationModel || project.scriptData?.shotGenerationModel || 'gpt-5.2',
        resultText: suggestion,
        userInputs: [startPrompt, endPrompt, cameraMovement, aiInstruction || ''],
        projectConfig: [`targetDurationSeconds: ${targetDurationSeconds}`],
        fixedRules: ['generate motion/action suggestion from keyframe prompts'],
      });
      
      // 更新编辑框的内容
      if (editModal && editModal.type === 'action') {
        setEditModal({ ...editModal, value: suggestion });
      }
    } catch (e: any) {
      console.error('AI动作生成失败:', e);
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`AI动作生成失败: ${e.message}`, { type: 'error' });
    } finally {
      setIsAIGenerating(false);
    }
  };

  /**
   * AI优化关键帧提示词（单个）
   */
  const handleOptimizeKeyframeWithAI = async (type: 'start' | 'end') => {
    if (!activeShot) return;
    
    const scene = project.scriptData?.scenes.find(s => String(s.id) === String(activeShot.sceneId));
    if (!scene) {
      showAlert('找不到场景信息', { type: 'warning' });
      return;
    }
    
    setIsAIGenerating(true);
    
    try {
      // 获取角色信息
      const characterNames: string[] = [];
      if (activeShot.characters && project.scriptData?.characters) {
        activeShot.characters.forEach(charId => {
          const char = project.scriptData?.characters.find(c => String(c.id) === String(charId));
          if (char) characterNames.push(char.name);
        });
      }
      
      const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
      const actionSummary = activeShot.actionSummary || '未定义的动作';
      const cameraMovement = activeShot.cameraMovement || '平移';
      
      const optimizedPrompt = await optimizeKeyframePrompt(
        type,
        actionSummary,
        cameraMovement,
        {
          location: scene.location,
          time: scene.time,
          atmosphere: scene.atmosphere
        },
        characterNames,
        visualStyle,
        undefined,
        promptTemplates
      );
      appendShotLightweightPromptRecord(activeShot.id, {
        operation: 'keyframe-prompt-optimization',
        modelId: project.shotGenerationModel || project.scriptData?.shotGenerationModel || 'gpt-5.2',
        resultText: optimizedPrompt,
        userInputs: [actionSummary, cameraMovement, characterNames.join(', ')],
        projectConfig: [`visualStyle: ${visualStyle}`, `frameType: ${type}`],
        fixedRules: ['optimize single keyframe prompt'],
      });
      
      // 更新关键帧的visualPrompt
      const existingKf = activeShot.keyframes?.find(k => k.type === type);
      const kfId = existingKf?.id || generateId(`kf-${activeShot.id}-${type}`);
      
      updateShot(activeShot.id, (s) => {
        return updateKeyframeInShot(
          s,
          type,
          createKeyframe(kfId, type, optimizedPrompt, existingKf?.imageUrl, existingKf?.status || 'pending')
        );
      });
      
      showAlert(`${type === 'start' ? '起始帧' : '结束帧'}提示词已优化`, { type: 'success' });
    } catch (e: any) {
      console.error('AI优化失败:', e);
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`AI优化失败: ${e.message}`, { type: 'error' });
    } finally {
      setIsAIGenerating(false);
    }
  };

  /**
   * AI一次性优化起始帧和结束帧（推荐）
   */
  const handleOptimizeBothKeyframes = async () => {
    if (!activeShot) return;
    
    const scene = project.scriptData?.scenes.find(s => String(s.id) === String(activeShot.sceneId));
    if (!scene) {
      showAlert('找不到场景信息', { type: 'warning' });
      return;
    }
    
    setIsAIGenerating(true);
    
    try {
      // 获取角色信息
      const characterNames: string[] = [];
      if (activeShot.characters && project.scriptData?.characters) {
        activeShot.characters.forEach(charId => {
          const char = project.scriptData?.characters.find(c => String(c.id) === String(charId));
          if (char) characterNames.push(char.name);
        });
      }
      
      const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
      const actionSummary = activeShot.actionSummary || '未定义的动作';
      const cameraMovement = activeShot.cameraMovement || '平移';
      
      const result = await optimizeBothKeyframes(
        actionSummary,
        cameraMovement,
        {
          location: scene.location,
          time: scene.time,
          atmosphere: scene.atmosphere
        },
        characterNames,
        visualStyle,
        undefined,
        promptTemplates
      );
      appendShotLightweightPromptRecord(activeShot.id, {
        operation: 'keyframe-both-prompt-optimization',
        modelId: project.shotGenerationModel || project.scriptData?.shotGenerationModel || 'gpt-5.2',
        resultText: `${result.startPrompt}\n\n${result.endPrompt}`,
        userInputs: [actionSummary, cameraMovement, characterNames.join(', ')],
        projectConfig: [`visualStyle: ${visualStyle}`],
        fixedRules: ['optimize start and end keyframe prompts together'],
      });
      
      // 同时更新起始帧和结束帧
      const startKf = activeShot.keyframes?.find(k => k.type === 'start');
      const endKf = activeShot.keyframes?.find(k => k.type === 'end');
      const startKfId = startKf?.id || generateId(`kf-${activeShot.id}-start`);
      const endKfId = endKf?.id || generateId(`kf-${activeShot.id}-end`);
      
      updateShot(activeShot.id, (s) => {
        let updated = updateKeyframeInShot(
          s,
          'start',
          createKeyframe(startKfId, 'start', result.startPrompt, startKf?.imageUrl, startKf?.status || 'pending')
        );
        updated = updateKeyframeInShot(
          updated,
          'end',
          createKeyframe(endKfId, 'end', result.endPrompt, endKf?.imageUrl, endKf?.status || 'pending')
        );
        return updated;
      });
      
      showAlert('起始帧和结束帧提示词已优化', { type: 'success' });
    } catch (e: any) {
      console.error('AI优化失败:', e);
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`AI优化失败: ${e.message}`, { type: 'error' });
    } finally {
      setIsAIGenerating(false);
    }
  };

  /**
   * AI拆分镜头
   * 将单个镜头拆分为多个细致的子镜头（按景别和视角）
   */
  const handleSplitShot = async (shot: Shot) => {
    if (!shot) return;
    
    // 弹出确认提示，告知用户拆分的含义
    showAlert(
      'AI拆分镜头会将当前镜头按不同景别与视角拆分为多个子镜头，原镜头将被替换为拆分后的子镜头序列。此操作不可撤销，建议在拆分前确认镜头内容已编辑完成。\n\n确定要继续拆分吗？',
      {
        title: 'AI拆分镜头',
        type: 'warning',
        showCancel: true,
        confirmText: '确认拆分',
        cancelText: '取消',
        onConfirm: () => executeSplitShot(shot),
      }
    );
  };

  /** 执行AI拆分镜头的实际逻辑 */
  const executeSplitShot = async (shot: Shot) => {
    // 1. 获取场景信息
    const scene = findSceneByIdCompat(project.scriptData?.scenes, shot.sceneId);
    if (!scene) {
      showAlert('找不到场景信息', { type: 'warning' });
      return;
    }
    
    // 2. 获取角色身份摘要
    const characterIdentityBriefs = getShotCharacterIdentityBriefs(shot, project.scriptData);
    const lowReadinessCharacterNames = getLowReadinessCharacterNamesForShot(shot, project.scriptData);
    const characterNames = characterIdentityBriefs.map((brief) => brief.name);
    if (lowReadinessCharacterNames.length > 0) {
      showAlert(
        `角色「${lowReadinessCharacterNames.join('、')}」当前仅有基础参考图，未补角色提示词或角色定妆。继续生成网络分镜时，角色外观在多镜头中可能发生漂移。`,
        { type: 'warning' }
      );
    }
    
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
    const shotGenerationModel = project.shotGenerationModel || 'gpt-5.2';
    
    // 3. 调用AI拆分
    setIsSplittingShot(true);
    
    try {
      const subShotsData = await splitShotIntoSubShots(
        shot,
        {
          location: scene.location,
          time: scene.time,
          atmosphere: scene.atmosphere
        },
        characterNames,
        visualStyle,
        shotGenerationModel,
        promptTemplates
      );
      
      // 4. 生成子镜头对象
      const subShotIds = generateSubShotIds(shot.id, subShotsData.subShots.length);
      const subShots = subShotsData.subShots.map((data, idx) => 
        createSubShot(shot, data, subShotIds[idx])
      );
      
      // 5. 替换原镜头
      updateProject((prevProject: ProjectState) => ({
        ...prevProject,
        shots: replaceShotWithSubShots(prevProject.shots, shot.id, subShots)
          .map((nextShot) => applyShotQuality(nextShot, prevProject.scriptData))
      }));
      
      // 6. 关闭工作台，显示成功提示
      setActiveShotId(null);
      showAlert(`镜头已拆分为 ${subShots.length} 个子镜头`, { type: 'success' });
    } catch (e: any) {
      console.error('镜头拆分失败:', e);
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`拆分失败: ${e.message}`, { type: 'error' });
    } finally {
      setIsSplittingShot(false);
    }
  };

  /**
   * 九宫格分镜预览 - 第一步：生成镜头描述
   * 使用 AI 将镜头拆分为网格视角描述（4/6/9），等待用户确认/编辑后再生成图片
   */
  const handleGenerateNineGrid = async (shot: Shot, panelCount?: StoryboardGridPanelCount) => {
    if (!shot) return;
    const layout = resolveStoryboardGridLayout(panelCount ?? shot.nineGrid?.layout?.panelCount);
    
    // 1. 获取场景信息
    const scene = findSceneByIdCompat(project.scriptData?.scenes, shot.sceneId);
    if (!scene) {
      showAlert('找不到场景信息', { type: 'warning' });
      return;
    }
    
    // 2. 获取角色身份摘要
    const characterIdentityBriefs = getShotCharacterIdentityBriefs(shot, project.scriptData);
    const lowReadinessCharacterNames = getLowReadinessCharacterNamesForShot(shot, project.scriptData);
    if (lowReadinessCharacterNames.length > 0) {
      showAlert(
        `角色「${lowReadinessCharacterNames.join('、')}」当前仅有基础参考图，未补角色提示词或角色定妆。继续生成网络分镜时，角色外观在多镜头中可能发生漂移。`,
        { type: 'warning' }
      );
    }
    
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
    const shotGenerationModel = project.shotGenerationModel || 'gpt-5.2';
    
    // 3. 显示弹窗并设置生成状态（仅生成面板描述）
    setShowNineGrid(true);
    updateShot(shot.id, (s) => ({
      ...s,
      nineGrid: {
        id: s.nineGrid?.id || generateId(`ng-${shot.id}`),
        panels: [],
        layout: {
          panelCount: layout.panelCount,
          rows: layout.rows,
          cols: layout.cols,
        },
        status: 'generating_panels' as const
      }
    }));
    
    try {
      // 4. 调用 AI 拆分镜头为网格视角（仅文字描述，不生成图片）
      const panels = await generateNineGridPanels(
        shot.actionSummary,
        shot.cameraMovement,
        {
          location: scene.location,
          time: scene.time,
          atmosphere: scene.atmosphere
        },
        characterIdentityBriefs,
        visualStyle,
        shotGenerationModel,
        layout.panelCount,
        promptTemplates
      );
      const guardedStoryboard = guardStoryboardPanelsForOfficialRoles({
        shot,
        scriptData: project.scriptData,
        panels,
      });
      if (guardedStoryboard.acceptance.scriptRewriteWarnings.length > 0) {
        setToastMessage(`角色形象守卫已改写分镜动作：${guardedStoryboard.acceptance.scriptRewriteWarnings.join('；')}`);
      }
      appendShotLightweightPromptRecord(shot.id, {
        operation: 'nine-grid-panel-generation',
        modelId: shotGenerationModel,
        resultText: guardedStoryboard.panels.map((panel) => panel.description).join('\n'),
        userInputs: [shot.actionSummary, shot.cameraMovement],
        projectConfig: [`visualStyle: ${visualStyle}`, `panelCount: ${layout.panelCount}`],
        fixedRules: ['generate storyboard grid panel descriptions'],
      });
      
      // 5. 更新状态为 panels_ready，等待用户确认
      updateShot(shot.id, (s) => ({
        ...s,
        nineGrid: {
          id: s.nineGrid?.id || generateId(`ng-${shot.id}`),
          panels: guardedStoryboard.panels,
          layout: {
            panelCount: layout.panelCount,
            rows: layout.rows,
            cols: layout.cols,
          },
          roleToStoryboardAcceptance: guardedStoryboard.acceptance,
          status: 'panels_ready' as const
        }
      }));
      
      showAlert(`${layout.panelCount}个镜头描述已生成，请检查并编辑后确认生成图片`, { type: 'success' });
      
    } catch (e: any) {
      console.error('网格镜头描述生成失败:', e);
      updateShot(shot.id, (s) => ({
        ...s,
        nineGrid: {
          panels: s.nineGrid?.panels || [],
          layout: s.nineGrid?.layout || {
            panelCount: layout.panelCount,
            rows: layout.rows,
            cols: layout.cols,
          },
          status: 'failed' as const
        }
      }));
      
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`镜头描述生成失败: ${e.message}`, { type: 'error' });
    }
  };

  /**
   * 九宫格分镜预览 - 第二步：确认并生成图片
   * 用户确认/编辑完面板描述后，调用图片生成 API 生成九宫格图片
   */
  const getShotById = (shotId: string): Shot | undefined =>
    project.shots.find(s => s.id === shotId);

  const handleConfirmNineGridPanels = async (
    shotId: string,
    confirmedPanels: NineGridPanel[],
    options?: { repairMode?: boolean }
  ) => {
    const shot = getShotById(shotId);
    if (!shot) return;
    const guardedStoryboard = guardStoryboardPanelsForOfficialRoles({
      shot,
      scriptData: project.scriptData,
      panels: confirmedPanels,
    });
    if (guardedStoryboard.acceptance.scriptRewriteWarnings.length > 0) {
      setToastMessage(`角色形象守卫已改写分镜动作：${guardedStoryboard.acceptance.scriptRewriteWarnings.join('；')}`);
    }
    if (guardedStoryboard.acceptance.status === 'rejected') {
      updateShot(shotId, (s) => ({
        ...s,
        nineGrid: {
          id: s.nineGrid?.id || generateId(`ng-${shotId}`),
          panels: guardedStoryboard.panels,
          layout: s.nineGrid?.layout,
          status: 'panels_ready' as const,
          roleToStoryboardAcceptance: guardedStoryboard.acceptance,
        }
      }));
      const failedPanels = guardedStoryboard.acceptance.panelFindings
        .filter((finding) => finding.status !== 'approved')
        .map((finding) => `${finding.panelIndex}: ${finding.reasons.join('/') || finding.status}`)
        .join('；');
      showAlert(`角色一致性未通过，不能生成正式九宫图。请先修改分镜描述。${failedPanels ? `问题格：${failedPanels}` : ''}`, { type: 'warning' });
      return;
    }
    if (guardedStoryboard.acceptance.status === 'needs-review') {
      const reviewPanels = guardedStoryboard.acceptance.panelFindings
        .filter((finding) => finding.status === 'needs-review')
        .map((finding) => `${finding.panelIndex}: ${finding.reasons.join('/') || finding.status}`)
        .join('；');
      setToastMessage(`角色可见性待复核，已继续生成正式九宫图。${reviewPanels ? `问题格：${reviewPanels}` : ''}`);
    }
    const acceptedPanels = guardedStoryboard.panels;
    const layout = resolveStoryboardGridLayout(
      shot.nineGrid?.layout?.panelCount,
      acceptedPanels.length
    );

    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';

    // 1. 更新面板数据并设置生成图片状态
    updateShot(shotId, (s) => ({
      ...s,
      nineGrid: {
        id: s.nineGrid?.id || generateId(`ng-${shotId}`),
        panels: acceptedPanels,
        layout: {
          panelCount: layout.panelCount,
          rows: layout.rows,
          cols: layout.cols,
        },
        roleToStoryboardAcceptance: guardedStoryboard.acceptance,
        status: 'generating_image' as const
      }
    }));

    try {
      // 2. 基于最新 shot 快照收集参考图片，避免重试时引用过期闭包数据
      const refResult = getRefImagesForShot(shot, project.scriptData);
      const dedupedRefCount = new Set(
        refResult.images.map((img) => String(img || '').trim()).filter(Boolean)
      ).size;
      if (dedupedRefCount > 5) {
        setToastMessage(`参考图数量 ${dedupedRefCount} 超过模型上限，已自动限制为 5 张。`);
      }
      if (refResult.images.length === 0) {
        console.warn(`[NineGrid] shot=${shotId} 没有可用参考图，将仅按文案生成。`);
      }

      // 3. 生成九宫格图片
      const repairMode = !!options?.repairMode;
      const characterIdentityBriefs = getShotCharacterIdentityBriefs(shot, project.scriptData);
      const characterIdentityPromptPrefix = formatCharacterIdentityBriefsForPrompt(characterIdentityBriefs);
      const identityShapeGuards = getStoryboardIdentityShapeGuardsForShot(shot, project.scriptData);
      const identityShapeGuardPrompt = formatIdentityShapeGuardsForPrompt(identityShapeGuards);
      const referencePackType = getShotReferencePackType(shot, refResult, repairMode);
      const promptPrefix = [characterIdentityPromptPrefix, identityShapeGuardPrompt, repairMode
        ? 'OFFICIAL CASTING REPAIR: Keep the current storyboard layout, panel semantics, and shot progression, but strongly repair all character identity drift back to the canonical official character look.'
        : undefined].filter(Boolean).join('\n\n');
      const storyboardImageRequest = buildNineGridImageRequest(
        acceptedPanels,
        refResult.images,
        visualStyle,
        keyframeAspectRatio,
        {
          hasTurnaround: refResult.hasTurnaround,
          panelCount: layout.panelCount,
          promptPrefix,
          referencePackType,
          promptTemplates,
        }
      );
      const preparedStoryboardImageRequest = prepareStoryboardImageGenerationRequest({
        payload: {
          prompt: storyboardImageRequest.prompt,
          negativePrompt: storyboardImageRequest.negativePrompt,
          renderer: 'model',
          referencePackType,
          panels: acceptedPanels,
          referenceImages: storyboardImageRequest.referenceImages,
          visualStyle,
          aspectRatio: storyboardImageRequest.aspectRatio,
          options: {
            hasTurnaround: refResult.hasTurnaround,
            panelCount: layout.panelCount,
            promptPrefix,
            referencePackType,
            promptTemplates,
          },
        },
        audit: {
          shotId: shot.id,
          modelId: getActiveImageModel()?.id || 'unknown',
          identityShapeGuards,
          selectedReferences: refResult.assetBundle.selectedReferences,
          droppedReferences: refResult.assetBundle.droppedReferences,
        },
      });
      const imageUrl = await generateNineGridImage(
        preparedStoryboardImageRequest.payload.panels,
        preparedStoryboardImageRequest.payload.referenceImages,
        preparedStoryboardImageRequest.payload.visualStyle,
        preparedStoryboardImageRequest.payload.aspectRatio,
        preparedStoryboardImageRequest.payload.options
      );
      const storyboardAuditSummary = buildGenerationAuditSummary(preparedStoryboardImageRequest.audit);
      const storyboardContractPolicy = buildStageContractPolicy({
        reviewStatus: 'pending-review',
        sourceAssets: refResult.assetBundle.selectedReferences.map((reference) => ({
          id: reference.sourceAssetId,
          role: reference.role === 'turnaround' ? 'character' : reference.role,
          version: reference.sourceAssetVersion,
          reviewStatus: reference.reviewStatus,
        })),
        fallbackPolicy: 'none',
        artifact: {
          auditSnapshotId: preparedStoryboardImageRequest.audit.id,
          requestFingerprint: preparedStoryboardImageRequest.audit.id,
        },
        generationAudit: buildGenerationAuditSummary(preparedStoryboardImageRequest.audit),
        riskNotes: appendAuditRiskNotes(
          preparedStoryboardImageRequest.audit.riskNotes,
          storyboardAuditSummary
        ),
      });

      // 4. 更新状态为完成
      updateShot(shotId, (s) => ({
        ...s,
        nineGrid: {
          id: s.nineGrid?.id || generateId(`ng-${shotId}`),
          panels: acceptedPanels,
          layout: {
            panelCount: layout.panelCount,
            rows: layout.rows,
            cols: layout.cols,
          },
          imageUrl,
          prompt: `${layout.label} Storyboard - ${shot.actionSummary}`,
          contractPolicy: storyboardContractPolicy,
          roleToStoryboardAcceptance: guardedStoryboard.acceptance,
          status: 'completed' as const
        }
      }));

      showAlert(
        repairMode ? `已生成定妆重修${layout.label}分镜图片，结果需人工复核。` : `${layout.label}分镜图片生成完成！`,
        { type: 'success' }
      );

    } catch (e: any) {
      console.error('网格分镜图片生成失败:', e);
      updateShot(shotId, (s) => ({
        ...s,
        nineGrid: {
          id: s.nineGrid?.id || generateId(`ng-${shotId}`),
          panels: acceptedPanels,
          layout: {
            panelCount: layout.panelCount,
            rows: layout.rows,
            cols: layout.cols,
          },
          status: 'failed' as const
        }
      }));

      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`网格图片生成失败: ${formatUserFriendlyError(e, '图片生成失败，请稍后重试。')}`, { type: 'error' });
    }
  };

  /**
   * 九宫格分镜预览 - 仅重新生成图片（保留已有的面板描述文案）
   * 当用户对文案满意但图片效果不好时使用
   */
  const handleRegenerateNineGridImage = async () => {
    if (!activeShot || !activeShot.nineGrid?.panels || activeShot.nineGrid.panels.length === 0) return;
    
    // 直接使用已有的面板描述重新生成图片
    await handleConfirmNineGridPanels(activeShot.id, activeShot.nineGrid.panels);
  };

  const handleRepairNineGridImage = async () => {
    if (!activeShot || !activeShot.nineGrid?.panels || activeShot.nineGrid.panels.length === 0) return;

    const hasOfficialLock = (activeShot.characters || []).some((charId) => {
      const character = project.scriptData?.characters?.find((item) => String(item.id) === String(charId));
      return isCharacterCastingLocked(character);
    });
    if (!hasOfficialLock) {
      showAlert('当前镜头没有已锁定角色定妆的角色，无法执行定妆重修。', { type: 'warning' });
      return;
    }

    await handleConfirmNineGridPanels(activeShot.id, activeShot.nineGrid.panels, { repairMode: true });
  };

  /**
   * 九宫格分镜预览 - 更新单个面板描述（用户在弹窗中编辑）
   */
  const handleUpdateNineGridPanel = (index: number, updatedPanel: Partial<NineGridPanel>) => {
    if (!activeShot || !activeShot.nineGrid) return;
    
    updateShot(activeShot.id, (s) => {
      if (!s.nineGrid) return s;
      const newPanels = [...s.nineGrid.panels];
      const nextPanel: NineGridPanel = { ...newPanels[index], ...updatedPanel };
      if (
        typeof updatedPanel.description === 'string' &&
        updatedPanel.description.trim() !== String(newPanels[index]?.description || '').trim() &&
        updatedPanel.descriptionZh === undefined
      ) {
        nextPanel.descriptionZh = undefined;
      }
      newPanels[index] = nextPanel;
      return {
        ...s,
        nineGrid: {
          ...s.nineGrid,
          panels: newPanels
        }
      };
    });
  };

  /**
   * 九宫格分镜预览 - 英文描述翻译为中文展示（不替换英文原文）
   */
  const handleTranslateNineGridPanels = async () => {
    if (!activeShot?.nineGrid?.panels?.length) return;
    const model = project.shotGenerationModel || 'gpt-5.2';
    setIsNineGridTranslating(true);
    try {
      const translations = await translateNineGridPanels(activeShot.nineGrid.panels, model, promptTemplates);
      const translationMap = new Map<number, string>(
        translations.map((item) => [item.index, item.descriptionZh])
      );

      updateShot(activeShot.id, (s) => {
        if (!s.nineGrid) return s;
        return {
          ...s,
          nineGrid: {
            ...s.nineGrid,
            panels: s.nineGrid.panels.map((panel) => ({
              ...panel,
              descriptionZh: translationMap.get(panel.index) || panel.descriptionZh,
            })),
          },
        };
      });
      appendShotLightweightPromptRecord(activeShot.id, {
        operation: 'nine-grid-translation',
        modelId: model,
        resultText: translations.map((item) => item.descriptionZh).join('\n'),
        userInputs: activeShot.nineGrid.panels.map((panel) => panel.description),
        projectConfig: [`panelCount: ${activeShot.nineGrid.panels.length}`],
        fixedRules: ['translate storyboard panel descriptions for display only'],
      });

      showAlert('已生成中文翻译展示，可切换查看。', { type: 'success' });
    } catch (e: any) {
      console.error('九宫格翻译失败:', e);
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`翻译失败: ${formatUserFriendlyError(e, '翻译失败，请稍后重试。')}`, { type: 'error' });
    } finally {
      setIsNineGridTranslating(false);
    }
  };

  /**
   * 九宫格分镜预览 - 按用户要求 AI 改写分镜文案
   */
  const handleReviseNineGridPanels = async (instruction: string) => {
    if (!activeShot?.nineGrid?.panels?.length) return;
    const normalizedInstruction = String(instruction || '').trim();
    if (!normalizedInstruction) {
      showAlert('请输入改写要求后再执行 AI 修改。', { type: 'warning' });
      return;
    }

    const model = project.shotGenerationModel || 'gpt-5.2';
    const scene = project.scriptData?.scenes.find(s => String(s.id) === String(activeShot.sceneId));
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';

    setIsNineGridRevising(true);
    try {
      const revisedPanels = await reviseNineGridPanelsByInstruction(
        activeShot.nineGrid.panels,
        normalizedInstruction,
        {
          actionSummary: activeShot.actionSummary,
          cameraMovement: activeShot.cameraMovement,
          visualStyle,
          sceneInfo: scene
            ? {
                location: scene.location,
                time: scene.time,
                atmosphere: scene.atmosphere,
              }
            : undefined,
        },
        model,
        promptTemplates
      );

      updateShot(activeShot.id, (s) => {
        if (!s.nineGrid) return s;
        return {
          ...s,
          nineGrid: {
            ...s.nineGrid,
            panels: revisedPanels.map((panel) => ({ ...panel, descriptionZh: undefined })),
            status: 'panels_ready',
          },
        };
      });
      appendShotLightweightPromptRecord(activeShot.id, {
        operation: 'nine-grid-panel-rewrite',
        modelId: model,
        resultText: revisedPanels.map((panel) => panel.description).join('\n'),
        userInputs: [normalizedInstruction, ...activeShot.nineGrid.panels.map((panel) => panel.description)],
        projectConfig: [`visualStyle: ${visualStyle}`],
        fixedRules: ['rewrite storyboard grid panel descriptions by user instruction'],
      });

      showAlert('AI 已按你的要求改写九宫格文案，请复核后生成图片。', { type: 'success' });
    } catch (e: any) {
      console.error('九宫格改写失败:', e);
      if (onApiKeyError && onApiKeyError(e)) return;
      showAlert(`AI修改失败: ${formatUserFriendlyError(e, '改写失败，请稍后重试。')}`, { type: 'error' });
    } finally {
      setIsNineGridRevising(false);
    }
  };

  /**
   * 九宫格分镜预览 - 选择面板
   * 从九宫格图片中裁剪选中的面板，直接作为首帧使用（九宫格与首帧是替代关系）
   */
  const handleSelectNineGridPanel = async (panel: NineGridPanel) => {
    if (!activeShot || !activeShot.nineGrid?.imageUrl) return;
    
    const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
    
    // 1. 构建首帧提示词（保留视角信息，方便后续重新生成）
    const shotPropsInfo = getPropsInfoForShot(activeShot, project.scriptData);
    const prompt = buildPromptFromNineGridPanel(
      panel,
      activeShot.actionSummary,
      visualStyle,
      activeShot.cameraMovement,
      shotPropsInfo,
      activeShot.nineGrid?.layout,
      promptTemplates
    );
    
    const existingKf = activeShot.keyframes?.find(k => k.type === 'start');
    const kfId = existingKf?.id || generateId(`kf-${activeShot.id}-start`);
    
    try {
      // 2. 从九宫格图片中裁剪出选中的面板
      const croppedImageUrl = await cropPanelFromNineGrid(
        activeShot.nineGrid.imageUrl,
        panel.index,
        activeShot.nineGrid?.layout
      );
      
      // 3. 将裁剪后的图片直接设为首帧（九宫格与首帧是替代关系）
      updateShot(activeShot.id, (s) => {
        return updateKeyframeInShot(
          s,
          'start',
          createKeyframe(kfId, 'start', prompt, croppedImageUrl, 'completed')
        );
      });
      
      // 4. 关闭弹窗
      setShowNineGrid(false);
      showAlert(`已将「${panel.shotSize}/${panel.cameraAngle}」视角设为首帧`, { type: 'success' });
    } catch (e: any) {
      console.error('裁剪九宫格面板失败:', e);
      showAlert(`裁剪失败: ${e.message}`, { type: 'error' });
    }
  };

  /**
   * 九宫格分镜预览 - 整张图直接用作首帧
   */
  const handleUseWholeNineGridAsFrame = () => {
    if (!activeShot || !activeShot.nineGrid?.imageUrl) return;
    
    const existingKf = activeShot.keyframes?.find(k => k.type === 'start');
    const kfId = existingKf?.id || generateId(`kf-${activeShot.id}-start`);
    const layout = resolveStoryboardGridLayout(
      activeShot.nineGrid?.layout?.panelCount,
      activeShot.nineGrid?.panels?.length
    );
    const prompt = `${layout.label}分镜全图 - ${activeShot.actionSummary}`;
    
    updateShot(activeShot.id, (s) => {
      return updateKeyframeInShot(
        s,
        'start',
        createKeyframe(kfId, 'start', prompt, activeShot.nineGrid!.imageUrl!, 'completed')
      );
    });
    
    setShowNineGrid(false);
    showAlert('已将网格整图设为首帧', { type: 'success' });
  };

  // 空状态
  if (!project.shots.length) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-[var(--text-tertiary)] bg-[var(--bg-secondary)]">
        <AlertCircle className="w-12 h-12 mb-4 opacity-50"/>
        <p>暂无镜头数据，请先返回阶段 1 生成分镜表。</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-[var(--bg-secondary)] relative overflow-hidden">
      
      {/* Batch Progress Overlay */}
      {batchProgress && (
        <div className="absolute inset-0 z-50 bg-[var(--bg-base)]/80 flex flex-col items-center justify-center backdrop-blur-md animate-in fade-in">
          <Loader2 className="w-12 h-12 text-[var(--accent)] animate-spin mb-6" />
          <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">{batchProgress.message}</h3>
          <div className="w-64 h-1.5 bg-[var(--bg-hover)] rounded-full overflow-hidden">
            <div 
              className="h-full bg-[var(--accent)] transition-all duration-300" 
              style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
            />
          </div>
          <p className="text-[var(--text-tertiary)] mt-3 text-xs font-mono">
            {Math.round((batchProgress.current / batchProgress.total) * 100)}%
          </p>
        </div>
      )}

      {toastMessage && (
        <div className="fixed left-1/2 top-1/3 z-[9999] w-full max-w-md -translate-x-1/2 rounded-xl border border-[var(--border-secondary)] bg-black/80 px-4 py-3 shadow-2xl backdrop-blur">
          <div className="text-xs text-white whitespace-pre-line">{toastMessage}</div>
        </div>
      )}

      {/* Toolbar */}
      <div className="h-16 border-b border-[var(--border-primary)] bg-[var(--bg-elevated)] px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-bold text-[var(--text-primary)] flex items-center gap-3">
            <LayoutGrid className="w-5 h-5 text-[var(--accent)]" />
            导演工作台
            <span className="text-xs text-[var(--text-muted)] font-mono font-normal uppercase tracking-wider bg-[var(--bg-base)]/30 px-2 py-1 rounded">
              Director Workbench
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-3">
          {/* 横竖屏选择 */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-[var(--text-tertiary)] uppercase">比例</span>
            <AspectRatioSelector
              value={keyframeAspectRatio}
              onChange={setKeyframeAspectRatio}
              allowSquare={false}
              disabled={!!batchProgress}
            />
          </div>
          <div className="w-px h-6 bg-[var(--bg-hover)]" />
          {/* AI增强开关 */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-[var(--bg-base)]/30 border border-[var(--border-primary)]">
            <Sparkles className={`w-3.5 h-3.5 ${useAIEnhancement ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'}`} />
            <label className="flex items-center gap-2 cursor-pointer">
              <span className="text-xs text-[var(--text-tertiary)]">AI增强提示词</span>
              <input
                type="checkbox"
                checked={useAIEnhancement}
                onChange={(e) => setUseAIEnhancement(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-[var(--border-secondary)] bg-[var(--bg-hover)] text-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-0 cursor-pointer"
              />
            </label>
          </div>
          
          <span className={`text-xs font-mono px-2 py-1 rounded border ${
            projectQualityScore >= 80
              ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
              : projectQualityScore >= 60
                ? 'text-amber-300 border-amber-500/40 bg-amber-500/10'
                : 'text-rose-300 border-rose-500/40 bg-rose-500/10'
          }`}>
            质检分 {projectQualityScore}
          </span>
          <span className="text-xs text-[var(--text-tertiary)] mr-4 font-mono">
            {project.shots.filter(s => s.interval?.videoUrl).length} / {project.shots.length} 完成
          </span>
          <button 
            onClick={handleBatchGenerateImages}
            disabled={!!batchProgress}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wide transition-all flex items-center gap-2 ${
              allStartFramesGenerated
                ? 'bg-[var(--bg-surface)] text-[var(--text-tertiary)] border border-[var(--border-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-secondary)]'
                : 'bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] hover:bg-[var(--btn-primary-hover)] shadow-lg shadow-[var(--btn-primary-shadow)]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            {allStartFramesGenerated ? '重新生成所有首帧' : '批量生成首帧'}
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden flex">
        {/* Grid View */}
        <div className={`flex-1 overflow-y-auto p-6 transition-all duration-500 ease-in-out ${activeShotId ? 'border-r border-[var(--border-primary)]' : ''}`}>
          <div className={`grid gap-4 ${activeShotId ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-2' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'}`}>
            {project.shots.map((shot, idx) => (
              <ShotCard
                key={shot.id}
                shot={shot}
                index={idx}
                isActive={activeShotId === shot.id}
                onClick={() => setActiveShotId(shot.id)}
                onDelete={handleDeleteShot}
              />
            ))}
          </div>
        </div>

        {/* Workbench */}
        {activeShotId && activeShot && (
          <ShotWorkbench
            shot={activeShot}
            shotIndex={activeShotIndex}
            totalShots={project.shots.length}
            scriptData={project.scriptData}
            currentVideoModelId={activeShot.videoModel || resolvedDefaultVideoModelId}
            nextShotHasStartFrame={!!project.shots[activeShotIndex + 1]?.keyframes?.find(k => k.type === 'start')?.imageUrl}
            isAIOptimizing={isAIGenerating}
            isAIReassessing={isAIReassessing}
            isSplittingShot={isSplittingShot}
            onClose={() => setActiveShotId(null)}
            onPrevious={() => setActiveShotId(project.shots[activeShotIndex - 1].id)}
            onNext={() => setActiveShotId(project.shots[activeShotIndex + 1].id)}
            onAIReassessQuality={handleAIReassessQuality}
            onEditActionSummary={() =>
              setEditModal({
                type: 'action',
                value: activeShot.actionSummary,
                aiInstruction: '',
              })
            }
            onEditDialogue={() => setEditModal({ type: 'dialogue', value: activeShot.dialogue || '' })}
            onGenerateAIAction={handleGenerateAIAction}
            onSplitShot={() => handleSplitShot(activeShot)}
            onAddCharacter={(charId) => updateShot(activeShot.id, s => ({ ...s, characters: [...s.characters, charId] }))}
            onRemoveCharacter={(charId) => updateShot(activeShot.id, s => ({
              ...s,
              characters: s.characters.filter(id => id !== charId),
              characterVariations: Object.fromEntries(
                Object.entries(s.characterVariations || {}).filter(([k]) => k !== charId)
              )
            }))}
            onVariationChange={(charId, varId) => updateShot(activeShot.id, s => ({
              ...s,
              characterVariations: { ...(s.characterVariations || {}), [charId]: varId }
            }))}
            onSceneChange={(sceneId) => updateShot(activeShot.id, s => ({ ...s, sceneId }))}
            onAddProp={(propId) => updateShot(activeShot.id, s => ({ ...s, props: [...(s.props || []), propId] }))}
            onRemoveProp={(propId) => updateShot(activeShot.id, s => ({ ...s, props: (s.props || []).filter(id => id !== propId) }))}
            onGenerateKeyframe={(type) => handleGenerateKeyframe(activeShot, type)}
            onOpenKeyframeAudit={openKeyframeGenerationAudit}
            onRepairKeyframeWithCasting={handleRepairKeyframeWithCasting}
            onUploadKeyframe={(type) => handleUploadKeyframeImage(activeShot, type)}
            onEditKeyframePrompt={(type, prompt) => setEditModal({ type: 'keyframe', value: prompt, frameType: type })}
            onOptimizeKeyframeWithAI={(type) => handleOptimizeKeyframeWithAI(type)}
            onOptimizeBothKeyframes={handleOptimizeBothKeyframes}
            onCopyPreviousEndFrame={handleCopyPreviousEndFrame}
            onCopyNextStartFrame={handleCopyNextStartFrame}
            onApproveKeyframeAnchor={handleApproveKeyframeIdentityAnchor}
            useAIEnhancement={useAIEnhancement}
            onToggleAIEnhancement={() => setUseAIEnhancement(!useAIEnhancement)}
            onGenerateVideo={(aspectRatio, duration, modelId) => handleGenerateVideo(activeShot, aspectRatio, duration, modelId)}
            onOpenVideoAudit={openVideoGenerationAudit}
            onGenerateDubbing={(mode, text, modelId) => handleGenerateDubbing(activeShot, mode, text, modelId)}
            onClearDubbing={() =>
              updateShot(activeShot.id, (s) => ({
                ...s,
                dubbing: undefined,
              }))
            }
            onVideoModelChange={(modelId) => {
              const model = getModelById(modelId);
              const lines = [
                `已切换视频模型：${model?.name || modelId}`,
                model?.description
              ].filter(Boolean);
              setToastMessage(lines.join('\n'));
              updateShot(activeShot.id, s => ({
                ...s,
                videoModel: modelId as any
              }));
            }}
            videoInputMode={activeShot.videoInputMode}
            onVideoInputModeChange={(mode) =>
              updateShot(activeShot.id, (s) => ({
                ...s,
                videoInputMode: mode,
              }))
            }
            onEditVideoPrompt={() => {
              // 如果videoPrompt不存在，动态生成一个
              let promptValue = activeShot.interval?.videoPrompt;
              if (!promptValue) {
                const selectedModelInput = activeShot.videoModel || resolvedDefaultVideoModelId;
                const selectedModel = selectedModelInput;
                const projectLanguage = project.language || project.scriptData?.language || '中文';
                const visualStyle = project.visualStyle || project.scriptData?.visualStyle || 'live-action';
                const promptDuration =
                  Number(activeShot.interval?.duration) ||
                  getModelDefaultDuration(selectedModel) ||
                  Number(project.scriptData?.planningShotDuration) ||
                  8;
                const startKf = activeShot.keyframes?.find(k => k.type === 'start');
                const endKf = activeShot.keyframes?.find(k => k.type === 'end');
                const videoInputMode = activeShot.videoInputMode || getRecommendedVideoInputMode(selectedModel);
                const isNineGridMode = videoInputMode === 'storyboard-grid' && hasApprovedStoryboardGridAnchor(activeShot, videoInputMode);
                const rawRoutedFrames = routeVideoFrameInputs(
                  selectedModel,
                  startKf?.imageUrl,
                  endKf?.imageUrl,
                  videoInputMode
                );
                const routedFrames = isNineGridMode
                  ? { ...rawRoutedFrames, startImage: undefined, endImage: undefined }
                  : rawRoutedFrames;
                promptValue = buildVideoPrompt(
                  activeShot.actionSummary,
                  activeShot.cameraMovement,
                  selectedModel,
                  projectLanguage,
                  visualStyle,
                  isNineGridMode ? activeShot.nineGrid : undefined,
                  promptDuration,
                  {
                    hasStartFrame: !!routedFrames.startImage,
                    hasEndFrame: !!routedFrames.endImage,
                  },
                  promptTemplates
                );
              }
              const editProjectLanguage = project.language || project.scriptData?.language || '中文';
              const editVideoInputMode = activeShot.videoInputMode || getRecommendedVideoInputMode(activeShot.videoModel || resolvedDefaultVideoModelId);
              const editIsNineGridMode = editVideoInputMode === 'storyboard-grid' && hasApprovedStoryboardGridAnchor(activeShot, editVideoInputMode);
              if (editIsNineGridMode && promptValue) {
                const panelCountForGuard = activeShot.nineGrid?.layout?.panelCount || activeShot.nineGrid?.panels?.length || 9;
                promptValue = ensureNineGridVideoPromptGuardrails(promptValue, panelCountForGuard, editProjectLanguage, promptTemplates);
              }
              if (promptValue) {
                const identityAnchorStatus = resolveVideoIdentityAnchorStatus(activeShot, Boolean(editIsNineGridMode));
                promptValue = buildVideoOfficialCastingPrompt(promptValue, activeShot, identityAnchorStatus);
              }
              setEditModal({ 
                type: 'video', 
                value: promptValue
              });
            }}
            onImageClick={(url, title) => setPreviewImage({ url, title })}
            onGenerateNineGrid={(panelCount) => handleGenerateNineGrid(activeShot, panelCount)}
            nineGrid={activeShot.nineGrid}
            onSelectNineGridPanel={handleSelectNineGridPanel}
            onShowNineGrid={() => setShowNineGrid(true)}
          />
        )}
      </div>

      {/* Nine Grid Preview Modal */}
      {activeShot && (
        <NineGridPreview
          isOpen={showNineGrid}
          nineGrid={activeShot.nineGrid}
          onClose={() => setShowNineGrid(false)}
          onSelectPanel={handleSelectNineGridPanel}
          onUseWholeImage={handleUseWholeNineGridAsFrame}
          onRegenerate={() =>
            handleGenerateNineGrid(
              activeShot,
              resolveStoryboardGridLayout(
                activeShot.nineGrid?.layout?.panelCount,
                activeShot.nineGrid?.panels?.length
              ).panelCount
            )
          }
          onRegenerateImage={handleRegenerateNineGridImage}
          onRepairImage={
            (activeShot.characters || []).some((charId) => {
              const character = project.scriptData?.characters?.find((item) => String(item.id) === String(charId));
              return isCharacterCastingLocked(character);
            })
              ? handleRepairNineGridImage
              : undefined
          }
          onApproveIdentityAnchor={handleApproveNineGridIdentityAnchor}
          onConfirmPanels={(panels) => handleConfirmNineGridPanels(activeShot.id, panels)}
          onOpenAudit={openStoryboardImageGenerationAudit}
          onUpdatePanel={handleUpdateNineGridPanel}
          onTranslatePanels={handleTranslateNineGridPanels}
          onRevisePanels={handleReviseNineGridPanels}
          isTranslatingPanels={isNineGridTranslating}
          isRevisingPanels={isNineGridRevising}
          aspectRatio={keyframeAspectRatio}
        />
      )}

      {/* Edit Modal */}
      <EditModal
        isOpen={!!editModal}
        onClose={() => setEditModal(null)}
        onSave={handleSaveEdit}
        title={
          editModal?.type === 'action' ? '编辑叙事动作' :
          editModal?.type === 'dialogue' ? '编辑台词' :
          editModal?.type === 'keyframe' ? '编辑关键帧提示词' :
          '编辑视频提示词'
        }
        icon={
          editModal?.type === 'action' ? <Film className="w-4 h-4 text-[var(--accent-text)]" /> :
          editModal?.type === 'dialogue' ? <MessageSquare className="w-4 h-4 text-[var(--accent-text)]" /> :
          editModal?.type === 'keyframe' ? <Edit2 className="w-4 h-4 text-[var(--accent-text)]" /> :
          <VideoIcon className="w-4 h-4 text-[var(--accent-text)]" />
        }
        value={editModal?.value || ''}
        onChange={(value) => setEditModal(editModal ? { ...editModal, value } : null)}
        placeholder={
          editModal?.type === 'action' ? '描述镜头的动作和内容...' :
          editModal?.type === 'dialogue' ? '输入镜头台词（留空表示无台词）...' :
          editModal?.type === 'keyframe' ? '输入关键帧的提示词...' :
          '输入视频生成的提示词...'
        }
        textareaClassName={
          editModal?.type === 'keyframe' || editModal?.type === 'video'
            ? 'font-mono'
            : editModal?.type === 'dialogue'
              ? 'font-serif italic'
              : 'font-normal'
        }
        showAIGenerate={editModal?.type === 'action'}
        onAIGenerate={handleGenerateAIAction}
        isAIGenerating={isAIGenerating}
        aiInstruction={editModal?.type === 'action' ? (editModal.aiInstruction || '') : ''}
        onAIInstructionChange={(aiInstruction) =>
          setEditModal(editModal ? { ...editModal, aiInstruction } : null)
        }
      />

      <GenerationAuditPanel
        isOpen={!!generationAudit}
        snapshot={generationAudit}
        onClose={() => setGenerationAudit(null)}
      />

      {/* Image Preview Modal */}
      <ImagePreviewModal 
        imageUrl={previewImage?.url || null}
        title={previewImage?.title}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
};

export default StageDirector;
