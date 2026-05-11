import type { CharacterActionAssetKey, NineGridPanel, Shot } from '../types.ts';
import { inferShotActionAssetKeys } from './characterActionAssetService.ts';
import type { ShotAssetBundle } from './shotAssetContractService.ts';

export interface ShotPanelPlan {
  index: number;
  cameraAngle: string;
  shotSize: string;
  characterAction: string;
  screenPosition: 'left' | 'center' | 'right' | 'wide';
  sceneZone: 'foreground' | 'midground' | 'background';
  propInteraction: string;
  sourcePanelDescription: string;
}

export interface ShotPanelAssetMapping {
  panelIndex: number;
  sourceAssetIds: string[];
  fallbackReasons: string[];
}

const SCREEN_POSITION_SEQUENCE: ShotPanelPlan['screenPosition'][] = [
  'left',
  'center',
  'right',
  'wide',
];

const SCENE_ZONE_SEQUENCE: ShotPanelPlan['sceneZone'][] = [
  'foreground',
  'midground',
  'background',
];

const formatActionKeys = (keys: CharacterActionAssetKey[]): string =>
  keys.length ? keys.join(', ') : 'neutral';

export const buildShotPanelPlans = (
  shot: Shot,
  panels: NineGridPanel[]
): ShotPanelPlan[] => {
  const actionKeys = inferShotActionAssetKeys(shot);
  const characterAction = formatActionKeys(actionKeys);
  const propInteraction = shot.props?.length
    ? `use props: ${shot.props.map((item) => String(item)).join(', ')}`
    : 'none';

  return panels
    .map((panel) => ({
      index: panel.index,
      cameraAngle: String(panel.cameraAngle || '').trim(),
      shotSize: String(panel.shotSize || '').trim(),
      characterAction,
      screenPosition: SCREEN_POSITION_SEQUENCE[panel.index % SCREEN_POSITION_SEQUENCE.length],
      sceneZone: SCENE_ZONE_SEQUENCE[panel.index % SCENE_ZONE_SEQUENCE.length],
      propInteraction,
      sourcePanelDescription: String(panel.description || '').trim(),
    }))
    .sort((left, right) => left.index - right.index);
};

export const mapShotPanelAssets = (
  plans: ShotPanelPlan[],
  assetBundle: ShotAssetBundle
): ShotPanelAssetMapping[] => {
  const selectedSourceAssetIds = assetBundle.selectedReferences.map((reference) => reference.sourceAssetId);

  return plans.map((plan) => ({
    panelIndex: plan.index,
    sourceAssetIds: selectedSourceAssetIds,
    fallbackReasons: [],
  }));
};
