import zlib from 'node:zlib';

import {
  ASSET_LOCKED_CANVAS_HEIGHT,
  ASSET_LOCKED_CANVAS_WIDTH,
  buildAssetLockedKeyframePlacement,
} from './assetLockedStoryboardCompositionService.ts';

export interface GenerateAssetLockedKeyframeDataUrlOptions {
  turnaroundSheetImage: string;
  frameType: 'start' | 'end';
}

interface RgbaImage {
  width: number;
  height: number;
  rgba: Buffer;
}

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const makeCrc32Table = () => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
};

const CRC32_TABLE = makeCrc32Table();

const crc32 = (buffer: Buffer): number => {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const paethPredictor = (left: number, up: number, upperLeft: number): number => {
  const p = left + up - upperLeft;
  const pa = Math.abs(p - left);
  const pb = Math.abs(p - up);
  const pc = Math.abs(p - upperLeft);
  if (pa <= pb && pa <= pc) return left;
  if (pb <= pc) return up;
  return upperLeft;
};

const decodePngRgba = (buffer: Buffer): RgbaImage => {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Source-derived pack only supports PNG input.');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let bitDepth = 0;
  let interlace = 0;
  const idatChunks: Buffer[] = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      interlace = data[12];
    } else if (type === 'IDAT') {
      idatChunks.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || ![2, 6].includes(colorType) || interlace !== 0) {
    throw new Error(
      `Unsupported PNG format for source-derived pack: bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}`
    );
  }

  const channels = colorType === 6 ? 4 : 3;
  const bytesPerPixel = channels;
  const scanlineLength = width * channels;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const rgba = Buffer.alloc(width * height * 4);
  let readOffset = 0;
  let previous = Buffer.alloc(scanlineLength);

  for (let y = 0; y < height; y += 1) {
    const filter = inflated[readOffset];
    readOffset += 1;
    const row = Buffer.from(inflated.subarray(readOffset, readOffset + scanlineLength));
    readOffset += scanlineLength;

    for (let x = 0; x < scanlineLength; x += 1) {
      const left = x >= bytesPerPixel ? row[x - bytesPerPixel] : 0;
      const up = previous[x] || 0;
      const upperLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel] || 0 : 0;
      if (filter === 1) row[x] = (row[x] + left) & 0xff;
      else if (filter === 2) row[x] = (row[x] + up) & 0xff;
      else if (filter === 3) row[x] = (row[x] + Math.floor((left + up) / 2)) & 0xff;
      else if (filter === 4) row[x] = (row[x] + paethPredictor(left, up, upperLeft)) & 0xff;
      else if (filter !== 0) throw new Error(`Unsupported PNG filter: ${filter}`);
    }

    for (let x = 0; x < width; x += 1) {
      const sourceIndex = x * channels;
      const targetIndex = (y * width + x) * 4;
      rgba[targetIndex] = row[sourceIndex];
      rgba[targetIndex + 1] = row[sourceIndex + 1];
      rgba[targetIndex + 2] = row[sourceIndex + 2];
      rgba[targetIndex + 3] = channels === 4 ? row[sourceIndex + 3] : 255;
    }

    previous = row;
  }

  return { width, height, rgba };
};

const createPngChunk = (type: string, data: Buffer): Buffer => {
  const typeBuffer = Buffer.from(type, 'ascii');
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return chunk;
};

const encodePngRgba = ({ width, height, rgba }: RgbaImage): Buffer => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const rowLength = width * 4;
  const raw = Buffer.alloc((rowLength + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (rowLength + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * rowLength, y * rowLength + rowLength);
  }

  return Buffer.concat([
    PNG_SIGNATURE,
    createPngChunk('IHDR', ihdr),
    createPngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    createPngChunk('IEND', Buffer.alloc(0)),
  ]);
};

const dataUrlToPngBuffer = (dataUrl: string): Buffer => {
  const match = String(dataUrl || '').match(/^data:image\/png;base64,(.+)$/);
  if (!match) throw new Error('Expected PNG data URL.');
  return Buffer.from(match[1], 'base64');
};

const isPackBackgroundCandidate = (r: number, g: number, b: number, a: number): boolean =>
  a < 8 || (Math.max(r, g, b) - Math.min(r, g, b) < 45 && r > 218 && g > 218 && b > 218);

const extractFrontAsset = (turnaroundSheetImage: string): RgbaImage => {
  const sheet = decodePngRgba(dataUrlToPngBuffer(turnaroundSheetImage));
  const cellWidth = Math.floor(sheet.width / 3);
  const cellHeight = Math.floor(sheet.height / 3);
  const background = new Uint8Array(cellWidth * cellHeight);
  const queued = new Uint8Array(cellWidth * cellHeight);
  const queue: number[] = [];
  const tryQueueBackground = (x: number, y: number) => {
    if (x < 0 || x >= cellWidth || y < 0 || y >= cellHeight) return;
    const cellIndex = y * cellWidth + x;
    if (queued[cellIndex]) return;
    const sourceIndex = (y * sheet.width + x) * 4;
    if (!isPackBackgroundCandidate(
      sheet.rgba[sourceIndex],
      sheet.rgba[sourceIndex + 1],
      sheet.rgba[sourceIndex + 2],
      sheet.rgba[sourceIndex + 3]
    )) {
      return;
    }
    queued[cellIndex] = 1;
    background[cellIndex] = 1;
    queue.push(cellIndex);
  };

  for (let x = 0; x < cellWidth; x += 1) {
    tryQueueBackground(x, 0);
    tryQueueBackground(x, cellHeight - 1);
  }
  for (let y = 0; y < cellHeight; y += 1) {
    tryQueueBackground(0, y);
    tryQueueBackground(cellWidth - 1, y);
  }

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const cellIndex = queue[cursor];
    const x = cellIndex % cellWidth;
    const y = Math.floor(cellIndex / cellWidth);
    tryQueueBackground(x + 1, y);
    tryQueueBackground(x - 1, y);
    tryQueueBackground(x, y + 1);
    tryQueueBackground(x, y - 1);
  }

  let minX = cellWidth;
  let minY = cellHeight;
  let maxX = 0;
  let maxY = 0;

  for (let y = 4; y < cellHeight - 4; y += 1) {
    for (let x = 4; x < cellWidth - 4; x += 1) {
      if (background[y * cellWidth + x]) continue;
      const index = (y * sheet.width + x) * 4;
      const a = sheet.rgba[index + 3];
      if (a < 8) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (maxX <= minX || maxY <= minY) {
    throw new Error('Unable to extract front character asset from official pack.');
  }

  const padding = 10;
  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(cellWidth - 1, maxX + padding);
  maxY = Math.min(cellHeight - 1, maxY + padding);
  const width = maxX - minX + 1;
  const height = maxY - minY + 1;
  const rgba = Buffer.alloc(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sourceIndex = ((minY + y) * sheet.width + minX + x) * 4;
      const targetIndex = (y * width + x) * 4;
      const sourceCellIndex = (minY + y) * cellWidth + minX + x;
      rgba[targetIndex] = sheet.rgba[sourceIndex];
      rgba[targetIndex + 1] = sheet.rgba[sourceIndex + 1];
      rgba[targetIndex + 2] = sheet.rgba[sourceIndex + 2];
      rgba[targetIndex + 3] = background[sourceCellIndex] || sheet.rgba[sourceIndex + 3] < 8
        ? 0
        : sheet.rgba[sourceIndex + 3];
    }
  }

  return { width, height, rgba };
};

const blendPixel = (rgba: Buffer, width: number, x: number, y: number, r: number, g: number, b: number, a = 255) => {
  if (x < 0 || x >= width || y < 0) return;
  const index = (y * width + x) * 4;
  if (index < 0 || index + 3 >= rgba.length) return;
  const alpha = a / 255;
  rgba[index] = Math.round(r * alpha + rgba[index] * (1 - alpha));
  rgba[index + 1] = Math.round(g * alpha + rgba[index + 1] * (1 - alpha));
  rgba[index + 2] = Math.round(b * alpha + rgba[index + 2] * (1 - alpha));
  rgba[index + 3] = 255;
};

const drawImage = (
  target: Buffer,
  targetWidth: number,
  targetHeight: number,
  source: RgbaImage,
  destX: number,
  destY: number,
  destWidth: number,
  destHeight: number
) => {
  for (let y = 0; y < destHeight; y += 1) {
    const ty = destY + y;
    if (ty < 0 || ty >= targetHeight) continue;
    const sy = Math.min(source.height - 1, Math.floor((y / destHeight) * source.height));
    for (let x = 0; x < destWidth; x += 1) {
      const tx = destX + x;
      if (tx < 0 || tx >= targetWidth) continue;
      const sx = Math.min(source.width - 1, Math.floor((x / destWidth) * source.width));
      const sourceIndex = (sy * source.width + sx) * 4;
      const alpha = source.rgba[sourceIndex + 3];
      if (alpha < 4) continue;
      blendPixel(
        target,
        targetWidth,
        tx,
        ty,
        source.rgba[sourceIndex],
        source.rgba[sourceIndex + 1],
        source.rgba[sourceIndex + 2],
        alpha
      );
    }
  }
};

export const generateAssetLockedKeyframeDataUrl = ({
  turnaroundSheetImage,
  frameType,
}: GenerateAssetLockedKeyframeDataUrlOptions): string => {
  const characterAsset = extractFrontAsset(turnaroundSheetImage);
  const width = ASSET_LOCKED_CANVAS_WIDTH;
  const height = ASSET_LOCKED_CANVAS_HEIGHT;
  const output = Buffer.alloc(width * height * 4, 255);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const sky = Math.max(0, 1 - y / height);
      const water = Math.min(1, y / height);
      output[index] = Math.round(216 * sky + 128 * water);
      output[index + 1] = Math.round(240 * sky + 203 * water);
      output[index + 2] = Math.round(247 * sky + 214 * water);
      output[index + 3] = 255;
    }
  }

  const waterY = Math.floor(height * 0.68);
  for (let y = waterY; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      blendPixel(output, width, x, y, 88, 166, 178, 45);
    }
  }
  for (let x = 0; x < width; x += 1) {
    const bridgeY = Math.floor(height * (0.46 + Math.sin(x / 220) * 0.015));
    for (let line = 0; line < 8; line += 1) {
      blendPixel(output, width, x, bridgeY + line, 126, 100, 74, 130);
    }
  }

  const placement = buildAssetLockedKeyframePlacement({
    assetWidth: characterAsset.width,
    assetHeight: characterAsset.height,
    frameType,
  });
  drawImage(
    output,
    width,
    height,
    characterAsset,
    placement.drawX,
    placement.drawY,
    placement.drawWidth,
    placement.drawHeight
  );

  const png = encodePngRgba({ width, height, rgba: output });
  return `data:image/png;base64,${png.toString('base64')}`;
};
