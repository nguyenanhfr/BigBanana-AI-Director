import type {
  Character,
  ProjectState,
  Prop,
  Scene,
  Shot,
  StageContractReviewStatus,
} from '../types.ts';
import {
  getCharacterCanonicalImage,
  isCharacterCastingLocked,
} from './characterCastingService.ts';
import { isCharacterOfficialPackApproved } from './characterCastingPackService.ts';
import {
  getApprovedCharacterActionAssets,
  getMissingActionAssetKeysForCharacter,
  inferShotActionAssetKeys,
  type MissingCharacterActionAssets,
} from './characterActionAssetService.ts';
import { findSceneByIdCompat } from './storyboardIdUtils.ts';
import { normalizeStageContractReviewStatus } from './stageContractService.ts';

export type ShotAssetReferenceRole =
  | 'character'
  | 'action'
  | 'turnaround'
  | 'scene'
  | 'prop';

export type ShotAssetReferenceAuthority =
  | 'approved-action-asset'
  | 'approved-official-pack'
  | 'character-reference'
  | 'character-variation'
  | 'character-canonical'
  | 'completed-turnaround'
  | 'scene-reference'
  | 'prop-reference';

export type ShotAssetDropReason =
  | 'duplicate'
  | 'reference-budget-exceeded';

export interface ShotAssetReference {
  id: string;
  role: ShotAssetReferenceRole;
  image: string;
  sourceAssetId: string;
  sourceAssetVersion?: number;
  authority: ShotAssetReferenceAuthority;
  reviewStatus: StageContractReviewStatus;
  contractAnchors?: Record<string, string>;
  selected: boolean;
  dropReason?: ShotAssetDropReason;
}

export interface ShotAssetBundle {
  shotId: string;
  references: ShotAssetReference[];
  selectedImages: string[];
  selectedReferences: ShotAssetReference[];
  droppedReferences: ShotAssetReference[];
  missingActionAssets: MissingCharacterActionAssets[];
  hasOfficialCharacterLock: boolean;
}

const normalizeImageRef = (input?: string): string => String(input || '').trim();

const makeReferenceId = (
  role: ShotAssetReferenceRole,
  sourceAssetId: string,
  authority: ShotAssetReferenceAuthority
): string =>
  `${role}:${sourceAssetId}:${authority}`;

const createReference = (input: {
  role: ShotAssetReferenceRole;
  image?: string;
  sourceAssetId: string;
  sourceAssetVersion?: number;
  authority: ShotAssetReferenceAuthority;
  reviewStatus?: StageContractReviewStatus | string | { status?: string; reviewStatus?: string };
  contractAnchors?: Record<string, string | undefined>;
}): ShotAssetReference | null => {
  const image = normalizeImageRef(input.image);
  if (!image) return null;
  return {
    id: makeReferenceId(input.role, input.sourceAssetId, input.authority),
    role: input.role,
    image,
    sourceAssetId: input.sourceAssetId,
    sourceAssetVersion: input.sourceAssetVersion,
    authority: input.authority,
    reviewStatus: normalizeStageContractReviewStatus(input.reviewStatus),
    contractAnchors: Object.fromEntries(
      Object.entries(input.contractAnchors || {})
        .map(([key, value]) => [key, String(value || '').trim()])
        .filter(([, value]) => value)
    ),
    selected: false,
  };
};

const buildSceneContractAnchors = (scene?: Scene) => ({
  spatialLayout: scene?.contractAnchors?.spatialLayout || scene?.location,
  lighting: scene?.contractAnchors?.lighting || scene?.time,
  colorTone: scene?.contractAnchors?.colorTone || scene?.visualPrompt,
  atmosphere: scene?.contractAnchors?.atmosphere || scene?.atmosphere,
});

const buildPropContractAnchors = (prop?: Prop) => ({
  shape: prop?.contractAnchors?.shape || prop?.description,
  material: prop?.contractAnchors?.material || prop?.visualPrompt,
  markerDetails: prop?.contractAnchors?.markerDetails || [prop?.name, prop?.category].filter(Boolean).join(' / '),
  colorTone: prop?.contractAnchors?.colorTone,
});

const getCharacterReferences = (
  character: Character,
  selectedVariationId?: string
): ShotAssetReference[] => {
  const references: ShotAssetReference[] = [];
  const variation = selectedVariationId
    ? character.variations?.find((item) => String(item.id) === String(selectedVariationId))
    : undefined;
  const officialPack = character.casting?.officialPack;
  const officialPackEntries = isCharacterOfficialPackApproved(character)
    ? [
        { role: 'turnaroundSheet', image: officialPack?.turnaroundSheetImage },
        { role: 'turnaround', image: officialPack?.turnaroundImage },
        { role: 'hero', image: officialPack?.heroImage },
        { role: 'faceCloseup', image: officialPack?.faceCloseupImage },
        { role: 'silhouette', image: officialPack?.silhouetteImage },
        { role: 'materialSwatch', image: officialPack?.materialSwatchImage },
        { role: 'source', image: officialPack?.sourceImage },
      ]
    : [];
  const hasGeneratedOfficialPackReference = officialPackEntries.some(
    (entry) => entry.role !== 'source' && !!normalizeImageRef(entry.image)
  );
  const seenOfficialPackImages = new Set<string>();
  officialPackEntries
    .filter((entry) => !hasGeneratedOfficialPackReference || entry.role !== 'source')
    .forEach((entry, index) => {
    const image = normalizeImageRef(entry.image);
    if (!image || seenOfficialPackImages.has(image)) return;
    seenOfficialPackImages.add(image);
    const ref = createReference({
      role: 'character',
      image,
      sourceAssetId: `${character.id}:officialPack:${officialPack?.id || 'unknown'}:${index}`,
      sourceAssetVersion: officialPack?.version,
      authority: 'approved-official-pack',
      reviewStatus: officialPack,
      contractAnchors: {
        officialPackRole: entry.role,
      },
    });
    if (ref) references.push(ref);
  });

  const variationRef = createReference({
    role: 'character',
    image: variation?.referenceImage,
    sourceAssetId: `${character.id}:variation:${variation?.id || 'unknown'}`,
    sourceAssetVersion: character.version,
    authority: 'character-variation',
    reviewStatus: variation,
  });
  if (variationRef) references.push(variationRef);

  const baseReference = createReference({
    role: 'character',
    image: character.referenceImage,
    sourceAssetId: String(character.id),
    sourceAssetVersion: character.version,
    authority: 'character-reference',
    reviewStatus: character,
  });
  if (baseReference) references.push(baseReference);

  const canonicalReference = createReference({
    role: 'character',
    image: getCharacterCanonicalImage(character),
    sourceAssetId: `${character.id}:canonical`,
    sourceAssetVersion: character.casting?.version,
    authority: 'character-canonical',
    reviewStatus: character.casting,
  });
  if (canonicalReference) references.push(canonicalReference);

  return references;
};

const selectReferencesWithBudget = (
  orderedReferences: ShotAssetReference[],
  maxCount: number
): ShotAssetReference[] => {
  const selectedImages: string[] = [];
  const seen = new Set<string>();

  return orderedReferences.map((reference) => {
    const normalized = normalizeImageRef(reference.image);
    if (!normalized) return reference;

    if (seen.has(normalized)) {
      return {
        ...reference,
        selected: false,
        dropReason: 'duplicate',
      };
    }

    if (selectedImages.length >= maxCount) {
      return {
        ...reference,
        selected: false,
        dropReason: 'reference-budget-exceeded',
      };
    }

    seen.add(normalized);
    selectedImages.push(normalized);
    return {
      ...reference,
      selected: true,
      image: normalized,
    };
  });
};

export const buildShotAssetBundle = (
  shot: Shot,
  scriptData: ProjectState['scriptData'],
  maxCount: number = 5
): ShotAssetBundle => {
  const emptyBundle: ShotAssetBundle = {
    shotId: String(shot.id || ''),
    references: [],
    selectedImages: [],
    selectedReferences: [],
    droppedReferences: [],
    missingActionAssets: [],
    hasOfficialCharacterLock: false,
  };

  if (!scriptData) return emptyBundle;

  const sceneReferences: ShotAssetReference[] = [];
  const actionReferences: ShotAssetReference[] = [];
  const characterReferences: ShotAssetReference[] = [];
  const turnaroundReferences: ShotAssetReference[] = [];
  const propReferences: ShotAssetReference[] = [];
  const missingActionAssets: MissingCharacterActionAssets[] = [];
  const requiredActionKeys = inferShotActionAssetKeys(shot);
  let hasOfficialCharacterLock = false;

  const scene = findSceneByIdCompat(scriptData.scenes, shot.sceneId);
  const sceneRef = createReference({
    role: 'scene',
    image: scene?.referenceImage,
    sourceAssetId: String(scene?.id || shot.sceneId || 'unknown-scene'),
    sourceAssetVersion: scene?.version,
    authority: 'scene-reference',
    reviewStatus: scene,
    contractAnchors: buildSceneContractAnchors(scene),
  });
  if (sceneRef) sceneReferences.push(sceneRef);

  (shot.characters || []).forEach((charId) => {
    const character = scriptData.characters.find((item) => String(item.id) === String(charId));
    if (!character) return;

    const approvedActionAssets = getApprovedCharacterActionAssets(character, requiredActionKeys);
    approvedActionAssets.forEach((asset) => {
      const ref = createReference({
        role: 'action',
        image: asset.imageUrl,
        sourceAssetId: String(asset.id),
        sourceAssetVersion: asset.version,
        authority: 'approved-action-asset',
        reviewStatus: asset,
      });
      if (ref) actionReferences.push(ref);
    });

    const missingActionKeys = getMissingActionAssetKeysForCharacter(character, requiredActionKeys);
    if (missingActionKeys.length > 0) {
      missingActionAssets.push({
        characterId: String(character.id),
        characterName: character.name,
        missingActionKeys,
      });
    }

    const selectedVariationId = shot.characterVariations?.[charId];
    characterReferences.push(...getCharacterReferences(character, selectedVariationId));

    if (isCharacterCastingLocked(character)) {
      hasOfficialCharacterLock = true;
    }

    const turnaroundRef = createReference({
      role: 'turnaround',
      image: character.turnaround?.status === 'completed' ? character.turnaround?.imageUrl : undefined,
      sourceAssetId: `${character.id}:turnaround`,
      sourceAssetVersion: character.version,
      authority: 'completed-turnaround',
      reviewStatus: character.turnaround,
    });
    if (turnaroundRef) turnaroundReferences.push(turnaroundRef);
  });

  (shot.props || []).forEach((propId) => {
    const prop = scriptData.props?.find((item) => String(item.id) === String(propId));
    const propRef = createReference({
      role: 'prop',
      image: prop?.referenceImage,
      sourceAssetId: String(prop?.id || propId),
      sourceAssetVersion: prop?.version,
      authority: 'prop-reference',
      reviewStatus: prop,
      contractAnchors: buildPropContractAnchors(prop),
    });
    if (propRef) propReferences.push(propRef);
  });

  const identityReferences = [
    ...actionReferences,
    ...characterReferences,
  ];
  const orderedReferences = hasOfficialCharacterLock
    ? [...identityReferences, ...sceneReferences, ...turnaroundReferences, ...propReferences]
    : [...sceneReferences, ...identityReferences, ...turnaroundReferences, ...propReferences];
  const references = selectReferencesWithBudget(orderedReferences, Math.max(0, maxCount));
  const selectedReferences = references.filter((reference) => reference.selected);
  const droppedReferences = references.filter((reference) => reference.dropReason);

  return {
    shotId: String(shot.id || ''),
    references,
    selectedImages: selectedReferences.map((reference) => reference.image),
    selectedReferences,
    droppedReferences,
    missingActionAssets,
    hasOfficialCharacterLock,
  };
};
