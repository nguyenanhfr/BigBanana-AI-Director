import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const scriptPath = path.resolve('scripts/research-video-continuity-matrix.mjs');
const matrixPath = path.resolve(
  'docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-tripath.json',
);

const runMatrix = (args) => spawnSync(
  process.execPath,
  [scriptPath, ...args],
  {
    cwd: process.cwd(),
    encoding: 'utf8',
  },
);

const parseDryRun = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

const findRun = (summary, id) => summary.runs.find((run) => run.id === id);
const hasPass = (run, name) =>
  run.validationChecks.some((check) => check.name === name && check.status === 'pass');

test('v3 tripath dry-run routes W/Y/X entries without enabling provider calls', () => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripath-dry-run-'));

  try {
    const summary = parseDryRun(runMatrix([
      '--matrix',
      matrixPath,
      '--output-dir',
      outputDir,
      '--dry-run',
    ]));

    assert.equal(summary.status, 'dry-run');
    assert.equal(summary.providerCallsDisabled, true);
    assert.equal(summary.productGate.status, 'closed');
    assert.equal(summary.runCount, 6);

    const wRun = findRun(summary, 'video-W-storyboard-grid-seedance20-v1');
    assert.equal(wRun.entry, 'storyboard_sequence');
    assert.deepEqual(wRun.rolesSent, ['storyboard_sequence']);
    assert.equal(wRun.imageInputs.length, 1);
    assert.equal(wRun.imageInputs[0].role, 'storyboard_sequence');
    assert.equal(hasPass(wRun, 'temporal trigger prompt present'), true);
    assert.match(wRun.blockedReasons.join('\n'), /Missing required layer verdict/);

    const yRun = findRun(summary, 'video-Y-panel01-seedance15-v1');
    assert.equal(yRun.entry, 'first_last_frame');
    assert.deepEqual(yRun.rolesSent, ['first_frame', 'last_frame']);
    assert.equal(hasPass(yRun, 'role first_frame present'), true);
    assert.equal(hasPass(yRun, 'role last_frame present'), true);

    const xNaive = findRun(summary, 'video-X-panel01-naive-v1');
    assert.equal(xNaive.entry, 'omni_reference');
    assert.equal(xNaive.useAtSyntax, false);
    assert.equal(hasPass(xNaive, 'no @ assignments'), true);

    const xTagged = findRun(summary, 'video-X-panel01-tagged-v1');
    assert.equal(xTagged.useAtSyntax, true);
    assert.deepEqual(
      xTagged.imageInputs.map((input) => input.assignment),
      ['@图1', '@图2', '@图3'],
    );
    assert.equal(hasPass(xTagged, '@ assignments present'), true);

    const xSingle = findRun(summary, 'video-X-panel01-single-v1');
    assert.equal(xSingle.entry, 'first_frame');
    assert.deepEqual(xSingle.rolesSent, ['first_frame']);
    assert.equal(xSingle.imageInputs.length, 1);
    assert.equal(hasPass(xSingle, 'one image only'), true);
    assert.equal(hasPass(xSingle, 'no last_frame role'), true);
  } finally {
    fs.rmSync(outputDir, { recursive: true, force: true });
  }
});

test('v3 tripath dry-run auto-blocks first/last frame runs with missing roles', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripath-missing-role-'));

  try {
    const matrix = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));
    matrix.runs = matrix.runs
      .filter((run) => run.id === 'video-Y-panel01-seedance15-v1')
      .map((run) => ({
        ...run,
        imageInputs: run.imageInputs.map((input) =>
          input.role === 'last_frame' ? { ...input, role: 'reference' } : input,
        ),
      }));
    const tempMatrix = path.join(tempDir, 'matrix.json');
    fs.writeFileSync(tempMatrix, `${JSON.stringify(matrix, null, 2)}\n`);

    const summary = parseDryRun(runMatrix([
      '--matrix',
      tempMatrix,
      '--output-dir',
      path.join(tempDir, 'runs'),
      '--dry-run',
    ]));

    const yRun = summary.runs[0];
    assert.equal(yRun.status, 'blocked');
    assert.match(yRun.blockedReasons.join('\n'), /Missing required role: last_frame/);
    assert.equal(
      yRun.validationChecks.some((check) =>
        check.name === 'role last_frame present' && check.status === 'fail',
      ),
      true,
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('tripath real run blocks Apiflow multi-reference entries instead of silently dropping images', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripath-real-block-'));

  try {
    const first = path.join(tempDir, 'first.png');
    const second = path.join(tempDir, 'second.png');
    fs.writeFileSync(first, Buffer.from('89504e470d0a1a0a', 'hex'));
    fs.writeFileSync(second, Buffer.from('89504e470d0a1a0a', 'hex'));

    const matrix = {
      schemaVersion: 1,
      acceptanceTarget: 'test',
      providerPolicy: {
        realProviderCallsAllowed: false,
      },
      assets: {
        first,
        second,
      },
      promptVariants: {
        x: 'Use all references without @ assignments.',
      },
      runs: [
        {
          id: 'video-X-multi',
          entry: 'omni_reference',
          model: 'Apiflow/doubao-seedance-2-0-260128',
          promptVariant: 'x',
          imageInputs: [
            { asset: 'first', role: 'reference' },
            { asset: 'second', role: 'reference' },
          ],
        },
      ],
    };
    const matrixFile = path.join(tempDir, 'matrix.json');
    const outputDir = path.join(tempDir, 'runs');
    fs.writeFileSync(matrixFile, `${JSON.stringify(matrix, null, 2)}\n`);

    const result = runMatrix([
      '--matrix',
      matrixFile,
      '--output-dir',
      outputDir,
      '--allow-provider-calls',
    ]);

    assert.equal(result.status, 0, result.stderr);
    const payload = JSON.parse(fs.readFileSync(path.join(outputDir, 'video-X-multi/blocked-run.json'), 'utf8'));
    assert.equal(payload.status, 'blocked');
    assert.match(payload.blockedReason, /cannot send multiple imageInputs/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('tripath dry-run preserves gateway first/last form payload fields and api base', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tripath-gateway-first-last-'));

  try {
    const first = path.join(tempDir, 'first.png');
    const last = path.join(tempDir, 'last.png');
    fs.writeFileSync(first, Buffer.from('89504e470d0a1a0a', 'hex'));
    fs.writeFileSync(last, Buffer.from('89504e470d0a1a0a', 'hex'));

    const matrix = {
      schemaVersion: 1,
      acceptanceTarget: 'test',
      providerPolicy: {
        realProviderCallsAllowed: false,
        apiBase: 'https://api.antsk.cn/v1/',
      },
      assets: {
        first,
        last,
      },
      promptVariants: {
        y: 'Use first_frame and last_frame as strict video anchors.',
      },
      runs: [
        {
          id: 'video-Y-gateway-first-last',
          entry: 'first_last_frame',
          model: 'doubao-seedance-2-0',
          providerPayload: 'gateway_first_last_form',
          promptVariant: 'y',
          imageInputs: [
            { asset: 'first', role: 'first_frame' },
            { asset: 'last', role: 'last_frame' },
          ],
        },
      ],
    };
    const matrixFile = path.join(tempDir, 'matrix.json');
    fs.writeFileSync(matrixFile, `${JSON.stringify(matrix, null, 2)}\n`);

    const summary = parseDryRun(runMatrix([
      '--matrix',
      matrixFile,
      '--output-dir',
      path.join(tempDir, 'runs'),
      '--dry-run',
    ]));

    const run = summary.runs[0];
    assert.equal(run.apiBase, 'https://api.antsk.cn');
    assert.equal(run.providerPayload, 'gateway_first_last_form');
    assert.deepEqual(run.rolesSent, ['first_frame', 'last_frame']);
    assert.equal(hasPass(run, 'role first_frame present'), true);
    assert.equal(hasPass(run, 'role last_frame present'), true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
