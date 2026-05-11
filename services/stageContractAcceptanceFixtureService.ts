export interface StageContractAcceptanceFixtureEvidence {
  fixtureId: string;
  requiredAssets: string[];
  expectedOutcomes: string[];
  manualReviewChecklist: string[];
}

const FIXTURES: Record<string, StageContractAcceptanceFixtureEvidence> = {
  'xiaoshou-official-character': {
    fixtureId: 'xiaoshou-official-character',
    requiredAssets: [
      'approved official character pack',
      'storyboard artifact',
      'reviewed keyframe artifact',
      'video artifact when video phase is in scope',
    ],
    expectedOutcomes: [
      'manual verdict remains pending-review until artifacts are inspected',
      'fallback artifacts cannot be recorded as official pass',
      'storyboard/video motion is evaluated from shot action text, panel semantics, and real artifacts',
    ],
    manualReviewChecklist: [
      '角色不能变成棕色写实动物。',
      '角色不能退化成普通猫型或通用猫吉祥物。',
      '必须保留白色额花、金色耳环、粉色脸颊/脚掌、绿色三角脸纹。',
      '镜头动作和叙事意义不能丢失。',
    ],
  },
  'missing-action-asset': {
    fixtureId: 'missing-action-asset',
    requiredAssets: [
      'approved official character pack',
      'shot action requirements',
    ],
    expectedOutcomes: [
      'missing action assets do not create an extra user-facing preparation layer',
      'motion quality is judged from generated storyboard/video artifacts',
    ],
    manualReviewChecklist: [
      '确认系统没有要求先补动作资产才能继续。',
      '确认动作表现由镜头描述、网格分镜和真实产物人工判断。',
    ],
  },
  'scene-prop-anchor': {
    fixtureId: 'scene-prop-anchor',
    requiredAssets: [
      'approved scene reference',
      'approved prop reference',
      'generated storyboard/keyframe artifacts',
    ],
    expectedOutcomes: [
      'scene spatial, lighting, and tone anchors are preserved or flagged',
      'prop shape, material, and marker anchors are preserved or flagged',
    ],
    manualReviewChecklist: [
      '场景空间关系不能被替换成无关地点。',
      '场景光线和主色调变化必须可解释。',
      '道具形状、材质和标志性细节不能被替换或变形。',
    ],
  },
  'model-default-gemini': {
    fixtureId: 'model-default-gemini',
    requiredAssets: [
      'fresh model registry',
      'reset model config',
      'current model config',
    ],
    expectedOutcomes: [
      'fresh/reset/current config resolves to gemini-3-pro-image-preview',
      'explicit non-default image model selection is preserved',
    ],
    manualReviewChecklist: [
      '确认默认图片模型为 gemini-3-pro-image-preview。',
      '确认 Doubao 仍可作为可选内置模型。',
    ],
  },
};

export const getStageContractAcceptanceFixtureEvidence = (
  fixtureId: string
): StageContractAcceptanceFixtureEvidence => {
  const evidence = FIXTURES[fixtureId];
  if (evidence) return evidence;
  return {
    fixtureId,
    requiredAssets: [],
    expectedOutcomes: ['record pass/fail/blocked only from real product artifacts'],
    manualReviewChecklist: ['人工检查真实 artifacts 后再记录最终 verdict。'],
  };
};
