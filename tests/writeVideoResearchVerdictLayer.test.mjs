import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const scriptPath = path.resolve('scripts/write-video-research-verdict.mjs');

const runVerdict = (args) => spawnSync(
  process.execPath,
  [scriptPath, ...args],
  {
    cwd: process.cwd(),
    encoding: 'utf8',
  },
);

test('verdict writer help documents layer-specific outputs', () => {
  const result = runVerdict(['--help']);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /--layer A\|B-W\|B-Y\|C/);
});

test('verdict writer stores Layer A and Layer B verdicts in layer files', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-verdict-'));

  try {
    const layerADir = path.join(tempDir, 'layer-a');
    const layerBYDir = path.join(tempDir, 'layer-by');
    fs.mkdirSync(layerADir, { recursive: true });
    fs.mkdirSync(layerBYDir, { recursive: true });

    const layerAResult = runVerdict([
      '--layer',
      'A',
      '--run-dir',
      layerADir,
      '--verdict',
      'pass',
      '--reason',
      'character pack accepted',
      '--reviewer',
      'node-test',
    ]);
    assert.equal(layerAResult.status, 0, layerAResult.stderr);

    const layerAPath = path.join(layerADir, 'layer-A-verdict.json');
    const layerAPayload = JSON.parse(fs.readFileSync(layerAPath, 'utf8'));
    assert.equal(layerAPayload.layer, 'A');
    assert.equal(layerAPayload.verdict, 'pass');
    assert.equal(fs.existsSync(path.join(layerADir, 'manual-verdict.json')), false);

    const layerBYResult = runVerdict([
      '--layer',
      'B-Y',
      '--run-dir',
      layerBYDir,
      '--verdict',
      'blocked',
      '--reason',
      'missing keyframe pair',
      '--reviewer',
      'node-test',
    ]);
    assert.equal(layerBYResult.status, 0, layerBYResult.stderr);

    const layerBYPath = path.join(layerBYDir, 'layer-B-Y-verdict.json');
    const layerBYPayload = JSON.parse(fs.readFileSync(layerBYPath, 'utf8'));
    assert.equal(layerBYPayload.layer, 'B-Y');
    assert.equal(layerBYPayload.verdict, 'blocked');
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('Layer C non-blocked verdict still requires review frames', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'layer-c-verdict-'));

  try {
    const result = runVerdict([
      '--layer',
      'C',
      '--run-dir',
      tempDir,
      '--verdict',
      'pass',
      '--reason',
      'looks stable',
    ]);

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Layer C non-blocked verdict requires extracted review frames/);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
