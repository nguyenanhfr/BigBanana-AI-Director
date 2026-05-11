import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clipboard, ShieldAlert, X } from 'lucide-react';
import {
  sanitizeGenerationAuditSnapshot,
  type GenerationAuditConstraint,
  type GenerationAuditSnapshot,
} from '../../services/generationAuditService';

interface GenerationAuditPanelProps {
  isOpen: boolean;
  snapshot?: GenerationAuditSnapshot | null;
  onClose: () => void;
}

const statusClass = {
  ready: 'border-[var(--success)]/40 bg-[var(--success)]/10 text-[var(--success)]',
  warning: 'border-[var(--warning-border)] bg-[var(--warning-bg)] text-[var(--warning-text)]',
  blocked: 'border-[var(--error-border)] bg-[var(--error-bg)] text-[var(--error-text)]',
};

const readinessLabel = {
  'can-generate': '可生成',
  'risky-can-generate': '有风险，仍可生成',
  'missing-required-input': '缺少必要输入',
};

const readinessBody = {
  'can-generate': '本次生成准备信息可追踪，未发现需要优先处理的风险。',
  'risky-can-generate': '可以继续生成，但产物需要人工复核，不能直接作为官方验收通过。',
  'missing-required-input': '主流程已有技术前置条件未满足，请先补齐必要输入。',
};

const promptSectionFallbackLabels = [
  '用户可修改',
  '项目配置',
  '系统固定规则',
  '自动追加约束',
  '实际发送给 provider',
];

const constraintIcon = (constraint: GenerationAuditConstraint) =>
  constraint.severity === 'blocker'
    ? <ShieldAlert className="w-3.5 h-3.5 text-[var(--error-text)] shrink-0" />
    : <AlertTriangle className="w-3.5 h-3.5 text-[var(--warning-text)] shrink-0" />;

const GenerationAuditPanel: React.FC<GenerationAuditPanelProps> = ({
  isOpen,
  snapshot,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const constraints = snapshot ? [...snapshot.promiseMismatches, ...snapshot.constraints] : [];
  const sanitizedJson = snapshot
    ? JSON.stringify(sanitizeGenerationAuditSnapshot(snapshot), null, 2)
    : '';

  const copyJson = async () => {
    if (!sanitizedJson) return;
    try {
      await navigator.clipboard?.writeText(sanitizedJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-[var(--overlay-heavy)] backdrop-blur-sm flex items-center justify-end p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-hidden rounded-xl border border-[var(--border-secondary)] bg-[var(--bg-elevated)] shadow-2xl flex flex-col"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="h-14 px-5 border-b border-[var(--border-primary)] bg-[var(--bg-surface)] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[var(--accent-text)]" />
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)]">生成前检查</h3>
              <p className="text-[10px] text-[var(--text-muted)]">Audit details</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded text-[var(--text-tertiary)] hover:text-[var(--error-text)] hover:bg-[var(--error-hover-bg)]"
            title="关闭"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!snapshot ? (
          <div className="p-6 text-sm text-[var(--text-secondary)]">
            当前没有可展示的审计快照。
          </div>
        ) : (
          <div className="overflow-y-auto p-5 space-y-4">
            <div className={`rounded-lg border px-4 py-3 ${statusClass[snapshot.status]}`}>
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs font-bold tracking-widest">
                  {readinessLabel[snapshot.readiness]}
                </span>
                <span className="text-[10px] font-mono truncate">{snapshot.id}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed">
                {snapshot.summary.maxRisk || readinessBody[snapshot.readiness]}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                ['身份参考', snapshot.summary.identityReference],
                ['输入路线', snapshot.summary.frameRoute],
                ['生成方式', snapshot.summary.renderer],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-base)] px-3 py-2">
                  <p className="text-[9px] text-[var(--text-muted)] uppercase tracking-widest">{label}</p>
                  <p className="mt-1 text-[11px] text-[var(--text-primary)] font-mono">{value}</p>
                </div>
              ))}
            </div>

            <section className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">Summary</h4>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <p className="text-[var(--text-secondary)]">Target: <span className="font-mono">{snapshot.target}</span></p>
                <p className="text-[var(--text-secondary)]">Model: <span className="font-mono">{snapshot.modelCapability.modelId}</span></p>
                <p className="text-[var(--text-secondary)]">Prompt length: <span className="font-mono">{snapshot.promptLength}</span></p>
                <p className="text-[var(--text-secondary)]">Pack: <span className="font-mono">{snapshot.referencePackType || 'n/a'}</span></p>
              </div>
            </section>

            {snapshot.promptSections?.length ? (
              <section className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 space-y-2">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">Prompt 来源拆解</h4>
                <span className="sr-only">{promptSectionFallbackLabels.join(' / ')}</span>
                <div className="space-y-2">
                  {snapshot.promptSections.map((section) => (
                    <details
                      key={`${section.controlType}-${section.source}`}
                      className="rounded bg-[var(--bg-base)] px-3 py-2"
                      open={section.controlType !== 'provider-sent'}
                    >
                      <summary className="cursor-pointer text-[11px] font-bold text-[var(--text-primary)]">
                        {section.label}
                      </summary>
                      <p className="mt-1 text-[9px] text-[var(--text-muted)] font-mono">{section.source}</p>
                      <p className="mt-2 whitespace-pre-wrap text-[10px] leading-relaxed text-[var(--text-secondary)]">
                        {section.content}
                      </p>
                      {section.userAction && (
                        <p className="mt-2 text-[10px] text-[var(--accent-text)]">{section.userAction}</p>
                      )}
                    </details>
                  ))}
                </div>
                {snapshot.providerPromptSummary && (
                  <p className="text-[10px] text-[var(--text-muted)]">
                    实际 provider role: <span className="font-mono">{snapshot.providerPromptSummary.actualRole}</span>
                    {snapshot.providerPromptSummary.hasSystemMessage ? '，包含 system message。' : '，未单独发送 system message。'}
                  </p>
                )}
              </section>
            ) : null}

            {snapshot.identityShapeGuards?.length ? (
              <section className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 space-y-2">
                <h4 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">Identity Shape Guard</h4>
                <div className="space-y-2">
                  {snapshot.identityShapeGuards.map((guard) => (
                    <div key={`${guard.characterId}-${guard.version}`} className="rounded bg-[var(--bg-base)] px-3 py-2 text-[10px] text-[var(--text-secondary)]">
                      <p className="font-mono text-[var(--text-primary)]">
                        {guard.characterName} · v{guard.version} · {guard.source} · {guard.status}
                      </p>
                      <p className="mt-1 leading-relaxed">{guard.summary}</p>
                      {guard.mustPreserve.length > 0 && (
                        <p className="mt-1 text-[var(--text-tertiary)]">Preserve: {guard.mustPreserve.join('；')}</p>
                      )}
                      {guard.mustAvoid.length > 0 && (
                        <p className="mt-1 text-[var(--text-tertiary)]">Avoid: {guard.mustAvoid.join('；')}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {snapshot.providerRequestManifest ? (
              <details className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4">
                <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">Provider Payload</summary>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[11px]">
                  <p className="text-[var(--text-secondary)]">Format: <span className="font-mono">{snapshot.providerRequestManifest.apiFormat}</span></p>
                  <p className="text-[var(--text-secondary)]">Model: <span className="font-mono">{snapshot.providerRequestManifest.model}</span></p>
                  <p className="text-[var(--text-secondary)]">Parts: <span className="font-mono">{snapshot.providerRequestManifest.partsLength}</span></p>
                  <p className="text-[var(--text-secondary)]">Aspect: <span className="font-mono">{snapshot.providerRequestManifest.aspectRatio || 'n/a'}</span></p>
                  <p className="text-[var(--text-secondary)] col-span-2">Endpoint: <span className="font-mono">{snapshot.providerRequestManifest.endpoint || 'n/a'}</span></p>
                </div>
                <div className="mt-3 space-y-2">
                  {snapshot.providerRequestManifest.inlineDataParts.length === 0 ? (
                    <p className="text-xs text-[var(--text-muted)]">无 image body parts。</p>
                  ) : snapshot.providerRequestManifest.inlineDataParts.map((part, index) => (
                    <div key={`${part.field}-${part.sourceAssetId || index}`} className="rounded bg-[var(--bg-base)] px-3 py-2 text-[10px] text-[var(--text-secondary)]">
                      <p className="font-mono text-[var(--text-primary)]">#{index + 1} {part.field}</p>
                      <p>{part.sourceAssetId || 'unknown'} · {part.mimeType || 'unknown mime'} · {part.criticalIdentity ? 'critical identity' : 'reference'}</p>
                      {part.digest && <p className="font-mono text-[var(--text-muted)]">{part.digest}</p>}
                    </div>
                  ))}
                </div>
              </details>
            ) : null}

            <section className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4 space-y-2">
              <h4 className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">Constraints</h4>
              {constraints.length === 0 ? (
                <p className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success)]" />
                  暂无必须处理的风险。
                </p>
              ) : (
                <div className="space-y-2">
                  {constraints.map((constraint) => (
                    <div key={`${constraint.code}-${constraint.label}`} className="rounded-md border border-[var(--border-primary)] bg-[var(--bg-base)] px-3 py-2">
                      <div className="flex items-start gap-2">
                        {constraintIcon(constraint)}
                        <div className="min-w-0">
                          <p className="text-[11px] text-[var(--text-primary)] font-bold">{constraint.label}</p>
                          <p className="mt-0.5 text-[10px] text-[var(--text-tertiary)] leading-relaxed">{constraint.detail}</p>
                          <p className="mt-1 text-[9px] text-[var(--text-muted)] font-mono">{constraint.severity} · {constraint.code}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <details className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4">
              <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">完整 Prompt</summary>
              <pre className="mt-3 max-h-56 overflow-auto whitespace-pre-wrap rounded bg-[var(--bg-base)] p-3 text-[10px] text-[var(--text-secondary)] leading-relaxed">{snapshot.prompt}</pre>
              {snapshot.negativePrompt && (
                <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap rounded bg-[var(--bg-base)] p-3 text-[10px] text-[var(--text-secondary)] leading-relaxed">{snapshot.negativePrompt}</pre>
              )}
            </details>

            <details className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4">
              <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">References</summary>
              <div className="mt-3 space-y-2">
                {snapshot.references.map((reference) => (
                  <div key={`${reference.index}-${reference.sourceAssetId}`} className="rounded bg-[var(--bg-base)] px-3 py-2 text-[10px] text-[var(--text-secondary)]">
                    <p className="font-mono text-[var(--text-primary)]">#{reference.index + 1} {reference.transportStatus}</p>
                    <p>{reference.role} · {reference.authority || 'unknown'} · {reference.sourceAssetId}</p>
                    {reference.providerField && <p className="font-mono text-[var(--text-muted)]">{reference.providerField}</p>}
                  </div>
                ))}
              </div>
            </details>

            <details className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4">
              <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">Dropped</summary>
              <div className="mt-3 space-y-2">
                {snapshot.droppedReferences.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">无 dropped references。</p>
                ) : snapshot.droppedReferences.map((reference) => (
                  <div key={`${reference.index}-${reference.sourceAssetId}`} className="rounded bg-[var(--bg-base)] px-3 py-2 text-[10px] text-[var(--text-secondary)]">
                    <p className="font-mono text-[var(--warning-text)]">{reference.transportStatus} · {reference.dropReason || 'unknown'}</p>
                    <p>{reference.role} · {reference.authority || 'unknown'} · {reference.sourceAssetId}</p>
                  </div>
                ))}
              </div>
            </details>

            <details className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-4">
              <summary className="cursor-pointer text-[10px] font-bold uppercase tracking-widest text-[var(--text-tertiary)]">Audit JSON</summary>
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={copyJson}
                  className="px-3 py-1.5 rounded-md border border-[var(--accent-border)] text-[var(--accent-text)] text-[10px] font-bold flex items-center gap-1.5"
                >
                  <Clipboard className="w-3 h-3" />
                  {copied ? '已复制' : '复制 JSON'}
                </button>
              </div>
              <pre className="mt-3 max-h-72 overflow-auto whitespace-pre-wrap rounded bg-[var(--bg-base)] p-3 text-[10px] text-[var(--text-secondary)] leading-relaxed">{sanitizedJson}</pre>
            </details>
          </div>
        )}
      </div>
    </div>
  );
};

export default GenerationAuditPanel;
