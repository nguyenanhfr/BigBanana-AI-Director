import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const deployScriptPath = resolve(__dirname, '../scripts/deploy-newapiT.sh');

const run = (cmd, args, cwd) => {
  const result = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
  });

  if (result.status !== 0) {
    throw new Error(
      `Command failed: ${cmd} ${args.join(' ')}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`,
    );
  }
};

const createRepo = () => {
  const repoDir = mkdtempSync(resolve(tmpdir(), 'deploy-newapit-'));

  writeFileSync(resolve(repoDir, 'README.md'), '# temp repo\n');
  writeFileSync(resolve(repoDir, 'docker-compose.yaml'), 'services: {}\n');

  run('git', ['init', '--initial-branch=main'], repoDir);
  run('git', ['config', 'user.name', 'Codex Test'], repoDir);
  run('git', ['config', 'user.email', 'codex@example.com'], repoDir);
  run('git', ['add', 'README.md', 'docker-compose.yaml'], repoDir);
  run('git', ['commit', '-m', 'init'], repoDir);

  return repoDir;
};

test('deploy script dry-run prints the resolved deployment plan for HEAD', () => {
  const repoDir = createRepo();

  try {
    const headSha = spawnSync('git', ['rev-parse', 'HEAD'], {
      cwd: repoDir,
      encoding: 'utf8',
    }).stdout.trim();

    const result = spawnSync(
      'bash',
      [deployScriptPath, '--dry-run'],
      {
        cwd: repoDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          DEPLOY_HOST: 'deploy-target',
          DEPLOY_APP_DIR: '/srv/bigbanana',
          DEPLOY_PUBLIC_URL: 'https://deploy.example.test/',
          DEPLOY_LOCAL_HEALTH_URL: 'http://127.0.0.1:3999/',
        },
      },
    );

    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /DRY RUN/);
    assert.match(result.stdout, /deploy-target/);
    assert.match(result.stdout, /\/srv\/bigbanana/);
    assert.match(result.stdout, /https:\/\/deploy\.example\.test\//);
    assert.match(result.stdout, new RegExp(headSha));
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
  }
});

test('deploy script rejects dirty working trees before packaging HEAD', () => {
  const repoDir = createRepo();

  try {
    writeFileSync(resolve(repoDir, 'README.md'), '# dirty repo\n');

    const result = spawnSync(
      'bash',
      [deployScriptPath, '--dry-run'],
      {
        cwd: repoDir,
        encoding: 'utf8',
        env: {
          ...process.env,
          DEPLOY_HOST: 'deploy-target',
        },
      },
    );

    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Working tree is dirty/);
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
  }
});
