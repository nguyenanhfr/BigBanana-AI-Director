import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const ROOT = process.cwd();
const DEFAULT_MATRIX = path.join(
  ROOT,
  'docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix.json'
);
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/video-generation-official-pack-continuity/artifacts-video-quality-research/runs-v1'
);

const HELP = `Usage:
  node scripts/research-video-continuity-matrix.mjs --dry-run
  node scripts/research-video-continuity-matrix.mjs --matrix <path> --output-dir <dir>

Options:
  --matrix <path>       Matrix JSON path. Defaults to video-quality-research-matrix.json.
  --output-dir <dir>    Output directory for run artifacts.
  --run-id <id>         Run only a single matrix run. Can be repeated.
  --dry-run             Validate and print run plan without calling provider.
  --allow-provider-calls
                        Override matrix research lock after Phase alpha-run gate.
  --fail-fast           Stop after the first failed run.
  --help                Show this help.
`;

const parseArgs = () => {
  const options = {
    matrix: DEFAULT_MATRIX,
    outputDir: DEFAULT_OUTPUT_DIR,
    runIds: [],
    dryRun: false,
    allowProviderCalls: false,
    failFast: false,
    help: false,
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--matrix') {
      options.matrix = path.resolve(next);
      index += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      index += 1;
    } else if (arg === '--run-id') {
      options.runIds.push(next);
      index += 1;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--allow-provider-calls') {
      options.allowProviderCalls = true;
    } else if (arg === '--fail-fast') {
      options.failFast = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
};

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));

const readJsonIfExists = (filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return undefined;
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
};

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const toRelative = (filePath) => path.relative(ROOT, filePath);

const sha256File = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

const loadDotEnv = (envPath = path.join(ROOT, '.env')) => {
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) process.env[key] = value;
  }
};

const resolveApiKey = (apiBase) => {
  const hostname = (() => {
    try {
      return new URL(apiBase).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();

  if (hostname === 'rebuild.xima.ai' || hostname.endsWith('.xima.ai')) {
    return process.env.XIMA_API_KEY || process.env.API_KEY || process.env.ANTSK_API_KEY;
  }
  if (hostname === 'api.antsk.cn' || hostname.endsWith('.antsk.cn')) {
    return process.env.ANTSK_API_KEY || process.env.API_KEY || process.env.XIMA_API_KEY;
  }
  return process.env.API_KEY || process.env.XIMA_API_KEY || process.env.ANTSK_API_KEY;
};

const mediaTypeForFile = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
};

const imageToDataUrl = (filePath) =>
  `data:${mediaTypeForFile(filePath)};base64,${fs.readFileSync(filePath).toString('base64')}`;

const normalizeGatewayBase = (apiBase) =>
  String(apiBase || 'https://rebuild.xima.ai').replace(/\/+$/, '').replace(/\/v1$/i, '');

const resolveAsset = (matrix, value) => {
  if (!value) return '';
  const maybeAlias = matrix.assets?.[value];
  return path.resolve(ROOT, maybeAlias || value);
};

const resolvePath = (value) => {
  if (!value) return '';
  return path.isAbsolute(value) ? value : path.resolve(ROOT, value);
};

const resolvePrompt = (matrix, run) => {
  const variant =
    run.promptVariant ||
    matrix.defaults?.promptVariant ||
    matrix.defaults?.promptPolicy;
  const prompt = run.prompt || matrix.promptVariants?.[variant];
  if (!prompt || !String(prompt).trim()) {
    throw new Error(`Run ${run.id} has no prompt or promptVariant text.`);
  }
  return { prompt: String(prompt), promptVariant: variant || 'inline' };
};

const buildCheck = (name, passed, reason = '') => ({
  name,
  status: passed ? 'pass' : 'fail',
  ...(passed ? {} : { reason }),
});

const hasAtAssignment = (text) => /@图\d+/u.test(text);

const validateTripathRun = (run, prompt, imageInputs) => {
  const roles = imageInputs.map((input) => input.role);
  const checks = [];

  if (run.entry === 'storyboard_sequence') {
    const lowerPrompt = prompt.toLowerCase();
    checks.push(buildCheck(
      'temporal trigger prompt present',
      lowerPrompt.includes('reading order') &&
        lowerPrompt.includes('one cell per shot') &&
        lowerPrompt.includes('smooth transitions'),
      'storyboard_sequence prompt must include reading order, one cell per shot, and smooth transitions.',
    ));
    checks.push(buildCheck(
      'one storyboard grid image sent',
      imageInputs.length === 1 && roles.includes('storyboard_sequence'),
      'storyboard_sequence must send exactly one image with role=storyboard_sequence.',
    ));
  } else if (run.entry === 'first_last_frame') {
    checks.push(buildCheck(
      'role first_frame present',
      roles.includes('first_frame'),
      'Missing required role: first_frame.',
    ));
    checks.push(buildCheck(
      'role last_frame present',
      roles.includes('last_frame'),
      'Missing required role: last_frame.',
    ));
  } else if (run.entry === 'omni_reference') {
    if (run.useAtSyntax) {
      const assignments = imageInputs
        .map((input) => input.assignment)
        .filter(Boolean);
      checks.push(buildCheck(
        '@ assignments present',
        assignments.length === imageInputs.length &&
          assignments.every((assignment) => prompt.includes(assignment)),
        'omni_reference with useAtSyntax=true must include explicit @图N assignments for every image.',
      ));
    } else {
      checks.push(buildCheck(
        'no @ assignments',
        !hasAtAssignment(prompt),
        'omni_reference with useAtSyntax=false must not include @图N assignments.',
      ));
    }
  } else if (run.entry === 'first_frame') {
    checks.push(buildCheck(
      'one image only',
      imageInputs.length === 1,
      'first_frame must send exactly one image.',
    ));
    checks.push(buildCheck(
      'no last_frame role',
      !roles.includes('last_frame'),
      'first_frame must not send role=last_frame.',
    ));
  } else {
    checks.push(buildCheck(
      'known tripath entry',
      false,
      `Unsupported tripath entry: ${run.entry || '<missing>'}.`,
    ));
  }

  return checks;
};

const resolveLayerVerdict = (matrix, run) => {
  if (!run.requiresVerdict) return undefined;
  const verdictPath = matrix.layerVerdicts?.[run.requiresVerdict];
  const resolvedPath = resolvePath(verdictPath);
  const payload = readJsonIfExists(resolvedPath);
  return {
    key: run.requiresVerdict,
    path: resolvedPath,
    exists: Boolean(payload),
    verdict: payload?.verdict,
    status: payload?.status,
  };
};

const buildLegacyRunPlan = (matrix, run, outputDir) => {
  if (!run.id || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(run.id)) {
    throw new Error(`Invalid run id: ${run.id || '<missing>'}`);
  }

  const startFrame = resolveAsset(matrix, run.startFrame || matrix.defaults?.startFrame);
  const references = (run.references || []).map((reference) => resolveAsset(matrix, reference));
  const { prompt, promptVariant } = resolvePrompt(matrix, run);
  const files = [startFrame, ...references].filter(Boolean);
  const missingFiles = files.filter((file) => !fs.existsSync(file));
  const seconds = String(run.seconds || matrix.defaults?.seconds || 5);
  const size = String(run.size || matrix.defaults?.size || '1280x720');
  const mode = String(run.mode || matrix.defaults?.mode || 'array-only');
  const model = String(run.model || matrix.defaults?.model || 'doubao-seedance-2-0-260128');
  const runOutputDir = path.join(outputDir, run.id);

  return {
    id: run.id,
    description: run.description || '',
    model,
    mode,
    seconds,
    size,
    prompt,
    promptVariant,
    startFrame,
    references,
    outputDir: runOutputDir,
    missingFiles,
    blockedReasons: missingFiles.length > 0
      ? [`Missing input files: ${missingFiles.map(toRelative).join(', ')}`]
      : [],
    command: [
      process.execPath,
      'scripts/research-video-reference-payload.mjs',
      '--output-dir',
      runOutputDir,
      '--model',
      model,
      '--seconds',
      seconds,
      '--size',
      size,
      '--mode',
      mode,
      '--start-frame',
      startFrame,
      '--prompt',
      prompt,
      ...references.flatMap((reference) => ['--reference', reference]),
    ],
  };
};

const buildTripathRunPlan = (matrix, run, outputDir) => {
  if (!run.id || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(run.id)) {
    throw new Error(`Invalid run id: ${run.id || '<missing>'}`);
  }
  if (!Array.isArray(run.imageInputs) || run.imageInputs.length === 0) {
    throw new Error(`Run ${run.id} must include imageInputs.`);
  }

  const { prompt, promptVariant } = resolvePrompt(matrix, run);
  const imageInputs = run.imageInputs.map((input, index) => {
    const filePath = resolveAsset(matrix, input.asset);
    return {
      index: index + 1,
      asset: input.asset,
      role: input.role || 'reference',
      priority: input.priority || '',
      assignment: input.assignment || '',
      path: filePath,
    };
  });
  const files = imageInputs.map((input) => input.path).filter(Boolean);
  const missingFiles = files.filter((file) => !fs.existsSync(file));
  const seconds = String(run.seconds || matrix.defaults?.seconds || 5);
  const size = String(run.size || matrix.defaults?.size || '1280x720');
  const mode = String(run.mode || matrix.defaults?.mode || 'tripath-dry-run');
  const model = String(run.model || matrix.defaults?.model || 'doubao-seedance-2-0-260128');
  const providerPayload = String(run.providerPayload || matrix.defaults?.providerPayload || '');
  const apiBase = normalizeGatewayBase(run.apiBase || matrix.providerPolicy?.apiBase || process.env.VITE_NEW_API_ENDPOINT || process.env.NEW_API_ENDPOINT);
  const runOutputDir = path.join(outputDir, run.id);
  const validationChecks = validateTripathRun(run, prompt, imageInputs);
  const rolesSent = [...new Set(imageInputs.map((input) => input.role).filter(Boolean))];
  const layerVerdict = resolveLayerVerdict(matrix, run);
  const blockedReasons = [];

  if (missingFiles.length > 0) {
    blockedReasons.push(`Missing input files: ${missingFiles.map(toRelative).join(', ')}`);
  }
  if (layerVerdict && !layerVerdict.exists) {
    blockedReasons.push(`Missing required layer verdict: ${run.requiresVerdict} (${toRelative(layerVerdict.path)})`);
  } else if (layerVerdict && layerVerdict.verdict !== 'pass') {
    blockedReasons.push(`Required layer verdict is not pass: ${run.requiresVerdict} (${layerVerdict.verdict || 'unknown'})`);
  }
  validationChecks
    .filter((check) => check.status === 'fail')
    .forEach((check) => blockedReasons.push(check.reason));

  return {
    id: run.id,
    description: run.description || '',
    entry: run.entry,
    useAtSyntax: Boolean(run.useAtSyntax),
    requiresVerdict: run.requiresVerdict || '',
    layerVerdict,
    status: blockedReasons.length > 0 ? 'blocked' : 'ready',
    model,
    apiBase,
    mode,
    providerPayload,
    seconds,
    size,
    prompt,
    promptVariant,
    imageInputs,
    rolesSent,
    providerEcho: {
      rolesAccepted: 'not-verified-dry-run',
    },
    validationChecks,
    outputDir: runOutputDir,
    missingFiles,
    blockedReasons,
  };
};

const buildRunPlan = (matrix, run, outputDir) => (
  Array.isArray(run.imageInputs)
    ? buildTripathRunPlan(matrix, run, outputDir)
    : buildLegacyRunPlan(matrix, run, outputDir)
);

const writeBlockedRun = (plan, reason) => {
  writeJson(path.join(plan.outputDir, 'blocked-run.json'), {
    status: 'blocked',
    runId: plan.id,
    blockedReason: reason,
    createdAt: new Date().toISOString(),
    model: plan.model,
    mode: plan.mode,
    providerPayload: plan.providerPayload || undefined,
    promptVariant: plan.promptVariant,
    entry: plan.entry,
    rolesSent: plan.rolesSent,
    providerEcho: plan.providerEcho,
    validationChecks: plan.validationChecks,
    blockedReasons: plan.blockedReasons,
    layerVerdict: plan.layerVerdict ? {
      ...plan.layerVerdict,
      path: toRelative(plan.layerVerdict.path),
    } : undefined,
    imageInputs: plan.imageInputs?.map((input) => ({
      index: input.index,
      asset: input.asset,
      role: input.role,
      priority: input.priority,
      assignment: input.assignment,
      path: toRelative(input.path),
      exists: fs.existsSync(input.path),
    })),
    startFrame: plan.startFrame ? {
      path: toRelative(plan.startFrame),
      exists: fs.existsSync(plan.startFrame),
    } : undefined,
    references: (plan.references || []).map((reference) => ({
      path: toRelative(reference),
      exists: fs.existsSync(reference),
    })),
  });
};

const runCommand = (plan) => new Promise((resolve) => {
  const child = spawn(plan.command[0], plan.command.slice(1), {
    cwd: ROOT,
    stdio: 'inherit',
  });
  child.on('close', (code) => resolve(code || 0));
});

const isApiflowVideoModel = (model) => String(model || '').trim().toLowerCase().startsWith('apiflow/');

const extractTaskId = (data) => data?.id || data?.task_id || data?.data?.id || data?.data?.task_id;

const extractVideoUrl = (data) =>
  data?.video_url ||
  data?.videoUrl ||
  data?.data?.video_url ||
  data?.data?.videoUrl ||
  data?.content?.video_url ||
  data?.content?.videoUrl ||
  data?.result?.video_url ||
  data?.result?.videoUrl ||
  data?.output?.video_url ||
  data?.output?.videoUrl ||
  null;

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

const getTripathProtocolBlocker = (plan) => {
  if (!Array.isArray(plan.imageInputs)) return '';
  if (isApiflowVideoModel(plan.model) && plan.providerPayload === 'apiflow_first_last_json') {
    const roles = new Set(plan.rolesSent || []);
    if (plan.imageInputs.length !== 2 || !roles.has('first_frame') || !roles.has('last_frame')) {
      return 'Apiflow first/last JSON probe requires exactly two imageInputs with roles first_frame and last_frame.';
    }
    return '';
  }
  if (isApiflowVideoModel(plan.model) && plan.imageInputs.length > 1) {
    return 'Apiflow JSON video route cannot send multiple imageInputs or preserve per-image roles; blocking instead of silently dropping references.';
  }
  if (isApiflowVideoModel(plan.model) && plan.rolesSent?.includes('last_frame')) {
    return 'Apiflow JSON video route only supports one start-frame reference in current verified code path; first/last-frame roles are not verified.';
  }
  if (plan.entry === 'first_last_frame' && plan.providerPayload === 'gateway_first_last_form') {
    const roles = new Set(plan.rolesSent || []);
    if (plan.imageInputs.length !== 2 || !roles.has('first_frame') || !roles.has('last_frame')) {
      return 'gateway_first_last_form requires exactly two imageInputs with roles first_frame and last_frame.';
    }
  }
  if (plan.entry === 'first_last_frame' && plan.providerPayload === 'gateway_first_last_json') {
    const roles = new Set(plan.rolesSent || []);
    if (plan.imageInputs.length !== 2 || !roles.has('first_frame') || !roles.has('last_frame')) {
      return 'gateway_first_last_json requires exactly two imageInputs with roles first_frame and last_frame.';
    }
  }
  return '';
};

const appendTripathReference = (formData, input, requestFields, fieldName) => {
  const buffer = fs.readFileSync(input.path);
  formData.append(fieldName, new Blob([buffer], { type: mediaTypeForFile(input.path) }), path.basename(input.path));
  requestFields.push({
    field: fieldName,
    role: input.role,
    assignment: input.assignment || undefined,
    filename: path.basename(input.path),
    path: toRelative(input.path),
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
    bytes: buffer.length,
  });
};

const runTripathVideoPlan = async (plan) => {
  loadDotEnv();
  const apiBase = normalizeGatewayBase(plan.apiBase || process.env.VITE_NEW_API_ENDPOINT || process.env.NEW_API_ENDPOINT);
  const apiKey = resolveApiKey(apiBase);
  if (!apiKey) throw new Error('Missing XIMA_API_KEY/API_KEY/ANTSK_API_KEY in .env');

  fs.mkdirSync(plan.outputDir, { recursive: true });

  const endpoint = `${apiBase}/v1/videos`;
  const requestFields = [
    { field: 'model', value: plan.model },
    { field: 'prompt', value: plan.prompt },
    { field: 'seconds', value: plan.seconds },
    { field: 'size', value: plan.size },
  ];
  let createRequest;
  if (isApiflowVideoModel(plan.model) || plan.providerPayload === 'gateway_first_last_json') {
    let requestBody;
    if (plan.providerPayload === 'apiflow_first_last_json' || plan.providerPayload === 'gateway_first_last_json') {
      const firstInput = plan.imageInputs.find((input) => input.role === 'first_frame');
      const lastInput = plan.imageInputs.find((input) => input.role === 'last_frame');
      if (!firstInput || !lastInput) {
        throw new Error('Apiflow first/last JSON probe requires first_frame and last_frame inputs.');
      }
      requestFields.push(
        {
          field: 'first_frame',
          role: firstInput.role,
          assignment: firstInput.assignment || undefined,
          path: toRelative(firstInput.path),
          sha256: sha256File(firstInput.path),
        },
        {
          field: 'last_frame',
          role: lastInput.role,
          assignment: lastInput.assignment || undefined,
          path: toRelative(lastInput.path),
          sha256: sha256File(lastInput.path),
        },
      );
      requestBody = {
        model: plan.model,
        prompt: plan.prompt,
        seconds: Number(plan.seconds),
        size: plan.size,
        first_frame: imageToDataUrl(firstInput.path),
        last_frame: imageToDataUrl(lastInput.path),
      };
    } else {
      const firstInput = plan.imageInputs[0];
      requestFields.push({
        field: 'input_reference',
        role: firstInput.role,
        assignment: firstInput.assignment || undefined,
        path: toRelative(firstInput.path),
        sha256: sha256File(firstInput.path),
      });
      requestBody = {
        model: plan.model,
        prompt: plan.prompt,
        seconds: Number(plan.seconds),
        size: plan.size,
        input_reference: imageToDataUrl(firstInput.path),
      };
    }
    createRequest = {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(requestBody),
    };
  } else {
    const formData = new FormData();
    formData.append('model', plan.model);
    formData.append('prompt', plan.prompt);
    formData.append('seconds', plan.seconds);
    formData.append('size', plan.size);
    if (plan.providerPayload === 'gateway_first_last_form') {
      const firstInput = plan.imageInputs.find((input) => input.role === 'first_frame');
      const lastInput = plan.imageInputs.find((input) => input.role === 'last_frame');
      if (!firstInput || !lastInput) {
        throw new Error('gateway_first_last_form requires first_frame and last_frame inputs.');
      }
      appendTripathReference(formData, firstInput, requestFields, 'first_frame');
      appendTripathReference(formData, lastInput, requestFields, 'last_frame');
    } else {
      plan.imageInputs.forEach((input, index) => {
        appendTripathReference(formData, input, requestFields, index === 0 ? 'input_reference' : 'input_reference[]');
      });
    }
    createRequest = {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: formData,
    };
  }

  writeJson(path.join(plan.outputDir, 'request-manifest.json'), {
    startedAt: new Date().toISOString(),
    endpoint,
    apiBase,
    entry: plan.entry,
    model: plan.model,
    providerPayload: plan.providerPayload || undefined,
    seconds: plan.seconds,
    size: plan.size,
    promptLength: Array.from(plan.prompt).length,
    promptVariant: plan.promptVariant,
    rolesSent: plan.rolesSent,
    providerEcho: plan.providerEcho,
    imageInputs: plan.imageInputs.map((input) => ({
      index: input.index,
      asset: input.asset,
      role: input.role,
      assignment: input.assignment || undefined,
      priority: input.priority || undefined,
      path: toRelative(input.path),
      sha256: sha256File(input.path),
    })),
    requestFields,
  });

  const { response: createResponse, data: createData } = await fetchJson(endpoint, createRequest);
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
  const startTime = Date.now();
  const maxMs = 20 * 60 * 1000;
  let finalStatus = null;
  let videoId = null;
  let videoUrl = null;

  while (Date.now() - startTime < maxMs) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    const { response: statusResponse, data: statusData } = await fetchJson(`${apiBase}/v1/videos/${taskId}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
    });
    statusSnapshots.push({ statusCode: statusResponse.status, data: statusData });
    writeJson(path.join(plan.outputDir, 'status-snapshots.json'), statusSnapshots);
    const status = String(statusData?.status || statusData?.data?.status || 'unknown').toLowerCase();
    const progress = statusData?.progress ?? statusData?.data?.progress;
    console.log(`status ${plan.id}: ${status} progress: ${progress ?? 'unknown'}`);
    if (status === 'completed' || status === 'succeeded') {
      finalStatus = status;
      videoUrl = extractVideoUrl(statusData);
      videoId = statusData?.id?.startsWith?.('video_')
        ? statusData.id
        : statusData?.output_video || statusData?.video_id || statusData?.outputs?.[0]?.id || statusData?.id;
      break;
    }
    if (status === 'failed' || status === 'error') {
      finalStatus = status;
      break;
    }
  }

  writeJson(path.join(plan.outputDir, 'final-status.json'), {
    finalStatus,
    taskId,
    videoId,
    videoUrl,
  });

  if (!finalStatus || finalStatus === 'failed' || finalStatus === 'error') {
    throw new Error(`Video task did not complete successfully: ${finalStatus || 'timeout'}`);
  }

  let videoBuffer;
  let contentType = 'video/mp4';
  if (videoUrl) {
    const videoResponse = await fetch(videoUrl);
    if (!videoResponse.ok) throw new Error(`Video URL download failed: HTTP ${videoResponse.status}`);
    contentType = videoResponse.headers.get('content-type') || contentType;
    videoBuffer = Buffer.from(await videoResponse.arrayBuffer());
  } else {
    const downloadResponse = await fetch(`${apiBase}/v1/videos/${videoId}/content`, {
      method: 'GET',
      headers: {
        Accept: '*/*',
        Authorization: `Bearer ${apiKey}`,
      },
    });
    if (!downloadResponse.ok) throw new Error(`Content download failed: HTTP ${downloadResponse.status}`);
    contentType = downloadResponse.headers.get('content-type') || contentType;
    videoBuffer = Buffer.from(await downloadResponse.arrayBuffer());
  }

  const artifact = writeVideoArtifact(plan.outputDir, videoBuffer, contentType);
  writeJson(path.join(plan.outputDir, 'artifact-manifest.json'), {
    createdAt: new Date().toISOString(),
    entry: plan.entry,
    model: plan.model,
    artifact,
  });
  return { id: plan.id, status: 'completed', artifact };
};

const summarizePlan = (plan) => ({
  id: plan.id,
  status: plan.status || (plan.blockedReasons?.length > 0 ? 'blocked' : 'ready'),
  entry: plan.entry,
  useAtSyntax: plan.useAtSyntax,
  requiresVerdict: plan.requiresVerdict,
  model: plan.model,
  apiBase: plan.apiBase,
  mode: plan.mode,
  providerPayload: plan.providerPayload || undefined,
  seconds: plan.seconds,
  size: plan.size,
  promptVariant: plan.promptVariant,
  outputDir: toRelative(plan.outputDir),
  rolesSent: plan.rolesSent,
  providerEcho: plan.providerEcho,
  validationChecks: plan.validationChecks || [],
  blockedReasons: plan.blockedReasons || [],
  layerVerdict: plan.layerVerdict ? {
    ...plan.layerVerdict,
    path: toRelative(plan.layerVerdict.path),
  } : undefined,
  imageInputs: (plan.imageInputs || []).map((input) => ({
    index: input.index,
    asset: input.asset,
    role: input.role,
    priority: input.priority,
    assignment: input.assignment,
    path: toRelative(input.path),
    sha256: fs.existsSync(input.path) ? sha256File(input.path) : undefined,
  })),
  startFrame: plan.startFrame ? {
    path: toRelative(plan.startFrame),
    sha256: fs.existsSync(plan.startFrame) ? sha256File(plan.startFrame) : undefined,
  } : undefined,
  references: (plan.references || []).map((reference) => ({
    path: toRelative(reference),
    sha256: fs.existsSync(reference) ? sha256File(reference) : undefined,
  })),
  missingFiles: plan.missingFiles.map(toRelative),
});

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    process.stdout.write(HELP);
    return;
  }

  if (!fs.existsSync(options.matrix)) {
    throw new Error(`Missing matrix file: ${options.matrix}`);
  }

  const matrix = readJson(options.matrix);
  if (matrix.schemaVersion !== 1) {
    throw new Error(`Unsupported matrix schemaVersion: ${matrix.schemaVersion}`);
  }
  if (!Array.isArray(matrix.runs) || matrix.runs.length === 0) {
    throw new Error('Matrix must include at least one run.');
  }

  const requestedRunIds = new Set(options.runIds);
  const selectedRuns = requestedRunIds.size > 0
    ? matrix.runs.filter((run) => requestedRunIds.has(run.id))
    : matrix.runs;
  const selectedIds = new Set(selectedRuns.map((run) => run.id));
  const missingRequestedIds = [...requestedRunIds].filter((id) => !selectedIds.has(id));
  if (missingRequestedIds.length > 0) {
    throw new Error(`Requested run id not found: ${missingRequestedIds.join(', ')}`);
  }

  const hasTripathRuns = selectedRuns.some((run) => Array.isArray(run.imageInputs));
  const providerCallsDisabled = matrix.providerPolicy?.realProviderCallsAllowed === false && !options.allowProviderCalls;
  const plans = selectedRuns.map((run) => buildRunPlan(matrix, run, options.outputDir));
  const planSummary = {
    status: options.dryRun ? 'dry-run' : 'ready',
    createdAt: new Date().toISOString(),
    matrix: toRelative(options.matrix),
    outputDir: toRelative(options.outputDir),
    acceptanceTarget: matrix.acceptanceTarget,
    productGate: matrix.productGate,
    providerCallsDisabled: options.dryRun || providerCallsDisabled,
    runCount: plans.length,
    runs: plans.map(summarizePlan),
  };

  if (options.dryRun) {
    process.stdout.write(`${JSON.stringify(planSummary, null, 2)}\n`);
    return;
  }

  fs.mkdirSync(options.outputDir, { recursive: true });
  writeJson(path.join(options.outputDir, 'matrix-run-plan.json'), planSummary);

  const results = [];
  for (const plan of plans) {
    if (providerCallsDisabled) {
      const reason = 'Real provider calls are disabled by matrix providerPolicy.';
      writeBlockedRun(plan, reason);
      results.push({ id: plan.id, status: 'blocked', reason });
      if (options.failFast) break;
      continue;
    }
    if (plan.blockedReasons?.length > 0) {
      const reason = plan.blockedReasons.join('; ');
      writeBlockedRun(plan, reason);
      results.push({ id: plan.id, status: 'blocked', reason });
      if (options.failFast) break;
      continue;
    }
    const protocolBlocker = getTripathProtocolBlocker(plan);
    if (protocolBlocker) {
      writeBlockedRun(plan, protocolBlocker);
      results.push({ id: plan.id, status: 'blocked', reason: protocolBlocker });
      if (options.failFast) break;
      continue;
    }
    if (hasTripathRuns && !plan.command) {
      try {
        const result = await runTripathVideoPlan(plan);
        results.push(result);
      } catch (error) {
        const reason = error?.message || String(error);
        writeBlockedRun(plan, reason);
        results.push({ id: plan.id, status: 'failed', reason });
        if (options.failFast) break;
      }
      continue;
    }
    if (plan.missingFiles.length > 0) {
      const reason = `Missing input files: ${plan.missingFiles.map(toRelative).join(', ')}`;
      writeBlockedRun(plan, reason);
      results.push({ id: plan.id, status: 'blocked', reason });
      if (options.failFast) break;
      continue;
    }

    const code = await runCommand(plan);
    const status = code === 0 ? 'completed' : 'failed';
    results.push({ id: plan.id, status, exitCode: code });
    if (code !== 0 && options.failFast) break;
  }

  writeJson(path.join(options.outputDir, 'matrix-run-results.json'), {
    createdAt: new Date().toISOString(),
    matrix: toRelative(options.matrix),
    results,
  });
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
