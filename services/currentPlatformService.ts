import {
  CURRENT_API_KEY_STORAGE_KEY,
  CURRENT_ENDPOINT_STORAGE_KEY,
  DEFAULT_NEW_API_ENDPOINT,
  LEGACY_GLOBAL_API_KEY_STORAGE_KEY,
  LEGACY_NEW_API_ENDPOINT_STORAGE_KEY,
  LEGACY_NEW_API_SESSION_STORAGE_KEY,
} from '../constants/platform.ts';

const normalizeEndpoint = (endpoint: string): string =>
  String(endpoint || '').trim().replace(/\/+$/, '');

const getEndpointHostname = (endpoint: string): string => {
  const normalizedEndpoint = normalizeEndpoint(endpoint);
  if (!normalizedEndpoint) return '';

  try {
    return new URL(normalizedEndpoint).hostname.toLowerCase();
  } catch {
    return '';
  }
};

const readEnvApiKey = (name: 'API_KEY' | 'ANTSK_API_KEY' | 'XIMA_API_KEY'): string =>
  String(process.env[name] || '').trim();

const getStorage = (): Storage | null => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  if (typeof localStorage !== 'undefined') {
    return localStorage;
  }
  return null;
};

export const getCurrentEndpoint = (): string => {
  const storage = getStorage();
  const storedEndpoint =
    storage?.getItem(CURRENT_ENDPOINT_STORAGE_KEY) ||
    storage?.getItem(LEGACY_NEW_API_ENDPOINT_STORAGE_KEY) ||
    '';

  return normalizeEndpoint(storedEndpoint) || DEFAULT_NEW_API_ENDPOINT;
};

export const setCurrentEndpoint = (endpoint: string): string => {
  const storage = getStorage();
  const normalizedEndpoint = normalizeEndpoint(endpoint) || DEFAULT_NEW_API_ENDPOINT;
  const previousEndpoint = getCurrentEndpoint();

  if (!storage) {
    return normalizedEndpoint;
  }

  storage.setItem(CURRENT_ENDPOINT_STORAGE_KEY, normalizedEndpoint);
  storage.setItem(LEGACY_NEW_API_ENDPOINT_STORAGE_KEY, normalizedEndpoint);

  if (normalizedEndpoint !== previousEndpoint) {
    storage.removeItem(LEGACY_NEW_API_SESSION_STORAGE_KEY);
  }

  return normalizedEndpoint;
};

export const getCurrentApiKey = (): string => {
  const storage = getStorage();
  return (
    storage?.getItem(CURRENT_API_KEY_STORAGE_KEY) ||
    storage?.getItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY) ||
    ''
  );
};

export const setCurrentApiKey = (value: string): void => {
  const storage = getStorage();
  const apiKey = String(value || '').trim();

  if (!storage) {
    return;
  }

  if (!apiKey) {
    storage.removeItem(CURRENT_API_KEY_STORAGE_KEY);
    storage.removeItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY);
    return;
  }

  storage.setItem(CURRENT_API_KEY_STORAGE_KEY, apiKey);
  storage.setItem(LEGACY_GLOBAL_API_KEY_STORAGE_KEY, apiKey);
};

export const getFallbackApiKeyForEndpoint = (endpoint?: string): string => {
  const hostname = getEndpointHostname(endpoint || getCurrentEndpoint());

  if (hostname === 'rebuild.xima.ai' || hostname.endsWith('.xima.ai')) {
    return readEnvApiKey('XIMA_API_KEY');
  }

  if (hostname === 'api.antsk.cn' || hostname.endsWith('.antsk.cn')) {
    return readEnvApiKey('ANTSK_API_KEY');
  }

  return readEnvApiKey('API_KEY');
};
