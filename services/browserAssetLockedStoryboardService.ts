import {
  ASSET_LOCKED_CANVAS_HEIGHT,
  ASSET_LOCKED_CANVAS_WIDTH,
  buildAssetLockedKeyframePlacement,
} from './assetLockedStoryboardCompositionService';

export interface GenerateAssetLockedKeyframeImageOptions {
  turnaroundSheetImage: string;
  frameType: 'start' | 'end';
}

const loadImage = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Failed to load official character pack image.'));
    image.src = src;
  });

const isPackBackgroundCandidate = (r: number, g: number, b: number, a: number): boolean =>
  a < 8 || (Math.max(r, g, b) - Math.min(r, g, b) < 45 && r > 218 && g > 218 && b > 218);

const extractFrontAsset = async (turnaroundSheetImage: string): Promise<HTMLCanvasElement> => {
  const image = await loadImage(turnaroundSheetImage);
  const cellWidth = Math.floor(image.naturalWidth / 3);
  const cellHeight = Math.floor(image.naturalHeight / 3);
  const canvas = document.createElement('canvas');
  canvas.width = cellWidth;
  canvas.height = cellHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create asset extraction canvas.');
  ctx.drawImage(image, 0, 0, cellWidth, cellHeight, 0, 0, cellWidth, cellHeight);

  const data = ctx.getImageData(0, 0, cellWidth, cellHeight);
  const background = new Uint8Array(cellWidth * cellHeight);
  const queued = new Uint8Array(cellWidth * cellHeight);
  const queue: number[] = [];
  const tryQueue = (x: number, y: number) => {
    if (x < 0 || x >= cellWidth || y < 0 || y >= cellHeight) return;
    const index = y * cellWidth + x;
    if (queued[index]) return;
    const px = index * 4;
    if (!isPackBackgroundCandidate(data.data[px], data.data[px + 1], data.data[px + 2], data.data[px + 3])) return;
    queued[index] = 1;
    background[index] = 1;
    queue.push(index);
  };

  for (let x = 0; x < cellWidth; x += 1) {
    tryQueue(x, 0);
    tryQueue(x, cellHeight - 1);
  }
  for (let y = 0; y < cellHeight; y += 1) {
    tryQueue(0, y);
    tryQueue(cellWidth - 1, y);
  }
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const index = queue[cursor];
    const x = index % cellWidth;
    const y = Math.floor(index / cellWidth);
    tryQueue(x + 1, y);
    tryQueue(x - 1, y);
    tryQueue(x, y + 1);
    tryQueue(x, y - 1);
  }

  let minX = cellWidth;
  let minY = cellHeight;
  let maxX = 0;
  let maxY = 0;
  for (let y = 4; y < cellHeight - 4; y += 1) {
    for (let x = 4; x < cellWidth - 4; x += 1) {
      const index = y * cellWidth + x;
      if (background[index]) continue;
      const alpha = data.data[index * 4 + 3];
      if (alpha < 8) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }
  if (maxX <= minX || maxY <= minY) throw new Error('Unable to extract official character asset.');

  const output = document.createElement('canvas');
  output.width = maxX - minX + 21;
  output.height = maxY - minY + 21;
  const outCtx = output.getContext('2d');
  if (!outCtx) throw new Error('Failed to create asset output canvas.');
  const outputData = outCtx.createImageData(output.width, output.height);
  const offsetX = Math.max(0, minX - 10);
  const offsetY = Math.max(0, minY - 10);

  for (let y = 0; y < output.height; y += 1) {
    for (let x = 0; x < output.width; x += 1) {
      const sx = offsetX + x;
      const sy = offsetY + y;
      if (sx >= cellWidth || sy >= cellHeight) continue;
      const sourceIndex = sy * cellWidth + sx;
      const sourcePx = sourceIndex * 4;
      const targetPx = (y * output.width + x) * 4;
      outputData.data[targetPx] = data.data[sourcePx];
      outputData.data[targetPx + 1] = data.data[sourcePx + 1];
      outputData.data[targetPx + 2] = data.data[sourcePx + 2];
      outputData.data[targetPx + 3] = background[sourceIndex] ? 0 : data.data[sourcePx + 3];
    }
  }
  outCtx.putImageData(outputData, 0, 0);
  return output;
};

export const generateAssetLockedKeyframeImage = async ({
  turnaroundSheetImage,
  frameType,
}: GenerateAssetLockedKeyframeImageOptions): Promise<string> => {
  const asset = await extractFrontAsset(turnaroundSheetImage);
  const width = ASSET_LOCKED_CANVAS_WIDTH;
  const height = ASSET_LOCKED_CANVAS_HEIGHT;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create keyframe canvas.');

  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, '#d8f0f7');
  gradient.addColorStop(0.58, '#c7edf2');
  gradient.addColorStop(1, '#7fcbd5');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = 'rgba(80, 150, 160, 0.18)';
  ctx.fillRect(0, height * 0.68, width, height * 0.32);
  ctx.strokeStyle = 'rgba(80, 135, 115, 0.45)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(width * 0.12, height * 0.48);
  ctx.bezierCurveTo(width * 0.36, height * 0.42, width * 0.62, height * 0.5, width * 0.88, height * 0.44);
  ctx.stroke();

  const placement = buildAssetLockedKeyframePlacement({
    assetWidth: asset.width,
    assetHeight: asset.height,
    frameType,
  });
  ctx.drawImage(
    asset,
    placement.drawX,
    placement.drawY,
    placement.drawWidth,
    placement.drawHeight
  );

  return canvas.toDataURL('image/png');
};
