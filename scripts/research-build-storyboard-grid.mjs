import fs from 'node:fs';
import path from 'node:path';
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
  'docs/plans/video-generation-official-pack-continuity/storyboard-grid-matrix-v1.json',
);
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/video-generation-official-pack-continuity/artifacts-keyframe-pivot/phase-alpha/storyboard-grid-v1',
);

const HELP = `Usage:
  node scripts/research-build-storyboard-grid.mjs --dry-run
  node scripts/research-build-storyboard-grid.mjs --allow-provider-calls

Options:
  --matrix <path>       Storyboard grid matrix JSON.
  --output-dir <dir>    Output directory for Layer B-W artifacts.
  --run-id <id>         Run only a single matrix run. Can be repeated.
  --dry-run             Validate and print run plan without calling provider.
  --allow-provider-calls
                        Override matrix research lock after Phase alpha-run gate.
  --fail-fast           Stop after the first failed run.
  --help                Show this help.
`;

const parseArgs = () => commonParseArgs({
  matrix: DEFAULT_MATRIX,
  outputDir: DEFAULT_OUTPUT_DIR,
  extraArgHandlers: {},
});

const outputPathForRun = (run, outputDir) =>
  path.join(outputDir, path.basename(resolvePath(run.outputPath || `${run.id}.png`)));

const buildPlan = (matrix, run, outputDir, layerGate) => {
  const referenceFiles = (run.referenceAssets || []).map((asset) => resolveResearchAsset(matrix, asset));
  const missingFiles = referenceFiles.filter((file) => !fs.existsSync(file));
  const blockedReasons = [
    ...(layerGate.status === 'blocked' ? [layerGate.reason] : []),
    ...(missingFiles.length > 0 ? [`Missing reference files: ${missingFiles.map(toRelative).join(', ')}`] : []),
  ];
  return {
    id: run.id,
    status: blockedReasons.length > 0 ? 'blocked' : 'ready',
    model: run.model || matrix.providerPolicy?.primaryImageModel,
    prompt: run.prompt,
    outputPath: outputPathForRun(run, outputDir),
    manifestPath: path.join(outputDir, path.basename(resolvePath(run.manifestPath || `${run.id}-manifest.json`))),
    referenceFiles,
    missingFiles,
    blockedReasons,
  };
};

const summarizePlan = (plan) => ({
  id: plan.id,
  status: plan.status,
  model: plan.model,
  outputPath: toRelative(plan.outputPath),
  manifestPath: toRelative(plan.manifestPath),
  promptLength: Array.from(plan.prompt || '').length,
  referenceAssets: plan.referenceFiles.map(fileSummary),
  missingFiles: plan.missingFiles.map(toRelative),
  blockedReasons: plan.blockedReasons,
});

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
  const selectedRuns = requestedRunIds.size > 0
    ? matrix.runs.filter((run) => requestedRunIds.has(run.id))
    : matrix.runs;
  const plans = selectedRuns.map((run) => buildPlan(matrix, run, options.outputDir, layerGate));
  const providerCallsDisabled = options.dryRun ||
    (matrix.providerPolicy?.realProviderCallsAllowed === false && !options.allowProviderCalls);
  const summary = {
    status: options.dryRun ? 'dry-run' : 'planned',
    layer: matrix.layer || 'B-W',
    layerGate,
    createdAt: new Date().toISOString(),
    matrix: toRelative(options.matrix),
    outputDir: toRelative(options.outputDir),
    providerCallsDisabled,
    runCount: plans.length,
    runs: plans.map(summarizePlan),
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
  for (const plan of plans) {
    if (plan.blockedReasons.length > 0) {
      results.push({ id: plan.id, status: 'blocked', reason: plan.blockedReasons.join('; ') });
      if (options.failFast) break;
      continue;
    }
    try {
      const result = await requestOpenAiImage({
        apiBase,
        apiKey,
        model: plan.model,
        prompt: plan.prompt,
        referenceFiles: plan.referenceFiles,
        outputPath: plan.outputPath,
        size: '2048x2048',
        responsePath: path.join(options.outputDir, `${plan.id}-response.json`),
      });
      writeJson(plan.manifestPath, {
        status: 'generated_pending_human_review',
        runId: plan.id,
        createdAt: new Date().toISOString(),
        model: plan.model,
        promptLength: Array.from(plan.prompt).length,
        references: plan.referenceFiles.map(fileSummary),
        artifact: result.artifact,
      });
      results.push({ id: plan.id, status: 'generated_pending_human_review', artifact: result.artifact });
    } catch (error) {
      results.push({ id: plan.id, status: 'failed', reason: error?.message || String(error) });
      if (options.failFast) break;
    }
  }

  writeJson(path.join(options.outputDir, 'storyboard-grid-run-results.json'), {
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

