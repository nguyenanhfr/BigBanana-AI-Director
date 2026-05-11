import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath: string) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('StageAssets writes compact audit summaries for generated character scene and prop assets', () => {
  const source = read('components/StageAssets/index.tsx');
  const characterCardSource = read('components/StageAssets/CharacterCard.tsx');
  const sceneCardSource = read('components/StageAssets/SceneCard.tsx');
  const propCardSource = read('components/StageAssets/PropCard.tsx');
  const turnaroundModalSource = read('components/StageAssets/TurnaroundModal.tsx');

  assert.match(source, /buildAssetImageAuditSnapshot/);
  assert.match(source, /prepareAssetImageGenerationRequest/);
  assert.match(source, /buildGenerationAuditSummary\(assetAudit\)/);
  assert.match(source, /c\.generationAudit = assetAuditSummary/);
  assert.match(source, /s\.generationAudit = assetAuditSummary/);
  assert.match(source, /buildGenerationAuditSummary\(propAudit\)/);
  assert.match(source, /updated\.generationAudit = propAuditSummary/);
  assert.match(source, /assetAuditDetail/);
  assert.match(characterCardSource, /onOpenAudit\?: \(\) => void/);
  assert.match(characterCardSource, /资产来源/);
  assert.match(sceneCardSource, /onOpenAudit\?: \(\) => void/);
  assert.match(sceneCardSource, /资产来源/);
  assert.match(propCardSource, /onOpenAudit\?: \(\) => void/);
  assert.match(propCardSource, /资产来源/);
  assert.match(turnaroundModalSource, /onOpenAudit\?: \(\) => void/);
  assert.match(turnaroundModalSource, /生成记录/);
  assert.match(source, /资产来源/);
  assert.match(source, /生成记录/);
  assert.match(source, /审核状态/);
  assert.match(source, /该资产不是由本次生成请求产生，因此没有生成记录/);
  assert.doesNotMatch(source, /还没有后台 audit summary/);
  assert.doesNotMatch(source, /`readiness:/);
  assert.doesNotMatch(source, /`libraryVersion:/);
});

test('StageScript appends pipeline audit summaries for structure visuals and shots', () => {
  const source = read('components/StageScript/index.tsx');

  assert.match(source, /buildScriptPipelineAuditSummary/);
  assert.match(source, /buildLightweightPromptSourceRecord/);
  assert.match(source, /appendPipelineAuditSummary/);
  assert.match(source, /appendLightweightPromptRecord/);
  assert.match(source, /stage: 'structure'/);
  assert.match(source, /stage: 'visuals'/);
  assert.match(source, /stage: 'shots'/);
  assert.match(source, /appendLightweightPromptRecord\('script-continue'/);
  assert.match(source, /appendLightweightPromptRecord\('script-rewrite'/);
  assert.match(source, /appendLightweightPromptRecord\('script-segment-rewrite'/);
  assert.match(source, /appendLightweightPromptRecord\('style-inference'/);
  assert.match(source, /pipelineAuditSummaries/);
  assert.match(source, /lightweightPromptRecords/);
  assert.match(source, /scriptAuditDetail/);
  assert.match(source, /流程记录/);
  assert.doesNotMatch(source, /剧本生成准备检查/);
});

test('StageDirector records keyframe and audio audit summaries without changing prompt assembly', () => {
  const source = read('components/StageDirector/index.tsx');
  const shotWorkbenchSource = read('components/StageDirector/ShotWorkbench.tsx');
  const keyframeEditorSource = read('components/StageDirector/KeyframeEditor.tsx');
  const dubbingPanelSource = read('components/StageDirector/DubbingPanel.tsx');
  const videoGeneratorSource = read('components/StageDirector/VideoGenerator.tsx');
  const nineGridPreviewSource = read('components/StageDirector/NineGridPreview.tsx');
  const auditPanelSource = read('components/StageDirector/GenerationAuditPanel.tsx');

  assert.match(source, /prepareKeyframeGenerationRequest/);
  assert.match(source, /preparedKeyframeRequest\.payload\.prompt/);
  assert.match(source, /generationAudit: keyframeAuditSummary/);
  assert.match(source, /openKeyframeGenerationAudit/);
  assert.match(source, /setGenerationAudit\(buildKeyframeGenerationAuditSnapshot/);
  assert.match(shotWorkbenchSource, /onOpenKeyframeAudit/);
  assert.match(keyframeEditorSource, /onOpenAudit\?: \(type: 'start' \| 'end'\) => void/);
  assert.match(keyframeEditorSource, /生成前检查/);
  assert.match(source, /buildAudioAuditSummary/);
  assert.match(source, /auditSummary: audioAuditSummary/);
  assert.match(dubbingPanelSource, /shot\.dubbing\?\.auditSummary/);
  assert.match(dubbingPanelSource, /生成记录/);
  assert.match(dubbingPanelSource, /textDigest/);
  assert.match(videoGeneratorSource, /生成前检查/);
  assert.match(nineGridPreviewSource, /生成前检查/);
  assert.match(nineGridPreviewSource, /生成记录/);
  assert.match(auditPanelSource, /生成前检查/);
  assert.doesNotMatch(videoGeneratorSource, /生成准备检查/);
  assert.doesNotMatch(nineGridPreviewSource, /生成准备检查/);
  assert.doesNotMatch(keyframeEditorSource, /生成准备检查/);
  assert.doesNotMatch(dubbingPanelSource, /生成准备检查/);
  assert.doesNotMatch(source, /preparedKeyframeRequest\.payload\.prompt\s*=/);
});

test('manifest service can aggregate audit summaries and missing coverage from project data', () => {
  const source = read('services/stageContractAcceptanceManifestService.ts');

  assert.match(source, /collectProjectGenerationAuditSummaries/);
  assert.match(source, /missingGenerationAuditCoverage/);
});
