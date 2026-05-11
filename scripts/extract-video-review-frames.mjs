import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const ROOT = process.cwd();

const HELP = `Usage:
  node scripts/extract-video-review-frames.mjs --input <video.mp4> --output-dir <dir>

Options:
  --input <path>       Input video file.
  --output-dir <dir>   Directory where thumbs/ and review-frame-manifest.json will be written.
  --times <list>       Comma-separated times. Supports seconds and percentages. Default: 0.1,25%,50%,75%,95%.
  --duration <seconds> Override video duration when local metadata tools cannot read provider MP4s.
  --help              Show this help.
`;

const parseArgs = () => {
  const options = {
    input: '',
    outputDir: '',
    times: ['0.1', '25%', '50%', '75%', '95%'],
    duration: undefined,
    help: false,
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--input') {
      options.input = path.resolve(next);
      index += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      index += 1;
    } else if (arg === '--times') {
      options.times = next.split(',').map((item) => item.trim()).filter(Boolean);
      index += 1;
    } else if (arg === '--duration') {
      options.duration = Number(next);
      if (!Number.isFinite(options.duration) || options.duration <= 0) {
        throw new Error('--duration must be a positive number.');
      }
      index += 1;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
};

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const sha256File = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

const toRelative = (filePath) => path.relative(ROOT, filePath);

const commandExists = (command) => {
  const result = spawnSync('sh', ['-lc', `command -v ${command}`], { stdio: 'ignore' });
  return result.status === 0;
};

const readDurationSeconds = (input) => {
  const result = spawnSync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    input,
  ], { encoding: 'utf8' });

  if (result.status !== 0) {
    throw new Error(result.stderr || 'ffprobe failed to read video duration.');
  }

  const duration = Number(result.stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Invalid video duration: ${result.stdout.trim()}`);
  }
  return duration;
};

const readDurationSecondsWithMdls = (input) => {
  const result = spawnSync('mdls', ['-raw', '-name', 'kMDItemDurationSeconds', input], {
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || 'mdls failed to read video duration.');
  }
  const duration = Number(result.stdout.trim());
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error(`Invalid mdls video duration: ${result.stdout.trim()}`);
  }
  return duration;
};

const resolveTime = (token, duration) => {
  if (token.endsWith('%')) {
    const percent = Number(token.slice(0, -1));
    if (!Number.isFinite(percent)) throw new Error(`Invalid percentage time: ${token}`);
    const clamped = Math.min(99, Math.max(0, percent));
    return duration * (clamped / 100);
  }
  const seconds = Number(token);
  if (!Number.isFinite(seconds) || seconds < 0) throw new Error(`Invalid second time: ${token}`);
  return Math.min(Math.max(seconds, 0), Math.max(0, duration - 0.05));
};

const writeBlockedManifest = (outputDir, input, reason) => {
  writeJson(path.join(outputDir, 'review-frame-manifest.json'), {
    status: 'blocked',
    createdAt: new Date().toISOString(),
    input: input ? {
      path: toRelative(input),
      exists: fs.existsSync(input),
      sha256: fs.existsSync(input) ? sha256File(input) : undefined,
    } : undefined,
    blockedReason: reason,
  });
};

const decodeDataUrl = (dataUrl) => {
  const match = String(dataUrl || '').match(/^data:image\/png;base64,(.*)$/);
  if (!match) throw new Error('Invalid canvas PNG data URL.');
  return Buffer.from(match[1], 'base64');
};

const extractWithPlaywright = async (options) => {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const videoUrl = `file://${options.input}`;
    await page.setContent(`<!doctype html>
<html>
  <body style="margin:0;background:#000">
    <video id="video" crossorigin="anonymous" muted playsinline preload="auto" src="${videoUrl}"></video>
    <canvas id="canvas"></canvas>
  </body>
</html>`);
    const duration = await page.evaluate(async () => {
      const video = document.getElementById('video');
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Video metadata timeout')), 15000);
        video.onloadedmetadata = () => {
          clearTimeout(timeout);
          resolve();
        };
        video.onerror = () => {
          clearTimeout(timeout);
          reject(new Error('Video metadata failed to load'));
        };
        video.load();
      });
      return video.duration;
    });

    if (!Number.isFinite(duration) || duration <= 0) {
      throw new Error(`Invalid browser video duration: ${duration}`);
    }

    const thumbsDir = path.join(options.outputDir, 'thumbs');
    fs.mkdirSync(thumbsDir, { recursive: true });
    const frames = [];

    for (let index = 0; index < options.times.length; index += 1) {
      const token = options.times[index];
      const seconds = resolveTime(token, duration);
      const dataUrl = await page.evaluate(async ({ seconds: seekSeconds }) => {
        const video = document.getElementById('video');
        const canvas = document.getElementById('canvas');
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('Video seek timeout')), 15000);
          video.onseeked = () => {
            clearTimeout(timeout);
            resolve();
          };
          video.onerror = () => {
            clearTimeout(timeout);
            reject(new Error('Video seek failed'));
          };
          video.currentTime = seekSeconds;
        });
        canvas.width = video.videoWidth || 1280;
        canvas.height = video.videoHeight || 720;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png');
      }, { seconds });

      const filename = `frame-${String(index + 1).padStart(2, '0')}-${token.replace('%', 'pct')}.png`;
      const output = path.join(thumbsDir, filename);
      fs.writeFileSync(output, decodeDataUrl(dataUrl));
      frames.push({
        index: index + 1,
        requestedTime: token,
        resolvedSeconds: Number(seconds.toFixed(3)),
        path: toRelative(output),
        sha256: sha256File(output),
      });
    }

    writeJson(path.join(options.outputDir, 'review-frame-manifest.json'), {
      status: 'completed',
      extractor: 'playwright-canvas',
      createdAt: new Date().toISOString(),
      input: {
        path: toRelative(options.input),
        sha256: sha256File(options.input),
      },
      durationSeconds: Number(duration.toFixed(3)),
      frames,
    });
    console.log(`review_frames: ${toRelative(options.outputDir)}`);
  } finally {
    await browser.close();
  }
};

const extractWithAvconvertQuickLook = (options) => {
  const duration = options.duration || readDurationSecondsWithMdls(options.input);
  const clipsDir = path.join(options.outputDir, 'clips');
  const thumbsDir = path.join(options.outputDir, 'thumbs');
  fs.mkdirSync(clipsDir, { recursive: true });
  fs.mkdirSync(thumbsDir, { recursive: true });

  const frames = [];
  options.times.forEach((token, index) => {
    const seconds = resolveTime(token, duration);
    const safeToken = token.replace('%', 'pct');
    const clipPath = path.join(clipsDir, `clip-${String(index + 1).padStart(2, '0')}-${safeToken}.mp4`);
    const framePath = path.join(thumbsDir, `frame-${String(index + 1).padStart(2, '0')}-${safeToken}.png`);

    const convertResult = spawnSync('avconvert', [
      '--source',
      options.input,
      '--preset',
      'Preset1280x720',
      '--output',
      clipPath,
      '--replace',
      '--start',
      seconds.toFixed(3),
      '--duration',
      '0.2',
      '--disableMetadataFilter',
    ], { encoding: 'utf8' });
    if (convertResult.status !== 0) {
      throw new Error(convertResult.stderr || convertResult.stdout || `avconvert failed at ${token}`);
    }

    const quickLookResult = spawnSync('qlmanage', [
      '-t',
      '-s',
      '1280',
      '-o',
      thumbsDir,
      clipPath,
    ], { encoding: 'utf8' });
    if (quickLookResult.status !== 0) {
      throw new Error(quickLookResult.stderr || quickLookResult.stdout || `qlmanage failed at ${token}`);
    }

    const quickLookPath = path.join(thumbsDir, `${path.basename(clipPath)}.png`);
    if (!fs.existsSync(quickLookPath)) {
      throw new Error(`Quick Look did not create thumbnail: ${quickLookPath}`);
    }
    fs.renameSync(quickLookPath, framePath);

    frames.push({
      index: index + 1,
      requestedTime: token,
      resolvedSeconds: Number(seconds.toFixed(3)),
      path: toRelative(framePath),
      sha256: sha256File(framePath),
      clipPath: toRelative(clipPath),
    });
  });

  writeJson(path.join(options.outputDir, 'review-frame-manifest.json'), {
    status: 'completed',
    extractor: 'avconvert-quicklook',
    createdAt: new Date().toISOString(),
    input: {
      path: toRelative(options.input),
      sha256: sha256File(options.input),
    },
    durationSeconds: Number(duration.toFixed(3)),
    durationSource: options.duration ? 'cli-override' : 'mdls',
    frames,
  });

  console.log(`review_frames: ${toRelative(options.outputDir)}`);
};

const extractWithFfmpeg = (options) => {
  const duration = options.duration || readDurationSeconds(options.input);
  const thumbsDir = path.join(options.outputDir, 'thumbs');
  fs.mkdirSync(thumbsDir, { recursive: true });

  const frames = [];
  options.times.forEach((token, index) => {
    const seconds = resolveTime(token, duration);
    const filename = `frame-${String(index + 1).padStart(2, '0')}-${token.replace('%', 'pct')}.png`;
    const output = path.join(thumbsDir, filename);
    const result = spawnSync('ffmpeg', [
      '-y',
      '-ss',
      seconds.toFixed(3),
      '-i',
      options.input,
      '-frames:v',
      '1',
      output,
    ], { encoding: 'utf8' });

    if (result.status !== 0) {
      throw new Error(result.stderr || `ffmpeg failed at ${token}`);
    }

    frames.push({
      index: index + 1,
      requestedTime: token,
      resolvedSeconds: Number(seconds.toFixed(3)),
      path: toRelative(output),
      sha256: sha256File(output),
    });
  });

  writeJson(path.join(options.outputDir, 'review-frame-manifest.json'), {
    status: 'completed',
    extractor: 'ffmpeg',
    createdAt: new Date().toISOString(),
    input: {
      path: toRelative(options.input),
      sha256: sha256File(options.input),
    },
    durationSeconds: Number(duration.toFixed(3)),
    durationSource: options.duration ? 'cli-override' : 'ffprobe',
    frames,
  });

  console.log(`review_frames: ${toRelative(options.outputDir)}`);
};

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }
  if (!options.input) throw new Error('--input is required');
  if (!options.outputDir) throw new Error('--output-dir is required');

  fs.mkdirSync(options.outputDir, { recursive: true });

  if (!fs.existsSync(options.input)) {
    writeBlockedManifest(options.outputDir, options.input, `Missing input video: ${options.input}`);
    throw new Error(`Missing input video: ${options.input}`);
  }

  if (commandExists('ffmpeg') && commandExists('ffprobe')) {
    extractWithFfmpeg(options);
    return;
  }

  if (commandExists('avconvert') && commandExists('qlmanage') && commandExists('mdls')) {
    extractWithAvconvertQuickLook(options);
    return;
  }

  try {
    await extractWithPlaywright(options);
  } catch (error) {
    const reason = `Frame extraction requires ffmpeg/ffprobe or working Playwright video canvas fallback. ${error?.message || String(error)}`;
    writeBlockedManifest(options.outputDir, options.input, reason);
    throw new Error(reason);
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
