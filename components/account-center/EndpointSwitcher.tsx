import React, { useEffect, useMemo, useState } from 'react';
import { Globe, RotateCcw } from 'lucide-react';

import { PLATFORM_NAME } from '../../constants/brand';
import { DEFAULT_NEW_API_ENDPOINT } from '../../constants/platform';

interface EndpointSwitcherProps {
  activeEndpoint: string;
  isLoading?: boolean;
  onApply: (endpoint: string) => void;
}

const normalizeEndpoint = (value: string): string => String(value || '').trim().replace(/\/+$/, '');

export const EndpointSwitcher: React.FC<EndpointSwitcherProps> = ({
  activeEndpoint,
  isLoading = false,
  onApply,
}) => {
  const [draftEndpoint, setDraftEndpoint] = useState(activeEndpoint);

  useEffect(() => {
    setDraftEndpoint(activeEndpoint);
  }, [activeEndpoint]);

  const normalizedActiveEndpoint = useMemo(() => normalizeEndpoint(activeEndpoint), [activeEndpoint]);
  const normalizedDraftEndpoint = useMemo(() => normalizeEndpoint(draftEndpoint), [draftEndpoint]);
  const usingDefaultEndpoint = normalizedActiveEndpoint === DEFAULT_NEW_API_ENDPOINT;
  const canApplyDraft = normalizedDraftEndpoint.length > 0 && normalizedDraftEndpoint !== normalizedActiveEndpoint;

  return (
    <div className="border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[var(--text-primary)]">
            <Globe className="h-4 w-4 text-[var(--accent-text)]" />
            <span className="text-xs font-bold uppercase tracking-widest">当前连接平台</span>
          </div>
          <div className="mt-2 text-sm font-medium text-[var(--text-primary)]">
            {usingDefaultEndpoint ? `${PLATFORM_NAME}（默认）` : '兼容 new-api 站点'}
          </div>
          <div className="mt-1 break-all font-mono text-[10px] leading-relaxed text-[var(--text-tertiary)]">
            {normalizedActiveEndpoint}
          </div>
        </div>

        <div className="flex flex-col gap-3 xl:min-w-[420px]">
          <input
            value={draftEndpoint}
            onChange={(event) => setDraftEndpoint(event.target.value)}
            placeholder={DEFAULT_NEW_API_ENDPOINT}
            className="w-full border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-4 py-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none transition-colors focus:border-[var(--border-secondary)]"
            disabled={isLoading}
          />
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={() => onApply(DEFAULT_NEW_API_ENDPOINT)}
              disabled={isLoading || usingDefaultEndpoint}
              className="flex items-center justify-center gap-2 border border-[var(--border-primary)] px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)] transition-colors hover:border-[var(--border-secondary)] hover:text-[var(--text-primary)] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复默认 Xima
            </button>
            <button
              type="button"
              onClick={() => onApply(normalizedDraftEndpoint)}
              disabled={isLoading || !canApplyDraft}
              className="flex items-center justify-center gap-2 bg-[var(--btn-primary-bg)] px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-[var(--btn-primary-text)] transition-colors hover:bg-[var(--btn-primary-hover)] disabled:opacity-50"
            >
              应用站点
            </button>
          </div>
        </div>
      </div>
      <div className="mt-3 text-[10px] font-mono leading-relaxed text-[var(--text-muted)]">
        默认接入 {PLATFORM_NAME}，同时保留手动切换其他兼容 new-api 站点的能力。切换后会清理当前站点会话，但不会清空项目 API Key。
      </div>
    </div>
  );
};
