import type {
  Character,
  CharacterOfficialPack,
  CharacterOfficialPackChecklistItem,
} from '../types.ts';
import { isStageContractOfficialPass } from './stageContractService.ts';

const normalizeImageRef = (input?: string): string => String(input || '').trim();

const getGeneratedOfficialPackRefs = (pack?: CharacterOfficialPack): string[] => {
  if (!pack) return [];

  const source = normalizeImageRef(pack.sourceImage);
  const seen = new Set<string>();
  const refs: string[] = [];

  [
    pack.turnaroundSheetImage,
    pack.turnaroundImage,
    pack.heroImage,
    pack.faceCloseupImage,
    pack.silhouetteImage,
    pack.materialSwatchImage,
  ].forEach((item) => {
    const normalized = normalizeImageRef(item);
    if (!normalized || normalized === source || seen.has(normalized)) return;
    seen.add(normalized);
    refs.push(normalized);
  });

  return refs;
};

const hasGeneratedTurnaroundSheet = (pack?: CharacterOfficialPack): boolean => {
  const source = normalizeImageRef(pack?.sourceImage);
  const sheet = normalizeImageRef(pack?.turnaroundSheetImage);
  return Boolean(sheet && sheet !== source);
};

export const hasCharacterOfficialPackGeneratedEvidence = (character?: Character | null): boolean =>
  hasGeneratedTurnaroundSheet(character?.casting?.officialPack);

export const getCharacterCompletedTurnaroundImage = (
  character?: Character | null
): string | undefined => {
  if (character?.turnaround?.status !== 'completed') return undefined;
  const image = normalizeImageRef(character.turnaround.imageUrl);
  return image || undefined;
};

export const isCharacterTurnaroundApproved = (character?: Character | null): boolean =>
  character?.turnaround?.status === 'completed' &&
  isStageContractOfficialPass(character.turnaround.reviewStatus) &&
  !!normalizeImageRef(character.turnaround.imageUrl);

export const getCharacterApprovedTurnaroundImage = (
  character?: Character | null
): string | undefined => {
  if (!isCharacterTurnaroundApproved(character)) return undefined;
  return normalizeImageRef(character?.turnaround?.imageUrl);
};

export const buildOfficialPackFromCharacterTurnaround = ({
  character,
  sourceImage,
  idFactory,
  now = () => Date.now(),
}: {
  character: Character;
  sourceImage?: string;
  idFactory?: () => string;
  now?: () => number;
}): CharacterOfficialPack | undefined => {
  const turnaroundImage = getCharacterApprovedTurnaroundImage(character);
  const normalizedSource = normalizeImageRef(
    sourceImage || character.casting?.sourceImage || character.referenceImage
  );

  if (!turnaroundImage || !normalizedSource || turnaroundImage === normalizedSource) {
    return undefined;
  }

  return {
    ...(character.casting?.officialPack || {}),
    id:
      character.casting?.officialPack?.id ||
      idFactory?.() ||
      `pack-${character.id || 'character'}-${now()}`,
    status: 'review',
    sourceImage: normalizedSource,
    turnaroundSheetImage: turnaroundImage,
    generationMode: 'turnaround-derived',
    turnaroundImage,
    identityPrompt: character.casting?.canonicalPrompt || character.visualPrompt,
    negativePrompt: character.negativePrompt,
    fidelityChecklist: character.casting?.officialPack?.fidelityChecklist?.length
      ? character.casting.officialPack.fidelityChecklist
      : buildDefaultOfficialPackChecklist(character.name),
    version: (character.casting?.officialPack?.version || 0) + 1,
  };
};

export const isCharacterOfficialPackApproved = (character?: Character | null): boolean =>
  isStageContractOfficialPass(character?.casting?.officialPack?.status) &&
  !!normalizeImageRef(character.casting.officialPack.sourceImage) &&
  hasCharacterOfficialPackGeneratedEvidence(character);

export const getCharacterOfficialPackImages = (character?: Character | null): string[] => {
  const pack = character?.casting?.officialPack;
  if (!pack || !isCharacterOfficialPackApproved(character)) return [];

  const orderedRefs = [
    pack.turnaroundSheetImage,
    pack.turnaroundImage,
    pack.heroImage,
    pack.faceCloseupImage,
    pack.silhouetteImage,
    pack.materialSwatchImage,
    pack.sourceImage,
  ];
  const seen = new Set<string>();
  const images: string[] = [];

  orderedRefs.forEach((item) => {
    const normalized = normalizeImageRef(item);
    if (!normalized || seen.has(normalized)) return;
    seen.add(normalized);
    images.push(normalized);
  });

  return images;
};

export const buildDefaultOfficialPackChecklist = (
  characterName: string = '角色'
): CharacterOfficialPackChecklistItem[] => [
  {
    key: 'body-shape',
    label: '体型',
    expected: `${characterName} 保持上传图里的整体体型、比例、轮廓和低重心结构。`,
    status: 'pending',
  },
  {
    key: 'color',
    label: '颜色',
    expected: `${characterName} 保持上传图里的主体颜色、局部颜色和色彩层次。`,
    status: 'pending',
  },
  {
    key: 'material',
    label: '材质',
    expected: `${characterName} 保持上传图里的材质质感、毛发/布料/表面细节和渲染质量。`,
    status: 'pending',
  },
  {
    key: 'face',
    label: '脸部',
    expected: `${characterName} 保持眼睛、脸型、鼻口、腮红和表情身份。`,
    status: 'pending',
  },
  {
    key: 'markings',
    label: '标记',
    expected: `${characterName} 保持上传图里的脸部、身体和局部身份标记。`,
    status: 'pending',
  },
  {
    key: 'accessories',
    label: '配件',
    expected: `${characterName} 保持上传图里的配件类型、位置、数量和材质。`,
    status: 'pending',
  },
  {
    key: 'limbs',
    label: '肢体',
    expected: `${characterName} 不新增尾巴、翅膀、角、长四肢或上传图中不存在的身体部位。`,
    status: 'pending',
  },
  {
    key: 'style',
    label: '风格',
    expected: `${characterName} 保持上传图里的整体美术风格、渲染方式和质量等级。`,
    status: 'pending',
  },
];

export const getCharacterOfficialPackStatusLabel = (character?: Character | null): string | null => {
  const status = character?.casting?.officialPack?.status;
  if (!status) {
    if (character?.casting?.sourceImage || character?.casting?.canonicalImage) return '角色定妆待验收';
    return null;
  }

  switch (status) {
    case 'generating':
      return '角色定妆生成中';
    case 'review':
      return '角色定妆待验收';
    case 'approved':
      return isCharacterOfficialPackApproved(character) ? '角色定妆已锁定' : '角色定妆待验收';
    case 'repairing':
      return '角色定妆修正中';
    case 'rejected':
    case 'failed':
      return '角色定妆需修正';
    default:
      return null;
  }
};
