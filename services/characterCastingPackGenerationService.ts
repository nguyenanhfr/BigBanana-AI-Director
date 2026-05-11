import type {
  AspectRatio,
  Character,
  CharacterOfficialPack,
} from '../types.ts';
import { buildDefaultOfficialPackChecklist } from './characterCastingPackService.ts';

type OfficialPackReferencePackType = 'character-pack-generation';

export type OfficialPackImageGenerator = (
  prompt: string,
  referenceImages?: string[],
  aspectRatio?: AspectRatio,
  isVariation?: boolean,
  hasTurnaround?: boolean,
  negativePrompt?: string,
  options?: { referencePackType?: OfficialPackReferencePackType }
) => Promise<string>;

export interface GenerateCharacterOfficialPackOptions {
  character: Character;
  sourceImage: string;
  sourceImageDimensions?: { width?: number; height?: number };
  visualStyle?: string;
  templateImage?: string;
  identityAnchor?: string;
  deriveSourcePackImage?: (sourceImage: string) => Promise<string | undefined>;
  generateImage: OfficialPackImageGenerator;
  idFactory?: () => string;
  now?: () => number;
}

export const CHARACTER_OFFICIAL_PACK_NEGATIVE_PROMPT = [
  'watermark',
  'faint watermark',
  'corner watermark',
  'text overlay',
  'corner text',
  'logo',
  'signature',
  'model signature',
  'AI generated label',
  'beige bear',
  'panda',
  'dog',
  'brown eye patches',
  'long arms',
  'long legs',
  'tail',
  'wings',
  'horns',
  'extra limbs',
  'clothing',
  'props',
  'redesign',
  'different character',
].join(', ');

const getCharacterBasePrompt = (character: Character): string =>
  [
    character.visualPrompt,
    character.coreFeatures,
    character.gender ? `gender: ${character.gender}` : '',
    character.age ? `age: ${character.age}` : '',
    character.personality ? `personality: ${character.personality}` : '',
  ]
    .map((item) => String(item || '').trim())
    .filter(Boolean)
    .join('\n');

export const shouldUseSourceDerivedOfficialPack = (
  dimensions?: { width?: number; height?: number } | null
): boolean => {
  const width = Number(dimensions?.width || 0);
  const height = Number(dimensions?.height || 0);
  if (!width || !height) return false;

  const longer = Math.max(width, height);
  const shorter = Math.max(1, Math.min(width, height));
  const aspectRatio = longer / shorter;

  return width > height && shorter >= 512 && aspectRatio >= 2.8;
};

export const buildCharacterOfficialPackPrompt = ({
  character,
  visualStyle,
  identityAnchor,
}: {
  character: Character;
  visualStyle?: string;
  identityAnchor?: string;
}): string => {
  const basePrompt = getCharacterBasePrompt(character);
  const anchor = String(identityAnchor || '').trim();

  return `Official BigBanana character casting pack generation for "${character.name || 'character'}".
Use the uploaded source image as the only character identity source. Generate ONE clean 3x3 turnaround sheet image for product review before storyboard generation.

Hard fidelity requirements:
- Do not redesign, beautify, anthropomorphize, normalize, restyle, or reinterpret the character.
- Preserve the nonstandard squat plush blob body exactly.
- Do not convert it into an upright cat mascot, bipedal toy, or generic cat.
- Do not lengthen limbs. Do not add a torso. Do not add a tail.
- Preserve exact body shape, silhouette, limb count, face structure, facial markings, accessories, material response, color palette, and render quality from the source image.
- Do not invent tails, long limbs, wings, horns, clothing, props, new markings, logos, signatures, watermarks, faint corner marks, UI labels, or any text overlay.
- The output must be a single square 3x3 grid, not four separate images and not a cinematic storyboard.
- Keep the character isolated on a simple clean background in every panel.
- If a second reference/template image is provided, use it only as the 3x3 panel layout guide. The first uploaded source image remains the identity source of truth.
- If the source image already contains multiple views, reuse those views as visual truth. Only infer missing angles when necessary, and infer only camera angle, not anatomy or proportions.

Required 3x3 panels:
1. Front full body.
2. Front half body.
3. Face close-up identity anchor.
4. Left side full body.
5. Right side full body.
6. Three-quarter side half body.
7. Back full body.
8. Low-angle half body.
9. Top-angle half body.

Project visual style: ${visualStyle || '3d-animation'}.
${anchor ? `Acceptance identity anchor: ${anchor}\n` : ''}Character brief:
${basePrompt || character.name || 'character'}`;
};

export const generateCharacterOfficialPack = async ({
  character,
  sourceImage,
  sourceImageDimensions,
  visualStyle,
  templateImage,
  identityAnchor,
  deriveSourcePackImage,
  generateImage,
  idFactory,
  now = () => Date.now(),
}: GenerateCharacterOfficialPackOptions): Promise<CharacterOfficialPack> => {
  const prompt = buildCharacterOfficialPackPrompt({
    character,
    visualStyle,
    identityAnchor,
  });

  if (deriveSourcePackImage && shouldUseSourceDerivedOfficialPack(sourceImageDimensions)) {
    const sourceDerivedSheet = await deriveSourcePackImage(sourceImage);
    if (sourceDerivedSheet && sourceDerivedSheet !== sourceImage) {
      return {
        id: idFactory?.() || `pack-${character.id || 'character'}-${now()}`,
        status: 'review',
        sourceImage,
        turnaroundSheetImage: sourceDerivedSheet,
        generationMode: 'source-derived',
        turnaroundImage: sourceDerivedSheet,
        identityPrompt: prompt,
        negativePrompt: CHARACTER_OFFICIAL_PACK_NEGATIVE_PROMPT,
        fidelityChecklist: buildDefaultOfficialPackChecklist(character.name),
        version: (character.casting?.officialPack?.version || 0) + 1,
      };
    }
  }

  const referenceImages = [sourceImage, templateImage].filter((image): image is string =>
    Boolean(String(image || '').trim())
  );
  const turnaroundSheetImage = await generateImage(
    prompt,
    referenceImages,
    '1:1',
    false,
    false,
    CHARACTER_OFFICIAL_PACK_NEGATIVE_PROMPT,
    { referencePackType: 'character-pack-generation' }
  );

  return {
    id: idFactory?.() || `pack-${character.id || 'character'}-${now()}`,
    status: 'review',
    sourceImage,
    turnaroundSheetImage,
    generationMode: 'ai-generated',
    turnaroundImage: turnaroundSheetImage,
    identityPrompt: prompt,
    negativePrompt: CHARACTER_OFFICIAL_PACK_NEGATIVE_PROMPT,
    fidelityChecklist: buildDefaultOfficialPackChecklist(character.name),
    version: (character.casting?.officialPack?.version || 0) + 1,
  };
};
