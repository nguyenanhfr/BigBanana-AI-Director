import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import {
  ROOT,
  commonParseArgs,
  fileSummary,
  loadDotEnv,
  readJson,
  readLayerGate,
  requestOpenAiImage,
  resolveApiKey,
  resolvePath,
  resolveResearchAsset,
  toRelative,
  writeJson,
} from './research-image-utils.mjs';

const DEFAULT_MATRIX = path.join(
  ROOT,
  'docs/plans/video-generation-official-pack-continuity/keyframe-pair-matrix-v1.json',
);
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/keyframe-pairs',
);

const HELP = `Usage:
  node scripts/research-build-keyframe-pair.mjs --dry-run
  node scripts/research-build-keyframe-pair.mjs --allow-provider-calls

Options:
  --matrix <path>       Keyframe pair matrix JSON.
  --output-dir <dir>    Output directory for Layer B-Y keyframe pairs.
  --run-id <shot-id>    Run only a single shot. Can be repeated.
  --dry-run             Validate and print run plan without calling provider.
  --allow-provider-calls
                        Override matrix research lock after Phase alpha-run gate.
  --fail-fast           Stop after the first failed shot.
  --help                Show this help.
`;

const parseArgs = () => commonParseArgs({
  matrix: DEFAULT_MATRIX,
  outputDir: DEFAULT_OUTPUT_DIR,
  extraArgHandlers: {},
});

const buildShotPlan = (matrix, shot, outputDir, layerGate) => {
  const shotDir = path.join(outputDir, shot.shotId);
  const referenceFiles = (shot.referenceAssets || []).map((asset) => resolveResearchAsset(matrix, asset));
  const missingFiles = referenceFiles.filter((file) => !fs.existsSync(file));
  const blockedReasons = [
    ...(layerGate.status === 'blocked' ? [layerGate.reason] : []),
    ...(missingFiles.length > 0 ? [`Missing reference files: ${missingFiles.map(toRelative).join(', ')}`] : []),
  ];
  return {
    shotId: shot.shotId,
    status: blockedReasons.length > 0 ? 'blocked' : 'ready',
    model: shot.model || matrix.providerPolicy?.primaryImageModel,
    outputDir: shotDir,
    manifestPath: path.join(shotDir, 'keyframe-manifest.json'),
    contactSheetPath: path.join(shotDir, 'contact-sheet.png'),
    referenceFiles,
    missingFiles,
    blockedReasons,
    requests: [
      {
        frame: 'start',
        prompt: shot.startFramePrompt,
        outputPath: path.join(shotDir, 'start.png'),
      },
      {
        frame: 'end',
        prompt: shot.endFramePrompt,
        outputPath: path.join(shotDir, 'end.png'),
      },
    ],
  };
};

const summarizeShot = (shot) => ({
  shotId: shot.shotId,
  status: shot.status,
  model: shot.model,
  outputDir: toRelative(shot.outputDir),
  manifestPath: toRelative(shot.manifestPath),
  contactSheetPath: toRelative(shot.contactSheetPath),
  referenceAssets: shot.referenceFiles.map(fileSummary),
  missingFiles: shot.missingFiles.map(toRelative),
  blockedReasons: shot.blockedReasons,
  requests: shot.requests.map((request) => ({
    frame: request.frame,
    outputPath: toRelative(request.outputPath),
    promptLength: Array.from(request.prompt || '').length,
  })),
});

const createContactSheet = (shot) => {
  const result = spawnSync(process.execPath, [
    path.join(ROOT, 'scripts/create-keyframe-pair-contact-sheet.mjs'),
    '--start-frame',
    shot.requests[0].outputPath,
    '--end-frame',
    shot.requests[1].outputPath,
    '--output',
    shot.contactSheetPath,
  ], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    return {
      status: 'blocked',
      reason: result.stderr || result.stdout || 'contact sheet generation failed',
    };
  }
  return JSON.parse(result.stdout);
};

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  const matrix = readJson(options.matrix);
  const layerGate = matrix.requiresLayerA
    ? readLayerGate(matrix.layerAVerdictPath, 'Layer A')
    : { status: 'pass' };
  const requestedRunIds = new Set(options.runIds);
  const selectedShots = requestedRunIds.size > 0
    ? matrix.shots.filter((shot) => requestedRunIds.has(shot.shotId))
    : matrix.shots;
  const shotPlans = selectedShots.map((shot) => buildShotPlan(matrix, shot, options.outputDir, layerGate));
  const providerCallsDisabled = options.dryRun ||
    (matrix.providerPolicy?.realProviderCallsAllowed === false && !options.allowProviderCalls);
  const summary = {
    status: options.dryRun ? 'dry-run' : 'planned',
    layer: matrix.layer || 'B-Y',
    layerGate,
    createdAt: new Date().toISOString(),
    matrix: toRelative(options.matrix),
    outputDir: toRelative(options.outputDir),
    providerCallsDisabled,
    shotCount: shotPlans.length,
    shots: shotPlans.map(summarizeShot),
  };

  if (options.dryRun) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    return;
  }

  fs.mkdirSync(options.outputDir, { recursive: true });
  if (providerCallsDisabled || layerGate.status === 'blocked') {
    writeJson(path.join(options.outputDir, 'blocked-run.json'), {
      ...summary,
      status: 'blocked',
      blockedReason: providerCallsDisabled
        ? 'Real provider calls are disabled. Pass --allow-provider-calls only after Phase alpha-run gate.'
        : layerGate.reason,
    });
    process.stdout.write(`${JSON.stringify({ ...summary, status: 'blocked' }, null, 2)}\n`);
    return;
  }

  loadDotEnv();
  const apiBase = (process.env.VITE_NEW_API_ENDPOINT || process.env.NEW_API_ENDPOINT || 'https://rebuild.xima.ai').replace(/\/+$/, '');
  const apiKey = resolveApiKey(apiBase);
  if (!apiKey) throw new Error('Missing XIMA_API_KEY/API_KEY/ANTSK_API_KEY in .env');

  const results = [];
  for (const shot of shotPlans) {
    fs.mkdirSync(shot.outputDir, { recursive: true });
    if (shot.blockedReasons.length > 0) {
      results.push({ shotId: shot.shotId, status: 'blocked', reason: shot.blockedReasons.join('; ') });
      if (options.failFast) break;
      continue;
    }

    const frameResults = [];
    for (const request of shot.requests) {
      try {
        const result = await requestOpenAiImage({
          apiBase,
          apiKey,
          model: shot.model,
          prompt: request.prompt,
          referenceFiles: shot.referenceFiles,
          outputPath: request.outputPath,
          responsePath: path.join(shot.outputDir, `${request.frame}-response.json`),
        });
        frameResults.push({
          frame: request.frame,
          status: 'generated_pending_human_review',
          artifact: result.artifact,
        });
      } catch (error) {
        frameResults.push({ frame: request.frame, status: 'failed', reason: error?.message || String(error) });
        if (options.failFast) break;
      }
    }

    const contactSheet = frameResults.every((result) => result.status === 'generated_pending_human_review')
      ? createContactSheet(shot)
      : { status: 'blocked', reason: 'Not all keyframes were generated.' };
    writeJson(shot.manifestPath, {
      status: frameResults.every((result) => result.status === 'generated_pending_human_review')
        ? 'generated_pending_human_review'
        : 'failed',
      shotId: shot.shotId,
      createdAt: new Date().toISOString(),
      model: shot.model,
      references: shot.referenceFiles.map(fileSummary),
      frames: frameResults,
      contactSheet,
    });
    results.push({ shotId: shot.shotId, status: 'completed', frames: frameResults, contactSheet });
  }

  writeJson(path.join(options.outputDir, 'keyframe-pair-run-results.json'), {
    ...summary,
    status: 'completed',
    apiBase,
    results,
  });
  process.stdout.write(`${JSON.stringify({ status: 'completed', results }, null, 2)}\n`);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

