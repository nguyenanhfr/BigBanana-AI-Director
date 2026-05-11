import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  addIdentityShapeGuardFeedbackVersion,
  buildAutoIdentityShapeGuardVersion,
  editIdentityShapeGuardVersion,
  formatCharacterIdentityBriefsForPrompt,
  ensureCharacterIdentityShapeGuardDraft,
  formatIdentityShapeGuardUsagesForPrompt,
  formatIdentityShapeGuardsForPrompt,
  formatOfficialKeyframeIdentityLockForPrompt,
  getCharacterReadinessLabel,
  getCharacterReadinessLevel,
  getIdentityShapeGuardsForShot,
  getStoryboardIdentityShapeGuardsForShot,
  getLowReadinessCharacterNamesForShot,
  getShotCharacterIdentityBriefs,
  rollbackIdentityShapeGuardVersion,
  selectShotReferenceImages,
  selectStoryboardReferenceImages,
} from '../services/characterConsistencyService.ts';
import { buildShotAssetBundle } from '../services/shotAssetContractService.ts';
import {
  buildShotPanelPlans,
  mapShotPanelAssets,
} from '../services/shotPanelPlanService.ts';
import { buildVideoIdentityAnchorPrompt } from '../components/StageDirector/utils.ts';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('character readiness levels reflect reference-only, prompt-complete, and turnaround-complete states', () => {
  const baseCharacter = {
    id: 'char-1',
    name: '小兽',
    gender: '未说明',
    age: '幼年',
    personality: '倔强',
    variations: [],
    referenceImage: 'data:image/png;base64,base',
  } as any;

  assert.equal(getCharacterReadinessLevel(baseCharacter), 'basic');
  assert.equal(getCharacterReadinessLabel('basic'), '仅有参考图');

  const withOfficialCasting = {
    ...baseCharacter,
    casting: {
      canonicalImage: 'canonical-base',
      status: 'pack-approved',
      assessment: 'direct-lock',
      officialPack: {
        id: 'pack-1',
        status: 'approved',
        sourceImage: 'source-base',
        turnaroundSheetImage: 'turnaround-sheet-base',
        heroImage: 'hero-base',
        turnaroundImage: 'turnaround-base',
        fidelityChecklist: [],
        approvedAt: 1,
        version: 1,
      },
    },
  };
  assert.equal(getCharacterReadinessLevel(withOfficialCasting), 'official_lock');
  assert.equal(getCharacterReadinessLabel('official_lock'), '角色定妆已锁定');

  const withLockedTurnaround = {
    ...withOfficialCasting,
    visualPrompt: '浅绿色毛绒小兽，短耳，粉色脚掌，圆润体型。',
    turnaround: {
      status: 'completed',
      imageUrl: 'data:image/png;base64,turnaround',
      panels: [],
      reviewStatus: 'approved',
    },
  };
  assert.equal(getCharacterReadinessLevel(withLockedTurnaround), 'official_lock');

  const withPrompt = { ...baseCharacter, visualPrompt: '浅绿色毛绒小兽，短耳，粉色脚掌，圆润体型。' };
  assert.equal(getCharacterReadinessLevel(withPrompt), 'recommended');
  assert.equal(getCharacterReadinessLabel('recommended'), '已补角色提示词');

  const withTurnaround = {
    ...withPrompt,
    turnaround: {
      status: 'completed',
      imageUrl: 'data:image/png;base64,turnaround',
      panels: [],
    },
  };
  assert.equal(getCharacterReadinessLevel(withTurnaround), 'high_consistency');
  assert.equal(getCharacterReadinessLabel('high_consistency'), '角色定妆待验收');
});

test('low-readiness shot detection flags characters with only a reference image', () => {
  const shot = {
    id: 'shot-1',
    sceneId: 'scene-1',
    actionSummary: '小兽试探着踏上木桥。',
    cameraMovement: '缓慢推近',
    characters: ['char-1', 'char-2'],
    keyframes: [],
  } as any;

  const scriptData = {
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        gender: '未说明',
        age: '幼年',
        personality: '倔强',
        referenceImage: 'data:image/png;base64,base',
        variations: [],
      },
      {
        id: 'char-2',
        name: '树灵',
        gender: '未说明',
        age: '远古',
        personality: '沉默',
        referenceImage: 'data:image/png;base64,base2',
        visualPrompt: '巨树化作的温和树灵，树皮纹理与暖金裂光。',
        variations: [],
      },
    ],
    scenes: [],
    props: [],
  } as any;

  assert.deepEqual(getLowReadinessCharacterNamesForShot(shot, scriptData), ['小兽']);
});

test('shot character identity briefs include selected variation information and prompt text', () => {
  const shot = {
    id: 'shot-1',
    sceneId: 'scene-1',
    actionSummary: '小兽在桥头回头。',
    cameraMovement: '斜向跟拍',
    characters: ['char-1'],
    characterVariations: {
      'char-1': 'var-1',
    },
    keyframes: [],
  } as any;

  const scriptData = {
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        gender: '未说明',
        age: '幼年',
        personality: '倔强',
        referenceImage: 'data:image/png;base64,base',
        visualPrompt: '默认小兽形象。',
        variations: [
          {
            id: 'var-1',
            name: '围巾版',
            visualPrompt: '浅绿色毛绒小兽，蓝色围巾，圆润体型，粉色脚掌。',
            referenceImage: 'data:image/png;base64,var',
          },
        ],
      },
    ],
    scenes: [],
    props: [],
  } as any;

  const briefs = getShotCharacterIdentityBriefs(shot, scriptData);
  assert.equal(briefs.length, 1);
  assert.equal(briefs[0].selectedVariationName, '围巾版');
  assert.equal(briefs[0].selectedVariationPrompt, '浅绿色毛绒小兽，蓝色围巾，圆润体型，粉色脚掌。');
  assert.equal(briefs[0].visualPrompt, '浅绿色毛绒小兽，蓝色围巾，圆润体型，粉色脚掌。');
  assert.equal(briefs[0].hasReferenceImage, true);
  assert.equal(briefs[0].readiness, 'recommended');
  assert.equal(briefs[0].hasOfficialCasting, false);

  const formatted = formatCharacterIdentityBriefsForPrompt(briefs);
  assert.match(formatted, /角色：小兽/);
  assert.match(formatted, /当前变体：围巾版/);
  assert.match(formatted, /有角色参考图：是/);
});

test('shot character identity briefs include completed casting config constraints', () => {
  const shot = {
    id: 'shot-1',
    sceneId: 'scene-1',
    actionSummary: '小兽穿过浅溪。',
    cameraMovement: '低位跟拍',
    characters: ['char-1'],
    keyframes: [],
  } as any;

  const scriptData = {
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        gender: '未说明',
        age: '幼年',
        personality: '倔强',
        referenceImage: 'data:image/png;base64,base',
        visualPrompt: '薄荷绿蓬松毛绒小兽，圆方体低矮身形。',
        coreFeatures: '大绿眼、奶油色脸、单耳金色圆环、白色小花、脸颊绿色三角纹、粉色小脚爪。',
        negativePrompt: '不要去掉脸颊绿色三角纹，不要拉长身体或四肢，不要添加尾巴。',
        casting: {
          canonicalPrompt: '小兽，薄荷绿色蓬松毛绒小生物，低矮短肢，脸颊绿色三角纹。',
          styleSummary: '梦幻奇幻萌系3D毛绒质感。',
          status: 'pack-approved',
          assessment: 'direct-lock',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            fidelityChecklist: [],
            version: 1,
          },
        },
        variations: [],
      },
    ],
    scenes: [],
    props: [],
  } as any;

  const [brief] = getShotCharacterIdentityBriefs(shot, scriptData);
  const formatted = formatCharacterIdentityBriefsForPrompt([brief]);

  assert.match(formatted, /定妆核心特征：大绿眼、奶油色脸、单耳金色圆环/);
  assert.match(formatted, /官方标准描述：小兽，薄荷绿色蓬松毛绒小生物/);
  assert.match(formatted, /风格材质基准：梦幻奇幻萌系3D毛绒质感/);
  assert.match(formatted, /禁止漂移项：不要去掉脸颊绿色三角纹/);
});

test('identity shape guard starts as pending auto draft and user versions take priority for storyboard prompts', () => {
  const character = {
    id: 'char-1',
    name: '小兽',
    visualPrompt: '薄荷绿蓬松毛绒小兽，低矮球型，圆角团子，没有独立躯干。',
    coreFeatures: '翠绿大眼、奶油粉脸、脸颊绿色三角纹、白色小花和单耳金环。',
    negativePrompt: '不要拉长身体，不要变成直立猫型吉祥物，不要新增尾巴。',
    casting: {
      canonicalPrompt: '低矮球型毛绒小兽，低重心圆团轮廓。',
      status: 'pack-approved',
      assessment: 'direct-lock',
      officialPack: {
        id: 'pack-1',
        status: 'approved',
        sourceImage: 'source-ref',
        turnaroundSheetImage: 'turnaround-sheet-ref',
        fidelityChecklist: [],
        version: 3,
      },
    },
    variations: [],
  } as any;

  const auto = buildAutoIdentityShapeGuardVersion(character, { now: () => 1000 });
  assert.equal(auto.version, 1);
  assert.equal(auto.source, 'auto-generated');
  assert.equal(auto.status, 'pending-review');
  assert.match(auto.summary, /低矮球型|圆角团子|squat plush blob/);
  assert.match(auto.promptText, /正面轮廓必须横向更宽.*高度/);
  assert.match(auto.promptText, /侧面和背面.*圆球团子/);
  assert.match(auto.promptText, /球型直立化|vertical upright ball/);
  assert.match(auto.promptText, /肩膀.*胸腹.*腰线/);
  assert.ok(auto.derivedFromAssetIds.includes('char-1:officialPack:pack-1:turnaroundSheet'));
  const otherAuto = buildAutoIdentityShapeGuardVersion({
    id: 'char-2',
    name: '树灵',
    visualPrompt: '高大的古树精灵，树皮披风，枝冠肩部，缓慢弯腰。',
    coreFeatures: '树皮纹理、枝条冠、暖金裂光。',
    casting: {
      canonicalPrompt: '古树精灵保持树干式高大轮廓和枝冠结构。',
      status: 'pack-approved',
      assessment: 'direct-lock',
      officialPack: {
        id: 'pack-2',
        status: 'approved',
        sourceImage: 'tree-source-ref',
        turnaroundSheetImage: 'tree-turnaround-ref',
        fidelityChecklist: [],
        version: 1,
      },
    },
    variations: [],
  } as any, { now: () => 1001 });
  assert.match(otherAuto.summary, /approved reference/);
  assert.doesNotMatch(otherAuto.summary, /低矮球型|圆角团子|squat plush blob/);

  const editedCharacter = editIdentityShapeGuardVersion(character, {
    summary: '用户确认：必须保持低矮球型和圆角团子低重心，不允许拉成长身形。',
    mustPreserve: ['低矮球型', '圆角团子低重心', '脸颊绿色三角纹'],
    mustAvoid: ['长身形', '直立猫型吉祥物', '新增尾巴'],
    now: () => 2000,
  });
  const feedbackCharacter = addIdentityShapeGuardFeedbackVersion(editedCharacter, {
    feedback: 'repair verdict: fail_identity_body_shape_drift，追加禁止身体拉长。',
    now: () => 3000,
  });
  const rollbackCharacter = rollbackIdentityShapeGuardVersion(feedbackCharacter, 2, { now: () => 4000 });
  const shot = {
    id: 'shot-guard',
    sceneId: 'scene-1',
    actionSummary: '小兽从湿石后探出。',
    cameraMovement: '低位近景',
    characters: ['char-1'],
    keyframes: [],
  } as any;
  const scriptData = {
    characters: [rollbackCharacter],
    scenes: [],
    props: [],
  } as any;

  const [guard] = getStoryboardIdentityShapeGuardsForShot(shot, scriptData);
  const prompt = formatIdentityShapeGuardsForPrompt([guard]);

  assert.equal(guard.version, 4);
  assert.equal(guard.source, 'rollback');
  assert.equal(guard.status, 'confirmed');
  assert.match(prompt, /identityShapeGuardVersion: 4/);
  assert.match(prompt, /source: rollback/);
  assert.match(prompt, /低矮球型/);
  assert.doesNotMatch(prompt, /source: auto-generated[\s\S]*pending-review/);
});

test('approved role casting creates a reusable identity shape guard draft at character stage', () => {
  const character = {
    id: 'char-guard',
    name: '小兽',
    visualPrompt: '薄荷绿低矮球型毛绒小兽，无独立躯干。',
    coreFeatures: '横向圆角团子，绿色大眼，粉色小爪。',
    negativePrompt: '不要拉长身体。',
    casting: {
      canonicalPrompt: '低矮球型毛团，头身一体。',
      status: 'pack-approved',
      officialPack: {
        id: 'pack-guard',
        status: 'approved',
        sourceImage: 'source-ref',
        turnaroundSheetImage: 'turnaround-sheet-ref',
        fidelityChecklist: [],
        version: 1,
      },
    },
    variations: [],
  } as any;

  const nextCharacter = ensureCharacterIdentityShapeGuardDraft(character, { now: () => 1234 });
  const [guard] = nextCharacter.casting.identityShapeGuardVersions;

  assert.equal(guard.version, 1);
  assert.equal(guard.source, 'auto-generated');
  assert.equal(guard.status, 'pending-review');
  assert.equal(nextCharacter.casting.identityShapeGuardActiveVersion, 1);
  assert.match(guard.summary, /低矮球型|圆角团子|squat plush blob/);
  assert.ok(guard.derivedFromAssetIds.includes('char-guard:officialPack:pack-guard:source'));
  assert.ok(guard.derivedFromAssetIds.includes('char-guard:officialPack:pack-guard:turnaroundSheet'));
});

test('identity shape guard shared formatter feeds storyboard keyframe and video prompts', () => {
  const guard = {
    characterId: 'char-1',
    characterName: '小兽',
    version: 3,
    source: 'user-edited' as const,
    status: 'confirmed' as const,
    summary: '必须保持低矮球型和圆角团子低重心。',
    mustPreserve: ['低矮球型', '圆角团子低重心'],
    mustAvoid: ['长身形', 'vertical upright ball'],
    derivedFromAssetIds: ['char-1:officialPack:pack-1:turnaroundSheet'],
  };

  const sharedPrompt = formatIdentityShapeGuardUsagesForPrompt([guard]);
  const keyframePrompt = formatOfficialKeyframeIdentityLockForPrompt([
    {
      characterId: 'char-1',
      name: '小兽',
      visualPrompt: '薄荷绿色小兽。',
      coreFeatures: '绿色眼睛。',
      negativePrompt: '不要变形。',
      hasReferenceImage: true,
      hasTurnaround: true,
      hasOfficialCasting: true,
      readiness: 'official_lock',
    },
  ], [guard]);
  const videoPrompt = buildVideoIdentityAnchorPrompt('base video prompt', true, 'prompt-only', [guard]);

  assert.match(sharedPrompt, /identityShapeGuardVersion: 3/);
  assert.match(sharedPrompt, /低矮球型/);
  assert.match(keyframePrompt, /identityShapeGuardVersion: 3/);
  assert.match(keyframePrompt, /vertical upright ball/);
  assert.match(videoPrompt, /identityShapeGuardVersion: 3/);
  assert.match(videoPrompt, /圆角团子低重心/);
  assert.doesNotMatch(videoPrompt, /provider hard-lock/);
});

test('generic shot guard selector is not storyboard-only', () => {
  const shot = {
    id: 'shot-guard-shared',
    sceneId: 'scene-1',
    characters: ['char-1'],
    keyframes: [],
  } as any;
  const scriptData = {
    characters: [
      editIdentityShapeGuardVersion({
        id: 'char-1',
        name: '小兽',
        visualPrompt: '低矮球型毛绒小兽，无独立躯干。',
        coreFeatures: '横向圆角团子。',
        casting: {
          status: 'pack-approved',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            fidelityChecklist: [],
            version: 1,
          },
        },
        variations: [],
      } as any, {
        summary: '用户确认：必须保持低矮球型。',
        mustPreserve: ['低矮球型'],
        mustAvoid: ['长腿'],
        now: () => 2000,
      }),
    ],
    scenes: [],
    props: [],
  } as any;

  const genericGuards = getIdentityShapeGuardsForShot(shot, scriptData);
  const storyboardGuards = getStoryboardIdentityShapeGuardsForShot(shot, scriptData);

  assert.deepEqual(genericGuards, storyboardGuards);
  assert.equal(genericGuards[0].source, 'user-edited');
});

test('shot reference image selection keeps character identity refs ahead of props and preserves turnaround when slots are tight', () => {
  const shot = {
    id: 'shot-1',
    sceneId: 'scene-1',
    actionSummary: '小兽在溪流边奔跑。',
    cameraMovement: '低位跟拍',
    characters: ['char-1', 'char-2'],
    props: ['prop-1', 'prop-2'],
    keyframes: [],
  } as any;

  const scriptData = {
    scenes: [
      {
        id: 'scene-1',
        referenceImage: 'scene-ref',
      },
    ],
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        referenceImage: 'char-1-ref',
        visualPrompt: '浅绿色毛绒小兽。',
        turnaround: {
          status: 'completed',
          imageUrl: 'char-1-turnaround',
          panels: [],
        },
        variations: [],
      },
      {
        id: 'char-2',
        name: '树灵',
        referenceImage: 'char-2-ref',
        visualPrompt: '树灵。',
        variations: [],
      },
    ],
    props: [
      { id: 'prop-1', referenceImage: 'prop-1-ref' },
      { id: 'prop-2', referenceImage: 'prop-2-ref' },
    ],
  } as any;

  const result = selectShotReferenceImages(shot, scriptData, 4);

  assert.deepEqual(result.images, ['scene-ref', 'char-1-ref', 'char-2-ref', 'char-1-turnaround']);
  assert.equal(result.hasTurnaround, true);
  assert.equal(result.hasOfficialCharacterLock, false);
  assert.equal(result.selectedTurnaroundCount, 1);
  assert.equal(result.droppedTurnaroundCount, 0);
  assert.deepEqual(result.propImages, ['prop-1-ref', 'prop-2-ref']);
});

test('shot reference image selection prioritizes approved official pack images and reports official lock', () => {
  const shot = {
    id: 'shot-2',
    sceneId: 'scene-1',
    actionSummary: '小兽站在树洞前。',
    cameraMovement: '静止',
    characters: ['char-1'],
    props: ['prop-1'],
    keyframes: [],
  } as any;

  const scriptData = {
    scenes: [
      {
        id: 'scene-1',
        referenceImage: 'scene-ref',
      },
    ],
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        referenceImage: 'legacy-ref',
        casting: {
          canonicalImage: 'official-ref',
          status: 'pack-approved',
          assessment: 'direct-lock',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            heroImage: 'hero-ref',
            turnaroundImage: 'turnaround-ref',
            faceCloseupImage: 'face-ref',
            fidelityChecklist: [],
            approvedAt: 1,
            version: 1,
          },
        },
        variations: [],
      },
    ],
    props: [
      {
        id: 'prop-1',
        referenceImage: 'prop-ref',
      },
    ],
  } as any;

  const result = selectShotReferenceImages(shot, scriptData, 5);
  const limitedResult = selectShotReferenceImages(shot, scriptData, 1);

  assert.deepEqual(result.characterImages.slice(0, 4), [
    'turnaround-sheet-ref',
    'turnaround-ref',
    'hero-ref',
    'face-ref',
  ]);
  assert.equal(result.images[0], 'turnaround-sheet-ref');
  assert.deepEqual(limitedResult.images, ['turnaround-sheet-ref']);
  assert.equal(result.hasOfficialCharacterLock, true);
});

test('shot reference image selection does not report official lock for unapproved pack evidence', () => {
  const shot = {
    id: 'shot-unapproved-pack',
    sceneId: 'scene-1',
    actionSummary: '小兽站在树洞前。',
    cameraMovement: '静止',
    characters: ['char-1'],
    keyframes: [],
  } as any;

  const scriptData = {
    scenes: [
      {
        id: 'scene-1',
        referenceImage: 'scene-ref',
      },
    ],
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        referenceImage: 'legacy-ref',
        casting: {
          status: 'pack-approved',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            heroImage: 'source-ref',
            turnaroundImage: 'source-ref',
            fidelityChecklist: [],
            approvedAt: 1,
            version: 1,
          },
        },
        variations: [],
      },
    ],
    props: [],
  } as any;

  const result = selectShotReferenceImages(shot, scriptData, 3);

  assert.equal(getCharacterReadinessLevel(scriptData.characters[0]), 'basic');
  assert.equal(result.hasOfficialCharacterLock, false);
  assert.deepEqual(result.images, ['scene-ref', 'legacy-ref']);
  assert.deepEqual(result.characterImages, ['legacy-ref']);
});

test('shot reference image selection excludes source image when approved official pack has generated refs', () => {
  const shot = {
    id: 'shot-3',
    sceneId: 'scene-1',
    actionSummary: '小兽穿过浅溪。',
    cameraMovement: '低位跟拍',
    characters: ['char-1'],
    keyframes: [],
  } as any;

  const scriptData = {
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        referenceImage: 'legacy-ref',
        casting: {
          status: 'pack-approved',
          assessment: 'direct-lock',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'large-source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            fidelityChecklist: [],
            version: 1,
          },
        },
        variations: [],
      },
    ],
    scenes: [],
    props: [],
  } as any;

  const result = selectShotReferenceImages(shot, scriptData, 5);

  assert.equal(result.hasOfficialCharacterLock, true);
  assert.deepEqual(result.characterImages, ['turnaround-sheet-ref', 'legacy-ref']);
  assert.deepEqual(result.images, ['turnaround-sheet-ref', 'legacy-ref']);
});

test('shot reference image selection prioritizes approved action assets over static official pack refs', () => {
  const shot = {
    id: 'shot-4',
    sceneId: 'scene-1',
    actionSummary: '小兽冲入浅溪，脚下一滑。',
    cameraMovement: '低位跟拍',
    characters: ['char-1'],
    keyframes: [],
  } as any;

  const scriptData = {
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        actionAssets: [
          { id: 'action-1', actionKey: 'run', label: '奔跑', imageUrl: 'run-action-ref', status: 'approved', version: 1 },
          { id: 'action-2', actionKey: 'slip', label: '滑倒', imageUrl: 'slip-action-ref', status: 'approved', version: 1 },
          { id: 'action-3', actionKey: 'walk', label: '走路', imageUrl: 'walk-action-ref', status: 'review', version: 1 },
        ],
        casting: {
          status: 'pack-approved',
          assessment: 'direct-lock',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            fidelityChecklist: [],
            version: 1,
          },
        },
        variations: [],
      },
    ],
    scenes: [],
    props: [],
  } as any;

  const result = selectShotReferenceImages(shot, scriptData, 5);

  assert.deepEqual(result.actionAssetImages, ['run-action-ref', 'slip-action-ref']);
  assert.deepEqual(result.characterImages.slice(0, 3), ['run-action-ref', 'slip-action-ref', 'turnaround-sheet-ref']);
  assert.deepEqual(result.missingActionAssets, []);
});

test('storyboard reference selection preserves critical turnaround, scene, action, and prop anchors under image budget', () => {
  const shot = {
    id: 'shot-storyboard-budget',
    sceneId: 'scene-1',
    actionSummary: '小兽从湿石后探出，踮脚走向木桥，并用前爪试探桥面。',
    cameraMovement: '低位缓慢推进',
    characters: ['char-1'],
    props: ['prop-1'],
    keyframes: [],
  } as any;
  const scriptData = {
    scenes: [
      {
        id: 'scene-1',
        location: '覆苔湿石与半旧木桥',
        referenceImage: 'scene-ref',
        status: 'approved',
        version: 2,
      },
    ],
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        referenceImage: 'legacy-ref',
        actionAssets: [
          { id: 'action-walk', actionKey: 'walk', label: '踮脚走', imageUrl: 'walk-ref', status: 'approved', version: 1 },
          { id: 'action-reach', actionKey: 'reach', label: '前爪试探', imageUrl: 'reach-ref', status: 'approved', version: 1 },
        ],
        casting: {
          status: 'pack-approved',
          assessment: 'direct-lock',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            heroImage: 'hero-ref',
            turnaroundImage: 'turnaround-ref',
            faceCloseupImage: 'face-ref',
            fidelityChecklist: [],
            approvedAt: 1,
            version: 4,
          },
        },
        variations: [],
      },
    ],
    props: [
      {
        id: 'prop-1',
        name: '半旧木桥',
        referenceImage: 'bridge-prop-ref',
        status: 'approved',
        version: 3,
      },
    ],
  } as any;

  const result = selectStoryboardReferenceImages(shot, scriptData, 5);

  assert.equal(result.hasOfficialCharacterLock, true);
  assert.deepEqual(result.images, ['source-ref', 'turnaround-sheet-ref', 'scene-ref', 'walk-ref', 'bridge-prop-ref']);
  assert.equal(result.selectedTurnaroundCount, 0);
  assert.equal(result.droppedTurnaroundCount, 0);
  assert.equal(
    result.assetBundle.selectedReferences.some((reference: any) =>
      reference.contractAnchors?.officialPackRole === 'turnaroundSheet'
    ),
    true
  );
  assert.equal(
    result.assetBundle.selectedReferences.some((reference: any) => reference.authority === 'approved-official-pack'),
    true
  );
  assert.equal(
    result.assetBundle.selectedReferences.some((reference: any) => reference.role === 'scene'),
    true
  );
});

test('ShotAssetBundle preserves reference roles, source ids, budget drop reasons, and missing actions', () => {
  const shot = {
    id: 'shot-bundle',
    sceneId: 'scene-1',
    actionSummary: '小兽冲入浅溪后滑倒。',
    cameraMovement: '低位跟拍',
    characters: ['char-1'],
    props: ['prop-1'],
    keyframes: [],
  } as any;
  const scriptData = {
    scenes: [
      {
        id: 'scene-1',
        location: '浅溪木桥',
        time: '清晨逆光',
        atmosphere: '薄雾、冷绿色调',
        visualPrompt: '浅溪、木桥、薄雾和冷绿色森林背景。',
        referenceImage: 'scene-ref',
        status: 'completed',
        version: 2,
      },
    ],
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        referenceImage: 'legacy-ref',
        actionAssets: [
          { id: 'action-run', actionKey: 'run', label: '奔跑', imageUrl: 'run-ref', status: 'approved', version: 3 },
          { id: 'action-slip-review', actionKey: 'slip', label: '滑倒', imageUrl: 'slip-ref', status: 'review', version: 1 },
        ],
        casting: {
          status: 'pack-approved',
          assessment: 'direct-lock',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            fidelityChecklist: [],
            approvedAt: 1,
            version: 4,
          },
        },
        variations: [],
      },
    ],
    props: [
      {
        id: 'prop-1',
        name: '星图',
        category: 'map',
        description: '圆形羊皮纸星图，边缘有金色符号。',
        visualPrompt: '旧羊皮纸材质，蓝色星线和金色符号。',
        referenceImage: 'prop-ref',
        reviewStatus: 'approved',
        version: 5,
      },
    ],
  } as any;

  const bundle = buildShotAssetBundle(shot, scriptData, 2);
  const selection = selectShotReferenceImages(shot, scriptData, 2);

  assert.deepEqual(bundle.selectedImages, ['run-ref', 'turnaround-sheet-ref']);
  assert.deepEqual(
    bundle.selectedReferences.map((reference) => [reference.role, reference.sourceAssetId, reference.authority]),
    [
      ['action', 'action-run', 'approved-action-asset'],
      ['character', 'char-1:officialPack:pack-1:0', 'approved-official-pack'],
    ]
  );
  assert.equal(
    bundle.references.find((reference) => reference.role === 'scene')?.dropReason,
    'reference-budget-exceeded'
  );
  assert.equal(
    bundle.references.find((reference) => reference.role === 'scene')?.reviewStatus,
    'pending-review'
  );
  assert.deepEqual(bundle.references.find((reference) => reference.role === 'scene')?.contractAnchors, {
    spatialLayout: '浅溪木桥',
    lighting: '清晨逆光',
    colorTone: '浅溪、木桥、薄雾和冷绿色森林背景。',
    atmosphere: '薄雾、冷绿色调',
  });
  assert.equal(
    bundle.references.find((reference) => reference.role === 'prop')?.dropReason,
    'reference-budget-exceeded'
  );
  assert.equal(
    bundle.references.find((reference) => reference.role === 'prop')?.reviewStatus,
    'approved'
  );
  assert.deepEqual(bundle.references.find((reference) => reference.role === 'prop')?.contractAnchors, {
    shape: '圆形羊皮纸星图，边缘有金色符号。',
    material: '旧羊皮纸材质，蓝色星线和金色符号。',
    markerDetails: '星图 / map',
  });
  assert.deepEqual(bundle.missingActionAssets, [
    {
      characterId: 'char-1',
      characterName: '小兽',
      missingActionKeys: ['slip'],
    },
  ]);
  assert.deepEqual(selection.images, bundle.selectedImages);
  assert.deepEqual(selection.propImages, ['prop-ref']);
  assert.deepEqual(selection.characterImages, ['run-ref', 'turnaround-sheet-ref', 'legacy-ref']);
});

test('ShotPanelPlan records panel intent and exposes missing action fallback per panel', () => {
  const shot = {
    id: 'shot-panel-plan',
    sceneId: 'scene-1',
    actionSummary: '小兽奔跑后滑倒，撞到星图。',
    cameraMovement: '低位跟拍',
    characters: ['char-1'],
    props: ['prop-1'],
    keyframes: [],
  } as any;
  const panels = [
    {
      index: 0,
      shotSize: '远景',
      cameraAngle: '低角度',
      description: 'A wide low angle view tracks the character rushing toward the stream.',
    },
    {
      index: 1,
      shotSize: '中景',
      cameraAngle: '侧面',
      description: 'A side view frames the character slipping beside the glowing map prop.',
    },
  ] as any;
  const scriptData = {
    scenes: [{ id: 'scene-1', referenceImage: 'scene-ref' }],
    characters: [
      {
        id: 'char-1',
        name: '小兽',
        actionAssets: [
          { id: 'action-run', actionKey: 'run', label: '奔跑', imageUrl: 'run-ref', status: 'approved', version: 1 },
        ],
        casting: {
          status: 'pack-approved',
          assessment: 'direct-lock',
          officialPack: {
            id: 'pack-1',
            status: 'approved',
            sourceImage: 'source-ref',
            turnaroundSheetImage: 'turnaround-sheet-ref',
            fidelityChecklist: [],
            approvedAt: 1,
            version: 1,
          },
        },
        variations: [],
      },
    ],
    props: [{ id: 'prop-1', referenceImage: 'prop-ref' }],
  } as any;

  const bundle = buildShotAssetBundle(shot, scriptData, 4);
  const plans = buildShotPanelPlans(shot, panels);
  const mappings = mapShotPanelAssets(plans, bundle);

  assert.deepEqual(plans.map((plan) => plan.index), [0, 1]);
  assert.equal(plans[0].cameraAngle, '低角度');
  assert.equal(plans[0].characterAction, 'run, slip');
  assert.equal(plans[0].propInteraction, 'use props: prop-1');
  assert.deepEqual(mappings.map((mapping) => mapping.panelIndex), [0, 1]);
  assert.ok(mappings[0].sourceAssetIds.includes('action-run'));
  assert.ok(mappings[0].sourceAssetIds.includes('char-1:officialPack:pack-1:0'));
  assert.deepEqual(mappings[0].fallbackReasons, []);
});

test('stage director wires warnings and identity briefs into nine-grid generation', () => {
  const source = read('components/StageDirector/index.tsx');

  assert.match(source, /getLowReadinessCharacterNamesForShot/);
  assert.match(source, /getShotCharacterIdentityBriefs/);
  assert.match(source, /formatCharacterIdentityBriefsForPrompt/);
  assert.doesNotMatch(source, /generateAssetLockedStoryboardImage/);
  assert.doesNotMatch(source, /useAssetLockedCharacter/);
  assert.match(source, /当前仅有基础参考图，未补角色提示词或角色定妆/);
  assert.match(source, /const characterIdentityBriefs = getShotCharacterIdentityBriefs\(shot, project\.scriptData\);/);
  assert.match(source, /generateNineGridPanels\([\s\S]*characterIdentityBriefs/);
  assert.match(source, /const characterIdentityPromptPrefix = formatCharacterIdentityBriefsForPrompt\(characterIdentityBriefs\);/);
  assert.match(source, /const promptPrefix = \[characterIdentityPromptPrefix/);
  assert.match(source, /const characterNames = characterIdentityBriefs\.map\(\(brief\) => brief\.name\);/);
  assert.match(source, /splitShotIntoSubShots\([\s\S]*characterNames/);
});

test('deprecated asset locked storyboard composition is not wired into product or acceptance storyboard path', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const runnerSource = read('scripts/accept-character-casting-storyboard.mjs');

  assert.doesNotMatch(stageDirectorSource, /generateAssetLockedStoryboardImage/);
  assert.doesNotMatch(stageDirectorSource, /preparedStoryboardImageRequest\.payload\.renderer === 'placeholder-canvas'/);
  assert.doesNotMatch(runnerSource, /storyboardCharacterMode: 'asset-lock'/);
  assert.doesNotMatch(runnerSource, /storyboardCharacterMode === 'asset-lock'/);
  assert.doesNotMatch(runnerSource, /generateAssetLockedStoryboardDataUrl/);
  assert.match(runnerSource, /imageGenerationMode: 'model-redraw'/);
});

test('shot service and visual service strengthen identity constraints for shot reference packs', () => {
  const shotServiceSource = read('services/ai/shotService.ts');
  const visualServiceSource = read('services/ai/visualService.ts');

  assert.match(shotServiceSource, /formatCharacterIdentityBriefsForPrompt/);
  assert.match(shotServiceSource, /【角色一致性约束 - 高优先级】/);
  assert.match(shotServiceSource, /禁止将其泛化为“任意小狗 \/ 任意小兽 \/ 任意人物”/);

  assert.match(visualServiceSource, /Priority order: character identity consistency > scene continuity > prop detail fidelity\./);
  assert.match(visualServiceSource, /treat character references as hard identity constraints/);
  assert.match(visualServiceSource, /official character pack lock mode/);
  assert.match(visualServiceSource, /character pack repair mode/);
  assert.match(visualServiceSource, /character-pack-lock/);
  assert.match(visualServiceSource, /character-pack-repair/);
});

test('official pack storyboard generation forbids mascot reinterpretation by default', () => {
  const shotServiceSource = read('services/ai/shotService.ts');
  const visualServiceSource = read('services/ai/visualService.ts');

  assert.match(shotServiceSource, /OFFICIAL_CASTING_STORYBOARD_LOCK_PROMPT/);
  assert.match(shotServiceSource, /Do not convert .* upright cat mascot/);
  assert.match(shotServiceSource, /Do not add a tail/);
  assert.match(shotServiceSource, /Do not lengthen limbs/);
  assert.match(shotServiceSource, /OFFICIAL_CASTING_STORYBOARD_NEGATIVE_PROMPT/);
  assert.match(shotServiceSource, /storyboardNegativePrompt/);
  assert.doesNotMatch(shotServiceSource, /Scene, action, camera, and grid composition are lower priority than official character identity/);
  assert.match(shotServiceSource, /Scene, action, camera, and grid composition are mandatory storyboard requirements/);
  assert.match(shotServiceSource, /Do not preserve identity by ignoring panel action or scene anchors/);
  assert.match(visualServiceSource, /panel action, scene anchors, prop anchors, camera, and grid progression are mandatory alongside the official identity lock/);
  assert.match(visualServiceSource, /official character identity lock = panel action and scene\/prop anchors/);
  assert.match(visualServiceSource, /upright cat mascot/);
});

test('stage director avoids video hard-lock copy and surfaces reviewed-frame identity anchors', () => {
  const sceneContextSource = read('components/StageDirector/SceneContext.tsx');
  const keyframeEditorSource = read('components/StageDirector/KeyframeEditor.tsx');
  const nineGridPreviewSource = read('components/StageDirector/NineGridPreview.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const stageDirectorUtilsSource = read('components/StageDirector/utils.ts');

  assert.match(sceneContextSource, /角色定妆/);
  assert.match(keyframeEditorSource, /定妆重修（需人工复核）/);
  assert.match(nineGridPreviewSource, /按定妆重修图片/);
  assert.doesNotMatch(keyframeEditorSource, /按官方定妆包重修/);
  assert.doesNotMatch(nineGridPreviewSource, /按官方定妆包重修/);
  assert.doesNotMatch(nineGridPreviewSource, /定妆重修（需人工复核）/);
  assert.doesNotMatch(videoGeneratorSource, /官方定妆包已启用/);
  assert.match(videoGeneratorSource, /身份锚点/);
  assert.match(videoGeneratorSource, /九宫参考已启用/);
  assert.doesNotMatch(videoGeneratorSource, /Seedance role payload/);
  assert.doesNotMatch(videoGeneratorSource, /provider 会收到/);
  assert.doesNotMatch(videoGeneratorSource, /provider sent reference/);
  assert.match(stageDirectorSource, /role: 'first_frame'/);
  assert.match(stageDirectorSource, /role: 'last_frame'/);
  assert.match(stageDirectorUtilsSource, /role: 'reference_image'/);
  assert.match(videoGeneratorSource, /仅 prompt 约束/);
  assert.match(videoGeneratorSource, /缺失/);
  assert.doesNotMatch(videoGeneratorSource, /实验性定妆重修视频/);
  assert.doesNotMatch(videoGeneratorSource, /onRepairWithCasting/);
  assert.doesNotMatch(shotWorkbenchSource, /onRepairVideoWithCasting/);
  assert.match(stageDirectorSource, /character-pack-repair/);
  assert.match(stageDirectorSource, /character-pack-lock/);
  assert.match(stageDirectorSource, /handleRepairKeyframeWithCasting/);
  assert.match(stageDirectorSource, /handleRepairNineGridImage/);
  assert.doesNotMatch(stageDirectorSource, /handleRepairVideoWithCasting/);
  assert.doesNotMatch(stageDirectorSource, /实验性定妆视频重修/);
  assert.doesNotMatch(stageDirectorSource, /官方定妆包作为最高优先级身份参考/);
  assert.match(stageDirectorSource, /buildVideoIdentityAnchorPrompt/);
  assert.match(stageDirectorUtilsSource, /已验收九格或首帧作为最高优先级视觉身份参考/);
  assert.match(stageDirectorUtilsSource, /仅通过 prompt 约束/);
  assert.match(stageDirectorSource, /结果需人工复核/);
});

test('official pack keyframe generation injects explicit identity lock brief', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const runnerSource = read('scripts/accept-character-casting-storyboard.mjs');
  const assetLockSource = read('services/browserAssetLockedStoryboardService.ts');
  const lockPrompt = formatOfficialKeyframeIdentityLockForPrompt([
    {
      characterId: 'char-1',
      name: '小兽',
      visualPrompt: '薄荷绿色蓬松毛绒小兽，圆方团子体型。',
      coreFeatures: '薄荷绿色蓬松方团子体型、超大翠绿眼睛、奶油白脸盘、粉色耳内与小爪、脸颊绿色三角纹、单侧金色耳环、单侧白色雏菊发饰。',
      negativePrompt: '不要改成白色动物、熊、狗、普通猫、直立吉祥物。',
      hasReferenceImage: true,
      hasTurnaround: false,
      hasOfficialCasting: true,
      readiness: 'official_lock',
    },
  ], [{
    characterId: 'char-1',
    characterName: '小兽',
    version: 2,
    source: 'user-reviewed',
    status: 'confirmed',
    summary: '保持低矮球型和横向团子轮廓。',
    mustPreserve: ['低矮球型'],
    mustAvoid: ['长腿'],
    derivedFromAssetIds: ['char-1:officialPack:pack-1:turnaroundSheet'],
  }]);

  for (const source of [stageDirectorSource, runnerSource]) {
    assert.match(source, /formatOfficialKeyframeIdentityLockForPrompt/);
    assert.doesNotMatch(source, /不得把小兽改成白色动物、熊、狗、普通猫、直立吉祥物/);
  }
  assert.match(stageDirectorSource, /generateAssetLockedKeyframeImage/);
  assert.match(stageDirectorSource, /useAssetLockedKeyframe/);
  assert.match(assetLockSource, /generateAssetLockedKeyframeImage/);

  assert.match(lockPrompt, /官方定妆关键帧锁定/);
  assert.match(lockPrompt, /不得把小兽改成白色动物、熊、狗、普通猫、直立吉祥物/);
  assert.match(lockPrompt, /必须保留定妆核心特征：薄荷绿色蓬松方团子体型/);
  assert.match(lockPrompt, /identityShapeGuardVersion: 2/);
  assert.match(lockPrompt, /低矮球型/);
});

test('generated keyframes record pending review contract policy instead of auto approval', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const utilsSource = read('components/StageDirector/utils.ts');

  assert.match(utilsSource, /assetBundle: ShotAssetBundle/);
  assert.match(stageDirectorSource, /buildKeyframeContractPolicy/);
  assert.match(stageDirectorSource, /reviewStatus: 'pending-review'/);
  assert.match(stageDirectorSource, /sourceAssets: toKeyframeSourceAssetRefs/);
  assert.doesNotMatch(stageDirectorSource, /Missing approved action assets for keyframe/);
  assert.match(stageDirectorSource, /prepareKeyframeGenerationRequest/);
  assert.match(stageDirectorSource, /generationAudit: keyframeAuditSummary/);
  assert.match(stageDirectorSource, /auditSnapshotId: preparedKeyframeRequest\.audit\.id/);
  assert.doesNotMatch(stageDirectorSource, /reviewStatus: 'approved'[\s\S]{0,120}completedKeyframe/);
});

test('reviewed video identity anchors require explicit nine-grid or keyframe approval actions', () => {
  const keyframeEditorSource = read('components/StageDirector/KeyframeEditor.tsx');
  const nineGridPreviewSource = read('components/StageDirector/NineGridPreview.tsx');
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const stageContractSource = read('services/stageContractService.ts');

  assert.match(stageDirectorSource, /approveStageContractPolicy/);
  assert.match(stageDirectorSource, /handleApproveNineGridIdentityAnchor/);
  assert.match(stageDirectorSource, /handleApproveKeyframeIdentityAnchor/);
  assert.match(stageDirectorSource, /resolveSentVideoFrameReferences/);
  assert.match(stageDirectorSource, /sentFrameReferences: resolveSentVideoFrameReferences/);
  assert.match(stageDirectorSource, /approved-visual-anchor/);
  assert.match(stageDirectorSource, /identityReference !== 'sent'/);
  assert.match(stageDirectorSource, /onApproveIdentityAnchor=\{handleApproveNineGridIdentityAnchor\}/);
  assert.match(stageDirectorSource, /onApproveKeyframeAnchor=\{handleApproveKeyframeIdentityAnchor\}/);
  assert.match(stageDirectorSource, /role: 'storyboard'/);
  assert.match(stageDirectorSource, /role: 'keyframe'/);
  assert.match(stageContractSource, /reviewStatus: 'approved'/);
  assert.match(nineGridPreviewSource, /onApproveIdentityAnchor/);
  assert.match(nineGridPreviewSource, /通过为视频身份锚点/);
  assert.match(nineGridPreviewSource, /已验收身份锚点/);
  assert.match(keyframeEditorSource, /onApproveKeyframeAnchor/);
  assert.match(keyframeEditorSource, /通过为视频身份锚点/);
  assert.match(keyframeEditorSource, /已验收身份锚点/);
  assert.match(shotWorkbenchSource, /onApproveKeyframeAnchor/);
  assert.doesNotMatch(stageDirectorSource, /createKeyframe\([^)]*'completed'\)[\s\S]{0,160}reviewStatus: 'approved'/);
});

test('video outputs record contract policy and keep prompt-only official casting experimental', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.match(stageDirectorSource, /buildVideoContractPolicy/);
  assert.match(stageDirectorSource, /buildShotAssetBundle\(shot, project\.scriptData, 5\)/);
  assert.match(stageDirectorSource, /role === 'action'/);
  assert.match(stageDirectorSource, /role: 'action'/);
  assert.match(stageDirectorSource, /role: 'keyframe'/);
  assert.match(stageDirectorSource, /role: 'storyboard'/);
  assert.match(stageDirectorSource, /sourceAssets,/);
  assert.doesNotMatch(stageDirectorSource, /Missing approved action assets for video/);
  assert.match(stageDirectorSource, /riskNotes:/);
  assert.doesNotMatch(stageDirectorSource, /return showAlert\(`请先补齐动作资产/);
  assert.match(stageDirectorSource, /reviewStatus: isExperimentalOfficialCastingPath \? 'experimental' : 'pending-review'/);
  assert.match(stageDirectorSource, /fallbackPolicy: isExperimentalOfficialCastingPath \? 'experimental' : 'none'/);
  assert.match(stageDirectorSource, /riskNotes: isExperimentalOfficialCastingPath/);
  assert.doesNotMatch(stageDirectorSource, /blockedReason: isExperimentalOfficialCastingPath/);
  assert.doesNotMatch(stageDirectorSource, /Video identity anchor is prompt-only and requires manual review/);
  assert.match(stageDirectorSource, /contractPolicy: videoContractPolicy/);
  assert.match(stageDirectorSource, /friendlyVideoError/);
  assert.match(stageDirectorSource, /summarizeProviderError/);
  assert.match(stageDirectorSource, /reviewStatus: 'rejected' as const/);
  assert.match(stageDirectorSource, /contractPolicy: failedVideoContractPolicy/);
});

test('formal storyboard audit no longer exposes placeholder canvas as a renderer', () => {
  const auditSource = read('services/generationAuditService.ts');
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const runnerSource = read('scripts/accept-character-casting-storyboard.mjs');

  assert.doesNotMatch(auditSource, /placeholder-canvas/);
  assert.doesNotMatch(auditSource, /placeholder-only/);
  assert.doesNotMatch(auditSource, /placeholder-renderer/);
  assert.doesNotMatch(stageDirectorSource, /placeholder-canvas/);
  assert.doesNotMatch(runnerSource, /placeholder-canvas/);
});

test('video generation consumes prepared request payload after preflight audit preparation', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const stageDirectorUtilsSource = read('components/StageDirector/utils.ts');

  assert.match(stageDirectorSource, /prepareVideoGenerationRequest/);
  assert.match(stageDirectorSource, /const preparedVideoRequest = prepareVideoGenerationRequest/);
  assert.match(stageDirectorSource, /resolveVideoReferenceInputs/);
  assert.match(stageDirectorSource, /resolveStoryboardGridVideoReferences/);
  assert.match(stageDirectorSource, /references: videoReferences/);
  assert.match(stageDirectorSource, /inputMode: isNineGridMode \? 'storyboard-grid' : 'keyframes'/);
  assert.match(stageDirectorSource, /referenceImageCount: videoReferences\.length/);
  assert.match(stageDirectorSource, /role: 'first_frame'/);
  assert.match(stageDirectorSource, /role: 'last_frame'/);
  assert.match(stageDirectorUtilsSource, /role: 'reference_image'/);
  assert.match(stageDirectorSource, /const videoAssetBundle = buildShotAssetBundle\(shot, project\.scriptData, 5\);\s*const preparedVideoRequest = prepareVideoGenerationRequest/s);
  assert.match(stageDirectorSource, /generateVideo\(\s*preparedVideoRequest\.payload\.prompt,\s*\{\s*model: preparedVideoRequest\.payload\.modelId,\s*aspectRatio: preparedVideoRequest\.payload\.aspectRatio,\s*duration: preparedVideoRequest\.payload\.duration,\s*references: preparedVideoRequest\.payload\.references/s);
});

test('video generation audit uses cropped storyboard-grid references instead of full-grid placeholders', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.doesNotMatch(stageDirectorSource, /resolveStoryboardGridVideoAuditReferences/);
  assert.match(stageDirectorSource, /const buildVideoGenerationAuditSnapshot = async/);
  assert.match(stageDirectorSource, /await resolveStoryboardGridVideoReferences\(shot\.nineGrid\)/);
  assert.match(stageDirectorSource, /setGenerationAudit\(await buildVideoGenerationAuditSnapshot/);
});

test('storyboard-grid video route uses approved grid panels without copying grid to start frame', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');

  assert.match(stageDirectorSource, /resolveStoryboardGridVideoReferences/);
  assert.match(stageDirectorSource, /roleToStoryboardAcceptance/);
  assert.doesNotMatch(stageDirectorSource, /startKf\?\.imageUrl === shot\.nineGrid\.imageUrl/);
  assert.doesNotMatch(stageDirectorSource, /sKf\?\.imageUrl === shot\.nineGrid\.imageUrl/);
  assert.match(videoGeneratorSource, /hasApprovedStoryboardGridAnchor/);
  assert.match(videoGeneratorSource, /canGenerate = hasVideoVisualInput/);
  assert.match(shotWorkbenchSource, /hasApprovedStoryboardGridAnchor/);
});

test('storyboard-grid UI separates start-frame copy from single-grid reference fallback', () => {
  const nineGridPreviewSource = read('components/StageDirector/NineGridPreview.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');

  assert.match(nineGridPreviewSource, /复制整图到首帧/);
  assert.doesNotMatch(nineGridPreviewSource, /整图用作首帧/);
  assert.match(videoGeneratorSource, /九宫整图作为单张参考图/);
  assert.match(videoGeneratorSource, /九宫参考：已启用/);
  assert.match(videoGeneratorSource, /九宫模式已启用，将使用 9 张分镜参考，不需要首帧或结束帧/);
  assert.match(videoGeneratorSource, /effectiveVideoInputMode === 'storyboard-grid' && hasApprovedStoryboardGridAnchor/);
});

test('storyboard image generation consumes prepared request payload after audit preparation', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.match(stageDirectorSource, /prepareStoryboardImageGenerationRequest/);
  assert.match(stageDirectorSource, /const preparedStoryboardImageRequest = prepareStoryboardImageGenerationRequest/);
  assert.match(stageDirectorSource, /renderer: 'model'/);
  assert.doesNotMatch(stageDirectorSource, /renderer: useAssetLockedCharacter \? 'placeholder-canvas' : 'model'/);
  assert.match(stageDirectorSource, /generateNineGridImage\(\s*preparedStoryboardImageRequest\.payload\.panels,\s*preparedStoryboardImageRequest\.payload\.referenceImages,\s*preparedStoryboardImageRequest\.payload\.visualStyle,\s*preparedStoryboardImageRequest\.payload\.aspectRatio/s);
});

test('generated video and storyboard artifacts persist audit summary metadata', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.match(stageDirectorSource, /buildGenerationAuditSummary/);
  assert.match(stageDirectorSource, /generationAudit: buildGenerationAuditSummary\(preparedVideoRequest\.audit\)/);
  assert.match(stageDirectorSource, /generationAudit: buildGenerationAuditSummary\(preparedStoryboardImageRequest\.audit\)/);
  assert.match(stageDirectorSource, /auditSnapshotId: preparedVideoRequest\.audit\.id/);
  assert.match(stageDirectorSource, /auditSnapshotId: preparedStoryboardImageRequest\.audit\.id/);
  assert.match(stageDirectorSource, /videoContractPolicyWithAudit\.riskNotes = \[/);
  assert.match(stageDirectorSource, /\.\.\.preparedVideoRequest\.audit\.riskNotes/);
});

test('generation audit panel exposes provider manifest and identity shape guard fields', () => {
  const auditPanelSource = read('components/StageDirector/GenerationAuditPanel.tsx');

  assert.match(auditPanelSource, /生成前检查/);
  assert.match(auditPanelSource, /Prompt 来源拆解/);
  assert.match(auditPanelSource, /用户可修改/);
  assert.match(auditPanelSource, /实际发送给 provider/);
  assert.match(auditPanelSource, /Provider Payload/);
  assert.match(auditPanelSource, /providerRequestManifest/);
  assert.match(auditPanelSource, /inlineDataParts/);
  assert.match(auditPanelSource, /Identity Shape Guard/);
  assert.match(auditPanelSource, /identityShapeGuards/);
});

test('video generator exposes audit gate state without blocking warnings', () => {
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');

  assert.match(videoGeneratorSource, /auditWarningCount/);
  assert.match(videoGeneratorSource, /showGenerationAuditHints/);
  assert.match(videoGeneratorSource, /isVideoActionPending/);
  assert.match(videoGeneratorSource, /Promise\.resolve\(onGenerate\(aspectRatio, duration, effectiveModelId\)\)/);
  assert.match(videoGeneratorSource, /type="button"[\s\S]{0,120}onClick=\{handleGenerate\}/);
  assert.match(videoGeneratorSource, /title=\{hasVideo \? '重新生成并替换当前视频' : '开始生成视频'\}/);
  assert.match(videoGeneratorSource, /aria-busy=\{isVideoActionPending\}/);
  assert.match(videoGeneratorSource, /disabled=\{!canGenerate \|\| isVideoActionPending\}/);
  assert.match(videoGeneratorSource, /准备生成中/);
  assert.doesNotMatch(videoGeneratorSource, /hasVideo\s*\?\s*'bg-\[var\(--bg-hover\)\]/);
  assert.match(videoGeneratorSource, /需人工复核/);
  assert.match(videoGeneratorSource, /生成前检查/);
  assert.match(videoGeneratorSource, /九宫模式已启用，将使用 9 张分镜参考，不需要首帧或结束帧/);
  assert.match(videoGeneratorSource, /effectiveVideoInputMode === 'storyboard-grid' && hasApprovedStoryboardGridAnchor/);
  assert.doesNotMatch(videoGeneratorSource, /const auditWarningCount = \[\s*canRepairWithCasting,/s);
  assert.match(videoGeneratorSource, /const auditWarningCount = \[\s*hasEndFrame && !modelRouting\.supportsEndFrame,/s);
});

test('settings can hide non-essential generation audit hints without disabling records', () => {
  const dashboardSource = read('components/Dashboard.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');
  const nineGridPreviewSource = read('components/StageDirector/NineGridPreview.tsx');

  assert.match(dashboardSource, /显示生成审计提示/);
  assert.match(dashboardSource, /setShowGenerationAuditHints/);
  assert.match(videoGeneratorSource, /showGenerationAuditHints/);
  assert.match(nineGridPreviewSource, /showGenerationAuditHints/);
  assert.doesNotMatch(videoGeneratorSource, /generationAudit: undefined/);
  assert.doesNotMatch(nineGridPreviewSource, /generationAudit: undefined/);
});

test('preflight info issues stay audit-only instead of surfacing as generation reminders', () => {
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.doesNotMatch(stageDirectorSource, /severity !== 'error'/);
  assert.match(stageDirectorSource, /const warningIssues = preflightResult\.issues\.filter\(\(issue\) => issue\.severity === 'warning'\)/);
  assert.match(stageDirectorSource, /视频预检提醒：\\n\$\{formatLintIssues\(warningIssues\)\}/);
  assert.doesNotMatch(stageDirectorSource, /视频预检提醒：\\n\$\{formatLintIssues\(nonErrorIssues\)\}/);
});

test('keyframe and video panels surface contract review states in visible UI', () => {
  const keyframeEditorSource = read('components/StageDirector/KeyframeEditor.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');

  assert.match(keyframeEditorSource, /待人工验收/);
  assert.match(keyframeEditorSource, /Fallback/);
  assert.match(keyframeEditorSource, /复核原因/);
  assert.match(videoGeneratorSource, /待人工验收/);
  assert.match(videoGeneratorSource, /Experimental/);
  assert.match(videoGeneratorSource, /生成失败/);
  assert.match(videoGeneratorSource, /查看失败原因/);
  assert.match(videoGeneratorSource, /不能作为官方保真通过/);
});

test('video panel normalizes legacy policy notes instead of rendering stale walk blockers', () => {
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');

  assert.match(videoGeneratorSource, /normalizeVideoPolicyBlockedReason/);
  assert.match(videoGeneratorSource, /filterVideoPolicyRiskNotes/);
  assert.match(videoGeneratorSource, /isLegacyMissingActionRisk/);
  assert.match(videoGeneratorSource, /videoStatusLabel/);
  assert.match(videoGeneratorSource, /需人工验收/);
  assert.doesNotMatch(videoGeneratorSource, /\{videoPolicy\.blockedReason\}/);
  assert.doesNotMatch(videoGeneratorSource, /videoPolicy\?\.riskNotes\?\.map/);
  assert.doesNotMatch(videoGeneratorSource, /shot\.interval\?\.status === 'completed' && \(/);
});

test('video panel does not surface missing action assets as a separate user-facing layer', () => {
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.match(shotWorkbenchSource, /buildShotAssetBundle/);
  assert.match(shotWorkbenchSource, /九宫分镜或关键帧会作为视觉锚点/);
  assert.doesNotMatch(shotWorkbenchSource, /missingActionAssetLabels/);
  assert.doesNotMatch(shotWorkbenchSource, /非阻塞风险/);
  assert.doesNotMatch(shotWorkbenchSource, /缺少动作资产/);
  assert.doesNotMatch(videoGeneratorSource, /missingActionAssetLabels/);
  assert.doesNotMatch(videoGeneratorSource, /动作资产未补齐/);
  assert.doesNotMatch(videoGeneratorSource, /动作台词与网格分镜约束/);
  assert.doesNotMatch(videoGeneratorSource, /hasMissingActionAssets/);
  assert.match(videoGeneratorSource, /const canGenerate = hasVideoVisualInput && !isMissingVolcengineApiKey;/);
  assert.match(videoGeneratorSource, /disabled=\{!canGenerate \|\| isVideoActionPending\}/);
  assert.doesNotMatch(videoGeneratorSource, /先补齐动作资产/);
  assert.doesNotMatch(stageDirectorSource, /return showAlert\(`请先补齐动作资产/);
  assert.doesNotMatch(stageDirectorSource, /Missing approved action assets for video/);
});

test('shot workbench surfaces current task, blockers, and next action without logs', () => {
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');

  assert.match(shotWorkbenchSource, /import \{[\s\S]*AlertCircle,[\s\S]*\} from 'lucide-react'/);
  assert.match(shotWorkbenchSource, /workflowBlockingReasons/);
  assert.match(shotWorkbenchSource, /mostImportantTask/);
  assert.match(shotWorkbenchSource, /nextTaskAction/);
  assert.match(shotWorkbenchSource, /缺少场景绑定/);
  assert.match(shotWorkbenchSource, /缺少角色绑定/);
  assert.match(shotWorkbenchSource, /缺少道具资产/);
  assert.match(shotWorkbenchSource, /当前最重要任务/);
  assert.match(shotWorkbenchSource, /阻塞原因/);
  assert.match(shotWorkbenchSource, /下一步/);
});

test('shot workbench quality labels adapt to storyboard-grid mode', () => {
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.match(shotWorkbenchSource, /effectiveVideoInputMode === 'storyboard-grid' \? '九宫锚点就绪度' : '关键帧就绪度'/);
  assert.match(shotWorkbenchSource, /effectiveVideoInputMode === 'storyboard-grid' \? '九宫连贯性' : '连贯性风险'/);
  assert.match(shotWorkbenchSource, /建议先生成九宫分镜并通过视频身份锚点验收/);
  assert.match(shotWorkbenchSource, /建议确认九宫参考已启用/);
  assert.match(shotWorkbenchSource, /effectiveVideoInputMode === 'storyboard-grid'\s*\?\s*'建议补全九宫分镜描述和视频提示词/);
  assert.match(stageDirectorSource, /shouldAssessShotAsStoryboardGrid\(shot\)[\s\S]*shot\.qualityAssessment\.version < QUALITY_V2_SCHEMA_VERSION/);
});

test('shot workbench next action no longer gates on action text or keyframe in storyboard-grid mode', () => {
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');

  assert.doesNotMatch(shotWorkbenchSource, /label: '2 动作台词'/);
  assert.doesNotMatch(shotWorkbenchSource, /下一步：完善动作与台词/);
  assert.doesNotMatch(shotWorkbenchSource, /openSection\('narrative'\);\s*return;/);
  assert.doesNotMatch(shotWorkbenchSource, /if \(!hasStartFrame\)/);
  assert.match(shotWorkbenchSource, /if \(effectiveVideoInputMode === 'keyframes' && !hasStartFrame\)/);
});

test('batch generation progress overlays are cleared on failure paths', () => {
  const stageAssetsSource = read('components/StageAssets/index.tsx');
  const stageDirectorSource = read('components/StageDirector/index.tsx');

  assert.match(stageAssetsSource, /const executeBatchGenerate = async[\s\S]*try \{[\s\S]*finally \{[\s\S]*setBatchProgress\(null\);[\s\S]*\}/);
  assert.match(stageAssetsSource, /const executeBatchGenerateProps = async[\s\S]*try \{[\s\S]*finally \{[\s\S]*setBatchProgress\(null\);[\s\S]*\}/);
  assert.match(stageDirectorSource, /const executeBatchGenerate = async[\s\S]*try \{[\s\S]*finally \{[\s\S]*setBatchProgress\(null\);[\s\S]*\}/);
});
