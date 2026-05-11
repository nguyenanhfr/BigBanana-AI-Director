import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  ROOT,
  fileSummary,
  resolvePath,
  toRelative,
  writeJson,
} from './research-image-utils.mjs';

const HELP = `Usage:
  node scripts/create-keyframe-pair-contact-sheet.mjs --start-frame <path> --end-frame <path> --output <path>

Options:
  --start-frame <path>   Start frame image.
  --end-frame <path>     End frame image.
  --output <path>        PNG contact sheet output path.
  --dry-run              Validate inputs and print plan.
  --help                 Show this help.
`;

const parseArgs = () => {
  const options = {
    startFrame: '',
    endFrame: '',
    output: '',
    dryRun: false,
    help: false,
  };
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--start-frame') {
      options.startFrame = resolvePath(next);
      index += 1;
    } else if (arg === '--end-frame') {
      options.endFrame = resolvePath(next);
      index += 1;
    } else if (arg === '--output') {
      options.output = resolvePath(next);
      index += 1;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
};

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }
  if (!options.startFrame) throw new Error('--start-frame is required');
  if (!options.endFrame) throw new Error('--end-frame is required');
  if (!options.output) throw new Error('--output is required');

  const missing = [options.startFrame, options.endFrame].filter((file) => !fs.existsSync(file));
  const summary = {
    status: options.dryRun ? 'dry-run' : 'planned',
    startFrame: fileSummary(options.startFrame),
    endFrame: fileSummary(options.endFrame),
    output: toRelative(options.output),
    missingFiles: missing.map(toRelative),
  };
  if (options.dryRun) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    return;
  }
  if (missing.length > 0) {
    writeJson(path.join(path.dirname(options.output), 'contact-sheet-manifest.json'), {
      ...summary,
      status: 'blocked',
      blockedReason: `Missing frame files: ${missing.map(toRelative).join(', ')}`,
    });
    process.stdout.write(`${JSON.stringify({ ...summary, status: 'blocked' }, null, 2)}\n`);
    return;
  }

  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <style>
      body { margin: 0; background: #111; color: #f5f5f5; font-family: Inter, Arial, sans-serif; }
      .sheet { box-sizing: border-box; width: 1600px; height: 900px; padding: 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 32px; }
      figure { margin: 0; display: flex; flex-direction: column; gap: 16px; min-width: 0; }
      img { width: 100%; height: 760px; object-fit: contain; background: #050505; border: 1px solid #333; }
      figcaption { font-size: 28px; line-height: 1.2; }
    </style>
  </head>
  <body>
    <main class="sheet">
      <figure><img src="${pathToFileURL(options.startFrame).href}"><figcaption>start frame</figcaption></figure>
      <figure><img src="${pathToFileURL(options.endFrame).href}"><figcaption>end frame</figcaption></figure>
    </main>
  </body>
</html>`);
    fs.mkdirSync(path.dirname(options.output), { recursive: true });
    await page.screenshot({ path: options.output, type: 'png', clip: { x: 0, y: 0, width: 1600, height: 900 } });
  } finally {
    await browser.close();
  }

  const payload = {
    status: 'completed',
    createdAt: new Date().toISOString(),
    startFrame: fileSummary(options.startFrame),
    endFrame: fileSummary(options.endFrame),
    artifact: fileSummary(options.output),
  };
  writeJson(path.join(path.dirname(options.output), 'contact-sheet-manifest.json'), payload);
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

