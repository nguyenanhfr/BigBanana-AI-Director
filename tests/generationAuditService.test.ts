import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildStoryboardImageAuditSnapshot,
  buildVideoAuditSnapshot,
  buildAssetImageAuditSnapshot,
  buildAudioAuditSummary,
  buildGenerationAuditSummary,
  buildKeyframeAuditSnapshot,
  buildLightweightPromptSourceRecord,
  buildScriptPipelineAuditSummary,
  prepareKeyframeGenerationRequest,
  prepareStoryboardImageGenerationRequest,
  prepareVideoGenerationRequest,
  sanitizeGenerationAuditSnapshot,
} from '../services/generationAuditService.ts';

test('video audit marks actual start frame as sent and official pack candidate as prompt-only', () => {
  const snapshot = buildVideoAuditSnapshot({
    shotId: 'shot-1',
    prompt: '小兽穿过木桥，保持官方定妆包身份一致。',
    modelId: 'sora-2',
    modelRouting: {
      family: 'sora',
      normalizedModelId: 'sora-2',
      supportsStartFrame: true,
      supportsEndFrame: false,
      prefersNineGridStoryboard: true,
    },
    routedFrames: {
      startImage: 'data:image/png;base64,start-frame',
      routing: {
        family: 'sora',
        normalizedModelId: 'sora-2',
        supportsStartFrame: true,
        supportsEndFrame: false,
        prefersNineGridStoryboard: true,
      },
      ignoredEndFrame: false,
    },
    candidateReferences: [
      {
        id: 'character:char-1:approved-official-pack',
        role: 'character',
        image: 'data:image/png;base64,official-pack',
        sourceAssetId: 'char-1:officialPack:pack-1:0',
        authority: 'approved-official-pack',
        reviewStatus: 'approved',
        selected: true,
      },
    ],
    preflightIssues: [],
    officialPackConstraintInPrompt: true,
    identityShapeGuards: [
      {
        characterId: 'char-1',
        characterName: '小兽',
        version: 4,
        source: 'user-reviewed',
        status: 'confirmed',
        summary: '必须保持低矮球型。',
        mustPreserve: ['低矮球型'],
        mustAvoid: ['长腿'],
        derivedFromAssetIds: ['char-1:officialPack:pack-1:turnaroundSheet'],
      },
    ],
  });

  assert.equal(snapshot.status, 'warning');
  assert.equal(
    snapshot.references.find((reference) => reference.sourceAssetId === 'video:start-frame')?.transportStatus,
    'sent'
  );
  assert.equal(
    snapshot.references.find((reference) => reference.sourceAssetId === 'char-1:officialPack:pack-1:0')?.transportStatus,
    'prompt-only'
  );
  assert.match(snapshot.riskNotes.join('\n'), /official pack/i);
  assert.equal(snapshot.identityShapeGuards?.[0]?.version, 4);
  assert.equal(buildGenerationAuditSummary(snapshot).identityShapeGuards?.[0]?.source, 'user-reviewed');
  assert.equal(snapshot.readiness, 'risky-can-generate');
  assert.equal(snapshot.providerPromptSummary?.hasSystemMessage, false);
  assert.equal(
    snapshot.promptSections?.some((section) => section.controlType === 'system-fixed'),
    true
  );
  assert.equal(
    snapshot.promptSections?.some((section) => section.controlType === 'provider-sent'),
    true
  );
});

test('prompt source sections describe existing provider payload without changing it', () => {
  const prepared = prepareVideoGenerationRequest({
    payload: {
      prompt: 'Final video prompt from product path.',
      modelId: 'sora-2',
      aspectRatio: '16:9',
      duration: 8,
    },
    audit: {
      shotId: 'shot-prompt-sections',
      modelRouting: {
        family: 'sora',
        normalizedModelId: 'sora-2',
        supportsStartFrame: true,
        supportsEndFrame: false,
        prefersNineGridStoryboard: true,
      },
      routedFrames: {
        ignoredEndFrame: false,
      },
      preflightIssues: [],
      officialPackConstraintInPrompt: true,
    },
  });

  assert.equal(prepared.payload.prompt, 'Final video prompt from product path.');
  assert.deepEqual(
    prepared.audit.promptSections.map((section) => section.controlType),
    ['user-editable', 'project-config', 'system-fixed', 'auto-appended', 'provider-sent']
  );
  assert.equal(prepared.audit.promptSections.at(-1)?.content, prepared.payload.prompt);
  assert.equal(prepared.audit.providerPromptSummary?.actualRole, 'user');
  assert.equal(prepared.audit.providerPromptSummary?.hasSystemMessage, false);
});

test('video audit warns when identity shape guard is still pending review', () => {
  const snapshot = buildVideoAuditSnapshot({
    shotId: 'shot-video-guard',
    prompt: 'Video prompt with identityShapeGuardVersion: 1.',
    modelId: 'sora-2',
    modelRouting: {
      family: 'sora',
      normalizedModelId: 'sora-2',
      supportsStartFrame: true,
      supportsEndFrame: false,
      prefersNineGridStoryboard: true,
    },
    routedFrames: {
      routing: {
        family: 'sora',
        normalizedModelId: 'sora-2',
        supportsStartFrame: true,
        supportsEndFrame: false,
        prefersNineGridStoryboard: true,
      },
      ignoredEndFrame: false,
    },
    identityShapeGuards: [
      {
        characterId: 'char-1',
        characterName: '小兽',
        version: 1,
        source: 'auto-generated',
        status: 'pending-review',
        summary: '自动初稿。',
        mustPreserve: ['低矮球型'],
        mustAvoid: ['长腿'],
        derivedFromAssetIds: ['char-1:officialPack:pack-1:turnaroundSheet'],
      },
    ],
  });

  assert.equal(snapshot.status, 'warning');
  assert.match(snapshot.constraints.map((constraint) => constraint.code).join('\n'), /identity-shape-guard-pending-review/);
  assert.equal(snapshot.identityShapeGuards?.[0]?.status, 'pending-review');
});

test('video audit counts approved sent storyboard frame as the identity reference', () => {
  const snapshot = buildVideoAuditSnapshot({
    shotId: 'shot-1',
    prompt: '小兽穿过木桥，使用已验收首帧保持身份一致。',
    modelId: 'sora-2',
    modelRouting: {
      family: 'sora',
      normalizedModelId: 'sora-2',
      supportsStartFrame: true,
      supportsEndFrame: false,
      prefersNineGridStoryboard: true,
    },
    routedFrames: {
      startImage: 'data:image/png;base64,start-frame',
      routing: {
        family: 'sora',
        normalizedModelId: 'sora-2',
        supportsStartFrame: true,
        supportsEndFrame: false,
        prefersNineGridStoryboard: true,
      },
      ignoredEndFrame: false,
    },
    sentFrameReferences: [
      {
        providerField: 'startImageBase64',
        reference: {
          id: 'shot-1:nine-grid',
          role: 'storyboard',
          sourceAssetId: 'shot-1:nine-grid',
          authority: 'approved-visual-anchor',
          reviewStatus: 'approved',
          selected: true,
        },
      },
    ],
    candidateReferences: [
      {
        id: 'character:char-1:approved-official-pack',
        role: 'character',
        image: 'data:image/png;base64,official-pack',
        sourceAssetId: 'char-1:officialPack:pack-1:0',
        authority: 'approved-official-pack',
        reviewStatus: 'approved',
        selected: true,
      },
    ],
    preflightIssues: [],
    officialPackConstraintInPrompt: true,
  });

  assert.equal(snapshot.status, 'ready');
  assert.equal(snapshot.summary.identityReference, 'sent');
  assert.equal(
    snapshot.references.find((reference) => reference.sourceAssetId === 'shot-1:nine-grid')?.transportStatus,
    'sent'
  );
  assert.equal(
    snapshot.providerPayloadSummary.imageFields[0]?.sourceAssetId,
    'shot-1:nine-grid'
  );
  assert.doesNotMatch(snapshot.modelCapability.ignoredInputs.join('\n'), /officialPackReference/);
});

test('audit sanitizer removes base64 images and secrets while keeping digests', () => {
  const snapshot = buildVideoAuditSnapshot({
    shotId: 'shot-1',
    prompt: 'A clear production prompt.',
    modelId: 'veo_3_1-fast',
    providerId: 'antsk',
    modelRouting: {
      family: 'veo-fast',
      normalizedModelId: 'veo_3_1-fast',
      supportsStartFrame: true,
      supportsEndFrame: true,
      prefersNineGridStoryboard: true,
    },
    routedFrames: {
      startImage: 'data:image/png;base64,start-frame',
      endImage: 'data:image/png;base64,end-frame',
      routing: {
        family: 'veo-fast',
        normalizedModelId: 'veo_3_1-fast',
        supportsStartFrame: true,
        supportsEndFrame: true,
        prefersNineGridStoryboard: true,
      },
      ignoredEndFrame: false,
    },
    providerPayload: {
      prompt: 'A clear production prompt.',
      apiKey: 'sk-secret-value',
      startImageBase64: 'data:image/png;base64,start-frame',
    },
    preflightIssues: [],
  });

  const sanitized = sanitizeGenerationAuditSnapshot(snapshot);
  const serialized = JSON.stringify(sanitized);

  assert.doesNotMatch(serialized, /data:image\/png;base64/);
  assert.doesNotMatch(serialized, /sk-secret-value/);
  assert.doesNotMatch(serialized, /apiKey/);
  assert.match(serialized, /digest:/);
});

test('storyboard audit marks model renderer references as sent', () => {
  const snapshot = buildStoryboardImageAuditSnapshot({
    shotId: 'shot-2',
    prompt: '3x3 storyboard prompt with panel descriptions.',
    modelId: 'gemini-3-pro-image-preview',
    renderer: 'model',
    referencePackType: 'official-pack-main',
    selectedReferences: [
      {
        id: 'character:char-1:approved-official-pack',
        role: 'character',
        image: 'data:image/png;base64,official-pack',
        sourceAssetId: 'char-1:officialPack:pack-1:0',
        authority: 'approved-official-pack',
        reviewStatus: 'approved',
        selected: true,
      },
    ],
    droppedReferences: [],
    panels: [
      { index: 0, shotSize: 'wide', cameraAngle: 'eye-level', description: 'hero crosses the bridge in heavy rain' },
    ],
  });

  assert.equal(snapshot.status, 'ready');
  assert.equal(snapshot.modelCapability.payloadShape, 'multi-reference');
  assert.equal(snapshot.summary.renderer, 'model');
  assert.equal(snapshot.references[0].transportStatus, 'sent');
  assert.doesNotMatch(snapshot.constraints.map((constraint) => constraint.code).join('\n'), /placeholder-renderer/);
});

test('prepared video request keeps audit summary and provider payload in sync', () => {
  const prepared = prepareVideoGenerationRequest({
    payload: {
      prompt: 'Final prompt sent to provider.',
      startImage: 'data:image/png;base64,start-frame',
      endImage: undefined,
      modelId: 'sora-2',
      aspectRatio: '16:9',
      duration: 8,
    },
    audit: {
      shotId: 'shot-3',
      modelRouting: {
        family: 'sora',
        normalizedModelId: 'sora-2',
        supportsStartFrame: true,
        supportsEndFrame: false,
        prefersNineGridStoryboard: true,
      },
      routedFrames: {
        startImage: 'data:image/png;base64,different-start-frame',
        endImage: 'data:image/png;base64,should-not-survive',
        routing: {
          family: 'sora',
          normalizedModelId: 'sora-2',
          supportsStartFrame: true,
          supportsEndFrame: false,
          prefersNineGridStoryboard: true,
        },
        ignoredEndFrame: true,
      },
      preflightIssues: [],
    },
  });

  assert.equal(prepared.audit.prompt, prepared.payload.prompt);
  assert.deepEqual(prepared.audit.providerPayloadSummary.imageFields.map((field) => field.field), ['startImageBase64']);
  assert.equal(prepared.audit.summary.frameRoute, 'end ignored');
  assert.equal(
    prepared.audit.providerPayloadSummary.imageFields[0].digest,
    prepared.audit.references.find((reference) => reference.sourceAssetId === 'video:start-frame')?.imageDigest
  );
  assert.match(prepared.audit.modelCapability.ignoredInputs.join('\n'), /endImageBase64/);
});

test('prepared Seedance keyframe video request records official content roles', () => {
  const prepared = prepareVideoGenerationRequest({
    payload: {
      prompt: 'Seedance keyframes prompt.',
      startImage: 'data:image/png;base64,start-frame',
      endImage: 'data:image/png;base64,end-frame',
      references: [
        {
          role: 'first_frame',
          image: 'data:image/png;base64,start-frame',
          sourceAssetId: 'shot-7:start',
          reviewStatus: 'approved',
        },
        {
          role: 'last_frame',
          image: 'data:image/png;base64,end-frame',
          sourceAssetId: 'shot-7:end',
          reviewStatus: 'approved',
        },
      ],
      modelId: 'xima-doubao-seedance-2-0-260128',
      aspectRatio: '16:9',
      duration: 5,
    },
    audit: {
      shotId: 'shot-7',
      modelRouting: {
        family: 'doubao-task',
        normalizedModelId: 'doubao-seedance-2-0-260128',
        supportsStartFrame: true,
        supportsEndFrame: true,
        prefersNineGridStoryboard: true,
      },
      routedFrames: {
        startImage: 'data:image/png;base64,start-frame',
        endImage: 'data:image/png;base64,end-frame',
        ignoredEndFrame: false,
      },
      preflightIssues: [],
      officialPackConstraintInPrompt: true,
    },
  });

  assert.deepEqual(
    prepared.audit.providerPayloadSummary.imageFields.map((field) => field.field),
    ['content[1].role:first_frame', 'content[2].role:last_frame']
  );
  assert.equal(prepared.audit.summary.frameRoute, 'start+end');
  assert.equal(prepared.audit.summary.identityReference, 'sent');
  assert.doesNotMatch(JSON.stringify(prepared.audit.providerPayloadSummary), /startImageBase64|input_reference/);
});

test('prepared Seedance storyboard video request records reference_image role without first-last mixing', () => {
  const prepared = prepareVideoGenerationRequest({
    payload: {
      prompt: 'Seedance storyboard reference prompt.',
      startImage: 'data:image/png;base64,storyboard-grid',
      endImage: undefined,
      references: [
        {
          role: 'reference_image',
          image: 'data:image/png;base64,storyboard-grid',
          sourceAssetId: 'shot-8:nine-grid',
          reviewStatus: 'approved',
        },
      ],
      modelId: 'xima-doubao-seedance-2-0-260128',
      aspectRatio: '16:9',
      duration: 15,
    },
    audit: {
      shotId: 'shot-8',
      modelRouting: {
        family: 'doubao-task',
        normalizedModelId: 'doubao-seedance-2-0-260128',
        supportsStartFrame: true,
        supportsEndFrame: true,
        prefersNineGridStoryboard: true,
      },
      routedFrames: {
        startImage: 'data:image/png;base64,storyboard-grid',
        endImage: undefined,
        ignoredEndFrame: true,
      },
      preflightIssues: [],
      officialPackConstraintInPrompt: true,
    },
  });

  assert.deepEqual(
    prepared.audit.providerPayloadSummary.imageFields.map((field) => field.field),
    ['content[1].role:reference_image']
  );
  assert.equal(prepared.audit.summary.identityReference, 'sent');
  assert.doesNotMatch(JSON.stringify(prepared.audit.providerPayloadSummary), /first_frame|last_frame/);
});

test('prepared Seedance storyboard video request records nine reference_image roles as storyboard route', () => {
  const references = Array.from({ length: 9 }, (_, index) => ({
    role: 'reference_image' as const,
    image: `data:image/png;base64,storyboard-panel-${index + 1}`,
    sourceAssetId: `shot-8:nine-grid:panel-${index + 1}`,
    reviewStatus: 'approved' as const,
  }));

  const prepared = prepareVideoGenerationRequest({
    payload: {
      prompt: 'Seedance nine-panel storyboard reference prompt.',
      references,
      modelId: 'xima-doubao-seedance-2-0-260128',
      aspectRatio: '16:9',
      duration: 15,
    },
    audit: {
      shotId: 'shot-8',
      modelRouting: {
        family: 'doubao-task',
        normalizedModelId: 'doubao-seedance-2-0-260128',
        supportsStartFrame: true,
        supportsEndFrame: true,
        prefersNineGridStoryboard: true,
      },
      routedFrames: {
        startImage: undefined,
        endImage: undefined,
        ignoredEndFrame: false,
      },
      preflightIssues: [],
      officialPackConstraintInPrompt: true,
    },
  });

  assert.deepEqual(
    prepared.audit.providerPayloadSummary.imageFields.map((field) => field.field),
    Array.from({ length: 9 }, (_, index) => `content[${index + 1}].role:reference_image`)
  );
  assert.deepEqual(
    prepared.audit.providerPayloadSummary.imageFields.map((field) => field.payloadChars),
    references.map((reference) => reference.image.length)
  );
  assert.equal(
    prepared.audit.providerPayloadSummary.totalImagePayloadChars,
    references.reduce((total, reference) => total + reference.image.length, 0)
  );
  assert.equal(prepared.audit.summary.frameRoute, 'storyboard nine references');
  assert.equal(prepared.audit.summary.identityReference, 'sent');
  assert.equal(prepared.audit.modelCapability.payloadShape, 'multi-reference');
  assert.equal(prepared.audit.modelCapability.supportsMultiReference, true);
});

test('prepared storyboard image request keeps renderer and reference pack in sync', () => {
  const prepared = prepareStoryboardImageGenerationRequest({
    payload: {
      prompt: 'Storyboard prompt sent to the image path.',
      renderer: 'model',
      referencePackType: 'character-pack-lock',
      panels: [
        { index: 0, shotSize: 'wide', cameraAngle: 'eye-level', description: 'hero crosses bridge in rain' },
      ],
      referenceImages: ['data:image/png;base64,official-pack'],
      visualStyle: 'live-action',
      aspectRatio: '16:9',
    },
    audit: {
      shotId: 'shot-4',
      modelId: 'gemini-3-pro-image-preview',
      selectedReferences: [
        {
          id: 'character:char-1:approved-official-pack',
          role: 'character',
          image: 'data:image/png;base64,official-pack',
          sourceAssetId: 'char-1:officialPack:pack-1:0',
          authority: 'approved-official-pack',
          reviewStatus: 'approved',
          selected: true,
        },
      ],
      droppedReferences: [],
    },
  });

  assert.equal(prepared.audit.prompt, prepared.payload.prompt);
  assert.equal(prepared.audit.summary.renderer, prepared.payload.renderer);
  assert.equal(prepared.audit.referencePackType, prepared.payload.referencePackType);
  assert.equal(prepared.audit.references[0].transportStatus, 'sent');
  assert.equal(
    prepared.audit.promptSections.some((section) => section.label === '实际发送给 provider'),
    true
  );
});

test('prepared keyframe request records final image payload without changing generation payload', () => {
  const prepared = prepareKeyframeGenerationRequest({
    payload: {
      prompt: 'Final keyframe prompt.',
      negativePrompt: 'no blur',
      modelId: 'gemini-3-pro-image-preview',
      aspectRatio: '16:9',
      frameType: 'start',
      repairMode: true,
      referencePackType: 'character-pack-repair',
      referenceImages: ['data:image/png;base64,official-pack'],
      continuityReferenceImage: 'data:image/png;base64,current-frame',
    },
    audit: {
      shotId: 'shot-keyframe',
      selectedReferences: [
        {
          id: 'char-1:official',
          role: 'character',
          sourceAssetId: 'char-1:officialPack:pack-1:turnaroundSheet',
          image: 'data:image/png;base64,official-pack',
          authority: 'approved-official-pack',
          reviewStatus: 'approved',
          selected: true,
        },
      ],
      droppedReferences: [],
    },
  });

  assert.equal(prepared.payload.prompt, 'Final keyframe prompt.');
  assert.equal(prepared.audit.target, 'keyframe');
  assert.equal(prepared.audit.referencePackType, 'character-pack-repair');
  assert.equal(prepared.audit.references[0].transportStatus, 'sent');
  assert.equal(prepared.audit.providerPayloadSummary.negativePromptSent, true);
  assert.match(prepared.audit.promptSections.at(-1)?.content || '', /Final keyframe prompt\./);
  assert.match(prepared.audit.promptSections.at(-1)?.content || '', /Negative prompt: no blur/);
});

test('asset image audit records character scene and prop source summaries', () => {
  const snapshot = buildAssetImageAuditSnapshot({
    assetType: 'scene',
    assetId: 'scene-1',
    prompt: 'Empty forest environment prompt.',
    negativePrompt: 'no people',
    modelId: 'gemini-3-pro-image-preview',
    visualStyle: '3d-animation',
    aspectRatio: '16:9',
    referencePackType: 'scene',
    selectedReferences: [],
    fixedRules: ['pure environment / no people'],
  });

  assert.equal(snapshot.target, 'asset-image');
  assert.equal(snapshot.shotId, 'scene-1');
  assert.match(snapshot.promptSections.map((section) => section.content).join('\n'), /pure environment/);
  assert.equal(buildGenerationAuditSummary(snapshot).target, 'asset-image');
});

test('script pipeline and lightweight records are sanitized review summaries', () => {
  const pipeline = buildScriptPipelineAuditSummary({
    stage: 'shots',
    modelId: 'gpt-5.4',
    input: {
      rawScript: '第一场，下雨。',
      language: '中文',
      visualStyle: '3d-animation',
      targetDuration: '60s',
    },
    output: {
      characterCount: 2,
      sceneCount: 1,
      propCount: 1,
      storyParagraphCount: 3,
      shotCount: 9,
    },
    config: {
      reuseUnchangedScenes: true,
      enableQualityCheck: true,
    },
  });

  assert.equal(pipeline.stage, 'shots');
  assert.equal(pipeline.modelId, 'gpt-5.4');
  assert.match(pipeline.inputDigest, /^digest:/);
  assert.equal(pipeline.outputCounts.shotCount, 9);

  const lightweight = buildLightweightPromptSourceRecord({
    operation: 'nine-grid-translation',
    modelId: 'gpt-5.4',
    userInputs: ['panel descriptions'],
    projectConfig: ['language: Chinese'],
    fixedRules: ['preserve English original'],
    resultText: '中文译文',
  });

  assert.equal(lightweight.operation, 'nine-grid-translation');
  assert.equal(lightweight.resultLength, 4);
  assert.equal(lightweight.sections.length, 4);
});

test('audio audit summary records parameters without embedding audio payload', () => {
  const summary = buildAudioAuditSummary({
    shotId: 'shot-audio',
    text: '旁白文本',
    mode: 'narration',
    language: '中文',
    modelId: 'gpt-audio-1.5',
    voice: 'alloy',
    outputFormat: 'mp3',
    audioDataUrl: 'data:audio/mp3;base64,secret-audio',
  });

  assert.equal(summary.target, 'audio');
  assert.match(summary.textDigest, /^digest:/);
  assert.doesNotMatch(JSON.stringify(summary), /secret-audio|data:audio/);
});

test('prepared storyboard image request records guard version and sanitized provider request manifest', () => {
  const prepared = prepareStoryboardImageGenerationRequest({
    payload: {
      prompt: 'Storyboard prompt with identityShapeGuardVersion: 2.',
      renderer: 'model',
      referencePackType: 'character-pack-lock',
      panels: [
        { index: 0, shotSize: 'wide', cameraAngle: 'eye-level', description: 'hero crosses bridge in rain' },
      ],
      referenceImages: [
        'data:image/png;base64,official-source',
        'data:image/png;base64,turnaround-sheet',
      ],
      visualStyle: '3d-animation',
      aspectRatio: '16:9',
    },
    audit: {
      shotId: 'shot-guard-manifest',
      modelId: 'gemini-3-pro-image-preview',
      selectedReferences: [
        {
          id: 'character:char-1:official-source',
          role: 'character',
          image: 'data:image/png;base64,official-source',
          sourceAssetId: 'char-1:officialPack:pack-1:source',
          authority: 'approved-official-pack',
          reviewStatus: 'approved',
          selected: true,
          contractAnchors: { officialPackRole: 'source' },
        },
        {
          id: 'character:char-1:official-turnaround-sheet',
          role: 'character',
          image: 'data:image/png;base64,turnaround-sheet',
          sourceAssetId: 'char-1:officialPack:pack-1:turnaroundSheet',
          authority: 'approved-official-pack',
          reviewStatus: 'approved',
          selected: true,
          contractAnchors: { officialPackRole: 'turnaroundSheet' },
        },
      ],
      droppedReferences: [
        {
          id: 'prop:prop-1',
          role: 'prop',
          image: 'data:image/png;base64,prop',
          sourceAssetId: 'prop-1',
          authority: 'prop-reference',
          reviewStatus: 'pending-review',
          selected: false,
          dropReason: 'reference-budget-exceeded',
        },
      ],
      identityShapeGuards: [
        {
          characterId: 'char-1',
          characterName: '小兽',
          version: 2,
          source: 'user-edited',
          status: 'confirmed',
          summary: '必须保持低矮球型和圆角团子低重心。',
          mustPreserve: ['低矮球型', '圆角团子低重心'],
          mustAvoid: ['长身形'],
          derivedFromAssetIds: ['char-1:officialPack:pack-1:turnaroundSheet'],
        },
      ],
    },
  });

  assert.equal(prepared.audit.identityShapeGuards?.[0]?.version, 2);
  assert.equal(prepared.audit.identityShapeGuards?.[0]?.source, 'user-edited');
  assert.equal(prepared.audit.providerRequestManifest?.apiFormat, 'gemini-generate-content');
  assert.equal(
    prepared.audit.providerRequestManifest?.endpoint,
    '/v1beta/models/gemini-3-pro-image-preview:generateContent'
  );
  assert.equal(prepared.audit.providerRequestManifest?.partsLength, 3);
  assert.deepEqual(
    prepared.audit.providerRequestManifest?.inlineDataParts.map((part) => part.sourceAssetId),
    ['char-1:officialPack:pack-1:source', 'char-1:officialPack:pack-1:turnaroundSheet']
  );
  assert.equal(
    prepared.audit.providerRequestManifest?.inlineDataParts.some((part) => part.sourceAssetId === 'prop-1'),
    false
  );
  assert.equal(prepared.audit.providerRequestManifest?.identityShapeGuards?.[0]?.version, 2);
  assert.doesNotMatch(JSON.stringify(prepared.audit.providerRequestManifest), /official-source|turnaround-sheet|data:image/);
});

test('storyboard audit highlights dropped official identity references and records panel descriptions', () => {
  const snapshot = buildStoryboardImageAuditSnapshot({
    shotId: 'shot-5',
    prompt: 'Storyboard prompt with official pack dropped.',
    modelId: 'gemini-3-pro-image-preview',
    renderer: 'model',
    referencePackType: 'character-pack-lock',
    selectedReferences: [],
    droppedReferences: [
      {
        id: 'character:char-1:approved-official-pack',
        role: 'character',
        image: 'data:image/png;base64,official-pack',
        sourceAssetId: 'char-1:officialPack:pack-1:turnaroundSheet',
        authority: 'approved-official-pack',
        reviewStatus: 'approved',
        selected: false,
        dropReason: 'reference-budget-exceeded',
        contractAnchors: { officialPackRole: 'turnaroundSheet' },
      },
    ],
    panels: [
      { index: 0, shotSize: 'wide', cameraAngle: 'eye-level', description: 'hero crosses bridge in rain' },
    ],
  });

  assert.equal(snapshot.status, 'warning');
  assert.match(snapshot.constraints.map((constraint) => constraint.code).join('\n'), /official-reference-dropped/);
  assert.match(snapshot.constraints.map((constraint) => constraint.code).join('\n'), /critical-identity-reference-dropped/);
  assert.match(snapshot.constraints.map((constraint) => constraint.code).join('\n'), /panel-descriptions-included/);
});

test('generation audit summary is compact and safe for artifact metadata', () => {
  const snapshot = buildVideoAuditSnapshot({
    shotId: 'shot-6',
    prompt: 'Video prompt with official pack prompt-only.',
    modelId: 'sora-2',
    modelRouting: {
      family: 'sora',
      normalizedModelId: 'sora-2',
      supportsStartFrame: true,
      supportsEndFrame: false,
      prefersNineGridStoryboard: true,
    },
    routedFrames: {
      startImage: 'data:image/png;base64,start-frame',
      routing: {
        family: 'sora',
        normalizedModelId: 'sora-2',
        supportsStartFrame: true,
        supportsEndFrame: false,
        prefersNineGridStoryboard: true,
      },
      ignoredEndFrame: false,
    },
    candidateReferences: [
      {
        id: 'character:char-1:approved-official-pack',
        role: 'character',
        image: 'data:image/png;base64,official-pack',
        sourceAssetId: 'char-1:officialPack:pack-1:0',
        authority: 'approved-official-pack',
        reviewStatus: 'approved',
        selected: true,
      },
    ],
    officialPackConstraintInPrompt: true,
  });

  const summary = buildGenerationAuditSummary(snapshot);
  const serialized = JSON.stringify(summary);

  assert.equal(summary.auditSnapshotId, snapshot.id);
  assert.equal(summary.requestFingerprint, snapshot.id);
  assert.equal(summary.identityReference, 'prompt-only');
  assert.ok(summary.referenceSourceAssetIds.includes('char-1:officialPack:pack-1:0'));
  assert.doesNotMatch(serialized, /data:image/);
  assert.doesNotMatch(serialized, /Video prompt/);
});
