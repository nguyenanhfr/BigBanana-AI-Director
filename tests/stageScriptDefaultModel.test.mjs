import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relativePath) =>
  fs.readFileSync(path.join(process.cwd(), relativePath), 'utf8');

test('uses gpt-5.1 as the default and recommended model for StageScript', () => {
  const source = read('components/StageScript/constants.ts');

  assert.match(source, /\{\s*label:\s*'GPT-5\.1 \(推荐\)',\s*value:\s*'gpt-5\.1'\s*\}/);
  assert.match(source, /DEFAULTS\s*=\s*\{[\s\S]*model:\s*'gpt-5\.1'/);
});
