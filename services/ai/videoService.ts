/**
 * 视频生成服务
 * 包含同步（chat/completions）和异步（/v1/videos、任务接口）模式
 */

import type {
  AspectRatio,
  RoleAwareVideoGenerateOptions,
  VideoDuration,
  VideoReferenceInput,
  VideoReferenceRole,
} from "../../types";
import {
  retryOperation,
  checkApiKey,
  getApiBase,
  resolveModel,
  resolveRequestModel,
  parseHttpError,
  readHttpErrorMessage,
  convertVideoUrlToBase64,
  resizeImageToSize,
  getSoraVideoSize,
} from './apiCore';
import { toFriendlyModerationMessage, toFriendlyProviderErrorMessage } from '../errorMessageService';
import { buildModelRequestUrl, getCurrentAppOrigin } from '../modelRequestUrl';

const VOLCENGINE_TASK_DEFAULT_ENDPOINT = '/api/v3/contents/generations/tasks';
const VOLCENGINE_DEFAULT_MODEL = 'doubao-seedance-1-5-pro-251215';
const SORA_COMPATIBLE_VIDEO_MODELS = new Set([
  'sora-2',
  'doubao-seedance-1-5-pro',
]);

const isSoraCompatibleVideoModel = (modelName: string): boolean =>
  SORA_COMPATIBLE_VIDEO_MODELS.has((modelName || '').trim().toLowerCase());

const isApiflowVideoModel = (modelName: string): boolean =>
  (modelName || '').trim().toLowerCase().startsWith('apiflow/');

const isXimaVeoVideoModel = (modelName: string): boolean => {
  const normalized = (modelName || '').trim().toLowerCase();
  return /^veo-3\.[01].*generate-001$/.test(normalized);
};

const normalizeSeedanceModelId = (modelName: string): string => {
  const raw = (modelName || '').trim();
  const normalized = raw.toLowerCase();

  if (normalized.startsWith('xima/doubao-seedance')) {
    return normalized.slice('xima/'.length);
  }

  if (normalized.startsWith('apiflow/doubao-seedance')) {
    return normalized.slice('apiflow/'.length);
  }

  if (normalized.startsWith('xima-doubao-seedance')) {
    return normalized.slice('xima-'.length);
  }

  return normalized;
};

export const isSeedanceOfficialRoleVideoModel = (modelName: string): boolean =>
  normalizeSeedanceModelId(modelName).startsWith('doubao-seedance-2-0');

const normalizeSeedanceImageUrl = (image: string): string => {
  const trimmed = String(image || '').trim();
  if (!trimmed) {
    throw new Error('Seedance official-role video request requires non-empty reference images.');
  }
  if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) {
    return trimmed;
  }
  const cleanBase64 = trimmed.replace(/^data:image\/(png|jpeg|jpg);base64,/i, '');
  return `data:image/png;base64,${cleanBase64}`;
};

export const SEEDANCE_NINE_REFERENCE_TOTAL_PAYLOAD_BUDGET_CHARS = 1_500_000;
export const SEEDANCE_NINE_REFERENCE_IMAGE_PAYLOAD_BUDGET_CHARS = 220_000;
const SEEDANCE_NINE_REFERENCE_OPTIMIZE_MIN_COUNT = 3;
const SEEDANCE_REFERENCE_COMPRESS_MAX_DIMENSION = 512;
const SEEDANCE_REFERENCE_COMPRESS_QUALITY = 0.82;

export interface SeedanceOfficialVideoReferencePayloadReport {
  role: VideoReferenceRole;
  sourceAssetId?: string;
  originalPayloadChars: number;
  payloadChars: number;
  optimized: boolean;
}

export interface SeedanceOfficialVideoReferenceOptimizationReport {
  maxTotalPayloadChars: number;
  maxImagePayloadChars: number;
  totalOriginalPayloadChars: number;
  totalPayloadChars: number;
  optimizedCount: number;
  referencePayloads: SeedanceOfficialVideoReferencePayloadReport[];
}

export interface SeedanceOfficialVideoReferenceOptimizationResult {
  references: VideoReferenceInput[];
  report: SeedanceOfficialVideoReferenceOptimizationReport;
}

type SeedanceReferenceImageOptimizer = (
  image: string,
  context: {
    sourceAssetId?: string;
    index: number;
    maxDimension: number;
    quality: number;
    mimeType: 'image/jpeg';
    maxImagePayloadChars: number;
  }
) => Promise<string>;

const countImagePayloadChars = (image?: string): number =>
  String(image || '').trim().length;

const loadImageForVideoReferenceOptimization = async (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load video reference image.'));
    img.src = src;
  });

const optimizeVideoReferenceImageInBrowser: SeedanceReferenceImageOptimizer = async (
  image,
  context
): Promise<string> => {
  if (
    typeof document === 'undefined' ||
    typeof Image === 'undefined'
  ) {
    return image;
  }

  try {
    const imageSrc = normalizeSeedanceImageUrl(image);
    const img = await loadImageForVideoReferenceOptimization(imageSrc);
    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) return image;

    const scale = Math.min(1, context.maxDimension / Math.max(width, height));
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return image;

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const optimized = canvas.toDataURL(context.mimeType, context.quality);
    return countImagePayloadChars(optimized) < countImagePayloadChars(image) ? optimized : image;
  } catch (error) {
    console.warn('[Video] Seedance reference image optimization failed:', error);
    return image;
  }
};

const buildSeedanceReferencePayloadReport = (
  originalReferences: VideoReferenceInput[],
  references: VideoReferenceInput[],
  maxTotalPayloadChars: number,
  maxImagePayloadChars: number
): SeedanceOfficialVideoReferenceOptimizationReport => {
  const referencePayloads = references.map((reference, index) => {
    const original = originalReferences[index] || reference;
    const originalPayloadChars = countImagePayloadChars(original.image);
    const payloadChars = countImagePayloadChars(reference.image);
    return {
      role: reference.role,
      sourceAssetId: reference.sourceAssetId,
      originalPayloadChars,
      payloadChars,
      optimized: payloadChars < originalPayloadChars,
    };
  });

  return {
    maxTotalPayloadChars,
    maxImagePayloadChars,
    totalOriginalPayloadChars: referencePayloads.reduce((total, item) => total + item.originalPayloadChars, 0),
    totalPayloadChars: referencePayloads.reduce((total, item) => total + item.payloadChars, 0),
    optimizedCount: referencePayloads.filter((item) => item.optimized).length,
    referencePayloads,
  };
};

const isSeedanceReferencePayloadOverBudget = (
  report: SeedanceOfficialVideoReferenceOptimizationReport
): boolean =>
  report.totalPayloadChars > report.maxTotalPayloadChars ||
  report.referencePayloads.some((item) =>
    item.role === 'reference_image' &&
    item.payloadChars > report.maxImagePayloadChars
  );

export const optimizeSeedanceOfficialVideoReferencesForSubmit = async (
  references: VideoReferenceInput[],
  options: {
    maxTotalPayloadChars?: number;
    maxImagePayloadChars?: number;
    imageOptimizer?: SeedanceReferenceImageOptimizer;
  } = {}
): Promise<SeedanceOfficialVideoReferenceOptimizationResult> => {
  const originalReferences = references.map((reference) => ({ ...reference }));
  const maxTotalPayloadChars = options.maxTotalPayloadChars || SEEDANCE_NINE_REFERENCE_TOTAL_PAYLOAD_BUDGET_CHARS;
  const maxImagePayloadChars = options.maxImagePayloadChars || SEEDANCE_NINE_REFERENCE_IMAGE_PAYLOAD_BUDGET_CHARS;
  const imageOptimizer = options.imageOptimizer || optimizeVideoReferenceImageInBrowser;
  let optimizedReferences = originalReferences.map((reference) => ({ ...reference }));
  let report = buildSeedanceReferencePayloadReport(
    originalReferences,
    optimizedReferences,
    maxTotalPayloadChars,
    maxImagePayloadChars
  );
  const referenceImageCount = optimizedReferences.filter((reference) => reference.role === 'reference_image').length;
  const shouldOptimize =
    referenceImageCount >= SEEDANCE_NINE_REFERENCE_OPTIMIZE_MIN_COUNT &&
    isSeedanceReferencePayloadOverBudget(report);

  if (shouldOptimize) {
    optimizedReferences = await Promise.all(optimizedReferences.map(async (reference, index) => {
      if (reference.role !== 'reference_image') return reference;
      const optimizedImage = await imageOptimizer(reference.image, {
        sourceAssetId: reference.sourceAssetId,
        index,
        maxDimension: SEEDANCE_REFERENCE_COMPRESS_MAX_DIMENSION,
        quality: SEEDANCE_REFERENCE_COMPRESS_QUALITY,
        mimeType: 'image/jpeg',
        maxImagePayloadChars,
      });
      return {
        ...reference,
        image: countImagePayloadChars(optimizedImage) < countImagePayloadChars(reference.image)
          ? optimizedImage
          : reference.image,
      };
    }));
    report = buildSeedanceReferencePayloadReport(
      originalReferences,
      optimizedReferences,
      maxTotalPayloadChars,
      maxImagePayloadChars
    );
  }

  if (referenceImageCount >= SEEDANCE_NINE_REFERENCE_OPTIMIZE_MIN_COUNT && isSeedanceReferencePayloadOverBudget(report)) {
    throw new Error(
      `九宫参考图片过大，已阻止提交：total=${report.totalPayloadChars} chars, ` +
      `maxTotal=${maxTotalPayloadChars} chars, maxPerImage=${maxImagePayloadChars} chars。请压缩九宫参考图后重试。`
    );
  }

  return {
    references: optimizedReferences,
    report,
  };
};

const findReferencesByRole = (
  references: VideoReferenceInput[],
  role: VideoReferenceRole
): VideoReferenceInput[] =>
  references.filter((reference) => reference.role === role && String(reference.image || '').trim());

const assertSingleReferenceRole = (
  references: VideoReferenceInput[],
  role: VideoReferenceRole
): VideoReferenceInput | undefined => {
  const matches = findReferencesByRole(references, role);
  if (matches.length > 1) {
    throw new Error(`Seedance official-role video request accepts one ${role} image.`);
  }
  return matches[0];
};

const findReferenceImages = (references: VideoReferenceInput[]): VideoReferenceInput[] => {
  const matches = findReferencesByRole(references, 'reference_image');
  if (matches.length > 9) {
    throw new Error('Seedance official-role video request accepts at most 9 reference_image images.');
  }
  return matches;
};

export interface SeedanceOfficialVideoPayload {
  model: string;
  content: Array<{
    type: 'text' | 'image_url';
    text?: string;
    image_url?: { url: string };
    role?: VideoReferenceRole;
  }>;
  duration: VideoDuration;
  ratio: AspectRatio | 'adaptive';
  resolution: string;
  watermark: false;
  return_last_frame?: boolean;
}

export const buildSeedanceOfficialVideoPayload = (input: {
  model: string;
  prompt: string;
  aspectRatio?: AspectRatio;
  duration?: VideoDuration;
  references?: VideoReferenceInput[];
  resolution?: string;
  returnLastFrame?: boolean;
}): SeedanceOfficialVideoPayload => {
  const references = (input.references || [])
    .filter((reference) => String(reference?.image || '').trim());
  const firstFrame = assertSingleReferenceRole(references, 'first_frame');
  const lastFrame = assertSingleReferenceRole(references, 'last_frame');
  const referenceImages = findReferenceImages(references);
  const hasFirstLastMode = !!firstFrame || !!lastFrame;
  const hasReferenceImageMode = referenceImages.length > 0;

  if (hasFirstLastMode && hasReferenceImageMode) {
    throw new Error('Seedance official-role video request cannot mix first/last frame roles with reference_image.');
  }

  if (lastFrame && !firstFrame) {
    throw new Error('Seedance official-role video request last_frame requires first_frame.');
  }

  const content: SeedanceOfficialVideoPayload['content'] = [
    {
      type: 'text',
      text: String(input.prompt || '').trim(),
    },
  ];

  if (firstFrame) {
    content.push({
      type: 'image_url',
      image_url: { url: normalizeSeedanceImageUrl(firstFrame.image) },
      role: 'first_frame',
    });
  }

  if (lastFrame) {
    content.push({
      type: 'image_url',
      image_url: { url: normalizeSeedanceImageUrl(lastFrame.image) },
      role: 'last_frame',
    });
  }

  referenceImages.forEach((referenceImage) => {
    content.push({
      type: 'image_url',
      image_url: { url: normalizeSeedanceImageUrl(referenceImage.image) },
      role: 'reference_image',
    });
  });

  const returnLastFrame = input.returnLastFrame ?? !!lastFrame;
  const payload: SeedanceOfficialVideoPayload = {
    model: input.model,
    content,
    duration: input.duration || 5,
    ratio: hasReferenceImageMode ? 'adaptive' : (input.aspectRatio || '16:9'),
    resolution: input.resolution || '720p',
    watermark: false,
  };

  if (returnLastFrame) {
    payload.return_last_frame = true;
  }

  return payload;
};

const toFriendlyVideoErrorMessage = (message: string): string =>
  toFriendlyModerationMessage(message) || toFriendlyProviderErrorMessage(message) || message;

const mapVolcengineRatio = (
  aspectRatio: AspectRatio,
  hasImageInput: boolean
): '16:9' | '9:16' | 'adaptive' => {
  if (hasImageInput) return 'adaptive';
  return aspectRatio === '9:16' ? '9:16' : '16:9';
};

const tryConvertVideoUrlToBase64 = async (
  videoUrl: string,
  label: string
): Promise<string> => {
  try {
    const videoBase64 = await convertVideoUrlToBase64(videoUrl);
    console.log(`✅ ${label} 视频已转换为base64格式`);
    return videoBase64;
  } catch (error: any) {
    // 浏览器直接请求 TOS 常出现 CORS，保留 URL 继续流程，避免整次生成失败
    const message = error?.message || String(error);
    console.warn(`⚠️ ${label} 视频转base64失败，回退为原始URL: ${message}`);
    return videoUrl;
  }
};

const buildVideoRequestUrl = (apiBase: string, endpoint: string): string =>
  buildModelRequestUrl(apiBase, endpoint, getCurrentAppOrigin());

// ============================================
// 异步视频生成
// ============================================

/**
 * 异步视频生成（单图走 sora-2，双图走 veo_3_1-fast）
 * 流程：1. 创建任务 -> 2. 轮询状态 -> 3. 下载视频
 */
const generateVideoAsync = async (
  prompt: string,
  startImageBase64: string | undefined,
  endImageBase64: string | undefined,
  apiKey: string,
  apiBase: string,
  aspectRatio: AspectRatio = '16:9',
  duration: VideoDuration = 8,
  modelName: string = 'sora-2',
  roleAwareReferences: VideoReferenceInput[] = [],
  resolution: string = '720p',
  returnLastFrame?: boolean
): Promise<string> => {
  const resolvedModelName = modelName || 'sora-2';
  const usesSeedanceOfficialRolePayload = isSeedanceOfficialRoleVideoModel(resolvedModelName);
  let references = [startImageBase64, endImageBase64].filter(Boolean) as string[];
  const officialRoleReferences = roleAwareReferences.length > 0
    ? roleAwareReferences
    : [
      ...(startImageBase64 ? [{ role: 'first_frame' as const, image: startImageBase64 }] : []),
      ...(endImageBase64 ? [{ role: 'last_frame' as const, image: endImageBase64 }] : []),
    ];
  const isSoraCompatibleModel = isSoraCompatibleVideoModel(resolvedModelName);
  const usesApiflowJsonPayload = isApiflowVideoModel(resolvedModelName);
  const useReferenceArray =
    resolvedModelName.toLowerCase().startsWith('veo_3_1-fast') ||
    isXimaVeoVideoModel(resolvedModelName);
  if (!usesSeedanceOfficialRolePayload && isSoraCompatibleModel && references.length >= 2) {
    console.warn('⚠️ Capability routing: sora-2 only supports start-frame reference. End-frame reference will be ignored.');
    references = references.slice(0, 1);
  }
  if (!usesSeedanceOfficialRolePayload && usesApiflowJsonPayload && references.length >= 2) {
    console.warn('⚠️ Capability routing: Apiflow video request uses start-frame reference only. End-frame reference will be ignored.');
    references = references.slice(0, 1);
  }

  if (!usesSeedanceOfficialRolePayload && isSoraCompatibleModel && references.length >= 2) {
    throw new Error('Sora-2 不支持首尾帧模式，请只传一张参考图。');
  }

  const seedanceReferencesForSubmit = usesSeedanceOfficialRolePayload
    ? await optimizeSeedanceOfficialVideoReferencesForSubmit(officialRoleReferences)
    : undefined;
  if (seedanceReferencesForSubmit?.report.optimizedCount) {
    console.info(
      `[Video] Seedance reference payload optimized: ` +
      `${seedanceReferencesForSubmit.report.totalOriginalPayloadChars} -> ` +
      `${seedanceReferencesForSubmit.report.totalPayloadChars} chars`
    );
  }

  console.log(`🎬 使用异步模式生成视频 (${resolvedModelName}, ${aspectRatio}, ${duration}秒)...`);

  const videoSize = getSoraVideoSize(aspectRatio);
  const [VIDEO_WIDTH, VIDEO_HEIGHT] = videoSize.split('x').map(Number);

  console.log(`📐 视频尺寸: ${VIDEO_WIDTH}x${VIDEO_HEIGHT}`);

  // Step 1: 创建视频任务
  const formData = new FormData();
  formData.append('model', resolvedModelName);
  formData.append('prompt', prompt);
  formData.append('seconds', String(duration));
  formData.append('size', videoSize);

  const resizeReferenceBase64 = async (base64: string): Promise<string> => {
    const cleanBase64 = base64.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');
    console.log(`📐 调整参考图片尺寸至 ${VIDEO_WIDTH}x${VIDEO_HEIGHT}...`);
    return resizeImageToSize(cleanBase64, VIDEO_WIDTH, VIDEO_HEIGHT);
  };

  const appendReference = async (base64: string, filename: string, fieldName: string) => {
    const resizedBase64 = await resizeReferenceBase64(base64);
    const byteCharacters = atob(resizedBase64);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'image/png' });
    formData.append(fieldName, blob, filename);
  };

  const referencePayloads: string[] = [];
  if (!usesSeedanceOfficialRolePayload) {
    if (usesApiflowJsonPayload && references.length >= 1) {
      const resizedBase64 = await resizeReferenceBase64(references[0]);
      referencePayloads.push(`data:image/png;base64,${resizedBase64}`);
    } else if (useReferenceArray && references.length >= 2) {
      const limited = references.slice(0, 2);
      await appendReference(limited[0], 'reference-start.png', 'input_reference[]');
      await appendReference(limited[1], 'reference-end.png', 'input_reference[]');
    } else if (references.length >= 1) {
      await appendReference(references[0], 'reference.png', 'input_reference');
    }
  }

  if (!usesSeedanceOfficialRolePayload && references.length > 0) {
    console.log('✅ 参考图片已调整尺寸并添加');
  }

  const createResponse = usesSeedanceOfficialRolePayload
    ? await fetch(buildVideoRequestUrl(apiBase, '/v1/videos'), {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildSeedanceOfficialVideoPayload({
        model: resolvedModelName,
        prompt,
        aspectRatio,
        duration,
        references: seedanceReferencesForSubmit?.references || officialRoleReferences,
        resolution,
        returnLastFrame,
      })),
    })
    : usesApiflowJsonPayload
    ? await fetch(buildVideoRequestUrl(apiBase, '/v1/videos'), {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: resolvedModelName,
        prompt,
        seconds: duration,
        size: videoSize,
        input_reference: referencePayloads[0],
      }),
    })
    : await fetch(buildVideoRequestUrl(apiBase, '/v1/videos'), {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`
      },
      body: formData
    });

  if (!createResponse.ok) {
    if (createResponse.status === 400) {
      throw new Error('提示词可能包含不安全或违规内容，未能处理。请修改后重试。');
    }
    if (createResponse.status === 500) {
      throw new Error('当前请求较多，暂时未能处理成功，请稍后重试。');
    }
    const errorMessage = await readHttpErrorMessage(
      createResponse,
      `创建任务失败: HTTP ${createResponse.status}`
    );
    throw new Error(toFriendlyVideoErrorMessage(errorMessage));
  }

  const createData = await createResponse.json();
  const taskId = createData.id || createData.task_id;
  if (!taskId) {
    throw new Error('创建视频任务失败：未返回任务ID');
  }

  console.log(`📋 ${resolvedModelName} 任务已创建，任务ID:`, taskId);

  // Step 2: 轮询查询任务状态
  const maxPollingTime = 1200000; // 20分钟超时
  const pollingInterval = 5000;
  const startTime = Date.now();

  let videoId: string | null = null;
  let videoUrlFromStatus: string | null = null;

  while (Date.now() - startTime < maxPollingTime) {
    await new Promise(resolve => setTimeout(resolve, pollingInterval));

    const statusResponse = await fetch(buildVideoRequestUrl(apiBase, `/v1/videos/${taskId}`), {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      }
    });

    if (!statusResponse.ok) {
      console.warn('⚠️ 查询任务状态失败，继续重试...');
      continue;
    }

    const statusData = await statusResponse.json();
    const status = statusData.status;

    console.log(`🔄 ${resolvedModelName} 任务状态:`, status, '进度:', statusData.progress);

    if (status === 'completed' || status === 'succeeded') {
      videoUrlFromStatus = statusData.video_url || statusData.videoUrl || null;
      if (statusData.id && statusData.id.startsWith('video_')) {
        videoId = statusData.id;
      } else {
        videoId = statusData.output_video || statusData.video_id || statusData.outputs?.[0]?.id || statusData.id;
      }
      if (!videoId && statusData.outputs && statusData.outputs.length > 0) {
        videoId = statusData.outputs[0];
      }
      console.log('✅ 任务完成，视频ID:', videoId);
      break;
    } else if (status === 'failed' || status === 'error') {
      const errorMessage =
        statusData?.error?.message ||
        statusData?.error?.code ||
        statusData?.message ||
        '未知错误';
      throw new Error(toFriendlyVideoErrorMessage(errorMessage));
    }
  }

  if (!videoId && !videoUrlFromStatus) {
    throw new Error('视频生成超时 (20分钟) 或未返回视频ID');
  }

  console.log(`✅ ${resolvedModelName} 视频生成完成，视频ID:`, videoId);

  if (videoUrlFromStatus) {
    return tryConvertVideoUrlToBase64(videoUrlFromStatus, resolvedModelName);
  }

  // Step 3: 下载视频内容
  const maxDownloadRetries = 5;
  const downloadTimeout = 600000;

  for (let attempt = 1; attempt <= maxDownloadRetries; attempt++) {
    try {
      console.log(`📥 尝试下载视频 (第${attempt}/${maxDownloadRetries}次)...`);

      const downloadController = new AbortController();
      const downloadTimeoutId = setTimeout(() => downloadController.abort(), downloadTimeout);

      const downloadResponse = await fetch(buildVideoRequestUrl(apiBase, `/v1/videos/${videoId}/content`), {
        method: 'GET',
        headers: {
          'Accept': '*/*',
          'Authorization': `Bearer ${apiKey}`
        },
        signal: downloadController.signal
      });

      clearTimeout(downloadTimeoutId);

      if (!downloadResponse.ok) {
        if (downloadResponse.status >= 500 && attempt < maxDownloadRetries) {
          console.warn(`⚠️ 下载失败 HTTP ${downloadResponse.status}，${5 * attempt}秒后重试...`);
          await new Promise(resolve => setTimeout(resolve, 5000 * attempt));
          continue;
        }
        throw new Error(`下载视频失败: HTTP ${downloadResponse.status}`);
      }

      const contentType = downloadResponse.headers.get('content-type');

      if (contentType && contentType.includes('video')) {
        const videoBlob = await downloadResponse.blob();
        return new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            console.log(`✅ ${resolvedModelName} 视频已转换为base64格式`);
            resolve(result);
          };
          reader.onerror = () => reject(new Error('视频转base64失败'));
          reader.readAsDataURL(videoBlob);
        });
      } else {
        const downloadData = await downloadResponse.json();
        const videoUrl = downloadData.url || downloadData.video_url || downloadData.download_url;

        if (!videoUrl) {
          throw new Error('未获取到视频下载地址');
        }

        return tryConvertVideoUrlToBase64(videoUrl, resolvedModelName);
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        console.warn(`⚠️ 下载超时，${5 * attempt}秒后重试...`);
        if (attempt < maxDownloadRetries) {
          await new Promise(resolve => setTimeout(resolve, 5000 * attempt));
          continue;
        }
        throw new Error('下载视频超时 (10分钟)');
      }
      if (attempt === maxDownloadRetries) {
        throw error;
      }
      console.warn(`⚠️ 下载出错: ${error.message}，${5 * attempt}秒后重试...`);
      await new Promise(resolve => setTimeout(resolve, 5000 * attempt));
    }
  }

  throw new Error('下载视频失败：已达最大重试次数');
};

const normalizeEndpoint = (endpoint?: string, fallback: string = VOLCENGINE_TASK_DEFAULT_ENDPOINT): string => {
  const normalized = (endpoint || fallback).trim();
  if (!normalized) return fallback;
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
};

const safeJsonParse = async (response: Response): Promise<any | null> => {
  try {
    return await response.json();
  } catch {
    return null;
  }
};

const getNestedValue = (obj: any, path: string): any => {
  return path.split('.').reduce((acc, key) => acc?.[key], obj);
};

const extractVideoUrlFromTaskPayload = (payload: any): string | null => {
  const candidatePaths = [
    'content.video_url',
    'content.videoUrl',
    'data.content.video_url',
    'data.content.videoUrl',
    'result.video_url',
    'result.videoUrl',
    'output.video_url',
    'output.videoUrl',
    'video_url',
    'videoUrl',
    'url',
  ];

  for (const path of candidatePaths) {
    const value = getNestedValue(payload, path);
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }

  return null;
};

/**
 * 火山引擎任务模式视频生成
 * 流程：1) POST 创建任务 2) GET 轮询任务 3) 下载 video_url
 */
const generateVideoVolcengineTask = async (
  prompt: string,
  startImageBase64: string | undefined,
  endImageBase64: string | undefined,
  apiKey: string,
  apiBase: string,
  aspectRatio: AspectRatio = '16:9',
  duration: VideoDuration = 5,
  modelName: string = VOLCENGINE_DEFAULT_MODEL,
  endpoint: string = VOLCENGINE_TASK_DEFAULT_ENDPOINT
): Promise<string> => {
  const taskEndpoint = normalizeEndpoint(endpoint, VOLCENGINE_TASK_DEFAULT_ENDPOINT);

  if (endImageBase64) {
    console.warn('⚠️ Volcengine task mode currently uses start-frame only. End frame will be ignored.');
  }

  const normalizeImageUrl = (image: string): string => {
    if (image.startsWith('http://') || image.startsWith('https://') || image.startsWith('data:image/')) {
      return image;
    }
    const clean = image.replace(/^data:image\/(png|jpeg|jpg);base64,/, '');
    return `data:image/png;base64,${clean}`;
  };

  const content: any[] = [
    {
      type: 'text',
      text: prompt,
    },
  ];

  if (startImageBase64) {
    content.push({
      type: 'image_url',
      image_url: {
        url: normalizeImageUrl(startImageBase64),
      },
    });
  }

  const hasImageInput = !!startImageBase64;
  const ratio = mapVolcengineRatio(aspectRatio, hasImageInput);

  const createResponse = await fetch(buildVideoRequestUrl(apiBase, taskEndpoint), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: modelName || VOLCENGINE_DEFAULT_MODEL,
      content,
      ratio,
      duration,
      watermark: false,
    }),
  });

  if (!createResponse.ok) {
    if (createResponse.status === 400) {
      throw new Error('提示词或输入图片不符合要求，请调整后重试。');
    }
    if (createResponse.status >= 500) {
      throw new Error('火山引擎服务繁忙，请稍后重试。');
    }
    throw await parseHttpError(createResponse);
  }

  const createData = await safeJsonParse(createResponse);
  const taskId =
    createData?.id ||
    createData?.task_id ||
    createData?.data?.id ||
    createData?.data?.task_id;

  if (!taskId) {
    throw new Error('创建视频任务失败：未返回任务 ID');
  }

  console.log('📋 Volcengine 任务已创建，任务ID:', taskId);

  const pollingInterval = 5000;
  const maxPollingTime = 1200000; // 20 分钟
  const startTime = Date.now();
  const successStates = new Set(['succeeded', 'completed', 'success', 'done']);
  const failedStates = new Set(['failed', 'error', 'canceled', 'cancelled']);

  while (Date.now() - startTime < maxPollingTime) {
    await new Promise(resolve => setTimeout(resolve, pollingInterval));

    const statusResponse = await fetch(buildVideoRequestUrl(apiBase, `${taskEndpoint}/${taskId}`), {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
    });

    if (!statusResponse.ok) {
      console.warn('⚠️ Volcengine 任务查询失败，继续轮询...');
      continue;
    }

    const statusData = await safeJsonParse(statusResponse);
    const rawStatus = (
      statusData?.status ||
      statusData?.data?.status ||
      ''
    ).toString().toLowerCase();

    console.log('🔄 Volcengine 任务状态:', rawStatus || 'unknown');

    if (successStates.has(rawStatus)) {
      const videoUrl = extractVideoUrlFromTaskPayload(statusData);
      if (!videoUrl) {
        throw new Error('任务已完成，但未返回视频地址');
      }
      return tryConvertVideoUrlToBase64(videoUrl, 'Volcengine');
    }

    if (failedStates.has(rawStatus)) {
      const errorMessage =
        statusData?.error?.message ||
        statusData?.error?.code ||
        statusData?.message ||
        statusData?.msg ||
        '未知错误';
      throw new Error(toFriendlyVideoErrorMessage(errorMessage));
    }
  }

  throw new Error('视频生成超时 (20分钟)');
};

// ============================================
// 统一视频生成入口
// ============================================

/**
 * 生成视频
 * 支持同步（chat/completions）和异步（/v1/videos、任务接口）两种模式
 */
export const generateVideo = async (
  prompt: string,
  startImageOrOptions?: string | RoleAwareVideoGenerateOptions,
  legacyEndImageBase64?: string,
  legacyModel: string = 'sora-2',
  legacyAspectRatio: AspectRatio = '16:9',
  legacyDuration: VideoDuration = 8
): Promise<string> => {
  const usesRoleAwareOptions = typeof startImageOrOptions === 'object' && startImageOrOptions !== null;
  const roleAwareOptions = usesRoleAwareOptions
    ? startImageOrOptions as RoleAwareVideoGenerateOptions
    : undefined;
  const roleAwareReferences = roleAwareOptions?.references || [];
  const firstFrameReference = roleAwareReferences.find((reference) => reference.role === 'first_frame');
  const lastFrameReference = roleAwareReferences.find((reference) => reference.role === 'last_frame');
  const startImageBase64 = usesRoleAwareOptions
    ? firstFrameReference?.image
    : startImageOrOptions as string | undefined;
  const endImageBase64 = usesRoleAwareOptions
    ? lastFrameReference?.image
    : legacyEndImageBase64;
  const model = roleAwareOptions?.model || legacyModel;
  const aspectRatio = roleAwareOptions?.aspectRatio || legacyAspectRatio;
  const duration = roleAwareOptions?.duration || legacyDuration;
  const resolvedVideoModel = resolveModel('video', model);
  const resolvedVideoModelId = (resolvedVideoModel as any)?.id || model;
  const resolvedProviderId = (resolvedVideoModel as any)?.providerId || '';
  const requestModel = resolveRequestModel('video', model) || '';
  const apiKey = checkApiKey('video', model);
  const apiBase = getApiBase('video', model);
  const resolvedEndpoint = (resolvedVideoModel as any)?.endpoint || '';
  const normalizedRequestModel = (requestModel || resolvedVideoModelId || '').toLowerCase();
  const isSoraCompatibleModel = isSoraCompatibleVideoModel(normalizedRequestModel);
  const isVolcengineProvider = resolvedProviderId === 'volcengine';
  const isVolcengineTaskMode =
    resolvedEndpoint.includes('/contents/generations/tasks') ||
    (
      isVolcengineProvider &&
      normalizedRequestModel.startsWith('doubao-seedance') &&
      !isSoraCompatibleModel
    );

  if (isVolcengineTaskMode) {
    return generateVideoVolcengineTask(
      prompt,
      startImageBase64,
      endImageBase64,
      apiKey,
      apiBase,
      aspectRatio,
      duration,
      requestModel || resolvedVideoModelId || VOLCENGINE_DEFAULT_MODEL,
      resolvedEndpoint || VOLCENGINE_TASK_DEFAULT_ENDPOINT
    );
  }

  const isAsyncMode =
    (resolvedVideoModel?.params as any)?.mode === 'async' ||
    isSoraCompatibleModel ||
    normalizedRequestModel.startsWith('veo_3_1-fast') ||
    isXimaVeoVideoModel(normalizedRequestModel);

  // 异步模式
  if (isAsyncMode) {
    return generateVideoAsync(
      prompt,
      startImageBase64,
      endImageBase64,
      apiKey,
      apiBase,
      aspectRatio,
      duration,
      requestModel || resolvedVideoModelId || 'sora-2',
      roleAwareReferences,
      roleAwareOptions?.resolution,
      roleAwareOptions?.returnLastFrame
    );
  }

  // 同步模式：直接使用模型配置中的请求模型名
  const actualModel = requestModel || resolvedVideoModelId || 'sora-2';

  const messages: any[] = [
    { role: 'user', content: prompt }
  ];

  const cleanStart = startImageBase64?.replace(/^data:image\/(png|jpeg|jpg);base64,/, '') || '';
  const cleanEnd = endImageBase64?.replace(/^data:image\/(png|jpeg|jpg);base64,/, '') || '';

  if (cleanStart) {
    messages[0].content = [
      { type: 'text', text: prompt },
      {
        type: 'image_url',
        image_url: { url: `data:image/png;base64,${cleanStart}` }
      }
    ];
  }

  if (cleanEnd) {
    if (Array.isArray(messages[0].content)) {
      messages[0].content.push({
        type: 'image_url',
        image_url: { url: `data:image/png;base64,${cleanEnd}` }
      });
    }
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 1200000);

  try {
    const response = await retryOperation(async () => {
      const res = await fetch(buildVideoRequestUrl(apiBase, '/v1/chat/completions'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: actualModel,
          messages: messages,
          stream: false,
          temperature: 0.7
        }),
        signal: controller.signal
      });

      if (!res.ok) {
        if (res.status === 400) {
          throw new Error('提示词可能包含不安全或违规内容，未能处理。请修改后重试。');
        }
        else if (res.status === 500) {
          throw new Error('当前请求较多，暂时未能处理成功，请稍后重试。');
        }

        let errorMessage = `HTTP错误: ${res.status}`;
        try {
          const errorData = await res.json();
          errorMessage = errorData.error?.message || errorMessage;
        } catch (e) {
          const errorText = await res.text();
          if (errorText) errorMessage = errorText;
        }
        throw new Error(toFriendlyVideoErrorMessage(errorMessage));
      }

      return res;
    });

    clearTimeout(timeoutId);

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content || '';

    const urlMatch = content.match(/(https?:\/\/[^\s]+\.mp4)/);
    const videoUrl = urlMatch ? urlMatch[1] : '';

    if (!videoUrl) {
      throw new Error("视频生成失败 (No video URL returned)");
    }

    console.log('🎬 视频URL获取成功,正在转换为base64...');

    try {
      const videoBase64 = await convertVideoUrlToBase64(videoUrl);
      console.log('✅ 视频已转换为base64格式,可安全存储到IndexedDB');
      return videoBase64;
    } catch (error: any) {
      console.error('❌ 视频转base64失败,返回原始URL:', error);
      return videoUrl;
    }
  } catch (error: any) {
    clearTimeout(timeoutId);
    if (error.name === 'AbortError') {
      throw new Error('视频生成超时 (20分钟)');
    }
    throw error;
  }
};
