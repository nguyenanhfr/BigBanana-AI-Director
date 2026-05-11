import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import.meta.env = import.meta.env || {};

const ROOT = process.cwd();
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/video-generation-official-pack-continuity/artifacts-video-acceptance'
);

class MemoryStorage {
  #store = new Map();

  getItem(key) {
    return this.#store.has(key) ? this.#store.get(key) : null;
  }

  setItem(key, value) {
    this.#store.set(String(key), String(value));
  }

  removeItem(key) {
    this.#store.delete(String(key));
  }

  clear() {
    this.#store.clear();
  }
}

class NodeFileReader {
  result = null;
  onloadend = null;
  onerror = null;

  async readAsDataURL(blob) {
    try {
      const buffer = Buffer.from(await blob.arrayBuffer());
      const mimeType = blob.type || 'application/octet-stream';
      this.result = `data:${mimeType};base64,${buffer.toString('base64')}`;
      this.onloadend?.();
    } catch (error) {
      this.onerror?.(error);
    }
  }
}

const stripDataUrlPrefix = (value) =>
  String(value || '').trim().replace(/^data:[^;]+;base64,/i, '');

const readPngDimensions = (src) => {
  const base64 = stripDataUrlPrefix(src);
  const buffer = Buffer.from(base64, 'base64');
  const isPng = buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  if (!isPng) return { width: 1280, height: 720 };
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
};

const installNodeImageResizeShim = () => {
  if (!globalThis.Image) {
    globalThis.Image = class NodePassthroughImage {
      onload = null;
      onerror = null;
      width = 1280;
      height = 720;
      #src = '';

      get src() {
        return this.#src;
      }

      set src(value) {
        this.#src = String(value || '');
        try {
          const dimensions = readPngDimensions(this.#src);
          this.width = dimensions.width;
          this.height = dimensions.height;
          setTimeout(() => this.onload?.(), 0);
        } catch (error) {
          setTimeout(() => this.onerror?.(error), 0);
        }
      }
    };
  }

  if (!globalThis.document) {
    globalThis.document = {
      createElement(tagName) {
        if (String(tagName).toLowerCase() !== 'canvas') {
          throw new Error(`Unsupported node test element: ${tagName}`);
        }
        let drawnImageSrc = '';
        return {
          width: 0,
          height: 0,
          getContext() {
            return {
              fillRect() {},
              drawImage(image) {
                drawnImageSrc = image?.src || '';
              },
            };
          },
          toDataURL() {
            return `data:image/png;base64,${stripDataUrlPrefix(drawnImageSrc)}`;
          },
        };
      },
    };
  }

  globalThis.window = {
    ...(globalThis.window || {}),
    document: globalThis.document,
  };
};

const parseArgs = () => {
  const args = process.argv.slice(2);
  const options = {
    outputDir: DEFAULT_OUTPUT_DIR,
    startFrame: '',
    endFrame: '',
    storyboardPanelDir: '',
    identityAnchorStatus: 'missing',
    model: '',
    aspectRatio: '16:9',
    duration: 5,
    actionSummary: '小兽从湿滑石头后方探出，沿旧木桥方向小心前进。',
    cameraMovement: 'DOLLY SHOT + DIAGONAL TRACKING SHOT',
    visualStyle: 'cinematic 3D animation',
    language: '中文',
    provider: '',
    videoInputMode: 'keyframes',
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    const next = args[i + 1];
    if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      i += 1;
    } else if (arg === '--start-frame') {
      options.startFrame = path.resolve(next);
      i += 1;
    } else if (arg === '--end-frame') {
      options.endFrame = path.resolve(next);
      i += 1;
    } else if (arg === '--storyboard-panel-dir') {
      options.storyboardPanelDir = path.resolve(next);
      i += 1;
    } else if (arg === '--identity-anchor-status') {
      options.identityAnchorStatus = next;
      i += 1;
    } else if (arg === '--model') {
      options.model = next;
      i += 1;
    } else if (arg === '--aspect-ratio') {
      options.aspectRatio = next;
      i += 1;
    } else if (arg === '--duration') {
      options.duration = Number(next);
      i += 1;
    } else if (arg === '--action-summary') {
      options.actionSummary = next;
      i += 1;
    } else if (arg === '--camera-movement') {
      options.cameraMovement = next;
      i += 1;
    } else if (arg === '--visual-style') {
      options.visualStyle = next;
      i += 1;
    } else if (arg === '--language') {
      options.language = next;
      i += 1;
    } else if (arg === '--video-input-mode') {
      options.videoInputMode = next;
      i += 1;
    }
  }

  if (!['sent-reviewed-frame', 'prompt-only', 'missing'].includes(options.identityAnchorStatus)) {
    throw new Error('--identity-anchor-status must be sent-reviewed-frame, prompt-only, or missing');
  }
  if (!['keyframes', 'storyboard-grid'].includes(options.videoInputMode)) {
    throw new Error('--video-input-mode must be keyframes or storyboard-grid');
  }

  return options;
};

const loadDotEnv = (envPath = path.join(ROOT, '.env')) => {
  if (!fs.existsSync(envPath)) {
    return { exists: false, path: envPath, loadedVariableCount: 0 };
  }

  let loadedVariableCount = 0;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = value;
      loadedVariableCount += 1;
    }
  }

  return { exists: true, path: envPath, loadedVariableCount };
};

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const writeFile = (filePath, content) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, content);
};

const mediaTypeFromFilePath = (filePath, fallback = 'image/png') => {
  const ext = path.extname(filePath || '').toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.png') return 'image/png';
  return fallback;
};

const dataUrlFromFile = (filePath, mediaType = mediaTypeFromFilePath(filePath)) => {
  if (!filePath || !fs.existsSync(filePath)) return undefined;
  const buffer = fs.readFileSync(filePath);
  return `data:${mediaType};base64,${buffer.toString('base64')}`;
};

const resolveStoryboardPanelFiles = (panelDir) => {
  if (!panelDir) return [];
  if (!fs.existsSync(panelDir)) {
    throw new Error(`Missing storyboard panel directory: ${panelDir}`);
  }

  const files = Array.from({ length: 9 }, (_, index) => {
    const panelNumber = String(index + 1).padStart(2, '0');
    const candidates = ['png', 'jpg', 'jpeg', 'webp'].map((ext) =>
      path.join(panelDir, `target-panel-${panelNumber}.${ext}`)
    );
    return candidates.find((file) => fs.existsSync(file)) || candidates[0];
  });
  const missing = files.filter((file) => !fs.existsSync(file));
  if (missing.length > 0) {
    throw new Error(`Missing storyboard panel files: ${missing.map((file) => path.relative(ROOT, file)).join(', ')}`);
  }
  return files;
};

const buildStoryboardPanelReferences = (panelDir) =>
  resolveStoryboardPanelFiles(panelDir).map((file, index) => ({
    role: 'reference_image',
    image: dataUrlFromFile(file),
    sourceAssetId: path.relative(ROOT, file),
    reviewStatus: 'approved',
    panelIndex: index + 1,
  }));

const toSourceAssetRefs = (references, fallbackRole = 'storyboard') =>
  references
    .map((reference) => reference?.sourceAssetId)
    .filter(Boolean)
    .map((id) => ({
      id,
      role: fallbackRole,
      reviewStatus: 'approved',
    }));

const digestString = (value) => {
  const normalized = String(value || '');
  if (!normalized) return undefined;
  return `sha256:${crypto.createHash('sha256').update(normalized).digest('hex')}:${normalized.length}`;
};

const writeVideoArtifact = (outputDir, videoData) => {
  if (!videoData) return undefined;
  if (videoData.startsWith('data:video/')) {
    const match = videoData.match(/^data:(video\/[^;]+);base64,(.*)$/);
    if (!match) return undefined;
    const ext = match[1].includes('webm') ? 'webm' : 'mp4';
    const buffer = Buffer.from(match[2], 'base64');
    const artifactPath = path.join(outputDir, `01-shot-1-video.${ext}`);
    fs.writeFileSync(artifactPath, buffer);
    return {
      path: path.relative(ROOT, artifactPath),
      sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
      mediaType: match[1],
      bytes: buffer.length,
    };
  }

  const artifactPath = path.join(outputDir, '01-shot-1-video-url.txt');
  fs.writeFileSync(artifactPath, `${videoData}\n`);
  const buffer = fs.readFileSync(artifactPath);
  return {
    path: path.relative(ROOT, artifactPath),
    sha256: crypto.createHash('sha256').update(buffer).digest('hex'),
    mediaType: 'text/plain',
    bytes: buffer.length,
  };
};

const main = async () => {
  const options = parseArgs();
  const envInfo = loadDotEnv();
  fs.mkdirSync(options.outputDir, { recursive: true });

  globalThis.localStorage = new MemoryStorage();
  installNodeImageResizeShim();
  globalThis.window = {
    ...globalThis.window,
    localStorage: globalThis.localStorage,
    location: { origin: 'https://rebuild.xima.ai' },
  };
  globalThis.FileReader = globalThis.FileReader || NodeFileReader;

  const { createServer } = await import('vite');
  const viteServer = await createServer({
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true },
  });

  try {
    const [
      videoService,
      modelRegistry,
      stageDirectorUtils,
      generationAuditService,
      stageContractAcceptanceManifestService,
    ] = await Promise.all([
      viteServer.ssrLoadModule('/services/ai/videoService.ts'),
      viteServer.ssrLoadModule('/services/modelRegistry.ts'),
      viteServer.ssrLoadModule('/components/StageDirector/utils.ts'),
      viteServer.ssrLoadModule('/services/generationAuditService.ts'),
      viteServer.ssrLoadModule('/services/stageContractAcceptanceManifestService.ts'),
    ]);

    const {
      generateVideo,
      buildSeedanceOfficialVideoPayload,
      optimizeSeedanceOfficialVideoReferencesForSubmit,
    } = videoService;
    const {
      loadRegistry,
      saveRegistry,
      getActiveVideoModel,
      getProviderById,
    } = modelRegistry;
    const {
      buildVideoPrompt,
      buildVideoIdentityAnchorPrompt,
      routeVideoFrameInputs,
      resolveVideoModelRouting,
    } = stageDirectorUtils;
    const {
      buildGenerationAuditSummary,
      prepareVideoGenerationRequest,
    } = generationAuditService;
    const {
      buildStageContractAcceptanceManifest,
      renderStageContractAcceptanceReport,
    } = stageContractAcceptanceManifestService;

    const registry = loadRegistry();
    if (options.model) {
      registry.activeModels.video = options.model;
      saveRegistry(registry);
    }

    const activeVideoModel = getActiveVideoModel();
    const modelId = options.model || activeVideoModel?.id || activeVideoModel?.apiModel || 'unknown';
    const providerId = activeVideoModel?.providerId || 'unknown';
    const provider = providerId !== 'unknown' ? getProviderById(providerId) : undefined;
    const startedAt = new Date().toISOString();
    const inputProjectHash = crypto
      .createHash('sha256')
      .update(JSON.stringify({
        startFrame: options.startFrame ? path.relative(ROOT, options.startFrame) : '',
        endFrame: options.endFrame ? path.relative(ROOT, options.endFrame) : '',
        storyboardPanelDir: options.storyboardPanelDir ? path.relative(ROOT, options.storyboardPanelDir) : '',
        identityAnchorStatus: options.identityAnchorStatus,
        modelId,
        aspectRatio: options.aspectRatio,
        duration: options.duration,
        videoInputMode: options.videoInputMode,
        actionSummary: options.actionSummary,
        cameraMovement: options.cameraMovement,
      }))
      .digest('hex');
    const productPathEvidence = [
      'services/modelRegistry.ts',
      'components/StageDirector/utils.ts',
      'services/ai/videoService.ts',
      'services/generationAuditService.ts',
      'services/stageContractAcceptanceManifestService.ts',
      'scripts/accept-video-generation-continuity.mjs',
    ];
    const buildAcceptanceManifest = (input) => buildStageContractAcceptanceManifest({
      runId: `video-generation-continuity-${startedAt}`,
      phase: 'D',
      fixtureId: 'xiaoshou-video-identity-anchor',
      provider: providerId,
      model: modelId,
      inputProjectHash,
      productPathEvidence,
      manualReviewChecklist: [
        '角色必须保持薄荷绿色圆滚小兽身份，不得变成棕色、有角、四足动物。',
        '视频必须沿用已验收九格或首帧中的角色体型、脸部、材质、配件和渲染风格。',
        '动作可以简化，但不能为了动作重设计角色。',
        '真实视频 artifact 经人工查看后才能记录 pass/fail。',
      ],
      ...input,
    });
    const writeAcceptance = (manifest) => {
      writeJson(path.join(options.outputDir, 'manifest.json'), manifest);
      writeFile(path.join(options.outputDir, 'report.md'), renderStageContractAcceptanceReport(manifest));
    };

    const blocked = (blockedReason, nextAction, extra = {}) => {
      const manifest = buildAcceptanceManifest({
        ...extra,
        manualVerdict: 'blocked',
        blockedReason,
        nextAction,
      });
      writeAcceptance(manifest);
      return manifest;
    };

    const startImage = dataUrlFromFile(options.startFrame);
    const endImage = dataUrlFromFile(options.endFrame);
    const storyboardPanelReferences = options.videoInputMode === 'storyboard-grid'
      ? buildStoryboardPanelReferences(options.storyboardPanelDir)
      : [];
    const identityAnchorStatus = options.identityAnchorStatus;
    const startFrameSourceAssetId = options.startFrame ? path.relative(ROOT, options.startFrame) : '';

    if (identityAnchorStatus !== 'sent-reviewed-frame') {
      const manifest = blocked(
        'Video acceptance requires a reviewed storyboard grid or start frame before generation.',
        'Provide a manually reviewed storyboard grid/start frame and rerun with --identity-anchor-status sent-reviewed-frame.'
      );
      console.log(`blocked: ${manifest.blockedReason}`);
      return;
    }

    if (!startImage && storyboardPanelReferences.length === 0) {
      const manifest = blocked(
        'Missing reviewed visual input for product-equivalent video generation.',
        options.videoInputMode === 'storyboard-grid'
          ? 'Pass --storyboard-panel-dir pointing to 9 reviewed storyboard panel images, or --start-frame pointing to the reviewed storyboard grid fallback.'
          : 'Pass --start-frame pointing to the approved start frame.'
      );
      console.log(`blocked: ${manifest.blockedReason}`);
      return;
    }

    const rawRoutedFrames = routeVideoFrameInputs(modelId, startImage, endImage, options.videoInputMode);
    const routedFrames = options.videoInputMode === 'storyboard-grid' && storyboardPanelReferences.length > 0
      ? {
        ...rawRoutedFrames,
        startImage: undefined,
        endImage: undefined,
        ignoredEndFrame: !!endImage,
      }
      : rawRoutedFrames;
    let videoReferences = options.videoInputMode === 'storyboard-grid'
      ? storyboardPanelReferences.length > 0
        ? storyboardPanelReferences
        : [{
          role: 'reference_image',
          image: routedFrames.startImage,
          sourceAssetId: startFrameSourceAssetId,
          reviewStatus: 'approved',
        }].filter((reference) => reference.image)
      : [
        {
          role: 'first_frame',
          image: routedFrames.startImage,
          sourceAssetId: startFrameSourceAssetId,
          reviewStatus: 'approved',
        },
        endImage && routedFrames.endImage
          ? {
            role: 'last_frame',
            image: routedFrames.endImage,
            sourceAssetId: options.endFrame ? path.relative(ROOT, options.endFrame) : 'shot-1:end-frame',
            reviewStatus: 'approved',
          }
          : undefined,
      ].filter(Boolean);
    let payloadOptimizationReport = null;
    if (
      options.videoInputMode === 'storyboard-grid' &&
      videoReferences.some((reference) => reference.role === 'reference_image')
    ) {
      try {
        const optimization = await optimizeSeedanceOfficialVideoReferencesForSubmit(videoReferences);
        videoReferences = optimization.references;
        payloadOptimizationReport = optimization.report;
        console.log(
          `storyboard_payload_chars: ${payloadOptimizationReport.totalOriginalPayloadChars} -> ` +
          `${payloadOptimizationReport.totalPayloadChars}`
        );
      } catch (error) {
        const manifest = blocked(
          `Storyboard grid reference payload exceeds submit budget: ${error?.message || String(error)}`,
          'Compress the reviewed storyboard panel images and rerun without changing to keyframe fallback.',
          {
            sourceAssetIds: toSourceAssetRefs(videoReferences, 'storyboard'),
          }
        );
        console.log(`blocked: ${manifest.blockedReason}`);
        return;
      }
    }
    let prompt = buildVideoPrompt(
      options.actionSummary,
      options.cameraMovement,
      modelId,
      options.language,
      options.visualStyle,
      undefined,
      options.duration,
      {
        hasStartFrame: !!routedFrames.startImage,
        hasEndFrame: !!routedFrames.endImage,
      }
    );
    prompt = buildVideoIdentityAnchorPrompt(prompt, true, identityAnchorStatus);
    const modelRouting = resolveVideoModelRouting(modelId);
    const preparedVideoRequest = prepareVideoGenerationRequest({
      payload: {
        prompt,
        startImage: routedFrames.startImage,
        endImage: routedFrames.endImage,
        references: videoReferences,
        modelId,
        aspectRatio: options.aspectRatio,
        duration: options.duration,
      },
      audit: {
        shotId: 'shot-1',
        promptSource: 'generated',
        providerId,
        modelRouting,
        routedFrames,
        sentFrameReferences: [
          ...(!storyboardPanelReferences.length && startFrameSourceAssetId ? [{
            providerField: 'startImageBase64',
            reference: {
              id: startFrameSourceAssetId,
              sourceAssetId: startFrameSourceAssetId,
              role: 'storyboard',
              authority: 'approved-visual-anchor',
              reviewStatus: 'approved',
              selected: true,
            },
          }] : []),
        ],
        candidateReferences: [],
        preflightIssues: [],
        officialPackConstraintInPrompt: true,
      },
    });
    const requestModel = activeVideoModel?.apiModel || modelId;
    const providerRequestBody = buildSeedanceOfficialVideoPayload({
      model: requestModel,
      prompt: preparedVideoRequest.payload.prompt,
      aspectRatio: preparedVideoRequest.payload.aspectRatio,
      duration: preparedVideoRequest.payload.duration,
      references: preparedVideoRequest.payload.references,
      returnLastFrame: !!preparedVideoRequest.payload.references?.some((reference) => reference.role === 'last_frame'),
    });
    const providerRequestBase = {
      endpoint: `${String(provider?.baseUrl || 'https://rebuild.xima.ai').replace(/\/+$/, '')}/v1/videos`,
      body: providerRequestBody,
      inputImageDigests: preparedVideoRequest.audit.providerPayloadSummary.imageFields.map((field) => ({
        field: field.field,
        sourceAssetId: field.sourceAssetId,
        digest: field.digest || digestString(
          preparedVideoRequest.payload.references?.find((reference) => reference.sourceAssetId === field.sourceAssetId)?.image
        ),
        payloadChars: field.payloadChars,
      })),
      imagePayload: {
        totalImagePayloadChars: preparedVideoRequest.audit.providerPayloadSummary.totalImagePayloadChars,
        optimization: payloadOptimizationReport,
      },
    };

    try {
      const videoData = await generateVideo(
        preparedVideoRequest.payload.prompt,
        {
          model: preparedVideoRequest.payload.modelId,
          aspectRatio: preparedVideoRequest.payload.aspectRatio,
          duration: preparedVideoRequest.payload.duration,
          references: preparedVideoRequest.payload.references,
          returnLastFrame: !!preparedVideoRequest.payload.references?.some((reference) => reference.role === 'last_frame'),
        }
      );
      const artifact = writeVideoArtifact(options.outputDir, videoData);
      const sourceAssetIds = options.videoInputMode === 'storyboard-grid'
        ? toSourceAssetRefs(videoReferences, 'storyboard')
        : [
          {
            id: path.relative(ROOT, options.startFrame),
            role: 'keyframe',
            reviewStatus: 'approved',
          },
          ...(options.endFrame
            ? [{
              id: path.relative(ROOT, options.endFrame),
              role: 'keyframe',
              reviewStatus: 'approved',
            }]
            : []),
        ];
      const manifest = buildAcceptanceManifest({
        manualVerdict: 'pending-review',
        sourceAssetIds,
        generationAuditSummaries: [buildGenerationAuditSummary(preparedVideoRequest.audit)],
        providerRequest: {
          ...providerRequestBase,
          outputHash: artifact?.sha256,
        },
        artifacts: artifact ? [artifact] : [],
        nextAction: 'Manually inspect the real video artifact, then record pass/fail with identity-drift reasons.',
      });
      writeAcceptance(manifest);
      console.log(`generated_pending_review: ${artifact?.path || 'video artifact missing'}`);
    } catch (error) {
      const blockedSourceAssetIds = options.videoInputMode === 'storyboard-grid'
        ? toSourceAssetRefs(videoReferences, 'storyboard')
        : [
          {
            id: path.relative(ROOT, options.startFrame),
            role: 'keyframe',
            reviewStatus: 'approved',
          },
          ...(options.endFrame
            ? [{
              id: path.relative(ROOT, options.endFrame),
              role: 'keyframe',
              reviewStatus: 'approved',
            }]
            : []),
        ];
      const manifest = blocked(
        `Video provider generation failed: ${error?.message || String(error)}`,
        envInfo.exists
          ? 'Check provider/model credentials, quota, network, and moderation result, then rerun this runner.'
          : 'Create .env with real provider credentials, then rerun this runner.',
        {
          sourceAssetIds: blockedSourceAssetIds,
          generationAuditSummaries: [buildGenerationAuditSummary(preparedVideoRequest.audit)],
          providerRequest: providerRequestBase,
        }
      );
      console.log(`blocked: ${manifest.blockedReason}`);
    }
  } finally {
    await viteServer.close();
  }
};

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
