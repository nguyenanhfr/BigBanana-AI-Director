const LOCAL_DEV_HOSTNAMES = new Set(['localhost', '127.0.0.1', '0.0.0.0']);

const parseUrl = (value?: string | null): URL | null => {
  const trimmed = String(value || '').trim();
  if (!trimmed) return null;

  try {
    return new URL(trimmed);
  } catch {
    return null;
  }
};

const normalizeApiBase = (apiBase: string): string => String(apiBase || '').trim().replace(/\/+$/, '');

const normalizeEndpoint = (endpoint: string): string => {
  const trimmed = String(endpoint || '').trim();
  if (!trimmed) return '/';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
};

export const shouldUseDevModelProxy = (appOrigin: string | undefined, apiBase: string): boolean => {
  const appUrl = parseUrl(appOrigin);
  const targetUrl = parseUrl(normalizeApiBase(apiBase));
  if (!appUrl || !targetUrl) return false;

  if (!LOCAL_DEV_HOSTNAMES.has(appUrl.hostname)) {
    return false;
  }

  return appUrl.origin !== targetUrl.origin;
};

export const buildModelRequestUrl = (
  apiBase: string,
  endpoint: string,
  appOrigin?: string
): string => {
  const normalizedBase = normalizeApiBase(apiBase);
  const normalizedEndpoint = normalizeEndpoint(endpoint);

  if (shouldUseDevModelProxy(appOrigin, normalizedBase)) {
    const proxyUrl = new URL('/api/model-proxy', appOrigin);
    proxyUrl.searchParams.set('base', normalizedBase);
    proxyUrl.searchParams.set('endpoint', normalizedEndpoint);
    return proxyUrl.toString();
  }

  return new URL(normalizedEndpoint, `${normalizedBase}/`).toString();
};

export const getCurrentAppOrigin = (): string | undefined => {
  if (typeof window === 'undefined') return undefined;
  return window.location?.origin;
};
