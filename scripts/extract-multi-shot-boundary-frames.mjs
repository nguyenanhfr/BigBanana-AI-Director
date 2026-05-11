import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  ROOT,
  fileSummary,
  readJsonIfExists,
  resolvePath,
  toRelative,
  writeJson,
} from './research-image-utils.mjs';

const HELP = `Usage:
  node scripts/extract-multi-shot-boundary-frames.mjs --input <video.mp4> --output-dir <dir> --duration <seconds>

Options:
  --input <path>        Input W-path video file.
  --output-dir <dir>    Output directory for boundary frames.
  --duration <seconds>  Expected video duration. Defaults to 15.
  --shot-count <count>  Expected shot count. Defaults to 9.
  --dry-run             Print boundary plan without extracting frames.
  --help                Show this help.
`;

const parseArgs = () => {
  const options = {
    input: '',
    outputDir: '',
    duration: 15,
    shotCount: 9,
    dryRun: false,
    help: false,
  };
  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--input') {
      options.input = resolvePath(next);
      index += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = resolvePath(next);
      index += 1;
    } else if (arg === '--duration') {
      options.duration = Number(next);
      index += 1;
    } else if (arg === '--shot-count') {
      options.shotCount = Number(next);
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

const buildBoundaryTimes = (duration, shotCount) => {
  if (!Number.isFinite(duration) || duration <= 0) throw new Error('--duration must be > 0');
  if (!Number.isInteger(shotCount) || shotCount <= 0) throw new Error('--shot-count must be a positive integer');
  const step = duration / shotCount;
  const times = [];
  for (let index = 0; index <= shotCount; index += 1) {
    const raw = index === 0 ? 0.1 : index === shotCount ? duration - 0.1 : step * index;
    times.push(Number(Math.max(0, Math.min(duration - 0.05, raw)).toFixed(3)));
  }
  return times;
};

const main = () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }
  if (!options.input) throw new Error('--input is required');
  if (!options.outputDir) throw new Error('--output-dir is required');

  const boundaryTimes = buildBoundaryTimes(options.duration, options.shotCount);
  const reviewTimes = ['0.1', '25%', '50%', '75%', '95%'];
  const allTimes = [...new Set([...boundaryTimes.map(String), ...reviewTimes])];
  const summary = {
    status: options.dryRun ? 'dry-run' : 'planned',
    input: fileSummary(options.input),
    outputDir: toRelative(options.outputDir),
    duration: options.duration,
    shotCount: options.shotCount,
    boundaryTimes: boundaryTimes.map(String),
    reviewTimes,
    times: allTimes,
  };

  if (options.dryRun) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    return;
  }

  fs.mkdirSync(options.outputDir, { recursive: true });
  if (!fs.existsSync(options.input)) {
    const payload = {
      ...summary,
      status: 'blocked',
      blockedReason: `Missing input video: ${toRelative(options.input)}`,
    };
    writeJson(path.join(options.outputDir, 'multi-shot-boundary-frame-manifest.json'), payload);
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }

  const result = spawnSync(process.execPath, [
    path.join(ROOT, 'scripts/extract-video-review-frames.mjs'),
    '--input',
    options.input,
    '--output-dir',
    options.outputDir,
    '--times',
    allTimes.join(','),
  ], {
    cwd: ROOT,
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    const payload = {
      ...summary,
      status: 'blocked',
      blockedReason: result.stderr || result.stdout || 'boundary frame extraction failed',
    };
    writeJson(path.join(options.outputDir, 'multi-shot-boundary-frame-manifest.json'), payload);
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }

  const reviewManifest = readJsonIfExists(path.join(options.outputDir, 'review-frame-manifest.json'));
  const payload = {
    ...summary,
    status: 'completed',
    createdAt: new Date().toISOString(),
    extractorManifest: reviewManifest,
  };
  writeJson(path.join(options.outputDir, 'multi-shot-boundary-frame-manifest.json'), payload);
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
};

main();
