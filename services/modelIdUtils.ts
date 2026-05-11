const normalizeEndpoint = (endpoint?: string): string => String(endpoint || '').trim().replace(/\/+$/, '');

const XIMA_HOSTNAME = 'rebuild.xima.ai';

export const DEFAULT_CHAT_VERIFY_MODEL = 'gpt-5.2';

const CHAT_MODEL_ID_ALIASES: Record<string, string> = {
  'gpt-41': 'gpt-5.4',
};

const XIMA_CHAT_MODEL_ID_ALIASES: Record<string, string> = {
  'gpt-5.1': 'azure/gpt-5.1',
  'gpt-5.2': 'azure/gpt-5.4',
  'gpt-5.4': 'azure/gpt-5.4',
};

export const isXimaEndpoint = (endpoint?: string): boolean => {
  const normalizedEndpoint = normalizeEndpoint(endpoint);
  if (!normalizedEndpoint) return false;

  try {
    return new URL(normalizedEndpoint).hostname.toLowerCase() === XIMA_HOSTNAME;
  } catch {
    return false;
  }
};

export const normalizeChatModelId = (modelId?: string): string | undefined => {
  if (!modelId) return modelId;

  const trimmedModelId = modelId.trim();
  return CHAT_MODEL_ID_ALIASES[trimmedModelId.toLowerCase()] || trimmedModelId;
};

export const resolveChatModelIdForEndpoint = (modelId?: string, endpoint?: string): string | undefined => {
  const normalizedModelId = normalizeChatModelId(modelId);
  if (!normalizedModelId) return normalizedModelId;
  if (!isXimaEndpoint(endpoint)) return normalizedModelId;
  return XIMA_CHAT_MODEL_ID_ALIASES[normalizedModelId.toLowerCase()] || normalizedModelId;
};

export const resolveChatVerifyModelForEndpoint = (endpoint?: string): string =>
  resolveChatModelIdForEndpoint(DEFAULT_CHAT_VERIFY_MODEL, endpoint) || DEFAULT_CHAT_VERIFY_MODEL;
