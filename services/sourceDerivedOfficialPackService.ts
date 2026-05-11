import zlib from 'node:zlib';

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

interface PngRgbaImage {
  width: number;
  height: number;
  rgba: Buffer;
}

const makeCrc32Table = (): Uint32Array => {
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

export const decodePngRgba = (buffer: Buffer): PngRgbaImage => {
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
    throw new Error(`Unsupported PNG format for source-derived pack: bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}`);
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

export const encodePngRgba = ({ width, height, rgba }: PngRgbaImage): Buffer => {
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

const resolveSourcePanelCount = (width: number, height: number): number => {
  const ratio = width / Math.max(1, height);
  if (ratio >= 4.2) return 4;
  return Math.max(2, Math.min(4, Math.round(ratio)));
};

export const deriveSourceTurnaroundSheetDataUrlFromPngBuffer = (sourceBuffer: Buffer): string => {
  const source = decodePngRgba(sourceBuffer);
  const sheetSize = 2040;
  const gridSize = 3;
  const cellSize = sheetSize / gridSize;
  const padding = 16;
  const panelCount = resolveSourcePanelCount(source.width, source.height);
  const panelWidth = source.width / panelCount;
  const panelOrder = panelCount >= 4
    ? [0, 0, 0, 1, 1, 3, 2, 0, 3]
    : panelCount === 3
      ? [0, 0, 0, 1, 1, 1, 2, 0, 2]
      : [0, 0, 0, 1, 1, 1, 0, 1, 0];
  const output = Buffer.alloc(sheetSize * sheetSize * 4, 255);

  const writePixel = (x: number, y: number, r: number, g: number, b: number, a: number): void => {
    if (x < 0 || x >= sheetSize || y < 0 || y >= sheetSize) return;
    const index = (y * sheetSize + x) * 4;
    const alpha = a / 255;
    output[index] = Math.round(r * alpha + output[index] * (1 - alpha));
    output[index + 1] = Math.round(g * alpha + output[index + 1] * (1 - alpha));
    output[index + 2] = Math.round(b * alpha + output[index + 2] * (1 - alpha));
    output[index + 3] = 255;
  };

  panelOrder.forEach((panelIndex, index) => {
    const column = index % gridSize;
    const row = Math.floor(index / gridSize);
    const cellX = column * cellSize;
    const cellY = row * cellSize;
    const drawSize = cellSize - padding * 2;
    const scale = Math.min(drawSize / panelWidth, drawSize / source.height);
    const drawWidth = Math.max(1, Math.floor(panelWidth * scale));
    const drawHeight = Math.max(1, Math.floor(source.height * scale));
    const drawX = Math.floor(cellX + (cellSize - drawWidth) / 2);
    const drawY = Math.floor(cellY + (cellSize - drawHeight) / 2);

    for (let dy = 0; dy < drawHeight; dy += 1) {
      const sy = Math.min(source.height - 1, Math.floor((dy / drawHeight) * source.height));
      for (let dx = 0; dx < drawWidth; dx += 1) {
        const sx = Math.min(
          source.width - 1,
          Math.floor(panelIndex * panelWidth + (dx / drawWidth) * panelWidth)
        );
        const sourceIndex = (sy * source.width + sx) * 4;
        writePixel(
          drawX + dx,
          drawY + dy,
          source.rgba[sourceIndex],
          source.rgba[sourceIndex + 1],
          source.rgba[sourceIndex + 2],
          source.rgba[sourceIndex + 3]
        );
      }
    }

    for (let line = 0; line < cellSize; line += 1) {
      writePixel(cellX + line, cellY, 230, 230, 230, 255);
      writePixel(cellX + line, cellY + cellSize - 1, 230, 230, 230, 255);
      writePixel(cellX, cellY + line, 230, 230, 230, 255);
      writePixel(cellX + cellSize - 1, cellY + line, 230, 230, 230, 255);
    }
  });

  const png = encodePngRgba({ width: sheetSize, height: sheetSize, rgba: output });
  return `data:image/png;base64,${png.toString('base64')}`;
};
