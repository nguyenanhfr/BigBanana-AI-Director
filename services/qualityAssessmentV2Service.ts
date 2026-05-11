import { ScriptData, Shot, ShotQualityAssessment } from '../types.ts';
import {
  chatCompletion,
  parseJsonWithRecovery,
  retryOperation,
  getActiveChatModel,
} from './aiService.ts';
import { assessShotQuality } from './qualityAssessmentService.ts';
import {
  buildShotAssessmentContext as buildPolicyShotAssessmentContext,
  resolveLLMShotQualityAssessment,
  QUALITY_V2_CHECK_DEFINITIONS,
  truncateQualityText,
  type LLMRawResponse,
} from './qualityAssessmentV2Policy.ts';

interface LLMQualityAssessmentOptions {
  model?: string;
  timeoutMs?: number;
  temperature?: number;
  maxTokens?: number;
  retries?: number;
}

const safeJsonParse = (raw: string): LLMRawResponse => {
  return parseJsonWithRecovery<LLMRawResponse>(raw, {});
};

const buildPrompt = (shot: Shot, scriptData?: ScriptData | null): string => {
  const context = buildPolicyShotAssessmentContext(shot, scriptData);
  const checks = QUALITY_V2_CHECK_DEFINITIONS.map((item) => item.key).join(', ');
  const storyboardGridRules = context.shot.videoInputMode === 'storyboard-grid'
    ? [
        '当前镜头是 storyboard-grid 九宫视频模式。',
        'keyframe-execution 必须评估九宫分镜锚点就绪度，不得按 start/end keyframes 的 pending 或无图扣分。',
        'continuity-risk 必须评估九宫分镜连续性，不得建议补首帧、尾帧、start/end 关键帧或首尾锚点。',
        '只有九宫分镜缺失、失败或未通过视频身份锚点验收时，才提示九宫锚点风险。',
      ]
    : [
        '当前镜头是 keyframes 关键帧视频模式，可以按首帧和可选尾帧评估视频锚点。',
      ];

  return [
    '你是专业的AI漫剧分镜质检导演。',
    '请基于输入上下文评估当前镜头是否“可稳定出片”。',
    '评分越高代表越稳定、可执行。',
    '',
    '你必须输出 JSON 对象，且严格满足下列格式：',
    '{',
    '  "score": 0-100 的整数,',
    '  "grade": "pass" | "warning" | "fail",',
    '  "summary": "一句中文总结",',
    '  "checks": [',
    '    {"key":"prompt-readiness","score":0-100,"passed":true/false,"details":"中文说明"},',
    '    {"key":"asset-coverage","score":0-100,"passed":true/false,"details":"中文说明"},',
    '    {"key":"keyframe-execution","score":0-100,"passed":true/false,"details":"中文说明"},',
    '    {"key":"video-execution","score":0-100,"passed":true/false,"details":"中文说明"},',
    '    {"key":"continuity-risk","score":0-100,"passed":true/false,"details":"中文说明"}',
    '  ]',
    '}',
    '',
    `要求：checks 必须且只能包含这 5 个 key，顺序不限：${checks}`,
    '要求：details 必须说明“评分依据 + 风险点 + 建议动作”，中文输出，2-4句。',
    '要求：信息不足时要明确写“信息不足”，并保守给分。',
    ...storyboardGridRules,
    '禁止输出 markdown、代码块、额外字段说明。',
    '',
    '输入上下文（JSON）：',
    JSON.stringify(context, null, 2),
  ].join('\n');
};

const fallbackAssessment = (
  shot: Shot,
  scriptData?: ScriptData | null,
  reason?: string
): ShotQualityAssessment => {
  const base = assessShotQuality(shot, scriptData);
  const reasonMessage = truncateQualityText(reason, 120);
  return {
    ...base,
    summary: reasonMessage
      ? `AI评估不可用，已回退规则评分：${reasonMessage}`
      : 'AI评估不可用，已回退规则评分。',
  };
};

const resolveAssessment = (
  shot: Shot,
  parsed: LLMRawResponse,
  scriptData?: ScriptData | null
): ShotQualityAssessment => resolveLLMShotQualityAssessment(shot, parsed, scriptData);

export const assessShotQualityWithLLM = async (
  shot: Shot,
  scriptData?: ScriptData | null,
  options?: LLMQualityAssessmentOptions
): Promise<ShotQualityAssessment> => {
  const activeChatModel = getActiveChatModel() as any;
  const model =
    options?.model ||
    activeChatModel?.id ||
    activeChatModel?.apiModel ||
    'gpt-5.4';

  try {
    const prompt = buildPrompt(shot, scriptData);
    const responseText = await retryOperation(
      () =>
        chatCompletion(
          prompt,
          model,
          options?.temperature ?? 0.2,
          options?.maxTokens ?? 4096,
          'json_object',
          options?.timeoutMs ?? 120000
        ),
      options?.retries ?? 2,
      1500
    );

    const parsed = safeJsonParse(responseText);
    return resolveAssessment(shot, parsed, scriptData);
  } catch (error: any) {
    console.warn('[quality-v2] LLM scoring failed, fallback to V1.', error);
    return fallbackAssessment(shot, scriptData, error?.message);
  }
};
