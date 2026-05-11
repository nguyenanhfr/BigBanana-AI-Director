import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();

const HELP = `Usage:
  node scripts/create-video-review-contact-sheet.mjs --run-dir <dir>
  node scripts/create-video-review-contact-sheet.mjs --manifest <review-frame-manifest.json> --output <contact-sheet.png>

Options:
  --run-dir <dir>      Research run directory. Reads review-frames/review-frame-manifest.json.
  --manifest <path>    Explicit review-frame-manifest.json path.
  --output <path>      Output PNG path. Defaults to <run-dir>/contact-sheet.png.
  --title <text>       Contact sheet title. Defaults to run directory name.
  --help              Show this help.
`;

const parseArgs = () => {
  const options = {
    runDir: '',
    manifest: '',
    output: '',
    title: '',
    help: false,
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--run-dir') {
      options.runDir = path.resolve(next);
      index += 1;
    } else if (arg === '--manifest') {
      options.manifest = path.resolve(next);
      index += 1;
    } else if (arg === '--output') {
      options.output = path.resolve(next);
      index += 1;
    } else if (arg === '--title') {
      options.title = next;
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
};

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const toRelative = (filePath) => path.relative(ROOT, filePath);

const escapeHtml = (value) => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;');

const resolvePaths = (options) => {
  const runDir = options.runDir || (options.manifest
    ? path.dirname(path.dirname(options.manifest))
    : '');
  const manifestPath = options.manifest || path.join(runDir, 'review-frames/review-frame-manifest.json');
  const outputPath = options.output || path.join(runDir, 'contact-sheet.png');
  const htmlPath = outputPath.replace(/\.png$/i, '.html');
  const title = options.title || path.basename(runDir || path.dirname(manifestPath));
  return { runDir, manifestPath, outputPath, htmlPath, title };
};

const renderHtml = ({ title, frames }) => {
  const frameCards = frames.map((frame) => {
    const framePath = path.resolve(ROOT, frame.path);
    const imageUrl = pathToFileURL(framePath).href;
    return `<figure>
  <img src="${imageUrl}" alt="${escapeHtml(frame.requestedTime || frame.index)}">
  <figcaption>${escapeHtml(frame.requestedTime || frame.index)} · ${escapeHtml(path.basename(frame.path))}</figcaption>
</figure>`;
  }).join('\n');

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    :root { color-scheme: dark; }
    body {
      margin: 0;
      background: #111;
      color: #f2f2f2;
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .sheet {
      width: 1600px;
      min-height: 420px;
      padding: 16px 12px 28px;
      box-sizing: border-box;
      background: #111;
    }
    h1 {
      margin: 0 0 12px;
      font-size: 22px;
      line-height: 1.25;
      letter-spacing: 0;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 8px;
    }
    figure {
      margin: 0;
      border: 1px solid #333;
      background: #202020;
      overflow: hidden;
    }
    img {
      display: block;
      width: 100%;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      background: #000;
    }
    figcaption {
      padding: 7px 8px;
      color: #d8d8d8;
      font-size: 12px;
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  </style>
</head>
<body>
  <main class="sheet">
    <h1>${escapeHtml(title)}</h1>
    <section class="grid">
${frameCards}
    </section>
  </main>
</body>
</html>
`;
};

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  const { manifestPath, outputPath, htmlPath, title } = resolvePaths(options);
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing review frame manifest: ${manifestPath}`);
  }

  const manifest = readJson(manifestPath);
  if (manifest.status !== 'completed' || !Array.isArray(manifest.frames) || manifest.frames.length === 0) {
    throw new Error(`Review frame manifest is not completed: ${manifestPath}`);
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(htmlPath, renderHtml({ title, frames: manifest.frames }));

  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 450 }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(htmlPath).href);
    await page.screenshot({ path: outputPath, fullPage: true });
  } finally {
    await browser.close();
  }

  writeJson(path.join(path.dirname(outputPath), 'contact-sheet-manifest.json'), {
    status: 'completed',
    createdAt: new Date().toISOString(),
    title,
    reviewFrameManifest: toRelative(manifestPath),
    html: toRelative(htmlPath),
    png: toRelative(outputPath),
    frameCount: manifest.frames.length,
  });
  console.log(`contact_sheet: ${toRelative(outputPath)}`);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
