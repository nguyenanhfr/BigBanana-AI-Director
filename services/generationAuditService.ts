import type { PromptLintIssue } from './promptLintService.ts';
import type { ShotAssetReferenceRole } from './shotAssetContractService.ts';
import type {
  AspectRatio,
  GenerationAuditSummaryMetadata,
  IdentityShapeGuardUsage,
  VideoDuration,
  VideoReferenceInput,
} from '../types.ts';

export type GenerationAuditTarget =
  | 'storyboard-panels'
  | 'storyboard-image'
  | 'keyframe'
  | 'video'
  | 'asset-image'
  | 'audio'
  | 'script-pipeline'
  | 'lightweight-text'
  | 'export';

export type GenerationAuditSeverity = 'blocker' | 'warning' | 'info';

export type GenerationAuditReadiness =
  | 'can-generate'
  | 'risky-can-generate'
  | 'missing-required-input';

export type GenerationAuditPromptControlType =
  | 'user-editable'
  | 'project-config'
  | 'system-fixed'
  | 'auto-appended'
  | 'provider-sent';

export interface GenerationAuditPromptSection {
  controlType: GenerationAuditPromptControlType;
  label: string;
  source: string;
  content: string;
  userAction?: string;
}

export interface GenerationAuditProviderPromptSummary {
  actualRole: 'user' | 'system' | 'mixed' | 'none' | 'unknown';
  hasSystemMessage: boolean;
  payloadShape: string;
  notes: string[];
}

export type GenerationAuditTransportStatus =
  | 'sent'
  | 'candidate-only'
  | 'prompt-only'
  | 'dropped'
  | 'ignored-by-model'
  | 'unsupported';

export type GenerationAuditReferenceRole =
  | 'character'
  | 'scene'
  | 'prop'
  | 'action'
  | 'turnaround'
  | 'storyboard'
  | 'keyframe'
  | 'video';

export interface GenerationAuditReference {
  index: number;
  role: GenerationAuditReferenceRole;
  sourceAssetId: string;
  authority?: string;
  reviewStatus?: string;
  transportStatus: GenerationAuditTransportStatus;
  providerField?: string;
  imagePreview?: string;
  imageDigest?: string;
  criticalIdentity?: boolean;
  dropReason?: string;
  note?: string;
}

export interface GenerationAuditConstraint {
  severity: GenerationAuditSeverity;
  code: string;
  label: string;
  detail: string;
}

export interface GenerationAuditModelCapability {
  modelId: string;
  providerId?: string;
  supportsStartFrame: boolean;
  supportsEndFrame: boolean;
  supportsMultiReference?: boolean | 'unknown';
  payloadShape: 'prompt-only' | 'single-image' | 'start-end-image' | 'multi-reference' | 'unknown';
  ignoredInputs: string[];
}

export interface GenerationAuditProviderInlineDataPart {
  field: string;
  sourceAssetId?: string;
  digest?: string;
  mimeType?: string;
  criticalIdentity?: boolean;
}

export interface GenerationAuditProviderRequestManifest {
  apiFormat: 'gemini-generate-content' | 'openai-images-edits' | 'openai-images-generations' | 'unknown';
  endpoint?: string;
  model: string;
  aspectRatio?: AspectRatio;
  promptLength: number;
  promptCompaction: {
    source: 'none' | 'deterministic' | 'llm' | 'unknown';
    truncated: boolean;
  };
  partsLength: number;
  inlineDataParts: GenerationAuditProviderInlineDataPart[];
  identityShapeGuards?: IdentityShapeGuardUsage[];
}

export interface GenerationAuditSnapshot {
  id: string;
  schemaVersion: 1;
  target: GenerationAuditTarget;
  shotId: string;
  shotRevision?: string;
  createdAt: number;
  status: 'ready' | 'blocked' | 'warning';
  readiness: GenerationAuditReadiness;
  summary: {
    targetLabel: string;
    identityReference: 'sent' | 'prompt-only' | 'not sent';
    frameRoute: 'none' | 'start only' | 'start+end' | 'end ignored' | 'storyboard single reference' | 'storyboard nine references';
    renderer: 'model' | 'unknown';
    maxRisk: string;
  };
  prompt: string;
  negativePrompt?: string;
  promptLength: number;
  promptSource: 'generated' | 'edited' | 'compressed' | 'unknown';
  promptSections: GenerationAuditPromptSection[];
  providerPromptSummary: GenerationAuditProviderPromptSummary;
  referencePackType?: string;
  identityShapeGuards?: IdentityShapeGuardUsage[];
  providerRequestManifest?: GenerationAuditProviderRequestManifest;
  modelCapability: GenerationAuditModelCapability;
  providerPayloadSummary: {
    promptSent: boolean;
    negativePromptSent: boolean;
    imageFields: Array<{ field: string; sourceAssetId?: string; digest?: string; payloadChars?: number }>;
    totalImagePayloadChars?: number;
    omittedFields: string[];
  };
  references: GenerationAuditReference[];
  droppedReferences: GenerationAuditReference[];
  constraints: GenerationAuditConstraint[];
  promiseMismatches: GenerationAuditConstraint[];
  riskNotes: string[];
}

export interface PreparedGenerationRequest<TPayload> {
  audit: GenerationAuditSnapshot;
  payload: TPayload;
}

export interface VideoGenerationPayload {
  prompt: string;
  startImage?: string;
  endImage?: string;
  references?: VideoReferenceInput[];
  modelId: string;
  aspectRatio: AspectRatio;
  duration: VideoDuration;
}

export interface StoryboardImageGenerationPayload<TOptions = unknown> {
  prompt: string;
  negativePrompt?: string;
  renderer: 'model';
  referencePackType?: string;
  panels: Array<{ index: number; shotSize?: string; cameraAngle?: string; description?: string }>;
  referenceImages: string[];
  visualStyle: string;
  aspectRatio: AspectRatio;
  options?: TOptions;
}

export interface KeyframeGenerationPayload<TOptions = unknown> {
  prompt: string;
  negativePrompt?: string;
  modelId: string;
  aspectRatio: AspectRatio;
  frameType: 'start' | 'end';
  repairMode?: boolean;
  referencePackType?: string;
  referenceImages: string[];
  continuityReferenceImage?: string;
  options?: TOptions;
}

export interface AssetImageGenerationPayload<TOptions = unknown> {
  prompt: string;
  negativePrompt?: string;
  modelId: string;
  aspectRatio: AspectRatio;
  assetType: 'character' | 'scene' | 'prop' | 'turnaround' | 'official-pack';
  assetId: string;
  referencePackType?: string;
  referenceImages: string[];
  options?: TOptions;
}

export interface ScriptPipelineAuditSummary {
  id: string;
  stage: 'structure' | 'visuals' | 'shots' | 'rewrite' | 'style-inference' | 'asset-reuse';
  modelId: string;
  inputDigest: string;
  inputSummary: {
    rawScriptLength?: number;
    language?: string;
    visualStyle?: string;
    targetDuration?: string;
  };
  outputCounts: {
    characterCount?: number;
    sceneCount?: number;
    propCount?: number;
    storyParagraphCount?: number;
    shotCount?: number;
  };
  configSummary: Record<string, string | number | boolean | undefined>;
  createdAt: number;
}

export interface LightweightPromptSourceRecord {
  id: string;
  operation: string;
  modelId: string;
  sections: GenerationAuditPromptSection[];
  resultLength: number;
  createdAt: number;
}

export interface AudioAuditSummary {
  id: string;
  target: 'audio';
  shotId: string;
  textDigest: string;
  textLength: number;
  mode: string;
  language: string;
  modelId: string;
  voice?: string;
  outputFormat?: string;
  audioDigest?: string;
  createdAt: number;
}

type VideoModelRoutingLike = {
  family?: string;
  normalizedModelId?: string;
  supportsStartFrame?: boolean;
  supportsEndFrame?: boolean;
  prefersNineGridStoryboard?: boolean;
};

type RoutedVideoFramesLike = {
  startImage?: string;
  endImage?: string;
  routing?: VideoModelRoutingLike;
  ignoredEndFrame?: boolean;
};

type SentVideoFrameReferenceInput = {
  providerField: 'startImageBase64' | 'endImageBase64';
  reference: ReferenceInput;
};

type ReferenceInput = {
  id?: string;
  role: GenerationAuditReferenceRole | ShotAssetReferenceRole;
  sourceAssetId: string;
  sourceAssetVersion?: number;
  image?: string;
  authority?: string;
  reviewStatus?: string;
  selected?: boolean;
  dropReason?: string;
  criticalIdentity?: boolean;
  contractAnchors?: Record<string, string | undefined>;
};

const normalizeText = (input?: string): string => String(input || '').trim();

const countChars = (input?: string): number => Array.from(input || '').length;

const isBase64DataUrl = (input?: string): boolean =>
  /^data:[^;]+;base64,/i.test(normalizeText(input));

const isSecretKey = (key: string): boolean =>
  /api[-_]?key|authorization|bearer|secret|token|headers/i.test(key);

const simpleDigest = (input?: string): string | undefined => {
  const value = normalizeText(input);
  if (!value) return undefined;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `digest:${(hash >>> 0).toString(16).padStart(8, '0')}:${value.length}`;
};

const makeAuditId = (target: GenerationAuditTarget, shotId: string, prompt: string): string =>
  `audit-${target}-${shotId || 'unknown'}-${simpleDigest(prompt)?.replace(/[^a-z0-9]/gi, '').slice(0, 20) || 'empty'}`;

const mapSeverity = (severity?: string): GenerationAuditSeverity => {
  if (severity === 'error') return 'blocker';
  if (severity === 'warning') return 'warning';
  return 'info';
};

const constraintsFromPreflightIssues = (issues: PromptLintIssue[] = []): GenerationAuditConstraint[] =>
  issues.map((issue) => ({
    severity: mapSeverity(issue.severity),
    code: issue.code,
    label: issue.message,
    detail: issue.suggestion || issue.message,
  }));

const statusFromConstraints = (
  constraints: GenerationAuditConstraint[],
  promiseMismatches: GenerationAuditConstraint[] = []
): GenerationAuditSnapshot['status'] => {
  if ([...constraints, ...promiseMismatches].some((constraint) => constraint.severity === 'blocker')) {
    return 'blocked';
  }
  if ([...constraints, ...promiseMismatches].some((constraint) => constraint.severity === 'warning')) {
    return 'warning';
  }
  return 'ready';
};

const readinessFromStatus = (status: GenerationAuditSnapshot['status']): GenerationAuditReadiness => {
  if (status === 'blocked') return 'missing-required-input';
  if (status === 'warning') return 'risky-can-generate';
  return 'can-generate';
};

const createPromptSections = (input: {
  target: GenerationAuditTarget;
  prompt: string;
  negativePrompt?: string;
  userEditable?: string[];
  projectConfig?: string[];
  systemFixed?: string[];
  autoAppended?: string[];
  providerSentLabel?: string;
}): GenerationAuditPromptSection[] => [
  {
    controlType: 'user-editable',
    label: '用户可修改',
    source: `${input.target}:user-fields`,
    content: input.userEditable?.filter(Boolean).join('\n') || '来自镜头描述、分镜描述、资产描述或用户编辑提示词。',
    userAction: '修改对应描述、panel 文案或 prompt editor 内容。',
  },
  {
    controlType: 'project-config',
    label: '项目配置',
    source: `${input.target}:project-config`,
    content: input.projectConfig?.filter(Boolean).join('\n') || '来自项目语言、视觉风格、模型、画幅、时长和资源状态。',
    userAction: '修改项目配置、模型、画幅、时长或资产状态。',
  },
  {
    controlType: 'system-fixed',
    label: '系统固定规则',
    source: `${input.target}:fixed-rules`,
    content: input.systemFixed?.filter(Boolean).join('\n') || '来自产品内置模板、布局规则、身份保持规则和 provider 能力路由。',
  },
  {
    controlType: 'auto-appended',
    label: '自动追加约束',
    source: `${input.target}:runtime-guards`,
    content: input.autoAppended?.filter(Boolean).join('\n') || '来自当前资产、路由、参考图预算或审核状态自动追加的约束。',
  },
  {
    controlType: 'provider-sent',
    label: '实际发送给 provider',
    source: input.providerSentLabel || `${input.target}:prepared-payload`,
    content: [input.prompt, input.negativePrompt ? `Negative prompt: ${input.negativePrompt}` : '']
      .filter(Boolean)
      .join('\n\n'),
  },
];

const createProviderPromptSummary = (input: {
  actualRole?: GenerationAuditProviderPromptSummary['actualRole'];
  payloadShape: string;
  hasSystemMessage?: boolean;
  notes?: string[];
}): GenerationAuditProviderPromptSummary => ({
  actualRole: input.actualRole || 'user',
  hasSystemMessage: input.hasSystemMessage || false,
  payloadShape: input.payloadShape,
  notes: input.notes || [
    'Internal fixed rules may be merged into the provider user message; they are not labeled as provider system prompt unless the payload actually has role: system.',
  ],
});

const normalizeReferenceRole = (role: string): GenerationAuditReferenceRole => {
  if (role === 'character' || role === 'scene' || role === 'prop' || role === 'action' || role === 'turnaround') {
    return role;
  }
  if (role === 'storyboard' || role === 'keyframe' || role === 'video') {
    return role;
  }
  return 'storyboard';
};

const isCriticalIdentityReference = (reference: ReferenceInput): boolean => {
  const officialPackRole = String(reference.contractAnchors?.officialPackRole || '');
  const sourceAssetId = String(reference.sourceAssetId || reference.id || '');
  return Boolean(
    reference.criticalIdentity ||
    reference.role === 'turnaround' ||
    officialPackRole === 'source' ||
    officialPackRole === 'turnaroundSheet' ||
    officialPackRole === 'turnaround' ||
    officialPackRole === 'silhouette' ||
    /:turnaround(?:Sheet)?$/i.test(sourceAssetId)
  );
};

const toAuditReference = (
  reference: ReferenceInput,
  index: number,
  transportStatus: GenerationAuditTransportStatus,
  providerField?: string,
  note?: string
): GenerationAuditReference => ({
  index,
  role: normalizeReferenceRole(String(reference.role || 'storyboard')),
  sourceAssetId: String(reference.sourceAssetId || reference.id || `reference-${index}`),
  authority: reference.authority,
  reviewStatus: String(reference.reviewStatus || ''),
  transportStatus,
  providerField,
  imageDigest: simpleDigest(reference.image),
  criticalIdentity: isCriticalIdentityReference(reference),
  dropReason: reference.dropReason,
  note,
});

const buildImageFieldSummary = (
  field: string,
  sourceAssetId: string,
  image?: string
): { field: string; sourceAssetId: string; digest?: string; payloadChars?: number } => ({
  field,
  sourceAssetId,
  digest: simpleDigest(image),
  payloadChars: countChars(image),
});

const getImageMimeType = (image?: string): string | undefined => {
  const match = String(image || '').match(/^data:(image\/[^;]+);base64,/i);
  return match?.[1];
};

const inferImageApiFormat = (
  modelId?: string,
  referenceCount: number = 0
): GenerationAuditProviderRequestManifest['apiFormat'] => {
  const normalized = String(modelId || '').toLowerCase();
  if (/gemini/.test(normalized)) return 'gemini-generate-content';
  if (/gpt-image|dall-?e|openai/.test(normalized)) {
    return referenceCount > 0 ? 'openai-images-edits' : 'openai-images-generations';
  }
  return 'unknown';
};

const inferImageEndpoint = (
  apiFormat: GenerationAuditProviderRequestManifest['apiFormat'],
  modelId?: string
): string | undefined => {
  const model = String(modelId || '').trim();
  if (!model || model === 'unknown') return undefined;
  if (apiFormat === 'gemini-generate-content') return `/v1beta/models/${model}:generateContent`;
  if (apiFormat === 'openai-images-edits') return '/v1/images/edits';
  if (apiFormat === 'openai-images-generations') return '/v1/images/generations';
  return undefined;
};

const buildImageProviderRequestManifest = (input: {
  modelId?: string;
  prompt: string;
  aspectRatio?: AspectRatio;
  references: GenerationAuditReference[];
  identityShapeGuards?: IdentityShapeGuardUsage[];
  promptCompaction?: GenerationAuditProviderRequestManifest['promptCompaction'];
  sourceReferences?: ReferenceInput[];
}): GenerationAuditProviderRequestManifest => {
  const apiFormat = inferImageApiFormat(input.modelId, input.references.length);
  const sourceById = new Map(
    (input.sourceReferences || []).map((reference) => [
      String(reference.sourceAssetId || reference.id || ''),
      reference,
    ])
  );
  const inlineDataParts = input.references.map((reference, index) => {
    const source = sourceById.get(reference.sourceAssetId);
    const field = apiFormat === 'gemini-generate-content'
      ? `contents[0].parts[${index + 1}].inlineData`
      : 'image[]';
    return {
      field,
      sourceAssetId: reference.sourceAssetId,
      digest: reference.imageDigest,
      mimeType: getImageMimeType(source?.image),
      criticalIdentity: reference.criticalIdentity,
    };
  });

  return {
    apiFormat,
    endpoint: inferImageEndpoint(apiFormat, input.modelId),
    model: input.modelId || 'unknown',
    aspectRatio: input.aspectRatio,
    promptLength: countChars(input.prompt),
    promptCompaction: input.promptCompaction || {
      source: 'unknown',
      truncated: false,
    },
    partsLength: apiFormat === 'gemini-generate-content'
      ? 1 + inlineDataParts.length
      : inlineDataParts.length,
    inlineDataParts,
    identityShapeGuards: input.identityShapeGuards,
  };
};

const mapVideoReferenceRoleToAuditRole = (
  role: VideoReferenceInput['role']
): GenerationAuditReferenceRole =>
  role === 'reference_image' ? 'storyboard' : 'keyframe';

const toProviderRoleField = (
  reference: VideoReferenceInput,
  contentIndex: number
): string =>
  `content[${contentIndex}].role:${reference.role}`;

const hasOfficialPackReference = (references: GenerationAuditReference[]): boolean =>
  references.some((reference) => reference.authority === 'approved-official-pack');

const hasSentOfficialPackReference = (references: GenerationAuditReference[]): boolean =>
  references.some(
    (reference) =>
      reference.authority === 'approved-official-pack' &&
      reference.transportStatus === 'sent'
  );

const hasSentReviewedVisualAnchorReference = (references: GenerationAuditReference[]): boolean =>
  references.some(
    (reference) =>
      reference.transportStatus === 'sent' &&
      String(reference.reviewStatus || '').toLowerCase() === 'approved' &&
      (
        reference.role === 'storyboard' ||
        reference.role === 'keyframe' ||
        reference.authority === 'approved-visual-anchor'
      )
  );

const summarizeIdentityReference = (
  references: GenerationAuditReference[],
  officialPackConstraintInPrompt?: boolean
): GenerationAuditSnapshot['summary']['identityReference'] => {
  if (hasSentOfficialPackReference(references) || hasSentReviewedVisualAnchorReference(references)) return 'sent';
  if (hasOfficialPackReference(references) || officialPackConstraintInPrompt) return 'prompt-only';
  return 'not sent';
};

const findSentFrameReference = (
  references: SentVideoFrameReferenceInput[] = [],
  providerField: SentVideoFrameReferenceInput['providerField']
): ReferenceInput | undefined =>
  references.find((item) => item.providerField === providerField)?.reference;

export const buildVideoAuditSnapshot = (input: {
  shotId: string;
  shotRevision?: string;
  prompt: string;
  negativePrompt?: string;
  promptSource?: GenerationAuditSnapshot['promptSource'];
  modelId: string;
  providerId?: string;
  modelRouting: VideoModelRoutingLike;
  routedFrames: RoutedVideoFramesLike;
  sentFrameReferences?: SentVideoFrameReferenceInput[];
  providerReferences?: VideoReferenceInput[];
  candidateReferences?: ReferenceInput[];
  preflightIssues?: PromptLintIssue[];
  officialPackConstraintInPrompt?: boolean;
  identityShapeGuards?: IdentityShapeGuardUsage[];
  providerPayload?: Record<string, unknown>;
}): GenerationAuditSnapshot => {
  const prompt = normalizeText(input.prompt);
  const constraints = constraintsFromPreflightIssues(input.preflightIssues);
  const references: GenerationAuditReference[] = [];
  const providerImageFields: GenerationAuditSnapshot['providerPayloadSummary']['imageFields'] = [];
  const providerReferences = (input.providerReferences || [])
    .filter((reference) => String(reference?.image || '').trim());

  if (providerReferences.length > 0) {
    providerReferences.forEach((reference, index) => {
      const providerField = toProviderRoleField(reference, index + 1);
      const sourceAssetId = String(reference.sourceAssetId || `video:${reference.role}`);
      references.push({
        index: references.length,
        role: mapVideoReferenceRoleToAuditRole(reference.role),
        sourceAssetId,
        authority: reference.reviewStatus === 'approved'
          ? 'approved-visual-anchor'
          : `${reference.role}-reference`,
        reviewStatus: reference.reviewStatus,
        transportStatus: 'sent',
        providerField,
        imageDigest: simpleDigest(reference.image),
      });
      providerImageFields.push(buildImageFieldSummary(providerField, sourceAssetId, reference.image));
    });
  } else if (input.routedFrames.startImage) {
    const startReference = findSentFrameReference(input.sentFrameReferences, 'startImageBase64');
    const startSourceAssetId = String(startReference?.sourceAssetId || startReference?.id || 'video:start-frame');
    references.push({
      index: references.length,
      role: normalizeReferenceRole(String(startReference?.role || 'keyframe')),
      sourceAssetId: startSourceAssetId,
      authority: startReference?.authority || 'start-frame',
      reviewStatus: startReference?.reviewStatus,
      transportStatus: 'sent',
      providerField: 'startImageBase64',
      imageDigest: simpleDigest(input.routedFrames.startImage),
    });
    providerImageFields.push(buildImageFieldSummary('startImageBase64', startSourceAssetId, input.routedFrames.startImage));
  }

  if (providerReferences.length === 0 && input.routedFrames.endImage) {
    const endReference = findSentFrameReference(input.sentFrameReferences, 'endImageBase64');
    const endSourceAssetId = String(endReference?.sourceAssetId || endReference?.id || 'video:end-frame');
    references.push({
      index: references.length,
      role: normalizeReferenceRole(String(endReference?.role || 'keyframe')),
      sourceAssetId: endSourceAssetId,
      authority: endReference?.authority || 'end-frame',
      reviewStatus: endReference?.reviewStatus,
      transportStatus: 'sent',
      providerField: 'endImageBase64',
      imageDigest: simpleDigest(input.routedFrames.endImage),
    });
    providerImageFields.push(buildImageFieldSummary('endImageBase64', endSourceAssetId, input.routedFrames.endImage));
  }

  (input.candidateReferences || []).forEach((reference) => {
    const isOfficialPack = reference.authority === 'approved-official-pack';
    references.push(
      toAuditReference(
        reference,
        references.length,
        isOfficialPack && input.officialPackConstraintInPrompt ? 'prompt-only' : 'candidate-only',
        undefined,
        isOfficialPack ? 'Official pack constrains prompt text but is not a separate provider reference for video.' : undefined
      )
    );
  });

  const promiseMismatches: GenerationAuditConstraint[] = [];
  const riskNotes: string[] = [];
  const identityReference = summarizeIdentityReference(references, input.officialPackConstraintInPrompt);
  if (identityReference === 'prompt-only') {
    const warning = {
      severity: 'warning' as const,
      code: 'official-pack-prompt-only',
      label: 'Official pack is not sent as a provider reference.',
      detail: 'Official pack identity constraints are present only in prompt text unless routed as the start or end frame.',
    };
    promiseMismatches.push(warning);
    riskNotes.push('official pack prompt-only: provider payload only carries start/end video frames.');
  }

  if (input.routedFrames.ignoredEndFrame) {
    constraints.push({
      severity: 'info',
      code: 'end-frame-ignored-by-route',
      label: 'End frame will be ignored by model routing.',
      detail: 'The selected model or storyboard-grid route uses start frame only.',
    });
  }
  if ((input.identityShapeGuards || []).some((guard) => guard.status === 'pending-review')) {
    constraints.push({
      severity: 'warning',
      code: 'identity-shape-guard-pending-review',
      label: 'Identity shape guard is pending review.',
      detail: 'An auto-generated or feedback-derived identityShapeGuard is used as a draft and should be reviewed by the user.',
    });
  }

  const ignoredInputs = [
    ...(input.routedFrames.ignoredEndFrame ? ['endImageBase64'] : []),
    ...(identityReference === 'prompt-only' ? ['officialPackReference'] : []),
  ];
  const frameRoute = providerReferences.some((reference) => reference.role === 'reference_image')
    ? providerReferences.filter((reference) => reference.role === 'reference_image').length >= 9
      ? 'storyboard nine references'
      : 'storyboard single reference'
    : input.routedFrames.ignoredEndFrame
      ? 'end ignored'
      : input.routedFrames.startImage && input.routedFrames.endImage
      ? 'start+end'
      : input.routedFrames.startImage
        ? 'start only'
        : 'none';
  const hasProviderReferences = providerReferences.length > 0;
  const hasStoryboardReferenceImages = providerReferences.some((reference) => reference.role === 'reference_image');
  const status = statusFromConstraints(constraints, promiseMismatches);

  return {
    id: makeAuditId('video', input.shotId, prompt),
    schemaVersion: 1,
    target: 'video',
    shotId: String(input.shotId || ''),
    shotRevision: input.shotRevision,
    createdAt: Date.now(),
    status,
    readiness: readinessFromStatus(status),
    summary: {
      targetLabel: 'video',
      identityReference,
      frameRoute,
      renderer: 'model',
      maxRisk: [...promiseMismatches, ...constraints].find((constraint) => constraint.severity !== 'info')?.label || 'No blocking risk detected.',
    },
    prompt,
    negativePrompt: normalizeText(input.negativePrompt) || undefined,
    promptLength: countChars(prompt),
    promptSource: input.promptSource || 'unknown',
    promptSections: createPromptSections({
      target: 'video',
      prompt,
      negativePrompt: input.negativePrompt,
      userEditable: ['shot.actionSummary', 'shot.cameraMovement', 'shot.nineGrid.panels', 'shot.interval.videoPrompt'],
      projectConfig: [
        `model: ${input.modelId}`,
        input.providerId ? `provider: ${input.providerId}` : '',
      ],
      systemFixed: ['video template', 'identity consistency rule', 'provider routing rule'],
      autoAppended: [
        input.officialPackConstraintInPrompt ? 'official casting lock in prompt text' : '',
        input.identityShapeGuards?.length ? 'identityShapeGuard' : '',
        input.routedFrames.ignoredEndFrame ? 'ignored end frame note' : '',
      ],
      providerSentLabel: 'video prepared payload',
    }),
    providerPromptSummary: createProviderPromptSummary({
      actualRole: 'user',
      payloadShape: hasProviderReferences
        ? 'video references payload'
        : input.routedFrames.startImage || input.routedFrames.endImage
          ? 'video start/end frame payload'
          : 'prompt-only video payload',
    }),
    identityShapeGuards: input.identityShapeGuards,
    modelCapability: {
      modelId: input.modelRouting.normalizedModelId || input.modelId,
      providerId: input.providerId,
      supportsStartFrame: input.modelRouting.supportsStartFrame !== false,
      supportsEndFrame: input.modelRouting.supportsEndFrame !== false,
      supportsMultiReference: hasStoryboardReferenceImages ? true : false,
      payloadShape: hasProviderReferences
        ? 'multi-reference'
        : input.routedFrames.startImage && input.routedFrames.endImage
        ? 'start-end-image'
        : input.routedFrames.startImage
          ? 'single-image'
          : 'prompt-only',
      ignoredInputs,
    },
    providerPayloadSummary: {
      promptSent: true,
      negativePromptSent: false,
      imageFields: providerImageFields,
      totalImagePayloadChars: providerImageFields.reduce((total, field) => total + (field.payloadChars || 0), 0),
      omittedFields: ignoredInputs,
    },
    references,
    droppedReferences: [],
    constraints,
    promiseMismatches,
    riskNotes,
  };
};

export const prepareVideoGenerationRequest = (input: {
  payload: VideoGenerationPayload;
  audit: Omit<
    Parameters<typeof buildVideoAuditSnapshot>[0],
    'prompt' | 'modelId' | 'routedFrames'
  > & {
    routedFrames: RoutedVideoFramesLike;
  };
}): PreparedGenerationRequest<VideoGenerationPayload> => {
  const payload: VideoGenerationPayload = {
    prompt: normalizeText(input.payload.prompt),
    startImage: input.payload.startImage,
    endImage: input.payload.endImage,
    references: input.payload.references,
    modelId: input.payload.modelId,
    aspectRatio: input.payload.aspectRatio,
    duration: input.payload.duration,
  };

  return {
    payload,
    audit: buildVideoAuditSnapshot({
      ...input.audit,
      prompt: payload.prompt,
      modelId: payload.modelId,
      routedFrames: {
        ...input.audit.routedFrames,
        startImage: payload.startImage,
        endImage: payload.endImage,
      },
      providerReferences: payload.references,
    }),
  };
};

export const buildStoryboardImageAuditSnapshot = (input: {
  shotId: string;
  shotRevision?: string;
  prompt: string;
  negativePrompt?: string;
  promptSource?: GenerationAuditSnapshot['promptSource'];
  modelId?: string;
  providerId?: string;
  renderer: 'model';
  referencePackType?: string;
  aspectRatio?: AspectRatio;
  identityShapeGuards?: IdentityShapeGuardUsage[];
  promptCompaction?: GenerationAuditProviderRequestManifest['promptCompaction'];
  selectedReferences?: ReferenceInput[];
  droppedReferences?: ReferenceInput[];
  panels?: Array<{ index: number; shotSize?: string; cameraAngle?: string; description?: string }>;
  preflightIssues?: PromptLintIssue[];
}): GenerationAuditSnapshot => {
  const prompt = normalizeText(input.prompt);
  const constraints = constraintsFromPreflightIssues(input.preflightIssues);
  const references = (input.selectedReferences || []).map((reference, index) =>
    toAuditReference(reference, index, 'sent', 'referenceImages')
  );
  const droppedReferences = (input.droppedReferences || []).map((reference, index) =>
    toAuditReference(reference, index, 'dropped', undefined, reference.dropReason || 'Reference was not selected for provider payload.')
  );

  if (!input.panels?.length) {
    constraints.push({
      severity: 'warning',
      code: 'missing-panel-descriptions',
      label: 'Panel descriptions are missing from audit input.',
      detail: 'Storyboard audit should show panel descriptions before image generation.',
    });
  } else {
    constraints.push({
      severity: 'info',
      code: 'panel-descriptions-included',
      label: 'Panel descriptions are included in the prepared prompt summary.',
      detail: `${input.panels.length} panel descriptions are present before storyboard image generation.`,
    });
  }

  if (droppedReferences.some((reference) => reference.authority === 'approved-official-pack')) {
    constraints.push({
      severity: 'warning',
      code: 'official-reference-dropped',
      label: 'Official identity reference was dropped.',
      detail: 'A dropped official pack reference is high risk for character drift.',
    });
  }
  if (droppedReferences.some((reference) => reference.criticalIdentity)) {
    constraints.push({
      severity: 'warning',
      code: 'critical-identity-reference-dropped',
      label: 'Critical identity reference was dropped.',
      detail: 'A source, turnaround, silhouette, or explicit critical identity reference did not enter the provider request.',
    });
  }
  if ((input.identityShapeGuards || []).some((guard) => guard.status === 'pending-review')) {
    constraints.push({
      severity: 'warning',
      code: 'identity-shape-guard-pending-review',
      label: 'Identity shape guard is pending review.',
      detail: 'An auto-generated or feedback-derived identityShapeGuard is used as a draft and should be reviewed by the user.',
    });
  }

  const identityReference = summarizeIdentityReference(references);
  const status = statusFromConstraints(constraints);
  const providerRequestManifest = buildImageProviderRequestManifest({
    modelId: input.modelId || 'unknown',
    prompt,
    aspectRatio: input.aspectRatio,
    references,
    identityShapeGuards: input.identityShapeGuards,
    promptCompaction: input.promptCompaction,
    sourceReferences: input.selectedReferences,
  });
  const sourceById = new Map(
    (input.selectedReferences || []).map((reference) => [
      String(reference.sourceAssetId || reference.id || ''),
      reference,
    ])
  );

  return {
    id: makeAuditId('storyboard-image', input.shotId, prompt),
    schemaVersion: 1,
    target: 'storyboard-image',
    shotId: String(input.shotId || ''),
    shotRevision: input.shotRevision,
    createdAt: Date.now(),
    status,
    readiness: readinessFromStatus(status),
    summary: {
      targetLabel: 'storyboard-image',
      identityReference,
      frameRoute: 'none',
      renderer: input.renderer,
      maxRisk: constraints.find((constraint) => constraint.severity !== 'info')?.label || 'No blocking risk detected.',
    },
    prompt,
    negativePrompt: normalizeText(input.negativePrompt) || undefined,
    promptLength: countChars(prompt),
    promptSource: input.promptSource || 'unknown',
    promptSections: createPromptSections({
      target: 'storyboard-image',
      prompt,
      negativePrompt: input.negativePrompt,
      userEditable: (input.panels || []).map((panel) => `panel ${panel.index + 1}: ${panel.description || ''}`),
      projectConfig: [
        input.aspectRatio ? `aspectRatio: ${input.aspectRatio}` : '',
        input.referencePackType ? `referencePackType: ${input.referencePackType}` : '',
        input.modelId ? `model: ${input.modelId}` : '',
      ],
      systemFixed: ['storyboard layout instruction', 'image no-text constraint'],
      autoAppended: [
        input.identityShapeGuards?.length ? 'identityShapeGuard' : '',
        references.some((reference) => reference.authority === 'approved-official-pack')
          ? 'official casting storyboard lock'
          : '',
        input.negativePrompt ? 'negative prompt' : '',
      ],
      providerSentLabel: 'image prepared payload',
    }),
    providerPromptSummary: createProviderPromptSummary({
      actualRole: 'user',
      payloadShape: references.length > 0 ? 'image prompt with references' : 'image prompt-only payload',
    }),
    referencePackType: input.referencePackType,
    identityShapeGuards: input.identityShapeGuards,
    providerRequestManifest,
    modelCapability: {
      modelId: input.modelId || 'unknown',
      providerId: input.providerId,
      supportsStartFrame: false,
      supportsEndFrame: false,
      supportsMultiReference: 'unknown',
      payloadShape: 'multi-reference',
      ignoredInputs: [],
    },
    providerPayloadSummary: {
      promptSent: true,
      negativePromptSent: !!normalizeText(input.negativePrompt),
      imageFields: references.map((reference) => ({
        field: 'referenceImages',
        sourceAssetId: reference.sourceAssetId,
        digest: reference.imageDigest,
        payloadChars: countChars(sourceById.get(reference.sourceAssetId)?.image),
      })),
      totalImagePayloadChars: references.reduce(
        (total, reference) => total + countChars(sourceById.get(reference.sourceAssetId)?.image),
        0
      ),
      omittedFields: [],
    },
    references,
    droppedReferences,
    constraints,
    promiseMismatches: [],
    riskNotes: constraints
      .filter((constraint) => constraint.severity === 'warning' || constraint.severity === 'blocker')
      .map((constraint) => `${constraint.code}: ${constraint.detail}`),
  };
};

export const prepareStoryboardImageGenerationRequest = <
  TPayload extends StoryboardImageGenerationPayload
>(input: {
  payload: TPayload;
  audit: Omit<
    Parameters<typeof buildStoryboardImageAuditSnapshot>[0],
    'prompt' | 'renderer' | 'referencePackType' | 'panels'
  >;
}): PreparedGenerationRequest<TPayload> => {
  const payload = {
    ...input.payload,
    prompt: normalizeText(input.payload.prompt),
  };

  return {
    payload,
    audit: buildStoryboardImageAuditSnapshot({
      ...input.audit,
      prompt: payload.prompt,
      negativePrompt: payload.negativePrompt,
      renderer: payload.renderer,
      referencePackType: payload.referencePackType,
      aspectRatio: payload.aspectRatio,
      panels: payload.panels,
    }),
  };
};

const buildImageAuditSnapshot = (input: {
  target: 'keyframe' | 'asset-image';
  shotId: string;
  targetLabel: string;
  prompt: string;
  negativePrompt?: string;
  promptSource?: GenerationAuditSnapshot['promptSource'];
  modelId?: string;
  providerId?: string;
  aspectRatio?: AspectRatio;
  renderer?: 'model' | 'unknown';
  referencePackType?: string;
  identityShapeGuards?: IdentityShapeGuardUsage[];
  selectedReferences?: ReferenceInput[];
  droppedReferences?: ReferenceInput[];
  preflightIssues?: PromptLintIssue[];
  userEditable?: string[];
  projectConfig?: string[];
  systemFixed?: string[];
  autoAppended?: string[];
}): GenerationAuditSnapshot => {
  const prompt = normalizeText(input.prompt);
  const constraints = constraintsFromPreflightIssues(input.preflightIssues);
  const references = (input.selectedReferences || []).map((reference, index) =>
    toAuditReference(reference, index, 'sent', 'referenceImages')
  );
  const droppedReferences = (input.droppedReferences || []).map((reference, index) =>
    toAuditReference(reference, index, 'dropped', undefined, reference.dropReason || 'Reference was not selected for provider payload.')
  );

  if (droppedReferences.some((reference) => reference.criticalIdentity)) {
    constraints.push({
      severity: 'warning',
      code: 'critical-identity-reference-dropped',
      label: 'Critical identity reference was dropped.',
      detail: 'A source, turnaround, silhouette, or explicit critical identity reference did not enter the provider request.',
    });
  }

  if ((input.identityShapeGuards || []).some((guard) => guard.status === 'pending-review')) {
    constraints.push({
      severity: 'warning',
      code: 'identity-shape-guard-pending-review',
      label: 'Identity shape guard is pending review.',
      detail: 'An auto-generated or feedback-derived identityShapeGuard is used as a draft and should be reviewed by the user.',
    });
  }

  const status = statusFromConstraints(constraints);
  const providerRequestManifest = buildImageProviderRequestManifest({
    modelId: input.modelId || 'unknown',
    prompt,
    aspectRatio: input.aspectRatio,
    references,
    identityShapeGuards: input.identityShapeGuards,
    sourceReferences: input.selectedReferences,
  });
  const sourceById = new Map(
    (input.selectedReferences || []).map((reference) => [
      String(reference.sourceAssetId || reference.id || ''),
      reference,
    ])
  );

  return {
    id: makeAuditId(input.target, input.shotId, prompt),
    schemaVersion: 1,
    target: input.target,
    shotId: String(input.shotId || ''),
    createdAt: Date.now(),
    status,
    readiness: readinessFromStatus(status),
    summary: {
      targetLabel: input.targetLabel,
      identityReference: summarizeIdentityReference(references),
      frameRoute: input.target === 'keyframe' ? 'start only' : 'none',
      renderer: input.renderer || 'model',
      maxRisk: constraints.find((constraint) => constraint.severity !== 'info')?.label || 'No blocking risk detected.',
    },
    prompt,
    negativePrompt: normalizeText(input.negativePrompt) || undefined,
    promptLength: countChars(prompt),
    promptSource: input.promptSource || 'unknown',
    promptSections: createPromptSections({
      target: input.target,
      prompt,
      negativePrompt: input.negativePrompt,
      userEditable: input.userEditable,
      projectConfig: input.projectConfig,
      systemFixed: input.systemFixed,
      autoAppended: input.autoAppended,
      providerSentLabel: `${input.target} prepared payload`,
    }),
    providerPromptSummary: createProviderPromptSummary({
      actualRole: 'user',
      payloadShape: references.length > 0 ? 'image prompt with references' : 'image prompt-only payload',
    }),
    referencePackType: input.referencePackType,
    identityShapeGuards: input.identityShapeGuards,
    providerRequestManifest,
    modelCapability: {
      modelId: input.modelId || 'unknown',
      providerId: input.providerId,
      supportsStartFrame: false,
      supportsEndFrame: false,
      supportsMultiReference: 'unknown',
      payloadShape: references.length > 0 ? 'multi-reference' : 'prompt-only',
      ignoredInputs: [],
    },
    providerPayloadSummary: {
      promptSent: true,
      negativePromptSent: !!normalizeText(input.negativePrompt),
      imageFields: references.map((reference) => ({
        field: 'referenceImages',
        sourceAssetId: reference.sourceAssetId,
        digest: reference.imageDigest,
        payloadChars: countChars(sourceById.get(reference.sourceAssetId)?.image),
      })),
      totalImagePayloadChars: references.reduce(
        (total, reference) => total + countChars(sourceById.get(reference.sourceAssetId)?.image),
        0
      ),
      omittedFields: droppedReferences.map((reference) => reference.sourceAssetId),
    },
    references,
    droppedReferences,
    constraints,
    promiseMismatches: [],
    riskNotes: constraints
      .filter((constraint) => constraint.severity === 'warning' || constraint.severity === 'blocker')
      .map((constraint) => `${constraint.code}: ${constraint.detail}`),
  };
};

export const buildKeyframeAuditSnapshot = (input: {
  shotId: string;
  frameType: 'start' | 'end';
  repairMode?: boolean;
  prompt: string;
  negativePrompt?: string;
  promptSource?: GenerationAuditSnapshot['promptSource'];
  modelId?: string;
  providerId?: string;
  aspectRatio?: AspectRatio;
  referencePackType?: string;
  continuityReferenceImage?: string;
  identityShapeGuards?: IdentityShapeGuardUsage[];
  selectedReferences?: ReferenceInput[];
  droppedReferences?: ReferenceInput[];
  preflightIssues?: PromptLintIssue[];
}): GenerationAuditSnapshot =>
  buildImageAuditSnapshot({
    target: 'keyframe',
    shotId: input.shotId,
    targetLabel: `${input.frameType}-keyframe`,
    prompt: input.prompt,
    negativePrompt: input.negativePrompt,
    promptSource: input.promptSource,
    modelId: input.modelId,
    providerId: input.providerId,
    aspectRatio: input.aspectRatio,
    referencePackType: input.referencePackType,
    identityShapeGuards: input.identityShapeGuards,
    selectedReferences: input.selectedReferences,
    droppedReferences: input.droppedReferences,
    preflightIssues: input.preflightIssues,
    userEditable: [`shot.actionSummary`, `${input.frameType} keyframe visual prompt`],
    projectConfig: [
      input.aspectRatio ? `aspectRatio: ${input.aspectRatio}` : '',
      input.referencePackType ? `referencePackType: ${input.referencePackType}` : '',
      input.modelId ? `model: ${input.modelId}` : '',
    ],
    systemFixed: ['keyframe template', 'identity lock rule', 'negative prompt aggregation'],
    autoAppended: [
      input.repairMode ? 'official casting repair prompt' : '',
      input.continuityReferenceImage ? 'continuity reference image' : '',
      input.identityShapeGuards?.length ? 'identityShapeGuard' : '',
    ],
  });

export const prepareKeyframeGenerationRequest = <
  TPayload extends KeyframeGenerationPayload
>(input: {
  payload: TPayload;
  audit: Omit<
    Parameters<typeof buildKeyframeAuditSnapshot>[0],
    'prompt' | 'negativePrompt' | 'modelId' | 'aspectRatio' | 'frameType' | 'repairMode' | 'referencePackType' | 'continuityReferenceImage'
  >;
}): PreparedGenerationRequest<TPayload> => {
  const payload = {
    ...input.payload,
    prompt: normalizeText(input.payload.prompt),
  };

  return {
    payload,
    audit: buildKeyframeAuditSnapshot({
      ...input.audit,
      prompt: payload.prompt,
      negativePrompt: payload.negativePrompt,
      modelId: payload.modelId,
      aspectRatio: payload.aspectRatio,
      frameType: payload.frameType,
      repairMode: payload.repairMode,
      referencePackType: payload.referencePackType,
      continuityReferenceImage: payload.continuityReferenceImage,
    }),
  };
};

export const buildAssetImageAuditSnapshot = (input: {
  assetType: AssetImageGenerationPayload['assetType'];
  assetId: string;
  prompt: string;
  negativePrompt?: string;
  promptSource?: GenerationAuditSnapshot['promptSource'];
  modelId?: string;
  providerId?: string;
  visualStyle?: string;
  aspectRatio?: AspectRatio;
  referencePackType?: string;
  selectedReferences?: ReferenceInput[];
  droppedReferences?: ReferenceInput[];
  fixedRules?: string[];
}): GenerationAuditSnapshot =>
  buildImageAuditSnapshot({
    target: 'asset-image',
    shotId: input.assetId,
    targetLabel: `${input.assetType}-asset`,
    prompt: input.prompt,
    negativePrompt: input.negativePrompt,
    promptSource: input.promptSource,
    modelId: input.modelId,
    providerId: input.providerId,
    aspectRatio: input.aspectRatio,
    referencePackType: input.referencePackType,
    selectedReferences: input.selectedReferences,
    droppedReferences: input.droppedReferences,
    userEditable: [`${input.assetType}.visualPrompt`, `${input.assetType}.description`],
    projectConfig: [
      input.visualStyle ? `visualStyle: ${input.visualStyle}` : '',
      input.aspectRatio ? `aspectRatio: ${input.aspectRatio}` : '',
      input.referencePackType ? `referencePackType: ${input.referencePackType}` : '',
      input.modelId ? `model: ${input.modelId}` : '',
    ],
    systemFixed: input.fixedRules || [`${input.assetType} image generation rule`],
    autoAppended: [
      input.assetType === 'scene' ? 'pure environment / no people' : '',
      input.assetType === 'prop' ? 'object-only clean background' : '',
      input.assetType === 'character' ? 'identity lock when references are available' : '',
    ],
  });

export const prepareAssetImageGenerationRequest = <
  TPayload extends AssetImageGenerationPayload
>(input: {
  payload: TPayload;
  audit: Omit<
    Parameters<typeof buildAssetImageAuditSnapshot>[0],
    'prompt' | 'negativePrompt' | 'modelId' | 'aspectRatio' | 'assetType' | 'assetId' | 'referencePackType'
  >;
}): PreparedGenerationRequest<TPayload> => {
  const payload = {
    ...input.payload,
    prompt: normalizeText(input.payload.prompt),
  };

  return {
    payload,
    audit: buildAssetImageAuditSnapshot({
      ...input.audit,
      prompt: payload.prompt,
      negativePrompt: payload.negativePrompt,
      modelId: payload.modelId,
      aspectRatio: payload.aspectRatio,
      assetType: payload.assetType,
      assetId: payload.assetId,
      referencePackType: payload.referencePackType,
    }),
  };
};

export const buildScriptPipelineAuditSummary = (input: {
  stage: ScriptPipelineAuditSummary['stage'];
  modelId: string;
  input: {
    rawScript?: string;
    language?: string;
    visualStyle?: string;
    targetDuration?: string;
  };
  output?: {
    characterCount?: number;
    sceneCount?: number;
    propCount?: number;
    storyParagraphCount?: number;
    shotCount?: number;
  };
  config?: Record<string, string | number | boolean | undefined>;
}): ScriptPipelineAuditSummary => {
  const digestInput = JSON.stringify({
    stage: input.stage,
    modelId: input.modelId,
    input: {
      rawScriptLength: countChars(input.input.rawScript),
      language: input.input.language,
      visualStyle: input.input.visualStyle,
      targetDuration: input.input.targetDuration,
    },
    config: input.config || {},
  });

  return {
    id: `pipeline-${input.stage}-${simpleDigest(digestInput)?.replace(/[^a-z0-9]/gi, '').slice(0, 20) || 'empty'}`,
    stage: input.stage,
    modelId: input.modelId,
    inputDigest: simpleDigest(digestInput) || 'digest:00000000:0',
    inputSummary: {
      rawScriptLength: countChars(input.input.rawScript),
      language: input.input.language,
      visualStyle: input.input.visualStyle,
      targetDuration: input.input.targetDuration,
    },
    outputCounts: input.output || {},
    configSummary: input.config || {},
    createdAt: Date.now(),
  };
};

export const buildLightweightPromptSourceRecord = (input: {
  operation: string;
  modelId: string;
  userInputs?: string[];
  projectConfig?: string[];
  fixedRules?: string[];
  resultText?: string;
}): LightweightPromptSourceRecord => {
  const resultText = normalizeText(input.resultText);
  const sections = createPromptSections({
    target: 'lightweight-text',
    prompt: resultText,
    userEditable: input.userInputs,
    projectConfig: input.projectConfig,
    systemFixed: input.fixedRules,
    autoAppended: [],
    providerSentLabel: `${input.operation}:result-summary`,
  });
  return {
    id: `lightweight-${input.operation}-${simpleDigest(resultText)?.replace(/[^a-z0-9]/gi, '').slice(0, 20) || 'empty'}`,
    operation: input.operation,
    modelId: input.modelId,
    sections: sections.filter((section) => section.controlType !== 'auto-appended'),
    resultLength: countChars(resultText),
    createdAt: Date.now(),
  };
};

export const buildAudioAuditSummary = (input: {
  shotId: string;
  text: string;
  mode: string;
  language: string;
  modelId: string;
  voice?: string;
  outputFormat?: string;
  audioDataUrl?: string;
}): AudioAuditSummary => ({
  id: `audio-${input.shotId}-${simpleDigest(input.text)?.replace(/[^a-z0-9]/gi, '').slice(0, 20) || 'empty'}`,
  target: 'audio',
  shotId: input.shotId,
  textDigest: simpleDigest(input.text) || 'digest:00000000:0',
  textLength: countChars(input.text),
  mode: input.mode,
  language: input.language,
  modelId: input.modelId,
  voice: input.voice,
  outputFormat: input.outputFormat,
  audioDigest: simpleDigest(input.audioDataUrl),
  createdAt: Date.now(),
});

const sanitizeValue = (value: unknown, key: string = ''): unknown => {
  if (isSecretKey(key)) return undefined;

  if (typeof value === 'string') {
    return isBase64DataUrl(value) ? simpleDigest(value) : value;
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeValue(item))
      .filter((item) => item !== undefined);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .map(([entryKey, entryValue]) => [entryKey, sanitizeValue(entryValue, entryKey)])
        .filter(([, entryValue]) => entryValue !== undefined)
    );
  }

  return value;
};

export const sanitizeGenerationAuditSnapshot = (
  snapshot: GenerationAuditSnapshot
): GenerationAuditSnapshot =>
  sanitizeValue(snapshot) as GenerationAuditSnapshot;

export const buildGenerationAuditSummary = (
  snapshot: GenerationAuditSnapshot
): GenerationAuditSummaryMetadata => ({
  auditSnapshotId: snapshot.id,
  requestFingerprint: snapshot.id,
  target: snapshot.target,
  status: snapshot.status,
  modelId: snapshot.modelCapability.modelId,
  identityReference: snapshot.summary.identityReference,
  frameRoute: snapshot.summary.frameRoute,
  renderer: snapshot.summary.renderer,
  promptLength: snapshot.promptLength,
  referenceSourceAssetIds: snapshot.references
    .map((reference) => reference.sourceAssetId)
    .filter(Boolean),
  droppedReferenceSourceAssetIds: snapshot.droppedReferences
    .map((reference) => reference.sourceAssetId)
    .filter(Boolean),
  identityShapeGuards: snapshot.identityShapeGuards,
  riskNotes: [
    ...snapshot.riskNotes,
    ...snapshot.promiseMismatches.map((constraint) => `${constraint.code}: ${constraint.detail}`),
    ...snapshot.constraints
      .filter((constraint) => constraint.severity === 'blocker' || constraint.severity === 'warning')
      .map((constraint) => `${constraint.code}: ${constraint.detail}`),
  ].filter(Boolean),
});
