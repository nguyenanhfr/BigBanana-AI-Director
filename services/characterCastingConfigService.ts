import type { Character } from '../types.ts';
import {
  checkApiKey,
  getApiBase,
  parseHttpError,
  parseJsonWithRecovery,
  resolveRequestModel,
  retryOperation,
} from './ai/apiCore.ts';

export interface CharacterCastingConfig {
  visualPrompt: string;
  coreFeatures: string;
  negativePrompt: string;
  canonicalPrompt: string;
  styleSummary: string;
}

export interface GenerateCharacterCastingConfigOptions {
  character: Character;
  sourceImage: string;
  visualStyle?: string;
  language?: string;
  model?: string;
  abortSignal?: AbortSignal;
}

const toChatMessageText = (content: unknown): string => {
  if (typeof content === 'string') return content.trim();
  if (!Array.isArray(content)) return '';
  return content
    .map((item: any) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        if (typeof item.text === 'string') return item.text;
        if (typeof item.content === 'string') return item.content;
      }
      return '';
    })
    .join('\n')
    .trim();
};

const normalizeImageInput = (image: string): string => {
  const trimmed = String(image || '').trim();
  if (!trimmed) throw new Error('Character casting image is empty.');
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:image/')) {
    return trimmed;
  }
  const clean = trimmed.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/i, '');
  return `data:image/png;base64,${clean}`;
};

export const buildCharacterCastingConfigPrompt = ({
  character,
  visualStyle,
  language,
}: {
  character: Character;
  visualStyle?: string;
  language?: string;
}): string => `Analyze the uploaded character casting image and turn it into a reusable production character configuration.

This is the character casting step before storyboard generation. The image is the visual source of truth. Do not invent hidden back-view details, new accessories, clothes, tails, limbs, markings, or species traits that are not visible.

Existing script metadata:
- Name: ${character.name || 'character'}
- Gender: ${character.gender || 'unknown'}
- Age: ${character.age || 'unknown'}
- Personality: ${character.personality || 'unknown'}
- Project visual style: ${visualStyle || 'unspecified'}
- Output language: ${language || 'Chinese'}

Return strict JSON only:
{
  "visualPrompt": "production-ready prompt describing the visible character identity, body shape, face, colors, material, accessories, style, and render fingerprint",
  "coreFeatures": "short stable identity anchors for downstream shot generation",
  "negativePrompt": "things that would violate this character identity, based only on the image",
  "canonicalPrompt": "compact canonical identity prompt used by character casting and storyboard",
  "styleSummary": "visual/rendering style summary extracted from the image"
}`;

export const normalizeCharacterCastingConfig = (
  parsed: any,
  character: Character
): CharacterCastingConfig => {
  const fallbackIdentity = [
    character.visualPrompt,
    character.coreFeatures,
    character.name,
  ].map((item) => String(item || '').trim()).filter(Boolean).join(', ');
  const visualPrompt = String(parsed?.visualPrompt || parsed?.visual_prompt || fallbackIdentity).trim();
  const coreFeatures = String(parsed?.coreFeatures || parsed?.core_features || visualPrompt).trim();
  const negativePrompt = String(parsed?.negativePrompt || parsed?.negative_prompt || character.negativePrompt || '').trim();
  const canonicalPrompt = String(parsed?.canonicalPrompt || parsed?.canonical_prompt || visualPrompt).trim();
  const styleSummary = String(parsed?.styleSummary || parsed?.style_summary || '').trim();

  return {
    visualPrompt,
    coreFeatures,
    negativePrompt,
    canonicalPrompt,
    styleSummary,
  };
};

export const validateCharacterCastingConfig = (config: CharacterCastingConfig): string[] => {
  const issues: string[] = [];
  const visualPromptLength = Array.from(config.visualPrompt || '').length;
  const coreFeaturesLength = Array.from(config.coreFeatures || '').length;
  const canonicalPromptLength = Array.from(config.canonicalPrompt || '').length;

  if (visualPromptLength < 80) {
    issues.push('visualPrompt is too short to describe a reusable character casting identity.');
  }
  if (coreFeaturesLength < 30) {
    issues.push('coreFeatures is too short to anchor downstream storyboard generation.');
  }
  if (canonicalPromptLength < 40) {
    issues.push('canonicalPrompt is too short for character lock usage.');
  }
  return issues;
};

export const generateCharacterCastingConfigFromImage = async ({
  character,
  sourceImage,
  visualStyle,
  language = '中文',
  model = 'gpt-5.4',
  abortSignal,
}: GenerateCharacterCastingConfigOptions): Promise<CharacterCastingConfig> => {
  const apiKey = checkApiKey('chat', model);
  const requestModel = resolveRequestModel('chat', model);
  const apiBase = getApiBase('chat', model);
  const imageUrl = normalizeImageInput(sourceImage);
  const prompt = buildCharacterCastingConfigPrompt({ character, visualStyle, language });

  const requestBody = {
    model: requestModel,
    messages: [
      {
        role: 'system',
        content: 'You are a character casting supervisor. Reply using strict JSON only.',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: imageUrl } },
        ],
      },
    ],
    temperature: 0.1,
    max_tokens: 900,
  };

  const controller = new AbortController();
  const handleExternalAbort = () => controller.abort();
  if (abortSignal) {
    if (abortSignal.aborted) {
      controller.abort();
    } else {
      abortSignal.addEventListener('abort', handleExternalAbort);
    }
  }
  const timeoutId = setTimeout(() => controller.abort(), 180000);

  try {
    const response = await retryOperation(async () => {
      const res = await fetch(`${apiBase}/v1/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });
      if (!res.ok) throw await parseHttpError(res);
      return res;
    }, 2, 1200, controller.signal);

    const data = await response.json();
    const responseText = toChatMessageText(data?.choices?.[0]?.message?.content);
    let parsed = parseJsonWithRecovery<any>(responseText, {});
    let config = normalizeCharacterCastingConfig(parsed, character);
    let issues = validateCharacterCastingConfig(config);
    let lastResponseText = responseText;

    const maxRepairAttempts = 2;
    for (let repairAttempt = 0; repairAttempt < maxRepairAttempts && issues.length > 0; repairAttempt += 1) {
      const repairPrompt =
        `The previous character casting config is not production-usable: ${issues.join(' ')}\n` +
        `Re-analyze the uploaded image and return richer strict JSON. visualPrompt must be >= 80 Chinese characters or >= 60 English words; coreFeatures must list stable visible anchors; canonicalPrompt must be reusable by storyboard generation.`;
      const repairBody = {
        ...requestBody,
        messages: [
          ...requestBody.messages,
          {
            role: 'assistant',
            content: lastResponseText,
          },
          {
            role: 'user',
            content: [
              { type: 'text', text: repairPrompt },
              { type: 'image_url', image_url: { url: imageUrl } },
            ],
          },
        ],
        temperature: 0.05,
        max_tokens: 1200,
      };

      const repairResponse = await retryOperation(async () => {
        const res = await fetch(`${apiBase}/v1/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify(repairBody),
          signal: controller.signal,
        });
        if (!res.ok) throw await parseHttpError(res);
        return res;
      }, 1, 1200, controller.signal);
      const repairData = await repairResponse.json();
      const repairText = toChatMessageText(repairData?.choices?.[0]?.message?.content);
      parsed = parseJsonWithRecovery<any>(repairText, {});
      config = normalizeCharacterCastingConfig(parsed, character);
      issues = validateCharacterCastingConfig(config);
      lastResponseText = repairText;
    }

    if (issues.length > 0) {
      throw new Error(`角色定妆配置生成不完整：${issues.join(' ')}`);
    }

    return config;
  } catch (error: any) {
    if (error?.name === 'AbortError') {
      if (abortSignal?.aborted) throw new Error('Request cancelled');
      throw new Error('角色定妆配置生成超时，请稍后重试。');
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
    if (abortSignal) {
      abortSignal.removeEventListener('abort', handleExternalAbort);
    }
  }
};
