const COMPACT_UTC_TIMESTAMP_RE = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/;

const parseCompactUtcTimestamp = (value: string): number | null => {
  const match = String(value || '').trim().match(COMPACT_UTC_TIMESTAMP_RE);
  if (!match) return null;

  const [, year, month, day, hour, minute, second] = match;
  return Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  );
};

const getSignedUrlExpiryMs = (
  url: URL,
  issuedAtParam: string,
  expiresParam: string
): number | null => {
  const issuedAtRaw = url.searchParams.get(issuedAtParam);
  const expiresRaw = url.searchParams.get(expiresParam);
  if (!issuedAtRaw || !expiresRaw) return null;

  const issuedAtMs = parseCompactUtcTimestamp(issuedAtRaw);
  const expiresSeconds = Number(expiresRaw);
  if (issuedAtMs === null || !Number.isFinite(expiresSeconds) || expiresSeconds <= 0) {
    return null;
  }

  return issuedAtMs + expiresSeconds * 1000;
};

export const getSignedMediaUrlExpiryMs = (input: string): number | null => {
  const trimmed = String(input || '').trim();
  if (!/^https?:\/\//i.test(trimmed)) return null;

  try {
    const url = new URL(trimmed);
    return (
      getSignedUrlExpiryMs(url, 'X-Tos-Date', 'X-Tos-Expires') ??
      getSignedUrlExpiryMs(url, 'X-Amz-Date', 'X-Amz-Expires')
    );
  } catch {
    return null;
  }
};

export const isExpiredSignedMediaUrl = (
  input: string,
  nowMs: number = Date.now()
): boolean => {
  const expiryMs = getSignedMediaUrlExpiryMs(input);
  return expiryMs !== null && nowMs >= expiryMs;
};

export const summarizeMediaUrlForLog = (input: string): string => {
  const trimmed = String(input || '').trim();
  try {
    const url = new URL(trimmed);
    return `${url.origin}${url.pathname}`;
  } catch {
    return trimmed.slice(0, 160);
  }
};
