interface FriendlyModerationOptions {
  includeUnknownReasonCode?: boolean;
}

interface ModerationReasonCopy {
  label: string;
  suggestion: string;
}

const MODERATION_REASON_COPY: Record<string, ModerationReasonCopy> = {
  violence: {
    label: '涉及暴力或伤害内容',
    suggestion: '请弱化打斗、攻击、受伤、血腥、武器等描述。',
  },
  'graphic-violence': {
    label: '涉及明显血腥或重度暴力内容',
    suggestion: '请删除血浆、伤口特写、残肢等过于刺激的描述。',
  },
  sexual: {
    label: '涉及成人、裸露或性暗示内容',
    suggestion: '请改成非裸露、非挑逗、非性暗示的中性表达。',
  },
  'people-in-user-uploads': {
    label: '上传的参考图中包含人物或清晰人脸',
    suggestion: '请尽量改用不含人物主体的参考图，或先移除参考图后重试。',
  },
};

const normalizeModerationReason = (reason: string): string =>
  reason.trim().toLowerCase().replace(/_/g, '-');

const extractModerationReasons = (message: string): string[] => {
  const matched = message.match(/Possible reasons:\s*([^\n]+)/i);
  if (!matched?.[1]) return [];

  const reasonSegment = matched[1].trim().replace(/[.。]+$/, '');
  return Array.from(
    new Set(
      reasonSegment
        .split(',')
        .map(normalizeModerationReason)
        .filter(Boolean)
    )
  );
};

const buildUnknownReasonCopy = (
  reason: string,
  includeUnknownReasonCode: boolean
): string => {
  if (!includeUnknownReasonCode) {
    return '触发了内容安全策略，请删减相关敏感描述或参考图后重试。';
  }

  return `触发了内容安全策略（${reason}），请删减相关敏感描述或参考图后重试。`;
};

const stripHtmlForErrorText = (message: string): string =>
  message
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#38;|&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

const extractHttpStatus = (message: string): string | undefined => {
  const httpMatch = message.match(/\bHTTP(?:\s*error|错误)?[:\s]+([45]\d{2})\b/i);
  if (httpMatch?.[1]) return httpMatch[1];

  const cloudflareCodeMatch = message.match(/errorcode[_-]([45]\d{2})/i);
  if (cloudflareCodeMatch?.[1]) return cloudflareCodeMatch[1];

  const statusTitleMatch = message.match(/\b(502|503|504|500)\b/);
  return statusTitleMatch?.[1];
};

export const summarizeProviderError = (message?: string | null): string | null => {
  const raw = String(message || '').trim();
  if (!raw) return null;

  const normalized = stripHtmlForErrorText(raw);
  const status = extractHttpStatus(raw) || extractHttpStatus(normalized);
  const isCloudflare = /cloudflare|cf-error|cf-cloudflare-status|cf-host-status|cf-ray|errorcode[_-]50/i.test(raw);
  const hasHtml = /<!doctype|<html|<body|<\/div>|<\/span>|<h1|<title/i.test(raw);

  if (isCloudflare) {
    const statusText = status ? `HTTP ${status}` : '5xx';
    const sourceHint = /error-source|host-status/i.test(raw)
      ? 'Cloudflare 可用，但源站服务返回异常。'
      : 'Cloudflare 网关返回异常。';
    return `视频服务网关异常（${statusText}）。${sourceHint}`;
  }

  if (status && /^5/.test(status)) {
    return `视频服务暂时不可用（HTTP ${status}）。请稍后重试。`;
  }

  if (hasHtml) {
    return '视频服务返回了异常网页响应，未返回可解析的视频任务结果。请稍后重试。';
  }

  return null;
};

export const toFriendlyProviderErrorMessage = (message?: string | null): string | null => {
  const summary = summarizeProviderError(message);
  if (!summary) return null;

  return `${summary}\n系统已隐藏原始错误页面，避免展示服务端 HTML。`;
};

export const toFriendlyModerationMessage = (
  message?: string | null,
  options: FriendlyModerationOptions = {}
): string | null => {
  if (!message) return null;
  if (!/blocked by our moderation system/i.test(message) && !/Possible reasons:/i.test(message)) {
    return null;
  }

  const reasons = extractModerationReasons(message);
  const lines = ['内容审核未通过，请调整提示词或参考图后重试。'];

  if (reasons.length === 0) {
    lines.push('建议避免血腥暴力、成人性暗示内容；如上传了参考图，尽量不要包含人物或清晰人脸。');
    return lines.join('\n');
  }

  lines.push('你可以这样修改：');
  reasons.forEach((reason) => {
    const copy = MODERATION_REASON_COPY[reason];
    lines.push(
      copy
        ? `- ${copy.label}：${copy.suggestion}`
        : `- ${buildUnknownReasonCopy(reason, !!options.includeUnknownReasonCode)}`
    );
  });

  return lines.join('\n');
};
