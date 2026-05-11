import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const runNode = (script, args) => spawnSync(
  process.execPath,
  [path.resolve(script), ...args],
  {
    cwd: process.cwd(),
    encoding: 'utf8',
  },
);

const writeJson = (filePath, data) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`);
};

const touchPng = (filePath) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.from('89504e470d0a1a0a', 'hex'));
};

const parseSuccess = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

test('character asset builder dry-run plans image requests without provider calls', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alpha-character-'));

  try {
    const sourcePath = path.join(tempDir, 'source.png');
    touchPng(sourcePath);
    const matrixPath = path.join(tempDir, 'character-matrix.json');
    writeJson(matrixPath, {
      schemaVersion: 1,
      layer: 'A',
      sourceAssets: {
        source: sourcePath,
      },
      providerPolicy: {
        realProviderCallsAllowed: false,
      },
      runs: [
        {
          id: 'asset-front',
          model: 'doubao-seedream-4-5-251128',
          outputPath: path.join(tempDir, 'out/front.png'),
          prompt: 'front view',
          referenceAssets: ['source'],
        },
      ],
    });

    const summary = parseSuccess(runNode('scripts/research-build-character-asset-pack.mjs', [
      '--matrix',
      matrixPath,
      '--output-dir',
      path.join(tempDir, 'out'),
      '--dry-run',
    ]));

    assert.equal(summary.status, 'dry-run');
    assert.equal(summary.layer, 'A');
    assert.equal(summary.providerCallsDisabled, true);
    assert.equal(summary.runCount, 1);
    assert.equal(summary.runs[0].status, 'ready');
    assert.equal(summary.runs[0].referenceAssets[0].exists, true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('storyboard grid builder dry-run blocks when Layer A verdict is missing', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alpha-storyboard-'));

  try {
    const targetPath = path.join(tempDir, 'target.png');
    touchPng(targetPath);
    const matrixPath = path.join(tempDir, 'storyboard-matrix.json');
    writeJson(matrixPath, {
      schemaVersion: 1,
      layer: 'B-W',
      requiresLayerA: true,
      layerAVerdictPath: path.join(tempDir, 'layer-A-verdict.json'),
      sourceAssets: {
        target: targetPath,
      },
      providerPolicy: {
        realProviderCallsAllowed: false,
      },
      runs: [
        {
          id: 'storyboard-grid',
          model: 'doubao-seedream-4-5-251128',
          outputPath: path.join(tempDir, 'storyboard-grid.png'),
          manifestPath: path.join(tempDir, 'storyboard-grid-manifest.json'),
          prompt: 'grid',
          referenceAssets: ['target'],
        },
      ],
    });

    const summary = parseSuccess(runNode('scripts/research-build-storyboard-grid.mjs', [
      '--matrix',
      matrixPath,
      '--output-dir',
      tempDir,
      '--dry-run',
    ]));

    assert.equal(summary.status, 'dry-run');
    assert.equal(summary.layerGate.status, 'blocked');
    assert.match(summary.layerGate.reason, /Missing Layer A verdict/);
    assert.equal(summary.runs[0].status, 'blocked');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('keyframe pair builder dry-run emits start and end requests after Layer A pass', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alpha-keyframe-'));

  try {
    const targetPath = path.join(tempDir, 'panel.png');
    touchPng(targetPath);
    writeJson(path.join(tempDir, 'layer-A-verdict.json'), {
      schemaVersion: 1,
      verdict: 'pass',
    });
    const matrixPath = path.join(tempDir, 'keyframe-matrix.json');
    writeJson(matrixPath, {
      schemaVersion: 1,
      layer: 'B-Y',
      requiresLayerA: true,
      layerAVerdictPath: path.join(tempDir, 'layer-A-verdict.json'),
      sourceAssets: {
        target: targetPath,
      },
      providerPolicy: {
        realProviderCallsAllowed: false,
      },
      shots: [
        {
          shotId: 'shot-1',
          model: 'doubao-seedream-4-5-251128',
          outputDir: path.join(tempDir, 'shot-1'),
          startFramePath: path.join(tempDir, 'shot-1/start.png'),
          endFramePath: path.join(tempDir, 'shot-1/end.png'),
          manifestPath: path.join(tempDir, 'shot-1/keyframe-manifest.json'),
          contactSheetPath: path.join(tempDir, 'shot-1/contact-sheet.png'),
          startFramePrompt: 'start',
          endFramePrompt: 'end',
          referenceAssets: ['target'],
        },
      ],
    });

    const summary = parseSuccess(runNode('scripts/research-build-keyframe-pair.mjs', [
      '--matrix',
      matrixPath,
      '--output-dir',
      path.join(tempDir, 'pairs'),
      '--dry-run',
    ]));

    assert.equal(summary.status, 'dry-run');
    assert.equal(summary.layerGate.status, 'pass');
    assert.equal(summary.shotCount, 1);
    assert.equal(summary.shots[0].requests.length, 2);
    assert.deepEqual(summary.shots[0].requests.map((request) => request.frame), ['start', 'end']);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('multi-shot boundary extractor dry-run plans default nine-shot boundaries', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boundary-frames-'));

  try {
    const summary = parseSuccess(runNode('scripts/extract-multi-shot-boundary-frames.mjs', [
      '--input',
      path.join(tempDir, 'missing.mp4'),
      '--output-dir',
      path.join(tempDir, 'out'),
      '--duration',
      '15',
      '--shot-count',
      '9',
      '--dry-run',
    ]));

    assert.equal(summary.status, 'dry-run');
    assert.equal(summary.shotCount, 9);
    assert.equal(summary.boundaryTimes.length, 10);
    assert.equal(summary.reviewTimes.includes('25%'), true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
