import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildOfficialPackFromCharacterTurnaround,
  buildDefaultOfficialPackChecklist,
  getCharacterCompletedTurnaroundImage,
  getCharacterOfficialPackImages,
  getCharacterOfficialPackStatusLabel,
  isCharacterOfficialPackApproved,
} from '../services/characterCastingPackService.ts';
import {
  getCharacterCastingStatusLabel,
  isCharacterCastingLocked,
} from '../services/characterCastingService.ts';
import { selectShotReferenceImages } from '../services/characterConsistencyService.ts';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

const baseCharacter = {
  id: 'char-1',
  name: '小兽',
  gender: '未说明',
  age: '幼年',
  personality: '倔强',
  variations: [],
};

test('official pack approval is the only official casting completion condition', () => {
  const legacyLocked = {
    ...baseCharacter,
    referenceImage: 'legacy-ref',
    casting: {
      canonicalImage: 'canonical-ref',
      status: 'locked',
      assessment: 'direct-lock',
      lockMode: 'official-lock',
    },
  } as any;

  assert.equal(isCharacterOfficialPackApproved(legacyLocked), false);
  assert.equal(isCharacterCastingLocked(legacyLocked), false);
  assert.equal(getCharacterCastingStatusLabel(legacyLocked), '角色定妆待验收');

  const approved = {
    ...baseCharacter,
    referenceImage: 'legacy-ref',
    casting: {
      canonicalImage: 'canonical-ref',
      status: 'pack-approved',
      officialPack: {
        id: 'pack-1',
        status: 'approved',
        sourceImage: 'source-ref',
        turnaroundSheetImage: 'turnaround-sheet-ref',
        heroImage: 'hero-ref',
        turnaroundImage: 'turnaround-ref',
        faceCloseupImage: 'face-ref',
        silhouetteImage: 'silhouette-ref',
        materialSwatchImage: 'material-ref',
        fidelityChecklist: [],
        approvedAt: 1,
        version: 1,
      },
    },
  } as any;

  assert.equal(isCharacterOfficialPackApproved(approved), true);
  assert.equal(isCharacterCastingLocked(approved), true);
  assert.equal(getCharacterCastingStatusLabel(approved), '角色定妆已锁定');
});

test('approved official pack requires generated pack evidence beyond source image', () => {
  const copiedSourcePack = {
    ...baseCharacter,
    referenceImage: 'source-ref',
    casting: {
      canonicalImage: 'source-ref',
      status: 'pack-approved',
      officialPack: {
        id: 'pack-copied-source',
        status: 'approved',
        sourceImage: 'source-ref',
        heroImage: 'source-ref',
        turnaroundImage: 'source-ref',
        faceCloseupImage: 'source-ref',
        silhouetteImage: 'source-ref',
        fidelityChecklist: buildDefaultOfficialPackChecklist('小兽').map((item) => ({
          ...item,
          status: 'pass',
        })),
        approvedAt: 1,
        version: 1,
      },
    },
  } as any;

  assert.equal(isCharacterOfficialPackApproved(copiedSourcePack), false);
  assert.equal(isCharacterCastingLocked(copiedSourcePack), false);
  assert.deepEqual(getCharacterOfficialPackImages(copiedSourcePack), []);
});

test('approved official pack requires generated turnaround sheet evidence', () => {
  const slotOnlyPack = {
    ...baseCharacter,
    casting: {
      status: 'pack-approved',
      officialPack: {
        id: 'pack-slot-only',
        status: 'approved',
        sourceImage: 'source-ref',
        heroImage: 'hero-ref',
        turnaroundImage: 'turnaround-ref',
        faceCloseupImage: 'face-ref',
        silhouetteImage: 'silhouette-ref',
        fidelityChecklist: buildDefaultOfficialPackChecklist('小兽').map((item) => ({
          ...item,
          status: 'pass',
        })),
        approvedAt: 1,
        version: 1,
      },
    },
  } as any;

  assert.equal(isCharacterOfficialPackApproved(slotOnlyPack), false);
  assert.deepEqual(getCharacterOfficialPackImages(slotOnlyPack), []);
});

test('completed turnaround without approved review cannot be wrapped as official pack', () => {
  const character = {
    ...baseCharacter,
    referenceImage: 'source-ref',
    turnaround: {
      status: 'completed',
      imageUrl: 'turnaround-sheet-ref',
      panels: [],
    },
    casting: {
      sourceImage: 'source-ref',
      officialPack: {
        id: 'pack-existing',
        status: 'review',
        sourceImage: 'source-ref',
        fidelityChecklist: [],
        version: 1,
      },
    },
  } as any;

  assert.equal(buildOfficialPackFromCharacterTurnaround({ character }), undefined);
});

test('official pack can be wrapped from approved character turnaround sheet', () => {
  const character = {
    ...baseCharacter,
    referenceImage: 'source-ref',
    visualPrompt: 'mint plush blob',
    negativePrompt: 'tail',
    turnaround: {
      status: 'completed',
      reviewStatus: 'approved',
      imageUrl: 'turnaround-sheet-ref',
      panels: [],
    },
    casting: {
      sourceImage: 'source-ref',
      canonicalPrompt: 'canonical prompt',
      officialPack: {
        id: 'pack-existing',
        status: 'review',
        sourceImage: 'source-ref',
        fidelityChecklist: [],
        version: 1,
      },
    },
  } as any;

  const pack = buildOfficialPackFromCharacterTurnaround({
    character,
    now: () => 123,
  });

  assert.equal(getCharacterCompletedTurnaroundImage(character), 'turnaround-sheet-ref');
  assert.equal(pack?.id, 'pack-existing');
  assert.equal(pack?.status, 'review');
  assert.equal(pack?.sourceImage, 'source-ref');
  assert.equal(pack?.turnaroundSheetImage, 'turnaround-sheet-ref');
  assert.equal(pack?.turnaroundImage, 'turnaround-sheet-ref');
  assert.equal(pack?.generationMode, 'turnaround-derived');
});

test('official pack is not wrapped when turnaround is missing or only equals source image', () => {
  assert.equal(
    buildOfficialPackFromCharacterTurnaround({
      character: {
        ...baseCharacter,
        referenceImage: 'source-ref',
      } as any,
    }),
    undefined
  );

  assert.equal(
    buildOfficialPackFromCharacterTurnaround({
      character: {
        ...baseCharacter,
        referenceImage: 'same-ref',
        turnaround: {
          status: 'completed',
          imageUrl: 'same-ref',
          panels: [],
        },
      } as any,
    }),
    undefined
  );
});

test('official pack images are returned before weak and legacy references', () => {
  const character = {
    ...baseCharacter,
    referenceImage: 'legacy-ref',
    casting: {
      canonicalImage: 'canonical-ref',
      officialPack: {
        id: 'pack-1',
        status: 'approved',
        sourceImage: 'source-ref',
        turnaroundSheetImage: 'turnaround-sheet-ref',
        heroImage: 'hero-ref',
        turnaroundImage: 'turnaround-ref',
        faceCloseupImage: 'face-ref',
        silhouetteImage: 'silhouette-ref',
        materialSwatchImage: 'material-ref',
        fidelityChecklist: [],
        version: 1,
      },
    },
  } as any;

  assert.deepEqual(getCharacterOfficialPackImages(character), [
    'turnaround-sheet-ref',
    'turnaround-ref',
    'hero-ref',
    'face-ref',
    'silhouette-ref',
    'material-ref',
    'source-ref',
  ]);
});

test('StageDirector reference selection keeps approved pack images before scene and props', () => {
  const shot = {
    id: 'shot-1',
    sceneId: 'scene-1',
    characters: ['char-1'],
    props: ['prop-1'],
    keyframes: [],
  } as any;

  const scriptData = {
    scenes: [{ id: 'scene-1', referenceImage: 'scene-ref' }],
    characters: [
      {
        ...baseCharacter,
        referenceImage: 'legacy-ref',
        casting: {
          canonicalImage: 'canonical-ref',
          officialPack: {
          id: 'pack-1',
          status: 'approved',
          sourceImage: 'source-ref',
          turnaroundSheetImage: 'turnaround-sheet-ref',
          heroImage: 'hero-ref',
          turnaroundImage: 'turnaround-ref',
          faceCloseupImage: 'face-ref',
            silhouetteImage: 'silhouette-ref',
            fidelityChecklist: [],
            version: 1,
          },
        },
      },
    ],
    props: [{ id: 'prop-1', referenceImage: 'prop-ref' }],
  } as any;

  const result = selectShotReferenceImages(shot, scriptData, 3);

  assert.equal(result.hasOfficialCharacterLock, true);
  assert.deepEqual(result.images, ['turnaround-sheet-ref', 'turnaround-ref', 'hero-ref']);
  assert.deepEqual(result.characterImages.slice(0, 4), [
    'turnaround-sheet-ref',
    'turnaround-ref',
    'hero-ref',
    'face-ref',
  ]);
});

test('default official pack checklist covers high fidelity identity anchors', () => {
  const checklist = buildDefaultOfficialPackChecklist('小兽');
  const labels = checklist.map((item) => item.label);

  assert.deepEqual(labels, ['体型', '颜色', '材质', '脸部', '标记', '配件', '肢体', '风格']);
  assert.ok(checklist.every((item) => item.status === 'pending'));
  assert.match(checklist[0].expected, /小兽/);
});

test('StageAssets uses pack review modal instead of v1 casting lock modal', () => {
  const stageAssetsSource = read('components/StageAssets/index.tsx');
  const modalSource = read('components/StageAssets/CastingPackReviewModal.tsx');

  assert.match(stageAssetsSource, /CastingPackReviewModal/);
  assert.match(stageAssetsSource, /buildOfficialPackFromCharacterTurnaround/);
  assert.match(stageAssetsSource, /getCharacterApprovedTurnaroundImage/);
  assert.match(stageAssetsSource, /ensureCharacterIdentityShapeGuardDraft/);
  assert.doesNotMatch(stageAssetsSource, /const approvedImage =\s*character\.casting\.officialPack\?\.turnaroundSheetImage \|\| turnaroundImage;/);
  assert.doesNotMatch(stageAssetsSource, /generateCharacterOfficialPack/);
  assert.doesNotMatch(stageAssetsSource, /CastingLockModal/);
  assert.doesNotMatch(stageAssetsSource, /generateCharacterCastingCandidates/);
  assert.doesNotMatch(stageAssetsSource, /turnaroundSheetImage\s*\|\|\s*character\.casting\.officialPack\?\.turnaroundImage/);
  assert.doesNotMatch(stageAssetsSource, /heroImage:\s*assessmentResult\.assessment === 'direct-lock' \? base64/);
  assert.doesNotMatch(stageAssetsSource, /turnaroundImage:\s*assessmentResult\.assessment === 'direct-lock' \? base64/);
  assert.doesNotMatch(stageAssetsSource, /faceCloseupImage:\s*assessmentResult\.assessment === 'direct-lock' \? base64/);
  assert.doesNotMatch(stageAssetsSource, /silhouetteImage:\s*assessmentResult\.assessment === 'direct-lock' \? base64/);
  assert.match(modalSource, /确认并锁定角色定妆/);
  assert.match(modalSource, /重新生成定妆/);
  assert.match(modalSource, /只修正脸部/);
  assert.match(modalSource, /只修正体型\/轮廓/);
  assert.match(modalSource, /体型/);
  assert.match(modalSource, /脸部/);
  assert.match(modalSource, /材质/);
  assert.match(modalSource, /配件/);
});

test('role casting UI consolidates turnaround and official pack into character casting copy', () => {
  const characterCardSource = read('components/StageAssets/CharacterCard.tsx');
  const turnaroundModalSource = read('components/StageAssets/TurnaroundModal.tsx');
  const castingModalSource = read('components/StageAssets/CastingPackReviewModal.tsx');
  const stageAssetsSource = read('components/StageAssets/index.tsx');

  assert.match(characterCardSource, /角色定妆标准/);
  assert.match(characterCardSource, /查看\/验收定妆/);
  assert.doesNotMatch(characterCardSource, /官方定妆标准/);
  assert.doesNotMatch(characterCardSource, />\s*造型九宫格\s*</);

  assert.match(turnaroundModalSource, /\$\{character\.name\} - 角色定妆/);
  assert.match(turnaroundModalSource, /角色定妆验收/);
  assert.doesNotMatch(turnaroundModalSource, /\$\{character\.name\} - 造型九宫格/);
  assert.doesNotMatch(turnaroundModalSource, /官方定妆包/);

  assert.match(castingModalSource, /角色定妆验收/);
  assert.match(castingModalSource, /定妆视觉资产/);
  assert.doesNotMatch(castingModalSource, /官方角色定妆包/);
  assert.doesNotMatch(castingModalSource, /定妆包图组/);

  assert.match(stageAssetsSource, /角色定妆已验收通过，可以进入形体守卫确认/);
  assert.match(stageAssetsSource, /请先完成并验收通过角色定妆/);
  assert.match(stageAssetsSource, /const handleReviewTurnaround[\s\S]*ensureCharacterIdentityShapeGuardDraft/);
  assert.match(stageAssetsSource, /confirmIdentityShapeGuardVersion/);
  assert.match(stageAssetsSource, /editIdentityShapeGuardVersion/);
  assert.match(stageAssetsSource, /handleConfirmIdentityShapeGuard/);
  assert.match(stageAssetsSource, /handleSaveIdentityShapeGuardEdit/);
  assert.match(stageAssetsSource, /onConfirmIdentityShapeGuard=\{handleConfirmIdentityShapeGuard\}/);
  assert.match(stageAssetsSource, /onSaveIdentityShapeGuard=\{handleSaveIdentityShapeGuardEdit\}/);
  assert.doesNotMatch(stageAssetsSource, /官方定妆包会复用这张九宫格作为锁定资产/);

  assert.match(characterCardSource, /形体守卫/);
  assert.match(characterCardSource, /查看\/确认形体守卫/);
  assert.match(characterCardSource, /shouldShowCastingStatusBadge/);
  assert.match(characterCardSource, /castingStatusLabel !== readinessLabel/);
  assert.match(characterCardSource, /identityShapeGuardBadgeLabel/);
  assert.match(characterCardSource, /形体守卫待确认/);
  assert.match(characterCardSource, /形体守卫已确认/);
  assert.match(turnaroundModalSource, /形体守卫/);
  assert.match(turnaroundModalSource, /activeIdentityShapeGuard/);
  assert.match(turnaroundModalSource, /确认形体守卫/);
  assert.match(turnaroundModalSource, /编辑形体守卫/);
  assert.match(turnaroundModalSource, /保存编辑/);
  assert.match(turnaroundModalSource, /取消编辑/);
  assert.match(turnaroundModalSource, /mustPreserveText/);
  assert.match(turnaroundModalSource, /mustAvoidText/);
  assert.match(turnaroundModalSource, /mustPreserve/);
});

test('role casting generation busy state is prominent and locks unsafe review controls', () => {
  const modalSource = read('components/StageAssets/CastingPackReviewModal.tsx');

  assert.match(modalSource, /正在生成角色定妆/);
  assert.match(modalSource, /上传图解析 -> 造型九宫生成 -> 形体守卫提炼 -> 等待人工验收/);
  assert.match(modalSource, /生成期间无法通过验收/);
  assert.match(modalSource, /生成任务进行中，关闭将导致状态丢失/);
  assert.match(modalSource, /disabled=\{isBusy\}/);
  assert.match(modalSource, /disabled=\{isBusy \|\| hasBlockingChecklistItem\}/);
  assert.doesNotMatch(modalSource, /正在生成定妆包/);
});

test('StageAssets requires approved turnaround review before official pack approval', () => {
  const source = read('components/StageAssets/index.tsx');

  assert.match(source, /reviewStatus\s*=\s*'pending'/);
  assert.match(source, /reviewStatus\s*=\s*reviewStatus/);
  assert.match(source, /getCharacterApprovedTurnaroundImage\(character\)/);
  assert.doesNotMatch(source, /getCharacterCompletedTurnaroundImage\(character\)/);
});

test('StageAssets derives wide source turnaround before model redraw', () => {
  const source = read('components/StageAssets/index.tsx');
  const deriveIndex = source.indexOf('deriveBrowserSourceTurnaroundSheetImage');
  const generateIndex = source.indexOf('generateCharacterTurnaroundImage', deriveIndex);

  assert.ok(deriveIndex >= 0);
  assert.ok(generateIndex > deriveIndex);
  assert.match(source, /const generationMode = sourceDerivedImageUrl \? 'source-derived' : 'ai-generated'/);
  assert.match(source, /c\.turnaround\.generationMode = generationMode/);
});
