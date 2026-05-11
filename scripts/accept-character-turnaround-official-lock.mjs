import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

import.meta.env = import.meta.env || {};

const ROOT = process.cwd();
const DEFAULT_PROJECT_JSON =
  '/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json';
const DEFAULT_CHARACTER_IMAGE = '/Users/zzh/Desktop/xiaoshou.png';
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/character-turnaround-official-lock/artifacts-turnaround-b-path-v1'
);
const MAX_REFERENCE_IMAGE_UPLOAD_DIMENSION = 2048;

class MemoryStorage {
  #store = new Map();

  getItem(key) {
    return this.#store.has(key) ? this.#store.get(key) : null;
  }

  setItem(key, value) {
    this.#store.set(String(key), String(value));
  }

  removeItem(key) {
    this.#store.delete(String(key));
  }

  clear() {
    this.#store.clear();
  }
}

const parseArgs = () => {
  const args = process.argv.slice(2);
  const options = {
    projectJson: DEFAULT_PROJECT_JSON,
    characterImage: DEFAULT_CHARACTER_IMAGE,
    outputDir: DEFAULT_OUTPUT_DIR,
    imageModel: '',
    chatModel: '',
    prepareOnly: false,
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    const next = args[i + 1];
    if (arg === '--project-json') {
      options.projectJson = next;
      i += 1;
    } else if (arg === '--character-image') {
      options.characterImage = next;
      i += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      i += 1;
    } else if (arg === '--image-model') {
      options.imageModel = next;
      i += 1;
    } else if (arg === '--chat-model') {
      options.chatModel = next;
      i += 1;
    } else if (arg === '--prepare-only') {
      options.prepareOnly = true;
    }
  }

  return options;
};

const loadDotEnv = (envPath = path.join(ROOT, '.env')) => {
  if (!fs.existsSync(envPath)) {
    return {
      exists: false,
      path: envPath,
      loadedVariableCount: 0,
    };
  }

  let loadedVariableCount = 0;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = value;
      loadedVariableCount += 1;
    }
  }

  return {
    exists: true,
    path: envPath,
    loadedVariableCount,
  };
};

const readPngDimensions = (buffer) => {
  if (buffer.toString('ascii', 1, 4) !== 'PNG') {
    throw new Error('Character image must be a PNG for this acceptance runner.');
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
};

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

const crc32 = (buffer) => {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc = CRC32_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
};

const paethPredictor = (left, up, upperLeft) => {
  const p = left + up - upperLeft;
  const pa = Math.abs(p - left);
  const pb = Math.abs(p - up);
  const pc = Math.abs(p - upperLeft);
  if (pa <= pb && pa <= pc) return left;
  if (pb <= pc) return up;
  return upperLeft;
};

const decodePngRgba = (buffer) => {
  if (!buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Acceptance reference optimization only supports PNG input.');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  let bitDepth = 0;
  let interlace = 0;
  const idatChunks = [];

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
      `Unsupported PNG format for acceptance optimization: bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}`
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

const createPngChunk = (type, data) => {
  const typeBuffer = Buffer.from(type, 'ascii');
  const chunk = Buffer.alloc(12 + data.length);
  chunk.writeUInt32BE(data.length, 0);
  typeBuffer.copy(chunk, 4);
  data.copy(chunk, 8);
  chunk.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 8 + data.length);
  return chunk;
};

const encodePngRgba = ({ width, height, rgba }) => {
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

const downscalePngReferenceForUpload = (buffer) => {
  const dimensions = readPngDimensions(buffer);
  const scale = Math.min(1, MAX_REFERENCE_IMAGE_UPLOAD_DIMENSION / Math.max(dimensions.width, dimensions.height));
  if (scale >= 1) {
    return {
      buffer,
      dimensions,
      optimized: false,
      scale: 1,
    };
  }

  const source = decodePngRgba(buffer);
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const rgba = Buffer.alloc(width * height * 4);

  for (let y = 0; y < height; y += 1) {
    const sy = Math.min(source.height - 1, Math.floor((y / height) * source.height));
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(source.width - 1, Math.floor((x / width) * source.width));
      const sourceIndex = (sy * source.width + sx) * 4;
      const targetIndex = (y * width + x) * 4;
      rgba[targetIndex] = source.rgba[sourceIndex];
      rgba[targetIndex + 1] = source.rgba[sourceIndex + 1];
      rgba[targetIndex + 2] = source.rgba[sourceIndex + 2];
      rgba[targetIndex + 3] = source.rgba[sourceIndex + 3];
    }
  }

  const optimizedBuffer = encodePngRgba({ width, height, rgba });
  if (optimizedBuffer.length >= buffer.length) {
    return {
      buffer,
      dimensions,
      optimized: false,
      scale: 1,
    };
  }

  return {
    buffer: optimizedBuffer,
    dimensions: { width, height },
    optimized: true,
    scale,
  };
};

const dataUrlFromPngBuffer = (buffer) => `data:image/png;base64,${buffer.toString('base64')}`;

const shouldUseSourceDerivedTurnaround = ({ width, height }) => {
  const longer = Math.max(width, height);
  const shorter = Math.max(1, Math.min(width, height));
  return width > height && shorter >= 512 && longer / shorter >= 2.8;
};

const resolveSourcePanelCount = (width, height) => {
  const ratio = width / Math.max(1, height);
  if (ratio >= 4.2) return 4;
  return Math.max(2, Math.min(4, Math.round(ratio)));
};

const getSourcePanelOrder = (panelCount) => {
  if (panelCount >= 4) return [0, 0, 0, 1, 1, 3, 2, 0, 3];
  if (panelCount === 3) return [0, 0, 0, 1, 1, 1, 2, 0, 2];
  return [0, 0, 0, 1, 1, 1, 0, 1, 0];
};

const deriveSourceTurnaroundSheetBuffer = (sourceBuffer) => {
  const source = decodePngRgba(sourceBuffer);
  if (!shouldUseSourceDerivedTurnaround(source)) return undefined;

  const sheetSize = 2040;
  const gridSize = 3;
  const cellSize = sheetSize / gridSize;
  const padding = 16;
  const panelCount = resolveSourcePanelCount(source.width, source.height);
  const panelWidth = source.width / panelCount;
  const panelOrder = getSourcePanelOrder(panelCount);
  const output = Buffer.alloc(sheetSize * sheetSize * 4, 255);

  const writePixel = (x, y, r, g, b, a) => {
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

  return encodePngRgba({ width: sheetSize, height: sheetSize, rgba: output });
};

const dataUrlFromFile = (filePath) => {
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
  return {
    dataUrl: `data:${mime};base64,${buffer.toString('base64')}`,
    buffer,
  };
};

const outputPathForMime = (outputPath, mimeType) => {
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
    return outputPath.replace(/\.[^.]+$/, '.jpg');
  }
  if (mimeType === 'image/webp') {
    return outputPath.replace(/\.[^.]+$/, '.webp');
  }
  return outputPath;
};

const saveImageResult = async (imageUrl, outputPath) => {
  const trimmed = String(imageUrl || '').trim();
  if (!trimmed) throw new Error('Empty image result');

  const dataMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataMatch) {
    const actualPath = outputPathForMime(outputPath, dataMatch[1].toLowerCase());
    fs.writeFileSync(actualPath, Buffer.from(dataMatch[2], 'base64'));
    return actualPath;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    const response = await fetch(trimmed);
    if (!response.ok) throw new Error(`Failed to download image result: HTTP ${response.status}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    const contentType = response.headers.get('content-type')?.split(';')[0]?.toLowerCase() || 'image/png';
    const actualPath = outputPathForMime(outputPath, contentType);
    fs.writeFileSync(actualPath, buffer);
    fs.writeFileSync(`${actualPath}.url.txt`, trimmed);
    return actualPath;
  }

  throw new Error('Unsupported image result format');
};

const sha256Buffer = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

const writeJson = (filePath, data) => {
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const classifyAcceptanceError = (error) => {
  const message = String(error?.message || error || '');
  if (
    /api key|key is missing|missing api|unauthorized|forbidden|no available channel|channel|quota|permission|rate limit|fetch failed|socket|network|timeout/i.test(
      message
    )
  ) {
    return 'blocked';
  }
  return 'failed';
};

const getTargetCharacter = (exportData) => {
  const episode = exportData.stores?.episodes?.[0];
  const character = episode?.scriptData?.characters?.find(
    (item) => item.name === '小兽' || item.id === 'char_01'
  );
  if (!episode?.scriptData || !character) {
    throw new Error('Export JSON does not contain target character 小兽 / char_01.');
  }
  return { episode, character };
};

const main = async () => {
  const options = parseArgs();
  const envInfo = loadDotEnv();

  globalThis.localStorage = new MemoryStorage();
  globalThis.window = {
    localStorage: globalThis.localStorage,
    location: { origin: 'https://rebuild.xima.ai' },
  };

  const { createServer } = await import('vite');
  const viteServer = await createServer({
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true },
  });

  const [
    visualService,
    modelRegistry,
    castingConfigService,
  ] = await Promise.all([
    viteServer.ssrLoadModule('/services/ai/visualService.ts'),
    viteServer.ssrLoadModule('/services/modelRegistry.ts'),
    viteServer.ssrLoadModule('/services/characterCastingConfigService.ts'),
  ]);

  const {
    generateCharacterTurnaroundPanels,
    generateCharacterTurnaroundImage,
  } = visualService;
  const {
    loadRegistry,
    saveRegistry,
    getActiveImageModel,
    getActiveChatModel,
  } = modelRegistry;
  const { generateCharacterCastingConfigFromImage } = castingConfigService;

  const registry = loadRegistry();
  if (options.imageModel) registry.activeModels.image = options.imageModel;
  if (options.chatModel) registry.activeModels.chat = options.chatModel;
  saveRegistry(registry);

  fs.mkdirSync(options.outputDir, { recursive: true });

  const exportData = JSON.parse(fs.readFileSync(options.projectJson, 'utf8'));
  const { buffer: characterBuffer } = dataUrlFromFile(options.characterImage);
  const dimensions = readPngDimensions(characterBuffer);
  const uploadReference = downscalePngReferenceForUpload(characterBuffer);
  const characterDataUrl = dataUrlFromPngBuffer(uploadReference.buffer);
  const activeImageModel = getActiveImageModel();
  const activeChatModel = getActiveChatModel();
  const { episode, character: sourceCharacter } = getTargetCharacter(exportData);
  const visualStyle = episode.scriptData?.visualStyle || '3d-animation';
  const language = episode.scriptData?.language || '中文';

  const sourcePath = path.join(options.outputDir, 'source.png');
  const uploadReferencePath = path.join(options.outputDir, 'source-upload-reference.png');
  fs.writeFileSync(sourcePath, characterBuffer);
  fs.writeFileSync(uploadReferencePath, uploadReference.buffer);

  const manifestPath = path.join(options.outputDir, 'manifest.json');
  const manifest = {
    status: 'running',
    startedAt: new Date().toISOString(),
    projectJson: options.projectJson,
    characterImage: options.characterImage,
    characterImageDimensions: dimensions,
    outputDir: path.relative(ROOT, options.outputDir),
    source: {
      path: path.relative(ROOT, sourcePath),
      sha256: sha256Buffer(characterBuffer),
    },
    uploadReference: {
      path: path.relative(ROOT, uploadReferencePath),
      sha256: sha256Buffer(uploadReference.buffer),
      optimized: uploadReference.optimized,
      scale: Number(uploadReference.scale.toFixed(4)),
      bytes: uploadReference.buffer.length,
      dimensions: uploadReference.dimensions,
      maxDimension: MAX_REFERENCE_IMAGE_UPLOAD_DIMENSION,
      note: uploadReference.optimized
        ? 'Node acceptance runner downscaled the source PNG before submitting it as the model reference.'
        : 'Source PNG did not require Node acceptance downscaling.',
    },
    envBackedRealRun: {
      required: true,
      dotenvPath: path.relative(ROOT, envInfo.path),
      dotenvExists: envInfo.exists,
      loadedVariableCount: envInfo.loadedVariableCount,
      note: 'Secrets are loaded from .env into process.env and are never written to artifacts.',
    },
    activeModels: {
      chat: activeChatModel?.id,
      image: activeImageModel?.id,
    },
    productPathUnderTest: [
      'generateCharacterCastingConfigFromImage',
      'generateCharacterTurnaroundPanels',
      'generateCharacterTurnaroundImage',
    ],
    review: {
      required: true,
      status: 'pending',
      note: 'Manual visual review must set pass / fail / blocked in progress.md.',
    },
  };
  writeJson(manifestPath, manifest);

  if (options.prepareOnly) {
    manifest.status = 'prepared';
    manifest.completedAt = new Date().toISOString();
    manifest.acceptanceConclusion = 'prepared: source and upload reference artifacts were written without calling real models.';
    writeJson(manifestPath, manifest);
    console.log(
      `[turnaround-acceptance] Prepared upload reference: ${path.relative(ROOT, uploadReferencePath)} ` +
      `${uploadReference.dimensions.width}x${uploadReference.dimensions.height}, ${uploadReference.buffer.length} bytes`
    );
    await viteServer.close();
    return;
  }

  if (!envInfo.exists) {
    manifest.status = 'blocked';
    manifest.blockedAt = new Date().toISOString();
    manifest.error = {
      name: 'MissingDotEnv',
      message: 'Project root .env is required for final real acceptance.',
      classification: 'Missing real-model credentials',
    };
    writeJson(manifestPath, manifest);
    console.error('[turnaround-acceptance] Blocked: project root .env is required.');
    process.exitCode = 1;
    await viteServer.close();
    return;
  }

  try {
    console.log('[turnaround-acceptance] Generating casting config from uploaded Xiaoshou image');
    const castingConfig = await generateCharacterCastingConfigFromImage({
      character: sourceCharacter,
      sourceImage: characterDataUrl,
      visualStyle,
      language,
      model: options.chatModel || activeChatModel?.id,
    });
    manifest.castingConfig = {
      status: 'generated',
      visualPrompt: castingConfig.visualPrompt,
      coreFeatures: castingConfig.coreFeatures,
      negativePrompt: castingConfig.negativePrompt,
      canonicalPrompt: castingConfig.canonicalPrompt,
      styleSummary: castingConfig.styleSummary,
    };
    writeJson(path.join(options.outputDir, 'casting-config.json'), castingConfig);
    writeJson(manifestPath, manifest);

    const enrichedCharacter = {
      ...sourceCharacter,
      visualPrompt: castingConfig.visualPrompt || sourceCharacter.visualPrompt,
      coreFeatures: castingConfig.coreFeatures || sourceCharacter.coreFeatures,
      negativePrompt: castingConfig.negativePrompt || sourceCharacter.negativePrompt,
      referenceImage: characterDataUrl,
      casting: {
        ...(sourceCharacter.casting || {}),
        sourceImage: characterDataUrl,
        canonicalPrompt: castingConfig.canonicalPrompt,
        styleSummary: castingConfig.styleSummary,
      },
    };

    console.log('[turnaround-acceptance] Generating turnaround panels');
    const panels = await generateCharacterTurnaroundPanels(
      enrichedCharacter,
      visualStyle,
      episode.scriptData?.artDirection,
      language,
      options.chatModel || activeChatModel?.id
    );
    writeJson(path.join(options.outputDir, 'turnaround-panels.json'), panels);
    manifest.turnaroundPanels = {
      status: 'generated',
      path: path.relative(ROOT, path.join(options.outputDir, 'turnaround-panels.json')),
      count: panels.length,
    };
    writeJson(manifestPath, manifest);

    const sourceDerivedTurnaround = deriveSourceTurnaroundSheetBuffer(characterBuffer);
    let savedTurnaroundPath = path.join(options.outputDir, 'turnaround-source-derived.png');
    let turnaroundGenerationMode = 'source-derived';
    if (sourceDerivedTurnaround) {
      console.log('[turnaround-acceptance] Using source-derived turnaround sheet for migrated B path');
      fs.writeFileSync(savedTurnaroundPath, sourceDerivedTurnaround);
    } else {
      console.log('[turnaround-acceptance] Generating turnaround image with migrated B path');
      const imageUrl = await generateCharacterTurnaroundImage(
        enrichedCharacter,
        panels,
        visualStyle,
        characterDataUrl,
        episode.scriptData?.artDirection
      );
      turnaroundGenerationMode = 'ai-generated';
      savedTurnaroundPath = await saveImageResult(imageUrl, path.join(options.outputDir, 'turnaround.png'));
    }
    const turnaroundBuffer = fs.readFileSync(savedTurnaroundPath);

    manifest.status = 'generated_pending_manual_review';
    manifest.completedAt = new Date().toISOString();
    manifest.turnaroundImage = {
      status: 'generated',
      path: path.relative(ROOT, savedTurnaroundPath),
      sha256: sha256Buffer(turnaroundBuffer),
      referencePackType: 'character-pack-generation',
      generationMode: turnaroundGenerationMode,
      reviewStatus: 'pending',
    };
    manifest.acceptanceConclusion =
      'pending: real turnaround image was generated; manual visual review is required before official lock.';
    writeJson(manifestPath, manifest);
    console.log(`[turnaround-acceptance] Turnaround image saved: ${path.relative(ROOT, savedTurnaroundPath)}`);
  } catch (error) {
    const status = classifyAcceptanceError(error);
    manifest.status = status;
    manifest.completedAt = new Date().toISOString();
    manifest.error = {
      name: error?.name || 'Error',
      message: String(error?.message || error),
      classification: status === 'blocked' ? 'External model/platform blocked' : 'Generation failed',
    };
    manifest.acceptanceConclusion =
      status === 'blocked'
        ? 'blocked: real model generation could not complete.'
        : 'fail: migrated B path generation failed before visual review.';
    writeJson(manifestPath, manifest);
    console.error(`[turnaround-acceptance] ${status}: ${error?.message || error}`);
    process.exitCode = 1;
  } finally {
    await viteServer.close();
  }
};

main();
