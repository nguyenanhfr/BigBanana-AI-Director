import type {
  Character,
  IdentityShapeGuardSource,
  IdentityShapeGuardStatus,
  IdentityShapeGuardUsage,
  IdentityShapeGuardVersion,
  NineGridPanel,
  ProjectState,
  Shot,
} from '../types.ts';
import {
  getCharacterCanonicalImage,
  isCharacterCastingLocked,
} from './characterCastingService.ts';
import { getCharacterOfficialPackImages } from './characterCastingPackService.ts';
import {
  type MissingCharacterActionAssets,
} from './characterActionAssetService.ts';
import {
  buildShotAssetBundle,
  type ShotAssetBundle,
  type ShotAssetReference,
} from './shotAssetContractService.ts';

export type CharacterReadinessLevel =
  | 'missing_reference'
  | 'basic'
  | 'official_lock'
  | 'recommended'
  | 'high_consistency';

export interface CharacterIdentityBrief {
  characterId: string;
  name: string;
  visualPrompt: string;
  coreFeatures?: string;
  negativePrompt?: string;
  canonicalPrompt?: string;
  styleSummary?: string;
  hasReferenceImage: boolean;
  hasTurnaround: boolean;
  hasOfficialCasting: boolean;
  selectedVariationId?: string;
  selectedVariationName?: string;
  selectedVariationPrompt?: string;
  readiness: CharacterReadinessLevel;
}

export interface ShotReferenceImageSelection {
  images: string[];
  sceneImages: string[];
  characterImages: string[];
  actionAssetImages: string[];
  turnaroundImages: string[];
  propImages: string[];
  assetBundle: ShotAssetBundle;
  missingActionAssets: MissingCharacterActionAssets[];
  hasTurnaround: boolean;
  hasOfficialCharacterLock: boolean;
  selectedTurnaroundCount: number;
  droppedTurnaroundCount: number;
}

export interface RoleAppearanceFacts {
  characterName: string;
  immutableFacts: string[];
}

export interface ScriptAppearanceGuardResult {
  text: string;
  changed: boolean;
  warnings: string[];
}

export type RoleToStoryboardAcceptanceStatus = 'approved' | 'needs-review' | 'rejected';

export interface RoleToStoryboardPanelFinding {
  panelIndex: number;
  status: RoleToStoryboardAcceptanceStatus;
  reasons: string[];
}

export interface RoleToStoryboardAcceptanceResult {
  status: RoleToStoryboardAcceptanceStatus;
  strictness: 'high';
  checkedAgainst: 'official-role-pack';
  panelFindings: RoleToStoryboardPanelFinding[];
  scriptRewriteWarnings: string[];
}

const normalizeImageRef = (input?: string): string => String(input || '').trim();

const normalizeForRoleGuard = (input?: string): string =>
  String(input || '').toLowerCase().replace(/\s+/g, ' ').trim();

const hasBallLikeNoBodyFacts = (facts?: RoleAppearanceFacts): boolean => {
  const text = normalizeForRoleGuard([facts?.characterName, ...(facts?.immutableFacts || [])].join(' '));
  return (
    /round|ball|球|圆/.test(text) &&
    /no independent torso|no torso|no independent body|no long arms|no long legs|无独立|无身体|无躯干|不要.*身体|不要.*四肢|不要拉长身体/.test(text)
  );
};

const uniqueTexts = (items: Array<string | undefined>): string[] => {
  const seen = new Set<string>();
  const output: string[] = [];
  items.forEach((item) => {
    const text = String(item || '').trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    output.push(text);
  });
  return output;
};

const makeIdentityShapeGuardId = (
  character: Character,
  version: number,
  source: IdentityShapeGuardSource
): string =>
  `identity-shape-guard:${character.id || 'character'}:v${version}:${source}`;

const getIdentityShapeGuardFactText = (character: Character): string[] => {
  const pack = character.casting?.officialPack;
  return uniqueTexts([
    character.name,
    character.visualPrompt,
    character.coreFeatures,
    character.negativePrompt,
    character.casting?.canonicalPrompt,
    character.casting?.styleSummary,
    pack?.identityPrompt,
    pack?.negativePrompt,
    ...(pack?.fidelityChecklist || []).map((item) => item.expected),
  ]);
};

const getIdentityShapeGuardDerivedAssetIds = (character: Character): string[] => {
  const pack = character.casting?.officialPack;
  const packId = pack?.id || 'unknown';
  return uniqueTexts([
    pack?.sourceImage ? `${character.id}:officialPack:${packId}:source` : undefined,
    pack?.turnaroundSheetImage ? `${character.id}:officialPack:${packId}:turnaroundSheet` : undefined,
    pack?.turnaroundImage ? `${character.id}:officialPack:${packId}:turnaround` : undefined,
    pack?.heroImage ? `${character.id}:officialPack:${packId}:hero` : undefined,
    pack?.faceCloseupImage ? `${character.id}:officialPack:${packId}:faceCloseup` : undefined,
    pack?.silhouetteImage ? `${character.id}:officialPack:${packId}:silhouette` : undefined,
    character.turnaround?.imageUrl ? `${character.id}:turnaround` : undefined,
    character.referenceImage ? `${character.id}:reference` : undefined,
    getCharacterCanonicalImage(character) ? `${character.id}:canonical` : undefined,
  ]);
};

const formatIdentityShapeGuardPromptText = (input: {
  summary: string;
  mustPreserve: string[];
  mustAvoid: string[];
}): string =>
  [
    input.summary,
    input.mustPreserve.length ? `Must preserve: ${input.mustPreserve.join('; ')}` : '',
    input.mustAvoid.length ? `Must avoid: ${input.mustAvoid.join('; ')}` : '',
  ].filter(Boolean).join('\n');

const BALL_LIKE_SHAPE_PRESERVE_RULES = [
  '正面轮廓必须横向更宽，宽度大于高度，整体像贴地的横向圆球/圆角团子',
  '侧面和背面仍是圆球团子 silhouette，背部是鼓起的完整毛球，不出现站立背脊',
  '头身一体：脸盘嵌在毛球正前方，没有独立头、脖子、肩膀、胸腹或腰线',
  '四只粉色小爪只从底部短短露出，支撑在身体下方，不形成可见长腿或站姿',
  '动作只能让圆球贴地滑动、探头、趴低或轻微倾斜，不能站起来表演',
];

const BALL_LIKE_SHAPE_AVOID_RULES = [
  '球型直立化 / vertical upright ball / standing oval body',
  '把横向低矮圆团拉成竖向蛋形、梨形、高个子玩偶或站立猫型',
  '生成独立头部、脖子、肩膀、胸腹、腰线、长腿、长臂或二足站姿',
  '为了表现动作而牺牲球型比例；宁可降低动作幅度，也不能让身体站起或变高',
];

export const buildAutoIdentityShapeGuardVersion = (
  character: Character,
  options?: { version?: number; now?: () => number }
): IdentityShapeGuardVersion => {
  const facts = getIdentityShapeGuardFactText(character);
  const isBallLikeNoBody = hasBallLikeNoBodyFacts({
    characterName: character.name,
    immutableFacts: facts,
  });
  const version = options?.version || 1;
  const now = options?.now || (() => Date.now());
  const summary = isBallLikeNoBody
    ? `${character.name || '角色'} 必须保持低矮球型 / 圆角团子 / squat plush blob 的整体轮廓、低重心和非人形比例。`
    : `${character.name || '角色'} 必须保持 approved reference 中的整体轮廓、身体比例、体态、肢体数量和标志性结构。`;
  const mustPreserve = isBallLikeNoBody
    ? uniqueTexts([
        '低矮球型 / 圆角团子 / squat plush blob silhouette',
        '低重心、短小或隐藏式肢体，不出现独立躯干',
        ...BALL_LIKE_SHAPE_PRESERVE_RULES,
        character.coreFeatures,
        character.casting?.canonicalPrompt,
      ])
    : uniqueTexts([
        'approved reference silhouette and body proportions',
        'limb count, posture, face identity, markings, outfit/material structure, and signature accessories',
        character.coreFeatures,
        character.casting?.canonicalPrompt,
      ]);
  const mustAvoid = isBallLikeNoBody
    ? uniqueTexts([
        '拉长身体或拉高为直立长身形',
        '变成直立猫型吉祥物、普通动物或人形角色',
        '新增长四肢、独立躯干、尾巴或参考图中不存在的身体部位',
        ...BALL_LIKE_SHAPE_AVOID_RULES,
        character.negativePrompt,
        character.casting?.officialPack?.negativePrompt,
      ])
    : uniqueTexts([
        '改变身体比例、轮廓、肢体数量、体态或标志性结构',
        '新增参考图中不存在的身体部位、服装、配件或物种特征',
        character.negativePrompt,
        character.casting?.officialPack?.negativePrompt,
      ]);

  return {
    id: makeIdentityShapeGuardId(character, version, 'auto-generated'),
    version,
    source: 'auto-generated',
    status: 'pending-review',
    summary,
    mustPreserve,
    mustAvoid,
    promptText: formatIdentityShapeGuardPromptText({ summary, mustPreserve, mustAvoid }),
    derivedFromAssetIds: getIdentityShapeGuardDerivedAssetIds(character),
    createdAt: now(),
  };
};

const getSortedIdentityShapeGuardVersions = (character: Character): IdentityShapeGuardVersion[] =>
  [...(character.casting?.identityShapeGuardVersions || [])]
    .filter((version) => version.status !== 'archived')
    .sort((a, b) => a.version - b.version);

const ensureIdentityShapeGuardVersions = (
  character: Character,
  now?: () => number
): IdentityShapeGuardVersion[] => {
  const versions = getSortedIdentityShapeGuardVersions(character);
  return versions.length ? versions : [buildAutoIdentityShapeGuardVersion(character, { now })];
};

export const ensureCharacterIdentityShapeGuardDraft = (
  character: Character,
  options?: { now?: () => number }
): Character => {
  const versions = getSortedIdentityShapeGuardVersions(character);
  if (versions.length > 0) {
    return character.casting?.identityShapeGuardActiveVersion
      ? character
      : {
          ...character,
          casting: {
            ...(character.casting || {}),
            identityShapeGuardVersions: versions,
            identityShapeGuardActiveVersion: versions[versions.length - 1].version,
          },
        };
  }

  const draft = buildAutoIdentityShapeGuardVersion(character, { now: options?.now });
  return {
    ...character,
    casting: {
      ...(character.casting || {}),
      identityShapeGuardVersions: [draft],
      identityShapeGuardActiveVersion: draft.version,
    },
  };
};

const appendIdentityShapeGuardVersion = (
  character: Character,
  input: {
    source: IdentityShapeGuardSource;
    status: IdentityShapeGuardStatus;
    summary: string;
    mustPreserve: string[];
    mustAvoid: string[];
    promptText?: string;
    derivedFromAssetIds?: string[];
    parentVersion?: number;
    note?: string;
    feedback?: string;
    now?: () => number;
  }
): Character => {
  const versions = ensureIdentityShapeGuardVersions(character, input.now);
  const version = Math.max(0, ...versions.map((item) => item.version)) + 1;
  const nextGuard: IdentityShapeGuardVersion = {
    id: makeIdentityShapeGuardId(character, version, input.source),
    version,
    source: input.source,
    status: input.status,
    summary: input.summary,
    mustPreserve: uniqueTexts(input.mustPreserve),
    mustAvoid: uniqueTexts(input.mustAvoid),
    promptText: input.promptText || formatIdentityShapeGuardPromptText(input),
    derivedFromAssetIds: input.derivedFromAssetIds?.length
      ? uniqueTexts(input.derivedFromAssetIds)
      : getIdentityShapeGuardDerivedAssetIds(character),
    parentVersion: input.parentVersion,
    createdAt: (input.now || (() => Date.now()))(),
    note: input.note,
    feedback: input.feedback,
  };

  return {
    ...character,
    casting: {
      ...(character.casting || {}),
      identityShapeGuardVersions: [...versions, nextGuard],
      identityShapeGuardActiveVersion: nextGuard.version,
    },
  };
};

export const editIdentityShapeGuardVersion = (
  character: Character,
  input: {
    summary: string;
    mustPreserve: string[];
    mustAvoid: string[];
    promptText?: string;
    note?: string;
    now?: () => number;
  }
): Character => {
  const active = resolveIdentityShapeGuardVersion(character, input.now);
  return appendIdentityShapeGuardVersion(character, {
    source: 'user-edited',
    status: 'confirmed',
    summary: input.summary,
    mustPreserve: input.mustPreserve,
    mustAvoid: input.mustAvoid,
    promptText: input.promptText,
    parentVersion: active.version,
    note: input.note,
    now: input.now,
  });
};

export const confirmIdentityShapeGuardVersion = (
  character: Character,
  version: number,
  options?: { now?: () => number; note?: string }
): Character => {
  const versions = ensureIdentityShapeGuardVersions(character, options?.now);
  const target = versions.find((item) => item.version === version) || resolveIdentityShapeGuardVersion(character, options?.now);
  return appendIdentityShapeGuardVersion(character, {
    source: 'user-reviewed',
    status: 'confirmed',
    summary: target.summary,
    mustPreserve: target.mustPreserve,
    mustAvoid: target.mustAvoid,
    promptText: target.promptText,
    derivedFromAssetIds: target.derivedFromAssetIds,
    parentVersion: target.version,
    note: options?.note,
    now: options?.now,
  });
};

export const regenerateIdentityShapeGuardVersion = (
  character: Character,
  options?: { now?: () => number; note?: string }
): Character => {
  const versions = ensureIdentityShapeGuardVersions(character, options?.now);
  const version = Math.max(0, ...versions.map((item) => item.version)) + 1;
  const nextAuto = buildAutoIdentityShapeGuardVersion(character, { version, now: options?.now });
  return {
    ...character,
    casting: {
      ...(character.casting || {}),
      identityShapeGuardVersions: [
        ...versions,
        {
          ...nextAuto,
          note: options?.note,
        },
      ],
      identityShapeGuardActiveVersion: nextAuto.version,
    },
  };
};

export const rollbackIdentityShapeGuardVersion = (
  character: Character,
  targetVersion: number,
  options?: { now?: () => number; note?: string }
): Character => {
  const versions = ensureIdentityShapeGuardVersions(character, options?.now);
  const target = versions.find((item) => item.version === targetVersion);
  if (!target) return character;
  return appendIdentityShapeGuardVersion(character, {
    source: 'rollback',
    status: 'confirmed',
    summary: target.summary,
    mustPreserve: target.mustPreserve,
    mustAvoid: target.mustAvoid,
    promptText: target.promptText,
    derivedFromAssetIds: target.derivedFromAssetIds,
    parentVersion: target.version,
    note: options?.note || `rollback to v${target.version}`,
    now: options?.now,
  });
};

export const addIdentityShapeGuardFeedbackVersion = (
  character: Character,
  input: { feedback: string; now?: () => number; note?: string }
): Character => {
  const active = resolveIdentityShapeGuardVersion(character, input.now);
  const feedback = String(input.feedback || '').trim();
  return appendIdentityShapeGuardVersion(character, {
    source: 'repair-feedback',
    status: 'pending-review',
    summary: feedback ? `${active.summary} Feedback: ${feedback}` : active.summary,
    mustPreserve: active.mustPreserve,
    mustAvoid: uniqueTexts([...active.mustAvoid, feedback]),
    promptText: formatIdentityShapeGuardPromptText({
      summary: feedback ? `${active.summary} Feedback: ${feedback}` : active.summary,
      mustPreserve: active.mustPreserve,
      mustAvoid: uniqueTexts([...active.mustAvoid, feedback]),
    }),
    derivedFromAssetIds: active.derivedFromAssetIds,
    parentVersion: active.version,
    feedback,
    note: input.note,
    now: input.now,
  });
};

export const resolveIdentityShapeGuardVersion = (
  character: Character,
  now?: () => number
): IdentityShapeGuardVersion => {
  const versions = ensureIdentityShapeGuardVersions(character, now);
  const active = versions.find((item) => item.version === character.casting?.identityShapeGuardActiveVersion);
  const userConfirmed = [...versions]
    .reverse()
    .find((item) => item.status === 'confirmed' && item.source !== 'auto-generated');
  if (userConfirmed) return userConfirmed;
  if (active) return active;
  return versions[versions.length - 1];
};

const toIdentityShapeGuardUsage = (
  character: Character,
  guard: IdentityShapeGuardVersion
): IdentityShapeGuardUsage => ({
  characterId: String(character.id || ''),
  characterName: character.name || String(character.id || ''),
  version: guard.version,
  source: guard.source,
  status: guard.status,
  summary: guard.summary,
  mustPreserve: guard.mustPreserve,
  mustAvoid: guard.mustAvoid,
  derivedFromAssetIds: guard.derivedFromAssetIds,
});

export const getIdentityShapeGuardsForShot = (
  shot: Shot,
  scriptData: ProjectState['scriptData']
): IdentityShapeGuardUsage[] => {
  if (!scriptData?.characters?.length || !shot.characters?.length) return [];
  return (shot.characters || [])
    .map((charId): IdentityShapeGuardUsage | null => {
      const character = scriptData.characters.find((item) => String(item.id) === String(charId));
      if (!character || !isCharacterCastingLocked(character)) return null;
      return toIdentityShapeGuardUsage(character, resolveIdentityShapeGuardVersion(character));
    })
    .filter((item): item is IdentityShapeGuardUsage => Boolean(item));
};

export const getStoryboardIdentityShapeGuardsForShot = getIdentityShapeGuardsForShot;

export const formatIdentityShapeGuardsForPrompt = (
  guards: IdentityShapeGuardUsage[]
): string => {
  if (!guards.length) return '';
  return [
    '【角色形体 identityShapeGuard】每次 storyboard request 必须锁定以下 guard version；用户确认/编辑版本优先于自动初稿。守卫约束高于旧 visualPrompt，不能把角色身体比例当作可变风格。',
    ...guards.map((guard) => [
      `角色：${guard.characterName}`,
      `- identityShapeGuardVersion: ${guard.version}`,
      `- source: ${guard.source}`,
      `- status: ${guard.status}`,
      `- summary: ${guard.summary}`,
      guard.mustPreserve.length ? `- mustPreserve: ${guard.mustPreserve.join('；')}` : '',
      guard.mustAvoid.length ? `- mustAvoid: ${guard.mustAvoid.join('；')}` : '',
    ].filter(Boolean).join('\n')),
  ].join('\n\n');
};

export const formatIdentityShapeGuardUsagesForPrompt = formatIdentityShapeGuardsForPrompt;

export const rewriteRoleUnsafeStoryboardText = (
  input: string,
  facts?: RoleAppearanceFacts
): ScriptAppearanceGuardResult => {
  let text = String(input || '');
  const warnings: string[] = [];
  const useBallSafeLanguage = hasBallLikeNoBodyFacts(facts);

  const replacements: Array<{ pattern: RegExp; replacement: string; warning: string }> = [
    {
      pattern: /\btiptoes?\b/gi,
      replacement: useBallSafeLanguage ? 'edges forward while keeping the same round plush silhouette' : 'moves carefully',
      warning: 'tiptoes implies unsupported legs for this official role',
    },
    {
      pattern: /\bbody subtly (leans?|leaning)\b/gi,
      replacement: useBallSafeLanguage ? 'spherical plush form $1 as a whole' : 'form $1',
      warning: 'body subtly may imply a separate torso',
    },
    {
      pattern: /\breaches? with one arm\b/gi,
      replacement: useBallSafeLanguage ? 'lets one tiny paw peek from the fur' : 'gestures carefully',
      warning: 'arm wording may add unsupported limbs',
    },
    {
      pattern: /\breaches? with (?:an|the)? ?arms?\b/gi,
      replacement: useBallSafeLanguage ? 'lets tiny paws peek from the fur' : 'gestures carefully',
      warning: 'arm wording may add unsupported limbs',
    },
    {
      pattern: /\bplants? both hands on (?:its|the) hips\b/gi,
      replacement: useBallSafeLanguage ? 'presses tiny paw nubs close to its plush sides' : 'holds a firm pose',
      warning: 'hands-on-hips wording may add unsupported humanoid hands',
    },
    {
      pattern: /\blifts? one foot\b/gi,
      replacement: useBallSafeLanguage ? 'raises one tiny paw nub slightly' : 'raises one foot slightly',
      warning: 'one foot wording may add unsupported legs',
    },
    {
      pattern: /\bwalks? toward\b/gi,
      replacement: useBallSafeLanguage ? 'edges toward' : 'moves toward',
      warning: 'walk wording may add unsupported legs',
    },
    {
      pattern: /\bsteps? toward\b/gi,
      replacement: useBallSafeLanguage ? 'edges toward' : 'moves toward',
      warning: 'step wording may add unsupported legs',
    },
    {
      pattern: /\bstanding upright\b/gi,
      replacement: useBallSafeLanguage ? 'resting upright while preserving the round plush silhouette' : 'upright',
      warning: 'standing upright may imply humanoid posture',
    },
    {
      pattern: /尾巴(?:尖|一晃一晃)?/g,
      replacement: useBallSafeLanguage ? '后方绒毛' : '身后',
      warning: '尾巴 wording may add an unsupported tail',
    },
    {
      pattern: /(?:把)?胸脯挺起来|胸脯/g,
      replacement: useBallSafeLanguage ? '圆球状毛绒主体努力保持挺住的整体轮廓' : '整体姿态',
      warning: '胸脯 wording may imply a separate torso',
    },
    {
      pattern: /身体重心/g,
      replacement: '整体重心',
      warning: '身体重心 may imply a separate body structure',
    },
    {
      pattern: /身形比来时更挺直/g,
      replacement: useBallSafeLanguage ? '整体轮廓比来时更坚定' : '姿态比来时更坚定',
      warning: '身形挺直 may imply humanoid posture',
    },
    {
      pattern: /脚尖悬着/g,
      replacement: useBallSafeLanguage ? '小爪边缘悬在桥面上' : '脚步悬停',
      warning: '脚尖 wording may add unsupported feet',
    },
    {
      pattern: /抬脚/g,
      replacement: useBallSafeLanguage ? '小爪微微抬起' : '脚步微微抬起',
      warning: '抬脚 wording may add unsupported legs',
    },
    {
      pattern: /短腿飞快/g,
      replacement: useBallSafeLanguage ? '圆球状毛绒主体快速向前' : '快速向前',
      warning: '短腿 wording may add unsupported legs',
    },
    {
      pattern: /扭着身子/g,
      replacement: useBallSafeLanguage ? '整体晃动着' : '调整姿态',
      warning: '身子 wording may imply a separate body structure',
    },
    {
      pattern: /身子稳住/g,
      replacement: useBallSafeLanguage ? '整体稳住' : '姿态稳住',
      warning: '身子 wording may imply a separate body structure',
    },
    {
      pattern: /肚皮/g,
      replacement: useBallSafeLanguage ? '下方绒毛' : '腹部',
      warning: '肚皮 wording may imply a separate torso',
    },
  ];

  replacements.forEach(({ pattern, replacement, warning }) => {
    if (pattern.test(text)) {
      warnings.push(warning);
      text = text.replace(pattern, replacement);
    }
  });

  return {
    text,
    changed: warnings.length > 0,
    warnings,
  };
};

const getRolePanelFailureReasons = (description: string, facts?: RoleAppearanceFacts): string[] => {
  const text = normalizeForRoleGuard(description);
  const reasons: string[] = [];
  const noBodyRole = hasBallLikeNoBodyFacts(facts);

  if (/\b(barely visible|too small|distant|far away|extreme wide|occluded|hidden in fog|in fog)\b/.test(text)) {
    reasons.push('weak-role-visibility');
  }

  if (noBodyRole && /\b(torso|separate body|independent body|added body|small torso)\b/.test(text)) {
    reasons.push('added-body');
  }

  if (noBodyRole && /胸脯|肚皮|躯干|独立身体|身体结构/.test(text)) {
    reasons.push('added-body');
  }

  if (noBodyRole && /\b(long legs?|long arms?|arms and legs|leg-like limbs|human-like limbs|extended limbs)\b/.test(text)) {
    reasons.push('long-limbs');
  }

  if (noBodyRole && /长腿|长手臂|明显四肢|人形四肢/.test(text)) {
    reasons.push('long-limbs');
  }

  if (noBodyRole && /\b(lifts? one foot|one foot|foot to walk|leg-like foot)\b/.test(text)) {
    reasons.push('leg-like-limbs');
  }

  if (noBodyRole && /脚尖|抬脚|迈步/.test(text)) {
    reasons.push('leg-like-limbs');
  }

  if (noBodyRole && /\b(hands on hips|both hands|one hand|human hands)\b/.test(text)) {
    reasons.push('unsupported-hands');
  }

  if (noBodyRole && /双手|一只手|手叉腰|叉腰/.test(text)) {
    reasons.push('unsupported-hands');
  }

  if (noBodyRole && /\b(stands upright|standing upright|humanoid stance|walks on legs|bipedal)\b/.test(text)) {
    reasons.push('humanoid-stance');
  }

  if (noBodyRole && /人形|直立|站立/.test(text)) {
    reasons.push('humanoid-stance');
  }

  if (noBodyRole && /\b(tail|tail tip|visible tail)\b/.test(text)) {
    reasons.push('added-tail');
  }

  if (noBodyRole && /尾巴/.test(text)) {
    reasons.push('added-tail');
  }

  if (/\b(changed decoration|missing flower|missing horn|different ears|changed species|wearing clothes|new outfit)\b/.test(text)) {
    reasons.push('changed-decoration');
  }

  return [...new Set(reasons)];
};

export const evaluateRoleToStoryboardAcceptance = (input: {
  roleFacts: RoleAppearanceFacts;
  panels: Array<Pick<NineGridPanel, 'description'> & { index?: number }>;
  scriptRewriteWarnings?: string[];
}): RoleToStoryboardAcceptanceResult => {
  const panelFindings = input.panels.map((panel, panelIndex): RoleToStoryboardPanelFinding => {
    const reasons = getRolePanelFailureReasons(panel.description, input.roleFacts);
    const hasHardFailure = reasons.some((reason) => reason !== 'weak-role-visibility');
    const status: RoleToStoryboardAcceptanceStatus = hasHardFailure
      ? 'rejected'
      : reasons.includes('weak-role-visibility')
        ? 'needs-review'
        : 'approved';

    return {
      panelIndex: typeof panel.index === 'number' ? panel.index : panelIndex + 1,
      status,
      reasons,
    };
  });
  const status: RoleToStoryboardAcceptanceStatus = panelFindings.some((finding) => finding.status === 'rejected')
    ? 'rejected'
    : panelFindings.some((finding) => finding.status === 'needs-review')
      ? 'needs-review'
      : 'approved';

  return {
    status,
    strictness: 'high',
    checkedAgainst: 'official-role-pack',
    panelFindings,
    scriptRewriteWarnings: input.scriptRewriteWarnings || [],
  };
};

const getCharacterOfficialFactText = (character: Character): string[] => {
  const casting = (character as any).casting || {};
  const officialPack = casting.officialPack || {};
  return [
    character.name,
    (character as any).visualPrompt,
    (character as any).coreFeatures,
    (character as any).negativePrompt,
    casting.canonicalPrompt,
    casting.styleSummary,
    officialPack.styleSummary,
    officialPack.identityLockPrompt,
  ]
    .map((item) => String(item || '').trim())
    .filter(Boolean);
};

export const getOfficialRoleAppearanceFactsForShot = (
  shot: Shot,
  scriptData: ProjectState['scriptData']
): RoleAppearanceFacts[] => {
  if (!scriptData?.characters?.length) return [];

  return (shot.characters || [])
    .map((charId) => scriptData.characters.find((character) => String(character.id) === String(charId)))
    .filter((character): character is Character => !!character && isCharacterCastingLocked(character))
    .map((character) => ({
      characterName: character.name || String(character.id),
      immutableFacts: getCharacterOfficialFactText(character),
    }));
};

const mergeRoleAcceptanceStatus = (
  current: RoleToStoryboardAcceptanceStatus,
  next: RoleToStoryboardAcceptanceStatus
): RoleToStoryboardAcceptanceStatus => {
  if (current === 'rejected' || next === 'rejected') return 'rejected';
  if (current === 'needs-review' || next === 'needs-review') return 'needs-review';
  return 'approved';
};

export const guardStoryboardPanelsForOfficialRoles = (input: {
  shot: Shot;
  scriptData: ProjectState['scriptData'];
  panels: NineGridPanel[];
}): { panels: NineGridPanel[]; acceptance: RoleToStoryboardAcceptanceResult } => {
  const roleFactsList = getOfficialRoleAppearanceFactsForShot(input.shot, input.scriptData);
  if (roleFactsList.length === 0) {
    return {
      panels: input.panels,
      acceptance: {
        status: 'approved',
        strictness: 'high',
        checkedAgainst: 'official-role-pack',
        panelFindings: input.panels.map((panel, index) => ({
          panelIndex: typeof panel.index === 'number' ? panel.index : index + 1,
          status: 'approved',
          reasons: [],
        })),
        scriptRewriteWarnings: [],
      },
    };
  }

  let guardedPanels = input.panels;
  const scriptRewriteWarnings: string[] = [];

  roleFactsList.forEach((roleFacts) => {
    guardedPanels = guardedPanels.map((panel) => {
      const result = rewriteRoleUnsafeStoryboardText(panel.description, roleFacts);
      if (!result.changed) return panel;
      result.warnings.forEach((warning) => {
        scriptRewriteWarnings.push(`${roleFacts.characterName}: ${warning}`);
      });
      return {
        ...panel,
        description: result.text,
      };
    });
  });

  const aggregate = roleFactsList.reduce<RoleToStoryboardAcceptanceResult | null>((current, roleFacts) => {
    const result = evaluateRoleToStoryboardAcceptance({
      roleFacts,
      panels: guardedPanels,
      scriptRewriteWarnings,
    });
    if (!current) return result;

    const panelFindings = current.panelFindings.map((finding, index) => {
      const nextFinding = result.panelFindings[index];
      if (!nextFinding) return finding;
      const status = mergeRoleAcceptanceStatus(finding.status, nextFinding.status);
      return {
        panelIndex: finding.panelIndex,
        status,
        reasons: [...new Set([...finding.reasons, ...nextFinding.reasons])],
      };
    });

    return {
      status: mergeRoleAcceptanceStatus(current.status, result.status),
      strictness: 'high',
      checkedAgainst: 'official-role-pack',
      panelFindings,
      scriptRewriteWarnings,
    };
  }, null);

  return {
    panels: guardedPanels,
    acceptance: aggregate || {
      status: 'approved',
      strictness: 'high',
      checkedAgainst: 'official-role-pack',
      panelFindings: [],
      scriptRewriteWarnings,
    },
  };
};

const normalizeUniqueImageRefs = (items: string[]): string[] => {
  const seen = new Set<string>();
  return items
    .map((item) => normalizeImageRef(item))
    .filter((item) => {
      if (!item || seen.has(item)) return false;
      seen.add(item);
      return true;
    });
};

const selectStoryboardReferencesWithBudget = (
  orderedReferences: ShotAssetReference[],
  maxCount: number
): ShotAssetReference[] => {
  const selectedImages: string[] = [];
  const seen = new Set<string>();

  return orderedReferences.map((reference) => {
    const normalized = normalizeImageRef(reference.image);
    if (!normalized) return { ...reference, selected: false };

    if (seen.has(normalized)) {
      return {
        ...reference,
        selected: false,
        dropReason: 'duplicate',
      };
    }

    if (selectedImages.length >= maxCount) {
      return {
        ...reference,
        selected: false,
        dropReason: 'reference-budget-exceeded',
      };
    }

    seen.add(normalized);
    selectedImages.push(normalized);
    return {
      ...reference,
      image: normalized,
      selected: true,
      dropReason: undefined,
    };
  });
};

const prioritizeStoryboardOfficialIdentityReferences = (
  references: ShotAssetReference[]
): ShotAssetReference[] => {
  const sourceRoles = ['source'];
  const criticalShapeRoles = ['turnaroundSheet', 'turnaround', 'silhouette'];
  const preferredRoles = ['hero', 'faceCloseup'];
  const isSource = (reference: ShotAssetReference) =>
    sourceRoles.includes(String(reference.contractAnchors?.officialPackRole || ''));
  const isCriticalShape = (reference: ShotAssetReference) =>
    criticalShapeRoles.includes(String(reference.contractAnchors?.officialPackRole || ''));
  const isPreferred = (reference: ShotAssetReference) =>
    preferredRoles.includes(String(reference.contractAnchors?.officialPackRole || ''));

  return [
    ...references.filter(isSource),
    ...references.filter((reference) => !isSource(reference) && isCriticalShape(reference)),
    ...references.filter(isPreferred),
    ...references.filter((reference) => !isSource(reference) && !isCriticalShape(reference) && !isPreferred(reference)),
  ];
};

const getStoryboardOfficialSourceReferences = (
  shot: Shot,
  scriptData: ProjectState['scriptData']
): ShotAssetReference[] => {
  if (!scriptData) return [];

  return (shot.characters || [])
    .map((charId): ShotAssetReference | null => {
      const character = scriptData.characters.find((item) => String(item.id) === String(charId));
      const pack = character?.casting?.officialPack;
      const sourceImage = normalizeImageRef(pack?.sourceImage);
      if (!character || !isCharacterCastingLocked(character) || !sourceImage) return null;

      return {
        id: `character:${character.id}:official-pack-source`,
        role: 'character',
        image: sourceImage,
        sourceAssetId: `${character.id}:officialPack:${pack?.id || 'unknown'}:source`,
        sourceAssetVersion: pack?.version,
        authority: 'approved-official-pack',
        reviewStatus: pack?.status || 'approved',
        contractAnchors: {
          officialPackRole: 'source',
        },
        selected: false,
      };
    })
    .filter((reference): reference is ShotAssetReference => !!reference);
};

const buildShotReferenceSelection = (
  assetBundle: ShotAssetBundle,
  scriptData: ProjectState['scriptData']
): ShotReferenceImageSelection => {
  if (!scriptData) {
    return {
      images: [],
      sceneImages: [],
      characterImages: [],
      actionAssetImages: [],
      turnaroundImages: [],
      propImages: [],
      assetBundle,
      missingActionAssets: [],
      hasTurnaround: false,
      hasOfficialCharacterLock: false,
      selectedTurnaroundCount: 0,
      droppedTurnaroundCount: 0,
    };
  }

  const images = assetBundle.selectedImages;
  const sceneImages = assetBundle.references
    .filter((reference) => reference.role === 'scene')
    .map((reference) => reference.image);
  const actionAssetImages = assetBundle.references
    .filter((reference) => reference.role === 'action')
    .map((reference) => reference.image);
  const characterImages = assetBundle.references
    .filter((reference) => reference.role === 'action' || reference.role === 'character')
    .map((reference) => reference.image);
  const turnaroundImages = assetBundle.references
    .filter((reference) => reference.role === 'turnaround')
    .map((reference) => reference.image);
  const propImages = assetBundle.references
    .filter((reference) => reference.role === 'prop')
    .map((reference) => reference.image);
  const selectedTurnaroundCount = assetBundle.selectedReferences
    .filter((reference) => reference.role === 'turnaround').length;
  const droppedTurnaroundCount = assetBundle.droppedReferences
    .filter((reference) => reference.role === 'turnaround').length;

  return {
    images,
    sceneImages: normalizeUniqueImageRefs(sceneImages),
    characterImages: normalizeUniqueImageRefs(characterImages),
    actionAssetImages: normalizeUniqueImageRefs(actionAssetImages),
    turnaroundImages: normalizeUniqueImageRefs(turnaroundImages),
    propImages: normalizeUniqueImageRefs(propImages),
    assetBundle,
    missingActionAssets: assetBundle.missingActionAssets,
    hasTurnaround: selectedTurnaroundCount > 0,
    hasOfficialCharacterLock: assetBundle.hasOfficialCharacterLock,
    selectedTurnaroundCount,
    droppedTurnaroundCount,
  };
};

const hasCompletedTurnaround = (character: Character): boolean =>
  character.turnaround?.status === 'completed' && !!normalizeImageRef(character.turnaround?.imageUrl);

const getCharacterReferenceImages = (
  character: Character,
  selectedVariationId?: string
): string[] => {
  const variation = selectedVariationId
    ? character.variations?.find((item) => String(item.id) === String(selectedVariationId))
    : undefined;
  const officialPackImages = getCharacterOfficialPackImages(character);
  const officialPackSourceImage = normalizeImageRef(character.casting?.officialPack?.sourceImage);
  const hasGeneratedOfficialPackImage = officialPackImages.some(
    (item) => normalizeImageRef(item) && normalizeImageRef(item) !== officialPackSourceImage
  );
  const officialStoryboardImages = hasGeneratedOfficialPackImage
    ? officialPackImages.filter((item) => normalizeImageRef(item) !== officialPackSourceImage)
    : officialPackImages;

  const orderedRefs = [
    ...officialStoryboardImages,
    variation?.referenceImage,
    character.referenceImage,
    getCharacterCanonicalImage(character),
  ];

  const deduped: string[] = [];
  const seen = new Set<string>();
  orderedRefs.forEach((item) => {
    const normalized = normalizeImageRef(item);
    if (!normalized || seen.has(normalized)) return;
    if (hasGeneratedOfficialPackImage && normalized === officialPackSourceImage) return;
    seen.add(normalized);
    deduped.push(normalized);
  });

  return deduped;
};

const getActiveCharacterPrompt = (
  character: Character,
  selectedVariationId?: string
): {
  visualPrompt: string;
  coreFeatures?: string;
  negativePrompt?: string;
  canonicalPrompt?: string;
  styleSummary?: string;
  selectedVariationId?: string;
  selectedVariationName?: string;
  selectedVariationPrompt?: string;
  hasReferenceImage: boolean;
} => {
  const variation = selectedVariationId
    ? character.variations?.find((item) => String(item.id) === String(selectedVariationId))
    : undefined;

  if (variation) {
    return {
      visualPrompt: String(variation.visualPrompt || character.visualPrompt || '').trim(),
      coreFeatures: String(character.coreFeatures || '').trim() || undefined,
      negativePrompt: String(variation.negativePrompt || character.negativePrompt || character.casting?.officialPack?.negativePrompt || '').trim() || undefined,
      canonicalPrompt: String(character.casting?.canonicalPrompt || character.casting?.officialPack?.identityPrompt || '').trim() || undefined,
      styleSummary: String(character.casting?.styleSummary || '').trim() || undefined,
      selectedVariationId: variation.id,
      selectedVariationName: variation.name,
      selectedVariationPrompt: String(variation.visualPrompt || '').trim(),
      hasReferenceImage: getCharacterReferenceImages(character, selectedVariationId).length > 0,
    };
  }

  return {
    visualPrompt: String(character.visualPrompt || '').trim(),
    coreFeatures: String(character.coreFeatures || '').trim() || undefined,
    negativePrompt: String(character.negativePrompt || character.casting?.officialPack?.negativePrompt || '').trim() || undefined,
    canonicalPrompt: String(character.casting?.canonicalPrompt || character.casting?.officialPack?.identityPrompt || '').trim() || undefined,
    styleSummary: String(character.casting?.styleSummary || '').trim() || undefined,
    hasReferenceImage: getCharacterReferenceImages(character, selectedVariationId).length > 0,
  };
};

export const getCharacterReadinessLevel = (
  character: Character,
  selectedVariationId?: string
): CharacterReadinessLevel => {
  const active = getActiveCharacterPrompt(character, selectedVariationId);
  if (!active.hasReferenceImage) return 'missing_reference';
  if (isCharacterCastingLocked(character)) return 'official_lock';
  if (active.visualPrompt && hasCompletedTurnaround(character)) return 'high_consistency';
  if (active.visualPrompt) return 'recommended';
  return 'basic';
};

export const getCharacterReadinessLabel = (level: CharacterReadinessLevel): string | null => {
  switch (level) {
    case 'basic':
      return '仅有参考图';
    case 'official_lock':
      return '角色定妆已锁定';
    case 'recommended':
      return '已补角色提示词';
    case 'high_consistency':
      return '角色定妆待验收';
    default:
      return null;
  }
};

export const getShotCharacterIdentityBriefs = (
  shot: Shot,
  scriptData: ProjectState['scriptData']
): CharacterIdentityBrief[] => {
  if (!scriptData?.characters?.length || !shot.characters?.length) return [];

  return shot.characters
    .map((charId): CharacterIdentityBrief | null => {
      const character = scriptData.characters.find((item) => String(item.id) === String(charId));
      if (!character) return null;

      const selectedVariationId = shot.characterVariations?.[charId];
      const active = getActiveCharacterPrompt(character, selectedVariationId);

      return {
        characterId: String(character.id),
        name: character.name,
        visualPrompt: active.visualPrompt,
        coreFeatures: active.coreFeatures,
        negativePrompt: active.negativePrompt,
        canonicalPrompt: active.canonicalPrompt,
        styleSummary: active.styleSummary,
        hasReferenceImage: active.hasReferenceImage,
        hasTurnaround: hasCompletedTurnaround(character),
        hasOfficialCasting: isCharacterCastingLocked(character),
        selectedVariationId: active.selectedVariationId,
        selectedVariationName: active.selectedVariationName,
        selectedVariationPrompt: active.selectedVariationPrompt,
        readiness: getCharacterReadinessLevel(character, selectedVariationId),
      } satisfies CharacterIdentityBrief;
    })
    .filter((item): item is CharacterIdentityBrief => Boolean(item));
};

export const getLowReadinessCharacterNamesForShot = (
  shot: Shot,
  scriptData: ProjectState['scriptData']
): string[] =>
  getShotCharacterIdentityBriefs(shot, scriptData)
    .filter((item) => item.readiness === 'basic')
    .map((item) => item.name);

export const formatCharacterIdentityBriefsForPrompt = (
  briefs: CharacterIdentityBrief[]
): string => {
  if (!briefs.length) return '无特定角色';

  return briefs
    .map((brief) => {
      const lines = [
        `角色：${brief.name}`,
        `- 准备状态：${getCharacterReadinessLabel(brief.readiness) || '未上传参考图'}`,
        `- 有角色参考图：${brief.hasReferenceImage ? '是' : '否'}`,
        `- 官方定妆锁定：${brief.hasOfficialCasting ? '是' : '否'}`,
        `- 有角色定妆图组：${brief.hasTurnaround ? '是' : '否'}`,
      ];

      if (brief.visualPrompt) {
        lines.push(`- 外观描述：${brief.visualPrompt}`);
      }

      if (brief.coreFeatures) {
        lines.push(`- 定妆核心特征：${brief.coreFeatures}`);
      }

      if (brief.canonicalPrompt) {
        lines.push(`- 官方标准描述：${brief.canonicalPrompt}`);
      }

      if (brief.styleSummary) {
        lines.push(`- 风格材质基准：${brief.styleSummary}`);
      }

      if (brief.negativePrompt) {
        lines.push(`- 禁止漂移项：${brief.negativePrompt}`);
      }

      if (brief.selectedVariationName) {
        lines.push(`- 当前变体：${brief.selectedVariationName}`);
      }

      if (brief.selectedVariationPrompt) {
        lines.push(`- 变体描述：${brief.selectedVariationPrompt}`);
      }

      return lines.join('\n');
    })
    .join('\n\n');
};

export const formatOfficialKeyframeIdentityLockForPrompt = (
  briefs: CharacterIdentityBrief[],
  identityShapeGuards: IdentityShapeGuardUsage[] = []
): string => {
  const identityPrompt = formatCharacterIdentityBriefsForPrompt(briefs);
  const guardPrompt = formatIdentityShapeGuardUsagesForPrompt(identityShapeGuards);
  const characterNames = briefs
    .map((brief) => brief.name.trim())
    .filter(Boolean)
    .join('、') || '角色';
  const coreFeatures = briefs
    .map((brief) => brief.coreFeatures?.trim())
    .filter(Boolean)
    .join('；');

  return `${identityPrompt}${guardPrompt ? `\n\n${guardPrompt}` : ''}

【官方定妆关键帧锁定】本关键帧必须严格复用上方官方定妆身份，不得把${characterNames}改成白色动物、熊、狗、普通猫、直立吉祥物或其他角色。不得改变物种、主色、体型比例、脸部身份、标志性配件、材质和渲染风格。${coreFeatures ? `必须保留定妆核心特征：${coreFeatures}。` : '必须保留上方官方标准描述、定妆核心特征和禁止漂移项。'}若动作或场景要求与角色身份冲突，优先保持官方角色身份。`;
};

export const selectShotReferenceImages = (
  shot: Shot,
  scriptData: ProjectState['scriptData'],
  maxCount: number = 5
): ShotReferenceImageSelection => {
  const assetBundle = buildShotAssetBundle(shot, scriptData, maxCount);
  return buildShotReferenceSelection(assetBundle, scriptData);
};

export const selectStoryboardReferenceImages = (
  shot: Shot,
  scriptData: ProjectState['scriptData'],
  maxCount: number = 5
): ShotReferenceImageSelection => {
  const fullBundle = buildShotAssetBundle(shot, scriptData, Number.MAX_SAFE_INTEGER);
  if (!scriptData || !fullBundle.references.length) {
    return buildShotReferenceSelection(fullBundle, scriptData);
  }

  const references = fullBundle.references.map((reference) => ({
    ...reference,
    selected: false,
    dropReason: undefined,
  }));
  const officialIdentity = prioritizeStoryboardOfficialIdentityReferences([
    ...getStoryboardOfficialSourceReferences(shot, scriptData),
    ...references.filter((reference) => reference.authority === 'approved-official-pack'),
  ]);
  const sceneReferences = references.filter((reference) => reference.role === 'scene');
  const actionReferences = references.filter((reference) => reference.role === 'action');
  const propReferences = references.filter((reference) => reference.role === 'prop');
  const otherCharacterReferences = references.filter(
    (reference) => reference.role === 'character' && reference.authority !== 'approved-official-pack'
  );
  const turnaroundReferences = references.filter((reference) => reference.role === 'turnaround');
  const otherReferences = references.filter(
    (reference) =>
      reference.authority !== 'approved-official-pack' &&
      reference.role !== 'scene' &&
      reference.role !== 'action' &&
      reference.role !== 'prop' &&
      reference.role !== 'character' &&
      reference.role !== 'turnaround'
  );
  const hasOfficialShapeIdentity = officialIdentity.some((reference) =>
    ['turnaroundSheet', 'turnaround', 'silhouette'].includes(String(reference.contractAnchors?.officialPackRole || ''))
  );
  const criticalCompletedTurnaroundReferences = hasOfficialShapeIdentity
    ? []
    : turnaroundReferences.slice(0, 1);

  const orderedReferences = fullBundle.hasOfficialCharacterLock
    ? [
        ...officialIdentity.slice(0, 2),
        ...criticalCompletedTurnaroundReferences,
        ...sceneReferences.slice(0, 1),
        ...actionReferences.slice(0, 1),
        ...propReferences.slice(0, 1),
        ...actionReferences.slice(1),
        ...propReferences.slice(1),
        ...officialIdentity.slice(2),
        ...otherCharacterReferences,
        ...turnaroundReferences.filter((reference) => !criticalCompletedTurnaroundReferences.includes(reference)),
        ...sceneReferences.slice(1),
        ...otherReferences,
      ]
    : references;
  const selectedReferences = selectStoryboardReferencesWithBudget(
    orderedReferences,
    Math.max(0, maxCount)
  );
  const assetBundle: ShotAssetBundle = {
    ...fullBundle,
    references: selectedReferences,
    selectedReferences: selectedReferences.filter((reference) => reference.selected),
    droppedReferences: selectedReferences.filter((reference) => reference.dropReason),
  };

  return buildShotReferenceSelection(
    {
      ...assetBundle,
      selectedImages: assetBundle.selectedReferences.map((reference) => reference.image),
    },
    scriptData
  );
};
