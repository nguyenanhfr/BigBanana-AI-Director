import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const TASK_PATH = '/contents/generations/tasks';
const DEFAULT_MODEL = 'doubao-seedance-2-0-260128';
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/seedance-official-video-continuity/artifacts/runs-v1',
);

const HELP = `Usage:
  node scripts/research-seedance-official-video.mjs --dry-run --run-id y-same-frame --first-frame <png> --last-frame <png>
  node scripts/research-seedance-official-video.mjs --run-id w-storyboard --storyboard <png> --api-base <base>

Options:
  --run-id <id>       Run id. Supported: y-same-frame, y-panel08-to09, w-storyboard, or a custom id.
  --output-dir <dir>  Output directory. Defaults to docs/plans/seedance-official-video-continuity/artifacts/runs-v1.
  --api-base <url>    Official API base URL ending before /contents/generations/tasks.
  --model <id>        Model id. Defaults to doubao-seedance-2-0-260128.
  --first-frame <png> First frame image for Y runs.
  --last-frame <png>  Last frame image for Y runs.
  --storyboard <png>  Storyboard grid image for W run.
  --duration <n>      Duration seconds. Defaults to 5 for Y runs and 15 for W runs.
  --resolution <val>  Output resolution. Defaults to 720p.
  --ratio <val>       Output ratio. Defaults to adaptive.
  --seed <n>          Optional seed.
  --camera-fixed      Set camera_fixed=true.
  --return-last-frame Set return_last_frame=true.
  --dry-run           Print sanitized request summary without provider calls.
  --help              Show this help.

Secrets:
  Set SEEDANCE_OFFICIAL_API_KEY only at runtime. It is never written to manifests.
`;

const parseArgs = () => {
  const options = {
    runId: '',
    outputDir: DEFAULT_OUTPUT_DIR,
    apiBase: process.env.SEEDANCE_OFFICIAL_API_BASE || '',
    model: DEFAULT_MODEL,
    firstFrame: '',
    lastFrame: '',
    storyboard: '',
    duration: undefined,
    resolution: '720p',
    ratio: 'adaptive',
    seed: undefined,
    cameraFixed: false,
    returnLastFrame: false,
    dryRun: false,
    help: false,
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--run-id') {
      options.runId = next;
      index += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      index += 1;
    } else if (arg === '--api-base') {
      options.apiBase = next;
      index += 1;
    } else if (arg === '--model') {
      options.model = next;
      index += 1;
    } else if (arg === '--first-frame') {
      options.firstFrame = path.resolve(next);
      index += 1;
    } else if (arg === '--last-frame') {
      options.lastFrame = path.resolve(next);
      index += 1;
    } else if (arg === '--storyboard') {
      options.storyboard = path.resolve(next);
      index += 1;
    } else if (arg === '--duration') {
      options.duration = Number(next);
      if (!Number.isFinite(options.duration) || options.duration <= 0) {
        throw new Error('--duration must be a positive number.');
      }
      index += 1;
    } else if (arg === '--resolution') {
      options.resolution = next;
      index += 1;
    } else if (arg === '--ratio') {
      options.ratio = next;
      index += 1;
    } else if (arg === '--seed') {
      options.seed = Number(next);
      if (!Number.isFinite(options.seed)) throw new Error('--seed must be a number.');
      index += 1;
    } else if (arg === '--camera-fixed') {
      options.cameraFixed = true;
    } else if (arg === '--return-last-frame') {
      options.returnLastFrame = true;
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

const toRelative = (filePath) => path.relative(ROOT, filePath);

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const sha256File = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

const mediaTypeForFile = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
};

const imageToDataUrl = (filePath) =>
  `data:${mediaTypeForFile(filePath)};base64,${fs.readFileSync(filePath).toString('base64')}`;

const normalizeApiBase = (apiBase) => String(apiBase || '').replace(/\/+$/, '');

const endpointFor = (apiBase) => `${normalizeApiBase(apiBase)}${TASK_PATH}`;
const redactedEndpoint = () => '<seedance-official-task-endpoint>';
const redactedDownloadUrl = () => '<download-url:redacted>';

const defaultPromptForRun = (entry) => {
  if (entry === 'storyboard_reference') {
    return [
      'Use the supplied 3x3 storyboard image as a temporal plan.',
      'Read the cells left-to-right and top-to-bottom, one cell per shot, with smooth transitions.',
      'The output must be a normal full-screen video, not a collage, not a split-screen grid, and not UI panels.',
      'Preserve Xiaoshou as the exact same mint-green round fluffy plush character with large green eyes, cream face patch, pink cheeks and paws, green cheek marks, white daisy hair accessory, and gold ear ring.',
      'Preserve the forest stream, mossy rock, and wooden bridge scene.',
      'If motion would change identity, reduce motion.',
    ].join(' ');
  }

  return [
    'Use first_frame as the exact starting frame and last_frame as the exact ending frame.',
    'Preserve Xiaoshou as the exact same mint-green round fluffy plush character with large green eyes, cream face patch, pink cheeks and paws, green cheek marks, white daisy hair accessory, gold ear ring, same face structure, same body proportions, same soft plush material, and same forest bridge stream scene.',
    'Motion must be tiny, slow, and identity-preserving.',
    'Do not redesign Xiaoshou into a generic plush doll, rabbit, cat, dog, deer, goat, human, or different mascot.',
  ].join(' ');
};

const inferEntry = (options) => {
  if (options.storyboard || options.runId.toLowerCase().includes('storyboard')) {
    return 'storyboard_reference';
  }
  return 'first_last_frame';
};

const validateInputs = (options, entry) => {
  const missing = [];
  if (!options.runId) missing.push('--run-id');
  if (!options.apiBase) missing.push('--api-base or SEEDANCE_OFFICIAL_API_BASE');
  if (entry === 'storyboard_reference') {
    if (!options.storyboard) missing.push('--storyboard');
  } else {
    if (!options.firstFrame) missing.push('--first-frame');
    if (!options.lastFrame) missing.push('--last-frame');
  }
  if (missing.length > 0) {
    throw new Error(`Missing required options: ${missing.join(', ')}`);
  }

  const files = entry === 'storyboard_reference'
    ? [options.storyboard]
    : [options.firstFrame, options.lastFrame];
  const missingFiles = files.filter((filePath) => !fs.existsSync(filePath));
  if (missingFiles.length > 0) {
    throw new Error(`Missing input files: ${missingFiles.map(toRelative).join(', ')}`);
  }
};

const contentSummary = (content, redactImages) => content.map((item) => {
  if (item.type !== 'image_url') return item;
  return {
    ...item,
    image_url: {
      url: redactImages ? '<data-url:redacted>' : item.image_url.url,
    },
  };
});

const buildPlan = (options) => {
  const entry = inferEntry(options);
  validateInputs(options, entry);

  const duration = options.duration || (entry === 'storyboard_reference' ? 15 : 5);
  const prompt = defaultPromptForRun(entry);
  const content = [
    {
      type: 'text',
      text: prompt,
    },
  ];
  const imageInputs = [];

  if (entry === 'storyboard_reference') {
    imageInputs.push({
      role: 'reference_image',
      path: options.storyboard,
      sha256: sha256File(options.storyboard),
    });
    content.push({
      type: 'image_url',
      image_url: {
        url: imageToDataUrl(options.storyboard),
      },
      role: 'reference_image',
    });
  } else {
    imageInputs.push(
      {
        role: 'first_frame',
        path: options.firstFrame,
        sha256: sha256File(options.firstFrame),
      },
      {
        role: 'last_frame',
        path: options.lastFrame,
        sha256: sha256File(options.lastFrame),
      },
    );
    content.push(
      {
        type: 'image_url',
        image_url: {
          url: imageToDataUrl(options.firstFrame),
        },
        role: 'first_frame',
      },
      {
        type: 'image_url',
        image_url: {
          url: imageToDataUrl(options.lastFrame),
        },
        role: 'last_frame',
      },
    );
  }

  const requestBody = {
    model: options.model,
    content,
    resolution: options.resolution,
    ratio: options.ratio,
    duration,
    watermark: false,
  };
  if (options.cameraFixed) requestBody.camera_fixed = true;
  if (options.returnLastFrame) requestBody.return_last_frame = true;
  if (options.seed !== undefined) requestBody.seed = options.seed;

  const runOutputDir = path.join(options.outputDir, options.runId);
  return {
    id: options.runId,
    entry,
    outputDir: runOutputDir,
    prompt,
    request: {
      endpoint: endpointFor(options.apiBase),
      body: requestBody,
    },
    imageInputs,
  };
};

const summarizePlan = (plan, hasApiKey) => ({
  id: plan.id,
  entry: plan.entry,
  outputDir: toRelative(plan.outputDir),
  prompt: plan.prompt,
  imageInputs: plan.imageInputs.map((input) => ({
    role: input.role,
    path: toRelative(input.path),
    sha256: input.sha256,
  })),
  request: {
    endpoint: redactedEndpoint(),
    hasApiKey,
    model: plan.request.body.model,
    resolution: plan.request.body.resolution,
    ratio: plan.request.body.ratio,
    duration: plan.request.body.duration,
    camera_fixed: plan.request.body.camera_fixed,
    return_last_frame: plan.request.body.return_last_frame,
    seed: plan.request.body.seed,
    content: contentSummary(plan.request.body.content, true),
  },
});

const extractTaskId = (data) => data?.id || data?.task_id || data?.data?.id || data?.data?.task_id;

const extractStatus = (data) => String(data?.status || data?.data?.status || '').toLowerCase();

const extractVideoUrl = (data) =>
  data?.content?.video_url ||
  data?.content?.videoUrl ||
  data?.data?.content?.video_url ||
  data?.data?.content?.videoUrl ||
  data?.result?.video_url ||
  data?.result?.videoUrl ||
  data?.output?.video_url ||
  data?.output?.videoUrl ||
  data?.video_url ||
  data?.videoUrl ||
  null;

const redactProviderUrls = (value) => {
  if (Array.isArray(value)) return value.map(redactProviderUrls);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, nested]) => {
    if (/url$/i.test(key) && typeof nested === 'string' && /^https?:\/\//i.test(nested)) {
      return [key, redactedDownloadUrl()];
    }
    return [key, redactProviderUrls(nested)];
  }));
};

const fetchJson = async (url, options) => {
  const response = await fetch(url, options);
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { rawText: text.slice(0, 1000) };
  }
  return { response, data };
};

const writeBlockedRun = (plan, reason, hasApiKey) => {
  writeJson(path.join(plan.outputDir, 'blocked-run.json'), {
    status: 'blocked',
    runId: plan.id,
    blockedReason: reason,
    createdAt: new Date().toISOString(),
    request: summarizePlan(plan, hasApiKey).request,
    imageInputs: summarizePlan(plan, hasApiKey).imageInputs,
  });
};

const writeVideoArtifact = (outputDir, videoBuffer, contentType) => {
  const ext = contentType.includes('webm') ? 'webm' : 'mp4';
  const filePath = path.join(outputDir, `01-research-video.${ext}`);
  fs.writeFileSync(filePath, videoBuffer);
  return {
    path: toRelative(filePath),
    mediaType: contentType || 'video/mp4',
    sha256: crypto.createHash('sha256').update(videoBuffer).digest('hex'),
    bytes: videoBuffer.length,
  };
};

const runProvider = async (plan, apiKey) => {
  fs.mkdirSync(plan.outputDir, { recursive: true });
  writeJson(path.join(plan.outputDir, 'request-manifest.json'), {
    createdAt: new Date().toISOString(),
    ...summarizePlan(plan, true),
  });

  const { response: createResponse, data: createData } = await fetchJson(plan.request.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(plan.request.body),
  });
  writeJson(path.join(plan.outputDir, 'create-response.json'), {
    status: createResponse.status,
    ok: createResponse.ok,
    data: createData,
  });

  if (!createResponse.ok) {
    throw new Error(`Create failed: HTTP ${createResponse.status}`);
  }

  const taskId = extractTaskId(createData);
  if (!taskId) throw new Error('Create response did not include task id');
  console.log(`created ${plan.id}: ${taskId}`);

  const statusSnapshots = [];
  const successStates = new Set(['succeeded', 'completed', 'success', 'done']);
  const failedStates = new Set(['failed', 'error', 'canceled', 'cancelled']);
  const startTime = Date.now();
  const maxMs = 20 * 60 * 1000;
  const queryEndpoint = `${plan.request.endpoint}/${taskId}`;
  let finalStatus = '';
  let videoUrl = null;

  while (Date.now() - startTime < maxMs) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const { response: statusResponse, data: statusData } = await fetchJson(queryEndpoint, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
    });
    statusSnapshots.push({ statusCode: statusResponse.status, data: redactProviderUrls(statusData) });
    writeJson(path.join(plan.outputDir, 'status-snapshots.json'), statusSnapshots);
    const status = extractStatus(statusData) || 'unknown';
    console.log(`status ${plan.id}: ${status}`);
    if (successStates.has(status)) {
      finalStatus = status;
      videoUrl = extractVideoUrl(statusData);
      break;
    }
    if (failedStates.has(status)) {
      finalStatus = status;
      break;
    }
  }

  writeJson(path.join(plan.outputDir, 'final-status.json'), {
    taskId,
    finalStatus: finalStatus || 'timeout',
    videoUrl: videoUrl ? redactedDownloadUrl() : null,
  });

  if (!successStates.has(finalStatus)) {
    throw new Error(`Video task did not complete successfully: ${finalStatus || 'timeout'}`);
  }
  if (!videoUrl) throw new Error('Task completed but did not include content.video_url');

  const videoResponse = await fetch(videoUrl);
  if (!videoResponse.ok) throw new Error(`Video URL download failed: HTTP ${videoResponse.status}`);
  const contentType = videoResponse.headers.get('content-type') || 'video/mp4';
  const videoBuffer = Buffer.from(await videoResponse.arrayBuffer());
  const artifact = writeVideoArtifact(plan.outputDir, videoBuffer, contentType);
  writeJson(path.join(plan.outputDir, 'artifact-manifest.json'), {
    createdAt: new Date().toISOString(),
    runId: plan.id,
    entry: plan.entry,
    artifact,
  });
  return { id: plan.id, status: 'completed', artifact };
};

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  const plan = buildPlan(options);
  const apiKey = process.env.SEEDANCE_OFFICIAL_API_KEY || '';
  const hasApiKey = Boolean(apiKey);
  const summary = {
    status: options.dryRun ? 'dry-run' : 'ready',
    createdAt: new Date().toISOString(),
    providerCallsDisabled: options.dryRun,
    run: summarizePlan(plan, hasApiKey),
  };

  if (options.dryRun) {
    process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`);
    return;
  }

  fs.mkdirSync(plan.outputDir, { recursive: true });
  writeJson(path.join(plan.outputDir, 'run-plan.json'), summary);

  if (!hasApiKey) {
    writeBlockedRun(plan, 'Missing SEEDANCE_OFFICIAL_API_KEY runtime environment variable.', false);
    writeJson(path.join(options.outputDir, 'run-results.json'), {
      createdAt: new Date().toISOString(),
      results: [{ id: plan.id, status: 'blocked', reason: 'Missing SEEDANCE_OFFICIAL_API_KEY runtime environment variable.' }],
    });
    return;
  }

  try {
    const result = await runProvider(plan, apiKey);
    writeJson(path.join(options.outputDir, 'run-results.json'), {
      createdAt: new Date().toISOString(),
      results: [result],
    });
  } catch (error) {
    const reason = error?.message || String(error);
    writeBlockedRun(plan, reason, true);
    writeJson(path.join(options.outputDir, 'run-results.json'), {
      createdAt: new Date().toISOString(),
      results: [{ id: plan.id, status: 'failed', reason }],
    });
    process.exitCode = 1;
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
