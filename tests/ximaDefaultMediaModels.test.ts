import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('uses Xima GPT Image 2 as the default image model and keeps Gemini image models available', () => {
  const typeSource = read('types/model.ts');
  const modelConfigSource = read('services/modelConfigService.ts');

  assert.match(typeSource, /DEFAULT_ACTIVE_MODELS:\s*ActiveModels\s*=\s*\{[\s\S]*image:\s*'azure-gpt-image-2'/);
  assert.match(typeSource, /DEFAULT_ACTIVE_MODELS:\s*ActiveModels\s*=\s*\{[\s\S]*video:\s*'xima-doubao-seedance-2-0-260128'/);
  assert.match(typeSource, /id:\s*'azure-gpt-image-2'[\s\S]*apiModel:\s*'azure\/gpt-image-2'[\s\S]*providerId:\s*'antsk'[\s\S]*endpoint:\s*'\/v1\/images\/generations'[\s\S]*params:\s*\{ \.\.\.DEFAULT_IMAGE_PARAMS_OPENAI \}/);
  assert.match(typeSource, /id:\s*'gemini-3-pro-image-preview'[\s\S]*providerId:\s*'antsk'[\s\S]*endpoint:\s*'\/v1beta\/models\/gemini-3-pro-image-preview:generateContent'[\s\S]*params:\s*\{ \.\.\.DEFAULT_IMAGE_PARAMS \}/);
  assert.match(typeSource, /id:\s*'xima-doubao-seedance-2-0-260128'[\s\S]*apiModel:\s*'xima\/doubao-seedance-2-0-260128'[\s\S]*providerId:\s*'antsk'[\s\S]*endpoint:\s*'\/v1\/videos'/);
  assert.match(typeSource, /id:\s*'xima-doubao-seedance-2-0-fast-260128'[\s\S]*apiModel:\s*'xima\/doubao-seedance-2-0-fast-260128'[\s\S]*providerId:\s*'antsk'[\s\S]*endpoint:\s*'\/v1\/videos'/);

  assert.match(modelConfigSource, /const DEFAULT_IMAGE_MODEL_NAME = 'azure\/gpt-image-2'/);
  assert.match(modelConfigSource, /const DEFAULT_IMAGE_ENDPOINT = '\/v1\/images\/generations'/);
  assert.match(modelConfigSource, /imageModel:\s*\{[\s\S]*modelName:\s*DEFAULT_IMAGE_MODEL_NAME[\s\S]*endpoint:\s*DEFAULT_IMAGE_ENDPOINT/);
  assert.match(modelConfigSource, /const DEFAULT_VIDEO_MODEL_NAME = 'xima\/doubao-seedance-2-0-260128'/);
  assert.match(modelConfigSource, /modelName:\s*DEFAULT_VIDEO_MODEL_NAME/);
  assert.match(modelConfigSource, /endpoint:\s*'\/v1\/videos'/);
});

test('uses formal Xima Veo model ids and removes unsupported Xima video aliases from built-ins', () => {
  const typeSource = read('types/model.ts');
  const modelConfigSource = read('services/modelConfigService.ts');

  [
    'veo-3.0-generate-001',
    'veo-3.1-generate-001',
    'veo-3.1-fast-generate-001',
    'veo-3.1-lite-generate-001',
  ].forEach((modelId) => {
    assert.match(typeSource, new RegExp(`id:\\s*'${modelId}'[\\s\\S]*apiModel:\\s*'${modelId}'[\\s\\S]*endpoint:\\s*'\\/v1\\/videos'`));
  });

  assert.doesNotMatch(typeSource, /id:\s*'veo_3_1-fast'/);
  assert.doesNotMatch(typeSource, /id:\s*'sora-2'/);
  assert.doesNotMatch(typeSource, /id:\s*'doubao-seedance-1-5-pro'/);
  assert.doesNotMatch(modelConfigSource, /Sora-2/);
  assert.doesNotMatch(modelConfigSource, /Doubao Seedance 1\.5 Pro \(内置\)/);
});

test('removes unsupported legacy image models from built-in selectable lists', () => {
  const typeSource = read('types/model.ts');
  const modelConfigSource = read('services/modelConfigService.ts');

  assert.doesNotMatch(typeSource, /id:\s*'gpt-image-1\.5'/);
  assert.doesNotMatch(typeSource, /id:\s*'gpt-image-1-mini'/);
  assert.doesNotMatch(typeSource, /id:\s*'xima-doubao-seedream-5-0-260128'/);
  assert.doesNotMatch(modelConfigSource, /GPT Image 1\.5/);
  assert.doesNotMatch(modelConfigSource, /GPT Image 1 Mini/);
  assert.doesNotMatch(modelConfigSource, /Doubao Seedream 5\.0/);
  assert.match(typeSource, /id:\s*'gemini-3-pro-image-preview'/);
});

test('uses larger default image sizes for Xima doubao seedream models', () => {
  const source = read('services/imageModelUtils.ts');

  assert.match(source, /const isDoubaoSeedreamModel = .*doubao-seedream/i);
  assert.match(source, /case '9:16':[\s\S]*return '1440x2560'/);
  assert.match(source, /case '1:1':[\s\S]*return '2048x2048'/);
  assert.match(source, /case '16:9':[\s\S]*return '2560x1440'/);
  assert.match(source, /return '1536x1024'/);
});

test('migrates legacy Xima media active models to current defaults without dropping Gemini choices', () => {
  const source = read('services/modelRegistry.ts');

  assert.match(source, /legacyXimaImageModelIds/);
  assert.match(source, /'xima-doubao-seedream-5-0-260128'/);
  assert.match(source, /legacyXimaVideoModelIds/);
  assert.doesNotMatch(source, /legacyXimaImageModelIds\s*=\s*\[[\s\S]*gemini-3-pro-image-preview/);
  assert.match(source, /parsed\.activeModels\.image = DEFAULT_ACTIVE_MODELS\.image/);
  assert.match(source, /parsed\.activeModels\.video = DEFAULT_ACTIVE_MODELS\.video/);
});

test('migrates legacy Veo video ids to the formal Xima Veo fast id', () => {
  const registrySource = read('services/modelRegistry.ts');
  const modelConfigSource = read('services/modelConfigService.ts');
  const storageSource = read('services/storageService.ts');
  const migrationSource = read('services/migrationService.ts');

  assert.match(registrySource, /'veo_3_1-fast'/);
  assert.match(registrySource, /parsed\.activeModels\.video = 'veo-3\.1-fast-generate-001'/);
  assert.match(modelConfigSource, /parsed\.currentConfig\.videoModel\.modelName = 'veo-3\.1-fast-generate-001'/);
  assert.match(storageSource, /s\.videoModel = 'veo-3\.1-fast-generate-001'/);
  assert.match(migrationSource, /shot\.videoModel = 'veo-3\.1-fast-generate-001'/);
});

test('legacy model config migration preserves explicit Gemini image model selections', () => {
  const source = read('services/modelConfigService.ts');

  assert.doesNotMatch(source, /LEGACY_XIMA_IMAGE_MODEL_NAMES\s*=\s*\[[^\]]*gemini-3-pro-image-preview/);
  assert.match(source, /LEGACY_XIMA_IMAGE_MODEL_NAMES\.includes\(imageModelName\)[\s\S]*parsed\.currentConfig\.imageModel\.modelName = DEFAULT_IMAGE_MODEL_NAME/);
  assert.match(source, /const GEMINI_IMAGE_MODEL_NAMES = \[[\s\S]*'gemini-3-pro-image-preview'/);
  assert.match(source, /GPT Image 2[\s\S]*Xima 当前默认图片模型/);
  assert.match(source, /Gemini 3 Pro Image[\s\S]*可选内置图片模型/);
});

test('routes Xima doubao video alias through doubao task family instead of unknown', () => {
  const source = read('components/StageDirector/utils.ts');

  assert.match(source, /const normalized = raw\.toLowerCase\(\)/);
  assert.match(source, /normalized\.startsWith\('xima-doubao-seedance'\)/);
  assert.match(source, /return raw\.slice\('xima-'\.length\)/);
  assert.match(source, /id\.startsWith\('doubao-seedance'\)/);
});

test('does not force Xima /v1/videos doubao model into volcengine task mode', () => {
  const source = read('services/ai/videoService.ts');

  assert.match(source, /const resolvedEndpoint = \(resolvedVideoModel as any\)\?\.endpoint \|\| ''/);
  assert.match(source, /const isVolcengineTaskMode =/);
  assert.match(source, /resolvedEndpoint\.includes\('\/contents\/generations\/tasks'\)/);
  assert.match(source, /resolvedVideoModel as any\)\?\.providerId/);
});

test('keeps the resolved Xima video api base when async requests use doubao apiModel', () => {
  const source = read('services/ai/videoService.ts');

  assert.match(source, /const generateVideoAsync = async \([\s\S]*apiKey: string,[\s\S]*apiBase: string,[\s\S]*modelName: string = 'sora-2'/);
  assert.doesNotMatch(source, /const apiBase = getApiBase\('video', resolvedModelName\)/);
  assert.match(source, /return generateVideoAsync\([\s\S]*apiKey,[\s\S]*apiBase,[\s\S]*requestModel \|\| resolvedVideoModelId \|\| 'sora-2'/);
});

test('creates Apiflow video tasks as JSON on the existing videos endpoint', () => {
  const source = read('services/ai/videoService.ts');

  assert.match(source, /const isApiflowVideoModel = \(modelName: string\): boolean =>/);
  assert.match(source, /isApiflowVideoModel\(resolvedModelName\)/);
  assert.match(source, /isSeedanceOfficialRoleVideoModel\(resolvedModelName\)/);
  assert.match(source, /buildSeedanceOfficialVideoPayload/);
  assert.match(source, /fetch\(buildVideoRequestUrl\(apiBase, '\/v1\/videos'\), \{[\s\S]*'Content-Type': 'application\/json'/);
  assert.match(source, /body: JSON\.stringify\(\{[\s\S]*model: resolvedModelName,[\s\S]*prompt,[\s\S]*seconds: duration,[\s\S]*size: videoSize/);
  assert.match(source, /input_reference: referencePayloads\[0\]/);
});

test('stage director falls back to the active video model instead of a stale hardcoded default', () => {
  const source = read('components/StageDirector/index.tsx');

  assert.match(source, /getActiveVideoModel/);
  assert.match(source, /const resolvedDefaultVideoModelId = getActiveVideoModel\(\)\?\.id \|\| DEFAULTS\.videoModel/);
  assert.match(source, /currentVideoModelId=\{activeShot\.videoModel \|\| resolvedDefaultVideoModelId\}/);
  assert.match(source, /const selectedModelInput: string = modelId \|\| shot\.videoModel \|\| resolvedDefaultVideoModelId/);
  assert.doesNotMatch(source, /const selectedModel = selectedModelRouting\.normalizedModelId/);
  assert.match(source, /const selectedModel = selectedModelInput/);
});

test('video image preprocessing accepts remote image URLs from generated keyframes', () => {
  const source = read('services/ai/apiCore.ts');

  assert.match(source, /const convertImageUrlToDataUrl = async \(url: string\): Promise<string> =>/);
  assert.match(source, /fetchMediaWithCorsFallback\(url\)/);
  assert.match(source, /\^https\?:\\\/\\\//i);
  assert.match(source, /img\.src = imageSrc/);
});

test('image generation accepts remote https reference images for storyboard and keyframe flows', () => {
  const apiCoreSource = read('services/ai/apiCore.ts');
  const visualSource = read('services/ai/visualService.ts');
  const adapterSource = read('services/adapters/imageAdapter.ts');

  assert.match(apiCoreSource, /export const imageReferenceToFile = async \(reference: string, filename: string\): Promise<File \| null> =>/);
  assert.match(apiCoreSource, /const dataUrlToImageFile = async \(dataUrl: string, filename: string\): Promise<File \| null> =>/);
  assert.match(apiCoreSource, /const dataUrlFile = await dataUrlToImageFile\(trimmed, filename\);/);
  assert.match(apiCoreSource, /Avoid fetch\(data:\) for multi-megabyte inline references/);
  assert.match(apiCoreSource, /const base64Payload = match\[2\];/);
  assert.match(apiCoreSource, /typeof atob === 'function'/);
  assert.match(apiCoreSource, /Buffer\.from\(base64Payload, 'base64'\)\.toString\('binary'\)/);
  assert.match(apiCoreSource, /\/\^https\?:\\\/\\\//i);
  assert.match(apiCoreSource, /isExpiredSignedMediaUrl\(trimmed\)/);
  assert.match(apiCoreSource, /await fetchMediaWithCorsFallback\(reference\)/);
  assert.match(visualSource, /await Promise\.all\(openAiReferenceSources\.map\(\(img, index\) => imageReferenceToFile\(img, `reference-\$\{index \+ 1\}\.png`\)\)\)/);
  assert.match(adapterSource, /await Promise\.all\(\(options\.referenceImages \|\| \[\]\)\.map\(\(img, index\) => imageReferenceToFile\(img, `reference-\$\{index \+ 1\}\.png`\)\)\)/);
  assert.doesNotMatch(visualSource, /\.map\(\(img, index\) => dataUrlToImageFile\(img, `reference-\$\{index \+ 1\}\.png`\)\)/);
  assert.doesNotMatch(adapterSource, /\.map\(\(img, index\) => dataUrlToImageFile\(img, `reference-\$\{index \+ 1\}\.png`\)\)/);
});

test('image generation requests have a bounded timeout for failed model channels', () => {
  const visualSource = read('services/ai/visualService.ts');

  assert.match(visualSource, /const IMAGE_REQUEST_TIMEOUT_MS = 240000/);
  assert.match(visualSource, /const fetchImageRequest = async/);
  assert.match(visualSource, /controller\.abort\(\)/);
  assert.match(visualSource, /图片生成请求超时/);
  assert.doesNotMatch(visualSource, /res = await fetch\(requestUrl/);
  assert.match(visualSource, /res = await fetchImageRequest\(requestUrl/);
  assert.match(visualSource, /const res = await fetchImageRequest\(buildModelRequestUrl/);
});
