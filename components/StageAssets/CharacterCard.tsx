import React from 'react';
import { User, Check, Shirt, Trash2, Edit2, AlertCircle, FolderPlus, Grid3x3, Link2, Upload, X, ClipboardCheck } from 'lucide-react';
import { Character } from '../../types';
import PromptEditor from './PromptEditor';
import ImageUploadButton from './ImageUploadButton';
import InlineEditableText from './InlineEditableText';
import { getCharacterReadinessLabel, getCharacterReadinessLevel } from '../../services/characterConsistencyService';
import {
  getCharacterCastingStatusLabel,
  isCharacterCastingLocked,
} from '../../services/characterCastingService';

interface CharacterCardProps {
  character: Character;
  isGenerating: boolean;
  shapeReferenceImage?: string;
  onGenerate: () => void;
  onUpload: (file: File) => void;
  onUploadShapeReference: (file: File) => void;
  onClearShapeReference: () => void;
  onPromptSave: (newPrompt: string) => void;
  onOpenWardrobe: () => void;
  onOpenTurnaround: () => void;
  onOpenCastingFlow: () => void;
  onOpenAudit?: () => void;
  onImageClick: (imageUrl: string) => void;
  onDelete: () => void;
  onUpdateInfo: (updates: { name?: string; gender?: string; age?: string; personality?: string }) => void;
  onAddToLibrary: () => void;
  onReplaceFromLibrary: () => void;
}

const CharacterCard: React.FC<CharacterCardProps> = ({
  character,
  isGenerating,
  shapeReferenceImage,
  onGenerate,
  onUpload,
  onUploadShapeReference,
  onClearShapeReference,
  onPromptSave,
  onOpenWardrobe,
  onOpenTurnaround,
  onOpenCastingFlow,
  onOpenAudit,
  onImageClick,
  onDelete,
  onUpdateInfo,
  onAddToLibrary,
  onReplaceFromLibrary,
}) => {
  const isLinked = !!character.libraryId;
  const readinessLevel = getCharacterReadinessLevel(character);
  const readinessLabel = getCharacterReadinessLabel(readinessLevel);
  const castingStatusLabel = getCharacterCastingStatusLabel(character);
  const hasLockedCasting = isCharacterCastingLocked(character);
  const shouldShowCastingStatusBadge = Boolean(castingStatusLabel && castingStatusLabel !== readinessLabel);
  const identityShapeGuardVersions = [...(character.casting?.identityShapeGuardVersions || [])]
    .filter((item) => item.status !== 'archived')
    .sort((a, b) => a.version - b.version);
  const activeIdentityShapeGuard =
    identityShapeGuardVersions.find((item) => item.version === character.casting?.identityShapeGuardActiveVersion) ||
    identityShapeGuardVersions[identityShapeGuardVersions.length - 1];
  const identityShapeGuardStatusLabel =
    activeIdentityShapeGuard?.status === 'confirmed' ? '已确认' : '待确认';
  const identityShapeGuardBadgeLabel = activeIdentityShapeGuard
    ? activeIdentityShapeGuard.status === 'confirmed' ? '形体守卫已确认' : '形体守卫待确认'
    : (character.turnaround?.reviewStatus === 'approved' || hasLockedCasting) ? '形体守卫待确认' : null;
  const shouldShowIdentityShapeGuardBlock = Boolean(
    activeIdentityShapeGuard || character.turnaround?.reviewStatus === 'approved' || hasLockedCasting
  );

  const handleStandardImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onUpload(file);
    e.target.value = '';
  };

  const handleShapeReferenceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onUploadShapeReference(file);
    e.target.value = '';
  };

  return (
    <div className={`bg-[var(--bg-surface)] border rounded-xl overflow-hidden flex flex-col group transition-all hover:shadow-lg ${isLinked ? 'border-[var(--accent-border)] hover:border-[var(--accent)]' : 'border-[var(--border-primary)] hover:border-[var(--border-secondary)]'}`}>
      {isLinked && (
        <div className="px-4 py-1.5 bg-[var(--accent-bg)] border-b border-[var(--accent-border)] flex items-center gap-1.5">
          <Link2 className="w-3 h-3 text-[var(--accent-text)]" />
          <span className="text-[9px] font-mono text-[var(--accent-text)] uppercase tracking-widest">项目角色</span>
        </div>
      )}
      <div className="flex gap-4 p-4 pb-0">
        {/* Character Image */}
        <div className="w-48 flex-shrink-0">
          <div 
            className="aspect-video bg-[var(--bg-elevated)] relative rounded-lg overflow-hidden cursor-pointer"
            onClick={() => character.referenceImage && onImageClick(character.referenceImage)}
          >
            {character.referenceImage ? (
              <>
                <img src={character.referenceImage} alt={character.name} className="w-full h-full object-cover" />
                <div className="absolute top-1.5 right-1.5 p-1 bg-[var(--accent)] text-[var(--text-primary)] rounded shadow-lg">
                  <Check className="w-3 h-3" />
                </div>
              </>
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[var(--text-muted)] p-2 text-center">
                {character.status === 'failed' ? (
                  <>
                    <AlertCircle className="w-8 h-8 mb-2 text-[var(--error)]" />
                    <span className="text-[10px] text-[var(--error)] mb-2">生成失败</span>
                    <ImageUploadButton
                      variant="inline"
                      size="small"
                      onUpload={onUpload}
                      onGenerate={onGenerate}
                      isGenerating={isGenerating}
                      uploadLabel="上传标准图"
                      generateLabel="重试"
                    />
                  </>
                ) : (
                  <>
                    <User className="w-8 h-8 mb-2 opacity-10" />
                    <ImageUploadButton
                      variant="inline"
                      size="small"
                      onUpload={onUpload}
                      onGenerate={onGenerate}
                      isGenerating={isGenerating}
                      uploadLabel="上传标准图"
                      generateLabel="生成"
                    />
                  </>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Character Info & Actions */}
        <div className="flex-1 flex flex-col min-w-0 justify-between">
          {/* Header */}
          <div>
            <InlineEditableText
              value={character.name}
              onSave={(next) => onUpdateInfo({ name: next })}
              inputClassName="font-bold text-[var(--text-primary)] text-base mb-1 bg-[var(--bg-hover)] border border-[var(--border-secondary)] rounded px-2 py-1 w-full focus:outline-none focus:border-[var(--accent)]"
              renderDisplay={(value, startEdit) => (
                <div className="flex items-center gap-2 mb-1 group/name">
                  <h3 className="font-bold text-[var(--text-primary)] text-base">{value}</h3>
                  <button
                    onClick={startEdit}
                    className="opacity-0 group-hover/name:opacity-100 text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] transition-opacity"
                  >
                    <Edit2 className="w-3 h-3" />
                  </button>
                </div>
              )}
            />
            <div className="flex items-center gap-2">
              <InlineEditableText
                value={character.gender}
                onSave={(next) => onUpdateInfo({ gender: next })}
                inputClassName="text-[10px] text-[var(--text-primary)] font-mono uppercase bg-[var(--bg-hover)] border border-[var(--border-secondary)] px-2 py-0.5 rounded focus:outline-none focus:border-[var(--accent)] w-20"
                renderDisplay={(value, startEdit) => (
                  <span
                    onClick={startEdit}
                    className="text-[10px] text-[var(--text-tertiary)] font-mono uppercase bg-[var(--bg-elevated)] px-2 py-0.5 rounded cursor-pointer hover:bg-[var(--bg-hover)] hover:text-[var(--text-secondary)] transition-colors"
                  >
                    {value}
                  </span>
                )}
              />
              <InlineEditableText
                value={character.age}
                onSave={(next) => onUpdateInfo({ age: next })}
                inputClassName="text-[10px] text-[var(--text-primary)] bg-[var(--bg-hover)] border border-[var(--border-secondary)] px-2 py-0.5 rounded focus:outline-none focus:border-[var(--accent)] w-20"
                renderDisplay={(value, startEdit) => (
                  <span
                    onClick={startEdit}
                    className="text-[10px] text-[var(--text-tertiary)] cursor-pointer hover:text-[var(--text-secondary)] transition-colors"
                  >
                    {value}
                  </span>
                )}
              />
              {character.variations && character.variations.length > 0 && (
                <span className="text-[9px] text-[var(--text-tertiary)] font-mono flex items-center gap-1 bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded">
                  <Shirt className="w-2.5 h-2.5" /> +{character.variations.length}
                </span>
              )}
              {readinessLabel && (
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                    readinessLevel === 'high_consistency' || readinessLevel === 'official_lock'
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-text)]'
                      : readinessLevel === 'recommended'
                        ? 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                        : 'bg-[var(--warning-bg)] text-[var(--warning-text)]'
                  }`}
                >
                  {readinessLabel}
                </span>
              )}
              {shouldShowCastingStatusBadge && castingStatusLabel && (
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                    hasLockedCasting
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-text)]'
                      : 'bg-[var(--bg-hover)] text-[var(--text-secondary)]'
                  }`}
                >
                  {castingStatusLabel}
                </span>
              )}
              {identityShapeGuardBadgeLabel && (
                <span
                  className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                    identityShapeGuardBadgeLabel === '形体守卫已确认'
                      ? 'bg-[var(--accent-bg)] text-[var(--accent-text)]'
                      : 'bg-[var(--warning-bg)] text-[var(--warning-text)]'
                  }`}
                >
                  {identityShapeGuardBadgeLabel}
                </span>
              )}
            </div>
          </div>

          {/* Actions Row */}
          <div className="flex flex-col gap-2 mt-2">
            {/* Manage Wardrobe Button */}
            <button 
              onClick={onOpenWardrobe}
              className="w-full py-1.5 bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border border-[var(--border-primary)] transition-colors"
            >
              <Shirt className="w-3 h-3" />
              服装变体
            </button>

            {onOpenAudit && (
              <button
                type="button"
                onClick={onOpenAudit}
                className="w-full py-1.5 bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border border-[var(--border-primary)] transition-colors"
                title="查看角色资产来源"
              >
                <ClipboardCheck className="w-3 h-3" />
                资产来源
              </button>
            )}

            {/* Turnaround Sheet Button */}
            <button 
              onClick={onOpenTurnaround}
              className={`w-full py-1.5 rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border transition-colors ${
                character.turnaround?.status === 'completed'
                  ? 'bg-[var(--accent-bg)] hover:bg-[var(--accent-hover-bg)] text-[var(--accent-text)] border-[var(--accent-border)]'
                  : 'bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] border-[var(--border-primary)]'
              }`}
            >
              <Grid3x3 className="w-3 h-3" />
              查看/验收定妆
              {character.turnaround?.status === 'completed' && (
                <Check className="w-2.5 h-2.5" />
              )}
            </button>

            {/* Upload Button */}
            {character.referenceImage && (
              <div className="w-full">
                <ImageUploadButton
                  variant="separate"
                  hasImage={true}
                  onUpload={onUpload}
                  onGenerate={onGenerate}
                  isGenerating={isGenerating}
                  uploadLabel="替换标准图"
                />
              </div>
            )}

            {character.casting && !hasLockedCasting && (
              <button
                onClick={onOpenCastingFlow}
                disabled={isGenerating}
                className="w-full py-1.5 bg-[var(--accent-bg)] hover:bg-[var(--accent-hover-bg)] text-[var(--accent-text)] rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border border-[var(--accent-border)] transition-colors disabled:opacity-30"
              >
                <Check className="w-3 h-3" />
                继续定妆
              </button>
            )}

            <button
              onClick={onReplaceFromLibrary}
              disabled={isGenerating}
              className="w-full py-1.5 bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 border border-[var(--border-primary)] transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <FolderPlus className="w-3 h-3" />
              从资产库替换
            </button>
          </div>
        </div>
      </div>

      {/* Prompt Section & Generate Button */}
      <div className="p-4 flex-1 flex flex-col">
        {/* Prompt Section */}
        <div className="flex-1 mb-3">
          <PromptEditor
            prompt={character.visualPrompt || ''}
            onSave={onPromptSave}
            label="角色提示词"
            placeholder="输入角色的视觉描述..."
          />
        </div>

        <div className="mb-3 border border-[var(--border-primary)] rounded-lg p-2.5 bg-[var(--bg-elevated)]/40">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase tracking-wider">角色定妆标准</span>
            <label className="px-2 py-1 bg-[var(--bg-hover)] border border-[var(--border-secondary)] rounded text-[9px] font-bold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer flex items-center gap-1">
              <Upload className="w-3 h-3" />
              上传角色标准图
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleStandardImageChange}
              />
            </label>
          </div>
          <span className="text-[9px] text-[var(--text-muted)]">
            后续分镜、关键帧和视频将以此为角色标准形象。
          </span>
          {character.casting?.sourceImage && !hasLockedCasting && (
            <button
              onClick={onOpenCastingFlow}
              className="mt-2 w-full flex items-center gap-2 p-2 rounded border border-[var(--border-primary)] hover:border-[var(--border-secondary)] transition-colors text-left"
            >
              <img src={character.casting.sourceImage} alt="角色标准图" className="w-10 h-10 rounded object-cover" />
              <span className="text-[10px] text-[var(--text-secondary)]">
                {castingStatusLabel || '继续完成角色定妆流程'}
              </span>
            </button>
          )}
          {shouldShowIdentityShapeGuardBlock && (
            <div className="mt-2 rounded border border-[var(--accent-border)] bg-[var(--accent-bg)]/20 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold text-[var(--accent-text)]">形体守卫</span>
                <span className="text-[9px] font-mono text-[var(--text-tertiary)]">
                  {activeIdentityShapeGuard ? `v${activeIdentityShapeGuard.version} · ${identityShapeGuardStatusLabel}` : '未生成'}
                </span>
              </div>
              <p className="mt-1 text-[9px] leading-relaxed text-[var(--text-secondary)] line-clamp-2">
                {activeIdentityShapeGuard?.summary || '当前定妆已通过，但形体守卫尚未提炼。打开定妆并重新点击「通过」后会自动生成。'}
              </p>
              {activeIdentityShapeGuard && activeIdentityShapeGuard.mustPreserve.length > 0 && (
                <p className="mt-1 text-[9px] leading-relaxed text-[var(--text-muted)] line-clamp-1">
                  保持：{activeIdentityShapeGuard.mustPreserve.slice(0, 2).join('；')}
                </p>
              )}
              <button
                onClick={onOpenTurnaround}
                className="mt-2 w-full py-1.5 rounded bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[10px] font-bold text-[var(--accent-text)] border border-[var(--accent-border)] transition-colors"
              >
                查看/确认形体守卫
              </button>
            </div>
          )}
        </div>

        <div className="mb-3 border border-[var(--border-primary)] rounded-lg p-2.5 bg-[var(--bg-elevated)]/40">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-mono text-[var(--text-tertiary)] uppercase tracking-wider">外形参考</span>
            {shapeReferenceImage && (
              <button
                onClick={onClearShapeReference}
                disabled={isGenerating}
                className="text-[9px] text-[var(--text-tertiary)] hover:text-[var(--text-primary)] disabled:opacity-30"
                title="清除外形参考"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <label className="px-2 py-1 bg-[var(--bg-hover)] border border-[var(--border-secondary)] rounded text-[9px] font-bold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer flex items-center gap-1">
              <Upload className="w-3 h-3" />
              上传外形参考
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleShapeReferenceChange}
              />
            </label>
            <span className="text-[9px] text-[var(--text-muted)]">仅用于轮廓、比例和姿态参考，不作为角色定妆标准</span>
          </div>
          {shapeReferenceImage && (
            <button
              onClick={() => onImageClick(shapeReferenceImage)}
              className="mt-2 w-full flex items-center gap-2 p-2 rounded border border-[var(--border-primary)] hover:border-[var(--border-secondary)] transition-colors text-left"
            >
              <img src={shapeReferenceImage} alt="角色外形参考" className="w-10 h-10 rounded object-cover" />
              <span className="text-[10px] text-[var(--text-secondary)]">已设置外形参考，下次生成将作为辅助轮廓参考</span>
            </button>
          )}
        </div>

        <button
          onClick={onAddToLibrary}
          disabled={isGenerating}
          className="w-full py-2 mt-2 bg-[var(--bg-elevated)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-primary)] rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <FolderPlus className="w-3 h-3" />
          加入资产库
        </button>

        {/* Delete Button */}
        <button
          onClick={onDelete}
          disabled={isGenerating}
          className="w-full py-2 mt-2 bg-transparent hover:bg-[var(--error-bg)] text-[var(--error-text)] hover:text-[var(--error-text)] border border-[var(--error-border)] hover:border-[var(--error-border)] rounded text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <Trash2 className="w-3 h-3" />
          删除角色
        </button>
      </div>
    </div>
  );
};

export default CharacterCard;
