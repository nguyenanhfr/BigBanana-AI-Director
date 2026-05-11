import { shouldUseSourceDerivedOfficialPack } from './characterCastingPackGenerationService.ts';

const SHEET_SIZE = 2040;
const GRID_SIZE = 3;
const CELL_SIZE = SHEET_SIZE / GRID_SIZE;
const CELL_PADDING = 16;

const loadBrowserImage = (sourceImage: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('无法读取源图生成九宫定妆包'));
    image.src = sourceImage;
  });

const resolvePanelCount = (width: number, height: number): number => {
  const ratio = width / Math.max(1, height);
  if (ratio >= 4.2) return 4;
  return Math.max(2, Math.min(4, Math.round(ratio)));
};

const getPanelOrder = (panelCount: number): number[] => {
  if (panelCount >= 4) return [0, 0, 0, 1, 1, 3, 2, 0, 3];
  if (panelCount === 3) return [0, 0, 0, 1, 1, 1, 2, 0, 2];
  return [0, 0, 0, 1, 1, 1, 0, 1, 0];
};

export const deriveBrowserSourceTurnaroundSheetImage = async (
  sourceImage: string
): Promise<string | undefined> => {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return undefined;

  const image = await loadBrowserImage(sourceImage);
  if (!shouldUseSourceDerivedOfficialPack({ width: image.width, height: image.height })) {
    return undefined;
  }

  const canvas = document.createElement('canvas');
  canvas.width = SHEET_SIZE;
  canvas.height = SHEET_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return undefined;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, SHEET_SIZE, SHEET_SIZE);
  ctx.strokeStyle = '#e6e6e6';
  ctx.lineWidth = 2;

  const panelCount = resolvePanelCount(image.width, image.height);
  const panelWidth = image.width / panelCount;
  const panelOrder = getPanelOrder(panelCount);

  panelOrder.forEach((panelIndex, index) => {
    const column = index % GRID_SIZE;
    const row = Math.floor(index / GRID_SIZE);
    const cellX = column * CELL_SIZE;
    const cellY = row * CELL_SIZE;
    const drawSize = CELL_SIZE - CELL_PADDING * 2;
    const scale = Math.min(drawSize / panelWidth, drawSize / image.height);
    const drawWidth = panelWidth * scale;
    const drawHeight = image.height * scale;
    const drawX = cellX + (CELL_SIZE - drawWidth) / 2;
    const drawY = cellY + (CELL_SIZE - drawHeight) / 2;

    ctx.drawImage(
      image,
      panelIndex * panelWidth,
      0,
      panelWidth,
      image.height,
      drawX,
      drawY,
      drawWidth,
      drawHeight
    );
    ctx.strokeRect(cellX + 1, cellY + 1, CELL_SIZE - 2, CELL_SIZE - 2);
  });

  return canvas.toDataURL('image/png');
};
