import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const matrixPath = path.resolve(
  'docs/plans/video-generation-official-pack-continuity/video-quality-research-matrix-v3-alpha-prime.json',
);

const runNode = (script, args) => spawnSync(
  process.execPath,
  [path.resolve(script), ...args],
  {
    cwd: process.cwd(),
    encoding: 'utf8',
  },
);

const writeJson = (filePath, payload) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`);
};

const writeMatrixWithVerdictPath = (tempDir, verdictPath) => {
  const matrix = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));
  matrix.layerVerdicts.targetPackBaseline = verdictPath;
  const tempMatrixPath = path.join(tempDir, 'alpha-prime-matrix.json');
  writeJson(tempMatrixPath, matrix);
  return tempMatrixPath;
};

test('alpha-prime matrix gates every candidate on target-pack baseline verdict', () => {
  const matrix = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));

  assert.equal(matrix.schemaVersion, 1);
  assert.equal(matrix.phase, 'alpha-prime');
  assert.equal(matrix.productGate.status, 'closed');
  assert.match(matrix.layerVerdicts.targetPackBaseline, /target-pack-baseline-verdict\.json$/);
  assert.equal(matrix.runs.length, 7);
  assert.ok(
    matrix.runs.some((run) => (
      run.id === 'alpha-prime-W-target-storyboard-seedance20-fast-v1' &&
      run.model === 'Apiflow/doubao-seedance-2-0-fast-260128' &&
      run.entry === 'storyboard_sequence'
    )),
    'alpha-prime matrix should include the provider-listed fast W storyboard route probe',
  );
  assert.ok(
    matrix.runs.some((run) => (
      run.id === 'alpha-prime-X-panel01-single-fast-route-probe-v1' &&
      run.model === 'Apiflow/doubao-seedance-2-0-fast-260128'
    )),
    'alpha-prime matrix should include the provider-listed fast single-frame route probe',
  );
  assert.ok(
    matrix.runs.some((run) => (
      run.id === 'alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1' &&
      run.model === 'Apiflow/doubao-seedance-2-0-fast-260128' &&
      run.entry === 'first_last_frame' &&
      run.providerPayload === 'apiflow_first_last_json'
    )),
    'alpha-prime matrix should include an explicit Apiflow first/last JSON probe',
  );
  assert.ok(
    matrix.runs.some((run) => (
      run.id === 'alpha-prime-Y-panel08-same-frame-apiflow-fast-v1' &&
      run.model === 'Apiflow/doubao-seedance-2-0-fast-260128' &&
      run.entry === 'first_last_frame' &&
      run.providerPayload === 'apiflow_first_last_json' &&
      run.imageInputs[0].asset === 'targetPanel08' &&
      run.imageInputs[1].asset === 'targetPanel08'
    )),
    'alpha-prime matrix should include same-frame first/last identity litmus',
  );

  for (const run of matrix.runs) {
    assert.equal(run.requiresVerdict, 'targetPackBaseline');
    assert.equal(
      run.imageInputs.some((input) => String(input.asset).includes('layerAAssetDir')),
      false,
      `${run.id} must not reference failed generated Layer A assets`,
    );
  }
});

test('alpha-prime dry-run blocks without target-pack baseline pass', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alpha-prime-missing-verdict-'));
  const tempMatrixPath = writeMatrixWithVerdictPath(tempDir, path.join(tempDir, 'missing-target-pack-baseline-verdict.json'));

  const result = runNode('scripts/research-video-continuity-matrix.mjs', [
    '--matrix',
    tempMatrixPath,
    '--output-dir',
    path.join(tempDir, 'runs-dry-run'),
    '--dry-run',
  ]);

  assert.equal(result.status, 0, result.stderr);
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.status, 'dry-run');
  assert.equal(summary.runCount, 7);
  assert.equal(summary.runs.every((run) => run.status === 'blocked'), true);
  assert.equal(summary.runs.every((run) => run.layerVerdict.key === 'targetPackBaseline'), true);
  assert.equal(
    summary.runs.every((run) => run.blockedReasons.some((reason) => reason.includes('Missing required layer verdict: targetPackBaseline'))),
    true,
  );

  const wRun = summary.runs.find((run) => run.entry === 'storyboard_sequence');
  assert.deepEqual(wRun.rolesSent, ['storyboard_sequence']);

  const yRun = summary.runs.find((run) => run.id === 'alpha-prime-Y-panel08-to-panel09-apiflow-fast-v1');
  assert.deepEqual(yRun.rolesSent, ['first_frame', 'last_frame']);
  assert.equal(yRun.providerPayload, 'apiflow_first_last_json');

  const xRun = summary.runs.find((run) => run.entry === 'first_frame');
  assert.deepEqual(xRun.rolesSent, ['first_frame']);

  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('alpha-prime dry-run unlocks only after target-pack baseline pass', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'alpha-prime-pass-verdict-'));
  const verdictPath = path.join(tempDir, 'target-pack-baseline-verdict.json');
  writeJson(verdictPath, {
    schemaVersion: 1,
    status: 'manual-reviewed',
    verdict: 'pass',
    reviewer: 'test',
  });
  const tempMatrixPath = writeMatrixWithVerdictPath(tempDir, verdictPath);

  const result = runNode('scripts/research-video-continuity-matrix.mjs', [
    '--matrix',
    tempMatrixPath,
    '--output-dir',
    path.join(tempDir, 'runs-dry-run'),
    '--dry-run',
  ]);

  assert.equal(result.status, 0, result.stderr);
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.status, 'dry-run');
  assert.equal(summary.runCount, 7);
  assert.equal(summary.providerCallsDisabled, true);
  assert.equal(summary.runs.every((run) => run.status === 'ready'), true);
  assert.equal(summary.runs.every((run) => run.layerVerdict.verdict === 'pass'), true);

  fs.rmSync(tempDir, { recursive: true, force: true });
});
