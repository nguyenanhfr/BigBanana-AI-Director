import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const scriptPath = path.resolve('scripts/research-seedance-official-video.mjs');

const pngBytes = Buffer.from('89504e470d0a1a0a', 'hex');

const runScript = (args, env = {}) => spawnSync(
  process.execPath,
  [scriptPath, ...args],
  {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: {
      ...process.env,
      ...env,
    },
  },
);

test('dry-run builds official first/last content payload without leaking secret', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seedance-official-y-'));

  try {
    const first = path.join(tempDir, 'first.png');
    const last = path.join(tempDir, 'last.png');
    fs.writeFileSync(first, pngBytes);
    fs.writeFileSync(last, pngBytes);

    const result = runScript([
      '--dry-run',
      '--run-id',
      'y-same-frame',
      '--output-dir',
      path.join(tempDir, 'runs'),
      '--first-frame',
      first,
      '--last-frame',
      last,
      '--api-base',
      'https://seedance.example.test/api/v3',
    ], {
      SEEDANCE_OFFICIAL_API_KEY: 'secret-should-not-appear',
    });

    assert.equal(result.status, 0, result.stderr);
    assert.doesNotMatch(result.stdout, /secret-should-not-appear/);
    const summary = JSON.parse(result.stdout);

    assert.equal(summary.status, 'dry-run');
    assert.equal(summary.providerCallsDisabled, true);
    assert.equal(summary.run.id, 'y-same-frame');
    assert.equal(summary.run.request.endpoint, '<seedance-official-task-endpoint>');
    assert.deepEqual(
      summary.run.request.content.map((item) => item.role || item.type),
      ['text', 'first_frame', 'last_frame'],
    );
    assert.equal(summary.run.request.content[1].image_url.url, '<data-url:redacted>');
    assert.equal(summary.run.request.content[2].image_url.url, '<data-url:redacted>');
    assert.equal(summary.run.request.hasApiKey, true);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('dry-run builds official storyboard reference payload with reference_image role', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seedance-official-w-'));

  try {
    const storyboard = path.join(tempDir, 'storyboard.png');
    fs.writeFileSync(storyboard, pngBytes);

    const result = runScript([
      '--dry-run',
      '--run-id',
      'w-storyboard',
      '--output-dir',
      path.join(tempDir, 'runs'),
      '--storyboard',
      storyboard,
      '--api-base',
      'https://seedance.example.test/api/v3',
    ]);

    assert.equal(result.status, 0, result.stderr);
    const summary = JSON.parse(result.stdout);

    assert.equal(summary.run.entry, 'storyboard_reference');
    assert.deepEqual(
      summary.run.request.content.map((item) => item.role || item.type),
      ['text', 'reference_image'],
    );
    assert.match(summary.run.prompt, /left-to-right/i);
    assert.match(summary.run.prompt, /not.*collage/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('real run blocks before provider call when official api key is missing', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'seedance-official-missing-key-'));

  try {
    const first = path.join(tempDir, 'first.png');
    const last = path.join(tempDir, 'last.png');
    fs.writeFileSync(first, pngBytes);
    fs.writeFileSync(last, pngBytes);

    const result = runScript([
      '--run-id',
      'y-same-frame',
      '--output-dir',
      path.join(tempDir, 'runs'),
      '--first-frame',
      first,
      '--last-frame',
      last,
      '--api-base',
      'https://seedance.example.test/api/v3',
    ], {
      SEEDANCE_OFFICIAL_API_KEY: '',
    });

    assert.equal(result.status, 0, result.stderr);
    const blocked = JSON.parse(fs.readFileSync(
      path.join(tempDir, 'runs/y-same-frame/blocked-run.json'),
      'utf8',
    ));

    assert.equal(blocked.status, 'blocked');
    assert.match(blocked.blockedReason, /Missing SEEDANCE_OFFICIAL_API_KEY/);
    assert.doesNotMatch(JSON.stringify(blocked), /secret/i);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
