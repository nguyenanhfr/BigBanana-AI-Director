import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/target-pack-v1'
);

const HELP = `Usage:
  node scripts/build-video-target-pack.mjs --storyboard <approved-nine-grid.png>
  node scripts/build-video-target-pack.mjs --project-export <bigbanana_project.json>

Options:
  --storyboard <path>  Approved final storyboard image to use as target-storyboard.png.
  --project-export <path>
                       BigBanana project export JSON. Defaults to episode 0, shot 0 nineGrid.imageUrl.
  --episode-index <n>  Episode index for --project-export. Defaults to 0.
  --shot-index <n>     Shot index for --project-export. Defaults to 0.
  --output-dir <dir>   Output target pack directory. Defaults to artifacts-video-quality-research/target-pack-v1.
  --cols <number>      Storyboard columns. Defaults to 3.
  --rows <number>      Storyboard rows. Defaults to 3.
  --label <text>       Human-readable source label.
  --help              Show this help.
`;

const parseArgs = () => {
  const options = {
    storyboard: '',
    projectExport: '',
    episodeIndex: 0,
    shotIndex: 0,
    outputDir: DEFAULT_OUTPUT_DIR,
    cols: 3,
    rows: 3,
    label: 'approved-final-nine-grid-storyboard',
    help: false,
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--storyboard') {
      options.storyboard = path.resolve(next);
      index += 1;
    } else if (arg === '--project-export') {
      options.projectExport = path.resolve(next);
      index += 1;
    } else if (arg === '--episode-index') {
      options.episodeIndex = Number(next);
      index += 1;
    } else if (arg === '--shot-index') {
      options.shotIndex = Number(next);
      index += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      index += 1;
    } else if (arg === '--cols') {
      options.cols = Number(next);
      index += 1;
    } else if (arg === '--rows') {
      options.rows = Number(next);
      index += 1;
    } else if (arg === '--label') {
      options.label = next;
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
};

const sha256File = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

const toRelative = (filePath) => path.relative(ROOT, filePath);

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const decodePngDataUrl = (dataUrl) => {
  const match = String(dataUrl || '').match(/^data:image\/png;base64,(.*)$/);
  if (!match) throw new Error('Invalid PNG data URL from canvas crop.');
  return Buffer.from(match[1], 'base64');
};

const decodeImageDataUrl = (dataUrl) => {
  const match = String(dataUrl || '').match(/^data:(image\/[^;]+);base64,(.*)$/);
  if (!match) throw new Error('Expected image data URL.');
  const mime = match[1];
  const extension = mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
  return {
    mime,
    extension,
    buffer: Buffer.from(match[2], 'base64'),
  };
};

const mediaTypeForFile = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
};

const readProjectExportTarget = (options) => {
  if (!fs.existsSync(options.projectExport)) {
    throw new Error(`Missing project export: ${options.projectExport}`);
  }
  if (!Number.isInteger(options.episodeIndex) || options.episodeIndex < 0) {
    throw new Error('--episode-index must be a non-negative integer');
  }
  if (!Number.isInteger(options.shotIndex) || options.shotIndex < 0) {
    throw new Error('--shot-index must be a non-negative integer');
  }

  const data = JSON.parse(fs.readFileSync(options.projectExport, 'utf8'));
  const episode = data?.stores?.episodes?.[options.episodeIndex];
  const shot = episode?.shots?.[options.shotIndex];
  const storyboardDataUrl = shot?.nineGrid?.imageUrl;
  if (!storyboardDataUrl) {
    throw new Error(`Missing nineGrid.imageUrl at episode ${options.episodeIndex}, shot ${options.shotIndex}`);
  }

  const character = episode?.scriptData?.characters?.[0];
  const officialPack = character?.casting?.officialPack || {};
  return {
    source: {
      kind: 'project-export',
      path: options.projectExport,
      episodeIndex: options.episodeIndex,
      shotIndex: options.shotIndex,
      exportedAt: data?.exportedAt,
      projectId: data?.stores?.seriesProjects?.[0]?.id,
      episodeId: episode?.id,
      shotId: shot?.id,
    },
    storyboardDataUrl,
    officialSourceDataUrl: officialPack.sourceImage || character?.casting?.sourceImage || '',
    officialTurnaroundDataUrl:
      officialPack.turnaroundSheetImage ||
      officialPack.turnaroundImage ||
      character?.turnaround?.imageUrl ||
      '',
    panels: shot?.nineGrid?.panels || [],
    prompt: shot?.nineGrid?.prompt || '',
    reviewStatus: shot?.nineGrid?.contractPolicy?.reviewStatus,
  };
};

const writeOptionalDataUrlImage = (outputDir, filenameBase, dataUrl) => {
  if (!dataUrl) return undefined;
  const decoded = decodeImageDataUrl(dataUrl);
  const filePath = path.join(outputDir, `${filenameBase}.${decoded.extension}`);
  fs.writeFileSync(filePath, decoded.buffer);
  return {
    path: toRelative(filePath),
    sha256: sha256File(filePath),
    mime: decoded.mime,
    bytes: decoded.buffer.length,
  };
};

const cropPanelsWithPlaywright = async ({ storyboard, cols, rows }) => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const imageUrl = `data:${mediaTypeForFile(storyboard)};base64,${fs.readFileSync(storyboard).toString('base64')}`;
    await page.setContent(`<!doctype html>
<html>
  <body>
    <img id="source" src="${imageUrl}">
    <canvas id="canvas"></canvas>
  </body>
</html>`);

    return await page.evaluate(async ({ cols: gridCols, rows: gridRows }) => {
      const image = document.getElementById('source');
      await new Promise((resolve, reject) => {
        if (image.complete && image.naturalWidth > 0) {
          resolve();
          return;
        }
        const timeout = setTimeout(() => reject(new Error('Storyboard image load timeout')), 15000);
        image.onload = () => {
          clearTimeout(timeout);
          resolve();
        };
        image.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('Storyboard image failed to load'));
        };
      });

      const width = image.naturalWidth;
      const height = image.naturalHeight;
      const panelWidth = Math.floor(width / gridCols);
      const panelHeight = Math.floor(height / gridRows);
      const canvas = document.getElementById('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = panelWidth;
      canvas.height = panelHeight;

      const panels = [];
      for (let row = 0; row < gridRows; row += 1) {
        for (let col = 0; col < gridCols; col += 1) {
          ctx.clearRect(0, 0, panelWidth, panelHeight);
          ctx.drawImage(
            image,
            col * panelWidth,
            row * panelHeight,
            panelWidth,
            panelHeight,
            0,
            0,
            panelWidth,
            panelHeight,
          );
          panels.push({
            index: panels.length + 1,
            row,
            col,
            width: panelWidth,
            height: panelHeight,
            dataUrl: canvas.toDataURL('image/png'),
          });
        }
      }

      return { width, height, panelWidth, panelHeight, panels };
    }, { cols, rows });
  } finally {
    await browser.close();
  }
};

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  if (!options.storyboard && !options.projectExport) {
    throw new Error('--storyboard or --project-export is required');
  }
  if (options.storyboard && options.projectExport) {
    throw new Error('Use only one of --storyboard or --project-export');
  }
  if (options.storyboard && !fs.existsSync(options.storyboard)) {
    throw new Error(`Missing storyboard: ${options.storyboard}`);
  }
  if (!Number.isInteger(options.cols) || options.cols <= 0) throw new Error('--cols must be a positive integer');
  if (!Number.isInteger(options.rows) || options.rows <= 0) throw new Error('--rows must be a positive integer');

  fs.mkdirSync(options.outputDir, { recursive: true });
  const targetStoryboard = path.join(options.outputDir, 'target-storyboard.png');
  const exportTarget = options.projectExport ? readProjectExportTarget(options) : undefined;
  if (exportTarget) {
    const decoded = decodeImageDataUrl(exportTarget.storyboardDataUrl);
    fs.writeFileSync(targetStoryboard, decoded.buffer);
  } else {
    fs.copyFileSync(options.storyboard, targetStoryboard);
  }
  const officialSource = exportTarget
    ? writeOptionalDataUrlImage(options.outputDir, 'official-source', exportTarget.officialSourceDataUrl)
    : undefined;
  const officialTurnaround = exportTarget
    ? writeOptionalDataUrlImage(options.outputDir, 'official-turnaround', exportTarget.officialTurnaroundDataUrl)
    : undefined;

  const crop = await cropPanelsWithPlaywright({
    storyboard: targetStoryboard,
    cols: options.cols,
    rows: options.rows,
  });
  const panels = [];
  for (const panel of crop.panels) {
    const filename = `target-panel-${String(panel.index).padStart(2, '0')}.png`;
    const panelPath = path.join(options.outputDir, filename);
    fs.writeFileSync(panelPath, decodePngDataUrl(panel.dataUrl));
    panels.push({
      index: panel.index,
      row: panel.row,
      col: panel.col,
      path: toRelative(panelPath),
      sha256: sha256File(panelPath),
      width: panel.width,
      height: panel.height,
    });
  }

  const manifest = {
    schemaVersion: 1,
    createdAt: new Date().toISOString(),
    sourceLabel: options.label,
    sourceStoryboard: options.storyboard ? {
      path: toRelative(options.storyboard),
      sha256: sha256File(options.storyboard),
    } : undefined,
    projectExport: exportTarget?.source ? {
      ...exportTarget.source,
      path: exportTarget.source.path,
      sha256: sha256File(exportTarget.source.path),
    } : undefined,
    sourcePrompt: exportTarget?.prompt,
    sourceReviewStatus: exportTarget?.reviewStatus,
    targetStoryboard: {
      path: toRelative(targetStoryboard),
      sha256: sha256File(targetStoryboard),
      width: crop.width,
      height: crop.height,
    },
    officialSource,
    officialTurnaround,
    grid: {
      cols: options.cols,
      rows: options.rows,
      panelWidth: crop.panelWidth,
      panelHeight: crop.panelHeight,
    },
    sourcePanels: exportTarget?.panels?.map((panel, index) => ({
      index: index + 1,
      shotSize: panel.shotSize,
      cameraAngle: panel.cameraAngle,
      description: panel.description,
    })),
    panels,
    acceptedVisualTraits: [
      'mint-green round fluffy plush creature',
      'large green eyes',
      'cream face patch',
      'pink cheeks and paws',
      'green triangular cheek marks',
      'white daisy hair accessory',
      'gold ear ring',
      'forest stream, mossy rock, wooden bridge storyboard composition',
    ],
    rejectedDriftPatterns: [
      'horns or long ears',
      'goat, deer, dog, cat, human, or generic mascot redesign',
      'body stretch or bipedal redesign when target is squat and round',
      'missing daisy, ear ring, pink paws, green cheek marks, or green eyes',
      'losing bridge, stream, mossy rock, or approved camera composition',
      'split-screen UI, collage, text, or watermark in the generated video',
    ],
  };
  writeJson(path.join(options.outputDir, 'target-manifest.json'), manifest);
  console.log(`target_pack: ${toRelative(options.outputDir)}`);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
