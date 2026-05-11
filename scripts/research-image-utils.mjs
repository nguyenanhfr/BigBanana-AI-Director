import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const ROOT = process.cwd();

export const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, 'utf8'));

export const readJsonIfExists = (filePath) => {
  if (!filePath || !fs.existsSync(filePath)) return undefined;
  return readJson(filePath);
};

export const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

export const resolvePath = (value) => {
  if (!value) return '';
  return path.isAbsolute(value) ? value : path.resolve(ROOT, value);
};

export const toRelative = (filePath) => path.relative(ROOT, filePath);

export const sha256File = (filePath) =>
  crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');

export const fileSummary = (filePath) => ({
  path: toRelative(filePath),
  exists: fs.existsSync(filePath),
  sha256: fs.existsSync(filePath) ? sha256File(filePath) : undefined,
});

export const loadDotEnv = (envPath = path.join(ROOT, '.env')) => {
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

export const resolveApiKey = (apiBase) => {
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

export const resolveResearchAsset = (matrix, value) => {
  if (!value) return '';
  const direct = matrix.sourceAssets?.[value] || matrix.assets?.[value];
  if (direct) return resolvePath(direct);

  const parts = String(value).split('/');
  const head = parts[0];
  const base = matrix.sourceAssets?.[head] || matrix.assets?.[head];
  if (base && parts.length > 1) {
    return path.join(resolvePath(base), ...parts.slice(1));
  }

  return resolvePath(value);
};

export const mediaTypeForFile = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  return 'image/png';
};

const appendImageFile = (formData, filePath) => {
  const buffer = fs.readFileSync(filePath);
  formData.append(
    'image[]',
    new Blob([buffer], { type: mediaTypeForFile(filePath) }),
    path.basename(filePath),
  );
};

const extractOpenAiImage = (data) => {
  const first = Array.isArray(data?.data) ? data.data[0] : data?.data || data;
  const b64 =
    first?.b64_json ||
    first?.b64Json ||
    first?.image?.b64_json ||
    first?.image?.b64Json ||
    data?.b64_json;
  if (b64) {
    return { kind: 'buffer', buffer: Buffer.from(String(b64), 'base64') };
  }

  const dataUrl =
    first?.url?.startsWith?.('data:image/') ? first.url :
      first?.image_url?.url?.startsWith?.('data:image/') ? first.image_url.url :
        '';
  if (dataUrl) {
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
    return { kind: 'buffer', buffer: Buffer.from(base64, 'base64') };
  }

  const url =
    first?.url ||
    first?.image_url?.url ||
    first?.imageUrl ||
    first?.image ||
    data?.url ||
    data?.image_url;
  if (url) return { kind: 'url', url: String(url) };

  return undefined;
};

const fetchImageBuffer = async (image) => {
  if (image.kind === 'buffer') return image.buffer;
  const response = await fetch(image.url);
  if (!response.ok) {
    throw new Error(`Image URL fetch failed: HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
};

const sanitizeImageResponse = (value) => {
  if (Array.isArray(value)) return value.map(sanitizeImageResponse);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, item]) => {
    if ((key === 'b64_json' || key === 'b64Json') && typeof item === 'string') {
      return [key, `redacted:${item.length}:chars`];
    }
    if (typeof item === 'string' && item.startsWith('data:image/') && item.length > 200) {
      return [key, `redacted-data-url:${item.length}:chars`];
    }
    return [key, sanitizeImageResponse(item)];
  }));
};

export const requestOpenAiImage = async ({
  apiBase,
  apiKey,
  model,
  prompt,
  referenceFiles,
  outputPath,
  size = '2048x2048',
  responsePath,
}) => {
  const endpoint = referenceFiles.length > 0 ? '/v1/images/edits' : '/v1/images/generations';
  const url = `${apiBase.replace(/\/+$/, '')}${endpoint}`;
  const requestFields = [
    { field: 'model', value: model },
    { field: 'prompt', value: prompt },
    { field: 'size', value: size },
    { field: 'n', value: '1' },
    ...referenceFiles.map((file) => ({
      field: 'image[]',
      filename: path.basename(file),
      path: toRelative(file),
      sha256: sha256File(file),
    })),
  ];

  const response = referenceFiles.length > 0
    ? await (() => {
      const formData = new FormData();
      formData.append('model', model);
      formData.append('prompt', prompt);
      formData.append('size', size);
      formData.append('n', '1');
      referenceFiles.forEach((file) => appendImageFile(formData, file));
      return fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: '*/*',
        },
        body: formData,
      });
    })()
    : await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
        Accept: '*/*',
      },
      body: JSON.stringify({ model, prompt, size, n: 1 }),
    });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { rawText: text.slice(0, 1000) };
  }

  if (responsePath) {
    writeJson(responsePath, {
      status: response.status,
      ok: response.ok,
      endpoint,
      data: sanitizeImageResponse(data),
      requestFields,
    });
  }

  if (!response.ok) {
    throw new Error(`Image generation failed: HTTP ${response.status}`);
  }

  const image = extractOpenAiImage(data);
  if (!image) {
    throw new Error('Image generation response did not include url or b64_json.');
  }

  const buffer = await fetchImageBuffer(image);
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, buffer);

  return {
    endpoint,
    requestFields,
    artifact: {
      path: toRelative(outputPath),
      sha256: sha256File(outputPath),
      bytes: buffer.length,
      mediaType: mediaTypeForFile(outputPath),
    },
  };
};

export const readLayerGate = (verdictPath, label = 'Layer A') => {
  const resolvedPath = resolvePath(verdictPath);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    return {
      status: 'blocked',
      reason: `Missing ${label} verdict: ${toRelative(resolvedPath)}`,
      path: toRelative(resolvedPath),
    };
  }

  const verdict = readJson(resolvedPath);
  if (verdict.verdict !== 'pass') {
    return {
      status: 'blocked',
      reason: `${label} verdict is not pass: ${verdict.verdict || 'unknown'}`,
      path: toRelative(resolvedPath),
      verdict: verdict.verdict,
    };
  }

  return {
    status: 'pass',
    path: toRelative(resolvedPath),
    verdict: verdict.verdict,
  };
};

export const commonParseArgs = (defaults = {}) => {
  const options = {
    matrix: '',
    outputDir: '',
    runIds: [],
    dryRun: false,
    failFast: false,
    allowProviderCalls: false,
    help: false,
    ...defaults,
  };

  const args = process.argv.slice(2);
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];
    const next = args[index + 1];
    if (arg === '--matrix') {
      options.matrix = resolvePath(next);
      index += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = resolvePath(next);
      index += 1;
    } else if (arg === '--run-id') {
      options.runIds.push(next);
      index += 1;
    } else if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg === '--fail-fast') {
      options.failFast = true;
    } else if (arg === '--allow-provider-calls') {
      options.allowProviderCalls = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg in options.extraArgHandlers) {
      options.extraArgHandlers[arg](next, options);
      index += 1;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  delete options.extraArgHandlers;
  return options;
};
