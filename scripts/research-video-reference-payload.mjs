import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = process.cwd();

const parseArgs = () => {
  const options = {
    outputDir: path.join(ROOT, 'docs/plans/video-generation-official-pack-continuity/artifacts-video-api-research'),
    model: 'doubao-seedance-2-0-260128',
    seconds: '5',
    size: '1280x720',
    prompt: '',
    mode: 'mixed-character-lock',
    startFrame: '',
    references: [],
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      index += 1;
    } else if (arg === '--model') {
      options.model = next;
      index += 1;
    } else if (arg === '--seconds') {
      options.seconds = next;
      index += 1;
    } else if (arg === '--size') {
      options.size = next;
      index += 1;
    } else if (arg === '--prompt') {
      options.prompt = next;
      index += 1;
    } else if (arg === '--mode') {
      options.mode = next;
      index += 1;
    } else if (arg === '--start-frame') {
      options.startFrame = path.resolve(next);
      index += 1;
    } else if (arg === '--reference') {
      options.references.push(path.resolve(next));
      index += 1;
    }
  }

  if (!options.prompt.trim()) throw new Error('--prompt is required');
  if (!options.startFrame) throw new Error('--start-frame is required');
  if (!fs.existsSync(options.startFrame)) throw new Error(`Missing start frame: ${options.startFrame}`);
  options.references.forEach((file) => {
    if (!fs.existsSync(file)) throw new Error(`Missing reference: ${file}`);
  });
  return options;
};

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

const sha256File = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

const mediaTypeForFile = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
};

const appendImageFile = (formData, field, filePath, requestFields) => {
  const buffer = fs.readFileSync(filePath);
  const filename = path.basename(filePath);
  formData.append(field, new Blob([buffer], { type: mediaTypeForFile(filePath) }), filename);
  requestFields.push({
    field,
    filename,
    path: path.relative(ROOT, filePath),
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
    bytes: buffer.length,
  });
};

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const writeVideoArtifact = (outputDir, videoBuffer, contentType) => {
  const ext = contentType.includes('webm') ? 'webm' : 'mp4';
  const filePath = path.join(outputDir, `01-research-video.${ext}`);
  fs.writeFileSync(filePath, videoBuffer);
  return {
    path: path.relative(ROOT, filePath),
    mediaType: contentType || 'video/mp4',
    sha256: crypto.createHash('sha256').update(videoBuffer).digest('hex'),
    bytes: videoBuffer.length,
  };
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

const appendResearchFields = (formData, options, requestFields) => {
  const references = [options.startFrame, ...options.references];
  if (options.mode === 'singular-only') {
    appendImageFile(formData, 'input_reference', options.startFrame, requestFields);
    return;
  }

  if (options.mode === 'array-only') {
    references.forEach((file) => appendImageFile(formData, 'input_reference[]', file, requestFields));
    return;
  }

  if (options.mode === 'mixed-character-lock') {
    appendImageFile(formData, 'input_reference', options.startFrame, requestFields);
    references.forEach((file) => appendImageFile(formData, 'input_reference[]', file, requestFields));
    options.references.forEach((file) => appendImageFile(formData, 'character_reference[]', file, requestFields));
    options.references.forEach((file) => appendImageFile(formData, 'subject_reference[]', file, requestFields));
    formData.append('reference_pack_type', 'character-pack-lock');
    formData.append('preserve_subject', 'true');
    formData.append('identity_lock', JSON.stringify({
      subject: 'Xiaoshou',
      preserveAcrossFrames: true,
      requiredTraits: [
        'mint-green fluffy plush body',
        'large green eyes',
        'white daisy hair accessory',
        'gold ear ring',
        'pink paws and cheeks',
        'green triangular cheek marks',
        'no horns',
        'do not become a quadruped goat, deer, cat, dog, or generic creature',
      ],
    }));
    requestFields.push(
      { field: 'reference_pack_type', value: 'character-pack-lock' },
      { field: 'preserve_subject', value: 'true' },
      { field: 'identity_lock', value: 'json:redacted-for-size' },
    );
    return;
  }

  throw new Error(`Unknown --mode ${options.mode}`);
};

const main = async () => {
  const options = parseArgs();
  loadDotEnv();

  const apiBase = (process.env.VITE_NEW_API_ENDPOINT || process.env.NEW_API_ENDPOINT || 'https://rebuild.xima.ai').replace(/\/+$/, '');
  const apiKey = resolveApiKey(apiBase);
  if (!apiKey) throw new Error('Missing ANTSK_API_KEY/XIMA_API_KEY/OPENAI_API_KEY in .env');

  fs.mkdirSync(options.outputDir, { recursive: true });

  const formData = new FormData();
  const requestFields = [
    { field: 'model', value: options.model },
    { field: 'prompt', value: options.prompt },
    { field: 'seconds', value: options.seconds },
    { field: 'size', value: options.size },
  ];
  formData.append('model', options.model);
  formData.append('prompt', options.prompt);
  formData.append('seconds', options.seconds);
  formData.append('size', options.size);
  appendResearchFields(formData, options, requestFields);

  const startedAt = new Date().toISOString();
  writeJson(path.join(options.outputDir, 'request-manifest.json'), {
    startedAt,
    endpoint: `${apiBase}/v1/videos`,
    mode: options.mode,
    model: options.model,
    seconds: options.seconds,
    size: options.size,
    promptLength: Array.from(options.prompt).length,
    startFrame: {
      path: path.relative(ROOT, options.startFrame),
      sha256: sha256File(options.startFrame),
    },
    references: options.references.map((file) => ({
      path: path.relative(ROOT, file),
      sha256: sha256File(file),
    })),
    requestFields,
  });

  const { response: createResponse, data: createData } = await fetchJson(`${apiBase}/v1/videos`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}` },
    body: formData,
  });
  writeJson(path.join(options.outputDir, 'create-response.json'), {
    status: createResponse.status,
    ok: createResponse.ok,
    data: createData,
  });

  if (!createResponse.ok) {
    throw new Error(`Create failed: HTTP ${createResponse.status}`);
  }

  const taskId = extractTaskId(createData);
  if (!taskId) throw new Error('Create response did not include task id');
  console.log(`created: ${taskId}`);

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
    writeJson(path.join(options.outputDir, 'status-snapshots.json'), statusSnapshots);

    const status = String(statusData?.status || statusData?.data?.status || 'unknown').toLowerCase();
    const progress = statusData?.progress ?? statusData?.data?.progress;
    console.log(`status: ${status} progress: ${progress ?? 'unknown'}`);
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

  writeJson(path.join(options.outputDir, 'final-status.json'), {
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

  const artifact = writeVideoArtifact(options.outputDir, videoBuffer, contentType);
  writeJson(path.join(options.outputDir, 'artifact-manifest.json'), {
    createdAt: new Date().toISOString(),
    mode: options.mode,
    model: options.model,
    artifact,
  });
  console.log(`artifact: ${artifact.path}`);
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
