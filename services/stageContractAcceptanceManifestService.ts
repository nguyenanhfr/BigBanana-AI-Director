import type {
  StageContractArtifactRef,
  GenerationAuditSummaryMetadata,
  ProjectState,
  StageContractPolicyMetadata,
  StageContractReviewStatus,
  StageContractSourceAssetRef,
} from '../types.ts';

export type StageContractAcceptanceVerdict =
  | 'pass'
  | 'fail'
  | 'blocked'
  | 'pending-review'
  | 'test-only';

export interface StageContractProductPathEvidence {
  name: string;
  kind?: 'service' | 'config' | 'runner' | 'browser-runtime' | 'manifest-writer';
}

export interface StageContractShotAssetReferenceSummary {
  role: string;
  sourceAssetId: string;
  sourceAssetVersion?: number;
  authority: string;
  selected: boolean;
  dropReason?: string;
  reviewStatus?: StageContractReviewStatus;
  contractAnchors?: Record<string, string>;
}

export interface StageContractShotAssetBundleSummary {
  shotId: string;
  selectedReferences: StageContractShotAssetReferenceSummary[];
  droppedReferences: StageContractShotAssetReferenceSummary[];
  missingActionAssets?: Array<{
    characterId: string;
    characterName: string;
    missingActionKeys: string[];
  }>;
  panelAssetMappings?: Array<{
    panelIndex: number;
    sourceAssetIds: string[];
    fallbackReasons: string[];
  }>;
}

export interface StageContractProviderRequestManifest {
  endpoint?: string;
  body?: Record<string, any>;
  inputImageDigests?: Array<{
    field: string;
    sourceAssetId?: string;
    digest?: string;
  }>;
  outputHash?: string;
}

export interface StageContractPipelineAuditReportItem {
  id: string;
  stage: string;
  modelId: string;
  inputDigest: string;
  createdAt: number;
  outputCounts?: Record<string, number | undefined>;
}

export interface StageContractLightweightPromptRecordReportItem {
  id: string;
  operation: string;
  modelId: string;
  resultLength: number;
  createdAt: number;
}

export interface StageContractAudioAuditReportItem {
  id: string;
  target: 'audio';
  shotId?: string;
  textDigest?: string;
  textLength?: number;
  mode?: string;
  language?: string;
  modelId?: string;
  voice?: string;
  outputFormat?: string;
  audioDigest?: string;
}

export interface StageContractAcceptanceManifest {
  runId: string;
  phase: string;
  fixtureId: string;
  provider: string;
  model: string;
  inputProjectHash: string;
  fixtureRequiredAssets?: string[];
  fixtureExpectedOutcomes?: string[];
  manualReviewChecklist?: string[];
  productPathEvidence: StageContractProductPathEvidence[];
  sourceAssetIds: StageContractSourceAssetRef[];
  shotAssetBundleSummary?: StageContractShotAssetBundleSummary[];
  assetPolicy?: StageContractPolicyMetadata;
  generationAuditSummaries?: GenerationAuditSummaryMetadata[];
  pipelineAuditSummaries?: StageContractPipelineAuditReportItem[];
  lightweightPromptRecords?: StageContractLightweightPromptRecordReportItem[];
  audioAuditSummaries?: StageContractAudioAuditReportItem[];
  missingGenerationAuditCoverage?: string[];
  providerRequest?: StageContractProviderRequestManifest;
  fallbackPolicy?: StageContractPolicyMetadata['fallbackPolicy'];
  artifacts: StageContractArtifactRef[];
  manualVerdict: StageContractAcceptanceVerdict;
  blockedReason?: string;
  nextAction?: string;
  createdAt: string;
}

type ManifestInput = Omit<
  StageContractAcceptanceManifest,
  'createdAt' | 'productPathEvidence' | 'sourceAssetIds' | 'artifacts'
> & {
  productPathEvidence?: Array<string | StageContractProductPathEvidence>;
  sourceAssetIds?: StageContractSourceAssetRef[];
  shotAssetBundleSummary?: StageContractShotAssetBundleSummary[];
  generationAuditSummaries?: GenerationAuditSummaryMetadata[];
  pipelineAuditSummaries?: StageContractPipelineAuditReportItem[];
  lightweightPromptRecords?: StageContractLightweightPromptRecordReportItem[];
  audioAuditSummaries?: StageContractAudioAuditReportItem[];
  missingGenerationAuditCoverage?: string[];
  providerRequest?: StageContractProviderRequestManifest;
  artifacts?: StageContractArtifactRef[];
  fixtureRequiredAssets?: string[];
  fixtureExpectedOutcomes?: string[];
  manualReviewChecklist?: string[];
  createdAt?: string;
};

const normalizeEvidence = (
  items: Array<string | StageContractProductPathEvidence> = []
): StageContractProductPathEvidence[] =>
  items
    .map((item) => typeof item === 'string' ? { name: item } : item)
    .filter((item) => !!String(item?.name || '').trim())
    .map((item) => ({ ...item, name: String(item.name).trim() }));

const assertNoEmbeddedArtifact = (artifact: StageContractArtifactRef): void => {
  const path = String(artifact.path || '').trim();
  if (path.startsWith('data:')) {
    throw new Error('Acceptance manifest cannot embed base64 data URL artifacts.');
  }
};

const simpleDigest = (input?: string): string | undefined => {
  const value = String(input || '').trim();
  if (!value) return undefined;
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `digest:${(hash >>> 0).toString(16).padStart(8, '0')}:${value.length}`;
};

const isSecretKey = (key: string): boolean =>
  /api[-_]?key|authorization|bearer|secret|token|headers/i.test(key);

const isDataUrl = (value: string): boolean =>
  /^data:[^;]+;base64,/i.test(value);

const isSignedOrSensitiveUrl = (value: string): boolean => {
  if (!/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return /signature|credential|x-amz|expires|token|key|policy|ossaccesskeyid/i.test(url.search);
  } catch {
    return false;
  }
};

const sanitizeProviderValue = (value: unknown, key: string = ''): unknown => {
  if (isSecretKey(key)) return undefined;

  if (typeof value === 'string') {
    if (isDataUrl(value) || isSignedOrSensitiveUrl(value)) {
      return simpleDigest(value);
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeProviderValue(item))
      .filter((item) => item !== undefined);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .map(([entryKey, entryValue]) => [entryKey, sanitizeProviderValue(entryValue, entryKey)])
        .filter(([, entryValue]) => entryValue !== undefined)
    );
  }

  return value;
};

const sanitizeProviderRequest = (
  providerRequest?: StageContractProviderRequestManifest
): StageContractProviderRequestManifest | undefined => {
  if (!providerRequest) return undefined;
  return sanitizeProviderValue(providerRequest) as StageContractProviderRequestManifest;
};

const pushSummary = (
  summaries: GenerationAuditSummaryMetadata[],
  missing: string[],
  scope: string,
  summary?: GenerationAuditSummaryMetadata
): void => {
  if (summary) {
    summaries.push(summary);
  } else {
    missing.push(scope);
  }
};

export const collectProjectGenerationAuditSummaries = (
  project: Pick<ProjectState, 'scriptData' | 'shots' | 'scriptAuditMeta'>
): {
  generationAuditSummaries: GenerationAuditSummaryMetadata[];
  pipelineAuditSummaries: StageContractPipelineAuditReportItem[];
  lightweightPromptRecords: StageContractLightweightPromptRecordReportItem[];
  audioAuditSummaries: StageContractAudioAuditReportItem[];
  missingGenerationAuditCoverage: string[];
} => {
  const summaries: GenerationAuditSummaryMetadata[] = [];
  const missing: string[] = [];
  const scriptData = project.scriptData;

  if (scriptData) {
    if (scriptData.generationMeta?.pipelineAuditSummaries?.length) {
      // recorded below
    } else {
      missing.push('script-pipeline');
    }
    (scriptData.characters || []).forEach((character) => {
      pushSummary(summaries, missing, `character:${character.id}`, character.generationAudit);
      if (character.turnaround?.status === 'completed') {
        pushSummary(summaries, missing, `character-turnaround:${character.id}`, character.turnaround.generationAudit);
      }
      if (character.casting?.officialPack?.status === 'approved' && !character.generationAudit && !character.turnaround?.generationAudit) {
        missing.push(`official-pack:${character.id}`);
      }
    });
    (scriptData.scenes || []).forEach((scene) => {
      pushSummary(summaries, missing, `scene:${scene.id}`, scene.generationAudit);
    });
    (scriptData.props || []).forEach((prop) => {
      pushSummary(summaries, missing, `prop:${prop.id}`, prop.generationAudit);
    });
  } else {
    missing.push('script-data');
  }

  (project.shots || []).forEach((shot) => {
    (shot.keyframes || []).forEach((keyframe) => {
      pushSummary(
        summaries,
        missing,
        `shot:${shot.id}:keyframe:${keyframe.type}`,
        keyframe.contractPolicy?.generationAudit
      );
    });
    if (shot.nineGrid?.contractPolicy?.generationAudit || shot.nineGrid?.imageUrl || shot.nineGrid?.status === 'completed') {
      pushSummary(
        summaries,
        missing,
        `shot:${shot.id}:storyboard-image`,
        shot.nineGrid?.contractPolicy?.generationAudit
      );
    }
    if (
      shot.interval?.contractPolicy?.generationAudit ||
      shot.interval?.videoUrl ||
      shot.interval?.status === 'completed' ||
      shot.interval?.status === 'failed'
    ) {
      pushSummary(
        summaries,
        missing,
        `shot:${shot.id}:video`,
        shot.interval?.contractPolicy?.generationAudit
      );
    }
    if (shot.dubbing?.status === 'completed' || shot.dubbing?.audioUrl) {
      if (!shot.dubbing?.auditSummary) {
        missing.push(`shot:${shot.id}:audio`);
      }
    }
  });

  return {
    generationAuditSummaries: summaries,
    pipelineAuditSummaries: scriptData?.generationMeta?.pipelineAuditSummaries || [],
    lightweightPromptRecords: [
      ...(project.scriptAuditMeta?.lightweightPromptRecords || []),
      ...(scriptData?.generationMeta?.lightweightPromptRecords || []),
      ...(project.shots || []).flatMap((shot) => shot.generationMeta?.lightweightPromptRecords || []),
    ],
    audioAuditSummaries: (project.shots || [])
      .map((shot) => shot.dubbing?.auditSummary
        ? { ...shot.dubbing.auditSummary, shotId: shot.id }
        : undefined
      )
      .filter((item): item is StageContractAudioAuditReportItem => !!item),
    missingGenerationAuditCoverage: missing,
  };
};

export const assertStageContractAcceptanceManifest = (
  manifest: StageContractAcceptanceManifest
): void => {
  if (!manifest.runId) throw new Error('Acceptance manifest requires runId.');
  if (!manifest.phase) throw new Error('Acceptance manifest requires phase.');
  if (!manifest.fixtureId) throw new Error('Acceptance manifest requires fixtureId.');
  if (!manifest.provider) throw new Error('Acceptance manifest requires provider.');
  if (!manifest.model) throw new Error('Acceptance manifest requires model.');
  if (!manifest.inputProjectHash) throw new Error('Acceptance manifest requires inputProjectHash.');
  if (!manifest.productPathEvidence.length) {
    throw new Error('Acceptance manifest requires productPathEvidence.');
  }
  manifest.artifacts.forEach(assertNoEmbeddedArtifact);

  if (manifest.provider.toLowerCase().includes('mock') && manifest.manualVerdict === 'pass') {
    throw new Error('mock provider runs must be test-only and cannot produce acceptance pass.');
  }

  if (['pass', 'pending-review'].includes(manifest.manualVerdict) && manifest.sourceAssetIds.length === 0) {
    throw new Error('generated acceptance manifest requires sourceAssetIds.');
  }

  if (manifest.manualVerdict === 'blocked' && !manifest.blockedReason) {
    throw new Error('blocked acceptance manifest requires blockedReason.');
  }

  if (manifest.manualVerdict === 'pass' && manifest.artifacts.length === 0) {
    throw new Error('pass acceptance manifest requires at least one real artifact.');
  }
};

export const buildStageContractAcceptanceManifest = (
  input: ManifestInput
): StageContractAcceptanceManifest => {
  const manualVerdict = input.manualVerdict;
  const manifest: StageContractAcceptanceManifest = {
    runId: input.runId,
    phase: input.phase,
    fixtureId: input.fixtureId,
    provider: input.provider,
    model: input.model,
    inputProjectHash: input.inputProjectHash,
    fixtureRequiredAssets: input.fixtureRequiredAssets?.filter(Boolean),
    fixtureExpectedOutcomes: input.fixtureExpectedOutcomes?.filter(Boolean),
    manualReviewChecklist: input.manualReviewChecklist?.filter(Boolean),
    productPathEvidence: normalizeEvidence(input.productPathEvidence),
    sourceAssetIds: input.sourceAssetIds || [],
    shotAssetBundleSummary: input.shotAssetBundleSummary,
    assetPolicy: input.assetPolicy,
    generationAuditSummaries: input.generationAuditSummaries,
    pipelineAuditSummaries: input.pipelineAuditSummaries,
    lightweightPromptRecords: input.lightweightPromptRecords,
    audioAuditSummaries: input.audioAuditSummaries,
    missingGenerationAuditCoverage: input.missingGenerationAuditCoverage?.filter(Boolean),
    providerRequest: sanitizeProviderRequest(input.providerRequest),
    fallbackPolicy: input.fallbackPolicy,
    artifacts: input.artifacts || [],
    manualVerdict,
    blockedReason: String(input.blockedReason || '').trim() || undefined,
    nextAction: String(input.nextAction || '').trim() || undefined,
    createdAt: input.createdAt || new Date().toISOString(),
  };

  assertStageContractAcceptanceManifest(manifest);
  return manifest;
};

export const summarizeStageContractAcceptanceManifest = (
  manifest: StageContractAcceptanceManifest
): string => {
  const status: StageContractReviewStatus | StageContractAcceptanceVerdict = manifest.manualVerdict;
  return [
    `runId: ${manifest.runId}`,
    `phase: ${manifest.phase}`,
    `fixtureId: ${manifest.fixtureId}`,
    `manualVerdict: ${status}`,
    `provider/model: ${manifest.provider}/${manifest.model}`,
    `inputProjectHash: ${manifest.inputProjectHash}`,
    `sourceAssetIds: ${manifest.sourceAssetIds.length}`,
    manifest.shotAssetBundleSummary ? `shotAssetBundleSummary: ${manifest.shotAssetBundleSummary.length}` : '',
    manifest.generationAuditSummaries ? `generationAuditSummaries: ${manifest.generationAuditSummaries.length}` : '',
    manifest.pipelineAuditSummaries ? `pipelineAuditSummaries: ${manifest.pipelineAuditSummaries.length}` : '',
    manifest.lightweightPromptRecords ? `lightweightPromptRecords: ${manifest.lightweightPromptRecords.length}` : '',
    manifest.audioAuditSummaries ? `audioAuditSummaries: ${manifest.audioAuditSummaries.length}` : '',
    manifest.missingGenerationAuditCoverage ? `missingGenerationAuditCoverage: ${manifest.missingGenerationAuditCoverage.length}` : '',
    manifest.providerRequest ? 'providerRequest: recorded' : '',
    `productPathEvidence: ${manifest.productPathEvidence.length}`,
    `artifacts: ${manifest.artifacts.length}`,
    manifest.blockedReason ? `blockedReason: ${manifest.blockedReason}` : '',
    manifest.nextAction ? `nextAction: ${manifest.nextAction}` : '',
  ].filter(Boolean).join('\n');
};

export const renderStageContractAcceptanceReport = (
  manifest: StageContractAcceptanceManifest
): string => {
  const lines = [
    '# Stage Contract Acceptance Report',
    '',
    '## Verdict',
    '',
    `manualVerdict: ${manifest.manualVerdict}`,
    `phase: ${manifest.phase}`,
    `fixtureId: ${manifest.fixtureId}`,
    `runId: ${manifest.runId}`,
    `provider/model: ${manifest.provider}/${manifest.model}`,
    `inputProjectHash: ${manifest.inputProjectHash}`,
    manifest.blockedReason ? `blockedReason: ${manifest.blockedReason}` : '',
    manifest.nextAction ? `nextAction: ${manifest.nextAction}` : '',
    '',
    '## Product Path Evidence',
    '',
    ...manifest.productPathEvidence.map((item) => `- ${item.name}${item.kind ? ` (${item.kind})` : ''}`),
    '',
    '## Source Assets',
    '',
    ...(manifest.sourceAssetIds.length
      ? manifest.sourceAssetIds.map((item) =>
        `- ${item.role}: ${item.id} [${item.reviewStatus}]${item.version === undefined ? '' : ` v${item.version}`}`
      )
      : ['- none']),
    '',
    '## Fixture Criteria',
    '',
    ...(manifest.fixtureRequiredAssets?.length
      ? [
        'Required assets:',
        ...manifest.fixtureRequiredAssets.map((item) => `- ${item}`),
      ]
      : ['Required assets: none recorded']),
    ...(manifest.fixtureExpectedOutcomes?.length
      ? [
        '',
        'Expected outcomes:',
        ...manifest.fixtureExpectedOutcomes.map((item) => `- ${item}`),
      ]
      : []),
    '',
    '## Shot Asset Bundles',
    '',
    ...(manifest.shotAssetBundleSummary?.length
      ? manifest.shotAssetBundleSummary.flatMap((bundle) => [
        `### ${bundle.shotId}`,
        '',
        ...(bundle.selectedReferences.length
          ? bundle.selectedReferences.flatMap((item) => [
            `- selected ${item.role}: ${item.sourceAssetId} (${item.authority})`,
            ...Object.entries(item.contractAnchors || {}).map(([key, value]) => `  - ${key}: ${value}`),
          ])
          : ['- selected: none']),
        ...(bundle.droppedReferences.length
          ? bundle.droppedReferences.map((item) =>
            `- dropped ${item.role}: ${item.sourceAssetId} (${item.dropReason || 'unknown'})`
          )
          : []),
        ...(bundle.panelAssetMappings?.length
          ? bundle.panelAssetMappings.flatMap((item) => [
            `- panel ${item.panelIndex}: ${item.sourceAssetIds.length ? item.sourceAssetIds.join(', ') : 'no source assets'}`,
            ...item.fallbackReasons.map((reason) => `  - fallback: ${reason}`),
          ])
          : []),
        '',
      ])
      : ['- none', '']),
    '## Provider Request',
    '',
    ...(manifest.providerRequest
      ? [
        `endpoint: ${manifest.providerRequest.endpoint || 'unknown'}`,
        `outputHash: ${manifest.providerRequest.outputHash || 'not recorded'}`,
        ...(manifest.providerRequest.inputImageDigests?.length
          ? manifest.providerRequest.inputImageDigests.map((item) =>
            `- ${item.field}: ${item.sourceAssetId || 'unknown'} ${item.digest || 'no digest'}`
          )
          : ['- inputImageDigests: none recorded']),
      ]
      : ['- none']),
    '',
    '## Generation Audit',
    '',
    ...(manifest.generationAuditSummaries?.length
      ? manifest.generationAuditSummaries.flatMap((item) => [
        `- ${item.auditSnapshotId} (${item.target}, ${item.status})`,
        `  - requestFingerprint: ${item.requestFingerprint}`,
        `  - model: ${item.modelId || 'unknown'}`,
        `  - identityReference: ${item.identityReference}`,
        `  - frameRoute: ${item.frameRoute}`,
        `  - renderer: ${item.renderer}`,
        `  - references: ${item.referenceSourceAssetIds.length ? item.referenceSourceAssetIds.join(', ') : 'none'}`,
        ...(item.droppedReferenceSourceAssetIds.length
          ? [`  - dropped: ${item.droppedReferenceSourceAssetIds.join(', ')}`]
          : []),
        ...item.riskNotes.map((note) => `  - risk: ${note}`),
      ])
      : ['- none']),
    '',
    '## Pipeline Audit',
    '',
    ...(manifest.pipelineAuditSummaries?.length
      ? manifest.pipelineAuditSummaries.map((item) =>
        `- ${item.id} (${item.stage}) model=${item.modelId} input=${item.inputDigest}`
      )
      : ['- none']),
    '',
    '## Lightweight Prompt Records',
    '',
    ...(manifest.lightweightPromptRecords?.length
      ? manifest.lightweightPromptRecords.map((item) =>
        `- ${item.id} (${item.operation}) model=${item.modelId} resultLength=${item.resultLength}`
      )
      : ['- none']),
    '',
    '## Audio Audit',
    '',
    ...(manifest.audioAuditSummaries?.length
      ? manifest.audioAuditSummaries.map((item) =>
        `- ${item.id} shot=${item.shotId || 'unknown'} model=${item.modelId || 'unknown'} textLength=${item.textLength ?? 'unknown'}`
      )
      : ['- none']),
    '',
    '## Missing Audit Coverage',
    '',
    ...(manifest.missingGenerationAuditCoverage?.length
      ? manifest.missingGenerationAuditCoverage.map((item) => `- ${item}`)
      : ['- none']),
    '',
    '## Artifacts',
    '',
    ...(manifest.artifacts.length
      ? manifest.artifacts.map((item) =>
        `- ${item.path || 'unknown'}${item.mediaType ? ` (${item.mediaType})` : ''}${item.sha256 ? ` sha256=${item.sha256}` : ''}${item.bytes === undefined ? '' : ` bytes=${item.bytes}`}`
      )
      : ['- none']),
    '',
    '## Manual Review',
    '',
    ...(manifest.manualReviewChecklist?.length
      ? manifest.manualReviewChecklist.map((item) => `- ${item}`)
      : []),
    '- Record pass/fail/blocked only after inspecting the real artifacts above.',
    '- Do not treat build output, source scan, or mock/test-only runs as product acceptance pass.',
    '',
  ].filter((line) => line !== undefined);

  return `${lines.join('\n')}`;
};
