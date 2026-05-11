import type {
  Character,
  CharacterActionAsset,
  CharacterActionAssetKey,
  ProjectState,
  Shot,
} from '../types.ts';
import { isStageContractOfficialPass } from './stageContractService.ts';

export interface MissingCharacterActionAssets {
  characterId: string;
  characterName: string;
  missingActionKeys: CharacterActionAssetKey[];
}

const ACTION_PATTERNS: Array<{ key: CharacterActionAssetKey; pattern: RegExp }> = [
  { key: 'run', pattern: /冲|奔|跑|疾行|charge|run|rush|dash/i },
  { key: 'slip', pattern: /滑|摔|跌|扑腾|失足|slip|fall|stumble/i },
  { key: 'hands-on-hips', pattern: /叉腰|逞强|hands?\s+on\s+hips|akimbo/i },
  { key: 'walk', pattern: /走|迈|抬脚|前进|walk|step/i },
  { key: 'close-up', pattern: /特写|近景|close[-\s]?up/i },
];

const unique = <T>(items: T[]): T[] => Array.from(new Set(items));

const normalizeActionAssetKey = (value?: string): CharacterActionAssetKey | undefined => {
  const key = String(value || '').trim() as CharacterActionAssetKey;
  return key ? key : undefined;
};

export const inferShotActionAssetKeys = (shot: Shot): CharacterActionAssetKey[] => {
  const text = [shot.actionSummary, shot.cameraMovement].map((item) => String(item || '')).join('\n');
  const keys = ACTION_PATTERNS
    .filter((item) => item.pattern.test(text))
    .map((item) => item.key);

  return unique(keys.length ? keys : ['neutral']);
};

export const getApprovedCharacterActionAssets = (
  character?: Character | null,
  requiredKeys: CharacterActionAssetKey[] = []
): CharacterActionAsset[] => {
  const required = new Set(requiredKeys);
  return (character?.actionAssets || [])
    .filter((asset) => {
      const actionKey = normalizeActionAssetKey(asset.actionKey);
      if (!actionKey) return false;
      if (required.size > 0 && !required.has(actionKey)) return false;
      return isStageContractOfficialPass(asset.status) && !!String(asset.imageUrl || '').trim();
    });
};

export const getApprovedCharacterActionAssetImages = (
  character?: Character | null,
  requiredKeys: CharacterActionAssetKey[] = []
): string[] =>
  getApprovedCharacterActionAssets(character, requiredKeys)
    .map((asset) => String(asset.imageUrl || '').trim())
    .filter(Boolean);

export const getMissingActionAssetKeysForCharacter = (
  character: Character,
  requiredKeys: CharacterActionAssetKey[]
): CharacterActionAssetKey[] => {
  const approvedKeys = new Set(
    getApprovedCharacterActionAssets(character, requiredKeys).map((asset) => asset.actionKey)
  );

  return requiredKeys.filter((key) => !approvedKeys.has(key));
};

export const getMissingActionAssetKeysForShot = (
  shot: Shot,
  scriptData: ProjectState['scriptData']
): MissingCharacterActionAssets[] => {
  if (!scriptData?.characters?.length || !shot.characters?.length) return [];
  const requiredKeys = inferShotActionAssetKeys(shot);

  return shot.characters
    .map((characterId): MissingCharacterActionAssets | null => {
      const character = scriptData.characters.find((item) => String(item.id) === String(characterId));
      if (!character) return null;
      const missingActionKeys = getMissingActionAssetKeysForCharacter(character, requiredKeys);
      if (!missingActionKeys.length) return null;
      return {
        characterId: String(character.id),
        characterName: character.name,
        missingActionKeys,
      };
    })
    .filter((item): item is MissingCharacterActionAssets => Boolean(item));
};
