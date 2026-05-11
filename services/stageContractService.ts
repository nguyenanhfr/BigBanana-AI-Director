import type {
  StageContractArtifactRef,
  GenerationAuditSummaryMetadata,
  StageContractPolicyMetadata,
  StageContractReviewStatus,
  StageContractSourceAssetRef,
  StageContractSourceAssetRole,
} from '../types.ts';

type StatusLike = {
  status?: string;
  reviewStatus?: string;
  identityReviewStatus?: string;
};

const REVIEW_STATUSES = new Set<StageContractReviewStatus>([
  'draft',
  'generated',
  'pending-review',
  'approved',
  'rejected',
  'needs-repair',
  'fallback',
  'experimental',
  'unknown',
]);

const normalizeStatusValue = (value?: string): StageContractReviewStatus | undefined => {
  const normalized = String(value || '').trim().toLowerCase();
  if (!normalized) return undefined;
  if (normalized === 'completed') return 'pending-review';
  if (normalized === 'failed') return 'rejected';
  if (normalized === 'review') return 'pending-review';
  if (normalized === 'repairing') return 'needs-repair';
  if (REVIEW_STATUSES.has(normalized as StageContractReviewStatus)) {
    return normalized as StageContractReviewStatus;
  }
  return undefined;
};

export const normalizeStageContractReviewStatus = (
  input?: StatusLike | string | null
): StageContractReviewStatus => {
  if (typeof input === 'string') {
    return normalizeStatusValue(input) || 'unknown';
  }

  return (
    normalizeStatusValue(input?.identityReviewStatus) ||
    normalizeStatusValue(input?.reviewStatus) ||
    normalizeStatusValue(input?.status) ||
    'unknown'
  );
};

export const isStageContractOfficialPass = (input?: StatusLike | string | null): boolean =>
  normalizeStageContractReviewStatus(input) === 'approved';

const normalizeSourceAsset = (
  asset: Partial<StageContractSourceAssetRef> & { id: string; role: StageContractSourceAssetRole }
): StageContractSourceAssetRef => ({
  id: String(asset.id),
  role: asset.role,
  version: asset.version,
  reviewStatus: normalizeStageContractReviewStatus(asset.reviewStatus),
});

export const toStageContractArtifactRef = (
  pathOrUrl?: string,
  metadata: Omit<StageContractArtifactRef, 'path'> = {}
): StageContractArtifactRef | undefined => {
  const path = String(pathOrUrl || '').trim();
  if (!path || path.startsWith('data:')) return undefined;

  return {
    path,
    ...metadata,
  };
};

export const buildStageContractPolicy = ({
  reviewStatus,
  sourceAssets = [],
  artifact,
  fallbackPolicy = 'none',
  blockedReason,
  riskNotes = [],
  generationAudit,
}: {
  reviewStatus?: StageContractReviewStatus | StatusLike | string;
  sourceAssets?: Array<
    Partial<StageContractSourceAssetRef> & { id: string; role: StageContractSourceAssetRole }
  >;
  artifact?: StageContractArtifactRef;
  fallbackPolicy?: StageContractPolicyMetadata['fallbackPolicy'];
  blockedReason?: string;
  riskNotes?: string[];
  generationAudit?: GenerationAuditSummaryMetadata;
}): StageContractPolicyMetadata => ({
  reviewStatus: normalizeStageContractReviewStatus(reviewStatus || 'unknown'),
  sourceAssetIds: sourceAssets.map(normalizeSourceAsset),
  artifact,
  fallbackPolicy,
  blockedReason: String(blockedReason || '').trim() || undefined,
  riskNotes: riskNotes.map((note) => String(note || '').trim()).filter(Boolean),
  generationAudit,
});

export const approveStageContractPolicy = (
  policy: StageContractPolicyMetadata | undefined,
  approvedAnchor?: { id: string; role: StageContractSourceAssetRole; version?: number }
): StageContractPolicyMetadata => {
  const existingSourceAssets = policy?.sourceAssetIds || [];
  const approvedAnchorRef = approvedAnchor
    ? normalizeSourceAsset({
        id: approvedAnchor.id,
        role: approvedAnchor.role,
        version: approvedAnchor.version,
        reviewStatus: 'approved',
      })
    : undefined;
  const sourceAssetIds = approvedAnchorRef
    ? [
        ...existingSourceAssets.filter(
          (asset) => asset.id !== approvedAnchorRef.id || asset.role !== approvedAnchorRef.role
        ),
        approvedAnchorRef,
      ]
    : existingSourceAssets;

  return {
    reviewStatus: 'approved',
    sourceAssetIds,
    artifact: policy?.artifact,
    fallbackPolicy: policy?.fallbackPolicy || 'none',
    blockedReason: undefined,
    riskNotes: policy?.riskNotes || [],
    generationAudit: policy?.generationAudit,
  };
};
