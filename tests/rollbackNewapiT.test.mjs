import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rollbackScriptPath = resolve(__dirname, '../scripts/rollback-newapiT.sh');

test('rollback script dry-run prints the selected backup and target host', () => {
  const result = spawnSync(
    'bash',
    [rollbackScriptPath, '--dry-run', '--backup', '20260420T140000Z-abc1234.tar.gz'],
    {
      cwd: resolve(__dirname, '..'),
      encoding: 'utf8',
      env: {
        ...process.env,
        DEPLOY_HOST: 'rollback-target',
        DEPLOY_APP_DIR: '/srv/bigbanana',
        DEPLOY_PUBLIC_URL: 'https://rollback.example.test/',
        DEPLOY_LOCAL_HEALTH_URL: 'http://127.0.0.1:3999/',
      },
    },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /DRY RUN/);
  assert.match(result.stdout, /rollback-target/);
  assert.match(result.stdout, /\/srv\/bigbanana/);
  assert.match(result.stdout, /20260420T140000Z-abc1234\.tar\.gz/);
});

test('rollback script requires explicit confirmation unless --yes is passed', () => {
  const result = spawnSync(
    'bash',
    [rollbackScriptPath, '--backup', '20260420T140000Z-abc1234.tar.gz'],
    {
      cwd: resolve(__dirname, '..'),
      encoding: 'utf8',
      input: 'nope\n',
      env: {
        ...process.env,
        DEPLOY_HOST: 'rollback-target',
      },
    },
  );

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Rollback cancelled/);
});
