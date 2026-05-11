export type AssetLockedPanelCount = 4 | 6 | 9;

export interface AssetLockedPanelPlanInput {
  index: number;
  screenPosition?: 'left' | 'center' | 'right' | 'wide';
  sceneZone?: 'foreground' | 'midground' | 'background';
  sourcePanelDescription?: string;
}

export interface AssetLockedStoryboardPlacement {
  index: number;
  panelX: number;
  panelY: number;
  panelWidth: number;
  panelHeight: number;
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
  waterlineY: number;
  sourcePanelDescription?: string;
}

export interface AssetLockedStoryboardPlacementOptions {
  panelCount: AssetLockedPanelCount;
  assetWidth: number;
  assetHeight: number;
  panelPlans?: AssetLockedPanelPlanInput[];
  width?: number;
  height?: number;
  separator?: number;
}

export interface AssetLockedKeyframePlacement {
  drawX: number;
  drawY: number;
  drawWidth: number;
  drawHeight: number;
}

export const ASSET_LOCKED_CANVAS_WIDTH = 2560;
export const ASSET_LOCKED_CANVAS_HEIGHT = 1440;
export const ASSET_LOCKED_GRID_SEPARATOR = 10;

const BASE_PLACEMENTS = [
  { scale: 0.34, x: 0.48, y: 0.60 },
  { scale: 0.30, x: 0.52, y: 0.61 },
  { scale: 0.32, x: 0.48, y: 0.61 },
  { scale: 0.34, x: 0.56, y: 0.60 },
  { scale: 0.31, x: 0.50, y: 0.61 },
  { scale: 0.32, x: 0.50, y: 0.60 },
  { scale: 0.31, x: 0.50, y: 0.61 },
  { scale: 0.33, x: 0.50, y: 0.60 },
  { scale: 0.34, x: 0.50, y: 0.59 },
];

export const resolveAssetLockedStoryboardGrid = (
  panelCount: AssetLockedPanelCount
): { rows: number; cols: number } => {
  if (panelCount === 4) return { rows: 2, cols: 2 };
  if (panelCount === 6) return { rows: 2, cols: 3 };
  return { rows: 3, cols: 3 };
};

const resolveScreenPositionX = (screenPosition?: AssetLockedPanelPlanInput['screenPosition']): number => {
  if (screenPosition === 'left') return 0.42;
  if (screenPosition === 'right') return 0.58;
  if (screenPosition === 'wide') return 0.50;
  return 0.50;
};

const resolveSceneZoneY = (sceneZone?: AssetLockedPanelPlanInput['sceneZone']): number => {
  if (sceneZone === 'foreground') return 0.64;
  if (sceneZone === 'background') return 0.54;
  return 0.60;
};

export const buildAssetLockedStoryboardPanelPlacements = ({
  panelCount,
  assetWidth,
  assetHeight,
  panelPlans = [],
  width = ASSET_LOCKED_CANVAS_WIDTH,
  height = ASSET_LOCKED_CANVAS_HEIGHT,
  separator = ASSET_LOCKED_GRID_SEPARATOR,
}: AssetLockedStoryboardPlacementOptions): AssetLockedStoryboardPlacement[] => {
  const { rows, cols } = resolveAssetLockedStoryboardGrid(panelCount);
  const panelWidth = Math.floor((width - separator * (cols - 1)) / cols);
  const panelHeight = Math.floor((height - separator * (rows - 1)) / rows);
  const planByIndex = new Map(panelPlans.map((plan) => [plan.index, plan]));

  return Array.from({ length: panelCount }, (_, index) => {
    const col = index % cols;
    const row = Math.floor(index / cols);
    const panelX = col * (panelWidth + separator);
    const panelY = row * (panelHeight + separator);
    const plan = planByIndex.get(index);
    const base = BASE_PLACEMENTS[index] || BASE_PLACEMENTS[0];
    const placement = {
      scale: base.scale,
      x: plan ? resolveScreenPositionX(plan.screenPosition) : base.x,
      y: plan ? resolveSceneZoneY(plan.sceneZone) : base.y,
    };

    const maxDrawWidth = panelWidth * 0.42;
    const maxDrawHeight = panelHeight * placement.scale;
    const fitScale = Math.min(maxDrawWidth / assetWidth, maxDrawHeight / assetHeight);
    const drawWidth = Math.floor(assetWidth * fitScale);
    const drawHeight = Math.floor(assetHeight * fitScale);
    const drawX = Math.floor(panelX + panelWidth * placement.x - drawWidth / 2);
    const drawY = Math.max(
      panelY + 12,
      Math.min(
        Math.floor(panelY + panelHeight * placement.y - drawHeight / 2),
        panelY + panelHeight - drawHeight - 12
      )
    );

    return {
      index,
      panelX,
      panelY,
      panelWidth,
      panelHeight,
      drawX,
      drawY,
      drawWidth,
      drawHeight,
      waterlineY: panelY + Math.floor(panelHeight * 0.7),
      sourcePanelDescription: plan?.sourcePanelDescription,
    };
  });
};

export const buildAssetLockedKeyframePlacement = ({
  assetWidth,
  assetHeight,
  frameType,
  width = ASSET_LOCKED_CANVAS_WIDTH,
  height = ASSET_LOCKED_CANVAS_HEIGHT,
}: {
  assetWidth: number;
  assetHeight: number;
  frameType: 'start' | 'end';
  width?: number;
  height?: number;
}): AssetLockedKeyframePlacement => {
  const maxDrawWidth = width * 0.34;
  const maxDrawHeight = height * 0.58;
  const fitScale = Math.min(maxDrawWidth / assetWidth, maxDrawHeight / assetHeight);
  const drawWidth = Math.floor(assetWidth * fitScale);
  const drawHeight = Math.floor(assetHeight * fitScale);
  const centerX = frameType === 'start' ? width * 0.48 : width * 0.54;

  return {
    drawX: Math.floor(centerX - drawWidth / 2),
    drawY: Math.floor(height * 0.58 - drawHeight / 2),
    drawWidth,
    drawHeight,
  };
};
