import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

import.meta.env = import.meta.env || {};

const ROOT = process.cwd();
const DEFAULT_PROJECT_JSON =
  '/Users/zzh/Downloads/bigbanana_project_sproj_mo83wrav_htlt_2026-04-22T03-23-09-277Z.json';
const DEFAULT_CHARACTER_IMAGE = '/Users/zzh/Desktop/xiaoshou.png';
const DEFAULT_OUTPUT_DIR = path.join(
  ROOT,
  'docs/plans/character-casting-offset-acceptance/artifacts'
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

const parseArgs = () => {
  const args = process.argv.slice(2);
  const options = {
    projectJson: DEFAULT_PROJECT_JSON,
    characterImage: DEFAULT_CHARACTER_IMAGE,
    outputDir: DEFAULT_OUTPUT_DIR,
    limit: Number.POSITIVE_INFINITY,
    panelCount: 4,
    imageModel: '',
    chatModel: '',
    moodPrompt: '',
    packVerdict: 'pending',
    packReviewNote: '',
    storyboardCharacterMode: 'redraw',
    keyframeAcceptance: false,
    scenePropAcceptance: true,
  };

  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    const next = args[i + 1];
    if (arg === '--project-json') {
      options.projectJson = next;
      i += 1;
    } else if (arg === '--character-image') {
      options.characterImage = next;
      i += 1;
    } else if (arg === '--output-dir') {
      options.outputDir = path.resolve(next);
      i += 1;
    } else if (arg === '--limit') {
      options.limit = Number(next);
      i += 1;
    } else if (arg === '--panel-count') {
      options.panelCount = Number(next);
      i += 1;
    } else if (arg === '--image-model') {
      options.imageModel = next;
      i += 1;
    } else if (arg === '--chat-model') {
      options.chatModel = next;
      i += 1;
    } else if (arg === '--mood-prompt') {
      options.moodPrompt = next;
      i += 1;
    } else if (arg === '--pack-verdict') {
      options.packVerdict = next;
      i += 1;
    } else if (arg === '--pack-review-note') {
      options.packReviewNote = next;
      i += 1;
    } else if (arg === '--storyboard-character-mode') {
      options.storyboardCharacterMode = next;
      i += 1;
    } else if (arg === '--keyframe-acceptance') {
      options.keyframeAcceptance = true;
    } else if (arg === '--scene-prop-acceptance') {
      options.scenePropAcceptance = true;
    } else if (arg === '--no-scene-prop-acceptance') {
      options.scenePropAcceptance = false;
    }
  }

  if (![4, 6, 9].includes(options.panelCount)) {
    throw new Error('--panel-count must be one of 4, 6, or 9');
  }
  if (!['pending', 'pass', 'fail'].includes(options.packVerdict)) {
    throw new Error('--pack-verdict must be one of pending, pass, or fail');
  }
  if (options.storyboardCharacterMode !== 'redraw') {
    throw new Error('--storyboard-character-mode must be redraw');
  }

  return options;
};

const loadDotEnv = (envPath = path.join(ROOT, '.env')) => {
  if (!fs.existsSync(envPath)) {
    return {
      exists: false,
      path: envPath,
      loadedVariableCount: 0,
    };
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

  return {
    exists: true,
    path: envPath,
    loadedVariableCount,
  };
};

const readPngDimensions = (buffer) => {
  if (buffer.toString('ascii', 1, 4) !== 'PNG') {
    throw new Error('Character image must be a PNG for this acceptance runner.');
  }
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  };
};

const dataUrlFromFile = (filePath) => {
  const buffer = fs.readFileSync(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const mime = ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
  return {
    dataUrl: `data:${mime};base64,${buffer.toString('base64')}`,
    buffer,
  };
};

const saveImageResult = async (imageUrl, outputPath) => {
  const trimmed = String(imageUrl || '').trim();
  if (!trimmed) throw new Error('Empty image result');

  const dataMatch = trimmed.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (dataMatch) {
    fs.writeFileSync(outputPath, Buffer.from(dataMatch[2], 'base64'));
    return outputPath;
  }

  if (/^https?:\/\//i.test(trimmed)) {
    const response = await fetch(trimmed);
    if (!response.ok) throw new Error(`Failed to download image result: HTTP ${response.status}`);
    const buffer = Buffer.from(await response.arrayBuffer());
    fs.writeFileSync(outputPath, buffer);
    fs.writeFileSync(`${outputPath}.url.txt`, trimmed);
    return outputPath;
  }

  throw new Error('Unsupported image result format');
};

const sha256Buffer = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex');

const imageDataUrlFromSavedFile = (filePath) => dataUrlFromFile(filePath).dataUrl;

const XIAOSHOU_IDENTITY_ANCHOR =
  'mint-green fluffy Xiaoshou: low squat spherical plush blob, front silhouette is wider than tall, head and body are one continuous ground-hugging fur ball, face is embedded on the front of the ball, four tiny pink paws barely protrude from the bottom, side/back views remain a round furry ball, large green eyes, pink cheeks, small nose and mouth, green triangular cheek markings, white flower on forehead, gold ear ring, cat-ear silhouette, no visible tail, soft fuzzy 3D toy material; never verticalize the spherical body.';

const buildXiaoshouSourceDerivedCastingConfig = (character) => ({
  visualPrompt:
    '小兽是薄荷绿色蓬松毛绒幻想生物，整体是贴地的横向低矮球型/圆角团子毛球，正面轮廓必须横向更宽、宽度大于高度，头身完全一体，脸盘嵌在毛球正前方，没有独立头、脖子、肩膀、胸腹或腰线。四只粉色小爪只从身体底部短短露出，不形成长腿或站姿。侧面和背面仍是圆鼓鼓的完整毛球，不能变成竖向蛋形、梨形或直立猫型吉祥物。拥有超大亮绿色眼睛、奶油白脸盘、粉色脸颊、绿色三角脸纹、小鼻口、猫耳轮廓、单侧白色额花和金色耳环，材质为柔软高密度毛绒玩偶质感。',
  coreFeatures:
    '薄荷绿横向低矮球型毛绒团子体、正面宽度大于高度、头身一体、脸盘嵌入毛球前侧、侧背仍是圆球毛团、底部短小粉色小爪、无独立躯干、无肩膀胸腹腰线、超大绿色眼睛、奶油白脸盘、绿色三角脸纹、白色额花、金色耳环、无尾巴。',
  negativePrompt:
    character.negativePrompt ||
    '球型直立化、竖向蛋形身体、梨形身体、高个子玩偶、直立猫型吉祥物、独立头部、脖子、肩膀、胸腹、腰线、长四肢、二足站姿、尾巴、衣服、新饰品、棕色动物、白色动物、狗、熊、写实动物、文字、水印、logo。',
  canonicalPrompt: XIAOSHOU_IDENTITY_ANCHOR,
  styleSummary:
    '梦幻奇幻萌系 3D 毛绒玩偶角色设定图，干净高键棚拍光，柔软长绒毛边缘和清晰 IP 角色设计质感。',
});

const writeOfficialPackArtifacts = async ({
  pack,
  characterBuffer,
  outputDir,
}) => {
  const packDir = path.join(outputDir, 'official-pack');
  fs.mkdirSync(packDir, { recursive: true });

  if (!pack.turnaroundSheetImage) {
    throw new Error('Generated official pack is missing turnaroundSheetImage.');
  }

  const turnaroundSheetPath = path.join(packDir, 'turnaroundSheet.png');
  await saveImageResult(pack.turnaroundSheetImage, turnaroundSheetPath);
  const turnaroundSheetBuffer = fs.readFileSync(turnaroundSheetPath);
  const turnaroundSheetDataUrl = imageDataUrlFromSavedFile(turnaroundSheetPath);
  const sourcePath = path.join(packDir, 'source.png');
  fs.writeFileSync(sourcePath, characterBuffer);
  const savedPack = {
    ...pack,
    turnaroundSheetImage: turnaroundSheetDataUrl,
    turnaroundImage: turnaroundSheetDataUrl,
  };
  const manifest = {
    id: savedPack.id,
    status: savedPack.status,
    source: {
      path: path.relative(ROOT, sourcePath),
      sha256: sha256Buffer(characterBuffer),
    },
    artifacts: {
      turnaroundSheet: {
        path: path.relative(ROOT, turnaroundSheetPath),
        sha256: sha256Buffer(turnaroundSheetBuffer),
        prompt: savedPack.identityPrompt,
        aspectRatio: '1:1',
      },
    },
    generationMode: savedPack.generationMode,
    generatedAt: new Date().toISOString(),
    review: {
      required: true,
      status: 'pending',
      note: 'Storyboard generation is blocked until the generated official pack passes high-fidelity review.',
    },
  };
  writeJson(path.join(packDir, 'manifest.json'), manifest);

  return { pack: savedPack, manifest };
};

const getOfficialPackPrimaryImage = (officialPack) =>
  officialPack.turnaroundSheetImage ||
  officialPack.turnaroundImage ||
  officialPack.heroImage ||
  officialPack.faceCloseupImage ||
  officialPack.silhouetteImage;

const cleanCharacter = (character, officialPack, packApproved) => ({
  ...character,
  visualPrompt: character.visualPrompt,
  coreFeatures: character.coreFeatures,
  negativePrompt: character.negativePrompt,
  referenceImage: packApproved ? getOfficialPackPrimaryImage(officialPack) : undefined,
  shapeReferenceImage: undefined,
  turnaround: undefined,
  status: packApproved ? 'completed' : 'pending',
  variations: [],
  casting: {
    sourceImage: officialPack.sourceImage,
    sourceType: 'official-upload',
    assessment: 'direct-lock',
    canonicalImage: packApproved ? getOfficialPackPrimaryImage(officialPack) : undefined,
    canonicalPrompt: character.casting?.canonicalPrompt || officialPack.identityPrompt,
    styleSummary: character.casting?.styleSummary,
    status: packApproved ? 'pack-approved' : 'pack-review',
    repairCandidates: [],
    officialPack: {
      ...officialPack,
      status: packApproved ? 'approved' : officialPack.status,
      fidelityChecklist: officialPack.fidelityChecklist.map((item) => ({
        ...item,
        status: packApproved ? 'pass' : item.status,
      })),
      approvedAt: packApproved ? Date.now() : undefined,
    },
    version: 1,
  },
});

const buildSceneAnchors = (scene) => ({
  spatialLayout: scene.contractAnchors?.spatialLayout || scene.location,
  lighting: scene.contractAnchors?.lighting || scene.time,
  colorTone: scene.contractAnchors?.colorTone || scene.visualPrompt,
  atmosphere: scene.contractAnchors?.atmosphere || scene.atmosphere,
});

const buildPropAnchors = (prop) => ({
  shape: prop.contractAnchors?.shape || prop.description,
  material: prop.contractAnchors?.material || prop.visualPrompt,
  markerDetails: prop.contractAnchors?.markerDetails || [prop.name, prop.category].filter(Boolean).join(' / '),
  colorTone: prop.contractAnchors?.colorTone,
});

const cleanVisualAsset = (asset, preserveApprovedReference = false, role = 'scene') => ({
  ...asset,
  referenceImage: preserveApprovedReference ? asset.referenceImage : undefined,
  shapeReferenceImage: preserveApprovedReference ? asset.shapeReferenceImage : undefined,
  reviewStatus: preserveApprovedReference && asset.referenceImage ? 'approved' : asset.reviewStatus,
  contractAnchors: preserveApprovedReference
    ? role === 'prop'
      ? buildPropAnchors(asset)
      : buildSceneAnchors(asset)
    : asset.contractAnchors,
  status: preserveApprovedReference ? asset.status : undefined,
});

const cleanShot = (shot) => {
  const {
    keyframes,
    nineGrid,
    interval,
    videoUrl,
    videoStatus,
    videoTaskId,
    qualityAssessment,
    ...rest
  } = shot;
  return {
    ...rest,
    keyframes: [],
  };
};

const buildCleanProject = (exportData, officialPack, packApproved, options = {}) => {
  const episode = exportData.stores?.episodes?.[0];
  if (!episode?.scriptData || !Array.isArray(episode.shots)) {
    throw new Error('Export JSON does not contain stores.episodes[0].scriptData and shots.');
  }

  const scriptData = structuredClone(episode.scriptData);
  scriptData.characters = (scriptData.characters || []).map((character) =>
    character.name === '小兽' || character.id === 'char_01'
      ? cleanCharacter(character, officialPack, packApproved)
      : {
          ...character,
          referenceImage: undefined,
          shapeReferenceImage: undefined,
          turnaround: undefined,
          variations: [],
        }
  );
  scriptData.scenes = (scriptData.scenes || []).map((scene) =>
    cleanVisualAsset(scene, options.scenePropAcceptance, 'scene')
  );
  scriptData.props = (scriptData.props || []).map((prop) =>
    cleanVisualAsset(prop, options.scenePropAcceptance, 'prop')
  );

  return {
    scriptData,
    shots: episode.shots.map(cleanShot),
  };
};

const writeJson = (filePath, data) => {
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const classifyAcceptanceError = (error) => {
  const message = String(error?.message || error || '');
  if (
    /api key|key is missing|missing api|unauthorized|forbidden|no available channel|channel|quota|permission|Some reference images could not be attached|expired scene\/prop|expired signed reference/i.test(
      message
    )
  ) {
    return 'blocked';
  }
  return 'failed';
};

const main = async () => {
  const options = parseArgs();
  const envInfo = loadDotEnv();

  globalThis.localStorage = new MemoryStorage();
  globalThis.window = {
    localStorage: globalThis.localStorage,
    location: { origin: 'https://rebuild.xima.ai' },
  };

  const { createServer } = await import('vite');
  const viteServer = await createServer({
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true },
  });

  const [
    shotService,
    visualService,
    consistencyService,
    modelRegistry,
    packGenerationService,
    castingConfigService,
    stageDirectorUtils,
    stageContractAcceptanceManifestService,
    sourceDerivedOfficialPackService,
    shotPanelPlanService,
    nodeAssetLockedStoryboardService,
    stageContractAcceptanceFixtureService,
    generationAuditService,
  ] = await Promise.all([
    viteServer.ssrLoadModule('/services/ai/shotService.ts'),
    viteServer.ssrLoadModule('/services/ai/visualService.ts'),
    viteServer.ssrLoadModule('/services/characterConsistencyService.ts'),
    viteServer.ssrLoadModule('/services/modelRegistry.ts'),
    viteServer.ssrLoadModule('/services/characterCastingPackGenerationService.ts'),
    viteServer.ssrLoadModule('/services/characterCastingConfigService.ts'),
    viteServer.ssrLoadModule('/components/StageDirector/utils.ts'),
    viteServer.ssrLoadModule('/services/stageContractAcceptanceManifestService.ts'),
    viteServer.ssrLoadModule('/services/sourceDerivedOfficialPackService.ts'),
    viteServer.ssrLoadModule('/services/shotPanelPlanService.ts'),
    viteServer.ssrLoadModule('/services/nodeAssetLockedStoryboardService.ts'),
    viteServer.ssrLoadModule('/services/stageContractAcceptanceFixtureService.ts'),
    viteServer.ssrLoadModule('/services/generationAuditService.ts'),
  ]);

  const {
    buildNineGridImageRequest,
    generateNineGridPanels,
    generateNineGridImage,
  } = shotService;
  const { generateImage } = visualService;
  const {
    formatCharacterIdentityBriefsForPrompt,
    formatIdentityShapeGuardsForPrompt,
    formatOfficialKeyframeIdentityLockForPrompt,
    getStoryboardIdentityShapeGuardsForShot,
    getShotCharacterIdentityBriefs,
    selectShotReferenceImages,
    selectStoryboardReferenceImages,
  } = consistencyService;
  const {
    loadRegistry,
    saveRegistry,
    getActiveImageModel,
    getActiveChatModel,
  } = modelRegistry;
  const {
    generateCharacterOfficialPack,
    shouldUseSourceDerivedOfficialPack,
  } = packGenerationService;
  const { generateCharacterCastingConfigFromImage } = castingConfigService;
  const {
    buildKeyframePrompt,
    getPropsInfoForShot,
  } = stageDirectorUtils;
  const {
    buildStageContractAcceptanceManifest,
    renderStageContractAcceptanceReport,
  } = stageContractAcceptanceManifestService;
  const { deriveSourceTurnaroundSheetDataUrlFromPngBuffer } = sourceDerivedOfficialPackService;
  const { buildShotPanelPlans, mapShotPanelAssets } = shotPanelPlanService;
  const { generateAssetLockedKeyframeDataUrl } = nodeAssetLockedStoryboardService;
  const { getStageContractAcceptanceFixtureEvidence } = stageContractAcceptanceFixtureService;
  const {
    buildGenerationAuditSummary,
    prepareStoryboardImageGenerationRequest,
    sanitizeGenerationAuditSnapshot,
  } = generationAuditService;

  const registry = loadRegistry();
  if (options.imageModel) registry.activeModels.image = options.imageModel;
  if (options.chatModel) registry.activeModels.chat = options.chatModel;
  saveRegistry(registry);

  fs.mkdirSync(options.outputDir, { recursive: true });

  const exportData = JSON.parse(fs.readFileSync(options.projectJson, 'utf8'));
  const { dataUrl: characterDataUrl, buffer: characterBuffer } = dataUrlFromFile(options.characterImage);
  const dimensions = readPngDimensions(characterBuffer);
  const activeImageModel = getActiveImageModel();
  const activeChatModel = getActiveChatModel();
  const inputProjectHash = crypto
    .createHash('sha256')
    .update(fs.readFileSync(options.projectJson))
    .digest('hex');

  const runStartedAt = new Date().toISOString();
  const productPathEvidence = [
    'services/modelRegistry.ts',
    'services/characterCastingPackGenerationService.ts',
    'services/characterConsistencyService.ts',
    'services/shotAssetContractService.ts',
    'services/shotPanelPlanService.ts',
    ...(options.keyframeAcceptance
      ? [
          'services/assetLockedStoryboardCompositionService.ts',
          'services/nodeAssetLockedStoryboardService.ts',
        ]
      : []),
    'services/ai/shotService.ts',
    'services/ai/visualService.ts',
    'services/generationAuditService.ts',
    'services/stageContractAcceptanceManifestService.ts',
    'services/stageContractAcceptanceFixtureService.ts',
  ];
  const summarizeShotAssetReference = (reference) => ({
    role: reference.role,
    sourceAssetId: reference.sourceAssetId,
    sourceAssetVersion: reference.sourceAssetVersion,
    authority: reference.authority,
    selected: reference.selected,
    dropReason: reference.dropReason,
    reviewStatus: reference.reviewStatus,
    contractAnchors: reference.contractAnchors,
  });
  const summarizeShotAssetBundle = (bundle, panelAssetMappings = []) => ({
    shotId: bundle.shotId,
    selectedReferences: bundle.selectedReferences.map(summarizeShotAssetReference),
    droppedReferences: bundle.droppedReferences.map(summarizeShotAssetReference),
    missingActionAssets: bundle.missingActionAssets,
    panelAssetMappings,
  });
  const summarizeStoryboardImageRequest = (request, audit) => ({
    prompt: request.prompt,
    negativePrompt: request.negativePrompt,
    aspectRatio: request.aspectRatio,
    referencePackType: request.options?.referencePackType,
    outputMode: request.options?.outputMode,
    layoutLabel: request.layoutLabel,
    referenceCount: request.referenceImages.length,
    referenceSourceAssetIds: audit.references
      .map((reference) => reference.sourceAssetId)
      .filter(Boolean),
    droppedReferenceSourceAssetIds: audit.droppedReferences
      .map((reference) => reference.sourceAssetId)
      .filter(Boolean),
    identityShapeGuards: audit.identityShapeGuards || [],
    providerRequestManifest: audit.providerRequestManifest,
  });
  const acceptanceFixtureId = options.scenePropAcceptance ? 'scene-prop-anchor' : 'xiaoshou-official-character';
  const buildAcceptanceManifest = (manualVerdict, extra = {}) =>
    buildStageContractAcceptanceManifest({
      ...(() => {
        const fixtureEvidence = getStageContractAcceptanceFixtureEvidence(acceptanceFixtureId);
        return {
          fixtureRequiredAssets: fixtureEvidence.requiredAssets,
          fixtureExpectedOutcomes: fixtureEvidence.expectedOutcomes,
          manualReviewChecklist: fixtureEvidence.manualReviewChecklist,
        };
      })(),
      runId: `character-casting-storyboard-${runStartedAt}`,
      phase: 'C',
      fixtureId: acceptanceFixtureId,
      provider: activeImageModel?.providerId || 'unknown',
      model: activeImageModel?.id || activeImageModel?.apiModel || 'unknown',
      inputProjectHash,
      productPathEvidence,
      manualVerdict,
      ...extra,
    });
  const collectFinalSourceAssetRefs = (approvedPack) => {
    const refs = [
      { id: approvedPack.id, role: 'character', reviewStatus: 'approved' },
      ...manifest.shots.flatMap((shot) =>
        (shot.shotAssetBundleSummary?.selectedReferences || [])
          .filter((reference) => ['scene', 'prop', 'action'].includes(reference.role))
          .map((reference) => ({
            id: reference.sourceAssetId,
            role: reference.role,
            version: reference.sourceAssetVersion,
            reviewStatus: reference.reviewStatus || 'pending-review',
          }))
      ),
    ];
    const seen = new Set();
    return refs.filter((ref) => {
      const key = `${ref.role}:${ref.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const manifest = {
    status: 'running',
    startedAt: runStartedAt,
    projectJson: options.projectJson,
    characterImage: options.characterImage,
    characterImageDimensions: dimensions,
    cleanStrategy:
      options.scenePropAcceptance
        ? 'Keep script text, scene/prop approved references and anchors, clear generated progress, and generate an official casting pack from xiaoshou.png before storyboard generation.'
        : 'Keep script text and base shot descriptions only; clear old visual assets and generated progress; generate an official casting pack from xiaoshou.png before storyboard generation.',
    envBackedRealRun: {
      required: true,
      dotenvPath: path.relative(ROOT, envInfo.path),
      dotenvExists: envInfo.exists,
      loadedVariableCount: envInfo.loadedVariableCount,
      note: 'Secrets are loaded from .env into process.env and are never written to artifacts.',
    },
    activeModels: {
      chat: activeChatModel?.id,
      image: activeImageModel?.id,
    },
    productPathEvidence,
    panelCount: options.panelCount,
    storyboardMoodPrompt: options.moodPrompt || undefined,
    packReview: {
      verdict: options.packVerdict,
      note: options.packReviewNote,
      storyboardRequiresApprovedGeneratedPack: true,
    },
    stageContractAcceptance: buildAcceptanceManifest('test-only', {
      nextAction: 'Runner is preparing real-model pack generation; no generated output has been reviewed yet.',
    }),
    shots: [],
  };
  const inferArtifactMediaType = (artifactPath) => {
    const ext = path.extname(artifactPath).toLowerCase();
    if (ext === '.png') return 'image/png';
    if (ext === '.json') return 'application/json';
    if (ext === '.md') return 'text/markdown';
    if (ext === '.txt') return 'text/plain';
    return 'application/octet-stream';
  };
  const artifactRefFromPath = (artifactPath) => {
    if (!artifactPath) return null;
    const absolutePath = path.isAbsolute(artifactPath)
      ? artifactPath
      : path.resolve(ROOT, artifactPath);
    if (!fs.existsSync(absolutePath)) return null;
    const buffer = fs.readFileSync(absolutePath);
    return {
      path: path.relative(ROOT, absolutePath),
      sha256: sha256Buffer(buffer),
      mediaType: inferArtifactMediaType(absolutePath),
      bytes: buffer.length,
    };
  };
  const buildStageProviderRequestFromImageAudit = (shot) => {
    const requestManifest = shot?.storyboardImageRequest?.providerRequestManifest;
    if (!requestManifest) return undefined;
    const outputArtifact = artifactRefFromPath(shot.imagePath);
    const inlineDataParts = requestManifest.inlineDataParts || [];
    return {
      endpoint: requestManifest.endpoint,
      body: {
        apiFormat: requestManifest.apiFormat,
        model: requestManifest.model,
        aspectRatio: requestManifest.aspectRatio,
        promptLength: requestManifest.promptLength,
        promptCompaction: requestManifest.promptCompaction,
        partsLength: requestManifest.partsLength,
        identityShapeGuards: (requestManifest.identityShapeGuards || []).map((guard) => ({
          characterId: guard.characterId,
          characterName: guard.characterName,
          version: guard.version,
          source: guard.source,
          status: guard.status,
          summary: guard.summary,
        })),
        inlineDataParts: inlineDataParts.map((part) => ({
          field: part.field,
          sourceAssetId: part.sourceAssetId,
          digest: part.digest,
          mimeType: part.mimeType,
          criticalIdentity: part.criticalIdentity,
        })),
      },
      inputImageDigests: inlineDataParts.map((part) => ({
        field: part.field,
        sourceAssetId: part.sourceAssetId,
        digest: part.digest,
      })),
      outputHash: outputArtifact?.sha256,
    };
  };
  const getFinalStoryboardProviderRequest = () =>
    manifest.shots
      .map((shot) => buildStageProviderRequestFromImageAudit(shot))
      .find(Boolean);
  const collectAcceptanceArtifacts = () => {
    const artifactPaths = [
      manifest.pack?.source?.path,
      manifest.pack?.artifacts?.turnaroundSheet?.path,
      ...manifest.shots.flatMap((shot) => [
        shot.panelsPath,
        shot.panelPlansPath,
        shot.generationAuditPath,
        shot.imagePath,
        shot.keyframeAcceptance?.imagePath,
        ...(shot.keyframeAcceptance?.frames || []).map((frame) => frame.imagePath),
      ]),
    ].filter(Boolean);
    const dedupedPaths = Array.from(new Set(artifactPaths));
    return dedupedPaths
      .map(artifactRefFromPath)
      .filter(Boolean);
  };
  const writeAcceptanceReport = () => {
    if (!manifest.stageContractAcceptance) return;
    fs.writeFileSync(
      path.join(options.outputDir, 'report.md'),
      renderStageContractAcceptanceReport(manifest.stageContractAcceptance),
      'utf8'
    );
  };

  writeJson(path.join(options.outputDir, 'manifest.json'), manifest);

  if (!envInfo.exists) {
    manifest.status = 'blocked';
    manifest.blockedAt = new Date().toISOString();
    manifest.error = {
      name: 'MissingDotEnv',
      message: 'Project root .env is required for final real acceptance.',
      classification: 'Missing real-model credentials',
    };
    manifest.stageContractAcceptance = buildAcceptanceManifest('blocked', {
      blockedReason: 'Project root .env is required for final real acceptance.',
      nextAction: 'Configure real provider credentials and rerun the acceptance runner.',
    });
    writeAcceptanceReport();
    writeJson(path.join(options.outputDir, 'manifest.json'), manifest);
    console.error('[acceptance] Blocked: project root .env is required for final real acceptance.');
    process.exitCode = 1;
    return;
  }

  try {
    const episode = exportData.stores?.episodes?.[0];
    const sourceCharacter = episode?.scriptData?.characters?.find(
      (character) => character.name === '小兽' || character.id === 'char_01'
    );
    if (!sourceCharacter) {
      throw new Error('Export JSON does not contain target character 小兽 / char_01.');
    }

    manifest.castingConfig = {
      status: 'generating',
      source: 'uploaded-character-image',
    };
    manifest.pack = {
      status: 'pending_casting_config',
      outputDir: path.relative(ROOT, path.join(options.outputDir, 'official-pack')),
    };
    writeJson(path.join(options.outputDir, 'manifest.json'), manifest);

    console.log('[acceptance] Generating character casting config from uploaded image');
    let castingConfig;
    try {
      castingConfig = await generateCharacterCastingConfigFromImage({
        character: sourceCharacter,
        sourceImage: characterDataUrl,
        visualStyle: episode.scriptData?.visualStyle || '3d-animation',
        language: episode.scriptData?.language || '中文',
        model: options.chatModel || activeChatModel?.id,
      });
      manifest.castingConfig = {
        status: 'generated',
        visualPrompt: castingConfig.visualPrompt,
        coreFeatures: castingConfig.coreFeatures,
        negativePrompt: castingConfig.negativePrompt,
        canonicalPrompt: castingConfig.canonicalPrompt,
        styleSummary: castingConfig.styleSummary,
      };
    } catch (configError) {
      if (!shouldUseSourceDerivedOfficialPack(dimensions)) {
        throw configError;
      }
      castingConfig = buildXiaoshouSourceDerivedCastingConfig(sourceCharacter);
      manifest.castingConfig = {
        status: 'source-derived-fallback',
        reason:
          'Chat model did not return a complete casting config; source image is a multi-view pack, so the runner uses explicit Xiaoshou fixture anchors and source-derived official pack generation.',
        upstreamError: String(configError?.message || configError),
        visualPrompt: castingConfig.visualPrompt,
        coreFeatures: castingConfig.coreFeatures,
        negativePrompt: castingConfig.negativePrompt,
        canonicalPrompt: castingConfig.canonicalPrompt,
        styleSummary: castingConfig.styleSummary,
      };
    }
    const enrichedCharacter = {
      ...sourceCharacter,
      visualPrompt: castingConfig.visualPrompt || sourceCharacter.visualPrompt,
      coreFeatures: castingConfig.coreFeatures || sourceCharacter.coreFeatures,
      negativePrompt: castingConfig.negativePrompt || sourceCharacter.negativePrompt,
      casting: {
        ...(sourceCharacter.casting || {}),
        sourceImage: characterDataUrl,
        canonicalPrompt: castingConfig.canonicalPrompt,
        styleSummary: castingConfig.styleSummary,
      },
    };
    manifest.pack.status = 'generating';
    writeJson(path.join(options.outputDir, 'manifest.json'), manifest);

    console.log('[acceptance] Generating official 3x3 turnaround pack');
    const rawGeneratedPack = await generateCharacterOfficialPack({
      character: enrichedCharacter,
      sourceImage: characterDataUrl,
      sourceImageDimensions: dimensions,
      visualStyle: episode.scriptData?.visualStyle || '3d-animation',
      identityAnchor: castingConfig.coreFeatures || XIAOSHOU_IDENTITY_ANCHOR,
      deriveSourcePackImage: async () => deriveSourceTurnaroundSheetDataUrlFromPngBuffer(characterBuffer),
      generateImage,
    });
    const { pack: generatedPack, manifest: packManifest } = await writeOfficialPackArtifacts({
      pack: rawGeneratedPack,
      characterBuffer,
      outputDir: options.outputDir,
    });

    manifest.pack = {
      id: generatedPack.id,
      status: generatedPack.status,
      manifestPath: path.relative(ROOT, path.join(options.outputDir, 'official-pack/manifest.json')),
      source: packManifest.source,
      artifacts: packManifest.artifacts,
      generationMode: generatedPack.generationMode,
      reviewRequired: true,
    };
    writeJson(path.join(options.outputDir, 'manifest.json'), manifest);

    if (options.packVerdict === 'fail') {
      manifest.status = 'failed_pack_review';
      manifest.completedAt = new Date().toISOString();
      manifest.pack.status = 'rejected';
      manifest.pack.review = {
        verdict: 'fail',
        note: options.packReviewNote || 'Generated official pack failed high-fidelity review.',
      };
      manifest.acceptanceConclusion =
        'fail: generated official pack did not pass high-fidelity review; storyboard generation was not started.';
      manifest.stageContractAcceptance = buildAcceptanceManifest('fail', {
        sourceAssetIds: [{ id: generatedPack.id, role: 'character', reviewStatus: 'rejected' }],
        artifacts: collectAcceptanceArtifacts(),
        fallbackPolicy: 'none',
        nextAction: 'Regenerate or repair the official pack before storyboard acceptance.',
      });
      writeAcceptanceReport();
      writeJson(path.join(options.outputDir, 'manifest.json'), manifest);
      console.error('[acceptance] Pack review failed. Storyboard generation skipped.');
      process.exitCode = 1;
      return;
    }

    if (options.packVerdict !== 'pass') {
      manifest.status = 'pack_pending_human_review';
      manifest.completedAt = new Date().toISOString();
      manifest.pack.status = 'review';
      manifest.pack.review = {
        verdict: 'pending',
        note:
          options.packReviewNote ||
          'Generated official pack must be inspected before storyboard generation.',
      };
      manifest.acceptanceConclusion =
        'pending-pack-review: generated official pack must pass high-fidelity review before storyboard generation.';
      manifest.stageContractAcceptance = buildAcceptanceManifest('pending-review', {
        sourceAssetIds: [{ id: generatedPack.id, role: 'character', reviewStatus: 'pending-review' }],
        artifacts: collectAcceptanceArtifacts(),
        fallbackPolicy: 'none',
        nextAction: 'Manually review the generated official pack and rerun with --pack-verdict pass only if it passes.',
      });
      writeAcceptanceReport();
      writeJson(path.join(options.outputDir, 'manifest.json'), manifest);
      console.log('[acceptance] Generated official pack. Storyboard generation is blocked pending pack review.');
      console.log(`[acceptance] Output: ${options.outputDir}`);
      return;
    }

    const approvedPack = {
      ...generatedPack,
      status: 'approved',
      fidelityChecklist: generatedPack.fidelityChecklist.map((item) => ({ ...item, status: 'pass' })),
      approvedAt: Date.now(),
    };
    const enrichedExportData = structuredClone(exportData);
    const enrichedEpisode = enrichedExportData.stores?.episodes?.[0];
    if (enrichedEpisode?.scriptData?.characters) {
      enrichedEpisode.scriptData.characters = enrichedEpisode.scriptData.characters.map((character) =>
        character.name === '小兽' || character.id === 'char_01'
          ? enrichedCharacter
          : character
      );
    }
    const cleanProject = buildCleanProject(enrichedExportData, approvedPack, true, {
      scenePropAcceptance: options.scenePropAcceptance,
    });
    const selectedShots = cleanProject.shots.slice(
      0,
      Number.isFinite(options.limit) ? Math.max(0, options.limit) : cleanProject.shots.length
    );

    writeJson(path.join(options.outputDir, 'clean-project-summary.json'), {
      characters: cleanProject.scriptData.characters.map((character) => ({
        id: character.id,
        name: character.name,
        hasReferenceImage: Boolean(character.referenceImage),
        hasTurnaround: Boolean(character.turnaround),
        hasCasting: Boolean(character.casting?.canonicalImage),
        hasOfficialPack: Boolean(character.casting?.officialPack),
        officialPackStatus: character.casting?.officialPack?.status,
        officialPackImageCount: [
          character.casting?.officialPack?.turnaroundSheetImage,
          character.casting?.officialPack?.turnaroundImage,
          character.casting?.officialPack?.heroImage,
          character.casting?.officialPack?.faceCloseupImage,
          character.casting?.officialPack?.silhouetteImage,
          character.casting?.officialPack?.materialSwatchImage,
          character.casting?.officialPack?.sourceImage,
        ].filter(Boolean).length,
      })),
      scenes: cleanProject.scriptData.scenes.map((scene) => ({
        id: scene.id,
        location: scene.location,
        hasReferenceImage: Boolean(scene.referenceImage),
      })),
      props: cleanProject.scriptData.props.map((prop) => ({
        id: prop.id,
        name: prop.name,
        hasReferenceImage: Boolean(prop.referenceImage),
      })),
      shots: cleanProject.shots.map((shot) => ({
        id: shot.id,
        sceneId: shot.sceneId,
        characters: shot.characters,
        props: shot.props,
        keyframes: shot.keyframes?.length || 0,
        hasNineGrid: Boolean(shot.nineGrid),
        hasVideo: Boolean(shot.videoUrl || shot.interval?.videoUrl),
      })),
    });

    for (const [index, shot] of selectedShots.entries()) {
      const scene =
        cleanProject.scriptData.scenes.find((item) => String(item.id) === String(shot.sceneId)) ||
        {};
      const sceneInfo = {
        location: scene.location || '未指定',
        time: scene.time || '未指定',
        atmosphere: scene.atmosphere || '未指定',
      };
      const sceneInfoForPanels = options.moodPrompt
        ? {
            ...sceneInfo,
            location: `${sceneInfo.location}; mood-guided environment: dreamlike fantasy forest, ancient glowing tree scale, suspended bridge, luminous creek, mist and cloud depth.`,
            atmosphere: `${sceneInfo.atmosphere}; mood-guided cinematography: ${options.moodPrompt}`,
          }
        : sceneInfo;
      const characterIdentityBriefs = getShotCharacterIdentityBriefs(shot, cleanProject.scriptData);
      const referenceSelection = selectStoryboardReferenceImages(shot, cleanProject.scriptData, 5);
      const shotLabel = `${String(index + 1).padStart(2, '0')}-${shot.id}`;
      const shotRecord = {
        id: shot.id,
        sceneId: shot.sceneId,
        actionSummary: shot.actionSummary,
        cameraMovement: shot.cameraMovement,
        referenceCount: referenceSelection.images.length,
        shotAssetBundleSummary: summarizeShotAssetBundle(referenceSelection.assetBundle),
        hasOfficialCharacterLock: referenceSelection.hasOfficialCharacterLock,
        referencePackType: referenceSelection.hasOfficialCharacterLock ? 'character-pack-lock' : 'shot',
        sceneInfoForPanels,
        status: 'running',
      };
      manifest.shots.push(shotRecord);
      writeJson(path.join(options.outputDir, 'manifest.json'), manifest);

      console.log(`[acceptance] Generating panels for ${shot.id} (${index + 1}/${selectedShots.length})`);
      const panels = await generateNineGridPanels(
        shot.actionSummary,
        shot.cameraMovement,
        sceneInfoForPanels,
        characterIdentityBriefs,
        cleanProject.scriptData.visualStyle || '3d-animation',
        options.chatModel || cleanProject.scriptData.shotGenerationModel,
        options.panelCount
      );

      const panelPlans = buildShotPanelPlans(shot, panels);
      const panelAssetMappings = mapShotPanelAssets(panelPlans, referenceSelection.assetBundle);
      shotRecord.shotAssetBundleSummary = summarizeShotAssetBundle(
        referenceSelection.assetBundle,
        panelAssetMappings
      );
      const panelsPath = path.join(options.outputDir, `${shotLabel}-panels.json`);
      const panelPlansPath = path.join(options.outputDir, `${shotLabel}-panel-plans.json`);
      writeJson(panelsPath, panels);
      writeJson(panelPlansPath, {
        panelPlans,
        panelAssetMappings,
      });

      console.log(`[acceptance] Generating storyboard image for ${shot.id}`);
      const characterIdentityPromptPrefix = formatCharacterIdentityBriefsForPrompt(characterIdentityBriefs);
      const identityShapeGuards = getStoryboardIdentityShapeGuardsForShot(shot, cleanProject.scriptData);
      const identityShapeGuardPrompt = formatIdentityShapeGuardsForPrompt(identityShapeGuards);
      const referencePackType = referenceSelection.hasOfficialCharacterLock ? 'character-pack-lock' : 'shot';
      const storyboardMoodPrompt = options.moodPrompt
        ? [
            'STORYBOARD MOOD REFERENCE:',
            options.moodPrompt,
            'Use this only for cinematography, color palette, lighting, atmosphere, environment scale, and shot feeling.',
            'Do not copy any watermark, logo, readable text, non-Xiaoshou body parts, tail, or alternate character design from the mood reference.',
          ].join('\n')
        : '';
      const promptPrefix = [
        characterIdentityPromptPrefix,
        identityShapeGuardPrompt,
        storyboardMoodPrompt,
        'OFFICIAL CASTING ACCEPTANCE: The mint-green fluffy Xiaoshou character in the official reference must stay the same character across all panels. Preserve cat-ear silhouette, round plush body, large green eyes, pink cheeks and paws, white flower, gold ear ring, soft fuzzy material, and cute toy-like rendering. Do not turn it into another animal, generic mascot, human, dog, or different creature.',
      ].filter(Boolean).join('\n\n');
      const storyboardImageRequest = buildNineGridImageRequest(
        panels,
        referenceSelection.images,
        cleanProject.scriptData.visualStyle || '3d-animation',
        '16:9',
        {
          hasTurnaround: referenceSelection.hasTurnaround,
          panelCount: options.panelCount,
          promptPrefix,
          referencePackType,
        }
      );
      const preparedStoryboardImageRequest = prepareStoryboardImageGenerationRequest({
        payload: {
          prompt: storyboardImageRequest.prompt,
          negativePrompt: storyboardImageRequest.negativePrompt,
          renderer: 'model',
          referencePackType,
          panels,
          referenceImages: storyboardImageRequest.referenceImages,
          visualStyle: cleanProject.scriptData.visualStyle || '3d-animation',
          aspectRatio: storyboardImageRequest.aspectRatio,
          options: {
            hasTurnaround: referenceSelection.hasTurnaround,
            panelCount: options.panelCount,
            promptPrefix,
            referencePackType,
          },
        },
        audit: {
          shotId: shot.id,
          modelId: getActiveImageModel()?.id || 'unknown',
          identityShapeGuards,
          selectedReferences: referenceSelection.assetBundle.selectedReferences,
          droppedReferences: referenceSelection.assetBundle.droppedReferences,
        },
      });
      const generationAuditSummary = buildGenerationAuditSummary(preparedStoryboardImageRequest.audit);
      const generationAuditPath = path.join(options.outputDir, `${shotLabel}-generation-audit.json`);
      writeJson(generationAuditPath, sanitizeGenerationAuditSnapshot(preparedStoryboardImageRequest.audit));
      Object.assign(shotRecord, {
        storyboardImageRequest: summarizeStoryboardImageRequest(
          storyboardImageRequest,
          preparedStoryboardImageRequest.audit
        ),
        storyboardMoodPrompt: options.moodPrompt || undefined,
        generationAuditPath: path.relative(ROOT, generationAuditPath),
        generationAuditSummary: generationAuditSummary,
      });
      writeJson(path.join(options.outputDir, 'manifest.json'), manifest);

      const imageUrl = await generateNineGridImage(
        preparedStoryboardImageRequest.payload.panels,
        preparedStoryboardImageRequest.payload.referenceImages,
        preparedStoryboardImageRequest.payload.visualStyle,
        preparedStoryboardImageRequest.payload.aspectRatio,
        preparedStoryboardImageRequest.payload.options
      );

      const imagePath = path.join(options.outputDir, `${shotLabel}-storyboard.png`);
      await saveImageResult(imageUrl, imagePath);

      Object.assign(shotRecord, {
        status: 'generated',
        panelsPath: path.relative(ROOT, panelsPath),
        panelPlansPath: path.relative(ROOT, panelPlansPath),
        panelAssetMappings,
        imagePath: path.relative(ROOT, imagePath),
        imageGenerationMode: 'model-redraw',
        characterAssetPolicy: 'The image model redraws the storyboard from official identity references, scene/action anchors, and prompt constraints.',
        humanVerdictRequired: true,
      });

      if (options.keyframeAcceptance && index === 0) {
        const keyframeReferenceSelection = selectShotReferenceImages(shot, cleanProject.scriptData, 5);
        const keyframeReferencePackType = keyframeReferenceSelection.hasOfficialCharacterLock
          ? 'character-pack-lock'
          : 'shot';
        const keyframeFrames = [];
        for (const frameType of ['start', 'end']) {
          let keyframePrompt = buildKeyframePrompt(
            shot.actionSummary,
            cleanProject.scriptData.visualStyle || '3d-animation',
            shot.cameraMovement || '',
            frameType,
            getPropsInfoForShot(shot, cleanProject.scriptData)
          );
          if (keyframeReferenceSelection.hasOfficialCharacterLock) {
            const identityShapeGuards = getStoryboardIdentityShapeGuardsForShot(shot, cleanProject.scriptData);
            const identityPrompt = formatOfficialKeyframeIdentityLockForPrompt(
              getShotCharacterIdentityBriefs(shot, cleanProject.scriptData),
              identityShapeGuards
            );
            keyframePrompt = `${identityPrompt}

${keyframePrompt}`;
          }
          const useAssetLockedKeyframe =
            keyframeReferenceSelection.hasOfficialCharacterLock &&
            generatedPack.turnaroundSheetImage;
          const keyframeImageUrl = useAssetLockedKeyframe
            ? generateAssetLockedKeyframeDataUrl({
                turnaroundSheetImage: generatedPack.turnaroundSheetImage,
                frameType,
              })
            : await generateImage(
                keyframePrompt,
                keyframeReferenceSelection.images,
                '16:9',
                false,
                keyframeReferenceSelection.hasTurnaround,
                generatedPack.negativePrompt,
                { referencePackType: keyframeReferencePackType }
              );
          const keyframeImageGenerationMode = useAssetLockedKeyframe ? 'asset-locked-fallback' : 'model-redraw';
          const keyframePath = path.join(options.outputDir, `${shotLabel}-${frameType}-keyframe.png`);
          await saveImageResult(keyframeImageUrl, keyframePath);
          keyframeFrames.push({
            type: frameType,
            imagePath: path.relative(ROOT, keyframePath),
            referencePackType: keyframeReferencePackType,
            referenceCount: keyframeReferenceSelection.images.length,
            keyframeImageGenerationMode,
            characterAssetPolicy:
              useAssetLockedKeyframe
                ? 'The keyframe character pixels are composited from the approved official pack as fallback/debug evidence, not official keyframe acceptance.'
                : 'The keyframe is model-generated from references and prompt constraints; human review must check identity drift.',
            humanVerdictRequired: true,
          });
        }
        Object.assign(shotRecord, {
          keyframeAcceptance: {
            status: 'generated_pending_human_review',
            type: 'start',
            imagePath: keyframeFrames[0]?.imagePath,
            referencePackType: keyframeReferencePackType,
            referenceCount: keyframeReferenceSelection.images.length,
            keyframeImageGenerationMode: keyframeFrames[0]?.keyframeImageGenerationMode,
            characterAssetPolicy: keyframeFrames[0]?.characterAssetPolicy,
            frames: keyframeFrames,
            humanVerdictRequired: true,
          },
        });
      }
      writeJson(path.join(options.outputDir, 'manifest.json'), manifest);
    }

    manifest.status = 'generated_pending_human_review';
    manifest.completedAt = new Date().toISOString();
    manifest.acceptanceConclusion =
      options.keyframeAcceptance
        ? 'pending-human-review: generated storyboard and keyframe acceptance images must be visually inspected for character drift before pass/fail.'
        : 'pending-human-review: generated image must be visually inspected for character drift before pass/fail.';
      manifest.stageContractAcceptance = buildAcceptanceManifest('pending-review', {
        sourceAssetIds: collectFinalSourceAssetRefs(approvedPack),
        shotAssetBundleSummary: manifest.shots.map((shot) => shot.shotAssetBundleSummary).filter(Boolean),
        generationAuditSummaries: manifest.shots.map((shot) => shot.generationAuditSummary).filter(Boolean),
        providerRequest: getFinalStoryboardProviderRequest(),
        artifacts: collectAcceptanceArtifacts(),
        fallbackPolicy: 'none',
        nextAction: 'Manually review generated artifacts before recording pass/fail.',
    });
    writeAcceptanceReport();
    writeJson(path.join(options.outputDir, 'manifest.json'), manifest);
    console.log(`[acceptance] Generated ${selectedShots.length} storyboard image(s).`);
    console.log(`[acceptance] Output: ${options.outputDir}`);
  } catch (error) {
    const status = classifyAcceptanceError(error);
    const isReferenceTransportBlocked = /Some reference images could not be attached|expired scene\/prop|expired signed reference/i.test(
      String(error?.message || error || '')
    );
    manifest.status = status;
    manifest.failedAt = new Date().toISOString();
    manifest.error = {
      name: error?.name,
      message: error?.message || String(error),
      classification: status === 'blocked' ? 'Real model execution blocked' : 'Generation failure',
    };
    manifest.stageContractAcceptance = buildAcceptanceManifest(status === 'blocked' ? 'blocked' : 'fail', {
      artifacts: collectAcceptanceArtifacts(),
      generationAuditSummaries: manifest.shots.map((shot) => shot.generationAuditSummary).filter(Boolean),
      providerRequest: getFinalStoryboardProviderRequest(),
      shotAssetBundleSummary: manifest.shots.map((shot) => shot.shotAssetBundleSummary).filter(Boolean),
      blockedReason: status === 'blocked' ? (error?.message || String(error)) : undefined,
      nextAction: status === 'blocked'
        ? isReferenceTransportBlocked
          ? 'Refresh or re-upload expired scene/prop reference images, then rerun the product-equivalent acceptance runner.'
          : 'Resolve provider/model credentials, quota, channel, or platform availability before rerun.'
        : 'Inspect runner failure and fix generation path before rerun.',
    });
    writeAcceptanceReport();
    writeJson(path.join(options.outputDir, 'manifest.json'), manifest);
    console.error('[acceptance] Failed:', error);
    process.exitCode = 1;
  } finally {
    await viteServer.close();
  }
};

await main();
