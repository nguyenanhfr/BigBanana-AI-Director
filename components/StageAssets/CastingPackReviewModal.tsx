import React, { useMemo, useState } from 'react';
import { Check, Loader2, RotateCcw, Sparkles, X } from 'lucide-react';
import type {
  Character,
  CharacterCastingRepairCandidate,
  CharacterOfficialPackChecklistItem,
} from '../../types';
import { buildDefaultOfficialPackChecklist } from '../../services/characterCastingPackService';

interface CastingPackReviewModalProps {
  character: Character;
  isBusy: boolean;
  selectedCandidateId?: string | null;
  onSelectCandidate: (candidateId: string) => void;
  onConfirm: () => void;
  onClose: () => void;
}

const normalizeChecklist = (
  character: Character
): CharacterOfficialPackChecklistItem[] => {
  const existing = character.casting?.officialPack?.fidelityChecklist || [];
  return existing.length ? existing : buildDefaultOfficialPackChecklist(character.name);
};

const CastingPackReviewModal: React.FC<CastingPackReviewModalProps> = ({
  character,
  isBusy,
  selectedCandidateId,
  onSelectCandidate,
  onConfirm,
  onClose,
}) => {
  const sourceImage = character.casting?.officialPack?.sourceImage || character.casting?.sourceImage;
  const candidates = character.casting?.repairCandidates || [];
  const selectedCandidate = candidates.find((item) => item.id === selectedCandidateId) || candidates[0];
  const pack = character.casting?.officialPack;
  const [checklist, setChecklist] = useState<CharacterOfficialPackChecklistItem[]>(
    () => normalizeChecklist(character)
  );

  const reviewImages = useMemo(
    () => {
      const seen = new Set<string>();
      return [
        { label: '源图', imageUrl: sourceImage },
        { label: '九宫定妆', imageUrl: pack?.turnaroundSheetImage },
        { label: '官方主图', imageUrl: pack?.heroImage },
        { label: '多视角', imageUrl: pack?.turnaroundImage },
        { label: '脸部特写', imageUrl: pack?.faceCloseupImage },
        { label: '轮廓锚点', imageUrl: pack?.silhouetteImage },
      ].filter((item): item is { label: string; imageUrl: string } => {
        if (!item.imageUrl || seen.has(item.imageUrl)) return false;
        seen.add(item.imageUrl);
        return true;
      });
    },
    [pack, sourceImage]
  );

  if (!character.casting || !sourceImage) return null;

  const hasBlockingChecklistItem = checklist.some((item) => item.status !== 'pass');

  const updateChecklistStatus = (
    key: string,
    status: CharacterOfficialPackChecklistItem['status']
  ) => {
    setChecklist((items) =>
      items.map((item) => (item.key === key ? { ...item, status } : item))
    );
  };

  const markAllPass = () => {
    if (isBusy) return;
    setChecklist((items) => items.map((item) => ({ ...item, status: 'pass' })));
  };

  const renderCandidateCard = (candidate: CharacterCastingRepairCandidate) => {
    const isSelected = candidate.id === (selectedCandidate?.id || selectedCandidateId);
    return (
      <button
        key={candidate.id}
        onClick={() => onSelectCandidate(candidate.id)}
        disabled={isBusy}
        className={`text-left rounded-lg border p-3 transition-all ${
          isSelected
            ? 'border-[var(--accent)] bg-[var(--accent-bg)]/40'
            : 'border-[var(--border-primary)] bg-[var(--bg-elevated)] hover:border-[var(--border-secondary)]'
        }`}
      >
        <div className="aspect-square overflow-hidden rounded-md bg-[var(--bg-base)] mb-3">
          <img src={candidate.imageUrl} alt={candidate.label} className="w-full h-full object-cover" />
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-[var(--text-primary)]">{candidate.label}</p>
          {isSelected && <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />}
        </div>
      </button>
    );
  };

  return (
    <div className="absolute inset-0 z-50 bg-[var(--bg-base)]/95 backdrop-blur-sm flex items-center justify-center p-6">
      <div className="w-full max-w-6xl max-h-[90vh] overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-primary)]">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-widest text-[var(--text-tertiary)] font-bold">角色定妆验收</p>
            <h3 className="text-lg font-bold text-[var(--text-primary)] mt-1">
              {character.name} · 角色定妆
            </h3>
          </div>
          <button
            onClick={onClose}
            disabled={isBusy}
            className="p-2 rounded-full hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] disabled:opacity-30"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-150px)] space-y-6">
          {isBusy && (
            <section className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-bg)]/40 p-4">
              <div className="flex items-start gap-3">
                <Loader2 className="w-5 h-5 animate-spin text-[var(--accent)] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">正在生成角色定妆</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">
                    {'上传图解析 -> 造型九宫生成 -> 形体守卫提炼 -> 等待人工验收'}
                  </p>
                  <p className="text-xs text-[var(--warning-text)] mt-2">
                    生成期间无法通过验收，也不能执行局部修正。生成完成后再检查图像和形体守卫。
                  </p>
                  <p className="text-[10px] text-[var(--text-tertiary)] mt-2">
                    生成任务进行中，关闭将导致状态丢失。
                  </p>
                </div>
              </div>
            </section>
          )}
          <section>
            <div className="flex items-center justify-between gap-3 mb-3">
              <div>
                <p className="text-sm font-bold text-[var(--text-primary)]">定妆视觉资产</p>
                <p className="text-xs text-[var(--text-tertiary)] mt-1">先验收高保真角色资产，再进入分镜主流程</p>
              </div>
              {isBusy && (
                <div className="flex items-center gap-2 text-xs text-[var(--text-tertiary)]">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  正在生成角色定妆...
                </div>
              )}
            </div>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {reviewImages.map((item) => (
                <div key={item.label} className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-elevated)] overflow-hidden">
                  <div className="aspect-square bg-[var(--bg-base)]">
                    <img src={item.imageUrl} alt={`${character.name} ${item.label}`} className="w-full h-full object-cover" />
                  </div>
                  <p className="px-3 py-2 text-xs font-bold text-[var(--text-secondary)]">{item.label}</p>
                </div>
              ))}
            </div>
          </section>

          {candidates.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div>
                  <p className="text-sm font-bold text-[var(--text-primary)]">修正候选</p>
                  <p className="text-xs text-[var(--text-tertiary)] mt-1">不作为最终定妆入口，仅作为角色定妆修正来源</p>
                </div>
                <button
                  disabled={isBusy}
                  className="inline-flex items-center gap-2 text-xs text-[var(--accent)] font-bold disabled:opacity-30"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重新生成定妆
                </button>
              </div>
              <div className="grid md:grid-cols-3 gap-4">
                {candidates.map(renderCandidateCard)}
              </div>
            </section>
          )}

          <section className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-elevated)] p-4">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2 text-[var(--accent)]">
                <Sparkles className="w-4 h-4" />
                <p className="text-sm font-bold">高保真验收清单</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  disabled={isBusy}
                  className="text-xs px-3 py-1.5 rounded-md border border-[var(--border-primary)] text-[var(--text-secondary)] disabled:opacity-30"
                >
                  只修正脸部
                </button>
                <button
                  disabled={isBusy}
                  className="text-xs px-3 py-1.5 rounded-md border border-[var(--border-primary)] text-[var(--text-secondary)] disabled:opacity-30"
                >
                  只修正体型/轮廓
                </button>
                <button
                  onClick={markAllPass}
                  disabled={isBusy}
                  className="text-xs px-3 py-1.5 rounded-md bg-[var(--accent)] text-[var(--text-primary)] font-bold disabled:opacity-30"
                >
                  全部通过
                </button>
              </div>
            </div>
            <p className="text-xs text-[var(--text-tertiary)] mb-3">
              核心项包括体型、脸部、材质、配件、颜色、标记、肢体和风格。
            </p>
            <div className="grid md:grid-cols-2 gap-3">
              {checklist.map((item) => (
                <div key={item.key} className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-surface)] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-bold text-[var(--text-primary)]">{item.label}</p>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => updateChecklistStatus(item.key, 'pass')}
                        disabled={isBusy}
                        className={`text-[10px] px-2 py-1 rounded ${item.status === 'pass' ? 'bg-[var(--success)] text-white' : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'}`}
                      >
                        通过
                      </button>
                      <button
                        onClick={() => updateChecklistStatus(item.key, 'fail')}
                        disabled={isBusy}
                        className={`text-[10px] px-2 py-1 rounded ${item.status === 'fail' ? 'bg-[var(--error)] text-white' : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'}`}
                      >
                        失败
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--text-tertiary)] mt-2">{item.expected}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-[var(--border-primary)] bg-[var(--bg-elevated)] flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            disabled={isBusy}
            className="px-4 py-2 rounded-lg border border-[var(--border-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] disabled:opacity-30"
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            disabled={isBusy || hasBlockingChecklistItem}
            className="px-4 py-2 rounded-lg bg-[var(--btn-primary-bg)] text-[var(--btn-primary-text)] font-bold disabled:opacity-30"
          >
            确认并锁定角色定妆
          </button>
        </div>
      </div>
    </div>
  );
};

export default CastingPackReviewModal;
