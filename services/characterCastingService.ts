import type {
  Character,
  CharacterCastingAssessment,
  CharacterCastingRepairCandidate,
  CharacterCastingRepairCandidateLabel,
} from '../types.ts';
import {
  getCharacterOfficialPackStatusLabel,
  isCharacterOfficialPackApproved,
} from './characterCastingPackService.ts';

export interface CharacterCastingUploadMetadata {
  name?: string;
  size: number;
  width?: number;
  height?: number;
}

export interface CharacterCastingAssessmentResult {
  assessment: Exclude<CharacterCastingAssessment, 'pending'>;
  reason: string;
}

const normalizeText = (input?: string): string => String(input || '').trim().toLowerCase();

export const CHARACTER_CASTING_REPAIR_LABEL_ORDER: CharacterCastingRepairCandidateLabel[] = [
  '最大保真',
  '项目融合',
  '清洁标准图',
];

export const sortCharacterCastingRepairCandidates = (
  candidates: CharacterCastingRepairCandidate[] = []
): CharacterCastingRepairCandidate[] => {
  const order = new Map(
    CHARACTER_CASTING_REPAIR_LABEL_ORDER.map((label, index) => [label, index])
  );

  return [...candidates].sort((a, b) => {
    const aOrder = order.get(a.label) ?? Number.MAX_SAFE_INTEGER;
    const bOrder = order.get(b.label) ?? Number.MAX_SAFE_INTEGER;
    return aOrder - bOrder;
  });
};

export const isCharacterCastingLocked = (character?: Character | null): boolean =>
  isCharacterOfficialPackApproved(character);

export const getCharacterCanonicalImage = (character?: Character | null): string | undefined => {
  const canonical = String(character?.casting?.canonicalImage || '').trim();
  if (canonical) return canonical;

  const reference = String(character?.referenceImage || '').trim();
  return reference || undefined;
};

export const getCharacterCastingStatusLabel = (character?: Character | null): string | null => {
  if (!character?.casting) return null;

  const packLabel = getCharacterOfficialPackStatusLabel(character);
  if (packLabel) return packLabel;

  const status = character.casting.status;
  const assessment = character.casting.assessment;

  if (status === 'assessing' || assessment === 'pending') return '图片评估中';
  if (assessment === 'direct-lock') return '定妆包待验收';
  if (status === 'repairing' || assessment === 'needs-repair') return '建议修正后定妆';
  if (assessment === 'rejected') return '不建议直接定妆';

  return null;
};

export const assessCharacterCastingUploadMetadata = (
  metadata: CharacterCastingUploadMetadata
): CharacterCastingAssessmentResult => {
  const normalizedName = normalizeText(metadata.name);
  const width = Number(metadata.width || 0);
  const height = Number(metadata.height || 0);
  const shorterSide = Math.min(width || Number.MAX_SAFE_INTEGER, height || Number.MAX_SAFE_INTEGER);
  const longerSide = Math.max(width || 0, height || 0);
  const aspectRatio = width > 0 && height > 0 ? longerSide / Math.max(1, shorterSide) : 1;
  const isScreenshotLike =
    normalizedName.includes('screenshot') ||
    normalizedName.includes('截屏') ||
    normalizedName.includes('截图');
  const isHighFidelityCharacterSheet =
    !isScreenshotLike &&
    metadata.size >= 1024 * 1024 &&
    shorterSide >= 900 &&
    aspectRatio <= 6.5;

  if (metadata.size < 80 * 1024 || (shorterSide !== Number.MAX_SAFE_INTEGER && shorterSide < 512)) {
    return {
      assessment: 'rejected',
      reason: '图片清晰度或尺寸不足，无法稳定提取角色身份与材质信息。',
    };
  }

  if (isHighFidelityCharacterSheet) {
    return {
      assessment: 'direct-lock',
      reason: '图片质量较高，可直接作为官方定妆标准。',
    };
  }

  if (
    isScreenshotLike ||
    aspectRatio > 2.2 ||
    metadata.size < 220 * 1024 ||
    shorterSide < 900
  ) {
    return {
      assessment: 'needs-repair',
      reason: '图片主体可用，但更适合先修正为标准图再锁定。',
    };
  }

  return {
    assessment: 'direct-lock',
    reason: '图片质量较高，可直接作为官方定妆标准。',
  };
};

export const buildInitialCharacterCastingData = (
  sourceImage: string,
  assessment: CharacterCastingAssessment = 'pending'
): Character['casting'] => ({
  sourceImage,
  assessment,
  status:
    assessment === 'needs-repair'
      ? 'pack-generating'
      : assessment === 'rejected'
        ? 'empty'
        : 'pack-review',
  sourceType: assessment === 'needs-repair' ? 'repairable-upload' : 'official-upload',
  repairCandidates: [],
});
